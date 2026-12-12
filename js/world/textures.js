/**
 * Handcrafted Miniature Diorama & Real-Photo Knit PBR Texture Generator
 * - Extracts real wool knit texture patches from layers/01_body.png & 05_hat.png for 3D Santa
 * - Generates high-craft procedural Canvas textures & bumpMaps for miniature wood, felt snow,
 *   needle-felted pine, candy spirals, cozy cabin windows, gift wraps, and wooden wish tags.
 */
import * as THREE from '../../vendor/three.module.min.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function toTex(canvas, { repeatX = 1, repeatY = 1, srgb = true, wrap = THREE.RepeatWrapping } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function loadLayerImage(file) {
  return new Promise((resolve) => {
    const tryBundle = () => {
      if (window.LAYER_DATA_URIS && window.LAYER_DATA_URIS[file]) {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = window.LAYER_DATA_URIS[file];
      } else {
        resolve(null);
      }
    };
    if (window.location.protocol === 'file:' && window.LAYER_DATA_URIS && window.LAYER_DATA_URIS[file]) {
      tryBundle();
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = tryBundle;
    img.src = `layers/${file}`;
  });
}

// Create seamless mirrored tile from an image crop so 360° wrapping has zero hard seam
function createMirroredPhotoTile(img, sx, sy, sw, sh, outW = 512, outH = 512) {
  const [c, ctx] = makeCanvas(outW, outH);
  const halfW = outW / 2;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, halfW, outH);
  ctx.save();
  ctx.translate(outW, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, halfW, outH);
  ctx.restore();
  return c;
}

// Procedural fallback + knit bump generator (authentic V-stitch knit relief!)
export function createKnitBumpTexture(repeatX = 6, repeatY = 6) {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#555';
  ctx.fillRect(0, 0, 256, 256);
  const cols = 16;
  const rows = 16;
  const cw = 256 / cols;
  const rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = col * cw;
      const y = r * rh;
      // Left loop of V-stitch
      ctx.strokeStyle = '#d8d8d8';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + cw * 0.22, y + rh * 0.14);
      ctx.quadraticCurveTo(x + cw * 0.36, y + rh * 0.55, x + cw * 0.48, y + rh * 0.90);
      ctx.stroke();
      // Right loop of V-stitch
      ctx.strokeStyle = '#ececec';
      ctx.beginPath();
      ctx.moveTo(x + cw * 0.78, y + rh * 0.14);
      ctx.quadraticCurveTo(x + cw * 0.64, y + rh * 0.55, x + cw * 0.52, y + rh * 0.90);
      ctx.stroke();
    }
  }
  return toTex(c, { repeatX, repeatY, srgb: false });
}

export function createRibbedCuffBump(repeatX = 5, repeatY = 1) {
  const [c, ctx] = makeCanvas(256, 128);
  const ribs = 12;
  const rw = 256 / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * rw;
    const grad = ctx.createLinearGradient(x, 0, x + rw, 0);
    grad.addColorStop(0, '#3a3a3a');
    grad.addColorStop(0.28, '#e8e8e8');
    grad.addColorStop(0.5, '#ffffff');
    grad.addColorStop(0.72, '#dcdcdc');
    grad.addColorStop(1, '#3a3a3a');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, rw, 128);
  }
  // Subtle yarn cross-fibers
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let y = 0; y < 128; y += 8) {
    ctx.fillRect(0, y, 256, 2);
  }
  return toTex(c, { repeatX, repeatY, srgb: false });
}

