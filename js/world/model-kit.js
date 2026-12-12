// Construction tools for the hand-built market. Bake static pieces into
// indexed, vertex-tinted buffers by material and by interaction target.
import * as T from '../../vendor/three.module.min.js';
import { createSignTexture } from './textures.js';

export const PI = Math.PI,
  TAU = 2 * PI,
  V = T.Vector3;
const unit = new T.BoxGeometry();
const card = new T.PlaneGeometry();
const oval = new T.SphereGeometry(1, 9, 5);
const small = new T.SphereGeometry(1, 8, 5);
const peg = new T.CylinderGeometry(1, 1, 1, 10);
const white = 0xffffff;

export function materials(tex) {
  const surface = (map = null, roughness = 0.84, props = {}) =>
    new T.MeshStandardMaterial({ vertexColors: true, map, roughness, ...props });
  const lit = (map = null, opacity = 1) =>
    new T.MeshBasicMaterial({
      vertexColors: true,
      map,
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity === 1,
    });
  const glossy = surface(null, 0.22, { metalness: 0.26 });
  const ice = surface(null, 0.14, { transparent: true, opacity: 0.65, depthWrite: false, emissive: 0x394058 });
  const glass = surface(null, 0.12, { transparent: true, opacity: 0.134, depthWrite: false, emissive: 0x88746d });
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float rim = 1.0-abs(dot(normal,normalize(vViewPosition)));
      diffuseColor.a+=.44*rim*rim;
      outgoingLight+=rim*rim*vec3(.82,.69,.42);
      #include <opaque_fragment>
    `
    );
  };
  const stone = surface(tex.stone, 0.92, { bumpMap: tex.stone, bumpScale: 0.012 });
  const timber = surface(tex.woodMap, 0.83, { bumpMap: tex.woodMap, bumpScale: 0.008 });
  return {
    flat: surface(),
    wood: timber,
    stone,
    glossy,
    glass,
    ice,
    snow: surface(null, 0.92),
    brass: surface(null, 0.34, { metalness: 0.46 }),
    cloth: surface(tex.plaid),
    fir: surface(tex.pineMap, 0.95, { alphaTest: 0.42, side: T.DoubleSide }),
    rug: surface(tex.rugMap),
    fabric: surface(tex.awningMap),
    window: lit(tex.windowMap),
    menu: lit(tex.menu),
    luminous: lit(),
    contact: lit(tex.shadowBlobMap, 0.87),
    distant: new T.MeshLambertMaterial({ vertexColors: true }),
  };
}

export function group(parent, x = 0, y = 0, z = 0, yaw = 0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  return g;
}

export function part(g, style, geometry, x, y, z, sx = 1, sy = 1, sz = 1) {
  const p = new T.Object3D();
  p.geometry = geometry;
  const [key, tint = white] = Array.isArray(style) ? style : typeof style === 'number' ? ['flat', style] : [style];
  p.style = key;
  p.tint = new T.Color(tint);
  p.position.set(x, y, z);
  p.scale.set(sx, sy, sz);
  g.add(p);
  return p;
}

export function box(g, style, x, y, z, w, h, d, rz = 0) {
  const p = part(g, style, unit, x, y, z, w, h, d);
  p.rotation.z = rz;
  return p;
}

export function plane(g, style, x, y, z, w, h) {
  return part(g, style, card, x, y, z, w, h, 1);
}

export function ball(g, style, x, y, z, w, h = w, d = w) {
  return part(g, style, w < 0.086 ? small : oval, x, y, z, w, h, d);
}

export function rod(g, style, x, y, z, r, h, top = r, sides = 10) {
  if (r === top && sides === 10) return part(g, style, peg, x, y, z, r, h, r);
  return part(g, style, new T.CylinderGeometry(top, r, h, sides), x, y, z);
}

export function path(g, style, points, radius, segments = 14, sides = 5) {
  const line = new T.CatmullRomCurve3(points.map((p) => new V(...p)));
  return part(g, style, new T.TubeGeometry(line, segments, radius, sides), 0, 0, 0);
}

export function ring(g, style, x, y, z, r, tube, sides = 16) {
  return part(g, style, new T.TorusGeometry(r, tube, 5, sides), x, y, z);
}

export function contact(g, x, y, z, w, d) {
  plane(g, 'contact', x, y + 0.002, z, w, d).rotation.x = -PI / 2;
}

export function bake(g, library, id = null, shadows = true) {
  const buckets = new Map();
  const matrix = new T.Matrix4(),
    normal = new T.Matrix3(),
    v = new V();
  g.updateWorldMatrix(true, true);
  const inv = g.matrixWorld.clone().invert();
  g.traverse((obj) => {
    const geo = obj.geometry;
    if (!geo) return;
    const mat = library[obj.style];
    if (!mat) throw Error('Missing market material ' + obj.style);
    if (!buckets.has(mat)) buckets.set(mat, { pos: [], uv: [], rgb: [], norm: [], indices: [] });
    const { pos, uv, rgb, norm, indices } = buckets.get(mat);
    const base = pos.length / 3;
    matrix.multiplyMatrices(inv, obj.matrixWorld);
    normal.getNormalMatrix(matrix);
    const a = geo.attributes;
    const grainAngle = obj.scale.y > obj.scale.x && obj.scale.y > obj.scale.z;
    const offset = Math.abs(obj.position.y * 2.71 + obj.position.x * 1.47) % 1;
    for (let i = 0; i < a.position.count; i++) {
      v.fromBufferAttribute(a.position, i).applyMatrix4(matrix);
      pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(a.normal, i).applyNormalMatrix(normal);
      norm.push(v.x, v.y, v.z);
      const u = a.uv?.getX(i) ?? 0,
        t = a.uv?.getY(i) ?? 0;
      if (mat === library.wood) {
        uv.push((grainAngle ? t : u) + offset, (grainAngle ? u : t) * 0.567 + offset * 0.72);
      } else if (mat === library.stone) {
        uv.push(u + offset, t + offset);
      } else uv.push(u, t);
      const { r, g, b } = obj.tint;
      if (a.color) rgb.push(r * a.color.getX(i), g * a.color.getY(i), b * a.color.getZ(i));
      else rgb.push(r, g, b);
    }
    const count = geo.index?.count || a.position.count;
    for (let i = 0; i < count; i++) indices.push(base + (geo.index ? geo.index.getX(i) : i));
  });
  g.clear();
  for (const [mat, data] of buckets) {
    const geo = new T.BufferGeometry();
    geo.setIndex(data.indices);
    for (const [attr, name, n] of [
      ['position', 'pos', 3],
      ['normal', 'norm', 3],
      ['uv', 'uv', 2],
      ['color', 'rgb', 3],
    ]) {
      geo.setAttribute(attr, new T.Float32BufferAttribute(data[name], n));
    }
    geo.computeBoundingSphere();
    const batch = new T.Mesh(geo, mat);
    batch.castShadow = shadows && !mat.transparent && !mat.isMeshBasicMaterial;
    batch.receiveShadow = shadows && !mat.isMeshBasicMaterial;
    if (id && mat !== library.contact) batch.userData.interactive = id;
    if (mat === library.contact) batch.raycast = () => {};
    g.add(batch);
  }
}

export function sign(g, title, subtitle, x, y, z, w, h, id, yaw = 0) {
  const frame = group(g, x, y, z, yaw);
  const wood = new T.Mesh(new T.BoxGeometry(w, h, 0.065), new T.MeshStandardMaterial({ color: 0x693c20 }));
  const plaque = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({
      map: createSignTexture(title, subtitle),
      alphaTest: 0.36,
      toneMapped: false,
    })
  );
  plaque.position.z = 0.035;
  frame.add(wood, plaque);
  frame.userData.interactive = plaque.userData.interactive = wood.userData.interactive = id;
  plaque.name = 'sign-' + id;
  return frame;
}

export function gift(g, x, y, z, w, h, style, ribbon, yaw = 0) {
  const parcel = group(g, x, y, z, yaw);
  const d = w * 0.88;
  contact(parcel, 0, 0, 0, w * 1.85, d * 1.85);
  box(parcel, style, 0, h * 0.5, 0, w, h, d);
  box(parcel, style, 0, h - 0.028, 0, w + 0.021, 0.063, d + 0.019);
  const silk = ['glossy', ribbon];
  box(parcel, silk, 0, h * 0.5 + 0.005, 0, w + 0.027, h + 0.012, 0.14 * w);
  box(parcel, silk, 0, h * 0.5 + 0.006, 0, 0.14 * w, h + 0.016, d + 0.024);
  for (const s of [-1, 1]) {
    const loop = ring(parcel, silk, s * w * 0.116, h + w * 0.095, 0, w * 0.13, w * 0.027, 10);
    loop.scale.y = 0.52;
    loop.rotation.set(0.19, s * 0.32, s * 0.49);
  }
}

export function lantern(g, lights, x, y, z, size = 1) {
  const lamp = group(g, x, y, z);
  lamp.scale.setScalar(size);
  const brass = ['brass', 0x80502d];
  rod(lamp, brass, 0, 0.034, 0, 0.144, 0.07, 0.135, 8);
  rod(lamp, ['luminous', 0xffdfa3], 0, 0.205, 0, 0.1, 0.28, 0.116, 8);
  for (let j = 0; j < 4; j++) {
    rod(lamp, brass, Math.sin((j * PI) / 2) * 0.111, 0.2, Math.cos((j * PI) / 2) * 0.111, 0.012, 0.31);
  }
  rod(lamp, brass, 0, 0.397, 0, 0.157, 0.12, 0.061, 8);
  ball(lamp, 'snow', 0, 0.45, 0, 0.107, 0.042, 0.109);
  ring(lamp, brass, 0, 0.501, 0, 0.052, 0.009, 10);
  lights.add(lamp, 0, 0.23, 0, 1.68 * size, 0xffac50, 0.83);
}
