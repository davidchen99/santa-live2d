import * as T from '../../vendor/three.module.min.js';
import { createWishTagTexture, radialMap, seeded } from './textures.js';
import { V, materials } from './model-kit.js';
import { FairyLights, winterNight } from './winter-light.js';
import { christmasFir, skyline, ground, stage, floors } from './landscape.js';
import { cottage, candyStall, wishWall } from './workshops.js';

function view(label, position, target, portrait = null) {
  return { label, pos: new V(...position), lookAt: new V(...target), portrait };
}

export const LANDMARKS = {
  plaza: view(
    '广场全景',
    [0.02, 1.74, 9.77],
    [0.48, 2.15, 0.55],
    [
      [2.12, 1.63, 10.11],
      [1.15, 2.1, 0],
    ]
  ),
  santa: view(
    '圣诞老人',
    [1.373, 1.316, 6.52],
    [2.3, 0.86, 3.8],
    [
      [1.51, 1.27, 6.98],
      [2.3, 1.02, 3.8],
    ]
  ),
  tree: view(
    '圣诞树',
    [-2.4, 1.54, 6.15],
    [0, 2.64, 0],
    [
      [-2.77, 1.54, 7.48],
      [0, 2.45, 0],
    ]
  ),
  stall: view(
    '糖果热饮摊',
    [-2.219, 1.635, 2.27],
    [-5.73, 1.962, 0.122],
    [
      [-1.589, 1.53, 2.779],
      [-4.843, 1.547, 0.322],
    ]
  ),
  cottage: view(
    '暖炉小屋',
    [4.219, 1.674, -2.49],
    [6.06, 1.312, -4.651],
    [
      [4.03, 1.34, -2.66],
      [6.11, 1.22, -4.911],
    ]
  ),
  wishboard: view(
    '心愿木牌',
    [3.338, 1.607, 1.373],
    [6.8, 1.892, 2.2],
    [
      [2.626, 1.417, 1.414],
      [6.8, 1.678, 2.01],
    ]
  ),
  aerial: view(
    '高空俯瞰',
    [-5.7, 7.86, 10.42],
    [0.57, 1.516, -0.287],
    [
      [-1.84, 10.49, 13.36],
      [0.327, 1.73, 0],
    ]
  ),
};

export function landmarkPose(key, aspect) {
  const lm = LANDMARKS[key];
  if (aspect < 0.85 && lm.portrait) {
    return { pos: new V(...lm.portrait[0]), lookAt: new V(...lm.portrait[1]) };
  }
  return lm;
}

export class ChristmasMarketScene {
  constructor(scene, dioramaTextures, santa3D, santaTextures) {
    this.scene = scene;
    this.tex = dioramaTextures;
    this.mat = materials(this.tex);
    this.santa = santa3D;
    this.santaTex = santaTextures;
    this.time = 0;
    this.treeLightMode = 0;
    this.fireBoost = 0;
    this.flameTime = { value: 0 };
    this.colliders = [];
    this.hotspots = [];
    this.flames = [];
    this.steam = [];
    this.smoke = [];
    this.wishTags = [];
    this.walkMarkerAlpha = 0;
    this.lights = new FairyLights();
    this.pools = [
      [1.54, 3.77, 0.76, 0.7],
      [3.253, 3.46, 1.36, 1.86],
      [-4.29, 0.27, 1.02, 0.64],
      [3.82, -2.32, 1.24, 0.57],
      [5.72, 2.42, 0.72, 0.62],
      [0.01, 0, 0.71, 0.139],
    ];
    winterNight(this);
    skyline(this);
    ground(this);
    christmasFir(this);
    stage(this);
    candyStall(this);
    cottage(this);
    wishWall(this);
    this._loadWishes();
    this.lights.finish(scene);
    this._snowfall();
    this._embers();
    this.walkMarker = new T.Mesh(
      new T.RingGeometry(0.187, 0.222, 36),
      new T.MeshBasicMaterial({
        color: 0xffd480,
        transparent: true,
        opacity: 0,
        side: T.DoubleSide,
        depthWrite: false,
      })
    );
    this.walkMarker.rotation.x = -Math.PI / 2;
    this.scene.add(this.walkMarker);
  }

  block(x, z, r) {
    this.colliders.push({ type: 'circle', x, z, r });
  }

  localBlock(g, x, z, r) {
    const v = g.localToWorld(new V(x, 0, z));
    this.block(v.x, v.z, r);
  }

  hot(id, label, x, z, radius) {
    this.hotspots.push({ id, label, pos: new V(x, 1.5, z), radius });
  }

  heightAt(x, z) {
    return floors(x, z);
  }

