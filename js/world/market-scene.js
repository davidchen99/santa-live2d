/**
 * Walkable 3D Miniature Handcrafted Christmas Market & Fireplace Gift Cottage
 * Contains:
 * - Twilight starry sky dome + crescent moon + 750 drifting 3D snowflakes
 * - Central glowing needle-felted Christmas tree (3 interactive light modes)
 * - Handmade Knitted 3D Santa welcome spot
 * - West Handmade Candy & Hot Cocoa Stall (steaming mugs + candy giveaway)
 * - North-East Walkable Open-Front Fireplace Gift Cottage (flickering flames + stockings + presents)
 * - East Winter Wish Board (real-time swaying 3D wooden wish plaques persisted to localStorage)
 * - Overhead catenary warm fairy-light garlands & perimeter snowy fir forest
 */
import * as THREE from '../../vendor/three.module.min.js';
import { createSignTexture, createWishTagTexture } from './textures.js';

export const LANDMARKS = {
  plaza: {
    label: '广场全景',
    pos: new THREE.Vector3(0.0, 1.62, 9.2),
    lookAt: new THREE.Vector3(0.6, 1.5, 0.5),
  },
  santa: {
    label: '圣诞老人',
    pos: new THREE.Vector3(1.25, 1.50, 6.55),
    lookAt: new THREE.Vector3(2.3, 1.02, 3.8),
  },
  tree: {
    label: '圣诞树',
    pos: new THREE.Vector3(-2.3, 1.65, 3.2),
    lookAt: new THREE.Vector3(0.0, 2.35, 0.0),
  },
  stall: {
    label: '糖果热饮摊',
    pos: new THREE.Vector3(-2.6, 1.55, 1.15),
    lookAt: new THREE.Vector3(-5.8, 1.35, 0.2),
  },
  cottage: {
    label: '暖炉小屋',
    pos: new THREE.Vector3(4.55, 1.52, -2.75),
    lookAt: new THREE.Vector3(5.9, 1.15, -4.9),
  },
  wishboard: {
    label: '心愿木牌',
    pos: new THREE.Vector3(4.95, 1.55, 2.35),
    lookAt: new THREE.Vector3(6.8, 1.55, 2.2),
  },
  aerial: {
    label: '高空俯瞰',
    pos: new THREE.Vector3(-8.8, 7.6, 10.6),
    lookAt: new THREE.Vector3(0.8, 1.1, -0.5),
  },
};

function makeGiftBox(w, h, d, bodyCol, ribbonCol) {
  const grp = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color: bodyCol, roughness: 0.62 })
  );
  box.position.y = h / 2;
  box.castShadow = true;
  box.receiveShadow = true;
  grp.add(box);

  const ribMat = new THREE.MeshStandardMaterial({ color: ribbonCol, roughness: 0.35, metalness: 0.25 });
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.015, h + 0.015, d * 0.18), ribMat);
  r1.position.y = h / 2;
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.18, h + 0.015, d + 0.015), ribMat);
  r2.position.y = h / 2;
  grp.add(r1, r2);

  // Cute ribbon bow loops on top
  for (const s of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(w * 0.14, w * 0.035, 8, 14), ribMat);
    loop.position.set(s * w * 0.12, h + w * 0.07, 0);
    loop.rotation.y = s * 0.3;
    loop.rotation.z = s * 0.45;
    grp.add(loop);
  }
  return grp;
}

function makeSnowyPine(scale = 1, pineMap = null) {
  const grp = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14 * scale, 0.2 * scale, 0.8 * scale, 8),
    new THREE.MeshStandardMaterial({ color: 0x5c3721, roughness: 0.95 })
  );
  trunk.position.y = 0.4 * scale;
  grp.add(trunk);

  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0x24593b,
    map: pineMap,
    roughness: 0.92,
  });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf4f2f7, roughness: 0.88 });

  const tiers = [
    { y: 1.25, r: 1.05, h: 1.35 },
    { y: 2.05, r: 0.82, h: 1.15 },
    { y: 2.75, r: 0.56, h: 0.95 },
  ];
  tiers.forEach((t) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r * scale, t.h * scale, 10), foliageMat);
    cone.position.y = t.y * scale;
    cone.castShadow = true;
    grp.add(cone);

    // Dusted snow cap on each tier
    const cap = new THREE.Mesh(new THREE.ConeGeometry(t.r * 0.62 * scale, t.h * 0.38 * scale, 10), snowMat);
    cap.position.y = (t.y + t.h * 0.32) * scale;
    grp.add(cap);
  });
  return grp;
}

function makeWarmGarland(p1, p2, sag = 0.75, bulbs = 9) {
  const grp = new THREE.Group();
  const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
  mid.y -= sag;
  const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
  const wire = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 18, 0.014, 5, false),
    new THREE.MeshBasicMaterial({ color: 0x2a1c16 })
  );
  grp.add(wire);

  const bulbGeo = new THREE.SphereGeometry(0.055, 8, 8);
  const colors = [0xffdf91, 0xffb86b, 0xfff1c9, 0xff7b6b];
  const bulbMeshes = [];
  for (let i = 1; i <= bulbs; i++) {
    const t = i / (bulbs + 1);
    const pt = curve.getPoint(t);
    const mat = new THREE.MeshBasicMaterial({ color: colors[i % colors.length] });
    const b = new THREE.Mesh(bulbGeo, mat);
    b.position.copy(pt);
    b.position.y -= 0.04;
    grp.add(b);
    bulbMeshes.push({ mesh: b, phase: Math.random() * Math.PI * 2 });
  }
  return { group: grp, bulbs: bulbMeshes };
}

