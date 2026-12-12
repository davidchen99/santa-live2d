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
  ring,
  gift,
  lantern,
  sign,
  contact,
  bake,
} from './model-kit.js';
import { mist } from './winter-light.js';

const { sin, cos, floor } = Math;
const wood = ['wood', 0xb37142],
  dark = ['wood', 0x633725],
  edge = ['wood', 0xd79860];
const brass = ['brass', 0xebaf57],
  snow = ['snow', 0xeff4ff],
  red = ['glossy', 0xc42a32];
const palette = [0xb82535, 0xffedc4, 0x31745d, 0xebbd5e];

function icicles(g, rand, x, y, z, length) {
  const count = floor(length * 9);
  // Sweep a continuous rounded melt lip along the eave.
  const lip = [];
  for (let i = 0; i <= count; i++)
    lip.push([x + length * (i / count - 0.5), y + 0.066 + rand() * 0.024, z - 0.038]);
  path(g, snow, lip, 0.093, count, 9);
  for (let i = 0; i < count; i++) {
    const dx = length * (i / count - 0.5);
    const h = 0.046 + 0.237 * rand() ** 3;
    if (i % 3 !== 0)
      rod(g, ['ice', 0xcde6fe], x + dx, y - h / 2, z, 0.004, h, 0.016 + rand() * 0.022, 6).rotation.z =
        (rand() - 0.5) * 0.12;
    if (i % 3 === 1)
      ball(g, snow, x + dx, y + 0.056, z - 0.042, 0.154 + rand() * 0.07, 0.091 + rand() * 0.041, 0.115);
  }
}

function swag(m, g, x, y, z, length, dip) {
  const n = floor(length * 10),
    wire = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      px = x + length * (t - 0.5),
      py = y - dip * 4 * t * (1 - t);
    wire.push([px, py, z]);
    const sprig = plane(g, 'fir', px, py - 0.058, z + 0.025, 0.331, 0.295);
    sprig.rotation.z = (t - 0.5) * 2.44 + 0.16 * sin(i);
    if (!(i % 3)) ball(g, red, px, py - 0.048, z + 0.077, 0.035);
    if (i % 3 === 1) m.lights.add(g, px, py - 0.078, z + 0.121, 0.512, 0xffb353, 1.03);
  }
  path(g, dark, wire, 0.031, n);
}

function cup(m, g, x, z, col) {
  const cup = group(g, x, 1.154, z);
  contact(cup, 0, 0, 0, 0.52, 0.43);
  const ceramic = ['glossy', col];
  rod(cup, ceramic, 0, 0.102, 0, 0.105, 0.204, 0.126, 24);
  rod(cup, ['glossy', 0x472317], 0, 0.207, 0, 0.118, 0.006, 0.118, 24);
  ring(cup, ['glossy', 0xffdfaa], 0, 0.208, 0, 0.122, 0.009, 24).rotation.x = PI / 2;
  ring(cup, brass, 0, 0.044, 0, 0.108, 0.006, 24).rotation.x = PI / 2;
  ring(cup, ceramic, -0.131, 0.113, 0, 0.062, 0.018).scale.y = 1.15;
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6;
    rod(cup, 0xfff1dd, 0.064 * cos(a), 0.224, 0.059 * sin(a), 0.028, 0.046, 0.028, 9).rotation.z =
      0.27 * cos(i * 7);
    const steam = mist(m.stallGroup, m.tex.smoke, x, 1.37, z, 0.088);
    m.steam.push({ ...steam, phase: i / 6 + x });
  }
  for (let j = 0; j < 2; j++)
    rod(cup, ['wood', 0xa15128], 0.062 + j * 0.025, 0.261, -0.062, 0.012, 0.172, 0.012, 7).rotation.z = -0.26;
  for (let j = 0; j < 3; j++) {
    const flake = group(cup, 0, 0.123, 0.12);
    flake.rotation.z = (j * PI) / 3;
    box(flake, 0xffe2ae, 0, 0, 0, 0.081, 0.005, 0.005);
    for (const side of [-1, 1])
      for (const v of [-1, 1]) {
        box(flake, 0xffe2ae, side * 0.027, v * 0.005, 0, 0.015, 0.004, 0.004, side * v * 0.694);
      }
  }
}