  _loadWishes() {
    const wishes = [
      ['愿今年冬天温暖平安，所愿皆成真！', '圣诞小精灵'],
      ['每天开心健康，早睡不加班～', '热可可爱好者'],
      ['和喜欢的人一起看一场雪！', '冬日旅人'],
      ['愿所有好运都在平安夜如约而至', '拐杖糖'],
    ];
    for (const [text, author] of wishes) this.addWishTag(text, author, false);
    try {
      const data = JSON.parse(localStorage.getItem('santa_market_wishes') || '[]');
      if (Array.isArray(data))
        for (const item of data.slice(-6)) {
          if (typeof item?.text === 'string') this.addWishTag(item.text, String(item.author || '冬日旅人'), false);
        }
    } catch {
      /* Private mode can disable storage. Wishes still hang in this session. */
    }
  }

  addWishTag(text, author = '冬日旅人', persist = true) {
    let slot = this.wishTags.length;
    if (slot === 10) {
      const old = this.wishTags.shift();
      slot = old.slot;
      this.wishBoardGroup.remove(old.mesh);
      old.mesh.geometry.dispose();
      old.mesh.material.map.dispose();
      old.mesh.material.dispose();
    }
    const geo = new T.BoxGeometry(0.437, 0.525, 0.034);
    geo.translate(0, -0.28, 0);
    const mesh = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({
        map: createWishTagTexture(text, author),
        color: 0xffeed9,
        roughness: 0.85,
        emissive: 0x392618,
      })
    );
    mesh.position.set(((slot % 5) - 2) * 0.557, slot < 5 ? 1.955 : 1.243, 0.087);
    mesh.userData.interactive = 'wishboard';
    this.wishBoardGroup.add(mesh);
    this.wishTags.push({ mesh, slot, phase: slot * 1.742 });
    if (persist) {
      try {
        const prev = JSON.parse(localStorage.getItem('santa_market_wishes') || '[]');
        const next = Array.isArray(prev) ? prev.slice(-5) : [];
        next.push({ text, author });
        localStorage.setItem('santa_market_wishes', JSON.stringify(next));
      } catch {
        /* The in-memory tag is already visible. */
      }
    }
  }

  _snowfall() {
    const rand = seeded(4512);
    const p = [];
    for (let i = 0; i < 1250; i++) p.push(30 * rand() - 15, 13 * rand(), 30 * rand() - 15);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    this.snowPoints = new T.Points(
      geo,
      new T.PointsMaterial({
        size: 0.111,
        color: 0xfffaff,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        map: radialMap(
          [
            [0, '#ffffff'],
            [0.37, '#fffaffbc'],
            [1, '#ffffff00'],
          ],
          32
        ),
      })
    );
    // Out-of-focus flakes should never turn into opaque discs at the lens.
    this.snowPoints.material.onBeforeCompile = (shader) => {
      const varying = 'varying float snowFade;\n';
      shader.vertexShader =
        varying +
        shader.vertexShader.replace(
          '#include <fog_vertex>',
          `
        snowFade=smoothstep(.42,1.84,-mvPosition.z);
        gl_PointSize=min(gl_PointSize,28.);
        #include <fog_vertex>
      `
        );
      shader.fragmentShader =
        varying +
        shader.fragmentShader.replace(
          '#include <map_particle_fragment>',
          `
        #include <map_particle_fragment>
        diffuseColor.a*=snowFade;
      `
        );
    };
    this.snowPoints.raycast = () => {};
    this.snowPoints.frustumCulled = false;
    this.scene.add(this.snowPoints);
  }

  setSnowVisible(v) {
    this.snowPoints.visible = !!v;
  }

  showWalkMarker(x, z) {
    this.walkMarker.position.set(x, floors(x, z) + 0.033, z);
    this.walkMarkerAlpha = 1;
  }

  cycleTreeLights() {
    this.treeLightMode = (this.treeLightMode + 1) % 3;
    this.lights.uniforms.mode.value = this.treeLightMode;
    this.treeLight.color.setHex([0xffb35a, 0xff8b8b, 0x83ccff][this.treeLightMode]);
    return ['暖金星光模式', '缤纷糖果彩灯模式', '冬夜极光呼吸模式'][this.treeLightMode];
  }

  _embers() {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(24 * 3), 3));
    this.embers = new T.Points(
      geo,
      new T.PointsMaterial({
        map: radialMap(
          [
            [0, '#ffffff'],
            [0.5, '#fff5c781'],
            [1, '#ffffff00'],
          ],
          32
        ),
        size: 0.044,
        color: 0xffbd40,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.embers.frustumCulled = false;
    this.cottageGroup.add(this.embers);
  }

  stokeFireplace() {
    this.fireBoost = 1;
  }

  _air(puffs, rate, rise, smoke) {
    const t = this.time;
    for (const { puff, x, y, size, phase } of puffs) {
      const f = (1 + t * rate + phase) % 1;
      const scale = size * (0.68 + f * 1.68);
      puff.position.x = x + f * (smoke ? 0.644 : 0.05) + 0.066 * f * sinWave(t, phase);
      puff.position.y = y + f * rise;
      puff.scale.set(scale, scale * (smoke ? 1.14 : 1.88), 1);
      puff.material.opacity = Math.sin(Math.PI * f) * (smoke ? 0.29 : 0.62);
    }
  }

  update(dt, viewerWorldPos) {
    this.time += dt;
    const t = this.time;
    const santaDist = this.santa.update(dt, viewerWorldPos);
    this.wind.value = this.flameTime.value = this.lights.uniforms.time.value = t;
    this.treeStar.rotation.y = Math.atan2(viewerWorldPos.x, viewerWorldPos.z) + 0.185 * Math.sin(t * 0.88);
    this.treeLight.intensity = 2.33 + Math.sin(t * 2) * 0.26;
    this.fireBoost = Math.max(0, this.fireBoost - dt * 0.42);
    this.lights.uniforms.heat.value = this.fireBoost;
    this.fireLight.intensity = 4.75 + this.fireBoost * 4.1 + 0.62 * Math.sin(t * 13) + 0.35 * Math.cos(t * 19.57);
    for (const { mesh, size, phase } of this.flames) {
      const height = size * (1 + 0.19 * Math.sin(8 * t + phase) + 0.17 * Math.sin(t * 13.713 + phase));
      mesh.scale.set(size, height * (1 + this.fireBoost * 0.45), size);
    }
    const sparks = this.embers.geometry.attributes.position;
    this.embers.geometry.setDrawRange(0, 6 + Math.ceil(this.fireBoost * 18));
    for (let i = 0; i < sparks.count; i++) {
      const f = (t * 0.778 + i * 0.624) % 1;
      sparks.setXYZ(
        i,
        0.321 * Math.sin(i * 11.2 + f * 0.52),
        0.51 + f * (0.637 + this.fireBoost * 0.411),
        -1.061 + 0.13 * Math.cos(i + f)
      );
    }
    sparks.needsUpdate = true;
    this.spinningCandy.rotation.y = t * 0.8;
    this._air(this.steam, 0.56, 0.585, false);
    this._air(this.smoke, 0.245, 2.388, true);
    for (const tag of this.wishTags) {
      tag.mesh.rotation.x = -0.063 + 0.075 * Math.sin(t * 1.62 + tag.phase);
      tag.mesh.rotation.z = 0.047 * Math.sin(t * 1.3 + tag.phase);
    }
    if (this.snowPoints.visible) {
      const attr = this.snowPoints.geometry.attributes.position,
        a = attr.array;
      for (let i = 0; i < a.length; i += 3) {
        a[i] += (0.093 + 0.132 * Math.sin(t * 0.71 + i)) * dt;
        a[i + 1] -= (0.525 + (i % 19) * 0.032) * dt;
        a[i + 2] += 0.022 * dt;
        const x = a[i] - 5.8,
          z = a[i + 2] + 4.6;
        const indoors =
          a[i + 1] < 3.59 && Math.abs(0.729 * x + 0.685 * z) < 2.53 && Math.abs(-0.685 * x + 0.729 * z) < 2.13;
        if (
          a[i + 1] < 0 ||
          indoors ||
          (a[i + 1] < 2.77 && Math.abs(a[i] + 5.8) < 1.12 && Math.abs(a[i + 2] - 0.2) < 1.83)
        ) {
          a[i] = Math.random() * 30 - 15;
          a[i + 1] = 12.98;
          a[i + 2] = Math.random() * 30 - 15;
        }
      }
      attr.needsUpdate = true;
    }
    if (this.walkMarkerAlpha > 0) {
      this.walkMarkerAlpha = Math.max(0, this.walkMarkerAlpha - dt * 0.89);
      this.walkMarker.material.opacity = this.walkMarkerAlpha;
      this.walkMarker.scale.setScalar(1.5 - 0.5 * this.walkMarkerAlpha);
    }
    let activeHotspot = null,
      best = Infinity;
    for (const h of this.hotspots) {
      const d = Math.hypot(viewerWorldPos.x - h.pos.x, viewerWorldPos.z - h.pos.z);
      if (d < h.radius && d < best) {
        activeHotspot = h;
        best = d;
      }
    }
    return { santaDist, activeHotspot };
  }
}

function sinWave(t, phase) {
  return Math.sin(3.2 * t + phase * 6.28) + 0.28 * Math.sin(5.6 * t + phase * 8.2);
}