export class ChristmasMarketScene {
  constructor(scene, dioramaTextures, santa3D, santaTextures) {
    this.scene = scene;
    this.tex = dioramaTextures;
    this.santa = santa3D;
    this.santaTex = santaTextures;

    this.time = 0;
    this.treeLightMode = 0; // 0: warm gold, 1: festive rainbow, 2: gentle starlight pulse
    this.fireBoost = 0;
    this.colliders = []; // { type: 'circle', x, z, r } or { type: 'box', minX, maxX, minZ, maxZ }
    this.hotspots = []; // { id, label, pos: Vector3, radius: number }
    this.groundMesh = null;

    // Animated elements
    this.treeBulbs = [];
    this.garlandBulbs = [];
    this.flames = [];
    this.hearthEmbers = [];
    this.steamPuffs = [];
    this.chimneySmoke = [];
    this.wishTags = [];
    this.spinningCandy = null;
    this.walkMarker = null;
    this.walkMarkerAlpha = 0;

    this._setupSkyAndLights();
    this._buildGround();
    this._buildCentralTree();
    this._buildSantaStage();
    this._buildCandyStall();
    this._buildFireplaceCottage();
    this._buildWishBoard();
    this._buildPerimeterAndGarlands();
    this._buildSnowSystem();
    this._buildWalkMarker();
  }

  _setupSkyAndLights() {
    this.scene.fog = new THREE.FogExp2(0x16192b, 0.024);

    // Gradient winter night sky dome
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 64;
    skyCanvas.height = 256;
    const sctx = skyCanvas.getContext('2d');
    const grd = sctx.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0.0, '#0a0e1f');
    grd.addColorStop(0.38, '#151c38');
    grd.addColorStop(0.68, '#28233c');
    grd.addColorStop(0.88, '#4a3138');
    grd.addColorStop(1.0, '#2c1e26');
    sctx.fillStyle = grd;
    sctx.fillRect(0, 0, 64, 256);
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(55, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    );
    this.scene.add(skyDome);

