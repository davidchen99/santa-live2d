/**
 * 360° Handcrafted 3D Knitted Santa Doll
 * Faithfully sculpted from our original handmade red knitted Christmas doll:
 * - Red diamond-knitted sweater barrel body + ribbed hem (textured from layers/01_body.png)
 * - White pleated ruffled collar
 * - Diagonal red-and-white knitted scarf with 2 fluffy white pompoms (pendulum spring)
 * - Knitted Christmas beanie (thin red piping + thick white ribbed cuff + red snowflake dome + bouncing top pompom)
 * - Left rainbow candy cane & right red-white peppermint candy cane (glossy ear-like pivots)
 */
import * as THREE from '../../vendor/three.module.min.js';

import { seeded } from './textures.js';

class Spring {
  constructor(val = 0, k = 120, d = 12) {
    this.x = val;
    this.v = 0;
    this.target = val;
    this.k = k;
    this.d = d;
  }
  step(dt) {
    const a = (this.target - this.x) * this.k - this.v * this.d;
    this.v += a * dt;
    this.x += this.v * dt;
    return this.x;
  }
  impulse(dv) {
    this.v = THREE.MathUtils.clamp(this.v + dv, -6, 6);
  }
}

const TAU = Math.PI * 2;
const V = THREE.Vector3;
const { sin, cos, sqrt, max, abs, exp } = Math;

// Indexed cloth grid. The first and last vertices share their lighting
// normal but keep separate UVs so no texture interpolates across the seam.
function cloth(cols, rows, sample, closed = true) {
  const vertices = [],
    colors = [],
    uv = [],
    triangles = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const u = i / cols,
        v = j / rows;
      const [x, y, z, shade = 1, s = u, t = v] = sample(u, v, j);
      vertices.push(x, y, z);
      colors.push(shade, shade, shade);
      uv.push(s, t);
      const a = i + j * (cols + 1),
        b = a + cols + 1;
      if (i < cols && j < rows) triangles.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setIndex(triangles);
  for (const [key, data, size] of [
    ['position', vertices, 3],
    ['color', colors, 3],
    ['uv', uv, 2],
  ]) {
    geo.setAttribute(key, new THREE.Float32BufferAttribute(data, size));
  }
  geo.computeVertexNormals();
  if (closed) {
    const n = geo.attributes.normal;
    for (let i = 0; i < n.count; i += cols + 1) {
      const avg = new V()
        .fromBufferAttribute(n, i)
        .add(new V().fromBufferAttribute(n, i + cols))
        .normalize();
      n.setXYZ(i, avg.x, avg.y, avg.z);
      n.setXYZ(i + cols, avg.x, avg.y, avg.z);
    }
  }
  return geo;
}

function roundedKnit(profile, columns, deform) {
  return cloth(columns, profile.length - 1, (u, v, i) => {
    const a = (u - 0.5) * TAU;
    const [radius, h, t = v] = profile[i];
    const [dr, dy, shade, tilt = 0] = deform(a, h, v);
    const r = radius + dr * Math.min(1, radius * 10);
    return [r * sin(a) + tilt, h + dy, r * cos(a), shade, u, t];
  });
}

function mount(parent, geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = !material.transparent;
  m.receiveShadow = true;
  m.userData.interactive = 'santa';
  parent.add(m);
  return m;
}

function yarn(map, bumpMap, bumpScale, color = 0xffffff) {
  return new THREE.MeshPhysicalMaterial({
    map,
    bumpMap,
    bumpScale,
    color,
    roughness: 0.91,
    vertexColors: true,
    sheen: 0.36,
    sheenRoughness: 0.93,
    sheenColor: new THREE.Color(0xf3d6ba),
  });
}