function sweets(m, g, x, z, h, rand) {
  const jar = group(g, x, 1.154, z);
  contact(jar, 0, 0, 0, 0.56, 0.57);
  rod(jar, 'glass', 0, h / 2, 0, 0.148, h, 0.148, 20);
  rod(jar, 'glass', 0, h + 0.025, 0, 0.148, 0.05, 0.115, 20);
  ring(jar, 'ice', 0, 0.031, 0, 0.139, 0.009).rotation.x = PI / 2;
  rod(jar, brass, 0, h + 0.065, 0, 0.131, 0.05, 0.128, 18);
  ball(jar, brass, 0, h + 0.097, 0, 0.037, 0.028, 0.037);
  const sugar = new T.SphereGeometry(1, 12, 8);
  for (let i = 0; i < floor(h * 63); i++) {
    const a = i * 2.39996;
    const candy = part(
      jar,
      ['glossy', palette[floor(rand() * 4)]],
      sugar,
      0.088 * cos(a),
      0.049 + i * 0.013,
      0.087 * sin(a),
      0.051,
      0.046,
      0.052
    );
    candy.rotation.z = i;
  }
  ring(jar, red, 0, h - 0.012, 0, 0.145, 0.009).rotation.x = PI / 2;
  for (const s of [-1, 1]) {
    path(
      jar,
      'ice',
      [
        [s * 0.113, 0.074, 0.096],
        [s * 0.114, h * 0.61, 0.095],
        [s * 0.115, h - 0.055, 0.09],
      ],
      0.004,
      5,
      4
    );
  }
}

function wallPlanks(g, z, w, h, n) {
  for (let j = 0; j < n; j++) {
    box(
      g,
      ['wood', [0x955631, 0xa86239, 0x9b613f, 0xb67347][j % 4]],
      0,
      ((j + 0.5) * h) / n,
      z,
      w,
      h / n - 0.007,
      0.123
    );
  }
  box(g, 0x432719, 0, h * 0.5, z - 0.069, w, h, 0.045);
}