export function createFluffyPompomBump() {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#888';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 1.5 + Math.random() * 4.5;
    const v = 100 + Math.floor(Math.random() * 145);
    ctx.fillStyle = `rgba(${v},${v},${v},0.36)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTex(c, { repeatX: 2, repeatY: 2, srgb: false });
}

export async function createSantaKnitTextures() {
  const [bodyImg, hatImg] = await Promise.all([
    loadLayerImage('01_body.png'),
    loadLayerImage('05_hat.png'),
  ]);

  // 1. Red diamond-knit body texture (sampled straight from 01_body.png!)
  let bodyCanvas;
  if (bodyImg) {
    // Center clean diamond-knit area of 01_body.png (x: 285..595, y: 550..1030)
    bodyCanvas = createMirroredPhotoTile(bodyImg, 285, 550, 310, 480, 512, 512);
  } else {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#a81316';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#7d0b0e';
    for (let y = 0; y < 512; y += 128) {
      for (let x = 0; x < 512; x += 128) {
        ctx.beginPath();
        ctx.moveTo(x + 64, y + 8);
        ctx.lineTo(x + 118, y + 64);
        ctx.lineTo(x + 64, y + 120);
        ctx.lineTo(x + 10, y + 64);
        ctx.closePath();
        ctx.fill();
      }
    }
    bodyCanvas = c;
  }

  // 2. Hat red cone with white snowflake stitches (clean opaque crop from 05_hat.png — zero top corner shadow!)
  let hatConeCanvas;
  if (hatImg) {
    // Clean opaque red snowflake-stitched cone crop (x: 344..524, y: 268..398)
    hatConeCanvas = createMirroredPhotoTile(hatImg, 344, 268, 180, 130, 512, 256);
  } else {
    const [c, ctx] = makeCanvas(512, 256);
    ctx.fillStyle = '#be0f15';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#f8f2eb';
    ctx.lineWidth = 7;
    for (let x = 42; x < 512; x += 86) {
      ctx.beginPath();
      ctx.moveTo(x - 14, 155);
      ctx.lineTo(x, 190);
      ctx.lineTo(x + 14, 155);
      ctx.stroke();
    }
    hatConeCanvas = c;
  }

  // 3. White ribbed brim cuff (sampled straight from 05_hat.png!)
  let hatCuffCanvas;
  if (hatImg) {
    // Thick white ribbed cuff crop (x: 285..565, y: 405..525)
    hatCuffCanvas = createMirroredPhotoTile(hatImg, 285, 405, 280, 120, 512, 192);
  } else {
    const [c, ctx] = makeCanvas(512, 192);
    ctx.fillStyle = '#f2ebe3';
    ctx.fillRect(0, 0, 512, 192);
    hatCuffCanvas = c;
  }

  // 4. Red-and-white knitted scarf stripe texture
  const [scarfC, sctx] = makeCanvas(512, 128);
  const segs = 8;
  const sw = 512 / segs;
  for (let i = 0; i < segs; i++) {
    sctx.fillStyle = i % 2 === 0 ? '#b70f16' : '#f1eae0';
    sctx.fillRect(i * sw, 0, sw, 128);
    // Subtle yarn stitch ticks
    sctx.fillStyle = i % 2 === 0 ? 'rgba(255,210,200,0.12)' : 'rgba(130,90,80,0.11)';
    for (let y = 4; y < 128; y += 12) {
      for (let x = i * sw + 4; x < (i + 1) * sw; x += 10) {
        sctx.fillRect(x, y, 5, 6);
      }
    }
  }

  // 5. Left Rainbow Candy Cane spiral texture
  const [rainC, rctx] = makeCanvas(256, 256);
  const rainCols = ['#1b7a4b', '#1b5f9e', '#d92b3a', '#f7f3eb', '#e8a82e', '#1a4270'];
  rctx.fillStyle = '#f7f3eb';
  rctx.fillRect(0, 0, 256, 256);
  rctx.save();
  rctx.translate(128, 128);
  rctx.rotate(Math.PI * 0.24);
  for (let i = -14; i < 16; i++) {
    rctx.fillStyle = rainCols[((i % rainCols.length) + rainCols.length) % rainCols.length];
    rctx.fillRect(-260, i * 22, 520, 16);
  }
  rctx.restore();

  // 6. Right Red-and-White Peppermint Candy Cane spiral texture
  const [pepC, pctx] = makeCanvas(256, 256);
  pctx.fillStyle = '#f8f2ec';
  pctx.fillRect(0, 0, 256, 256);
  pctx.save();
  pctx.translate(128, 128);
  pctx.rotate(-Math.PI * 0.24);
  for (let i = -14; i < 16; i++) {
    pctx.fillStyle = i % 2 === 0 ? '#cf232b' : '#f8f2ec';
    pctx.fillRect(-260, i * 26, 520, 15);
    if (i % 2 === 0) {
      pctx.fillStyle = '#e8686d';
      pctx.fillRect(-260, i * 26 + 15, 520, 3);
    }
  }
  pctx.restore();

  return {
    bodyMap: toTex(bodyCanvas, { repeatX: 2, repeatY: 1 }),
    hatConeMap: toTex(hatConeCanvas, { repeatX: 2, repeatY: 1 }),
    hatCuffMap: toTex(hatCuffCanvas, { repeatX: 2, repeatY: 1 }),
    scarfMap: toTex(scarfC, { repeatX: 1, repeatY: 1 }),
    rainbowCandyMap: toTex(rainC, { repeatX: 3, repeatY: 1 }),
    peppermintCandyMap: toTex(pepC, { repeatX: 3, repeatY: 1 }),
    knitBump: createKnitBumpTexture(8, 8),
    cuffBump: createRibbedCuffBump(6, 1),
    pompomBump: createFluffyPompomBump(),
  };
}

export function createDioramaTextures() {
  // 1. Cozy Sparkling Felt-Snow Courtyard Ground (with stone ring path!)
  const [snowC, sctx] = makeCanvas(1024, 1024);
  const grd = sctx.createRadialGradient(512, 512, 40, 512, 512, 512);
  grd.addColorStop(0, '#efe7dc');
  grd.addColorStop(0.55, '#e2dce2');
  grd.addColorStop(1, '#c2c8dc');
  sctx.fillStyle = grd;
  sctx.fillRect(0, 0, 1024, 1024);

  // Subtle warm cobblestone ring path around the central Christmas tree
  sctx.save();
  sctx.translate(512, 512);
  for (let ring = 0; ring < 2; ring++) {
    const rad = ring === 0 ? 155 : 225;
    const count = ring === 0 ? 34 : 46;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const sx = Math.cos(a) * rad + (Math.random() - 0.5) * 6;
      const sy = Math.sin(a) * rad + (Math.random() - 0.5) * 6;
      sctx.save();
      sctx.translate(sx, sy);
      sctx.rotate(a + Math.PI / 2);
      sctx.fillStyle = `rgba(${175 + Math.floor(Math.random() * 24)}, ${158 + Math.floor(Math.random() * 22)}, ${146 + Math.floor(Math.random() * 18)}, 0.42)`;
      sctx.beginPath();
      sctx.roundRect(-14, -9, 28, 18, 6);
      sctx.fill();
      sctx.restore();
    }
  }
  sctx.restore();

  // Soft snow drifts & micro-sparkle dots
  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    const r = 0.8 + Math.random() * 2.4;
    sctx.fillStyle = Math.random() < 0.7 ? 'rgba(255,255,255,0.45)' : 'rgba(180,192,220,0.28)';
    sctx.beginPath();
    sctx.arc(x, y, r, 0, Math.PI * 2);
    sctx.fill();
  }

  // Snow bump map
  const [sbC, sbctx] = makeCanvas(512, 512);
  sbctx.fillStyle = '#808080';
  sbctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2400; i++) {
    const v = 90 + Math.floor(Math.random() * 130);
    sbctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    sbctx.beginPath();
    sbctx.arc(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 8, 0, Math.PI * 2);
    sbctx.fill();
  }

  // 2. Warm Miniature Cedar Wood Planks
  const [woodC, wctx] = makeCanvas(512, 512);
  wctx.fillStyle = '#73452a';
  wctx.fillRect(0, 0, 512, 512);
  const planks = 8;
  const ph = 512 / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * ph;
    const shade = (Math.random() - 0.5) * 18;
    wctx.fillStyle = `rgb(${114 + shade}, ${69 + shade * 0.7}, ${42 + shade * 0.5})`;
    wctx.fillRect(0, y + 2, 512, ph - 3);
    // Grain lines
    wctx.strokeStyle = 'rgba(42,20,10,0.22)';
    wctx.lineWidth = 1.5;
    for (let g = 0; g < 6; g++) {
      wctx.beginPath();
      const gy = y + 6 + Math.random() * (ph - 12);
      wctx.moveTo(0, gy);
      wctx.bezierCurveTo(170, gy + (Math.random() - 0.5) * 8, 340, gy + (Math.random() - 0.5) * 8, 512, gy);
      wctx.stroke();
    }
    wctx.fillStyle = '#3a1f12';
    wctx.fillRect(0, y, 512, 2.5);
  }

  // 3. Red-White Festive Market Awning Stripes
  const [awnC, actx] = makeCanvas(256, 256);
  for (let i = 0; i < 8; i++) {
    actx.fillStyle = i % 2 === 0 ? '#b8252a' : '#f7efe3';
    actx.fillRect(i * 32, 0, 32, 256);
  }
  actx.fillStyle = 'rgba(0,0,0,0.06)';
  for (let y = 0; y < 256; y += 6) actx.fillRect(0, y, 256, 2);

  // 4. Needle-Felted Pine Texture
  const [pineC, pictx] = makeCanvas(256, 256);
  pictx.fillStyle = '#1f5336';
  pictx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    pictx.strokeStyle = Math.random() < 0.5 ? '#2c6d48' : '#163d27';
    pictx.lineWidth = 1.6;
    pictx.beginPath();
    pictx.moveTo(x, y);
    pictx.lineTo(x + (Math.random() - 0.5) * 10, y + 6 + Math.random() * 8);
    pictx.stroke();
  }

  // 5. Glowing Warm Cottage Windowpane
  const [winC, wictx] = makeCanvas(256, 256);
  const wgrd = wictx.createRadialGradient(128, 138, 12, 128, 128, 145);
  wgrd.addColorStop(0, '#fff3c4');
  wgrd.addColorStop(0.55, '#ffbe63');
  wgrd.addColorStop(1, '#c96b2c');
  wictx.fillStyle = wgrd;
  wictx.fillRect(0, 0, 256, 256);
  // Wooden window mullions
  wictx.strokeStyle = '#5b331d';
  wictx.lineWidth = 16;
  wictx.strokeRect(8, 8, 240, 240);
  wictx.lineWidth = 10;
  wictx.beginPath();
  wictx.moveTo(128, 0);
  wictx.lineTo(128, 256);
  wictx.moveTo(0, 128);
  wictx.lineTo(256, 128);
  wictx.stroke();

  // 6. Cozy Woven Knitted Rug for Santa & Cottage
  const [rugC, rgctx] = makeCanvas(256, 256);
  rgctx.fillStyle = '#8b1e24';
  rgctx.fillRect(0, 0, 256, 256);
  rgctx.strokeStyle = '#f2dec1';
  rgctx.lineWidth = 10;
  rgctx.beginPath();
  rgctx.arc(128, 128, 108, 0, Math.PI * 2);
  rgctx.stroke();
  rgctx.strokeStyle = '#d99a4e';
  rgctx.lineWidth = 5;
  rgctx.beginPath();
  rgctx.arc(128, 128, 84, 0, Math.PI * 2);
  rgctx.stroke();

  // 7. Soft Circular Ground Shadow Blob
  const [shC, shctx] = makeCanvas(128, 128);
  const shg = shctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  shg.addColorStop(0, 'rgba(20, 14, 24, 0.52)');
  shg.addColorStop(0.6, 'rgba(20, 14, 24, 0.2)');
  shg.addColorStop(1, 'rgba(20, 14, 24, 0)');
  shctx.fillStyle = shg;
  shctx.fillRect(0, 0, 128, 128);

  return {
    snowGroundMap: toTex(snowC, { repeatX: 1, repeatY: 1, wrap: THREE.ClampToEdgeWrapping }),
    snowBump: toTex(sbC, { repeatX: 6, repeatY: 6, srgb: false }),
    woodMap: toTex(woodC, { repeatX: 2, repeatY: 2 }),
    awningMap: toTex(awnC, { repeatX: 2, repeatY: 1 }),
    pineMap: toTex(pineC, { repeatX: 3, repeatY: 2 }),
    windowMap: toTex(winC, { repeatX: 1, repeatY: 1, wrap: THREE.ClampToEdgeWrapping }),
    rugMap: toTex(rugC, { repeatX: 1, repeatY: 1, wrap: THREE.ClampToEdgeWrapping }),
    shadowBlobMap: toTex(shC, { repeatX: 1, repeatY: 1, wrap: THREE.ClampToEdgeWrapping }),
  };
}

export function createSignTexture(title, subtitle = '') {
  const [c, ctx] = makeCanvas(512, 160);
  // Warm rustic wood plaque
  ctx.fillStyle = '#5d341f';
  ctx.beginPath();
  ctx.roundRect(6, 6, 500, 148, 22);
  ctx.fill();
  ctx.strokeStyle = '#f2c785';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(14, 14, 484, 132, 16);
  ctx.stroke();

  ctx.fillStyle = '#fff5e4';
  ctx.font = 'bold 46px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, subtitle ? 64 : 82);

  if (subtitle) {
    ctx.fillStyle = '#f7cf8d';
    ctx.font = '24px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(subtitle, 256, 114);
  }
  return toTex(c, { repeatX: 1, repeatY: 1, wrap: THREE.ClampToEdgeWrapping });
}

export function createWishTagTexture(wishText, author = '冬日旅人') {
  const [c, ctx] = makeCanvas(256, 320);
  ctx.fillStyle = '#f5e1bd';
  ctx.beginPath();
  ctx.roundRect(8, 8, 240, 304, 18);
  ctx.fill();
  ctx.strokeStyle = '#b93634';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(18, 18, 220, 284, 12);
  ctx.stroke();

  // Top hanging hole
  ctx.fillStyle = '#733721';
  ctx.beginPath();
  ctx.arc(128, 42, 9, 0, Math.PI * 2);
  ctx.fill();

  // Wrap text cleanly into up to 4 lines
  ctx.fillStyle = '#4a2318';
  ctx.font = 'bold 26px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  const chars = Array.from(wishText.trim().slice(0, 28));
  const lines = [];
  for (let i = 0; i < chars.length; i += 7) {
    lines.push(chars.slice(i, i + 7).join(''));
  }
  const startY = 148 - (lines.length - 1) * 18;
  lines.forEach((ln, idx) => {
    ctx.fillText(ln, 128, startY + idx * 36);
  });

  ctx.fillStyle = '#a04e38';
  ctx.font = '20px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(`— ${author.slice(0, 8)}`, 128, 266);

  return toTex(c, { repeatX: 1, repeatY: 1, wrap: THREE.ClampToEdgeWrapping });
}