function candy(parent, side, map) {
  const pivot = new THREE.Group();
  pivot.position.set(side * 0.142, 0.083, -0.134);
  parent.add(pivot);
  const path =
    side < 0
      ? [
          [0, 0],
          [0.14, 0.17],
          [0.278, 0.295],
          [0.372, 0.321],
          [0.454, 0.284],
          [0.482, 0.183],
          [0.43, 0.107],
          [0.35, 0.064],
        ]
      : [
          [0, 0],
          [0.09, 0.24],
          [0.15, 0.398],
          [0.227, 0.475],
          [0.32, 0.464],
          [0.37, 0.388],
          [0.358, 0.301],
          [0.32, 0.215],
        ];
  const curve = new THREE.CatmullRomCurve3(path.map(([x, y]) => new V(side * x, y, 0.08 * x)));
  const g = new THREE.TubeGeometry(curve, 32, side < 0 ? 0.045 : 0.05, 14, false);
  const { position, uv } = g.attributes;
  const end = curve.getPoint(1),
    tangent = curve.getTangent(1);
  // Roll the last two rings onto the tangent, preserving the spiral UV.
  for (let j = 30; j <= 32; j++) {
    const p = curve.getPointAt(j / 32);
    for (let k = 0; k <= 14; k++) {
      const i = j * 15 + k;
      const q = new V()
        .fromBufferAttribute(position, i)
        .sub(p)
        .multiplyScalar([1, 0.77, 0.001][j - 30]);
      q.add(end).addScaledVector(tangent, [-0.044, -0.008, 0.009][j - 30]);
      position.setXYZ(i, q.x, q.y, q.z);
      uv.setX(i, 0.956 + (j - 30) * 0.022);
    }
  }
  g.computeVertexNormals();
  mount(
    pivot,
    g,
    new THREE.MeshPhysicalMaterial({
      map,
      roughness: 0.235,
      clearcoat: 0.92,
      clearcoatRoughness: 0.14,
      ior: 1.49,
    })
  );
  return pivot;
}

function pompom(radius, tex, seed) {
  const group = new THREE.Group();
  const rand = seeded(seed);
  const ripple = (x, y, z) =>
    1 +
    0.026 * sin(x * 9 + y * 7) * cos(z * 13 - y * 5) +
    0.017 * sin(y * 18 + z * 10 + seed) * cos(x * 17 + z * 8) +
    0.013 * sin(z * 9 + x * 3);
  const core = new THREE.IcosahedronGeometry(1, 6);
  const p = core.attributes.position,
    shades = [];
  // Keep the sphere's smooth normals under tiny irregular clumps.
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const r = ripple(x, y, z);
    p.setXYZ(i, x * r * radius, y * r * radius * 0.975, z * r * radius);
    const b = 0.91 + (r - 1) * 2.5 + Math.min(0, y) * 0.12;
    shades.push(b, b, b);
  }
  core.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
  const wool = yarn(null, tex.pompomBump, 0.0035, 0xfff6ea);
  wool.sheen = 0.84;
  wool.emissive.setHex(0x3e3029);
  mount(group, core, wool);
  // Two lengths of cotton tufts, distributed uniformly over the sphere.
  // Every tuft grows radially, so the outline works at any viewing angle.
  for (const [count, length, width, opacity] of [
    [580, 0.115, 0.22, 0.8],
    [460, 0.186, 0.123, 0.57],
  ]) {
    const points = [],
      normals = [],
      uvs = [],
      indices = [],
      colors = [];
    for (let i = 0; i < count; i++) {
      const y = (2 * (i + 0.5)) / count - 1,
        a = i * 2.399963 + 0.19 * rand();
      const h = sqrt(1 - y * y);
      const n = new V(h * cos(a), y, h * sin(a));
      const side = new V(-sin(a), 0, cos(a)).applyAxisAngle(n, TAU * rand()).multiplyScalar(width * 0.5);
      const root = n.clone().multiplyScalar(ripple(n.x, n.y, n.z) - 0.055);
      const tip = root
        .clone()
        .addScaledVector(n, length * (0.72 + rand() * 0.56))
        .addScaledVector(side, rand() - 0.5);
      const b = 0.76 + rand() * 0.24;
      for (const [anchor, s] of [
        [root, -1],
        [root, 1],
        [tip, -1],
        [tip, 1],
      ]) {
        const v = anchor.clone().addScaledVector(side, s);
        points.push(v.x * radius, v.y * radius * 0.975, v.z * radius);
        normals.push(n.x, n.y, n.z);
        colors.push(b, b, b);
      }
      uvs.push(0, 0, 1, 0, 0, 1, 1, 1);
      const k = i * 4;
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setIndex(indices);
    for (const [key, data, size] of [
      ['position', points, 3],
      ['normal', normals, 3],
      ['color', colors, 3],
      ['uv', uvs, 2],
    ]) {
      g.setAttribute(key, new THREE.Float32BufferAttribute(data, size));
    }
    const fuzz = new THREE.MeshLambertMaterial({
      color: 0xfff8f1,
      emissive: 0x54443a,
      vertexColors: true,
      map: tex.fuzzMap,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    // Both sides of a fibre receive the same outward soft lighting.
    fuzz.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '')
      );
    };
    fuzz.forceSinglePass = true;
    mount(group, g, fuzz).renderOrder = 3;
  }
  return group;
}

