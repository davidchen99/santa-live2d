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
      ctx.quadraticCurveTo(x + cw * 0.36, y + rh * 0.55, x + cw * 0.48, y + rh * 0.9);
      ctx.stroke();
      // Right loop of V-stitch
      ctx.strokeStyle = '#ececec';
      ctx.beginPath();
      ctx.moveTo(x + cw * 0.78, y + rh * 0.14);
      ctx.quadraticCurveTo(x + cw * 0.64, y + rh * 0.55, x + cw * 0.52, y + rh * 0.9);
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

// Scan the inside of the garment row by row. Keep a full stitch on each
// mirror boundary and remove the broad lighting gradient of the photograph.
function knitPatch(img, kind, width, height, repeats) {
  const [c, ctx] = makeCanvas(width, height);
  const isCuff = kind === 'cuff',
    isBody = kind === 'body';
  const fallback = isCuff ? '#fff4df' : '#b51126';
  ctx.fillStyle = fallback;
  ctx.fillRect(0, 0, width, height);
  if (img) {
    for (let y = 0; y < height; y++) {
      const t = y / height;
      const sy = isBody ? 570 + t * 405 : isCuff ? 411 + t * 108 : 258 + t * 139;
      const x0 = isBody ? 354 - 25 * t : isCuff ? 397 : 387 - 55 * Math.min(1, t * 1.55);
      const x1 = isBody ? 489 + 16 * t : isCuff ? 506 : 495 + 8 * t;
      ctx.drawImage(img, x0, sy, x1 - x0, 1.2, 0, y, width / 2, 1);
    }
    ctx.save();
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(c, 0, 0, width / 2, height, 0, 0, width / 2, height);
    ctx.restore();
  } else if (isBody) {
    for (let x = 0; x <= width; x += width / 2) {
      for (let y = x ? height / 4 : 0; y <= height; y += height / 2) {
        ctx.beginPath();
        ctx.moveTo(x, y - height / 4);
        ctx.lineTo(x + width / 4, y);
        ctx.lineTo(x, y + height / 4);
        ctx.lineTo(x - width / 4, y);
        ctx.fillStyle = '#83091e';
        ctx.fill();
      }
    }
  } else if (!isCuff) {
    ctx.strokeStyle = '#fff7e8';
    ctx.lineWidth = 10;
    for (let x = 32; x < width; x += 128) {
      for (let j = 0; j < 3; j++) {
        const y = height * 0.72 + j * 11;
        ctx.beginPath();
        ctx.moveTo(x - 13, y - 11);
        ctx.lineTo(x, y + 7);
        ctx.lineTo(x + 13, y - 11);
        ctx.stroke();
      }
    }
  }
  const [b, bc] = makeCanvas(width, height);
  const pixels = ctx.getImageData(0, 0, width, height);
  const data = pixels.data,
    relief = bc.createImageData(width, height);
  const rand = seeded(751);
  for (let i = 0; i < data.length; i += 4) {
    const u = ((i / 4) % width) / width;
    const v = Math.floor(i / 4 / width) / height;
    const grain = rand() - 0.5;
    const value = data[i] * 0.68 + data[i + 1] * 0.32;
    const compensation = isBody ? 0.94 + u * (1 - u) * 0.99 : 1;
    const column = u * (isBody ? 82 : isCuff ? 16 : 23);
    const stitch = Math.cos(2 * Math.PI * (v * (isBody ? 86 : 13) + 0.27 * Math.cos(column * 6.283)));
    const gain = compensation * (isCuff ? 1.08 : 1.12) + grain * 0.104 + stitch * 0.036;
    data[i] = data[i] * gain + 4;
    data[i + 1] = data[i + 1] * gain + (isCuff ? 4 : 5);
    data[i + 2] = data[i + 2] * gain + (isCuff ? 12 : 10);
    const h = value * 0.74 + 22 + grain * 29 + 12 * stitch;
    relief.data.set([h, h, h, 255], i);
  }
  ctx.putImageData(pixels, 0, 0);
  bc.putImageData(relief, 0, 0);
  const color = toTex(c, { repeatX: repeats });
  const bump = toTex(b, { repeatX: repeats, srgb: false });
  // Move mirror planes away from the centre of the face.
  color.offset.x = bump.offset.x = isBody ? 0.22 : 0.125;
  return [color, bump];
}