export function candyStall(m) {
  const rand = seeded(516);
  const stall = (m.stallGroup = group(m.scene, -5.8, 0, 0.2, 0.46 * PI)),
    g = group(stall);
  wallPlanks(g, 0.77, 3.24, 1.1, 7);
  wallPlanks(g, -0.731, 3.2, 2.54, 14);
  for (const s of [-1, 1]) {
    const side = group(g, s * 1.55, 0, 0, (s * PI) / 2);
    wallPlanks(side, 0, 1.54, 1.12, 7);
    for (const z of [-0.69, 0.714]) {
      box(g, dark, s * 1.52, 1.28, z, 0.155, 2.68, 0.155);
      box(g, edge, s * 1.52, 1.61, z + 0.082, 0.047, 1.15, 0.018);
      box(g, dark, s * 1.305, 2.185, z, 0.087, 0.669, 0.125, s * 0.86);
    }
    box(g, wood, s * 0.747, 0.54, 0.855, 0.101, 1.646, 0.067, s * -1.052);
    box(g, edge, s * 1.52, 0.573, 0.857, 0.121, 1.115, 0.058);
    box(g, wood, 0, 2.74, s * 0.56, 3.88, 0.14, 1.39).rotation.x = s * 0.385;
    box(g, 'fabric', 0, 2.812, s * 0.56, 3.92, 0.046, 1.39).rotation.x = s * 0.385;
    box(g, snow, 0, 2.88, s * 0.53, 3.89, 0.119, 1.32).rotation.x = s * 0.385;
    icicles(g, rand, 0, 2.555, s * 1.184, 3.81);
    ball(g, snow, s * 1.56, 0.015, 0.963, 0.368, 0.124, 0.206);
  }
  box(g, dark, 0, 0.133, 0.841, 3.3, 0.16, 0.135);
  box(g, edge, 0, 1.092, 0, 3.53, 0.124, 1.84);
  box(g, dark, 0, 1.092, 0.923, 3.55, 0.089, 0.058);
  box(g, brass, 0, 1.122, 0.957, 3.55, 0.009, 0.012);
  box(g, wood, 0, 2.437, 0.713, 3.485, 0.192, 0.164);
  box(g, 'fabric', 0, 2.41, 1.195, 3.9, 0.228, 0.042);
  for (let j = 0; j < 16; j++) {
    ball(g, j % 2 ? 0xffe0b3 : 0xb52a32, -1.827 + 0.244 * j, 2.319, 1.197, 0.122, 0.087, 0.027);
  }
  ball(g, snow, 0, 3.115, 0, 2.02, 0.128, 0.21);
  for (const s of [-1, 1]) {
    box(g, brass, s * 0.736, 2.692, 1.187, 0.039, 0.388, 0.044);
    box(g, brass, s * 0.736, 2.738, 1.262, 0.06, 0.056, 0.191);
    lantern(g, m.lights, s * 1.264, 1.154, 0.416, 0.96);
  }
  // Chalkboard, open shelves, syrup bottles and a string of fir cuttings.
  box(g, edge, -0.684, 1.741, -0.576, 1.116, 1.121, 0.092);
  plane(g, 'menu', -0.684, 1.741, -0.521, 1.041, 1.044);
  for (let j = 0; j < 2; j++) {
    const y = 1.186 + j * 0.442;
    box(g, edge, 0.709, y, -0.51, 1.285, 0.064, 0.38);
    for (let i = 0; i < 6; i++) {
      const x = 0.202 + i * 0.19;
      const bottle = ['glossy', [0x4d7750, 0xb35534, 0x3c503f, 0x862435][(j + i) % 4]];
      rod(g, bottle, x, y + 0.147, -0.489, 0.065, 0.232, 0.063);
      rod(g, bottle, x, y + 0.26, -0.489, 0.067, 0.063, 0.032);
      rod(g, bottle, x, y + 0.319, -0.489, 0.029, 0.077);
      rod(g, brass, x, y + 0.363, -0.489, 0.033, 0.031);
      rod(g, 0xf6dba9, x, y + 0.149, -0.489, 0.067, 0.069);
    }
  }
  swag(m, g, 0, 2.438, 1.233, 3.73, 0.127);
  swag(m, g, 0, 1.005, 0.956, 3.1, 0.386);
  cup(m, g, -0.77, 0.573, 0xbb1c2f);
  cup(m, g, -0.303, 0.445, 0x156553);
  for (let j = 0; j < 3; j++)
    sweets(m, g, 0.171 + 0.394 * j, 0.392 + 0.12 * sin(j * 4), [0.34, 0.51, 0.387][j], rand);
  for (let i = 0; i < 17; i++) {
    const x = (rand() - 0.5) * 2.93,
      z = 1.03 + rand() * 0.85;
    const scrap = group(g, x, 0.048, z, rand() * TAU);
    const tint = ['glossy', palette[i % 4]];
    ball(scrap, tint, 0, 0, 0, 0.045, 0.022, 0.032);
    for (const s of [-1, 1]) rod(scrap, tint, s * 0.061, 0.012, 0, 0.012, 0.05, 0.038, 5).rotation.z = -s * 1.26;
  }
  bake(g, m.mat, 'stall');
  sign(stall, '手作糖果 · 热可可', '平安夜限定', 0, 2.849, 1.327, 1.917, 0.486, 'stall');
  const hook = new T.CatmullRomCurve3(
    [
      [0, 0],
      [0, 1.32],
      [0.06, 1.62],
      [0.261, 1.74],
      [0.47, 1.635],
      [0.487, 1.385],
    ].map(([x, y]) => new V(x, y, 0))
  );
  m.spinningCandy = new T.Mesh(
    new T.TubeGeometry(hook, 31, 0.088, 12),
    new T.MeshPhysicalMaterial({
      map: m.santaTex.peppermintCandyMap,
      roughness: 0.23,
      clearcoat: 0.85,
      clearcoatRoughness: 0.15,
    })
  );
  m.spinningCandy.position.set(2.144, 0, 0.31);
  m.spinningCandy.userData.interactive = 'stall';
  stall.add(m.spinningCandy);
  for (const x of [-1.41, -0.705, 0, 0.705, 1.41]) for (const z of [-0.48, 0.55]) m.localBlock(stall, x, z, 0.489);
  m.localBlock(stall, 2.144, 0.31, 0.43);
  m.hot('stall', '🍬 领一根幸运糖 & 暖冬热可可', -4.67, 0.34, 3.62);
}