// An opaque cotton lining closes the neck. A separate outer layer curls up
// along the front opening, leaving space for the knitted band underneath.
function collar(parent, tex) {
  for (let layer = 0; layer < 2; layer++) {
    const g = cloth(108, 5, (u, v) => {
      const f = 1 - v,
        a = (u - 0.5) * TAU;
      const fold = sin(15 * a + 0.64 * sin(5 * a) + 0.4 * v + layer * 0.57);
      const ridge = 0.65 * fold + 0.28 * sin(26 * a + 1.7 * f) + 0.13 * cos(37 * a);
      const slit = exp(-((a + 0.02) ** 2) * 8);
      const lift = 0.082 * slit + 0.026 * sin(3 * a) + 0.012 * cos(7 * a - 1);
      const r = 0.237 + f * (0.134 + layer * 0.03 + 0.031 * ridge - 0.067 * slit) + 0.009 * layer;
      const y = 0.817 - f * (0.198 - lift - layer * 0.011 + 0.014 * fold);
      const shade = (0.795 + 0.342 * ridge) * (1 - 0.5 * v ** 2);
      return [r * sin(a), y, r * cos(a), shade, u, v];
    });
    const mat = new THREE.MeshStandardMaterial({
      color: layer ? 0xfff9ed : 0xf6e7d9,
      vertexColors: true,
      roughness: 0.94,
      side: THREE.DoubleSide,
      bumpMap: tex.pompomBump,
      bumpScale: 0.0015,
      emissive: 0x352524,
      transparent: !!layer,
      opacity: layer ? 0.79 : 1,
      depthWrite: !layer,
    });
    mount(parent, g, mat).renderOrder = layer;
  }
}

function foldedScarf(short) {
  // The broad faces follow the chest, the narrow edges roll under. Width
  // and height taper independently at the gathered end next to the pom.
  return cloth(20, short ? 14 : 38, (u, t) => {
    const a = TAU * u;
    const across = cos(a);
    const gather =
      (1 - 0.62 * THREE.MathUtils.smoothstep(t, 0.76, 1)) * (0.36 + 0.64 * THREE.MathUtils.smoothstep(t, 0, 0.18));
    const width = (short ? 0.05 : 0.09) * gather * (1 + 0.08 * sin(12 * t));
    const slope = short ? 1.1 : 0.53 + 0.16 * sin(6.1 * t);
    // Start the return underneath the long tail. Only turn upwards inside
    // the pompom so the edge stays below the pleats, even during a nod.
    const seamY = short
      ? 0.575 - 0.02 * sin(Math.PI * t) + 0.085 * THREE.MathUtils.smoothstep(t, 0.47, 1)
      : 0.77 - 0.515 * t;
    const py = seamY + across * width * sin(slope);
    const angle =
      (short ? 0.147 + 0.764 * t : -0.105 + 1.074 * t - 0.062 * sin(6.2 * t)) + across * width * cos(slope) * 2.64;
    const centre = short ? 0.352 + 0.06 * t : 0.408 + 0.013 * sin(10.4 * t - 0.35) - 0.176 * exp(-t * 14);
    const fold = 0.012 * cos(across * 4.25 + t * 9) + 0.007 * sin(19 * t - across * 2);
    const thickness = 0.025 * Math.sign(sin(a)) * abs(sin(a)) ** 0.56;
    const r = centre + fold + thickness;
    const px = r * sin(angle),
      z = r * cos(angle);
    return [px, py, z, 0.9 + 5 * fold, short ? t * 0.54 : t, u];
  });
}