export function seeded(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function scarfWeave() {
  const [c, ctx] = makeCanvas(512, 256);
  const [b, bc] = makeCanvas(512, 256);
  const rand = seeded(116);
  const color = (i) => ((i % 13) + 13) % 13 < 7;
  ctx.fillStyle = '#730f1f';
  ctx.fillRect(0, 0, 512, 256);
  bc.fillStyle = '#222';
  bc.fillRect(0, 0, 512, 256);
  for (let i = -1; i <= 52; i++) {
    for (let j = -1; j <= 24; j++) {
      const x = (i * 512) / 52 + Math.sin(j * 0.7854) * 2;
      const y = (j * 256) / 24 + rand() * 1.6;
      for (const s of [-1, 1]) {
        const shade = rand() * 22;
        for (const g of [ctx, bc]) {
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(x - 4, y + s * 4);
          g.quadraticCurveTo(x - 1, y + s * 2, x + 6.8, y);
          g.strokeStyle = g === bc ? '#666' : color(i) ? '#8e071b' : '#bb9e84';
          g.lineWidth = 6.4;
          g.stroke();
          g.strokeStyle = g === bc ? '#bbb' : color(i) ? 'rgb(' + (176 + shade) + ',12,35)' : '#ffedd8';
          g.lineWidth = 4.7;
          g.stroke();
          g.strokeStyle = g === bc ? '#efefef' : 'rgba(255,241,220,.32)';
          g.lineWidth = 1.3;
          g.stroke();
        }
      }
    }
  }
  return [toTex(c), toTex(b, { srgb: false })];
}

// The spiral advances by an integral period across the UV seam. A single
// longitudinal stripe continues around the bend and over its rounded end.
function sugarSpiral(rainbow) {
  const [c, ctx] = makeCanvas(512, 128);
  const palette = rainbow
    ? [
        [0, '#143856'],
        [0.22, '#116c84'],
        [0.39, '#fff0d1'],
        [0.45, '#be1b34'],
        [0.56, '#fff3d9'],
        [0.65, '#285d39'],
        [0.88, '#f5ab2b'],
      ]
    : [
        [0, '#ba071b'],
        [0.29, '#ef3941'],
        [0.34, '#fff4dc'],
        [0.73, '#df263d'],
        [0.81, '#fff0df'],
      ];
  for (let y = 0; y < 128; y++) {
    for (let j = -1; j <= 4; j++) {
      const x = j * 128 + (rainbow ? -y : y);
      palette.forEach(([offset, col], i) => {
        ctx.fillStyle = col;
        ctx.fillRect(x + offset * 128, y, ((palette[i + 1]?.[0] ?? 1) - offset) * 128 + 1, 1);
      });
    }
  }
  return toTex(c);
}

function flock() {
  const [c, ctx] = makeCanvas(128, 128);
  const rand = seeded(41);
  ctx.lineCap = 'round';
  for (let i = 0; i < 170; i++) {
    const x = 18 + rand() * 92;
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.22 + rand() * 0.65) + ')';
    ctx.lineWidth = 0.55 + rand() * 2.4;
    ctx.beginPath();
    ctx.moveTo(x, 126);
    ctx.quadraticCurveTo(x + rand() * 35 - 17, 56, x + rand() * 31 - 16, 2 + rand() * 82);
    ctx.stroke();
  }
  return toTex(c, { wrap: THREE.ClampToEdgeWrapping });
}

export async function createSantaKnitTextures() {
  const [bodyImg, hatImg] = await Promise.all([loadLayerImage('01_body.png'), loadLayerImage('05_hat.png')]);
  const [bodyMap, bodyBump] = knitPatch(bodyImg, 'body', 512, 512, 4);
  const [hatConeMap, hatBump] = knitPatch(hatImg, 'hat', 512, 256, 2);
  const [hatCuffMap, cuffBump] = knitPatch(hatImg, 'cuff', 512, 256, 5);
  const [scarfMap, scarfBump] = scarfWeave();
  return {
    bodyMap,
    bodyBump,
    hatConeMap,
    hatBump,
    hatCuffMap,
    cuffBump,
    scarfMap,
    scarfBump,
    rainbowCandyMap: sugarSpiral(true),
    peppermintCandyMap: sugarSpiral(false),
    knitBump: createKnitBumpTexture(5, 1),
    pompomBump: createFluffyPompomBump(),
    fuzzMap: flock(),
  };
}

