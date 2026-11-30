import * as THREE from 'three';
import { CONFIG } from '../config';
import { clamp, damp, lerp } from '../utils';

export type CameraMode = 'top' | 'third' | 'first';

interface AABB { minX: number; maxX: number; minZ: number; maxZ: number }

export interface RigUpdateOptions {
  sprint?: boolean;
  speed?: number;
}

export class CameraRig {
  camera: THREE.PerspectiveCamera;
  private focus = new THREE.Vector3();
  private look = new THREE.Vector3();
  private shake = 0;
  /** master switch for all impulse-driven shake (settings: screen shake) */
  shakeEnabled = true;
  /** multiplier for the on-foot aim-peek (settings: mouse sensitivity) */
  aimPeekScale = 1;
  /** active framing — top-down (GTA2), third-person or first-person shooter */
  mode: CameraMode = 'top';
  /** camera yaw / pitch — driven by mouse look (third/first modes) */
  yaw = 0;
  pitch = 0.32;
  /** head-bob state */
  private bobT = 0;
  private colliders: AABB[] = [];
  /** follow smoothing target (third person) */
  private followPos = new THREE.Vector3();
  private wasShooter = false;

  constructor(fov: number, aspect: number) {
    this.camera = new THREE.PerspectiveCamera(fov, aspect, 0.1, 800);
    this.camera.rotation.order = 'YXZ';
  }

  setColliders(list: AABB[]) {
    this.colliders = list;
  }

  /** mouse-look (third/first modes): dx>0 turns right, dy>0 tilts down */
  addLook(dx: number, dy: number, sens: number) {
    this.yaw -= dx * sens;
    this.pitch = clamp(this.pitch - dy * sens, CONFIG.shooter.minPitch, CONFIG.shooter.maxPitch);
  }

  /** external shake impulse (0..1) */
  addShake(impulse: number) {
    if (!this.shakeEnabled) return;
    this.shake = Math.min(this.shake + impulse, 1.5);
  }

  /** whether the camera should render in shooter mode right now */
  private effectiveMode(onFoot: boolean): CameraMode {
    if (this.mode === 'top' || !onFoot) return 'top';
    return this.mode;
  }

  update(dt: number, focusX: number, focusZ: number, velX: number, velZ: number, onFoot: boolean, aimX: number, aimZ: number, opts: RigUpdateOptions = {}) {
    const mode = this.effectiveMode(onFoot);
    this.shake = Math.max(0, this.shake - dt * CONFIG.camera.impactShakeDecay * 0.6);
    if (mode === 'top') {
      this.wasShooter = false;
      this.updateTop(dt, focusX, focusZ, velX, velZ, onFoot, aimX, aimZ);
      return;
    }
    this.updateShooter(dt, mode, focusX, focusZ, velX, velZ, opts);
  }

  /** classic GTA2 top-down framing */
  private updateTop(dt: number, focusX: number, focusZ: number, velX: number, velZ: number, onFoot: boolean, aimX: number, aimZ: number) {
    const speed = Math.hypot(velX, velZ);
    const zoom = clamp(speed / CONFIG.car.maxSpeed, 0, 1);

    // smooth focus
    this.focus.x = lerp(this.focus.x, focusX, damp(CONFIG.camera.smoothing, dt));
    this.focus.z = lerp(this.focus.z, focusZ, damp(CONFIG.camera.smoothing, dt));

    // look-ahead along velocity (classic GTA2 behavior)
    const a = clamp(speed * CONFIG.camera.lookAheadFactor, 0, CONFIG.camera.maxLookAhead);
    let ax = 0, az = 0;
    if (speed > 0.5) {
      ax = (velX / speed) * a;
      az = (velZ / speed) * a;
    }
    // aim peek (subtle, on foot)
    let peekX = 0, peekZ = 0;
    if (onFoot) {
      const dx = aimX - this.focus.x, dz = aimZ - this.focus.z;
      const d = Math.hypot(dx, dz);
      if (d > 1.5) {
        const peek = CONFIG.camera.aimPeek * this.aimPeekScale;
        const k = Math.min(peek / d, 1);
        peekX = dx * k; peekZ = dz * k;
      }
    }

    this.look.x = lerp(this.look.x, this.focus.x + ax + peekX, damp(6.5, dt));
    this.look.z = lerp(this.look.z, this.focus.z + az + peekZ, damp(6.5, dt));

    const H = CONFIG.camera.baseHeight + zoom * CONFIG.camera.zoomHeight;
    const D = CONFIG.camera.baseDepth + zoom * CONFIG.camera.zoomDepth;

    const shX = (Math.random() - 0.5) * this.shake * 0.5;
    const shZ = (Math.random() - 0.5) * this.shake * 0.5;

    this.camera.position.set(this.look.x + shX, H, this.look.z + D + shZ);
    this.camera.rotation.set(0, 0, 0);
    this.camera.lookAt(this.look.x + shX * 0.4, 0, this.look.z + shZ * 0.4 - 0.5);

    this.setFov(CONFIG.camera.fov, dt);
  }

