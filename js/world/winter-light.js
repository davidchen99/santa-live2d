import * as T from '../../vendor/three.module.min.js';
import { V, TAU } from './model-kit.js';
import { radialMap, seeded } from './textures.js';

// A single instanced sheet of camera-facing, depth-tested lights. Local
// coordinates are resolved once, before the construction groups are baked.
export class FairyLights {
  constructor() {
    this.points = [];
    this.phases = [];
    this.tints = [];
    this.motion = [];
  }

  add(g, x, y, z, spread, color = 0xffb85f, gain = 0.85, type = 0, wind = 0) {
    const point = g.localToWorld(new V(x, y, z));
    const tint = new T.Color(color);
    this.points.push(...point.toArray());
    this.phases.push(spread, this.tints.length * 1.1745, gain, type);
    this.tints.push(...tint.toArray());
    this.motion.push(wind);
  }

  finish(scene) {
    const g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
    g.setIndex([0, 1, 2, 2, 1, 3]);
    for (const [key, data, n] of [
      ['center', this.points, 3],
      ['tint', this.tints, 3],
      ['lamp', this.phases, 4],
      ['wind', this.motion, 1],
    ]) {
      g.setAttribute(key, new T.InstancedBufferAttribute(new Float32Array(data), n));
    }
    g.instanceCount = this.motion.length;
    this.uniforms = { time: { value: 0 }, mode: { value: 0 }, heat: { value: 0 }, film: { value: false } };
    const mat = new T.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        attribute vec3 center, tint;
        attribute vec4 lamp;
        attribute float wind;
        uniform float time, mode, heat;
        varying vec2 p;
        varying vec3 lightColor;
        varying float power, core;
        void main(){
          p = position.xy;
          vec3 origin = center + vec3(0.,0.,wind * sin(time * 1.32));
          vec4 view = viewMatrix * vec4(origin,1.);
          float d = -view.z;
          float phase = lamp.y;
          float size = lamp.x;
          lightColor = tint;
          power = lamp.z * (.946 + .054 * sin(2.1*time + phase));
          core = lamp.w < 0. ? 0. : .077;
          if(lamp.w == 1.){
            if(mode > .5 && mode < 1.5){
              lightColor = .12 + .88 * pow(.5+.5*cos(phase + time*.62 + vec3(0.,2.1,4.2)),vec3(2.));
            } else if(mode > 1.5){
              lightColor = mix(vec3(.13,.87,1.),vec3(.87,.34,1.),.5+.5*sin(phase*.05+time));
              power *= .78 + .22*sin(phase*.08 + time*2.);
            }
          }
          if(lamp.w == -2.) power *= 1. + heat*.67 + .12*sin(14.*time);
          power *= smoothstep(.09,.54,d) * (1.-.76*smoothstep(12.,32.,d));
          view.xy += p * size * .5;
          view.z += min(.19,size*.084);
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `
        uniform bool film;
        varying vec2 p;
        varying vec3 lightColor;
        varying float power, core;
        void main(){
          float r = length(p);
          float center = core > 0. ? 1.0-smoothstep(core*.38,core,r) : 0.;
          float halo = .55*exp(-r*6.) + .125*exp(-r*r*4.5);
          vec3 c = halo*pow(lightColor,vec3(.68)) + center*(.42+lightColor*1.5);
          gl_FragColor=vec4(c*power*(film ? .57 : 1.),1.);
        }`,
    });
    const glow = new T.Mesh(g, mat);
    glow.onBeforeRender = (renderer) => {
      this.uniforms.film.value = renderer.getRenderTarget() !== null;
    };
    glow.frustumCulled = false;
    glow.raycast = () => {};
    glow.renderOrder = 5;
    scene.add(glow);
  }
}