// Per-pixel, repeatable material grain. All image sources are local canvases.
function surface(w, h, paint, repeats = 1) {
  const [c, ctx] = makeCanvas(w, h);
  const img = ctx.createImageData(w, h);
  const rand = seeded(133);
  for (let i = 0; i < w * h; i++) {
    const [r, g, b] = paint(i % w, Math.floor(i / w), rand() - 0.5);
    img.data[i * 4] = r;
    img.data[i * 4 + 1] = g;
    img.data[i * 4 + 2] = b;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return toTex(c, { repeatX: repeats, repeatY: repeats });
}

export function radialMap(stops, size = 128) {
  const [c, ctx] = makeCanvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [t, color] of stops) g.addColorStop(t, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return toTex(c, { wrap: THREE.ClampToEdgeWrapping });
}

function snowfield(rand) {
  const [c, ctx] = makeCanvas(1024, 1024);
  ctx.fillStyle = '#d3e2f7';
  ctx.fillRect(0, 0, 1024, 1024);
  // A 32 m local snow blanket uses the same x,z coordinates as the walk mesh.
  ctx.translate(512, 512);
  ctx.scale(32, 32);
  const stain = (x, z, r, rgb, opacity) => {
    const g = ctx.createRadialGradient(x, z, 0, x, z, r);
    g.addColorStop(0, 'rgba(' + rgb + ',' + opacity + ')');
    g.addColorStop(0.44, 'rgba(' + rgb + ',' + opacity * 0.59 + ')');
    g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, z - r, 2 * r, 2 * r);
  };
  for (let i = 0; i < 900; i++) {
    const a = rand() * 6.283,
      r = rand() * 17;
    stain(r * Math.sin(a), r * Math.cos(a), rand() * 1.8 + 0.25, i % 2 ? '109,134,180' : '255,255,255', 0.12);
  }
  for (const [x, z, r] of [
    [0, 0, 3.6],
    [2.3, 3.8, 2.18],
    [-5.8, 0.2, 3],
    [5.8, -4.6, 4.1],
    [6.8, 2.2, 1.9],
  ]) {
    stain(x, z, r, '34,42,76', 0.76);
  }
  for (let i = 0; i < 180; i++) {
    const a = i * 2.39996,
      r = 2.78 + 0.26 * Math.sin(3 * a) + (rand() - 0.5) * 0.98;
    const x = r * Math.sin(a),
      z = r * Math.cos(a);
    stain(x, z, rand() * 0.17 + 0.06, '158,144,143', 0.25);
  }
  return toTex(c, { wrap: THREE.ClampToEdgeWrapping });
}

function firSprig(rand) {
  const [c, g] = makeCanvas(256, 256);
  const line = (x, y, x2, y2, size, col) => {
    g.strokeStyle = col;
    g.lineWidth = size;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x2, y2);
    g.stroke();
  };
  // Fan of drooping shoots, from the stem in the top centre to frayed tips.
  for (let j = -4; j <= 4; j++) {
    const dx = j * 26,
      dy = 230 - Math.abs(j) * 25 + rand() * 12;
    const x = 128 + dx,
      y = dy;
    line(128, 0, x, y, 6, '#55473a');
    for (let i = 0; i < 92; i++) {
      const t = rand(),
        px = 128 + dx * t,
        py = dy * t;
      const end = (i % 2 ? 1 : -1) * (6 + rand() * 16) * (1.3 - 0.75 * t);
      line(
        px,
        py,
        px + end + dx * 0.071,
        py + 9 + rand() * 16,
        2.3 + rand() * 2.4,
        ['#4d8869', '#205343', '#96b69a', '#376949', '#739376'][i % 5]
      );
    }
  }
  return toTex(c, { wrap: THREE.ClampToEdgeWrapping });
}

export function chalkMenu() {
  const [c, g] = makeCanvas(512, 512);
  const rand = seeded(282);
  g.fillStyle = '#102b2a';
  g.fillRect(0, 0, 512, 512);
  g.strokeStyle = '#cda777';
  g.lineWidth = 3;
  g.strokeRect(18, 18, 476, 476);
  g.fillStyle = '#ffd693';
  g.textAlign = 'center';
  g.font = 'italic bold 45px Georgia, serif';
  g.fillText('Christmas Café', 256, 90);
  g.font = 'bold 24px Georgia, serif';
  g.fillText('✧    —   MENU   —    ✧', 256, 142);
  ['热红酒', '肉桂可可', '手作拐杖糖'].forEach((s, i) => {
    g.save();
    g.translate(56, 221 + i * 96);
    g.rotate(-0.025 + 0.015 * i);
    g.fillStyle = '#fff6db';
    g.textAlign = 'left';
    g.font = 'bold 43px KaiTi, STKaiti, serif';
    g.fillText(s, 0, 0);
    g.font = 'italic 22px Georgia, serif';
    g.fillStyle = '#c7dac0';
    g.fillText(['Mulled wine', 'Cinnamon cocoa', 'Candy cane'][i], 1, 32);
    g.font = 'italic 37px Georgia, serif';
    g.fillStyle = '#ffd693';
    g.fillText(['28', '22', '12'][i], 332, 0);
    g.restore();
  });
  for (let i = 0; i < 23000; i++) {
    g.fillStyle = i % 2 ? '#fcf9ed12' : '#0e241f75';
    g.fillRect(rand() * 512, rand() * 512, 1 + rand() * 2, 1);
  }
  return toTex(c);
}