    // Twinkling stars in upper dome
    const starPositions = [];
    for (let i = 0; i < 320; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.42;
      const r = 46;
      starPositions.push(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.cos(phi) + 2,
        r * Math.sin(phi) * Math.sin(theta)
      );
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xfff3d4, size: 0.28, transparent: true, opacity: 0.85, fog: false })
    );
    this.scene.add(stars);

    // Warm golden moon high in the winter sky
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(1.75, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0xfff0c8, fog: false })
    );
    moon.position.set(-16, 21, -24);
    this.scene.add(moon);

    // Balanced mobile-friendly lighting (warm cozy market glow + soft cool winter moonlight)
    const hemi = new THREE.HemisphereLight(0x8aa2d8, 0x4b2a22, 0.85);
    this.scene.add(hemi);

    const moonDir = new THREE.DirectionalLight(0xd9e4ff, 0.72);
    moonDir.position.set(-10, 16, 12);
    moonDir.castShadow = true;
    moonDir.shadow.mapSize.set(1024, 1024);
    moonDir.shadow.camera.near = 2;
    moonDir.shadow.camera.far = 38;
    const d = 14;
    moonDir.shadow.camera.left = -d;
    moonDir.shadow.camera.right = d;
    moonDir.shadow.camera.top = d;
    moonDir.shadow.camera.bottom = -d;
    moonDir.shadow.bias = -0.0008;
    this.scene.add(moonDir);

    // Warm key PointLights at the 4 main focal areas
    this.treeLight = new THREE.PointLight(0xffca7a, 4.5, 16, 1.5);
    this.treeLight.position.set(0, 3.6, 0);
    this.scene.add(this.treeLight);

    this.santaLight = new THREE.PointLight(0xffe4b5, 4.2, 10, 1.35);
    this.santaLight.position.set(1.9, 2.25, 5.1);
    this.scene.add(this.santaLight);

    this.stallLight = new THREE.PointLight(0xffb86c, 3.2, 10, 1.5);
    this.stallLight.position.set(-4.8, 2.4, 0.5);
    this.scene.add(this.stallLight);

    this.fireLight = new THREE.PointLight(0xff7d38, 4.8, 12, 1.5);
    this.fireLight.position.set(5.8, 1.2, -5.2);
    this.scene.add(this.fireLight);
  }

  _buildGround() {
    const geo = new THREE.CircleGeometry(24, 64);
    const mat = new THREE.MeshStandardMaterial({
      map: this.tex.snowGroundMap,
      bumpMap: this.tex.snowBump,
      bumpScale: 0.04,
      roughness: 0.92,
      metalness: 0.02,
    });
    const ground = new THREE.Mesh(geo, mat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    ground.name = 'SnowGround';
    this.scene.add(ground);
    this.groundMesh = ground;

    // Gentle miniature snow mounds along the edges for diorama coziness
    const moundMat = new THREE.MeshStandardMaterial({ color: 0xe6e4ee, roughness: 0.94 });
    const moundCoords = [
      [-11, -7, 3.2, 0.85], [11.5, -6, 3.4, 0.9], [-11, 7.5, 3.0, 0.75],
      [11, 7.5, 3.3, 0.8], [0, -13, 4.2, 1.1],
    ];
    moundCoords.forEach(([x, z, r, h]) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), moundMat);
      m.scale.set(1, h / r, 1);
      m.position.set(x, -0.1, z);
      m.receiveShadow = true;
      this.scene.add(m);
    });
  }

  _buildCentralTree() {
    const grp = new THREE.Group();
    grp.position.set(0, 0, 0);
    this.scene.add(grp);

    // Circular stone/wood tree planter base
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.72, 0.34, 24),
      new THREE.MeshStandardMaterial({ map: this.tex.woodMap, roughness: 0.85 })
    );
    base.position.y = 0.17;
    base.receiveShadow = true;
    grp.add(base);

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.42, 1.1, 12),
      new THREE.MeshStandardMaterial({ color: 0x52301d, roughness: 0.95 })
    );
    trunk.position.y = 0.75;
    grp.add(trunk);

    const pineMat = new THREE.MeshStandardMaterial({
      color: 0x1e5c39,
      map: this.tex.pineMap,
      roughness: 0.9,
    });
    const snowTrimMat = new THREE.MeshStandardMaterial({ color: 0xf6f3fa, roughness: 0.88 });

    const tiers = [
      { y: 1.55, r: 2.05, h: 1.55 },
      { y: 2.45, r: 1.65, h: 1.40 },
      { y: 3.30, r: 1.25, h: 1.25 },
      { y: 4.05, r: 0.86, h: 1.05 },
      { y: 4.68, r: 0.48, h: 0.82 },
    ];
    tiers.forEach((t) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 18), pineMat);
      cone.position.y = t.y;
      cone.castShadow = true;
      cone.receiveShadow = true;
      cone.userData.interactive = 'tree';
      grp.add(cone);

      const trim = new THREE.Mesh(new THREE.TorusGeometry(t.r * 0.92, 0.065, 8, 24), snowTrimMat);
      trim.rotation.x = Math.PI / 2;
      trim.position.y = t.y - t.h * 0.44;
      grp.add(trim);
    });

    // Radiant golden 3D Star topper!
    const starShape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 === 0 ? 0.42 : 0.19;
      const sx = Math.cos(a) * rad;
      const sy = Math.sin(a) * rad;
      if (i === 0) starShape.moveTo(sx, sy);
      else starShape.lineTo(sx, sy);
    }
    starShape.closePath();
    const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03 });
    starGeo.center();
    this.treeStar = new THREE.Mesh(
      starGeo,
      new THREE.MeshStandardMaterial({
        color: 0xffe074,
        emissive: 0xffb838,
        emissiveIntensity: 1.35,
        roughness: 0.2,
        metalness: 0.6,
      })
    );
    this.treeStar.position.y = 5.38;
    this.treeStar.userData.interactive = 'tree';
    grp.add(this.treeStar);

    // Spiral glowing fairy-light bulbs & glossy festive baubles around the tree!
    const bulbGeo = new THREE.SphereGeometry(0.065, 10, 8);
    const baubleGeo = new THREE.SphereGeometry(0.105, 12, 10);
    const baubleColors = [0xd62828, 0xf7c548, 0xfff3e0, 0x2a9d8f];

    for (let i = 0; i < 38; i++) {
      const p = i / 37;
      const angle = p * Math.PI * 10.5;
      const y = 1.05 + p * 3.75;
      const radius = (1.0 - p * 0.82) * 1.92;
      const mat = new THREE.MeshBasicMaterial({ color: 0xffe49c });
      const bulb = new THREE.Mesh(bulbGeo, mat);
      bulb.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      grp.add(bulb);
      this.treeBulbs.push({ mesh: bulb, mat, idx: i, phase: i * 0.45 });

      if (i % 3 === 0) {
        const bAng = angle + 0.55;
        const bMat = new THREE.MeshStandardMaterial({
          color: baubleColors[(i / 3) % baubleColors.length],
          roughness: 0.2,
          metalness: 0.55,
        });
        const bauble = new THREE.Mesh(baubleGeo, bMat);
        bauble.position.set(Math.cos(bAng) * (radius + 0.04), y - 0.1, Math.sin(bAng) * (radius + 0.04));
        bauble.userData.interactive = 'tree';
        grp.add(bauble);
      }
    }

    // Stacked gifts around tree base
    const treeGifts = [
      [-1.75, 0.85, 0.55, 0.44, 0.55, 0xc92a35, 0xf6cf7c, 0.3],
      [-1.25, 1.55, 0.46, 0.38, 0.46, 0x266b46, 0xe84a4f, -0.4],
      [1.65, -0.95, 0.58, 0.48, 0.52, 0xd89b3c, 0xfff2d6, 0.7],
      [0.45, -1.82, 0.50, 0.42, 0.50, 0xb8242e, 0xf2d084, 0.2],
      [-0.8, -1.7, 0.44, 0.52, 0.44, 0x2e5e8a, 0xffe5a8, -0.5],
    ];
    treeGifts.forEach(([x, z, w, h, d, c1, c2, ry]) => {
      const g = makeGiftBox(w, h, d, c1, c2);
      g.position.set(x, 0, z);
      g.rotation.y = ry;
      grp.add(g);
    });

    this.colliders.push({ type: 'circle', x: 0, z: 0, r: 2.08 });
    this.hotspots.push({
      id: 'tree',
      label: '✨ 切换圣诞树彩灯',
      pos: new THREE.Vector3(0, 1.6, 0),
      radius: 4.1,
    });
  }

  _buildSantaStage() {
    const sx = 2.3;
    const sz = 3.8;
    const grp = new THREE.Group();
    grp.position.set(sx, 0, sz);
    this.scene.add(grp);

    // Cozy knitted round rug on the snow
    const rug = new THREE.Mesh(
      new THREE.CylinderGeometry(1.38, 1.42, 0.03, 36),
      new THREE.MeshStandardMaterial({ map: this.tex.rugMap, roughness: 0.94 })
    );
    rug.position.y = 0.015;
    rug.receiveShadow = true;
    grp.add(rug);

    // Warm carved wooden display stump
    const stump = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.62, 0.14, 24),
      new THREE.MeshStandardMaterial({ map: this.tex.woodMap, roughness: 0.88 })
    );
    stump.position.y = 0.09;
    stump.receiveShadow = true;
    grp.add(stump);

    // Mount our 3D Handcrafted Knitted Santa right on the stump!
    this.santa.root.position.set(0, 0.16, 0);
    this.santa.root.scale.setScalar(1.12);
    this.santa.baseYaw = -0.35;
    this.santa.currentYaw = -0.35;
    grp.add(this.santa.root);

    // Miniature companion gifts & warm brass lantern beside Santa
    const g1 = makeGiftBox(0.36, 0.30, 0.36, 0xc8262e, 0xf7d688);
    g1.position.set(-0.78, 0.03, 0.38);
    g1.rotation.y = 0.45;
    const g2 = makeGiftBox(0.28, 0.24, 0.28, 0x246b46, 0xffdf99);
    g2.position.set(0.76, 0.03, 0.32);
    g2.rotation.y = -0.35;
    const g3 = makeGiftBox(0.22, 0.18, 0.22, 0xe2a23b, 0xfff5e0);
    g3.position.set(-0.62, 0.33, 0.38);
    g3.rotation.y = 0.15;
    grp.add(g1, g2, g3);

    // Cute warm brass snow lantern
    const lanGrp = new THREE.Group();
    lanGrp.position.set(0.88, 0.03, -0.36);
    const lanBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.15, 0.06, 8),
      new THREE.MeshStandardMaterial({ color: 0x3b2a22, metalness: 0.6, roughness: 0.4 })
    );
    const lanGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.10, 0.10, 0.24, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe49c })
    );
    lanGlass.position.y = 0.15;
    const lanCap = new THREE.Mesh(
      new THREE.ConeGeometry(0.15, 0.12, 8),
      new THREE.MeshStandardMaterial({ color: 0x3b2a22, metalness: 0.6, roughness: 0.4 })
    );
    lanCap.position.y = 0.32;
    lanGrp.add(lanBase, lanGlass, lanCap);
    grp.add(lanGrp);

    // Wooden welcome signpost beside Santa (board mounted cleanly in front of pole)
    const postGrp = new THREE.Group();
    postGrp.position.set(-1.12, 0, -0.42);
    postGrp.rotation.y = 0.32;
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.052, 0.88, 8),
      new THREE.MeshStandardMaterial({ color: 0x5c341e, roughness: 0.9 })
    );
    pole.position.y = 0.44;
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.30, 0.045),
      new THREE.MeshStandardMaterial({ map: createSignTexture('手作圣诞老人', '点我摸头 · 领礼物'), roughness: 0.8 })
    );
    board.position.set(0, 0.90, 0.048);
    board.userData.interactive = 'santa';
    postGrp.add(pole, board);
    grp.add(postGrp);

    this.colliders.push({ type: 'circle', x: sx, z: sz, r: 0.82 });
    this.hotspots.push({
      id: 'santa',
      label: '🎅 与圣诞老人互动',
      pos: new THREE.Vector3(sx, 1.15, sz),
      radius: 3.15,
    });
  }

  _buildCandyStall() {
    const grp = new THREE.Group();
    grp.position.set(-5.8, 0, 0.2);
    grp.rotation.y = Math.PI * 0.46; // Face toward central plaza
    this.scene.add(grp);

    const woodMat = new THREE.MeshStandardMaterial({ map: this.tex.woodMap, roughness: 0.88 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x4b2a19, roughness: 0.9 });

    // Lower counter box
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.08, 1.55), woodMat);
    counter.position.y = 0.54;
    counter.castShadow = true;
    counter.receiveShadow = true;
    counter.userData.interactive = 'stall';
    grp.add(counter);

    // Counter tabletop ledge
    const topLedge = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.1, 1.8), darkWoodMat);
    topLedge.position.y = 1.1;
    topLedge.receiveShadow = true;
    grp.add(topLedge);

    // 4 Corner posts
    for (const px of [-1.45, 1.45]) {
      for (const pz of [-0.66, 0.66]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.45, 0.14), darkWoodMat);
        post.position.set(px, 1.25, pz);
        post.castShadow = true;
        grp.add(post);
      }
    }

    // Back wall of stall
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(3.15, 2.35, 0.12), woodMat);
    backWall.position.set(0, 1.2, -0.72);
    grp.add(backWall);

    // Striped festive pitched awning roof
    const awningMat = new THREE.MeshStandardMaterial({ map: this.tex.awningMap, roughness: 0.82 });
    const roofL = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.12, 1.38), awningMat);
    roofL.position.set(0, 2.66, 0.56);
    roofL.rotation.x = 0.36;
    roofL.castShadow = true;
    const roofR = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.12, 1.38), awningMat);
    roofR.position.set(0, 2.66, -0.56);
    roofR.rotation.x = -0.36;
    grp.add(roofL, roofR);

    // Snow blanket atop roof ridge
    const snowRidge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.18, 3.72, 10),
      new THREE.MeshStandardMaterial({ color: 0xf4f2f8, roughness: 0.9 })
    );
    snowRidge.rotation.z = Math.PI / 2;
    snowRidge.position.y = 2.94;
    grp.add(snowRidge);

    // Signboard on stall front fascia
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.52, 0.08),
      new THREE.MeshStandardMaterial({ map: createSignTexture('手作糖果 · 热可可', '点击领一根幸运拐杖糖') })
    );
    sign.position.set(0, 2.42, 1.15);
    sign.userData.interactive = 'stall';
    grp.add(sign);

    // Hot cocoa mugs with rising steam wisps + candy jars on counter!
    const mugMat = new THREE.MeshStandardMaterial({ color: 0xc92c34, roughness: 0.45 });
    const cocoaMat = new THREE.MeshStandardMaterial({ color: 0x4b2614, roughness: 0.3 });
    for (const mx of [-0.72, -0.35]) {
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.2, 14), mugMat);
      mug.position.set(mx, 1.25, 0.35);
      const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.02, 14), cocoaMat);
      fill.position.set(mx, 1.35, 0.35);
      grp.add(mug, fill);
    }
    // Steam wisps above cocoa mugs (animated in update)
    for (let i = 0; i < 6; i++) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xfff6eb, transparent: true, opacity: 0.35, depthWrite: false })
      );
      puff.position.set(-0.54 + (i % 2) * 0.35, 1.45 + i * 0.14, 0.35);
      grp.add(puff);
      this.steamPuffs.push({ mesh: puff, baseX: puff.position.x, phase: i * 1.1 });
    }

    // Colorful glass candy jars
    const jarGlassMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.35,
      roughness: 0.1,
    });
    const candyCols = [0xe63946, 0x2a9d8f, 0xf4a261];
    candyCols.forEach((col, i) => {
      const jx = 0.25 + i * 0.44;
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.32, 14), jarGlassMat);
      jar.position.set(jx, 1.31, 0.25);
      const fill = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.22, 12),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.3 })
      );
      fill.position.set(jx, 1.27, 0.25);
      const lid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.05, 14),
        new THREE.MeshStandardMaterial({ color: 0xd9a05b, metalness: 0.4, roughness: 0.4 })
      );
      lid.position.set(jx, 1.48, 0.25);
      grp.add(fill, jar, lid);
    });

    // Giant decorative spinning peppermint candy cane beside stall!
    const canePts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 1.35, 0),
      new THREE.Vector3(0.06, 1.68, 0),
      new THREE.Vector3(0.28, 1.82, 0),
      new THREE.Vector3(0.48, 1.68, 0),
      new THREE.Vector3(0.50, 1.42, 0),
    ];
    const caneCurve = new THREE.CatmullRomCurve3(canePts);
    const caneMat = new THREE.MeshStandardMaterial({
      map: this.santaTex.peppermintCandyMap,
      roughness: 0.18,
    });
    this.spinningCandy = new THREE.Mesh(new THREE.TubeGeometry(caneCurve, 28, 0.09, 12, false), caneMat);
    this.spinningCandy.position.set(2.0, 0, 0.3);
    this.spinningCandy.castShadow = true;
    this.spinningCandy.userData.interactive = 'stall';
    grp.add(this.spinningCandy);

    this.colliders.push({ type: 'circle', x: -5.8, z: 0.2, r: 2.15 });
    this.hotspots.push({
      id: 'stall',
      label: '🍬 领一根幸运糖 & 暖冬热可可',
      pos: new THREE.Vector3(-4.5, 1.35, 0.35),
      radius: 3.6,
    });
  }

  _buildFireplaceCottage() {
    // Open-front walkable Fireplace Gift Cottage in North-East quadrant!
    const grp = new THREE.Group();
    grp.position.set(5.8, 0, -4.6);
    grp.rotation.y = -Math.PI * 0.24; // Open front facing plaza center!
    this.scene.add(grp);

    const woodMat = new THREE.MeshStandardMaterial({ map: this.tex.woodMap, roughness: 0.88 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x6c6564, roughness: 0.95 });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf4f2f8, roughness: 0.9 });

    // Wooden floor platform (low step so visitors walk right in!)
    const floor = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.12, 4.0), woodMat);
    floor.position.y = 0.06;
    floor.receiveShadow = true;
    grp.add(floor);

    // Cozy knitted rug inside the cottage
    const rug = new THREE.Mesh(
      new THREE.CylinderGeometry(1.35, 1.35, 0.02, 32),
      new THREE.MeshStandardMaterial({ map: this.tex.rugMap, roughness: 0.95 })
    );
    rug.position.set(0, 0.13, 0.25);
    rug.receiveShadow = true;
    grp.add(rug);

    // Back wall, Left wall, Right wall (front stays wide OPEN!)
    const backW = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.0, 0.18), woodMat);
    backW.position.set(0, 1.56, -1.91);
    backW.receiveShadow = true;
    backW.castShadow = true;

    const leftW = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.0, 4.0), woodMat);
    leftW.position.set(-2.31, 1.56, 0);
    leftW.castShadow = true;

    const rightW = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.0, 4.0), woodMat);
    rightW.position.set(2.31, 1.56, 0);
    rightW.castShadow = true;
    grp.add(backW, leftW, rightW);

    // Warm glowing side windows on left & right walls
    const winMat = new THREE.MeshBasicMaterial({ map: this.tex.windowMap });
    const winL = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), winMat);
    winL.position.set(-2.21, 1.72, 0.1);
    winL.rotation.y = Math.PI / 2;
    const winLOut = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), winMat);
    winLOut.position.set(-2.41, 1.72, 0.1);
    winLOut.rotation.y = -Math.PI / 2;

    const winR = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), winMat);
    winR.position.set(2.21, 1.72, 0.1);
    winR.rotation.y = -Math.PI / 2;
    grp.add(winL, winLOut, winR);

    // Pitched snowy roof + brick chimney
    const roofL = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 4.7), snowMat);
    roofL.position.set(-1.32, 3.68, 0);
    roofL.rotation.z = 0.48;
    roofL.castShadow = true;
    const roofR = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 4.7), snowMat);
    roofR.position.set(1.32, 3.68, 0);
    roofR.rotation.z = -0.48;
    roofR.castShadow = true;
    grp.add(roofL, roofR);

    // Front wooden gable sign
    const cottageSign = new THREE.Mesh(
      new THREE.BoxGeometry(2.35, 0.52, 0.08),
      new THREE.MeshStandardMaterial({ map: createSignTexture('平安夜暖炉礼物屋', '走进去给壁炉添柴') })
    );
    cottageSign.position.set(0, 3.22, 2.02);
    grp.add(cottageSign);

    // Brick chimney with gentle rising winter smoke puffs
    const chimney = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 1.4, 0.68),
      new THREE.MeshStandardMaterial({ color: 0x8d4234, roughness: 0.92 })
    );
    chimney.position.set(0.2, 4.45, -1.2);
    grp.add(chimney);

    for (let i = 0; i < 6; i++) {
      const sm = new THREE.Mesh(
        new THREE.SphereGeometry(0.2 + i * 0.03, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xe6e8f2, transparent: true, opacity: 0.26, depthWrite: false })
      );
      sm.position.set(0.2, 5.2 + i * 0.45, -1.2);
      grp.add(sm);
      this.chimneySmoke.push({ mesh: sm, phase: i * 1.05 });
    }

    // STONE FIREPLACE HEARTH on the back wall!
    const hearthBase = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.24, 0.85), stoneMat);
    hearthBase.position.set(0, 0.24, -1.42);
    const hearthLeft = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.25, 0.72), stoneMat);
    hearthLeft.position.set(-0.72, 0.92, -1.48);
    const hearthRight = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.25, 0.72), stoneMat);
    hearthRight.position.set(0.72, 0.92, -1.48);
    const hearthTop = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.24, 0.82), woodMat);
    hearthTop.position.set(0, 1.62, -1.44);
    const hearthFlue = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.45, 0.6), stoneMat);
    hearthFlue.position.set(0, 2.42, -1.52);
    const fireboxBack = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 1.15, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x1c1210, roughness: 1 })
    );
    fireboxBack.position.set(0, 0.92, -1.78);
    grp.add(hearthBase, hearthLeft, hearthRight, hearthTop, hearthFlue, fireboxBack);

    // Firewood logs
    const logMat = new THREE.MeshStandardMaterial({ color: 0x452616, roughness: 0.95 });
    for (const a of [-0.35, 0.35]) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.75, 8), logMat);
      log.position.set(0, 0.42, -1.45);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = a;
      log.userData.interactive = 'fireplace';
      grp.add(log);
    }

    // Animated layered 3D glowing flames!
    const flameColors = [0xff5d22, 0xff9b28, 0xffe478];
    flameColors.forEach((col, i) => {
      const f = new THREE.Mesh(
        new THREE.ConeGeometry(0.24 - i * 0.055, 0.58 - i * 0.08, 7),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.92 })
      );
      f.position.set((i - 1) * 0.07, 0.68 - i * 0.03, -1.44 + i * 0.03);
      f.userData.interactive = 'fireplace';
      grp.add(f);
      this.flames.push({ mesh: f, baseY: f.position.y, phase: i * 1.9 });
    });

    // 3 Christmas Stockings hanging on the fireplace mantel!
    const sockMat = new THREE.MeshStandardMaterial({ color: 0xc42028, roughness: 0.9 });
    const sockCuffMat = new THREE.MeshStandardMaterial({ color: 0xf7f1e8, roughness: 0.95 });
    [-0.58, 0, 0.58].forEach((sx) => {
      const sock = new THREE.Group();
      sock.position.set(sx, 1.48, -1.03);
      const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.09, 0.09), sockCuffMat);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.08), sockMat);
      leg.position.y = -0.15;
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.08), sockMat);
      foot.position.set(0.05, -0.26, 0);
      sock.add(cuff, leg, foot);
      grp.add(sock);
    });

    // Cozy Santa's nighttime gift pile inside the cottage!
    const gA = makeGiftBox(0.52, 0.44, 0.52, 0xc72830, 0xf5d07a);
    gA.position.set(-1.35, 0.12, -0.85);
    gA.rotation.y = 0.25;
    const gB = makeGiftBox(0.42, 0.36, 0.42, 0x226844, 0xffe49c);
    gB.position.set(-1.45, 0.12, -0.2);
    gB.rotation.y = -0.3;
    const gC = makeGiftBox(0.48, 0.38, 0.48, 0xd48e32, 0xfff0d2);
    gC.position.set(1.38, 0.12, -0.82);
    gC.rotation.y = 0.5;
    const gD = makeGiftBox(0.32, 0.28, 0.32, 0xb82032, 0xffffff);
    gD.position.set(1.36, 0.50, -0.82);
    gD.rotation.y = -0.2;
    grp.add(gA, gB, gC, gD);

    // Collider ONLY behind the fireplace so visitors can walk comfortably into the cottage!
    const hearthWorld = new THREE.Vector3(0, 0, -1.55).applyMatrix4(
      new THREE.Matrix4().makeRotationY(grp.rotation.y).setPosition(grp.position)
    );
    this.colliders.push({ type: 'circle', x: hearthWorld.x, z: hearthWorld.z, r: 1.4 });
    // Side walls colliders
    const leftWorld = new THREE.Vector3(-2.35, 0, -0.2).applyMatrix4(
      new THREE.Matrix4().makeRotationY(grp.rotation.y).setPosition(grp.position)
    );
    const rightWorld = new THREE.Vector3(2.35, 0, -0.2).applyMatrix4(
      new THREE.Matrix4().makeRotationY(grp.rotation.y).setPosition(grp.position)
    );
    this.colliders.push({ type: 'circle', x: leftWorld.x, z: leftWorld.z, r: 1.05 });
    this.colliders.push({ type: 'circle', x: rightWorld.x, z: rightWorld.z, r: 1.05 });

    // Move fireLight to world position of firebox
    const fireWorld = new THREE.Vector3(0, 0.9, -1.25).applyMatrix4(
      new THREE.Matrix4().makeRotationY(grp.rotation.y).setPosition(grp.position)
    );
    this.fireLight.position.copy(fireWorld);
    this.cottageGroup = grp;

    this.hotspots.push({
      id: 'fireplace',
      label: '🔥 给壁炉添柴加温',
      pos: fireWorld.clone(),
      radius: 3.8,
    });
  }

  _buildWishBoard() {
    const grp = new THREE.Group();
    grp.position.set(6.8, 0, 2.2);
    grp.rotation.y = -Math.PI * 0.44;
    this.scene.add(grp);

    const woodMat = new THREE.MeshStandardMaterial({ map: this.tex.woodMap, roughness: 0.88 });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf4f2f8, roughness: 0.9 });

    // Rustic timber archway frame
    for (const px of [-1.45, 1.45]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.55, 8), woodMat);
      p.position.set(px, 1.27, 0);
      p.castShadow = true;
      grp.add(p);
    }
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.16, 0.24), woodMat);
    topBeam.position.set(0, 2.54, 0);
    const snowCap = new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.08, 0.26), snowMat);
    snowCap.position.set(0, 2.65, 0);
    grp.add(topBeam, snowCap);

    // 2 horizontal hanging rails for wooden wish tags
    for (const ry of [1.95, 1.28]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.85, 8), woodMat);
      rail.rotation.z = Math.PI / 2;
      rail.position.y = ry;
      grp.add(rail);
    }

    // Sign header
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(1.95, 0.44, 0.07),
      new THREE.MeshStandardMaterial({ map: createSignTexture('圣诞心愿墙', '挂上你的冬日愿望') })
    );
    sign.position.set(0, 2.95, 0.04);
    sign.userData.interactive = 'wishboard';
    grp.add(sign);

    // Warm mini lanterns at both corners
    for (const lx of [-1.45, 1.45]) {
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xffe296 })
      );
      bulb.position.set(lx, 2.34, 0.18);
      grp.add(bulb);
    }

    this.wishBoardGroup = grp;

    // Seed initial heartwarming wishes + user's persisted localStorage wishes
    const defaultWishes = [
      { text: '愿今年冬天温暖平安，所愿皆成真！', author: '圣诞小精灵' },
      { text: '每天开心健康，早睡不加班～', author: '热可可爱好者' },
      { text: '和喜欢的人一起看一场雪！', author: '冬日旅人' },
      { text: '愿所有好运都在平安夜如约而至', author: '拐杖糖' },
    ];
    let saved = [];
    try {
      saved = JSON.parse(localStorage.getItem('santa_market_wishes') || '[]');
    } catch {
      saved = [];
    }
    const all = [...defaultWishes, ...saved].slice(-10);
    all.forEach((w) => this.addWishTag(w.text, w.author, false));

    this.colliders.push({ type: 'circle', x: 6.8, z: 2.2, r: 1.5 });
    this.hotspots.push({
      id: 'wishboard',
      label: '🪵 挂上我的圣诞心愿牌',
      pos: new THREE.Vector3(6.4, 1.6, 2.2),
      radius: 3.6,
    });
  }

  addWishTag(text, author = '冬日旅人', persist = true) {
    const idx = this.wishTags.length;
    const slot = idx % 10;
    const row = Math.floor(slot / 5);
    const col = slot % 5;
    const x = -1.04 + col * 0.52;
    const y = row === 0 ? 1.72 : 1.05;

    // Replace oldest if > 10 tags
    if (this.wishTags.length >= 10) {
      const old = this.wishTags.shift();
      this.wishBoardGroup.remove(old.mesh);
      old.mesh.material.map?.dispose();
      old.mesh.material.dispose();
    }

    const tex = createWishTagTexture(text, author);
    const tag = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.44, 0.025),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78 })
    );
    tag.position.set(x, y, 0.04 + (row === 1 ? 0.02 : 0));
    tag.userData.interactive = 'wishboard';
    this.wishBoardGroup.add(tag);
    this.wishTags.push({ mesh: tag, phase: Math.random() * Math.PI * 2 });

    if (persist) {
      try {
        const cur = JSON.parse(localStorage.getItem('santa_market_wishes') || '[]');
        cur.push({ text, author });
        localStorage.setItem('santa_market_wishes', JSON.stringify(cur.slice(-6)));
      } catch {}
    }
  }

  _buildPerimeterAndGarlands() {
    // 6 Cozy Victorian Market Lamp Posts around the plaza connecting overhead fairy string lights!
    const lampAngles = [0.22, 1.2, 2.15, 3.3, 4.3, 5.25];
    const lampTops = [];
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x2d2424, metalness: 0.55, roughness: 0.5 });

    lampAngles.forEach((a) => {
      const r = 9.4;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;

      const postGrp = new THREE.Group();
      postGrp.position.set(x, 0, z);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 3.65, 8), poleMat);
      pole.position.y = 1.82;
      const lantern = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.13, 0.36, 6),
        new THREE.MeshBasicMaterial({ color: 0xffe49e })
      );
      lantern.position.y = 3.76;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 6), poleMat);
      cap.position.y = 4.02;
      postGrp.add(pole, lantern, cap);
      this.scene.add(postGrp);

      lampTops.push(new THREE.Vector3(x, 3.68, z));
      this.colliders.push({ type: 'circle', x, z, r: 0.35 });
    });

    // Overhead catenary fairy-light garlands ringing the plaza & radiating to tree!
    for (let i = 0; i < lampTops.length; i++) {
      const a = lampTops[i];
      const b = lampTops[(i + 1) % lampTops.length];
      const g = makeWarmGarland(a, b, 0.85, 9);
      this.scene.add(g.group);
      this.garlandBulbs.push(...g.bulbs);

      // Every other lamp connects inward to the central Christmas tree!
      if (i % 2 === 0) {
        const gIn = makeWarmGarland(a, new THREE.Vector3(0, 4.3, 0), 0.65, 7);
        this.scene.add(gIn.group);
        this.garlandBulbs.push(...gIn.bulbs);
      }
    }

    // Ring of 22 snow-dusted miniature fir trees framing the cozy courtyard
    for (let i = 0; i < 22; i++) {
      const ang = (i / 22) * Math.PI * 2 + 0.12;
      const rad = 13.0 + (i % 3) * 1.8;
      const tree = makeSnowyPine(0.95 + (i % 4) * 0.24, this.tex.pineMap);
      tree.position.set(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
      tree.rotation.y = i * 1.1;
      this.scene.add(tree);
    }

    // Low rustic wooden fence segments around perimeter
    const fenceMat = new THREE.MeshStandardMaterial({ map: this.tex.woodMap, roughness: 0.92 });
    const segs = 28;
    const fr = 11.4;
    for (let i = 0; i < segs; i++) {
      const a1 = (i / segs) * Math.PI * 2;
      const a2 = ((i + 1) / segs) * Math.PI * 2;
      const x1 = Math.cos(a1) * fr;
      const z1 = Math.sin(a1) * fr;
      const x2 = Math.cos(a2) * fr;
      const z2 = Math.sin(a2) * fr;

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.88, 6), fenceMat);
      post.position.set(x1, 0.44, z1);
      this.scene.add(post);

      const len = Math.hypot(x2 - x1, z2 - z1);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.06), fenceMat);
      rail.position.set((x1 + x2) / 2, 0.64, (z1 + z2) / 2);
      rail.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
      this.scene.add(rail);
    }
  }

  _buildSnowSystem() {
    const count = 750;
    const positions = new Float32Array(count * 3);
    this.snowVels = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 30;
      positions[i * 3 + 1] = Math.random() * 14;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 30;
      this.snowVels[i * 3] = (Math.random() - 0.5) * 0.35;
      this.snowVels[i * 3 + 1] = -(0.65 + Math.random() * 0.75);
      this.snowVels[i * 3 + 2] = (Math.random() - 0.5) * 0.35;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    // Soft round snow dot sprite
    const sc = document.createElement('canvas');
    sc.width = 32;
    sc.height = 32;
    const sctx = sc.getContext('2d');
    const g = sctx.createRadialGradient(16, 16, 1, 16, 16, 15);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.5, 'rgba(255,252,248,0.65)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    sctx.fillStyle = g;
    sctx.fillRect(0, 0, 32, 32);
    const sprite = new THREE.CanvasTexture(sc);

    this.snowPoints = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: sprite,
        color: 0xfffaf4,
        size: 0.16,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      })
    );
    this.scene.add(this.snowPoints);
  }

  _buildWalkMarker() {
    const geo = new THREE.RingGeometry(0.18, 0.28, 28);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffe296,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.walkMarker = new THREE.Mesh(geo, mat);
    this.walkMarker.rotation.x = -Math.PI / 2;
    this.walkMarker.position.y = 0.03;
    this.scene.add(this.walkMarker);
  }

  showWalkMarker(x, z) {
    this.walkMarker.position.set(x, 0.03, z);
    this.walkMarkerAlpha = 1.0;
  }

  cycleTreeLights() {
    this.treeLightMode = (this.treeLightMode + 1) % 3;
    const names = ['暖金星光模式', '缤纷糖果彩灯模式', '冬夜极光呼吸模式'];
    return names[this.treeLightMode];
  }

  stokeFireplace() {
    this.fireBoost = 1.0;
    // Emit joyful rising hearth ember sparks!
    const emberGeo = new THREE.OctahedronGeometry(0.04, 0);
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(
        emberGeo,
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffbb44 : 0xff6229, transparent: true, opacity: 1 })
      );
      m.position.set((Math.random() - 0.5) * 0.55, 0.55, -1.42 + (Math.random() - 0.5) * 0.2);
      this.cottageGroup.add(m);
      this.hearthEmbers.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 0.5,
        vy: 0.9 + Math.random() * 1.1,
        vz: 0.15 + Math.random() * 0.4,
        life: 0,
        maxLife: 0.9 + Math.random() * 0.5,
      });
    }
  }

  setSnowVisible(v) {
    this.snowPoints.visible = !!v;
  }

  update(dt, viewerWorldPos) {
    this.time += dt;
    const t = this.time;

    // 1. Update 3D Knitted Santa
    const santaDist = this.santa.update(dt, viewerWorldPos);

    // 2. Central Christmas Tree Star & Light Modes
    this.treeStar.rotation.y = t * 0.75;
    const rainbowCols = [0xff5d6c, 0xffcf56, 0x4ecdc4, 0xff9f43, 0xb8f2e6, 0xfff3d1];
    const auroraCols = [0x8be9fd, 0xb5f5ec, 0xffe7a8, 0xd8b4fe];

    for (const b of this.treeBulbs) {
      const tw = 0.65 + 0.35 * Math.sin(t * 3.2 + b.phase);
      if (this.treeLightMode === 0) {
        b.mat.color.setHex(b.idx % 3 === 0 ? 0xffe49c : 0xffb866);
      } else if (this.treeLightMode === 1) {
        b.mat.color.setHex(rainbowCols[(b.idx + Math.floor(t * 2.5)) % rainbowCols.length]);
      } else {
        b.mat.color.setHex(auroraCols[(b.idx + Math.floor(t * 1.4)) % auroraCols.length]);
      }
      b.mesh.scale.setScalar(0.85 + 0.3 * tw);
    }
    this.treeLight.intensity = 4.2 + Math.sin(t * 2.4) * 0.45;
    if (this.treeLightMode === 2) {
      this.treeLight.color.setHex(0xbde8ff);
    } else {
      this.treeLight.color.setHex(0xffca7a);
    }

    // 3. Fireplace Flames & Boost Decay
    this.fireBoost = Math.max(0, this.fireBoost - dt * 0.45);
    this.fireLight.intensity = 4.4 + this.fireBoost * 3.6 + Math.sin(t * 13) * 0.45 + Math.cos(t * 19) * 0.25;
    this.flames.forEach((f) => {
      const flick = Math.sin(t * 14 + f.phase) * 0.16;
      const boostScale = 1.0 + this.fireBoost * 0.55;
      f.mesh.scale.set(1 + flick * 0.4, (1 + flick) * boostScale, 1 - flick * 0.3);
      f.mesh.position.y = f.baseY + this.fireBoost * 0.12 + flick * 0.04;
    });

    // Update fireplace ember sparks
    for (let i = this.hearthEmbers.length - 1; i >= 0; i--) {
      const e = this.hearthEmbers[i];
      e.life += dt;
      if (e.life >= e.maxLife) {
        this.cottageGroup.remove(e.mesh);
        e.mesh.geometry.dispose();
        e.mesh.material.dispose();
        this.hearthEmbers.splice(i, 1);
        continue;
      }
      e.mesh.position.x += e.vx * dt;
      e.mesh.position.y += e.vy * dt;
      e.mesh.position.z += e.vz * dt;
      e.mesh.material.opacity = 1 - e.life / e.maxLife;
    }

    // 4. Candy Stall Steam & Spinning Candy Cane
    if (this.spinningCandy) {
      this.spinningCandy.rotation.y = t * 0.8;
    }
    this.steamPuffs.forEach((s) => {
      const cyc = (t * 0.45 + s.phase) % 1;
      s.mesh.position.y = 1.42 + cyc * 0.65;
      s.mesh.position.x = s.baseX + Math.sin(t * 2 + s.phase) * 0.05;
      s.mesh.scale.setScalar(0.6 + cyc * 1.1);
      s.mesh.material.opacity = Math.sin(cyc * Math.PI) * 0.32;
    });

    // 5. Chimney Smoke
    this.chimneySmoke.forEach((s) => {
      const cyc = (t * 0.25 + s.phase * 0.2) % 1;
      s.mesh.position.y = 5.15 + cyc * 2.4;
      s.mesh.position.x = 0.2 + cyc * 0.65 + Math.sin(t + s.phase) * 0.1;
      s.mesh.scale.setScalar(0.75 + cyc * 1.4);
      s.mesh.material.opacity = Math.sin(cyc * Math.PI) * 0.24;
    });

    // 6. Gentle Breeze Sway on Wish Tags
    this.wishTags.forEach((w) => {
      w.mesh.rotation.x = Math.sin(t * 1.7 + w.phase) * 0.09;
      w.mesh.rotation.z = Math.cos(t * 1.3 + w.phase) * 0.04;
    });

    // 7. Falling 3D Snowflakes
    if (this.snowPoints.visible) {
      const posAttr = this.snowPoints.geometry.getAttribute('position');
      const arr = posAttr.array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] += (this.snowVels[i] + Math.sin(t * 0.6 + i) * 0.18) * dt;
        arr[i + 1] += this.snowVels[i + 1] * dt;
        arr[i + 2] += this.snowVels[i + 2] * dt;
        if (arr[i + 1] < 0.05) {
          arr[i + 1] = 13.5;
          arr[i] = (Math.random() - 0.5) * 30;
          arr[i + 2] = (Math.random() - 0.5) * 30;
        }
      }
      posAttr.needsUpdate = true;
    }

    // 8. Click-to-Walk Snow Ring Pulse
    if (this.walkMarkerAlpha > 0) {
      this.walkMarkerAlpha = Math.max(0, this.walkMarkerAlpha - dt * 0.85);
      this.walkMarker.material.opacity = this.walkMarkerAlpha * 0.85;
      const sc = 1.0 + (1.0 - this.walkMarkerAlpha) * 0.5;
      this.walkMarker.scale.set(sc, sc, 1);
    }

    // Find closest active hotspot to player
    let activeHotspot = null;
    let bestD = Infinity;
    for (const h of this.hotspots) {
      const d = Math.hypot(viewerWorldPos.x - h.pos.x, viewerWorldPos.z - h.pos.z);
      if (d < h.radius && d < bestD) {
        bestD = d;
        activeHotspot = h;
      }
    }

    return { santaDist, activeHotspot };
  }
}
