/**
 * Handmade Santa Live2D WebGL2 Mesh Deformation & Soft-Body Physics Engine
 * Renders 5 independent transparent PNG layers with:
 * - Real-time 26x32 triangle mesh deformation per layer
 * - 2.5D parallax & cylindrical volume foreshortening
 * - Secondary spring-damper physics (top pompom whip, scarf pendulum, candy-cane ears, body squash-stretch)
 * - Soft dynamic inter-layer contact shadows & gentle directional knit micro-shading
 * - Exploded Layer Inspector view & optional live mesh wireframe overlay
 */
(function (global) {
  'use strict';

  const LAYER_CONFIGS = [
    {
      id: 'candy_left',
      file: '02_candy_left.png',
      name: '左侧彩虹糖果',
      en: 'Left Candy Cane',
      zDepth: -0.32,
      bbox: [142 / 864, 272 / 1152, 559 / 864, 588 / 1152],
      explodeOffset: [-0.56, -0.10],
      tagAnchor: [0.30, 0.28],
      castShadow: false,
      gridX: 18,
      gridY: 18,
    },
    {
      id: 'candy_right',
      file: '03_candy_right.png',
      name: '右侧红白拐杖糖',
      en: 'Right Candy Cane',
      zDepth: -0.30,
      bbox: [432 / 864, 208 / 1152, 684 / 864, 752 / 1152],
      explodeOffset: [0.50, -0.14],
      tagAnchor: [0.64, 0.20],
      castShadow: false,
      gridX: 18,
      gridY: 22,
    },
    {
      id: 'body',
      file: '01_body.png',
      name: '红色针织身体',
      en: 'Knitted Body',
      zDepth: 0.0,
      bbox: [242 / 864, 500 / 1152, 642 / 864, 1072 / 1152],
      explodeOffset: [-0.04, 0.01],
      tagAnchor: [0.50, 0.89],
      castShadow: false,
      gridX: 24,
      gridY: 28,
    },
    {
      id: 'scarf',
      file: '04_scarf.png',
      name: '毛球针织围巾',
      en: 'Scarf & Pompoms',
      zDepth: 0.26,
      bbox: [234 / 864, 498 / 1152, 695 / 864, 1016 / 1152],
      explodeOffset: [0.46, 0.10],
      tagAnchor: [0.66, 0.89],
      castShadow: true,
      shadowOffset: [0.008, 0.015],
      shadowAlpha: 0.24,
      gridX: 24,
      gridY: 28,
    },
    {
      id: 'hat',
      file: '05_hat.png',
      name: '圣诞针织帽',
      en: 'Christmas Hat',
      zDepth: 0.36,
      bbox: [260 / 864, 100 / 1152, 590 / 864, 558 / 1152],
      explodeOffset: [-0.04, -0.18],
      tagAnchor: [0.48, 0.09],
      castShadow: true,
      shadowOffset: [0.004, 0.018],
      shadowAlpha: 0.28,
      gridX: 24,
      gridY: 28,
    },
  ];

  // Second-order damped harmonic oscillator for juicy Live2D physics
  class Spring {
    constructor(val = 0, stiffness = 140, damping = 14) {
      this.x = val;
      this.v = 0;
      this.target = val;
      this.k = stiffness;
      this.d = damping;
    }
    step(dt, softness = 1.0) {
      // Higher softness -> slightly lower stiffness & damping for bouncier plush feel
      const k = this.k / (0.65 + 0.35 * softness);
      const d = this.d / (0.75 + 0.25 * softness);
      const a = (this.target - this.x) * k - this.v * d;
      this.v += a * dt;
      this.x += this.v * dt;
      return this.x;
    }
    impulse(dv) {
      this.v += dv;
    }
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function rot2D(px, py, cx, cy, angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const dx = px - cx;
    const dy = py - cy;
    return [cx + dx * c - dy * s, cy + dx * s + dy * c];
  }

  const VS_SRC = `#version 300 es
    precision highp float;
    in vec2 a_pos;
    in vec2 a_uv;
    in float a_shade;
    uniform vec2 u_resolution;
    uniform vec2 u_stageCenter;
    uniform vec2 u_stageSize;
    uniform vec2 u_extraOffset;
    out vec2 v_uv;
    out float v_shade;
    void main() {
      // a_pos is in normalized [0..1]x[0..1] character space (0,0 top-left; 1,1 bottom-right)
      vec2 p = a_pos + u_extraOffset;
      vec2 px = u_stageCenter + (p - 0.5) * u_stageSize;
      vec2 clip = (px / u_resolution) * 2.0 - 1.0;
      clip.y = -clip.y;
      gl_Position = vec4(clip, 0.0, 1.0);
      v_uv = a_uv;
      v_shade = a_shade;
    }
  `;

  const FS_SRC = `#version 300 es
    precision highp float;
    in vec2 v_uv;
    in float v_shade;
    uniform sampler2D u_tex;
    uniform float u_opacity;
    uniform float u_shadowMode;
    uniform float u_highlight;
    uniform vec3 u_warmTint;
    out vec4 outColor;
    void main() {
      vec4 tex = texture(u_tex, v_uv);
      if (tex.a < 0.004) discard;
      if (u_shadowMode > 0.5) {
        // Soft warm contact shadow (premultiplied)
        float sa = tex.a * u_opacity;
        outColor = vec4(vec3(0.14, 0.05, 0.04) * sa, sa);
        return;
      }
      // tex is premultiplied RGBA from UNPACK_PREMULTIPLY_ALPHA_WEBGL
      vec3 rgb = tex.rgb;
      // Ultra-subtle cylindrical directional shading to enhance 2.5D volume without altering true colors
      float shadeFactor = 1.0 + v_shade;
      rgb *= shadeFactor;
      // Subtle warm glow during patting/shy states
      rgb += u_warmTint * tex.a;
      // Subtle solo/hover highlight boost in Layer Inspector
      rgb += vec3(0.08, 0.06, 0.04) * u_highlight * tex.a;
      outColor = vec4(rgb * u_opacity, tex.a * u_opacity);
    }
  `;

  const WIRE_FS_SRC = `#version 300 es
    precision highp float;
    uniform vec4 u_wireColor;
    out vec4 outColor;
    void main() {
      outColor = u_wireColor;
    }
  `;

  class SantaLive2DEngine {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.onStateChange = options.onStateChange || (() => {});
      this.onPartClick = options.onPartClick || (() => {});
      this.onEmitParticles = options.onEmitParticles || (() => {});
      this.onLoaded = options.onLoaded || (() => {});

      this.gl = canvas.getContext('webgl2', {
        alpha: true,
        antialias: true,
        premultipliedAlpha: true,
        powerPreference: 'high-performance',
      });
      if (!this.gl) {
        throw new Error('WebGL2 is not supported in this browser.');
      }

      this.layers = [];
      this.layerMap = {};
      this.visibility = {};
      this.soloLayerId = null;
      this.hoverLayerId = null;

      this.showWireframe = false;
      this.softness = 1.0;
      this.explodeTarget = 0.0;
      this.drawerOpen = false;

      // Pointer & interaction state
      this.pointer = {
        nx: 0,
        ny: 0,
        charU: 0.5,
        charV: 0.5,
        inside: false,
        vx: 0,
        vy: 0,
        speed: 0,
        shakeEnergy: 0,
        patAccum: 0,
        lastClientX: 0,
        lastClientY: 0,
        lastMoveTime: 0,
      };

      // State machine
      this.state = 'idle'; // idle | pat | peek_left | peek_right | excited | shy | wave
      this.manualAction = null;
      this.manualActionTimer = 0;
      this.time = 0;
      this.lastFrameTime = performance.now();

      // Springs
      this.springs = {
        lookX: new Spring(0, 75, 11),
        lookY: new Spring(0, 75, 11),
        bodySway: new Spring(0, 95, 11),
        bodyHop: new Spring(0, 160, 12),
        bodySquash: new Spring(0, 190, 13),
        headTilt: new Spring(0, 115, 11),
        headBob: new Spring(0, 160, 12),
        headSquash: new Spring(0, 170, 13),
        pompomX: new Spring(0, 95, 7.2),
        pompomY: new Spring(0, 130, 8.5),
        scarfSwing: new Spring(0, 68, 6.2),
        scarfLift: new Spring(0, 110, 9.0),
        scarfUpperPom: new Spring(0, 145, 8.5),
        candyL: new Spring(0, 125, 7.8),
        candyR: new Spring(0, 125, 7.8),
        explode: new Spring(0, 90, 13),
        stageShiftX: new Spring(0, 90, 14),
        blushGlow: new Spring(0, 45, 10),
      };

      // Stage transform (updated on resize)
      this.stageCenter = [0, 0];
      this.stageSize = [400, 533];
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this._initGL();
      this._loadAllLayers();
    }

    _compileShader(type, src) {
      const gl = this.gl;
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(sh));
      }
      return sh;
    }

    _createProgram(vsSrc, fsSrc) {
      const gl = this.gl;
      const prog = gl.createProgram();
      gl.attachShader(prog, this._compileShader(gl.VERTEX_SHADER, vsSrc));
      gl.attachShader(prog, this._compileShader(gl.FRAGMENT_SHADER, fsSrc));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(prog));
      }
      return prog;
    }

    _initGL() {
      const gl = this.gl;
      this.prog = this._createProgram(VS_SRC, FS_SRC);
      this.wireProg = this._createProgram(VS_SRC, WIRE_FS_SRC);

      this.loc = {
        a_pos: gl.getAttribLocation(this.prog, 'a_pos'),
        a_uv: gl.getAttribLocation(this.prog, 'a_uv'),
        a_shade: gl.getAttribLocation(this.prog, 'a_shade'),
        u_resolution: gl.getUniformLocation(this.prog, 'u_resolution'),
        u_stageCenter: gl.getUniformLocation(this.prog, 'u_stageCenter'),
        u_stageSize: gl.getUniformLocation(this.prog, 'u_stageSize'),
        u_extraOffset: gl.getUniformLocation(this.prog, 'u_extraOffset'),
        u_tex: gl.getUniformLocation(this.prog, 'u_tex'),
        u_opacity: gl.getUniformLocation(this.prog, 'u_opacity'),
        u_shadowMode: gl.getUniformLocation(this.prog, 'u_shadowMode'),
        u_highlight: gl.getUniformLocation(this.prog, 'u_highlight'),
        u_warmTint: gl.getUniformLocation(this.prog, 'u_warmTint'),
      };

      this.wireLoc = {
        a_pos: gl.getAttribLocation(this.wireProg, 'a_pos'),
        u_resolution: gl.getUniformLocation(this.wireProg, 'u_resolution'),
        u_stageCenter: gl.getUniformLocation(this.wireProg, 'u_stageCenter'),
        u_stageSize: gl.getUniformLocation(this.wireProg, 'u_stageSize'),
        u_extraOffset: gl.getUniformLocation(this.wireProg, 'u_extraOffset'),
        u_wireColor: gl.getUniformLocation(this.wireProg, 'u_wireColor'),
      };

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }

    _buildLayerMesh(cfg) {
      const gl = this.gl;
      const [u0, v0, u1, v1] = cfg.bbox;
      const cols = cfg.gridX;
      const rows = cfg.gridY;
      const numVerts = (cols + 1) * (rows + 1);

      const restUV = new Float32Array(numVerts * 2);
      const dynPos = new Float32Array(numVerts * 2);
      const dynShade = new Float32Array(numVerts);

      let ptr = 0;
      for (let j = 0; j <= rows; j++) {
        const ty = j / rows;
        const v = v0 + (v1 - v0) * ty;
        for (let i = 0; i <= cols; i++) {
          const tx = i / cols;
          const u = u0 + (u1 - u0) * tx;
          restUV[ptr] = u;
          restUV[ptr + 1] = v;
          dynPos[ptr] = u;
          dynPos[ptr + 1] = v;
          ptr += 2;
        }
      }

      const triIndices = [];
      const lineIndices = [];
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const a = j * (cols + 1) + i;
          const b = a + 1;
          const c = a + (cols + 1);
          const d = c + 1;
          triIndices.push(a, c, b, b, c, d);
          lineIndices.push(a, b, a, c);
          if (i === cols - 1) lineIndices.push(b, d);
          if (j === rows - 1) lineIndices.push(c, d);
        }
      }

      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);

      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, dynPos, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(this.loc.a_pos);
      gl.vertexAttribPointer(this.loc.a_pos, 2, gl.FLOAT, false, 0, 0);

      const uvBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
      gl.bufferData(gl.ARRAY_BUFFER, restUV, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(this.loc.a_uv);
      gl.vertexAttribPointer(this.loc.a_uv, 2, gl.FLOAT, false, 0, 0);

      const shadeBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, shadeBuf);
      gl.bufferData(gl.ARRAY_BUFFER, dynShade, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(this.loc.a_shade);
      gl.vertexAttribPointer(this.loc.a_shade, 1, gl.FLOAT, false, 0, 0);

      const ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(triIndices), gl.STATIC_DRAW);

      const wireIbo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, wireIbo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(lineIndices), gl.STATIC_DRAW);

      gl.bindVertexArray(null);

      return {
        cfg,
        vao,
        posBuf,
        shadeBuf,
        ibo,
        wireIbo,
        triCount: triIndices.length,
        lineCount: lineIndices.length,
        restUV,
        dynPos,
        dynShade,
        numVerts,
        texture: null,
        hitCanvas: null,
        hitCtx: null,
      };
    }

    _loadImageWithFallback(file) {
      return new Promise((resolve, reject) => {
        const tryDataUri = () => {
          if (global.LAYER_DATA_URIS && global.LAYER_DATA_URIS[file]) {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = global.LAYER_DATA_URIS[file];
          } else {
            reject(new Error(`Cannot load layer ${file}`));
          }
        };

        // On file:// protocol, WebGL texImage2D blocks external files due to CORS tainting -> use data URI directly
        if (window.location.protocol === 'file:' && global.LAYER_DATA_URIS && global.LAYER_DATA_URIS[file]) {
          tryDataUri();
          return;
        }

        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = tryDataUri;
        img.src = `layers/${file}`;
      });
    }

    async _loadAllLayers() {
      const gl = this.gl;
      const loaded = await Promise.all(
        LAYER_CONFIGS.map(async (cfg) => {
          const mesh = this._buildLayerMesh(cfg);
          const img = await this._loadImageWithFallback(cfg.file);

          const tex = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

          mesh.texture = tex;

          // Build small offscreen alpha map (216x288) for pixel-accurate click hit testing!
          const hc = document.createElement('canvas');
          hc.width = 216;
          hc.height = 288;
          const hctx = hc.getContext('2d', { willReadFrequently: true });
          hctx.drawImage(img, 0, 0, hc.width, hc.height);
          mesh.hitCanvas = hc;
          mesh.hitCtx = hctx;

          this.visibility[cfg.id] = true;
          this.layerMap[cfg.id] = mesh;
          return mesh;
        })
      );

      this.layers = loaded;
      this.resize();
      this.onLoaded(LAYER_CONFIGS);
      this._startLoop();
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(rect.width * this.dpr));
      const h = Math.max(1, Math.round(rect.height * this.dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      this.gl.viewport(0, 0, w, h);

      // Fit character nicely inside stage with comfortable margin (3:4 portrait aspect)
      const aspect = 864 / 1152;
      let drawH = h * 0.80;
      let drawW = drawH * aspect;
      if (drawW > w * 0.78) {
        drawW = w * 0.78;
        drawH = drawW / aspect;
      }
      this.baseStageSize = [drawW, drawH];
      this.stageSize = [drawW, drawH];
      this.stageCenter = [w * 0.5, h * 0.485];
    }

    setDrawerOpen(open) {
      this.drawerOpen = !!open;
    }

    _updateDynamicStageLayout() {
      const w = this.canvas.width;
      const h = this.canvas.height;
      const cssW = w / this.dpr;
      const ex = this.springs.explode.x;

      // Smoothly shift stage left on desktop when right-side inspector drawer is open
      const drawerShiftCss = this.drawerOpen && cssW >= 820 ? -168 : 0;
      this.springs.stageShiftX.target = drawerShiftCss * this.dpr;

      // Slightly zoom out during Exploded View so all 5 layers have generous margins around HUD
      const zoom = 1.0 - ex * (this.drawerOpen ? 0.19 : 0.12);
      this.stageSize = [this.baseStageSize[0] * zoom, this.baseStageSize[1] * zoom];
      this.stageCenter = [w * 0.5 + this.springs.stageShiftX.x, h * (0.485 - ex * 0.02)];
    }

    getExplodedTagPositions() {
      const ex = this.springs.explode.x;
      return this.layers.map((layer) => {
        const cfg = layer.cfg;
        const u = cfg.tagAnchor[0] + cfg.explodeOffset[0] * ex * 0.62;
        const v = cfg.tagAnchor[1] + cfg.explodeOffset[1] * ex * 0.52;
        const px = (this.stageCenter[0] + (u - 0.5) * this.stageSize[0]) / this.dpr;
        const py = (this.stageCenter[1] + (v - 0.5) * this.stageSize[1]) / this.dpr;
        return { id: cfg.id, x: px, y: py };
      });
    }

    clientToCharUV(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const px = (clientX - rect.left) * this.dpr;
      const py = (clientY - rect.top) * this.dpr;
      const u = (px - this.stageCenter[0]) / this.stageSize[0] + 0.5;
      const v = (py - this.stageCenter[1]) / this.stageSize[1] + 0.5;
      const nx = clamp(((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1, -1.25, 1.25);
      const ny = clamp(((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1, -1.25, 1.25);
      return { u, v, nx, ny, px, py };
    }

    hitTest(u, v) {
      if (u < 0 || u > 1 || v < 0 || v > 1) return null;
      // Iterate topmost layer first
      for (let i = this.layers.length - 1; i >= 0; i--) {
        const layer = this.layers[i];
        if (!this.visibility[layer.cfg.id] || !layer.hitCtx) continue;
        const hx = Math.floor(u * layer.hitCanvas.width);
        const hy = Math.floor(v * layer.hitCanvas.height);
        const alpha = layer.hitCtx.getImageData(hx, hy, 1, 1).data[3];
        if (alpha > 32) {
          return layer.cfg.id;
        }
      }
      return null;
    }

    handlePointerMove(clientX, clientY) {
      const now = performance.now();
      const dt = Math.max(0.008, (now - (this.pointer.lastMoveTime || now - 16)) / 1000);
      const { u, v, nx, ny } = this.clientToCharUV(clientX, clientY);

      const dx = this.pointer.inside ? nx - this.pointer.nx : 0;
      const dy = this.pointer.inside ? ny - this.pointer.ny : 0;
      const vx = clamp(dx / dt, -14, 14);
      const vy = clamp(dy / dt, -14, 14);
      const speed = Math.hypot(vx, vy);

      this.pointer.nx = nx;
      this.pointer.ny = ny;
      this.pointer.charU = u;
      this.pointer.charV = v;
      this.pointer.vx = vx;
      this.pointer.vy = vy;
      this.pointer.speed = speed;
      this.pointer.inside = true;
      this.pointer.lastClientX = clientX;
      this.pointer.lastClientY = clientY;
      this.pointer.lastMoveTime = now;

      // Feed pointer velocity into juicy secondary springs
      this.springs.pompomX.impulse(-vx * 0.016);
      this.springs.scarfSwing.impulse(-vx * 0.022);
      if (Math.abs(vx) > 2.2) {
        this.springs.candyL.impulse(-vx * 0.018);
        this.springs.candyR.impulse(-vx * 0.018);
      }

      // Accumulate shake energy for 'excited' state
      if (speed > 3.6 && Math.abs(nx) < 0.72) {
        this.pointer.shakeEnergy = Math.min(1.6, this.pointer.shakeEnergy + speed * dt * 0.42);
      }

      // Detect head patting over hat region (u: 0.28..0.72, v: 0.08..0.46)
      const overHat = u > 0.28 && u < 0.72 && v > 0.08 && v < 0.46;
      if (overHat && this.explodeTarget < 0.1) {
        this.pointer.patAccum = Math.min(1.5, this.pointer.patAccum + dt * (1.2 + Math.min(speed, 4) * 0.35));
        if (speed > 0.65 && Math.random() < 0.32) {
          this.onEmitParticles('pat', clientX, clientY);
        }
      }

      // Update cursor style based on interactive part hit
      const hit = this.hitTest(u, v);
      this.canvas.style.cursor = hit ? 'pointer' : 'default';
    }

    handlePointerLeave() {
      this.pointer.inside = false;
      this.pointer.vx = 0;
      this.pointer.vy = 0;
      this.pointer.speed = 0;
    }

    handleClick(clientX, clientY) {
      const { u, v } = this.clientToCharUV(clientX, clientY);
      const hit = this.hitTest(u, v);
      if (!hit) return;

      this.onPartClick(hit, clientX, clientY);

      if (hit === 'hat') {
        // Juicy hat boing + patting delight!
        this.springs.headSquash.impulse(3.8);
        this.springs.pompomY.impulse(-4.5);
        this.springs.pompomX.impulse((u - 0.5) * -6.5);
        this.springs.candyL.impulse(-3.2);
        this.springs.candyR.impulse(3.2);
        this.triggerAction('pat', 2.2);
        this.onEmitParticles('sparkle', clientX, clientY);
      } else if (hit === 'candy_left') {
        this.springs.candyL.impulse(-7.5);
        this.springs.headTilt.impulse(-2.2);
        this.triggerAction('wave', 2.6);
        this.onEmitParticles('candy', clientX, clientY);
      } else if (hit === 'candy_right') {
        this.springs.candyR.impulse(7.5);
        this.springs.headTilt.impulse(2.2);
        this.triggerAction('wave', 2.6);
        this.onEmitParticles('candy', clientX, clientY);
      } else if (hit === 'scarf') {
        // Flick the dangling scarf & pompoms!
        const dir = u > 0.56 ? 1 : -1;
        this.springs.scarfSwing.impulse(dir * 7.8);
        this.springs.scarfLift.impulse(3.5);
        this.springs.scarfUpperPom.impulse(dir * 5.2);
        this.springs.bodySquash.impulse(1.8);
        this.onEmitParticles('snow_burst', clientX, clientY);
      } else if (hit === 'body') {
        // Cozy shy belly poke!
        this.springs.bodySquash.impulse(4.4);
        this.springs.bodyHop.impulse(-2.2);
        this.springs.headBob.impulse(2.8);
        this.triggerAction('shy', 2.6);
        this.onEmitParticles('heart', clientX, clientY);
      }
    }

    triggerAction(actionId, duration = 3.2) {
      if (actionId === 'idle') {
        this.manualAction = null;
        this.manualActionTimer = 0;
        this._setState('idle');
        return;
      }
      this.manualAction = actionId;
      this.manualActionTimer = duration;
      this._setState(actionId);

      // Immediate juicy onset impulse
      if (actionId === 'excited') {
        this.springs.bodyHop.impulse(-3.8);
        this.springs.pompomX.impulse(5.5);
        this.springs.scarfSwing.impulse(-5.5);
      } else if (actionId === 'wave') {
        this.springs.bodyHop.impulse(-2.6);
        this.springs.candyL.impulse(-4.5);
        this.springs.candyR.impulse(4.5);
      } else if (actionId === 'shy') {
        this.springs.headSquash.impulse(2.6);
        this.springs.headBob.impulse(2.4);
      } else if (actionId === 'pat') {
        this.springs.headSquash.impulse(3.2);
      }
    }

    setLayerVisible(id, visible) {
      this.visibility[id] = visible;
    }

    setSoloLayer(id) {
      this.soloLayerId = this.soloLayerId === id ? null : id;
    }

    setHoverLayer(id) {
      this.hoverLayerId = id;
    }

    setExplode(value) {
      this.explodeTarget = clamp(value, 0, 1);
    }

    setSoftness(value) {
      this.softness = clamp(value, 0.3, 2.0);
    }

    setWireframe(enabled) {
      this.showWireframe = !!enabled;
    }

    _setState(next) {
      if (this.state !== next) {
        this.state = next;
        this.onStateChange(next);
      }
    }

    _updateStateMachine(dt) {
      // Decay energies
      this.pointer.shakeEnergy = Math.max(0, this.pointer.shakeEnergy - dt * 0.65);
      const overHat =
        this.pointer.inside &&
        this.pointer.charU > 0.28 &&
        this.pointer.charU < 0.72 &&
        this.pointer.charV > 0.08 &&
        this.pointer.charV < 0.46;
      if (!overHat) {
        this.pointer.patAccum = Math.max(0, this.pointer.patAccum - dt * 1.4);
      }

      if (this.manualAction) {
        this.manualActionTimer -= dt;
        if (this.manualActionTimer <= 0) {
          this.manualAction = null;
        } else {
          this._setState(this.manualAction);
          return;
        }
      }

      if (!this.pointer.inside || this.explodeTarget > 0.25) {
        this._setState('idle');
        return;
      }

      if (this.pointer.shakeEnergy > 0.55) {
        this._setState('excited');
      } else if (this.pointer.patAccum > 0.28) {
        this._setState('pat');
      } else if (this.pointer.nx < -0.58) {
        this._setState('peek_left');
      } else if (this.pointer.nx > 0.58) {
        this._setState('peek_right');
      } else {
        this._setState('idle');
      }
    }

    _stepPhysics(dt) {
      const t = this.time;
      const S = this.springs;
      const s = this.softness;

      // Base mouse tracking targets
      let tx = this.pointer.inside ? clamp(this.pointer.nx, -1, 1) : Math.sin(t * 0.55) * 0.12;
      let ty = this.pointer.inside ? clamp(this.pointer.ny, -1, 1) : Math.cos(t * 0.42) * 0.06;

      // State-specific choreography targets
      let bodySwayT = tx * 0.048;
      let bodyHopT = 0;
      let bodySquashT = Math.sin(t * 2.15) * 0.022; // organic breathing
      let headTiltT = tx * 0.13 + Math.sin(t * 1.05) * 0.015;
      let headBobT = ty * 0.018 + Math.sin(t * 2.15 - 0.5) * 0.006;
      let headSquashT = 0;
      let pomX_T = -tx * 0.022 + Math.sin(t * 1.9) * 0.006;
      let pomY_T = Math.sin(t * 2.15 - 1.1) * 0.008;
      let scarfSwingT = -tx * 0.042 + Math.sin(t * 1.45) * 0.012;
      let scarfLiftT = 0;
      let candyL_T = Math.sin(t * 1.8) * 0.04 - tx * 0.06;
      let candyR_T = -Math.sin(t * 1.8 + 0.7) * 0.04 - tx * 0.06;
      let blushT = 0;

      if (this.state === 'pat') {
        const rub = Math.sin(t * 7.5);
        headSquashT = 0.11 + Math.abs(rub) * 0.035;
        headBobT = 0.026;
        headTiltT = tx * 0.18 + rub * 0.065;
        bodySquashT = 0.055;
        candyL_T = -0.18 + Math.sin(t * 9.5) * 0.12;
        candyR_T = 0.18 - Math.sin(t * 9.5) * 0.12;
        pomY_T = 0.022;
        blushT = 0.75;
      } else if (this.state === 'peek_left') {
        tx = Math.min(tx, -0.82);
        bodySwayT = -0.068;
        headTiltT = -0.19 + Math.sin(t * 2.6) * 0.022;
        headBobT = 0.010; // nestle snugly into collar during deep curious tilt
        candyL_T = -0.22 + Math.sin(t * 4.2) * 0.07; // left candy perks up curiously!
        candyR_T = 0.10;
        scarfSwingT = 0.085;
        pomX_T = 0.048;
      } else if (this.state === 'peek_right') {
        tx = Math.max(tx, 0.82);
        bodySwayT = 0.068;
        headTiltT = 0.19 + Math.sin(t * 2.6) * 0.022;
        headBobT = 0.010; // nestle snugly into collar during deep curious tilt
        candyR_T = 0.22 + Math.sin(t * 4.2) * 0.07; // right candy perks up curiously!
        candyL_T = -0.10;
        scarfSwingT = -0.085;
        pomX_T = -0.048;
      } else if (this.state === 'excited') {
        const bounce = Math.abs(Math.sin(t * 10.5));
        const shimmy = Math.sin(t * 10.5);
        bodyHopT = -bounce * 0.055;
        bodySquashT = (0.5 - bounce) * 0.11;
        bodySwayT = shimmy * 0.065;
        headTiltT = shimmy * 0.22;
        pomX_T = -shimmy * 0.075;
        pomY_T = bounce * 0.032;
        scarfSwingT = -shimmy * 0.14;
        scarfLiftT = bounce * 0.04;
        candyL_T = -0.26 + Math.sin(t * 14) * 0.24;
        candyR_T = 0.26 + Math.sin(t * 14) * 0.24;
        blushT = 0.55;
        if (Math.random() < dt * 8) {
          const rect = this.canvas.getBoundingClientRect();
          this.onEmitParticles('sparkle', rect.left + rect.width * 0.5, rect.top + rect.height * 0.35);
        }
      } else if (this.state === 'wave') {
        const hop = Math.abs(Math.sin(t * 6.8));
        bodyHopT = -hop * 0.032;
        bodySquashT = (0.4 - hop) * 0.06;
        headTiltT = Math.sin(t * 6.8) * 0.12;
        candyL_T = -0.24 + Math.sin(t * 13.5) * 0.28;
        candyR_T = 0.24 + Math.cos(t * 13.5) * 0.28;
        scarfSwingT = -Math.sin(t * 6.8) * 0.075;
        pomX_T = -Math.sin(t * 6.8) * 0.04;
        blushT = 0.35;
      } else if (this.state === 'shy') {
        headBobT = 0.042; // tuck head cozily down into collar
        headSquashT = 0.08;
        headTiltT = Math.sin(t * 5.2) * 0.11;
        bodySquashT = 0.075;
        candyL_T = 0.20; // candies droop inward bashfully
        candyR_T = -0.20;
        pomX_T = -Math.sin(t * 5.2) * 0.03;
        blushT = 1.0;
      }

      // Reduce animation amplitude smoothly when inspecting exploded layers
      const ex = S.explode.x;
      const liveMul = 1.0 - ex * 0.65;

      S.lookX.target = tx * liveMul;
      S.lookY.target = ty * liveMul;
      S.bodySway.target = bodySwayT * liveMul;
      S.bodyHop.target = bodyHopT * liveMul;
      S.bodySquash.target = bodySquashT * liveMul;
      S.headTilt.target = headTiltT * liveMul;
      S.headBob.target = headBobT * liveMul;
      S.headSquash.target = headSquashT * liveMul;
      S.pompomX.target = pomX_T * liveMul;
      S.pompomY.target = pomY_T * liveMul;
      S.scarfSwing.target = scarfSwingT * liveMul;
      S.scarfLift.target = scarfLiftT * liveMul;
      S.scarfUpperPom.target = (-S.headTilt.v * 0.008 + Math.sin(t * 2.4) * 0.006) * liveMul;
      S.candyL.target = candyL_T * liveMul;
      S.candyR.target = candyR_T * liveMul;
      S.explode.target = this.explodeTarget;
      S.blushGlow.target = blushT * liveMul;

      for (const key in S) {
        S[key].step(dt, s);
      }

      // Secondary coupling: head acceleration drives pompom & scarf lag
      S.pompomX.impulse(-S.headTilt.v * dt * 0.22);
      S.scarfSwing.impulse(-S.bodySway.v * dt * 0.85);
    }

    _deformAllMeshes() {
      const gl = this.gl;
      const S = this.springs;

      const lx = S.lookX.x;
      const ly = S.lookY.x;
      const sway = S.bodySway.x;
      const hop = S.bodyHop.x;
      const bSquash = S.bodySquash.x;
      const hTilt = S.headTilt.x;
      const hBob = S.headBob.x;
      const hSquash = S.headSquash.x;
      const pomX = S.pompomX.x;
      const pomY = S.pompomY.x;
      const scSwing = S.scarfSwing.x;
      const scLift = S.scarfLift.x;
      const scUpPom = S.scarfUpperPom.x;
      const cLAng = S.candyL.x;
      const cRAng = S.candyR.x;
      const ex = S.explode.x;

      // Grounded base pivot of red knitted body
      const baseX = 0.511;
      const baseY = 0.912;

      // Shared neck/head pivot after body sway & squash-stretch
      const bodySy = 1.0 - bSquash;
      const bodySx = 1.0 / Math.sqrt(Math.max(0.75, bodySy));
      const neckRestX = 0.495;
      const neckRestY = 0.468;

      const neckX = baseX + (neckRestX - baseX) * bodySx + sway + lx * 0.015;
      const neckY = baseY + (neckRestY - baseY) * bodySy + hop + hBob;

      for (const layer of this.layers) {
        const id = layer.cfg.id;
        const z = layer.cfg.zDepth;
        const rest = layer.restUV;
        const pos = layer.dynPos;
        const shade = layer.dynShade;
        const n = layer.numVerts;

        // 2.5D parallax offset based on Z depth (vertical parallax kept gentle so hat never lifts off collar)
        const paraX = lx * z * 0.054;
        const paraY = ly * z * 0.018;

        // Exploded Layer Inspector offset
        const exOffX = layer.cfg.explodeOffset[0] * ex * 0.62;
        const exOffY = layer.cfg.explodeOffset[1] * ex * 0.52;

        for (let k = 0; k < n; k++) {
          const i2 = k * 2;
          const u = rest[i2];
          const v = rest[i2 + 1];

          let x = u;
          let y = v;
          let sh = 0.0;

          if (id === 'body') {
            // Smooth bend from grounded bottom hem upward
            const hFactor = clamp((baseY - v) / (baseY - 0.45), 0, 1.15);
            const bendW = Math.pow(hFactor, 1.35);

            // Volume-preserving breathing & squash-stretch
            const dx = (u - baseX) * bodySx;
            const dy = (v - baseY) * bodySy;

            // Cylindrical 2.5D wrap across torso width
            const radial = clamp((u - 0.505) / 0.22, -1, 1);
            const cylBulgeX = lx * (1.0 - radial * radial) * 0.022;
            const cylCurveY = ly * (1.0 - radial * radial) * 0.014 * (0.4 + 0.6 * hFactor);

            x = baseX + dx + sway * bendW + cylBulgeX;
            y = baseY + dy + hop + cylCurveY;

            // Gentle directional knit shading matching 2.5D turn
            sh = radial * lx * 0.075 - ly * (hFactor - 0.5) * 0.04;
          } else if (id === 'hat') {
            // Hat anchored at neck/brim, with patting squash-stretch + secondary top-pompom whip!
            const hatSy = 1.0 - hSquash;
            const hatSx = 1.0 + hSquash * 0.48;

            // Local coords relative to hat brim pivot
            let hx = (u - neckRestX) * hatSx;
            let hy = (v - neckRestY) * hatSy;

            // Upper cone & fluffy white pompom lag/whip smoothly
            const whipW = Math.pow(smoothstep(0.38, 0.12, v), 1.45);
            hx += pomX * whipW;
            hy += pomY * whipW;

            // Rotate hat around brim pivot
            const [rx, ry] = rot2D(neckX + hx, neckY + hy, neckX, neckY, hTilt);

            // Cylindrical 2.5D wrap on the ribbed brim & knitted cone
            const radial = clamp((u - 0.495) / 0.19, -1, 1);
            const cylX = lx * (1.0 - radial * radial) * 0.020;
            const cylY = ly * (1.0 - radial * radial) * 0.014;

            x = rx + paraX + cylX;
            y = ry + paraY + cylY;
            sh = radial * lx * 0.065 + (0.32 - v) * ly * -0.05;
          } else if (id === 'candy_left') {
            // Left rainbow candy pivots behind hat like an expressive ear!
            const pivU = 0.445;
            const pivV = 0.425;
            const [rx, ry] = rot2D(u, v, pivU, pivV, cLAng);
            // Slight flexible tip sway
            const tipW = smoothstep(0.42, 0.24, u);
            const fx = rx + pomX * 0.25 * tipW;
            const fy = ry;
            // Follow parent head transform
            const [hx, hy] = rot2D(
              neckX + (fx - neckRestX),
              neckY + (fy - neckRestY) + hSquash * 0.025,
              neckX,
              neckY,
              hTilt * 0.85
            );
            x = hx + paraX;
            y = hy + paraY;
            sh = -0.02 + lx * 0.04;
          } else if (id === 'candy_right') {
            // Right red-white candy pivots behind hat like an expressive ear!
            const pivU = 0.555;
            const pivV = 0.430;
            const [rx, ry] = rot2D(u, v, pivU, pivV, cRAng);
            const tipW = smoothstep(0.55, 0.76, u);
            const fx = rx + pomX * 0.25 * tipW;
            const fy = ry;
            const [hx, hy] = rot2D(
              neckX + (fx - neckRestX),
              neckY + (fy - neckRestY) + hSquash * 0.025,
              neckX,
              neckY,
              hTilt * 0.85
            );
            x = hx + paraX;
            y = hy + paraY;
            sh = -0.02 - lx * 0.04;
          } else if (id === 'scarf') {
            // Scarf: collar pinned near neck & follows hat tilt slightly so seam stays 100% sealed!
            const collarWeight = 1.0 - smoothstep(0.49, 0.60, v);
            let collarX = baseX + (u - baseX) * bodySx + sway * 0.92;
            let collarY = baseY + (v - baseY) * bodySy + hop + hBob * (0.45 + 0.45 * collarWeight);
            if (collarWeight > 0.001) {
              const [tcx, tcy] = rot2D(collarX, collarY, neckX, neckY, hTilt * 0.45 * collarWeight);
              collarX = tcx;
              collarY = tcy;
            }

            // Pendulum bend weight grows smoothly down the diagonal tail to the bottom pompom
            const tailW = Math.pow(smoothstep(0.51, 0.86, v), 1.55);
            const swingAngle = scSwing * 1.65 * tailW;

            // Pivot pendulum from neck-collar junction (0.50, 0.50)
            const pivX = neckX;
            const pivY = neckY + 0.035;
            const [px, py] = rot2D(collarX, collarY, pivX, pivY, swingAngle);

            // Subtle independent bounce on the upper-right fluffy pompom (u > 0.62, v < 0.64)
            const upPomMask = smoothstep(0.60, 0.68, u) * (1.0 - smoothstep(0.58, 0.66, v));
            const upPomDx = scUpPom * 0.9 * upPomMask;
            const upPomDy = (Math.abs(scUpPom) * 0.4 - scLift * 0.5) * upPomMask;

            // Gentle lift of the dangling scarf tail during hops
            const liftY = -scLift * tailW;

            // 2.5D cylindrical offset so scarf hugs the rounded chest
            const radial = clamp((u - 0.505) / 0.26, -1, 1);
            const cylX = lx * (1.0 - radial * radial * 0.6) * 0.022;

            x = px + paraX + cylX + upPomDx;
            y = py + paraY + liftY + upPomDy;
            sh = radial * lx * 0.07;
          }

          pos[i2] = x + exOffX;
          pos[i2 + 1] = y + exOffY;
          shade[k] = sh;
        }

        gl.bindBuffer(gl.ARRAY_BUFFER, layer.posBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
        gl.bindBuffer(gl.ARRAY_BUFFER, layer.shadeBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, shade);
      }
    }

    _render() {
      const gl = this.gl;
      const w = this.canvas.width;
      const h = this.canvas.height;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.useProgram(this.prog);
      gl.uniform2f(this.loc.u_resolution, w, h);
      gl.uniform2f(this.loc.u_stageCenter, this.stageCenter[0], this.stageCenter[1]);
      gl.uniform2f(this.loc.u_stageSize, this.stageSize[0], this.stageSize[1]);
      gl.uniform1i(this.loc.u_tex, 0);

      const ex = this.springs.explode.x;
      const blush = this.springs.blushGlow.x;

      for (const layer of this.layers) {
        const id = layer.cfg.id;
        if (!this.visibility[id] || !layer.texture) continue;

        let opacity = 1.0;
        if (this.soloLayerId && this.soloLayerId !== id) {
          opacity = 0.14;
        }
        const highlight = this.hoverLayerId === id ? 1.0 : 0.0;

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, layer.texture);
        gl.bindVertexArray(layer.vao);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, layer.ibo);

        // Pass 1: Soft dynamic contact shadow cast onto lower layers (fades out during Exploded View)
        if (layer.cfg.castShadow && opacity > 0.5 && ex < 0.85) {
          const shadowFade = (1.0 - ex / 0.85) * layer.cfg.shadowAlpha;
          const sx = layer.cfg.shadowOffset[0] - this.springs.lookX.x * 0.008;
          const sy = layer.cfg.shadowOffset[1] - this.springs.lookY.x * 0.005;
          gl.uniform2f(this.loc.u_extraOffset, sx, sy);
          gl.uniform1f(this.loc.u_opacity, shadowFade);
          gl.uniform1f(this.loc.u_shadowMode, 1.0);
          gl.uniform1f(this.loc.u_highlight, 0.0);
          gl.uniform3f(this.loc.u_warmTint, 0, 0, 0);
          gl.drawElements(gl.TRIANGLES, layer.triCount, gl.UNSIGNED_SHORT, 0);
        }

        // Pass 2: Main texture-faithful layer pass
        gl.uniform2f(this.loc.u_extraOffset, 0.0, 0.0);
        gl.uniform1f(this.loc.u_opacity, opacity);
        gl.uniform1f(this.loc.u_shadowMode, 0.0);
        gl.uniform1f(this.loc.u_highlight, highlight);
        // Subtle rosy warm glow when patted or shy
        const warmR = blush * 0.032;
        const warmG = blush * 0.014;
        const warmB = blush * 0.008;
        gl.uniform3f(this.loc.u_warmTint, warmR, warmG, warmB);
        gl.drawElements(gl.TRIANGLES, layer.triCount, gl.UNSIGNED_SHORT, 0);

        // Optional live Live2D mesh wireframe visualization
        if (this.showWireframe && opacity > 0.3) {
          gl.useProgram(this.wireProg);
          gl.uniform2f(this.wireLoc.u_resolution, w, h);
          gl.uniform2f(this.wireLoc.u_stageCenter, this.stageCenter[0], this.stageCenter[1]);
          gl.uniform2f(this.wireLoc.u_stageSize, this.stageSize[0], this.stageSize[1]);
          gl.uniform2f(this.wireLoc.u_extraOffset, 0.0, 0.0);
          gl.uniform4f(this.wireLoc.u_wireColor, 0.98, 0.84, 0.45, 0.24);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, layer.wireIbo);
          gl.drawElements(gl.LINES, layer.lineCount, gl.UNSIGNED_SHORT, 0);
          gl.useProgram(this.prog);
        }
      }

      gl.bindVertexArray(null);
    }

    _startLoop() {
      const tick = (now) => {
        const dt = Math.min(0.033, Math.max(0.004, (now - this.lastFrameTime) / 1000));
        this.lastFrameTime = now;
        this.time += dt;

        this._updateStateMachine(dt);
        this._stepPhysics(dt);
        this._updateDynamicStageLayout();
        this._deformAllMeshes();
        this._render();

        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }

    getGroundShadowParams() {
      // Exposed so the cozy tabletop shadow syncs with hop, sway, and drawer centering!
      return {
        offsetX: this.springs.bodySway.x * 0.55 + this.springs.lookX.x * 0.015,
        stageShiftCss: this.springs.stageShiftX.x / this.dpr,
        hop: -this.springs.bodyHop.x,
        squash: this.springs.bodySquash.x,
        explode: this.springs.explode.x,
      };
    }
  }

  global.SantaLive2DEngine = SantaLive2DEngine;
  global.SANTA_LAYER_CONFIGS = LAYER_CONFIGS;
})(window);