export function createDioramaTextures() {
  const rand = seeded(1219),
    { sin, cos, exp, abs, PI } = Math;
  const snowGroundMap = snowfield(rand);
  const snowBump = surface(
    256,
    256,
    (x, y, n) => {
      const v = 152 + 102 * n + 16 * sin(0.22 * x) * sin(0.16 * y + 0.05 * x);
      return [v, v, v];
    },
    22
  );
  snowBump.colorSpace = THREE.NoColorSpace;
  const woodMap = surface(512, 256, (x, y, n) => {
    const a = (x * PI) / 256;
    const ring = Math.hypot((x - 192) * 0.38, y - 114);
    const knot = exp((-ring * ring) / 300);
    const g = y + sin(a + y * 0.07) * 2.1 + 1.6 * cos(3 * a - 0.05 * y) + knot * 15;
    const l =
      211 +
      13 * sin(g * 0.35) +
      8 * sin(g * 1.7) +
      8 * sin(g * 0.74) -
      25 * cos(g * 0.48) ** 16 +
      n * 39 -
      knot * (46 + 45 * cos(ring));
    return [l + 25, l - 4, l - 23];
  });
  const stone = surface(256, 256, (x, y, n) => {
    const grain =
      195 +
      44 * n +
      12 * sin(x * 0.19 + sin(y * 0.14)) * cos(y * 0.24) +
      11 * sin(x * 0.53 + cos(y * 0.28)) +
      11 * cos(x * 0.04 + y * 0.14) * cos(y * 0.08);
    return [grain + 8, grain + 2, grain];
  });
  const plaid = surface(256, 256, (x, y, n) => {
    let a = x % 64,
      b = y % 64;
    const crossing = (a < 24) + (b < 24);
    const stripe = a < 3 || b < 3 || abs(a - 41) < 1.7 || abs(b - 41) < 1.7;
    const v = 15 * sin(((x - y) * PI) / 2) + 16 * n;
    return stripe ? [237 + v, 188 + v, 101 + v] : [173 - 72 * crossing + v, 29 + crossing * 11 + v, 38 + v];
  });
  const awningMap = surface(256, 256, (x, y, n) => {
    const v = n * 25 + 11 * sin((x / 256) * PI * 16);
    return x % 32 < 16 ? [173 + v, 26 + v, 41 + v] : [241 + v, 213 + v, 163 + v];
  });
  const windowMap = surface(256, 256, (x, y, n) => {
    const fog = ((x - 128) ** 2 + (y - 128) ** 2) / 31000;
    const light = sin(0.019 * y + 1) * 29 + n * (13 + fog * 79) + 11 * cos(0.09 * x + 0.025 * y);
    return [255 - 52 * fog + light, 177 - 57 * fog + light, 90 + 16 * fog + light];
  });
  const rugMap = surface(512, 512, (x, y, n) => {
    const d = Math.hypot(x - 256, y - 256),
      a = Math.atan2(y - 256, x - 256);
    const hoop = abs(d - 202) + abs(sin(24 * a)) * 19;
    const gold = abs(d - 242) < 3 || abs(d - 175) < 2 || abs(hoop - 17) < 3 || abs(d - 154) < 3;
    const v = n * 31 + 7 * sin(y * PI * 0.5) + 7 * cos(x * PI * 0.5);
    return gold ? [227 + v, 180 + v, 109 + v] : [133 + v, 20 + v, 33 + v];
  });
  const shadowBlobMap = radialMap([
    [0, '#170f20c9'],
    [0.55, '#22192d63'],
    [1, '#20132c00'],
  ]);
  const smoke = radialMap([
    [0, '#fffbee9e'],
    [0.4, '#fff9eb65'],
    [0.75, '#fffffe25'],
    [1, '#ffffff00'],
  ]);
  return {
    snowGroundMap,
    snowBump,
    woodMap,
    stone,
    plaid,
    awningMap,
    pineMap: firSprig(rand),
    windowMap,
    rugMap,
    shadowBlobMap,
    smoke,
    menu: chalkMenu(),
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
