import * as T from '../../vendor/three.module.min.js';
import { seeded } from './textures.js';
import {
  PI,
  TAU,
  V,
  group,
  part,
  box,
  plane,
  ball,
  rod,
  path,
  gift,
  lantern,
  sign,
  contact,
  bake,
} from './model-kit.js';

const { sin, cos, exp, abs, hypot, max, min, floor } = Math;
const C = cos(0.24 * PI),
  S = sin(0.24 * PI);
const snow = ['snow', 0xe1eaff];
const pine = ['wood', 0x8b5535];

export function elevation(x, z) {
  const r = hypot(x, z);
  const field =
    0.029 * sin(1.37 * x + z * 0.42) * sin(z * 1.75 - 0.33 * x) +
    0.014 * cos(z * 2.74 + x * 0.92) +
    0.008 * sin(3 * x - 1.56 * z);
  const edge = T.MathUtils.smoothstep(r, 8, 15);
  const stage = T.MathUtils.smoothstep(hypot(x - 2.3, z - 3.8), 1.65, 2.55);
  const centre = T.MathUtils.smoothstep(r, 2, 2.86);
  return -0.01 + field * stage * centre + edge * (0.63 + 0.34 * sin(x * 1.1 + z) + 0.16 * cos(z * 1.5 - 0.34 * x));
}

export function floors(x, z) {
  const dx = x - 5.8,
    dz = z + 4.6;
  const u = dx * C + dz * S,
    v = -dx * S + dz * C;
  if (abs(u) < 2.35 && v > -2 && v < 2.06) return 0.15;
  if (abs(u) < 1.03 && v >= 2.06 && v < 4.94) return 0.148 - (v - 2.06) * 0.03;
  return elevation(x, z);
}

