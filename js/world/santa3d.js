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
    this.v += dv;
  }
}

function createCandyCaneGeometry(mirrorX = 1) {
  // Smooth J-hook candy cane curve (origin at hidden base behind hat)
  const pts = [
    new THREE.Vector3(0.0, 0.0, 0.0),
    new THREE.Vector3(mirrorX * 0.14, 0.24, 0.0),
    new THREE.Vector3(mirrorX * 0.27, 0.48, 0.01),
    new THREE.Vector3(mirrorX * 0.36, 0.62, 0.02),
    new THREE.Vector3(mirrorX * 0.48, 0.63, 0.02),
    new THREE.Vector3(mirrorX * 0.56, 0.54, 0.02),
    new THREE.Vector3(mirrorX * 0.54, 0.42, 0.02),
    new THREE.Vector3(mirrorX * 0.49, 0.34, 0.02),
  ];
  const curve = new THREE.CatmullRomCurve3(pts);
  const tube = new THREE.TubeGeometry(curve, 36, 0.044, 14, false);
  return { tube, endPt: pts[pts.length - 1] };
}

function createFluffyPompom(radius, pompomBump) {
  const grp = new THREE.Group();
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xf7f2eb,
    roughness: 0.96,
    metalness: 0.0,
    bumpMap: pompomBump,
    bumpScale: 0.024,
  });
  const core = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 20), coreMat);
  core.castShadow = true;
  grp.add(core);

  // Subtle translucent soft wool fuzz shell for plush silhouette
  const fuzzMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1.0,
    transparent: true,
    opacity: 0.22,
    bumpMap: pompomBump,
    bumpScale: 0.03,
    depthWrite: false,
  });
  const fuzz = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.07, 18, 14), fuzzMat);
  grp.add(fuzz);
  return grp;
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
    this._buildGlowRing();
  }

  _buildDoll() {
    const tex = this.textures;

    // Pivot at ground base for juicy squash-and-stretch hops
    this.dollPivot = new THREE.Group();
    this.root.add(this.dollPivot);

    // 1. RED KNITTED SWEATER BODY (Lathe matching 01_body.png exact silhouette!)
    const bodyPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.26, 0.0),
      new THREE.Vector2(0.32, 0.03),
      new THREE.Vector2(0.34, 0.11),
      new THREE.Vector2(0.365, 0.24),
      new THREE.Vector2(0.37, 0.40),
      new THREE.Vector2(0.35, 0.56),
      new THREE.Vector2(0.31, 0.70),
      new THREE.Vector2(0.255, 0.80),
      new THREE.Vector2(0.14, 0.84),
      new THREE.Vector2(0.0, 0.845),
    ];
    const bodyGeo = new THREE.LatheGeometry(bodyPts, 36);
    const bodyMat = new THREE.MeshStandardMaterial({
      map: tex.bodyMap,
      bumpMap: tex.knitBump,
      bumpScale: 0.018,
      roughness: 0.91,
      metalness: 0.0,
    });
    this.bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    this.bodyMesh.castShadow = true;
    this.bodyMesh.receiveShadow = true;
    this.bodyMesh.userData.interactive = 'santa';
    this.dollPivot.add(this.bodyMesh);

    // Thick ribbed knitted bottom hem band
    const hemGeo = new THREE.CylinderGeometry(0.348, 0.325, 0.11, 36, 1, true);
    const hemMat = new THREE.MeshStandardMaterial({
      color: 0xa41015,
      bumpMap: tex.cuffBump,
      bumpScale: 0.025,
      roughness: 0.92,
    });
    const hemMesh = new THREE.Mesh(hemGeo, hemMat);
    hemMesh.position.y = 0.072;
    this.dollPivot.add(hemMesh);

    // 2. WHITE RUFFLED TISSUE/RIBBON COLLAR (sculpted wavy outward-facing ruffle skirt!)
    this.collarGroup = new THREE.Group();
    this.collarGroup.position.set(0, 0.725, 0);
    this.dollPivot.add(this.collarGroup);

    const collarGeo = new THREE.CylinderGeometry(0.285, 0.405, 0.145, 56, 4, true);
    const cPos = collarGeo.attributes.position;
    for (let i = 0; i < cPos.count; i++) {
      const x = cPos.getX(i);
      const y = cPos.getY(i);
      const z = cPos.getZ(i);
      const ang = Math.atan2(z, x);
      const bottomFactor = Math.max(0, (0.0725 - y) / 0.145); // 0 at top tucked under hat, 1 at flared bottom edge
      // Extra lush ruffle flare on front-left just like the real photo
      const frontLeftBoost = Math.max(0, Math.sin(ang + 0.55)) * 0.032;
      const wave = Math.sin(ang * 11.0) * 0.026 * bottomFactor;
      const rad = Math.hypot(x, z);
      const newRad = rad + wave + frontLeftBoost * bottomFactor;
      if (rad > 0.001) {
        cPos.setX(i, (x / rad) * newRad);
        cPos.setZ(i, (z / rad) * newRad);
      }
      // Subtle scalloped vertical pleat hem
      cPos.setY(i, y + Math.cos(ang * 11.0) * 0.018 * bottomFactor);
    }
    collarGeo.computeVertexNormals();

    const collarMat = new THREE.MeshStandardMaterial({
      color: 0xfbf7f0,
      emissive: 0x3b312a,
      emissiveIntensity: 0.28,
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    const collarMesh = new THREE.Mesh(collarGeo, collarMat);
    collarMesh.userData.interactive = 'santa';
    this.collarGroup.add(collarMesh);

    // 3. RED-AND-WHITE KNITTED SCARF + TWO FLUFFY WHITE POMPOMS
    this.scarfAnchor = new THREE.Group();
    this.scarfAnchor.position.set(0.02, 0.74, 0.26);
    this.dollPivot.add(this.scarfAnchor);

    // Upper-right fluffy white pompom (tucked near right shoulder)
    this.upperPompom = createFluffyPompom(0.138, tex.pompomBump);
    this.upperPompom.position.set(0.26, -0.04, 0.04);
    this.upperPompom.userData.interactive = 'santa';
    this.scarfAnchor.add(this.upperPompom);

    // Swinging diagonal scarf tail + bottom fluffy pompom
    this.scarfTailPivot = new THREE.Group();
    this.scarfTailPivot.position.set(0.0, -0.02, 0.03);
    this.scarfAnchor.add(this.scarfTailPivot);

    const scarfCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.04, 0.0, 0.02),
      new THREE.Vector3(0.08, -0.14, 0.105),
      new THREE.Vector3(0.20, -0.32, 0.115),
      new THREE.Vector3(0.29, -0.49, 0.085),
    ]);
    const scarfGeo = new THREE.TubeGeometry(scarfCurve, 26, 0.068, 12, false);
    // Flatten slightly along Z so it feels like a folded knitted scarf
    scarfGeo.scale(1.18, 1.0, 0.62);
    const scarfMat = new THREE.MeshStandardMaterial({
      map: tex.scarfMap,
      bumpMap: tex.knitBump,
      bumpScale: 0.02,
      roughness: 0.92,
    });
    const scarfMesh = new THREE.Mesh(scarfGeo, scarfMat);
    scarfMesh.castShadow = true;
    scarfMesh.userData.interactive = 'santa';
    this.scarfTailPivot.add(scarfMesh);

    this.bottomPompom = createFluffyPompom(0.148, tex.pompomBump);
    this.bottomPompom.position.set(0.32, -0.53, 0.065);
    this.bottomPompom.userData.interactive = 'santa';
    this.scarfTailPivot.add(this.bottomPompom);

    // 4. HEAD & KNITTED CHRISTMAS BEANIE HAT PIVOT
    this.headPivot = new THREE.Group();
    this.headPivot.position.set(0, 0.77, 0);
    this.dollPivot.add(this.headPivot);

    // 4a. Left & Right Candy Canes (behind hat like expressive ears!)
    const candyLeftMat = new THREE.MeshStandardMaterial({
      map: tex.rainbowCandyMap,
      roughness: 0.16,
      metalness: 0.06,
    });
    const candyRightMat = new THREE.MeshStandardMaterial({
      map: tex.peppermintCandyMap,
      roughness: 0.16,
      metalness: 0.06,
    });

    this.candyLeftPivot = new THREE.Group();
    this.candyLeftPivot.position.set(-0.07, 0.05, -0.09);
    const cL = createCandyCaneGeometry(-1);
    const candyLMesh = new THREE.Mesh(cL.tube, candyLeftMat);
    candyLMesh.castShadow = true;
    candyLMesh.userData.interactive = 'santa';
    const candyLCap = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), candyLeftMat);
    candyLCap.position.copy(cL.endPt);
    this.candyLeftPivot.add(candyLMesh, candyLCap);
    this.candyLeftPivot.rotation.z = 0.24;
    this.headPivot.add(this.candyLeftPivot);

    this.candyRightPivot = new THREE.Group();
    this.candyRightPivot.position.set(0.07, 0.05, -0.09);
    const cR = createCandyCaneGeometry(1);
    const candyRMesh = new THREE.Mesh(cR.tube, candyRightMat);
    candyRMesh.castShadow = true;
    candyRMesh.userData.interactive = 'santa';
    const candyRCap = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), candyRightMat);
    candyRCap.position.copy(cR.endPt);
    this.candyRightPivot.add(candyRMesh, candyRCap);
    this.candyRightPivot.rotation.z = -0.14;
    this.headPivot.add(this.candyRightPivot);

    // 4b. Hat group (for patting squash-stretch independent of candies)
    this.hatGroup = new THREE.Group();
    this.headPivot.add(this.hatGroup);

    // Thin red knitted piping along bottom edge of white cuff
    const pipingMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.295, 0.022, 12, 36),
      new THREE.MeshStandardMaterial({ color: 0xbf1218, roughness: 0.9, bumpMap: tex.knitBump, bumpScale: 0.01 })
    );
    pipingMesh.rotation.x = Math.PI / 2;
    pipingMesh.position.y = 0.015;
    this.hatGroup.add(pipingMesh);

    // Thick white ribbed knitted cuff
    const cuffPts = [
      new THREE.Vector2(0.292, 0.015),
      new THREE.Vector2(0.326, 0.06),
      new THREE.Vector2(0.332, 0.14),
      new THREE.Vector2(0.320, 0.225),
      new THREE.Vector2(0.285, 0.25),
    ];
    const cuffGeo = new THREE.LatheGeometry(cuffPts, 36);
    const cuffMat = new THREE.MeshStandardMaterial({
      map: tex.hatCuffMap,
      bumpMap: tex.cuffBump,
      bumpScale: 0.028,
      roughness: 0.94,
    });
    const cuffMesh = new THREE.Mesh(cuffGeo, cuffMat);
    cuffMesh.castShadow = true;
    cuffMesh.receiveShadow = true;
    cuffMesh.userData.interactive = 'santa';
    this.hatGroup.add(cuffMesh);

    // Red knitted snowflake-stitched dome
    const domePts = [
      new THREE.Vector2(0.29, 0.235),
      new THREE.Vector2(0.275, 0.32),
      new THREE.Vector2(0.22, 0.43),
      new THREE.Vector2(0.125, 0.525),
      new THREE.Vector2(0.045, 0.565),
      new THREE.Vector2(0.0, 0.57),
    ];
    const domeGeo = new THREE.LatheGeometry(domePts, 34);
    const domeMat = new THREE.MeshStandardMaterial({
      map: tex.hatConeMap,
      bumpMap: tex.knitBump,
      bumpScale: 0.022,
      roughness: 0.9,
    });
    const domeMesh = new THREE.Mesh(domeGeo, domeMat);
    domeMesh.castShadow = true;
    domeMesh.userData.interactive = 'santa';
    this.hatGroup.add(domeMesh);

    // Top fluffy white pompom with independent spring pivot (nested snugly over knit crown!)
    this.topPompomPivot = new THREE.Group();
    this.topPompomPivot.position.set(0, 0.54, 0);
    this.topPompom = createFluffyPompom(0.152, tex.pompomBump);
    this.topPompom.position.y = 0.095;
    this.topPompom.userData.interactive = 'santa';
    this.topPompomPivot.add(this.topPompom);
    this.hatGroup.add(this.topPompomPivot);

    // Tag all child meshes for easy raycasting
    this.dollPivot.traverse((obj) => {
      if (obj.isMesh) {
        obj.userData.interactive = 'santa';
      }
    });
  }

  _buildGlowRing() {
    // Subtle warm golden aura ring on the rug/snow beneath Santa to invite interaction
    const ringGeo = new THREE.RingGeometry(0.62, 0.72, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffd28a,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.glowRing = new THREE.Mesh(ringGeo, ringMat);
    this.glowRing.rotation.x = -Math.PI / 2;
    this.glowRing.position.y = 0.015;
    this.root.add(this.glowRing);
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
    const geo =
      kind === 'heart'
        ? new THREE.OctahedronGeometry(0.045, 0)
        : new THREE.OctahedronGeometry(0.04, 0);
    for (let i = 0; i < count; i++) {
      const col =
        kind === 'heart'
          ? i % 2 === 0
            ? 0xff8b94
            : 0xffd1c1
          : i % 2 === 0
            ? 0xffe494
            : 0xfff8e6;
      const mat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 1,
      });
      const m = new THREE.Mesh(geo, mat);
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
    const myPos = new THREE.Vector3();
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

    this.headPivot.rotation.z = S.headTiltZ.x;
    this.headPivot.rotation.x = S.headNodX.x;

    const hsy = 1.0 - S.headSquash.x;
    const hsxz = 1.0 + S.headSquash.x * 0.42;
    this.hatGroup.scale.set(hsxz, hsy, hsxz);

    this.topPompomPivot.rotation.z = S.pompomX.x;
    this.topPompomPivot.rotation.x = S.pompomZ.x;

    this.scarfTailPivot.rotation.z = S.scarfSwing.x;
    this.scarfTailPivot.rotation.x = Math.abs(S.scarfSwing.x) * 0.35 + S.hop.x * 0.9;

    this.candyLeftPivot.rotation.z = 0.24 + S.candyL.x;
    this.candyRightPivot.rotation.z = -0.14 + S.candyR.x;

    // Gentle pulsing welcome aura ring when player is near
    const pulse = 0.55 + 0.45 * Math.sin(t * 2.6);
    this.glowRing.material.opacity = (dist < 6.0 ? 0.32 : 0.14) * pulse;
    const rs = 1.0 + 0.04 * Math.sin(t * 2.6);
    this.glowRing.scale.set(rs, rs, 1);

    // Update floating 3D reaction particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particleGroup.remove(p.mesh);
        p.mesh.geometry.dispose();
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
