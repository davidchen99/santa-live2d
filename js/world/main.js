/**
 * Main Entry for the 3D Handcrafted Christmas Market & Knitted Santa World
 * Connects Three.js renderer, textures, 3D Santa, Market Scene, Desktop/Mobile Controls,
 * Interactive Modals (Gift Blessings, Wish Board, Polaroid Snapshot), and seamless Live2D bridge.
 */
import * as THREE from '../../vendor/three.module.min.js';
import { createSantaKnitTextures, createDioramaTextures } from './textures.js';
import { CozyAudioEngine } from './audio.js';
import { HandmadeSanta3D } from './santa3d.js';
import { ChristmasMarketScene, LANDMARKS } from './market-scene.js';
import { MarketWalkController } from './controls.js';

import { MiniatureLens } from './lens.js';
import { TOUR_SECONDS } from './cinema.js';

const CHRISTMAS_BLESSINGS = [
  {
    title: '暖绒平安礼盒',
    tag: '毛线圣诞老人的悄悄话',
    body: '愿你这个冬天像刚织好的红毛衣一样暖和，所有温柔与好运都悄悄降落在你的袜子里！',
  },
  {
    title: '双倍甜度拐杖糖',
    tag: '来自左耳彩虹糖的祝福',
    body: '把一年的疲惫都融化在热可可里吧！新的一年，愿你眼里有星光，口袋里有糖果。',
  },
  {
    title: '炉火微光心愿笺',
    tag: '平安夜壁炉旁的小确幸',
    body: '愿窗外飘雪时，你身边总有暖灯、热饮和最想见的人，岁岁常欢愉，万事皆顺意！',
  },
  {
    title: '绒球好运签',
    tag: '摸过白毛球的人最幸运',
    body: '叮咚！圣诞老人为你打包了一份「明年全糖去冰、烦恼退散」特别款冬日礼盒！',
  },
  {
    title: '雪夜星辰盲盒',
    tag: '集市限定的冬日浪漫',
    body: '今晚的雪花每一片都是给你的好运快递，祝你圣诞快乐，平安喜乐，梦想都能发芽！',
  },
];

const CANDY_FLAVORS = [
  '薄荷红白拐杖糖 🍬 甜度 +100%',
  '彩虹水果螺旋糖 🌈 幸运值 +1',
  '肉桂热可可棉花糖 ☕ 暖意值拉满',
  '焦糖苹果圣诞糖 🍎 好运降临',
];