  /** third-person orbit / first-person look framing (on foot) */
  private updateShooter(dt: number, mode: 'third' | 'first', focusX: number, focusZ: number, velX: number, velZ: number, opts: RigUpdateOptions) {
    const S = CONFIG.shooter;
    const first = mode === 'first';
    const speed = Math.hypot(velX, velZ);
    const speedNorm = clamp(speed / 10, 0, 1);
    const sprint = !!opts.sprint;

    // head-bob phase advances with speed (walking / sprinting)
    this.bobT += dt * (4.4 + speed * 0.62);
    const bobAmp = (sprint ? S.headBobAmpSprint : S.headBobAmp) * speedNorm;

    // camera basis — forward = (-sin yaw, -cos yaw), right = (cos? )
    const fwX = -Math.sin(this.yaw), fwZ = -Math.cos(this.yaw);
    const rightX = -fwZ, rightZ = fwX;

    const sh = this.shake * CONFIG.camera.shooterShakeMul;
    const shPitch = (Math.random() - 0.5) * sh * 0.12;
    const shYaw = (Math.random() - 0.5) * sh * 0.12;

    if (first) {
      const bobY = Math.sin(this.bobT * 2) * bobAmp;
      const swayX = rightX * Math.cos(this.bobT) * bobAmp * 0.75;
      const swayZ = rightZ * Math.cos(this.bobT) * bobAmp * 0.75;
      const bobPitch = sprint ? -0.028 * speedNorm : 0;
      this.camera.position.set(focusX + swayX, S.firstHeight + bobY, focusZ + swayZ);
      this.camera.rotation.set(this.pitch + shPitch + bobPitch, this.yaw + shYaw, 0);
    } else {
      // orbit: camera behind the player, pitching up/down with the cursor
      const height = clamp(2.05 + Math.sin(this.pitch) * 2.5, 1.0, 5.6);
      const dist = S.thirdDist;
      const desired = new THREE.Vector3(
        focusX - fwX * dist,
        height,
        focusZ - fwZ * dist
      );
      // pull the camera in when a building blocks the view
      const pulled = this.pullIn(focusX, 1.55, focusZ, desired);
      this.followPos.copy(pulled);
      // smooth entry (glide from the previous framing)
      if (!this.wasShooter) {
        // place instantly on the first frame to avoid a long glide from top-down
        this.camera.position.copy(pulled);
        this.camera.rotation.set(0, this.yaw + Math.PI, 0);
      }
      const posDamp = damp(16, dt);
      this.camera.position.x = lerp(this.camera.position.x, this.followPos.x, posDamp);
      this.camera.position.y = lerp(this.camera.position.y, this.followPos.y, posDamp);
      this.camera.position.z = lerp(this.camera.position.z, this.followPos.z, posDamp);
      const lookX = focusX + fwX * 1.35;
      const lookY = 1.55;
      const lookZ = focusZ + fwZ * 1.35;
      this.camera.rotation.set(0, 0, 0);
      this.camera.lookAt(lookX, lookY, lookZ);
    }

    this.wasShooter = true;

    // fov — per-mode base + sprint kick
    const baseFov = first ? S.firstFov : S.thirdFov;
    const fovTarget = baseFov + (sprint ? (first ? S.sprintFovKick : S.sprintFovKick * 0.7) : 0);
    this.setFov(fovTarget, dt);
  }

  /** raycast from the head to the desired camera pos, clamped by building colliders */
  private pullIn(headX: number, headY: number, headZ: number, desired: THREE.Vector3): THREE.Vector3 {
    const dir = new THREE.Vector3(desired.x - headX, desired.y - headY, desired.z - headZ);
    const len = dir.length();
    if (len < 1e-4) return desired.clone();
    dir.divideScalar(len);
    let best = len;
    for (const c of this.colliders) {
      let tMin = 0, tMax = len;
      // x slab
      if (Math.abs(dir.x) < 1e-8) {
        if (headX < c.minX || headX > c.maxX) continue;
      } else {
        let t1 = (c.minX - headX) / dir.x;
        let t2 = (c.maxX - headX) / dir.x;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }
      // z slab
      if (Math.abs(dir.z) < 1e-8) {
        if (headZ < c.minZ || headZ > c.maxZ) continue;
      } else {
        let t1 = (c.minZ - headZ) / dir.z;
        let t2 = (c.maxZ - headZ) / dir.z;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }
      if (tMin < best) best = Math.max(tMin - 0.4, 1.0);
    }
    return new THREE.Vector3(headX + dir.x * best, headY + dir.y * best, headZ + dir.z * best);
  }

  /** smooth the perspective fov toward the mode target */
  private setFov(target: number, dt: number) {
    if (Math.abs(this.camera.fov - target) > 0.01) {
      this.camera.fov = lerp(this.camera.fov, target, damp(CONFIG.shooter?.fovDamp ?? 6, dt));
      this.camera.updateProjectionMatrix();
    }
  }

  resize(aspect: number) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  snapTo(x: number, z: number) {
    this.focus.set(x, 0, z);
    this.look.set(x, 0, z);
    this.camera.position.set(x, CONFIG.camera.baseHeight, z + CONFIG.camera.baseDepth);
    this.wasShooter = false;
  }
}