function glazing(m, g, x, y, z, angle, exterior = false) {
  const panel = group(g, x, y, z, angle);
  box(panel, dark, 0, 0, 0, 1.184, 1.321, 0.092);
  plane(panel, 'window', 0, 0, 0.05, 1.11, 1.184);
  for (const side of [-1, 1]) {
    box(panel, edge, side * 0.553, 0, 0.09, 0.065, 1.31, 0.11);
    box(panel, edge, 0, 0.613 * side, 0.09, 1.15, 0.087, 0.11);
    box(panel, wood, side * 0.185, 0, 0.083, 0.041, 1.2, 0.067);
  }
  box(panel, wood, 0, 0.092, 0.086, 1.12, 0.052, 0.082);
  box(panel, edge, 0, -0.657, 0.104, 1.349, 0.076, 0.248);
  if (exterior) ball(panel, snow, 0, -0.6, 0.167, 0.669, 0.055, 0.13);
  m.lights.add(panel, 0, 0, 0.134, 2.12, 0xffab53, 0.57, -1);
}

function wrapTable(m, g) {
  const desk = group(g, 1.363, 0.15, 0.441, -0.16);
  for (const x of [-0.662, 0.662])
    for (const z of [-0.329, 0.329]) box(desk, dark, x, 0.364, z, 0.097, 0.719, 0.094);
  box(desk, wood, 0, 0.658, 0, 1.467, 0.16, 0.781);
  for (let j = 0; j < 5; j++) box(desk, edge, 0, 0.768, (j - 2) * 0.181, 1.646, 0.087, 0.178);
  contact(desk, 0, 0.002, 0, 2.2, 1.44);
  const top = group(desk, 0, 0.813, 0);
  const kraft = ['wood', 0xe4b581];
  const parcel = group(top, -0.33, 0.005, -0.13, 0.161);
  box(parcel, kraft, 0, 0, 0, 0.842, 0.01, 0.57);
  box(parcel, 'cloth', 0, 0.133, 0, 0.46, 0.261, 0.355);
  box(parcel, kraft, 0, 0.125, 0.182, 0.467, 0.257, 0.012);
  box(parcel, kraft, 0.267, 0.151, 0, 0.012, 0.318, 0.37, -0.289);
  box(parcel, kraft, -0.27, 0.154, 0, 0.013, 0.321, 0.367, 0.238);
  box(parcel, red, -0.094, 0.137, 0, 0.042, 0.276, 0.382);
  gift(top, 0.218, 0, -0.211, 0.321, 0.253, 'cloth', 0xe6c16d, 0.14);
  // Roll with a loose ribbon ending beside the little open scissors.
  for (const y of [0.011, 0.136]) rod(top, 0xecd2ab, -0.699, y, 0.181, 0.105, 0.019, 0.105, 16);
  rod(top, red, -0.699, 0.073, 0.181, 0.092, 0.115, 0.092, 20);
  rod(top, dark, -0.699, 0.148, 0.181, 0.028, 0.008);
  path(
    top,
    red,
    [
      [-0.62, 0.058, 0.176],
      [-0.538, 0.013, 0.218],
      [-0.47, 0.017, 0.326],
      [-0.317, 0.009, 0.254],
      [-0.21, 0.012, 0.32],
    ],
    0.017
  );
  const scissors = group(top, -0.021, 0.019, 0.264, 0.52);
  for (const s of [-1, 1]) {
    ring(scissors, brass, -0.093, 0, s * 0.04, 0.043, 0.009).rotation.x = PI / 2;
    box(scissors, ['glossy', 0xcdc5af], 0.046, s * 0.004, 0, 0.235, 0.007, 0.017).rotation.y = s * 0.258;
  }
  rod(scissors, brass, 0, 0.013, 0, 0.016, 0.009);
  const card = group(top, 0.418, 0.013, 0.216, -0.251);
  contact(top, 0.365, 0.004, 0.207, 0.59, 0.382);
  contact(top, -0.376, 0.002, -0.108, 1.117, 0.83);
  m.lights.add(top, 0.659, 0.18, -0.221, 1.41, 0xffb75a, 0.57, -1);
  box(card, 0xffefca, 0, 0, 0, 0.35, 0.012, 0.227);
  for (const s of [-1, 1])
    box(card, 0xc19b68, s * 0.082, 0.008, -0.035, 0.199, 0.003, 0.004).rotation.y = s * 0.538;
  rod(card, red, 0, 0.016, 0, 0.046, 0.015, 0.045, 14);
  ring(card, brass, 0, 0.025, 0, 0.025, 0.002).rotation.x = PI / 2;
  lantern(top, m.lights, 0.659, 0, -0.221, 0.813);
  const stool = group(g, -1.25, 0.155, 0.515, 0.21);
  for (const side of [-1, 1]) box(stool, wood, side * 0.36, 0.219, 0, 0.111, 0.438, 0.373, side * 0.1);
  box(stool, edge, 0, 0.463, 0, 1.084, 0.083, 0.501);
  contact(stool, 0, 0, 0, 1.41, 0.88);
  const scarf = group(stool, 0.055, 0.511, 0, 0.082);
  for (let i = 0; i < 18; i++) {
    const drop = i >= 10,
      t = i - 10;
    const col = i % 4 < 2 ? 0xbf1a34 : 0xfde4b8;
    box(
      scarf,
      ['wood', col],
      sin(i * 0.5) * 0.017,
      drop ? -0.043 * t : 0,
      drop ? 0.277 + 0.006 * t : -0.219 + 0.049 * i,
      0.275,
      drop ? 0.054 : 0.034,
      drop ? 0.033 : 0.051
    );
  }
  for (let j = 0; j < 12; j++) rod(scarf, 0xffebc9, (j - 5.5) * 0.021, -0.348, 0.318, 0.007, 0.082);
}