export class HandmadeSanta3D {
  constructor(textures) {
    this.root = new THREE.Group();
    this.root.name = 'HandmadeSanta3D';
    this.textures = textures;

    // Interactive action state
    this.action = 'idle'; // idle | pat | wave | shy | hop | gift
    this.actionTimer = 0;
    this.time = 0;
    this.baseYaw = 0;
    this.targetYaw = 0;
    this.currentYaw = 0;

    // Tactile spring rig
    this.springs = {
      hop: new Spring(0, 150, 11),
      squash: new Spring(0, 175, 12),
      headTiltZ: new Spring(0, 110, 10),
      headNodX: new Spring(0, 115, 10),
      headSquash: new Spring(0, 160, 11),
      pompomX: new Spring(0, 88, 6.8),
      pompomZ: new Spring(0, 88, 6.8),
      scarfSwing: new Spring(0, 62, 5.8),
      candyL: new Spring(0, 118, 7.5),
      candyR: new Spring(0, 118, 7.5),
    };

    // 3D floating reaction particles
    this.particles = [];
    this.particleGroup = new THREE.Group();
    this.root.add(this.particleGroup);

    this._buildDoll();
    this.sparkGeo = new THREE.OctahedronGeometry(0.039, 0);
  }

  _buildDoll() {
    const tex = this.textures;
    this.dollPivot = new THREE.Group();
    this.root.add(this.dollPivot);
    this.worldPosition = new V();
    const body = roundedKnit(
      [
        [0, 0, 0],
        [0.295, 0.004, 0],
        [0.32, 0.052, 0],
        [0.336, 0.101, 0],
        [0.361, 0.147, 0.07],
        [0.37, 0.215, 0.18],
        [0.369, 0.275, 0.28],
        [0.364, 0.34, 0.39],
        [0.356, 0.408, 0.5],
        [0.35, 0.48, 0.61],
        [0.34, 0.54, 0.72],
        [0.32, 0.596, 0.82],
        [0.286, 0.653, 0.9],
        [0.231, 0.706, 0.99],
        [0, 0.728, 1],
      ],
      64,
      (a, y) => {
        const shade =
          0.96 -
          0.42 * exp(-((y - 0.65) ** 2) * 137) -
          0.44 * exp(-((a - (0.71 - y) * 1.92) ** 2) * 7.4) * THREE.MathUtils.smoothstep(y, 0.1, 0.22);
        return [0.006 * sin(4 * a + 11 * y) + 0.004 * sin(9 * a - 16 * y), 0.004 * sin(2 * a) * y, shade];
      }
    );
    this.bodyMesh = mount(this.dollPivot, body, yarn(tex.bodyMap, tex.bodyBump, 0.0031));
    const band = roundedKnit(
      [
        [0, 0],
        [0.3, 0],
        [0.335, 0.014],
        [0.354, 0.055],
        [0.367, 0.099],
        [0.365, 0.12],
        [0.335, 0.125],
      ],
      120,
      (a, y) => [0.0037 * cos(40 * a), 0.004 * y * 9 * sin(5 * a), 0.83 + 0.15 * cos(40 * a)]
    );
    mount(this.dollPivot, band, yarn(tex.hatCuffMap, tex.knitBump, 0.0026, 0xb21429));

    this.collarGroup = new THREE.Group();
    this.dollPivot.add(this.collarGroup);
    collar(this.collarGroup, tex);
    for (const panel of this.collarGroup.children) panel.geometry.translate(0, -0.774, 0);
    this.collarGroup.position.y = 0.774;
    this.scarfAnchor = new THREE.Group();
    this.dollPivot.add(this.scarfAnchor);
    const stripe = yarn(tex.scarfMap, tex.scarfBump, 0.0025);
    mount(this.scarfAnchor, foldedScarf(true), stripe);
    this.upperPompom = pompom(0.123, tex, 14);
    this.upperPompom.position.set(0.346, 0.677, 0.25);
    this.scarfAnchor.add(this.upperPompom);
    this.scarfTailPivot = new THREE.Group();
    this.scarfAnchor.add(this.scarfTailPivot);
    mount(this.scarfTailPivot, foldedScarf(false), stripe);
    const tie = roundedKnit(
      [
        [0.045, -0.017],
        [0.055, -0.015],
        [0.052, -0.005],
        [0.058, 0.004],
        [0.054, 0.016],
        [0.038, 0.018],
      ],
      22,
      (a) => [0.003 * sin(9 * a), 0.001 * cos(a), 0.95]
    );
    const knot = mount(this.scarfTailPivot, tie, yarn(null, tex.knitBump, 0.001, 0xffead1), 0.337, 0.272, 0.253);
    knot.rotation.z = 0.55;
    this.bottomPompom = pompom(0.13, tex, 47);
    this.bottomPompom.position.set(0.355, 0.169, 0.237);
    this.scarfTailPivot.add(this.bottomPompom);

    this.headPivot = new THREE.Group();
    this.headPivot.position.y = 0.775;
    this.dollPivot.add(this.headPivot);
    this.hatGroup = new THREE.Group();
    this.headPivot.add(this.hatGroup);
    this.candyLeftPivot = candy(this.hatGroup, -1, tex.rainbowCandyMap);
    this.candyRightPivot = candy(this.hatGroup, 1, tex.peppermintCandyMap);

    const trim = roundedKnit(
      [
        [0, 0.01],
        [0.267, 0.002],
        [0.299, 0.002],
        [0.314, 0.009],
        [0.318, 0.021],
        [0.311, 0.035],
        [0.3, 0.04],
      ],
      80,
      (a) => [0.001 * sin(32 * a), 0.003 * cos(5 * a) + 0.003 * sin(2 * a), 0.95]
    );
    mount(this.hatGroup, trim, yarn(null, tex.knitBump, 0.002, 0xc30a21));
    const cuff = roundedKnit(
      [
        [0.284, 0.019, 0],
        [0.314, 0.032, 0.015],
        [0.328, 0.054, 0.088],
        [0.332, 0.105, 0.305],
        [0.332, 0.17, 0.62],
        [0.326, 0.214, 0.86],
        [0.314, 0.238, 0.98],
        [0.29, 0.249, 1],
        [0.242, 0.245, 1],
      ],
      120,
      (a, y) => {
        const rib = cos(20 * a + 0.18 * sin(17 * y + 4 * a));
        return [
          0.0093 * rib + 0.002 * sin(40 * a) + 0.003 * sin(a * 3),
          0.005 * cos(5 * a) + 0.003 * sin(2 * a),
          0.96 + 0.073 * rib,
        ];
      }
    );
    mount(this.hatGroup, cuff, yarn(tex.hatCuffMap, tex.cuffBump, 0.004));
    const crown = roundedKnit(
      [
        [0.267, 0.209, 0],
        [0.28, 0.24, 0.02],
        [0.278, 0.287, 0.16],
        [0.265, 0.326, 0.295],
        [0.24, 0.375, 0.46],
        [0.206, 0.424, 0.6],
        [0.153, 0.482, 0.75],
        [0.105, 0.519, 0.87],
        [0.068, 0.542, 0.95],
        [0.034, 0.552, 1],
        [0, 0.555, 1],
      ],
      64,
      (a, y, v) => [
        0.0032 * cos(17 * a - y * 3) + 0.0055 * sin(9 * a + 2 * v),
        0.004 * sin(a * 2) * (1 - v),
        0.98 - 0.36 * exp(-v * 15) - 0.35 * v ** 4,
        0.015 * v,
      ]
    );
    mount(this.hatGroup, crown, yarn(tex.hatConeMap, tex.hatBump, 0.0036));
    this.topPompomPivot = new THREE.Group();
    this.topPompomPivot.position.set(0.013, 0.533, 0);
    this.topPompom = pompom(0.142, tex, 78);
    this.topPompom.position.y = 0.115;
    this.topPompomPivot.add(this.topPompom);
    this.hatGroup.add(this.topPompomPivot);
  }

