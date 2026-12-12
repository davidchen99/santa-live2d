/**
 * Unified Desktop & Mobile First-Person Walk Controller
 * - Desktop: WASD / Arrow keys to walk + mouse drag to look around
 * - Mobile: Left virtual thumbstick to walk + single-finger drag to look around
 * - Universal: Click/Tap snow ground to auto-walk, click/tap 3D objects to interact,
 *   and smooth animated Fly-To camera transitions between market landmarks.
 */
import * as THREE from '../../vendor/three.module.min.js';

import { tourFrame, TOUR_SECONDS } from './cinema.js';
import { landmarkPose } from './market-scene.js';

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

    this.onTourChange = options.onTourChange || (() => {});
    this.onWalk = options.onWalk || (() => {});
    this.tour = null;
    this.lastFocus = 6;
    this.heldView = 'plaza';
    this.defaultFov = camera.fov;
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

    this.selectView('plaza', 0);
    this._bindEvents();
  }

  selectView(key, duration = 0.9) {
    this.stopTour();
    const lm = landmarkPose(key, this.camera.aspect);
    this.flyTo(lm.pos, lm.lookAt, duration, key === 'aerial');
    this.heldView = key;
    if (duration === 0) {
      this.pos.copy(lm.pos);
      this.lookAtPoint(lm.lookAt, true);
      this.flyAnim = null;
    }
  }

  startTour() {
    this.keys.clear();
    this.joyVec.x = this.joyVec.y = 0;
    this.heldView = null;
    this.walkTarget = this.flyAnim = null;
    this.tour = { elapsed: 0 };
    this.onTourChange(true);
    this._projectTour(0);
  }

  _projectTour(dt) {
    const t = (this.tour.elapsed = Math.min(TOUR_SECONDS, this.tour.elapsed + dt));
    const frame = tourFrame(t, this.camera.aspect);
    this.pos.copy(frame.pos);
    this.lastFocus = frame.focus;
    this.camera.fov = frame.fov;
    this.camera.updateProjectionMatrix();
    this.lookAtPoint(frame.target, true);
    if (t >= TOUR_SECONDS) this.stopTour(true);
  }

  stopTour(finished = false) {
    if (!this.tour) return false;
    this.tour = null;
    // Preserve the exact lens, yaw, pitch and altitude until the next step.
    this.isAerial = true;
    this.onTourChange(false, finished);
    return true;
  }

  resumeWalking() {
    this.stopTour();
    this.flyAnim = null;
    if (this.heldView || this.isAerial) this.onWalk();
    this.isAerial = false;
    this.heldView = null;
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
    this.heldView = null;
    this.isAerial = isAerial;
    const dir = new THREE.Vector3().subVectors(lookAtTarget, destPos).normalize();
    const toYaw = Math.atan2(-dir.x, -dir.z);
    const toPitch = clamp(Math.asin(clamp(dir.y, -0.95, 0.95)), -0.95, 0.65);

    // Shortest angular path for yaw
    let dy = toYaw - this.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;

    // Fly around the crown when a shortcut would pass through its trunk.
    const dx = destPos.x - this.pos.x;
    const dz = destPos.z - this.pos.z;
    const closest = clamp(-(this.pos.x * dx + this.pos.z * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const minRadius = Math.hypot(this.pos.x + closest * dx, this.pos.z + closest * dz);
    const bend = minRadius < 2.44;
    const start = Math.atan2(this.pos.x, this.pos.z);
    const delta = Math.atan2(destPos.x, destPos.z) - start;
    const angle = Math.atan2(Math.sin(delta), Math.cos(delta));
    this.flyAnim = {
      bend,
      start,
      angle,
      fromRadius: Math.hypot(this.pos.x, this.pos.z),
      toRadius: Math.hypot(destPos.x, destPos.z),
      fromPos: this.pos.clone(),
      toPos: destPos.clone(),
      fromYaw: this.yaw,
      toYaw: this.yaw + dy,
      fromPitch: this.pitch,
      toPitch,
      t: 0,
      dur: bend ? Math.max(1.32, duration) : duration,
    };
  }

  setJoystickVector(nx, ny) {
    this.joyVec.x = clamp(nx, -1, 1);
    this.joyVec.y = clamp(ny, -1, 1);
    if (Math.hypot(nx, ny) > 0.12) {
      this.walkTarget = null;
      this.resumeWalking();
    }
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (this.stopTour() && (e.key === ' ' || e.key === 'Enter')) e.preventDefault();
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        this.keys.add(k);
        this.walkTarget = null;
        this.resumeWalking();
        this.onFirstInteract();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });

    this.dom.addEventListener('pointerdown', (e) => {
      if (this._drag.active) return;
      this.onFirstInteract();
      this._drag.interrupted = this.stopTour();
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
        if (this.flyAnim) {
          this.flyAnim = null;
          this.heldView = null;
          this.isAerial = true;
          this.onWalk();
        }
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
      if (wasTap && !this._drag.interrupted && e.type === 'pointerup') {
        this._handleTap(e.clientX, e.clientY);
      }
    };
    this.dom.addEventListener('pointerup', endPointer);
    this.dom.addEventListener('pointercancel', endPointer);
    window.addEventListener('blur', () => {
      this.keys.clear();
      this._drag.active = false;
      this.setJoystickVector(0, 0);
    });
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
          this.resumeWalking();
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
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  update(dt, elapsed = dt) {
    if (this.tour) {
      this._projectTour(elapsed);
      return;
    }
    if (Math.abs(this.camera.fov - this.defaultFov) > 0.01) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, this.defaultFov, 3.9, dt);
      this.camera.updateProjectionMatrix();
    }
    // 1. Landmark Fly-To animation
    if (this.flyAnim) {
      const f = this.flyAnim;
      f.t = Math.min(1, f.t + dt / f.dur);
      const ease = f.t < 0.5 ? 4 * f.t * f.t * f.t : 1 - Math.pow(-2 * f.t + 2, 3) / 2;
      this.pos.lerpVectors(f.fromPos, f.toPos, ease);
      if (f.bend) {
        const angle = f.start + f.angle * ease;
        const radius = THREE.MathUtils.lerp(f.fromRadius, f.toRadius, ease);
        // Approach the central promenade on the longest transfers.
        const arc = THREE.MathUtils.lerp(radius, 3.05, Math.sin(Math.PI * ease) ** 2);
        this.pos.x = Math.sin(angle) * arc;
        this.pos.z = Math.cos(angle) * arc;
      }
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
    if (!this.isAerial && !this.heldView) {
      const height = this.eyeHeight + this.market.heightAt(nx, nz);
      this.pos.y += clamp((height - this.pos.y) * dt * 6, -dt * 3.45, dt * 1.89);
    }

    if (speed > 0.05) {
      const [rx, rz] = this._resolveCollisions(nx, nz);
      const jump = Math.hypot(rx - this.pos.x, rz - this.pos.z);
      const k = jump > dt * 4 ? (dt * 4) / jump : 1;
      this.pos.x += (rx - this.pos.x) * k;
      this.pos.z += (rz - this.pos.z) * k;
      if (jump < dt * 0.045) this.walkTarget = null;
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
