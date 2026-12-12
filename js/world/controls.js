/**
 * Unified Desktop & Mobile First-Person Walk Controller
 * - Desktop: WASD / Arrow keys to walk + mouse drag to look around
 * - Mobile: Left virtual thumbstick to walk + single-finger drag to look around
 * - Universal: Click/Tap snow ground to auto-walk, click/tap 3D objects to interact,
 *   and smooth animated Fly-To camera transitions between market landmarks.
 */
import * as THREE from '../../vendor/three.module.min.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export class MarketWalkController {
  constructor(camera, domElement, marketScene, options = {}) {
    this.camera = camera;
    this.dom = domElement;
    this.market = marketScene;
    this.onObjectClick = options.onObjectClick || (() => {});
    this.onStepSound = options.onStepSound || (() => {});
    this.onFirstInteract = options.onFirstInteract || (() => {});

    this.eyeHeight = 1.56;
    this.pos = new THREE.Vector3(0, this.eyeHeight, 9.2);
    this.yaw = 0;
    this.pitch = -0.04;
    this.targetYaw = 0;
    this.targetPitch = -0.04;

    this.keys = new Set();
    this.joyVec = { x: 0, y: 0 };
    this.walkTarget = null; // THREE.Vector3 when click-to-walk is active
    this.flyAnim = null; // { fromPos, toPos, fromYaw, toYaw, fromPitch, toPitch, t, dur }
    this.bobPhase = 0;
    this.stepAccum = 0;
    this.isAerial = false;

    this.raycaster = new THREE.Raycaster();
    this._drag = { active: false, pointerId: null, startX: 0, startY: 0, lastX: 0, lastY: 0, moved: 0 };

    this.lookAtPoint(new THREE.Vector3(0.6, 1.5, 0.5), true);
    this._bindEvents();
  }

  lookAtPoint(target, immediate = false) {
    const dir = new THREE.Vector3().subVectors(target, this.pos).normalize();
    const yaw = Math.atan2(-dir.x, -dir.z);
    const pitch = clamp(Math.asin(clamp(dir.y, -0.95, 0.95)), -0.78, 0.65);
    this.targetYaw = yaw;
    this.targetPitch = pitch;
    if (immediate) {
      this.yaw = yaw;
      this.pitch = pitch;
      this._applyCamera();
    }
  }

  flyTo(destPos, lookAtTarget, duration = 0.85, isAerial = false) {
    this.walkTarget = null;
    this.isAerial = isAerial;
    const dir = new THREE.Vector3().subVectors(lookAtTarget, destPos).normalize();
    const toYaw = Math.atan2(-dir.x, -dir.z);
    const toPitch = clamp(Math.asin(clamp(dir.y, -0.95, 0.95)), -0.95, 0.65);

    // Shortest angular path for yaw
    let dy = toYaw - this.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;

    this.flyAnim = {
      fromPos: this.pos.clone(),
      toPos: destPos.clone(),
      fromYaw: this.yaw,
      toYaw: this.yaw + dy,
      fromPitch: this.pitch,
      toPitch,
      t: 0,
      dur: duration,
    };
  }

  setJoystickVector(nx, ny) {
    this.joyVec.x = clamp(nx, -1, 1);
    this.joyVec.y = clamp(ny, -1, 1);
    if (Math.hypot(nx, ny) > 0.12) {
      this.walkTarget = null;
      this.flyAnim = null;
      this.isAerial = false;
    }
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        this.keys.add(k);
        this.walkTarget = null;
        this.flyAnim = null;
        this.isAerial = false;
        this.onFirstInteract();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });

    this.dom.addEventListener('pointerdown', (e) => {
      if (this._drag.active) return;
      this.onFirstInteract();
      this._drag.active = true;
      this._drag.pointerId = e.pointerId;
      this._drag.startX = e.clientX;
      this._drag.startY = e.clientY;
      this._drag.lastX = e.clientX;
      this._drag.lastY = e.clientY;
      this._drag.moved = 0;
      this.dom.setPointerCapture(e.pointerId);
    });

    this.dom.addEventListener('pointermove', (e) => {
      if (!this._drag.active || e.pointerId !== this._drag.pointerId) return;
      const dx = e.clientX - this._drag.lastX;
      const dy = e.clientY - this._drag.lastY;
      this._drag.lastX = e.clientX;
      this._drag.lastY = e.clientY;
      this._drag.moved += Math.hypot(dx, dy);

      if (this._drag.moved > 4) {
        this.flyAnim = null;
        const sens = e.pointerType === 'touch' ? 0.0046 : 0.0034;
        this.targetYaw += dx * sens;
        this.targetPitch = clamp(this.targetPitch + dy * sens, -0.88, 0.58);
      }
    });

    const endPointer = (e) => {
      if (!this._drag.active || e.pointerId !== this._drag.pointerId) return;
      const wasTap = this._drag.moved < 9;
      this._drag.active = false;
      this._drag.pointerId = null;
      if (wasTap) {
        this._handleTap(e.clientX, e.clientY);
      }
    };
    this.dom.addEventListener('pointerup', endPointer);
    this.dom.addEventListener('pointercancel', endPointer);
  }

  _handleTap(clientX, clientY) {
    const rect = this.dom.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.market.scene.children, true);

    for (const hit of hits) {
      // Check if an interactive 3D prop or Santa was tapped
      let obj = hit.object;
      while (obj) {
        if (obj.userData && obj.userData.interactive) {
          this.onObjectClick(obj.userData.interactive, hit.point);
          return;
        }
        obj = obj.parent;
      }
      // Otherwise if tapped snowy ground within walkable radius -> walk there!
      if (hit.object === this.market.groundMesh) {
        const pt = hit.point;
        if (Math.hypot(pt.x, pt.z) < 10.6) {
          this.flyAnim = null;
          this.isAerial = false;
          this.walkTarget = new THREE.Vector3(pt.x, this.eyeHeight, pt.z);
          this.market.showWalkMarker(pt.x, pt.z);
        }
        return;
      }
    }
  }

  _resolveCollisions(x, z) {
    // Courtyard circular fence boundary
    const maxR = 10.4;
    const distR = Math.hypot(x, z);
    if (distR > maxR) {
      const k = maxR / distR;
      x *= k;
      z *= k;
    }

    // Soft circle push-out around central tree, Santa, stalls, cottage walls
    const playerR = 0.45;
    for (const c of this.market.colliders) {
      if (c.type === 'circle') {
        const dx = x - c.x;
        const dz = z - c.z;
        const d = Math.hypot(dx, dz);
        const minD = c.r + playerR;
        if (d < minD && d > 0.0001) {
          const push = (minD - d) / d;
          x += dx * push;
          z += dz * push;
        }
      }
    }
    return [x, z];
  }

  _applyCamera(bobY = 0) {
    this.camera.position.set(this.pos.x, this.pos.y + bobY, this.pos.z);
    const euler = new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(euler);
  }

  update(dt) {
    // 1. Landmark Fly-To animation
    if (this.flyAnim) {
      const f = this.flyAnim;
      f.t = Math.min(1, f.t + dt / f.dur);
      const ease = f.t < 0.5 ? 4 * f.t * f.t * f.t : 1 - Math.pow(-2 * f.t + 2, 3) / 2;
      this.pos.lerpVectors(f.fromPos, f.toPos, ease);
      this.yaw = f.fromYaw + (f.toYaw - f.fromYaw) * ease;
      this.pitch = f.fromPitch + (f.toPitch - f.fromPitch) * ease;
      this.targetYaw = this.yaw;
      this.targetPitch = this.pitch;
      this._applyCamera(0);
      if (f.t >= 1) this.flyAnim = null;
      return;
    }

    // Smooth look interpolation
    const lookLerp = Math.min(1, dt * 13);
    this.yaw += (this.targetYaw - this.yaw) * lookLerp;
    this.pitch += (this.targetPitch - this.pitch) * lookLerp;

    // 2. Movement input (Keyboard + Virtual Joystick + Click-to-Walk)
    let moveForward = 0;
    let moveRight = 0;

    if (this.keys.has('w') || this.keys.has('arrowup')) moveForward += 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) moveForward -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) moveRight += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) moveRight -= 1;

    moveForward -= this.joyVec.y;
    moveRight += this.joyVec.x;

    let speed = 0;
    const walkSpeed = 3.45;
    let nx = this.pos.x;
    let nz = this.pos.z;

    if (Math.hypot(moveForward, moveRight) > 0.08) {
      const len = Math.max(1, Math.hypot(moveForward, moveRight));
      const f = moveForward / len;
      const r = moveRight / len;
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      const vx = (-sinY * f + cosY * r) * walkSpeed;
      const vz = (-cosY * f - sinY * r) * walkSpeed;
      nx += vx * dt;
      nz += vz * dt;
      speed = Math.hypot(vx, vz);
    } else if (this.walkTarget) {
      const dx = this.walkTarget.x - this.pos.x;
      const dz = this.walkTarget.z - this.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.25) {
        this.walkTarget = null;
      } else {
        const step = Math.min(dist, walkSpeed * dt);
        nx += (dx / dist) * step;
        nz += (dz / dist) * step;
        speed = walkSpeed;
      }
    }

    // Gently settle back to normal walking eyeHeight if exiting aerial view
    if (!this.isAerial) {
      this.pos.y += (this.eyeHeight - this.pos.y) * Math.min(1, dt * 6);
    }

    if (speed > 0.05) {
      const [rx, rz] = this._resolveCollisions(nx, nz);
      this.pos.x = rx;
      this.pos.z = rz;
      this.bobPhase += dt * 8.6;
      this.stepAccum += dt;
      if (this.stepAccum > 0.44) {
        this.stepAccum = 0;
        this.onStepSound();
      }
    } else {
      this.bobPhase = 0;
    }

    const bobY = speed > 0.05 ? Math.sin(this.bobPhase) * 0.036 : 0;
    this._applyCamera(bobY);
  }
}