function flame(m, x, z, size, phase) {
  // A pinched, leaning tongue whose root stays below the coals.
  const geo = new T.LatheGeometry(
    [
      [0.024, 0],
      [0.103, 0.059],
      [0.121, 0.176],
      [0.078, 0.313],
      [0.041, 0.476],
      [0.002, 0.704],
    ].map((a) => new T.Vector2(...a)),
    10
  );
  const mat = new T.ShaderMaterial({
    uniforms: { time: m.flameTime, phase: { value: phase } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      uniform float time,phase;
      varying float h, edge;
      void main(){
        vec3 p=position;
        h=p.y/.704;
        p.x+=h*h*.112*sin(time*5.8+phase-5.*h);
        p.z+=h*.043*cos(phase+time*8.7-5.*h);
        p.x+=.028*h*sin(phase+time*11.-h*6.);
        edge=abs((normalMatrix*normal).z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying float h,edge;
      void main(){
        vec3 c=mix(vec3(1.,.78,.19),vec3(1.,.155,.016),smoothstep(.06,.74,h));
        gl_FragColor=vec4(c,(.41+.59*edge)*(1.-smoothstep(.35,1.,h))*.9);
      }`,
  });
  const f = new T.Mesh(geo, mat);
  f.position.set(x, 0.421, z);
  f.userData.interactive = 'fireplace';
  f.renderOrder = 3;
  m.cottageGroup.add(f);
  m.flames.push({ mesh: f, size, phase });
}

function fireplace(m, parent, rand) {
  const h = group(parent);
  const stone = ['stone', 0xafa19a];
  box(h, stone, 0, 0.249, -1.396, 1.987, 0.238, 1.046);
  box(h, ['stone', 0x251814], 0, 0.925, -1.715, 1.282, 1.114, 0.178);
  box(h, ['stone', 0x573f39], 0, 2.537, -1.51, 1.416, 1.852, 0.533);
  for (let i = 0; i < 14; i++) {
    const y = 0.451 + i * 0.206;
    if (i < 6) {
      for (const s of [-1, 1]) {
        const c = [0x93857a, 0xa39389, 0x80685c, 0xb0a296][floor(rand() * 4)];
        box(h, ['stone', c], s * 0.763, y, -1.42, 0.392, 0.199, 0.731 + rand() * 0.072);
        box(h, ['stone', 0x392520], s * 0.56, y, -1.421, 0.066, 0.197, 0.599);
        box(h, ['stone', 0x261918 + i * 0x030303], s * 0.261, y, -1.59, 0.516, 0.194, 0.084);
      }
    } else {
      const n = i % 2 ? 3 : 4;
      for (let j = 0; j < n; j++) {
        const width = 1.45 / n;
        const tint = [0xa9937c, 0xb4a595, 0x827872, 0x988880][floor(rand() * 4)];
        box(h, ['stone', tint], width * (j + 0.5 - n / 2), y, -1.24, width - 0.013, 0.193, 0.145 + rand() * 0.069);
      }
    }
  }
  box(h, dark, 0, 1.661, -1.383, 2.139, 0.181, 1.042);
  box(h, edge, 0, 1.771, -1.37, 2.202, 0.081, 1.05);
  for (const x of [-0.578, 0, 0.578]) {
    const sock = group(h, x, 1.589, -0.83, -0.185);
    ball(sock, brass, 0, 0, 0, 0.021);
    box(sock, 'cloth', 0, -0.158, 0, 0.167, 0.274, 0.083);
    ball(sock, 0xbe2034, 0.04, -0.284, 0.01, 0.136, 0.078, 0.057);
    ball(sock, 0xffedd4, 0, -0.071, 0, 0.121, 0.059, 0.061);
    ball(sock, 0xffedd4, 0.143, -0.278, 0.012, 0.049, 0.065, 0.055);
  }
  for (let i = 0; i < 4; i++) {
    rod(
      h,
      ['wood', i % 2 ? 0x49302a : 0x281a18],
      0,
      0.422 + i * 0.041,
      -1.428 + i * 0.083,
      0.065,
      0.798,
      0.073,
      9
    ).rotation.set(0.388 * (i % 2 ? 1 : -1), 0.271 * (i % 2 ? 1 : -1), PI / 2);
  }
  for (let j = 0; j < 94; j++) {
    const c = [0xff7134, 0xb33317, 0x452c23, 0xffb443, 0x211616][j % 5];
    ball(
      h,
      [j % 2 ? 'luminous' : 'flat', c],
      rand() * 0.96 - 0.48,
      0.395 + rand() * 0.078,
      -1.46 + 0.432 * rand(),
      0.023 + rand() * 0.043,
      0.023,
      0.041
    );
  }
  for (let j = 0; j < 9; j++)
    flame(m, (j - 4) * 0.095, -1.19 + 0.054 * sin(j), 0.62 + 0.33 * rand() + 0.24 * cos((j - 4) * 0.69), j * 2.17);
  m.lights.add(h, 0, 0.787, -1.043, 2.77, 0xff6920, 1.24, -2);
  m.lights.add(h, 0, 0.481, -1.027, 1.31, 0xff8b18, 1.24, -2);
  for (const side of [-1, 1]) lantern(h, m.lights, side * 0.84, 1.82, -1.103, 0.685);
  // Evergreen wreath above the mantel.
  ring(h, 0x225441, 0, 2.424, -1.073, 0.384, 0.084, 24);
  for (let j = 0; j < 34; j++) {
    const a = (TAU * j) / 34,
      x = 0.391 * sin(a),
      y = 2.424 + 0.391 * cos(a);
    plane(h, 'fir', x, y, -1.002, 0.287, 0.29).rotation.z = -a + 1.15;
    if (j % 3 === 0) ball(h, red, x, y, -0.927, 0.04);
    if (j % 4 === 0) m.lights.add(h, x, y, -0.915, 0.35, 0xffbd66);
  }
  for (const side of [-1, 1]) ring(h, red, side * 0.105, 2.824, -0.929, 0.084, 0.034, 10).scale.y = 0.715;
  bake(h, m.mat, 'fireplace');
  const world = parent.localToWorld(new V(0, 0.948, -0.638));
  m.fireLight.position.copy(world);
  m.hot('fireplace', '🔥 给壁炉添柴加温', world.x, world.z, 4.4);
}

export function cottage(m) {
  const rand = seeded(2026),
    house = (m.cottageGroup = group(m.scene, 5.8, 0, -4.6, -PI * 0.24));
  const g = group(house);
  for (let j = 0; j < 16; j++) box(g, j % 2 ? wood : edge, 0, 0.069, -1.87 + 0.25 * j, 4.78, 0.16, 0.247);
  rod(g, 'rug', 0, 0.155, 0.27, 1.193, 0.019, 1.205, 34);
  wallPlanks(g, -1.92, 4.8, 3.09, 16);
  for (let j = 0; j < 7; j++) {
    box(g, wood, 0, 3.144 + 0.17 * j, -1.936, 4.601 - j * 0.638, 0.166, 0.16);
    box(g, j % 2 ? wood : dark, 0, 3.144 + 0.17 * j, 2.027, 4.601 - j * 0.638, 0.166, 0.147);
  }
  box(g, dark, 0, 3, 2.035, 4.965, 0.207, 0.183);
  box(g, dark, 0, 3.142, -1.923, 4.962, 0.253, 0.18);
  box(g, edge, 0, 3.6, 2.122, 0.147, 1.14, 0.164);
  for (const s of [-1, 1]) {
    const wall = group(g, 2.331 * s, 0, 0, (-PI * s) / 2);
    wallPlanks(wall, 0, 4.003, 3.11, 16);
    glazing(m, g, 2.222 * s, 1.8, 0.345, (-PI / 2) * s);
    glazing(m, g, 2.462 * s, 1.8, 0.345, (PI / 2) * s, true);
    glazing(m, g, s * 1.514, 1.883, -1.815, 0);
    for (const z of [-1.849, 1.953]) {
      box(g, dark, s * 2.287, 1.519, z, 0.207, 3.119, 0.215);
      box(g, edge, s * 2.291, 1.601, z + 0.111, 0.087, 2.946, 0.019);
      box(g, dark, s * 2.295, 0.204, z, 0.283, 0.391, 0.263);
      box(g, brass, s * 2.29, 0.412, z, 0.29, 0.066, 0.271);
      box(g, dark, s * 1.979, 2.601, z, 0.127, 1.06, 0.16, s * 0.807);
    }
    box(g, dark, s * 1.29, 3.69, 0, 3.07, 0.211, 4.814, -s * 0.477);
    box(g, snow, s * 1.299, 3.839, 0, 3.147, 0.211, 4.848, -s * 0.477);
    box(g, edge, s * 1.303, 3.673, 2.421, 3.114, 0.144, 0.136, -s * 0.477);
    const side = group(g, s * 2.685, 3.011, 0, (s * PI) / 2);
    icicles(side, rand, 0, 0, 0, 4.793);
    const overhang = [];
    for (let i = 0; i < 24; i++) {
      const f = i / 23;
      overhang.push([s * (0.021 + 2.647 * f), 4.613 - 1.368 * f, 2.419 + rand() * 0.043]);
      if (i % 4 === 1)
        ball(g, snow, s * (0.021 + 2.647 * f), 4.607 - 1.368 * f, 2.414, 0.217, 0.142 + rand() * 0.044, 0.16);
      rod(g, 'ice', s * (0.077 + 2.57 * f), 4.186 - 1.35 * f, 2.473, 0.004, 0.13 + rand() * 0.316, 0.033, 6);
      if (i % 2 === 0) m.lights.add(g, s * 2.67 * f, 4.271 - 1.381 * f, 2.53, 0.631, 0xffba5a, 1.11);
    }
    path(g, snow, overhang, 0.153, 24, 10);
    lantern(g, m.lights, s * 2.118, 0.152, 2.228, 1.38);
    ball(g, snow, s * 2.41, 0.092, 2.259, 0.459, 0.187, 0.698);
    swag(m, g, s * 1.185, 2.961, 2.143, 2.231, 0.221);
  }
  for (let j = 0; j < 5; j++) box(g, dark, 0, 2.991, j * 0.911 - 1.91, 4.667, 0.12, 0.121);
  for (let j = 0; j < 9; j++)
    box(g, ['stone', j % 2 ? 0x844b39 : 0x965f4f], 0.46, 4.068 + 0.144 * j, -1.23, 0.593, 0.14, 0.601);
  box(g, snow, 0.46, 5.326, -1.23, 0.729, 0.116, 0.713);
  for (let i = 0; i < 9; i++) {
    const puff = mist(house, m.tex.smoke, 0.46, 5.358, -1.23, 0.378, 0xc0c5da);
    m.smoke.push({ ...puff, phase: i / 9 });
  }
  gift(g, -1.586, 0.153, -0.842, 0.616, 0.478, 'cloth', 0xf6c66b, 0.236);
  gift(g, -1.59, 0.65, -0.864, 0.385, 0.333, 0x267358, 0xe3a863, -0.194);
  gift(g, -1.237, 0.159, -0.335, 0.421, 0.303, 0xb42235, 0xffdb81, -0.282);
  wrapTable(m, g);
  bake(g, m.mat);
  fireplace(m, house, rand);
  sign(house, '平安夜暖炉礼物屋', '进屋暖暖手', 0, 3.441, 2.265, 2.12, 0.538, 'fireplace');
  for (let i = 0; i < 7; i++) {
    for (const side of [-1, 1]) m.localBlock(house, 2.338 * side, -1.842 + 0.629 * i, 0.19);
    m.localBlock(house, -2.112 + 0.704 * i, -1.976, 0.286);
  }
  m.localBlock(house, 0, -1.518, 0.938);
  m.localBlock(house, -1.324, 0.451, 0.484);
  m.localBlock(house, -1.494, -0.728, 0.496);
  m.localBlock(house, 1.112, 0.421, 0.517);
  m.localBlock(house, 1.738, 0.426, 0.529);
}

export function wishWall(m) {
  const wall = (m.wishBoardGroup = group(m.scene, 6.8, 0, 2.2, -PI * 0.44));
  const g = group(wall);
  for (const s of [-1, 1]) {
    const x = s * 1.556;
    rod(g, wood, x, 1.363, 0, 0.111, 2.766);
    box(g, edge, s * 1.316, 2.319, 0, 0.104, 0.643, 0.12, s * 0.722);
    rod(g, dark, x, 0.231, 0, 0.174, 0.539);
    lantern(g, m.lights, x, 2.661, 0, 1.046);
    ball(g, snow, x, 0.024, 0, 0.562, 0.18, 0.362);
    lantern(g, m.lights, x, 0.008, 0.457, 0.882);
    m.localBlock(wall, x, 0, 0.246);
  }
  box(g, wood, 0, 2.578, 0, 3.648, 0.179, 0.138);
  box(g, snow, 0, 2.711, 0, 3.027, 0.116, 0.187);
  rod(g, edge, 0, 2.779, 0, 0.049, 0.56);
  for (const y of [1.975, 1.263]) {
    rod(g, brass, 0, y, 0, 0.023, 3.112).rotation.z = PI / 2;
    for (let j = 0; j < 5; j++) {
      const x = (j - 2) * 0.557;
      ring(g, brass, x, y - 0.052, 0.032, 0.076, 0.009, 10).rotation.y = 1.2;
    }
  }
  box(g, wood, 0, 0.402, 0, 3.203, 0.133, 0.132);
  swag(m, g, 0, 2.59, 0.136, 3.159, 0.179);
  icicles(g, seeded(571), 0, 2.656, 0.079, 3.038);
  bake(g, m.mat, 'wishboard');
  sign(wall, '圣诞心愿墙', '挂上你的冬日愿望', 0, 2.982, 0.067, 1.93, 0.541, 'wishboard');
  m.block(6.8, 2.2, 1.073);
  m.hot('wishboard', '🪵 挂上我的圣诞心愿牌', 6.115, 2.06, 3.32);
}