  triggerAction(actionName, duration = 2.8) {
    this.action = actionName;
    this.actionTimer = duration;
    const S = this.springs;

    if (actionName === 'pat') {
      S.headSquash.impulse(3.8);
      S.pompomX.impulse(2.4);
      S.candyL.impulse(-3.2);
      S.candyR.impulse(3.2);
      this.emitBurst('heart', 9);
    } else if (actionName === 'wave') {
      S.hop.impulse(2.6);
      S.candyL.impulse(-5.2);
      S.candyR.impulse(5.2);
      this.emitBurst('star', 8);
    } else if (actionName === 'shy') {
      S.squash.impulse(3.2);
      S.headSquash.impulse(2.8);
      this.emitBurst('heart', 6);
    } else if (actionName === 'hop' || actionName === 'gift') {
      S.hop.impulse(4.2);
      S.pompomX.impulse(-3.6);
      S.scarfSwing.impulse(4.4);
      this.emitBurst('star', 14);
    }
  }

  emitBurst(kind = 'star', count = 8) {
    count = Math.min(count, 28 - this.particles.length);
    for (let i = 0; i < count; i++) {
      const col = kind === 'heart' ? (i % 2 === 0 ? 0xff8b94 : 0xffd1c1) : i % 2 === 0 ? 0xffe494 : 0xfff8e6;
      const mat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 1,
      });
      const m = new THREE.Mesh(this.sparkGeo, mat);
      m.userData.interactive = 'santa';
      const ang = Math.random() * Math.PI * 2;
      const r = 0.15 + Math.random() * 0.28;
      m.position.set(Math.cos(ang) * r, 1.1 + Math.random() * 0.35, Math.sin(ang) * r);
      this.particleGroup.add(m);
      this.particles.push({
        mesh: m,
        vx: Math.cos(ang) * (0.4 + Math.random() * 0.55),
        vy: 0.8 + Math.random() * 0.9,
        vz: Math.sin(ang) * (0.4 + Math.random() * 0.55),
        life: 0,
        maxLife: 0.9 + Math.random() * 0.55,
      });
    }
  }

  update(dt, viewerWorldPos) {
    this.time += dt;
    const t = this.time;
    const S = this.springs;

    if (this.action !== 'idle') {
      this.actionTimer -= dt;
      if (this.actionTimer <= 0) {
        this.action = 'idle';
      }
    }

    // Gently turn toward visitor when they come close (within 7.5m)!
    const myPos = this.worldPosition;
    this.root.getWorldPosition(myPos);
    const dx = viewerWorldPos.x - myPos.x;
    const dz = viewerWorldPos.z - myPos.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 7.5) {
      this.targetYaw = Math.atan2(dx, dz);
    } else {
      this.targetYaw = this.baseYaw + Math.sin(t * 0.45) * 0.25;
    }

    // Shortest-angle smooth yaw interpolation
    let diff = this.targetYaw - this.currentYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const prevYaw = this.currentYaw;
    this.currentYaw += diff * Math.min(1, dt * 3.8);
    const yawVel = (this.currentYaw - prevYaw) / Math.max(0.008, dt);

    // Feed yaw velocity into scarf & pompom secondary physics!
    S.pompomX.impulse(-yawVel * dt * 0.85);
    S.scarfSwing.impulse(-yawVel * dt * 1.15);

    // Base breathing & friendly curiosity when visitor is near
    const nearBoost = dist < 4.5 ? 1 : 0;
    let hopT = 0;
    let squashT = Math.sin(t * 2.2) * 0.032;
    let headTiltZT = Math.sin(t * 1.1) * 0.04 + (nearBoost ? Math.sin(t * 2.4) * 0.04 : 0);
    let headNodXT = nearBoost ? -0.05 : Math.sin(t * 1.6) * 0.025;
    let headSquashT = 0;
    let pomXT = Math.sin(t * 2.1) * 0.06;
    let pomZT = Math.cos(t * 1.8) * 0.04;
    let scarfT = Math.sin(t * 1.5) * 0.06;
    let candyLT = Math.sin(t * 2.0) * 0.07 + nearBoost * -0.09;
    let candyRT = -Math.sin(t * 2.0 + 0.6) * 0.07 + nearBoost * 0.09;

    if (this.action === 'pat') {
      const rub = Math.sin(t * 8.5);
      headSquashT = 0.16 + Math.abs(rub) * 0.04;
      headTiltZT = rub * 0.14;
      squashT = 0.07;
      candyLT = -0.22 + Math.sin(t * 10.5) * 0.16;
      candyRT = 0.22 - Math.sin(t * 10.5) * 0.16;
      pomZT = 0.12;
    } else if (this.action === 'wave') {
      const bounce = Math.abs(Math.sin(t * 7.2));
      hopT = bounce * 0.14;
      squashT = (0.4 - bounce) * 0.09;
      headTiltZT = Math.sin(t * 7.2) * 0.14;
      candyLT = -0.28 + Math.sin(t * 14.4) * 0.34;
      candyRT = 0.28 + Math.cos(t * 14.4) * 0.34;
      scarfT = -Math.sin(t * 7.2) * 0.18;
    } else if (this.action === 'shy') {
      headSquashT = 0.12;
      headNodXT = 0.18;
      headTiltZT = Math.sin(t * 5.6) * 0.16;
      squashT = 0.11;
      candyLT = 0.26;
      candyRT = -0.26;
    } else if (this.action === 'hop' || this.action === 'gift') {
      const bounce = Math.abs(Math.sin(t * 9.5));
      hopT = bounce * 0.24;
      squashT = (0.5 - bounce) * 0.14;
      headTiltZT = Math.sin(t * 9.5) * 0.18;
      candyLT = -0.25 + Math.sin(t * 13) * 0.28;
      candyRT = 0.25 + Math.sin(t * 13) * 0.28;
      scarfT = -Math.sin(t * 9.5) * 0.26;
      pomXT = -Math.sin(t * 9.5) * 0.24;
    }

    S.hop.target = hopT;
    S.squash.target = squashT;
    S.headTiltZ.target = headTiltZT;
    S.headNodX.target = headNodXT;
    S.headSquash.target = headSquashT;
    S.pompomX.target = pomXT;
    S.pompomZ.target = pomZT;
    S.scarfSwing.target = scarfT;
    S.candyL.target = candyLT;
    S.candyR.target = candyRT;

    for (const k in S) S[k].step(dt);

    // Apply transforms to our 3D knitted doll hierarchy
    this.dollPivot.rotation.y = this.currentYaw;
    this.dollPivot.position.y = Math.max(0, S.hop.x);

    const sy = 1.0 - S.squash.x;
    const sxz = 1.0 / Math.sqrt(Math.max(0.75, sy));
    this.dollPivot.scale.set(sxz, sy, sxz);

    this.headPivot.rotation.z = S.headTiltZ.x * 0.72;
    this.headPivot.rotation.x = S.headNodX.x * 0.62;
    this.scarfAnchor.rotation.y = -0.06 * S.scarfSwing.x;
    this.collarGroup.rotation.set(this.headPivot.rotation.x * 0.58, 0, this.headPivot.rotation.z * 0.58);

    const hsy = 1.0 - S.headSquash.x;
    const hsxz = 1.0 + S.headSquash.x * 0.42;
    this.hatGroup.scale.set(hsxz, hsy, hsxz);

    this.topPompomPivot.rotation.z = S.pompomX.x;
    this.topPompomPivot.rotation.x = S.pompomZ.x;

    // Swing around the body rather than through the chest.
    this.scarfTailPivot.rotation.y = THREE.MathUtils.clamp(S.scarfSwing.x, -0.45, 0.45) * 0.42;
    this.scarfTailPivot.rotation.x = -0.034 * abs(S.scarfSwing.x);
    this.candyLeftPivot.rotation.z = 0.035 + 0.56 * S.candyL.x;
    this.candyRightPivot.rotation.z = -0.025 + 0.54 * S.candyR.x;

    // Update floating 3D reaction particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particleGroup.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      const prog = p.life / p.maxLife;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.vy -= 0.45 * dt;
      p.mesh.rotation.y += 4.2 * dt;
      p.mesh.rotation.x += 2.6 * dt;
      p.mesh.material.opacity = (1 - prog) * Math.min(1, prog * 5);
      const sc = 0.7 + 0.5 * Math.sin(prog * Math.PI);
      p.mesh.scale.setScalar(sc);
    }

    return dist;
  }
}
