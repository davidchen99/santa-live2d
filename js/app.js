/**
 * UI Controller & Event Wiring for Handmade Santa Live2D Stage
 */
(function () {
  'use strict';

  const STATE_META = {
    idle:       { label: '待机呼吸 · Idle',          active: false },
    pat:        { label: '摸头蹭蹭 · Patting',       active: true },
    peek_left:  { label: '向左好奇探头 · Peeking',    active: true },
    peek_right: { label: '向右好奇探头 · Peeking',    active: true },
    excited:    { label: '激动摇摆 · Excited',       active: true },
    wave:       { label: '摇糖果打招呼 · Waving',     active: true },
    shy:        { label: '害羞缩脖子 · Shy',         active: true },
  };

  const PART_LABELS = {
    hat: '圣诞针织帽',
    candy_left: '左侧彩虹糖果',
    candy_right: '右侧红白拐杖糖',
    scarf: '毛球针织围巾',
    body: '红色针织身体',
  };

  // Normalized callout positions for Exploded View tags
  const EXPLODE_TAG_ANCHORS = {
    hat:         [0.32, 0.14],
    candy_left:  [0.14, 0.34],
    candy_right: [0.84, 0.28],
    body:        [0.49, 0.86],
    scarf:       [0.82, 0.72],
  };

  const canvas = document.getElementById('live2d-canvas');
  const particlesCanvas = document.getElementById('particles-canvas');
  const groundShadow = document.getElementById('ground-shadow');
  const loadingMask = document.getElementById('loading-mask');

  const statePill = document.getElementById('state-pill');
  const stateLabel = document.getElementById('state-label');
  const actionButtons = Array.from(document.querySelectorAll('.action-btn'));

  const inspectorToggle = document.getElementById('inspector-toggle');
  const inspectorDrawer = document.getElementById('inspector-drawer');
  const quickExplodeBtn = document.getElementById('quick-explode-btn');
  const explodeToggleBtn = document.getElementById('explode-toggle-btn');
  const explodeSlider = document.getElementById('explode-slider');
  const explodeVal = document.getElementById('explode-val');
  const explodeLabelsEl = document.getElementById('explode-labels');

  const layerListEl = document.getElementById('layer-list');
  const softnessSlider = document.getElementById('softness-slider');
  const softnessVal = document.getElementById('softness-val');
  const wireframeToggle = document.getElementById('wireframe-toggle');
  const snowToggle = document.getElementById('snow-toggle');
  const themeButtons = Array.from(document.querySelectorAll('.theme-opt'));

  const particles = new window.CozyParticles(particlesCanvas);

  let engine = null;
  let currentExplode = 0;

  function syncActionButtons(stateId) {
    const mapped = (stateId === 'peek_left' || stateId === 'peek_right') ? 'peek_right' : stateId;
    actionButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.action === mapped);
    });
  }

  function updateExplodeUI(val) {
    currentExplode = val;
    explodeSlider.value = Math.round(val * 100);
    explodeVal.textContent = `${Math.round(val * 100)}%`;
    const isExploded = val > 0.05;
    explodeToggleBtn.classList.toggle('active', isExploded);
    explodeToggleBtn.textContent = isExploded ? '收拢合体' : '一键炸开';
    quickExplodeBtn.classList.toggle('active', isExploded);
    explodeLabelsEl.classList.toggle('visible', val > 0.55);
    if (engine) engine.setExplode(val);
  }

  const explodeTagEls = {};

  function buildExplodeLabels(configs) {
    explodeLabelsEl.innerHTML = '';
    configs.forEach((cfg, idx) => {
      const el = document.createElement('div');
      el.className = 'explode-tag';
      el.innerHTML = `<span>L${idx + 1}</span>${cfg.name}`;
      explodeLabelsEl.appendChild(el);
      explodeTagEls[cfg.id] = el;
    });
  }

  function buildLayerInspector(configs) {
    layerListEl.innerHTML = '';
    // Display top-to-bottom like Photoshop layers (Hat on top, Left Candy at bottom)
    const reversed = [...configs].reverse();
    reversed.forEach((cfg) => {
      const row = document.createElement('div');
      row.className = 'layer-item';
      row.dataset.id = cfg.id;

      const thumbSrc =
        window.location.protocol === 'file:' && window.LAYER_DATA_URIS && window.LAYER_DATA_URIS[cfg.file]
          ? window.LAYER_DATA_URIS[cfg.file]
          : `layers/${cfg.file}`;

      row.innerHTML = `
        <div class="layer-thumb">
          <img src="${thumbSrc}" alt="${cfg.name}" />
        </div>
        <div class="layer-meta">
          <div class="layer-name">${cfg.name}</div>
          <div class="layer-file">${cfg.file}</div>
        </div>
        <div class="layer-actions">
          <button class="mini-btn solo-btn" title="独显聚焦 (Solo)">◎</button>
          <button class="mini-btn eye-btn active" title="显示 / 隐藏">👁</button>
          <a class="mini-btn dl-btn" href="${thumbSrc}" download="${cfg.file}" title="下载独立透明 PNG">⬇</a>
        </div>
      `;

      const eyeBtn = row.querySelector('.eye-btn');
      const soloBtn = row.querySelector('.solo-btn');
      const dlBtn = row.querySelector('.dl-btn');

      row.addEventListener('mouseenter', () => engine && engine.setHoverLayer(cfg.id));
      row.addEventListener('mouseleave', () => engine && engine.setHoverLayer(null));

      // Clicking the row toggles Solo highlight
      row.addEventListener('click', (e) => {
        if (e.target === eyeBtn || e.target === dlBtn) return;
        if (!engine) return;
        engine.setSoloLayer(cfg.id);
        refreshLayerRows();
      });

      eyeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!engine) return;
        const nextVis = !engine.visibility[cfg.id];
        engine.setLayerVisible(cfg.id, nextVis);
        refreshLayerRows();
      });

      soloBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!engine) return;
        engine.setSoloLayer(cfg.id);
        refreshLayerRows();
      });

      dlBtn.addEventListener('click', (e) => e.stopPropagation());

      layerListEl.appendChild(row);
    });
  }

  function refreshLayerRows() {
    if (!engine) return;
    layerListEl.querySelectorAll('.layer-item').forEach((row) => {
      const id = row.dataset.id;
      const vis = engine.visibility[id];
      const isSolo = engine.soloLayerId === id;
      row.classList.toggle('hidden-layer', !vis);
      row.classList.toggle('solo', isSolo);
      const eyeBtn = row.querySelector('.eye-btn');
      const soloBtn = row.querySelector('.solo-btn');
      eyeBtn.classList.toggle('active', vis);
      eyeBtn.textContent = vis ? '👁' : '✕';
      soloBtn.classList.toggle('active', isSolo);
    });
  }

  // Initialize WebGL2 Live2D Engine
  engine = new window.SantaLive2DEngine(canvas, {
    onLoaded: (configs) => {
      buildLayerInspector(configs);
      buildExplodeLabels(configs);
      loadingMask.classList.add('done');
    },
    onStateChange: (stateId) => {
      const meta = STATE_META[stateId] || STATE_META.idle;
      stateLabel.textContent = meta.label;
      statePill.classList.toggle('active', meta.active);
      syncActionButtons(stateId);
    },
    onPartClick: (partId) => {
      // Subtle brief state feedback when tapping scarf
      if (partId === 'scarf') {
        stateLabel.textContent = `拨动 ${PART_LABELS[partId]} · Flick`;
        statePill.classList.add('active');
        setTimeout(() => {
          const meta = STATE_META[engine.state] || STATE_META.idle;
          stateLabel.textContent = meta.label;
          statePill.classList.toggle('active', meta.active);
        }, 1200);
      }
    },
    onEmitParticles: (type, x, y) => {
      particles.emit(type, x, y);
    },
  });

  // Sync ground contact shadow & live exploded layer callouts with Live2D engine
  function syncGroundShadow() {
    if (engine) {
      const sh = engine.getGroundShadowParams();
      const tx = sh.offsetX * 190 + sh.stageShiftCss;
      const scale = Math.max(0.65, 1.0 - sh.hop * 2.4 + sh.squash * 0.55);
      const opacity = Math.max(0.08, (1.0 - sh.explode * 0.85) * (1.0 - sh.hop * 2.2));
      groundShadow.style.transform = `translate(calc(-50% + ${tx.toFixed(1)}px), 0) scale(${scale.toFixed(3)}, ${(scale * 0.92).toFixed(3)})`;
      groundShadow.style.opacity = opacity.toFixed(3);

      if (sh.explode > 0.2) {
        const positions = engine.getExplodedTagPositions();
        for (const p of positions) {
          const el = explodeTagEls[p.id];
          if (el) {
            el.style.left = `${p.x.toFixed(1)}px`;
            el.style.top = `${p.y.toFixed(1)}px`;
          }
        }
      }
    }
    requestAnimationFrame(syncGroundShadow);
  }
  requestAnimationFrame(syncGroundShadow);

  // Pointer & Touch Events on Stage
  canvas.addEventListener('pointermove', (e) => {
    engine.handlePointerMove(e.clientX, e.clientY);
    particles.setPointerWind(engine.pointer.nx);
  });

  canvas.addEventListener('pointerleave', () => {
    engine.handlePointerLeave();
    particles.setPointerWind(0);
  });

  canvas.addEventListener('click', (e) => {
    engine.handleClick(e.clientX, e.clientY);
  });

  window.addEventListener('resize', () => {
    engine.resize();
    particles.resize();
  });

  // Quick Action Buttons
  actionButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const act = btn.dataset.action;
      if (act === 'idle') {
        engine.triggerAction('idle');
      } else {
        engine.triggerAction(act, 3.6);
      }
    });
  });

  // Inspector Drawer Toggle
  inspectorToggle.addEventListener('click', () => {
    const open = inspectorDrawer.classList.toggle('open');
    inspectorToggle.classList.toggle('active', open);
    engine.setDrawerOpen(open);
  });

  // Exploded View Controls
  quickExplodeBtn.addEventListener('click', () => {
    updateExplodeUI(currentExplode > 0.1 ? 0 : 1);
  });

  explodeToggleBtn.addEventListener('click', () => {
    updateExplodeUI(currentExplode > 0.1 ? 0 : 1);
  });

  explodeSlider.addEventListener('input', () => {
    updateExplodeUI(Number(explodeSlider.value) / 100);
  });

  // Physics Softness Slider
  softnessSlider.addEventListener('input', () => {
    const v = Number(softnessSlider.value) / 100;
    softnessVal.textContent = `${v.toFixed(1)}x`;
    engine.setSoftness(v);
  });

  // Mesh Wireframe Toggle
  wireframeToggle.addEventListener('click', () => {
    const next = !wireframeToggle.classList.contains('active');
    wireframeToggle.classList.toggle('active', next);
    wireframeToggle.textContent = next ? '已开启' : '关闭';
    engine.setWireframe(next);
  });

  // Snow Toggle
  snowToggle.addEventListener('click', () => {
    const next = !snowToggle.classList.contains('active');
    snowToggle.classList.toggle('active', next);
    snowToggle.textContent = next ? '已开启' : '关闭';
    particles.setSnowEnabled(next);
  });

  // Theme Switcher
  themeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const theme = btn.dataset.theme;
      document.body.dataset.theme = theme;
      themeButtons.forEach((b) => b.classList.toggle('active', b === btn));
    });
  });
})();