// A recessed boot tread is painted directly onto the deforming walk mesh.
function footprints(map) {
  const ctx = map.image.getContext('2d');
  const way = new T.CatmullRomCurve3([
    new V(-1.5, 0, 7.6),
    new V(0.2, 0, 4.72),
    new V(1.48, 0, 2.53),
    new V(2.92, 0, 1.13),
    new V(2.89, 0, -0.76),
    new V(2.59, 0, -1.17),
  ]);
  for (let i = 0; i < 31; i++) {
    const t = i / 31,
      pt = way.getPointAt(t),
      dir = way.getTangentAt(t);
    const side = i % 2 ? 1 : -1;
    const x = pt.x + dir.z * side * 0.126,
      z = pt.z - dir.x * side * 0.126;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 512 + 32 * x, 512 + 32 * z);
    ctx.rotate(-Math.atan2(dir.x, dir.z) + side * 0.086);
    for (const [y, size] of [
      [1.7, 2.88],
      [-2.37, 1.24],
    ]) {
      const g = ctx.createLinearGradient(-2.25, y - 1.4, 2.25, y + 1.42);
      g.addColorStop(0, '#4f6085c9');
      g.addColorStop(0.51, '#74829d84');
      g.addColorStop(1, '#f7faffc4');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, y, 2.06, size, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  map.needsUpdate = true;
}

function stoneRing(g, rand, r, thickness, bottom, height, n) {
  for (let i = 0; i < n; i++) {
    const a = (TAU * (i + 0.5)) / n;
    const size = (TAU * r) / n,
      h = height * (0.96 + 0.065 * rand());
    const block = group(g, sin(a) * r, bottom, cos(a) * r, a);
    const tint = [0xae9d89, 0x918581, 0xc1b3a5, 0x918d8d, 0xb2a399][floor(rand() * 5)];
    const geo = new T.BoxGeometry(size * 0.971, h, thickness);
    const p = geo.attributes.position;
    for (let j = 0; j < p.count; j++) p.setX(j, p.getX(j) * (1 + p.getZ(j) / r));
    geo.computeVertexNormals();
    part(block, ['stone', tint], geo, 0, h / 2, 0);
    if (rand() < 0.69)
      ball(block, snow, 0, h, -0.05, size * (0.43 + rand() * 0.2), 0.027 + 0.035 * rand(), thickness * 0.47);
  }
}

export function ground(m) {
  footprints(m.tex.snowGroundMap);
  const geo = new T.PlaneGeometry(32, 32, 80, 80);
  geo.rotateX(-PI / 2);
  const p = geo.attributes.position,
    color = [];
  // Ground bounce is evaluated once per vertex, including the contact zones
  // around all lamp bases. It adds no lights to the material shader.
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i);
    p.setY(i, elevation(x, z));
    let glow = 0;
    for (const [a, b, intensity, k] of m.pools) glow += intensity * exp(-((x - a) ** 2 + (z - b) ** 2) * k);
    color.push(0.4 + 2.72 * glow, 0.503 + 0.71 * glow, 0.755 - min(0.47, glow * 0.53));
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  geo.computeVertexNormals();
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    map: m.tex.snowGroundMap,
    bumpMap: m.tex.snowBump,
    bumpScale: 0.006,
    roughness: 0.91,
  });
  m.groundMesh = new T.Mesh(geo, mat);
  m.groundMesh.name = 'SnowGround';
  m.groundMesh.receiveShadow = true;
  m.scene.add(m.groundMesh);
  const rand = seeded(44);
  const deck = group(m.scene, 5.8, 0, -4.6, -PI * 0.24);
  for (let i = 0; i < 11; i++) {
    const z = 2.15 + i * 0.256;
    const y = 0.145 - 0.007 * i;
    box(deck, ['wood', i % 2 ? 0xaf7751 : 0x956447], 0, y - 0.055, z, 1.94 + rand() * 0.11, 0.11, 0.245);
    for (const s of [-1, 1]) {
      rod(deck, 0x382a26, s * 0.72, y + 0.002, z, 0.012, 0.006);
      ball(deck, snow, s * (0.88 + rand() * 0.1), y - 0.008, z, 0.13 + rand() * 0.18, 0.06 + rand() * 0.046, 0.19);
    }
  }
  for (const side of [-1, 1]) {
    for (const z of [2.3, 4.49]) {
      const x = side * 1.09;
      rod(deck, pine, x, 0.235, z, 0.093, 0.55);
      lantern(deck, m.lights, x, 0.502, z, 0.76);
    }
    path(
      deck,
      ['brass', 0x906837],
      [
        [side * 1.09, 0.44, 2.3],
        [side * 1.05, 0.265, 3.4],
        [side * 1.09, 0.44, 4.49],
      ],
      0.023
    );
  }
  bake(deck, m.mat);
  const track = group(m.scene);
  for (let i = 0; i < 23; i++) {
    const a = rand() * TAU,
      r = 2.12 + rand() * 0.68,
      x = r * sin(a),
      z = r * cos(a);
    const cone = group(track, x, elevation(x, z) + 0.045, z, rand() * 6);
    if (i % 3 === 0) {
      for (let j = 0; j < 4; j++)
        ball(
          cone,
          ['wood', j % 2 ? 0x684126 : 0x8a4b22],
          0,
          0,
          j * 0.039,
          0.062 - j * 0.006,
          0.06 - j * 0.006,
          0.037
        );
    } else {
      path(
        cone,
        ['glossy', i % 2 ? 0xfabd56 : 0xc62b35],
        [
          [-0.09, -0.038, 0],
          [-0.02, 0.01, 0.026],
          [0.026, -0.02, 0.058],
          [0.08, -0.033, 0.012],
        ],
        0.011,
        7,
        4
      );
    }
  }
  bake(track, m.mat, null, false);
}