async function init() {
  const canvas = document.getElementById('world-canvas');
  const loadingEl = document.getElementById('world-loading');
  const toastEl = document.getElementById('world-toast');

  const interactBar = document.getElementById('interact-bar');
  const santaQuickActions = document.getElementById('santa-quick-actions');
  const hotspotActionBtn = document.getElementById('hotspot-action-btn');

  const tourBtn = document.getElementById('tour-btn');
  const progress = document.getElementById('tour-progress');
  const musicBtn = document.getElementById('music-btn');
  const snowBtn = document.getElementById('snow-btn');
  const photoBtn = document.getElementById('photo-btn');
  const candyCountEl = document.getElementById('candy-count');
  const giftCountEl = document.getElementById('gift-count');

  // Modals
  const giftModal = document.getElementById('gift-modal');
  const giftTitle = document.getElementById('gift-title');
  const giftTag = document.getElementById('gift-tag');
  const giftBody = document.getElementById('gift-body');
  const giftCloseBtn = document.getElementById('gift-close-btn');
  const giftAnotherBtn = document.getElementById('gift-another-btn');

  const wishModal = document.getElementById('wish-modal');
  const wishInput = document.getElementById('wish-input');
  const wishAuthorInput = document.getElementById('wish-author');
  const wishSubmitBtn = document.getElementById('wish-submit-btn');
  const wishCancelBtn = document.getElementById('wish-cancel-btn');

  const photoModal = document.getElementById('photo-modal');
  const photoPreviewImg = document.getElementById('photo-preview-img');
  const photoDownloadLink = document.getElementById('photo-download-link');
  const photoCloseBtn = document.getElementById('photo-close-btn');

  let candyCount = 0;
  let giftCount = 0;
  let toastTimer = null;
  let currentHotspotId = null;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }

  // 1. Renderer & Scene Setup (optimized for both desktop and mobile GPUs)
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true, // Enables crisp one-click Polaroid snapshot!
  });
  const isMobile = window.innerWidth < 768;
  const lens = new MiniatureLens(renderer);
  const pixelLimit = () =>
    Math.min(
      window.devicePixelRatio || 1,
      window.innerWidth < 768 ? 1.5 : 1.7,
      Math.sqrt(2200000 / (innerWidth * innerHeight))
    );
  renderer.setPixelRatio(pixelLimit());
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(isMobile ? 68 : 56, window.innerWidth / window.innerHeight, 0.1, 90);

  // 2. Build Real-Photo Knit & Diorama Textures
  const [santaTextures, dioramaTextures] = await Promise.all([
    createSantaKnitTextures(),
    Promise.resolve(createDioramaTextures()),
  ]);

  // 3. Build 3D Knitted Santa & Walkable Christmas Market
  const audio = new CozyAudioEngine();
  const santa3D = new HandmadeSanta3D(santaTextures);
  const market = new ChristmasMarketScene(scene, dioramaTextures, santa3D, santaTextures);

  // 4. Interaction Handlers
  function openGiftBlessing() {
    santa3D.triggerAction('gift', 3.0);
    audio.playGiftOpen();
    giftCount++;
    giftCountEl.textContent = String(giftCount);
    const pick = CHRISTMAS_BLESSINGS[(giftCount - 1) % CHRISTMAS_BLESSINGS.length];
    giftTitle.textContent = pick.title;
    giftTag.textContent = pick.tag;
    giftBody.textContent = pick.body;
    giftModal.classList.add('open');
  }

  function triggerHotspot(id) {
    if (id === 'santa') {
      santa3D.triggerAction('pat', 2.4);
      audio.playPat();
      showToast('圣诞老人开心地晃了晃白毛球和拐杖糖～');
    } else if (id === 'tree') {
      const modeName = market.cycleTreeLights();
      audio.playTreeTwinkle();
      showToast(`✨ 圣诞树已切换为「${modeName}」`);
    } else if (id === 'stall') {
      candyCount++;
      candyCountEl.textContent = String(candyCount);
      audio.playCandyPop();
      const fl = CANDY_FLAVORS[(candyCount - 1) % CANDY_FLAVORS.length];
      showToast(`收获：${fl}`);
    } else if (id === 'fireplace') {
      market.stokeFireplace();
      audio.playHearthStoke();
      showToast('🔥 添了一块松木柴，暖炉火光噼啪作响，小屋更暖和啦！');
    } else if (id === 'wishboard') {
      audio.playPat();
      wishModal.classList.add('open');
      setTimeout(() => wishInput.focus(), 120);
    }
  }

  // 5. Desktop + Mobile First-Person Walk Controller
  const controller = new MarketWalkController(camera, canvas, market, {
    onTourChange: (active) => {
      document.body.classList.toggle('touring', active);
      tourBtn.textContent = active ? 'Ⅱ  退出巡游' : '🎬 电影巡游';
      tourBtn.setAttribute('aria-pressed', String(active));
      toastEl.classList.remove('show');
      landmarkBtns.forEach((btn) => btn.classList.remove('active'));
      progress.style.transform = 'scaleX(0)';
    },
    onWalk: () => landmarkBtns.forEach((btn) => btn.classList.remove('active')),
    onObjectClick: (id) => {
      triggerHotspot(id);
    },
    onStepSound: () => {
      audio.playFootstep();
    },
  });

  tourBtn.addEventListener('click', () => {
    if (!controller.stopTour()) controller.startTour();
    tourBtn.blur();
  });
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.target !== canvas && !tourBtn.contains(e.target)) controller.stopTour();
    },
    true
  );

  // 6. Mobile Virtual Thumbstick Wiring
  const joyZone = document.getElementById('joystick-zone');
  const joyKnob = document.getElementById('joystick-knob');
  let joyPointerId = null;
  const joyMaxR = 38;

  function updateJoy(clientX, clientY) {
    const rect = joyZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > joyMaxR) {
      dx = (dx / d) * joyMaxR;
      dy = (dy / d) * joyMaxR;
    }
    joyKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    controller.setJoystickVector(dx / joyMaxR, dy / joyMaxR);
  }

  joyZone.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    joyPointerId = e.pointerId;
    joyZone.setPointerCapture(e.pointerId);
    updateJoy(e.clientX, e.clientY);
  });
  joyZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joyPointerId) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  });
  const resetJoy = (e) => {
    if (e.pointerId !== joyPointerId) return;
    joyPointerId = null;
    joyKnob.style.transform = 'translate(0px, 0px)';
    controller.setJoystickVector(0, 0);
  };
  joyZone.addEventListener('pointerup', resetJoy);
  joyZone.addEventListener('pointercancel', resetJoy);

  // 7. Landmark Quick Navigation Buttons
  const landmarkBtns = Array.from(document.querySelectorAll('.landmark-btn'));
  landmarkBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.landmark;
      const lm = LANDMARKS[key];
      if (!lm) return;
      landmarkBtns.forEach((b) => b.classList.toggle('active', b === btn));
      toastEl.classList.remove('show');
      controller.selectView(key);
      audio.playPat();
    });
  });

  // 8. Santa Quick Action Buttons (when near Santa!)
  document.querySelectorAll('[data-santa-act]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const act = btn.dataset.santaAct;
      if (act === 'gift') {
        openGiftBlessing();
      } else {
        santa3D.triggerAction(act, 2.8);
        if (act === 'wave') audio.playCandyPop();
        else audio.playPat();
        const tips = {
          pat: '摸了摸圣诞老人的白绒球，软乎乎的！',
          wave: '圣诞老人开心地摇起了左右拐杖糖打招呼！',
          shy: '圣诞老人把针织帽往下拉了拉，有点害羞～',
        };
        if (tips[act]) showToast(tips[act]);
      }
    });
  });

  hotspotActionBtn.addEventListener('click', () => {
    if (currentHotspotId) triggerHotspot(currentHotspotId);
  });

  // 9. Top Controls: Music Box, Snow Toggle, Polaroid Postcard Snapshot
  musicBtn.addEventListener('click', () => {
    const on = audio.toggleMusic();
    musicBtn.classList.toggle('active', on);
    musicBtn.textContent = on ? '♫ 播放中' : '♫ 八音盒';
    musicBtn.setAttribute('aria-pressed', String(on));
    showToast(on ? '🎵 已开启冬日圣诞八音盒轻音乐' : '🔇 已关闭背景音乐');
  });

  let snowOn = true;
  snowBtn.addEventListener('click', () => {
    snowOn = !snowOn;
    market.setSnowVisible(snowOn);
    snowBtn.classList.toggle('active', snowOn);
    snowBtn.textContent = snowOn ? '❄ 飘雪' : '❄ 已停';
  });

  // Polaroid Postcard Camera Capture!
  photoBtn.addEventListener('click', () => {
    audio.playShutter();
    lens.render(scene, camera, controller);

    const src = canvas;
    const out = document.createElement('canvas');
    const pad = 28;
    const footerH = 92;
    const maxW = 960;
    const scale = Math.min(1, maxW / src.width);
    const imgW = Math.round(src.width * scale);
    const imgH = Math.round(src.height * scale);
    out.width = imgW + pad * 2;
    out.height = imgH + pad + footerH;

    const ctx = out.getContext('2d');
    ctx.fillStyle = '#fbf6ee';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(src, pad, pad, imgW, imgH);

    // Subtle vintage frame border
    ctx.strokeStyle = 'rgba(110, 74, 52, 0.16)';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, pad, imgW, imgH);

    // Postcard caption
    ctx.fillStyle = '#47251b';
    ctx.font = 'bold 24px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('🎄 手作圣诞集市 · 2026 冬日留念', pad + 6, imgH + pad + 42);
    ctx.fillStyle = '#9a6852';
    ctx.font = '15px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('3D 针织圣诞老人互动展台  ·  愿你平安喜乐', pad + 6, imgH + pad + 72);

    const dataUrl = out.toDataURL('image/png');
    photoPreviewImg.src = dataUrl;
    photoDownloadLink.href = dataUrl;
    photoModal.classList.add('open');
  });

  // Modal Close & Submit Handlers
  giftCloseBtn.addEventListener('click', () => giftModal.classList.remove('open'));
  giftAnotherBtn.addEventListener('click', () => openGiftBlessing());
  photoCloseBtn.addEventListener('click', () => photoModal.classList.remove('open'));
  wishCancelBtn.addEventListener('click', () => wishModal.classList.remove('open'));

  wishSubmitBtn.addEventListener('click', () => {
    const txt = wishInput.value.trim();
    if (!txt) {
      showToast('先写下一句冬日心愿吧 ✨');
      return;
    }
    const author = wishAuthorInput.value.trim() || '冬日旅人';
    market.addWishTag(txt, author, true);
    audio.playTreeTwinkle();
    wishInput.value = '';
    wishModal.classList.remove('open');
    showToast('🪵 你的圣诞心愿木牌已挂上心愿墙！');
  });

  // Close modals on backdrop click
  [giftModal, wishModal, photoModal].forEach((m) => {
    m.addEventListener('click', (e) => {
      if (e.target === m) m.classList.remove('open');
    });
  });

  // Resize handler
  window.addEventListener('resize', () => {
    const mobile = window.innerWidth < 768;
    controller.defaultFov = mobile ? 68 : 56;
    camera.fov = controller.defaultFov;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    if (controller.heldView && !controller.tour) controller.selectView(controller.heldView, 0);
    renderer.setPixelRatio(pixelLimit());
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  market.update(0, camera.position);
  renderer.render(scene, camera);
  await lens.warmup(scene, camera);
  renderer.render(scene, camera);
  loadingEl.classList.add('done');

  // Back off the drawing buffer on sustained slow frames. Reuse the last
  // shadow map when the moving toy is far away.
  renderer.shadowMap.autoUpdate = false;
  let sampleTime = 0,
    sampleFrames = 0,
    shadowAge = 0;
  function budget(elapsed, distance) {
    shadowAge += elapsed;
    if (distance < 4.8 || shadowAge >= 0.12) {
      renderer.shadowMap.needsUpdate = true;
      shadowAge = 0;
    }
    if (elapsed > 0 && elapsed < 0.18) {
      sampleTime += elapsed;
      sampleFrames++;
    }
    if (sampleTime < 2.5) return;
    const fps = sampleFrames / sampleTime;
    const ratio = renderer.getPixelRatio();
    if (fps < 48 && ratio > 0.85) renderer.setPixelRatio(Math.max(0.85, ratio * 0.82));
    else if (fps < 40 && lens.supported && lens.blend > 0.7) lens.supported = false;
    sampleFrames = sampleTime = 0;
  }

  // Pause the film clock while the tab is hidden.
  document.addEventListener('visibilitychange', () => {
    lastTime = performance.now();
  });

  // Main Animation Loop
  let lastTime = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const elapsed = Math.max(0, (now - lastTime) / 1000);
    const dt = Math.min(0.04, elapsed);
    lastTime = now;

    controller.update(dt, elapsed);
    if (controller.tour) progress.style.transform = 'scaleX(' + controller.tour.elapsed / TOUR_SECONDS + ')';
    const { activeHotspot, santaDist } = market.update(dt, camera.position);
    budget(elapsed, santaDist);

    // Update contextual proximity interaction bar cleanly
    const pose = controller.heldView;
    const selected = pose && market.hotspots.find((h) => h.id === (pose === 'cottage' ? 'fireplace' : pose));
    const hotspot =
      controller.tour || controller.flyAnim || controller.pos.y > 3.4 ? null : selected || activeHotspot;
    const nextId = hotspot?.id || null;
    if (nextId !== currentHotspotId) {
      currentHotspotId = nextId;
      if (!nextId) {
        interactBar.classList.remove('visible');
      } else {
        interactBar.classList.add('visible');
        if (nextId === 'santa') {
          santaQuickActions.style.display = 'flex';
          hotspotActionBtn.style.display = 'none';
        } else {
          santaQuickActions.style.display = 'none';
          hotspotActionBtn.style.display = 'inline-flex';
          hotspotActionBtn.textContent = hotspot.label;
        }
      }
    }

    lens.render(scene, camera, controller, dt);
  }
  requestAnimationFrame(animate);
}

init().catch((err) => {
  console.error('3D Christmas Market failed to initialize:', err);
  const el = document.getElementById('world-loading');
  if (el)
    el.innerHTML = `<div style="color:#ffd2a6;padding:24px;text-align:center;">3D 场景初始化失败：${err.message}<br><a href="live2d.html" style="color:#fff;margin-top:12px;display:inline-block;">前往 Live2D 展台 →</a></div>`;
});