// Soft studio reflections painted into a small local equirectangular map.
// Three's core renderer filters it once for wool, lacquer, ice and glass.
function winterStudio() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, 128);
  sky.addColorStop(0, '#acc4ed');
  sky.addColorStop(0.49, '#3c466b');
  sky.addColorStop(0.54, '#644832');
  sky.addColorStop(1, '#ad9f9a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 256, 128);
  for (const x of [22, 37, 115, 192, 202]) {
    ctx.fillStyle = x === 115 ? '#f8fcff' : '#ffe4b6';
    ctx.fillRect(x, x % 2 ? 23 : 48, x === 115 ? 28 : 7, x % 2 ? 36 : 21);
  }
  const map = new T.CanvasTexture(c);
  map.mapping = T.EquirectangularReflectionMapping;
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

export function winterNight(m) {
  const { scene } = m;
  const rand = seeded(24);
  scene.fog = new T.FogExp2(0x293b63, 0.045);
  scene.environment = winterStudio();
  scene.environmentIntensity = 0.304;
  const dome = new T.Mesh(
    new T.SphereGeometry(58, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 v; void main(){v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
      varying vec3 v;
      void main(){
        vec3 d=normalize(v);
        float h=smoothstep(.025,.64,d.y);
        vec3 c=mix(vec3(.195,.292,.46),vec3(.018,.038,.119),pow(h,.56));
        c+=vec3(.115,.081,.106)*exp(-pow(abs(d.y-.1)*8.,2.))*(.62+.38*cos(4.*d.x+1.5));
        float r=distance(d,normalize(vec3(-.56,.546,-1.)));
        c+=vec3(.27,.31,.39)*exp(-r*8.)+vec3(.57,.51,.37)*(1.-smoothstep(.032,.033,r));
        gl_FragColor=sRGBTransferEOTF(vec4(c,1.));
        #include <colorspace_fragment>
      }`,
    })
  );
  dome.raycast = () => {};
  dome.renderOrder = -10;
  scene.add(dome);
  const pos = [];
  for (let i = 0; i < 960; i++) {
    const a = rand() * TAU,
      y = rand() * 0.89 + 0.13,
      r = Math.sqrt(Math.max(0, 1 - y * y));
    pos.push(44 * r * Math.cos(a), 44 * y, 44 * r * Math.sin(a));
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  const stars = new T.Points(
    g,
    new T.PointsMaterial({
      color: 0xfff5dd,
      size: 0.247,
      opacity: 0.75,
      transparent: true,
      depthWrite: false,
      fog: false,
      map: radialMap([
        [0, '#ffffff'],
        [0.36, '#fff8e791'],
        [1, '#ffffff00'],
      ]),
    })
  );
  stars.raycast = () => {};
  scene.add(stars);
  const moon = new T.DirectionalLight(0xaccbff, 1.13);
  moon.position.set(-7, 13, -8);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  Object.assign(moon.shadow.camera, { near: 1, far: 35, left: -10, right: 10, top: 10, bottom: -10 });
  moon.shadow.camera.updateProjectionMatrix();
  moon.shadow.normalBias = 0.026;
  moon.shadow.bias = -0.00035;
  scene.add(moon, new T.HemisphereLight(0x9cbaff, 0x827391, 0.93));
  const localLight = (x, y, z, col, power, radius) => {
    const light = new T.PointLight(col, power, radius, 1.72);
    light.position.set(x, y, z);
    scene.add(light);
    return light;
  };
  m.treeLight = localLight(-0.3, 2.34, 2.18, 0xffb052, 3.6, 5.8);
  m.santaLight = localLight(1.42, 2.29, 5.31, 0xffdcad, 6, 5.2);
  m.stallLight = localLight(-4.77, 2.07, 0.43, 0xffb860, 4.15, 4.8);
  m.fireLight = localLight(0, 0, 0, 0xff893c, 6, 5.6);
}

export function mist(parent, map, x, y, z, size, color = 0xffedd9) {
  const puff = new T.Sprite(
    new T.SpriteMaterial({ map, color, transparent: true, opacity: 0, depthWrite: false })
  );
  puff.position.set(x, y, z);
  parent.add(puff);
  puff.raycast = () => {};
  return { puff, x, y, size };
}