// Lopsided branches with a curled lower lip. Snow follows the same fan
// phase, pooling on top and folding over the drooping branch tips.
function bough(n, phase, snowy, dense) {
  const cols = n * (dense ? 6 : 2);
  const profile = !dense
    ? snowy
      ? [
          [0.91, 0.122],
          [0.807, 0.334],
          [0.012, 0.988],
        ]
      : [
          [0.12, 0.056],
          [1, 0],
          [0.016, 0.967],
        ]
    : snowy
      ? [
          [0.44, 0.44],
          [0.78, 0.184],
          [0.96, 0.076],
          [1, 0.112],
          [0.89, 0.258],
          [0.54, 0.61],
          [0.09, 0.96],
        ]
      : [
          [0.02, 0.025],
          [0.76, -0.058],
          [1, 0],
          [0.84, 0.24],
          [0.51, 0.59],
          [0.08, 1],
        ];
  const p = [],
    uv = [],
    colors = [],
    indices = [];
  for (let j = 0; j < profile.length; j++) {
    const [r, h] = profile[j];
    for (let i = 0; i <= cols; i++) {
      const a = (TAU * i) / cols,
        lobe = 0.5 + 0.5 * cos(n * a + phase + 0.38 * sin(3 * a));
      const tip = 0.68 * lobe + 0.21 * sin(5 * a + phase) + 0.1 * cos(13 * a - phase);
      const size = r * (0.84 + 0.218 * tip + 0.034 * sin(a * 7)) * (snowy ? 0.981 : 1);
      const y = h - (0.31 * tip + 0.038 * cos(21 * a)) * r * r + (snowy ? 0.071 * sin(6 * a + phase) : 0);
      p.push(size * sin(a), y, size * cos(a));
      const c = (snowy ? 0.81 : 0.67) + 0.18 * lobe + 0.1 * cos(a * 9 + phase);
      colors.push(c, c, c);
      uv.push((i / cols) * 6, h);
      const k = j * (cols + 1) + i;
      if (j && i) indices.push(k - cols - 2, k - cols - 1, k - 1, k - 1, k - cols - 1, k);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function pineFan(root, rand, y, r, h, n, phase, detailed, index) {
  const leaf = detailed ? [0x296046, 0x23604d, 0x387350][index % 3] : 0x295748;
  part(root, [detailed ? 'flat' : 'distant', leaf], bough(n, phase, false, detailed), 0, y, 0, r, h, r);
  part(
    root,
    [detailed ? 'snow' : 'distant', detailed ? 0xf4f6ff : 0xc7d9f4],
    bough(n, phase, true, detailed),
    0,
    y,
    0,
    r,
    h,
    r
  );
  if (!detailed) {
    for (let j = 0; j < n * 2; j++) {
      const a = (j * TAU) / (n * 2) + phase;
      const card = plane(
        root,
        ['fir', 0x91aebb],
        sin(a) * r * 0.74,
        y + h * 0.016,
        cos(a) * r * 0.74,
        r * (0.54 + 0.21 * rand()),
        h * (0.52 + rand() * 0.356)
      );
      card.rotation.set(-0.72, a, 0.48 * (rand() - 0.5), 'YXZ');
    }
    return;
  }
  for (let j = 0; j < n * 5; j++) {
    const a = (j * TAU) / (n * 5);
    const f = 0.82 + 0.122 * cos(n * a + phase + 0.38 * sin(3 * a)) + 0.03 * rand();
    const card = plane(
      root,
      ['fir', j % 2 ? 0xe4ffe6 : 0xb4d9ad],
      sin(a) * r * f,
      y + h * (0.02 + 0.14 * rand()),
      cos(a) * r * f,
      r * (0.24 + rand() * 0.17),
      h * (0.55 + 0.42 * rand())
    );
    card.rotation.set(-0.93 + rand() * 0.55, a, 0.58 * (rand() - 0.5), 'YXZ');
  }
}

function topper(parent) {
  const pos = [],
    colors = [];
  const vertex = (i) => {
    const r = i % 2 ? 0.189 : 0.418,
      a = (i * PI) / 5;
    return [sin(a) * r, cos(a) * r, 0];
  };
  for (const s of [-1, 1])
    for (let i = 0; i < 10; i++) {
      pos.push(0, 0, 0.145 * s, ...vertex(i), ...vertex(i + 1));
      const k = i % 2 ? 0.48 : 1;
      colors.push(1, 0.98, 0.65, 1, k, 0.115, 1, k * 0.84, 0.072);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const mesh = new T.Mesh(
    g,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, toneMapped: false })
  );
  mesh.position.y = 5.47;
  mesh.userData.interactive = 'tree';
  parent.add(mesh);
  return mesh;
}

export function christmasFir(m) {
  const rand = seeded(908),
    g = group(m.scene);
  stoneRing(g, rand, 1.89, 0.39, -0.045, 0.17, 31);
  stoneRing(g, rand, 1.53, 0.43, 0.005, 0.306, 26);
  rod(g, ['stone', 0x756664], 0, 0.14, 0, 1.46, 0.28, 1.44, 32);
  ball(g, snow, 0, 0.29, 0, 1.42, 0.106, 1.42);
  rod(g, pine, 0, 0.765, 0, 0.29, 1.15, 0.21);
  const tiers = [
    [1.22, 2.01, 1.1],
    [1.83, 1.82, 1.09],
    [2.4, 1.58, 1.1],
    [2.94, 1.31, 1.06],
    [3.46, 1.05, 0.96],
    [3.94, 0.81, 0.84],
    [4.33, 0.58, 0.71],
    [4.69, 0.338, 0.57],
  ];
  for (let i = 0; i < tiers.length; i++) {
    const [y, r, h] = tiers[i];
    pineFan(g, rand, y, r, h, 16 - i, i * 1.81, true, i);
    const count = 34 - i * 4;
    const wire = [];
    for (let j = 0; j <= count; j++) {
      const a = (j * TAU) / count + i * 0.64;
      const rad = r * (0.995 + 0.034 * sin(a * 5 + i));
      const x = sin(a) * rad,
        z = cos(a) * rad;
      const ly = y + 0.058 + 0.102 * sin(4 * a + i);
      wire.push([x, ly, z]);
      if (j === count) continue;
      m.lights.add(g, x, ly, z, 0.78 + rand() * 0.38, j % 3 ? 0xffab44 : 0xffdb8c, 0.945, 1);
      if ((j + i) % 3 === 0) {
        const size = 0.071 + rand() * 0.043,
          angle = a + 0.11;
        const ornament = group(g, sin(angle) * rad, ly - 0.17, cos(angle) * rad);
        rod(ornament, ['brass', 0xe5b65c], 0, 0.12, 0, 0.017, 0.122);
        ball(
          ornament,
          ['glossy', [0xc41732, 0xffc059, 0x226461, 0xdba45a, 0xbe1724][floor(rand() * 5)]],
          0,
          0,
          0,
          size
        );
      }
    }
    path(g, 0x58422c, wire, 0.009, count * 2, 4);
  }
  const styles = ['cloth', 0x185742, 0xc1232b, 0xcb985d];
  for (let i = 0; i < 12; i++) {
    const a = i * 2.39996,
      r = i % 2 ? 1.59 : 1.28;
    gift(
      g,
      r * sin(a),
      i % 2 ? 0.306 : 0.34,
      r * cos(a),
      0.31 + rand() * 0.25,
      0.23 + rand() * 0.21,
      styles[i % 4],
      i % 3 ? 0xf9c762 : 0x8d1f31,
      a + 0.28
    );
  }
  bake(g, m.mat, 'tree');
  m.treeStar = topper(g);
  m.lights.add(g, 0, 5.47, 0, 3.46, 0xffab36, 1.28, -1);
  m.lights.add(g, 0, 5.47, 0, 1.51, 0xffc355, 1.05);
  sign(g, '平安夜之树', '轻触点亮彩灯', -0.962, 0.287, 1.839, 1.066, 0.291, 'tree', -0.355);
  m.block(0, 0, 2.11);
  m.hot('tree', '✨ 切换圣诞树彩灯', 0, 0, 4.6);
}

export function stage(m) {
  const g = group(m.scene, 2.3, 0, 3.8);
  rod(g, 'rug', 0, 0.017, 0, 1.346, 0.041, 1.34, 48);
  rod(g, pine, 0, 0.096, 0, 0.636, 0.127, 0.615, 40);
  rod(g, ['brass', 0xcc9249], 0, 0.131, 0, 0.625, 0.026, 0.624, 40);
  rod(g, ['wood', 0xb38355], 0, 0.16, 0, 0.611, 0.024, 0.61, 40);
  contact(g, 0, 0.173, 0, 1.23, 1.23);
  gift(g, -0.81, 0.04, 0.44, 0.345, 0.34, 'cloth', 0xeab764, 0.45);
  gift(g, -0.81, 0.388, 0.44, 0.211, 0.166, 0x246259, 0xf9cd89, -0.28);
  gift(g, 0.763, 0.04, 0.31, 0.326, 0.278, 0xb6222f, 0xecc490, -0.37);
  lantern(g, m.lights, 1.088, 0.04, -0.299, 1.25);
  rod(g, pine, -1.06, 0.37, -0.36, 0.049, 0.78);
  bake(g, m.mat);
  sign(g, '手作圣诞老人', '摸摸绒球 · 拆礼物', -1.06, 0.823, -0.33, 1.035, 0.341, 'santa', 0.14);
  m.santa.root.position.set(0, 0.172, 0);
  m.santa.root.scale.setScalar(1.12);
  m.santa.baseYaw = m.santa.currentYaw = -0.34;
  g.add(m.santa.root);
  m.block(2.3, 3.8, 0.88);
  m.block(1.24, 3.44, 0.16);
  m.hot('santa', '🎅 与圣诞老人互动', 2.3, 3.8, 3.55);
}

function strand(m, g, start, end, sag, count) {
  const line = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const p = start.clone().lerp(end, t);
    const dip = 4 * t * (1 - t);
    p.y -= sag * dip;
    line.push(p.toArray());
    if (i && i < count) {
      m.lights.add(g, p.x, p.y - 0.038, p.z, 0.74, i % 4 ? 0xffba68 : 0xffdb92, 0.99, 0, dip * 0.049);
    }
  }
  const wire = path(g, 0x503629, line, 0.011, count + 1, 4);
  const attr = wire.geometry.attributes.position;
  // Keep the terminals fixed and let the middle move with the light sheet.
  const weight = [];
  for (let i = 0; i < attr.count; i++) {
    const t = floor(i / 5) / (count + 1);
    weight.push(4 * t * (1 - t) * 0.049);
  }
  wire.geometry.setAttribute('sway', new T.Float32BufferAttribute(weight, 1));
  const mesh = new T.Mesh(wire.geometry, m.wireMat);
  mesh.raycast = () => {};
  m.scene.add(mesh);
  g.remove(wire);
}

export function skyline(m) {
  const rand = seeded(86);
  const land = group(m.scene),
    cabins = group(m.scene),
    forest = group(m.scene);
  const farSnow = ['distant', 0xbed5f3];
  // Broad rolling foothills and more distant overlapping mountain ridges.
  rod(land, farSnow, 0, -0.53, 0, 43, 0.5, 43, 80);
  for (let i = 0; i < 56; i++) {
    const a = i * 2.39996,
      r = 19 + rand() * 17,
      h = 1.7 + rand() * (r - 16) * 0.46;
    ball(
      land,
      ['distant', r > 27 ? 0x7186a6 : 0xa8c0dd],
      sin(a) * r,
      -1.5,
      cos(a) * r,
      4 + rand() * 6,
      h,
      6 + rand() * 3
    );
  }
  bake(land, m.mat, null, false);
  for (let i = 0; i < 26; i++) {
    const a = ((i + 0.3) * TAU) / 26,
      r = 16.8 + rand() * 4.71;
    const building = group(cabins, sin(a) * r, 0.12 + rand() * 0.89, cos(a) * r, a + PI);
    const h = 1.34 + rand() * 2.1,
      w = 2.2 + rand() * 1.28;
    box(building, ['distant', i % 2 ? 0x714736 : 0x9b7058], 0, h * 0.5, 0, w, h, 2.31);
    for (const s of [-1, 1]) {
      box(building, farSnow, w * 0.27 * s, h + 0.257, 0, w * 0.7, 0.22, 2.71, -s * 0.46);
      for (const y of [h - 0.54, h - 1.48]) {
        if (y < 0.32 || rand() < 0.23) continue;
        const x = w * 0.238 * s;
        box(building, ['luminous', i % 3 ? 0xffb04f : 0xffdb78], x, y, 1.16, 0.43, 0.54, 0.045);
        box(building, ['distant', 0x564341], x, y, 1.19, 0.042, 0.58, 0.03);
        box(building, ['distant', 0x564341], x, y, 1.19, 0.45, 0.045, 0.03);
        m.lights.add(building, x, y, 1.21, 2.22, 0xffad5b, 0.8, -1);
      }
    }
    box(building, ['distant', 0x513639], -0.53, h + 0.54, -0.55, 0.36, 1.26, 0.37);
    box(building, farSnow, -0.53, h + 1.16, -0.55, 0.45, 0.125, 0.44);
  }
  bake(cabins, m.mat, null, false);
  // Shared instanced fir silhouettes carry the branch shapes around the rim.
  for (let variant = 0; variant < 2; variant++) {
    const pineRoot = group(forest);
    rod(pineRoot, ['distant', 0x523825], 0, 0.42, 0, 0.125, 1);
    for (let t = 0; t < 4; t++)
      pineFan(pineRoot, rand, 0.87 + 0.668 * t, 1.14 - 0.223 * t, 1.31 - 0.102 * t, 8 - t, t + variant, false, t);
    bake(pineRoot, m.mat, null, false);
    const batches = pineRoot.children.map((proto) => new T.InstancedMesh(proto.geometry, proto.material, 20));
    const transform = new T.Object3D();
    for (let i = 0; i < 20; i++) {
      const a = (TAU * (2 * i + variant)) / 40 + rand() * 0.105,
        r = 12.4 + rand() * 3.92;
      const s = 0.481 + rand() * 0.657;
      transform.position.set(sin(a) * r, elevation(sin(a) * r, cos(a) * r) - 0.15, cos(a) * r);
      transform.scale.set(s, s * (0.81 + 0.46 * rand()), s);
      transform.rotation.y = a;
      transform.updateMatrix();
      for (const batch of batches) batch.setMatrixAt(i, transform.matrix);
    }
    forest.remove(pineRoot);
    for (const batch of batches) {
      batch.raycast = () => {};
      forest.add(batch);
    }
  }

  const garden = group(m.scene);
  const tops = [];
  m.wind = { value: 0 };
  m.wireMat = new T.ShaderMaterial({
    uniforms: { time: m.wind },
    vertexShader: `attribute float sway;uniform float time;
      void main(){vec3 p=position;p.z+=sway*sin(time*1.32);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `void main(){gl_FragColor=vec4(.105,.084,.078,1.);}`,
  });
  for (const a of [0.08, 0.86, 1.73, 2.46, 3.36, 4.24, 5.12, 5.75]) {
    const r = 9.78,
      x = sin(a) * r,
      z = cos(a) * r;
    const metal = ['brass', 0x443636];
    rod(garden, metal, x, 1.87, z, 0.077, 3.83, 0.049);
    rod(garden, metal, x, 0.247, z, 0.201, 0.52, 0.116);
    rod(garden, ['brass', 0xe1ab5f], x, 3.637, z, 0.084, 0.156);
    lantern(garden, m.lights, x, 3.73, z, 1.63);
    ball(garden, snow, x, 0, z, 0.412, 0.126, 0.408);
    tops.push(new V(x, 3.68, z));
    m.pools.push([x, z, 0.86, 0.53]);
    m.block(x, z, 0.222);
  }
  for (let i = 0; i < tops.length; i++) {
    strand(m, garden, tops[i], tops[(i + 1) % tops.length], 0.54, 16);
    if (i % 2 && i !== 3 && i !== 1) strand(m, garden, tops[i], new V(0, 4.89, 0), 0.73, 18);
  }
  for (let i = 0; i < 44; i++) {
    const a = (TAU * i) / 44;
    const fence = group(garden, sin(a) * 11.22, 0, cos(a) * 11.22, a);
    rod(fence, pine, 0, 0.487, 0, 0.073, 1.06);
    ball(fence, snow, 0, 1.012, 0, 0.103, 0.071, 0.113);
    for (const y of [0.47, 0.842]) box(fence, pine, 0.802, y, -0.06, 1.62, 0.103, 0.069).rotation.y = PI / 44;
    ball(fence, snow, 0.81, 0.9, -0.068, 0.87, 0.068, 0.082).rotation.y = PI / 44;
  }
  bake(garden, m.mat, null, false);
}
