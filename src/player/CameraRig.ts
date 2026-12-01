import * as THREE from 'three';
import { CONFIG, type VehicleType } from '../config';
import { angleLerp, clamp, damp, lerp } from '../utils';
import type { ArcadeCar } from '../vehicles/ArcadeCar';

export type CameraMode = 'top' | 'third' | 'first';

interface AABB { minX: number; maxX: number; minZ: number; maxZ: number }

export interface RigUpdateOptions {
  sprint?: boolean;
  speed?: number;
  groundY?: number;
  aiming?: boolean;
  vehicle?: ArcadeCar | null;
  unscaledDt?: number;
}

const VEHICLE_THIRD_FRAME: Record<VehicleType, { dist: number; height: number; lookAheadY: number }> = {
  motorcycle: { dist: 4.9,  height: 1.92, lookAheadY: 1.08 },
  scooter:    { dist: 4.5,  height: 1.84, lookAheadY: 1.04 },
  sports:     { dist: 7.2,  height: 2.50, lookAheadY: 0.95 },
  sedan:      { dist: 7.4,  height: 2.65, lookAheadY: 1.0 },
  taxi:       { dist: 7.4,  height: 2.65, lookAheadY: 1.0 },
  police:     { dist: 7.5,  height: 2.75, lookAheadY: 1.05 },
  ambulance:  { dist: 9.0,  height: 3.35, lookAheadY: 1.25 },
  van:        { dist: 8.6,  height: 3.10, lookAheadY: 1.2 },
  bus:        { dist: 12.2, height: 4.25, lookAheadY: 1.5 },
  truck:      { dist: 12.0, height: 4.10, lookAheadY: 1.5 },
};

export class CameraRig {
  camera: THREE.PerspectiveCamera;
  private focus = new THREE.Vector3();
  private look = new THREE.Vector3();
  private trauma = 0;
  private shake = 0;
  private shakeT = 0.37;
  private _shakeX = 0;
  private _shakeY = 0;
  private _shakeRoll = 0;
  /** master switch for all impulse-driven shake (settings: screen shake) */
  shakeEnabled = true;
  /** multiplier for the on-foot aim-peek (settings: mouse sensitivity) */
  aimPeekScale = 1;
  /** active framing — top-down (GTA2), third-person or first-person */
  mode: CameraMode = 'top';
  /** camera yaw / pitch — driven by mouse look (third/first modes; pitch > 0 looks up) */
  yaw = 0;
  pitch = -0.10;
  /** relative look offset inside vehicle 1st-person cockpit */
  private cockpitYawOffset = 0;
  private cockpitPitch = -0.04;
  private cockpitRoll = 0;
  private cockpitDynPitch = 0;
  private cockpitTurnLook = 0;
  private vehicleLookIdle = 0;
  /** head-bob state */
  private bobT = 0;
  private colliders: AABB[] = [];
  /** follow smoothing target (third person) */
  private followPos = new THREE.Vector3();
  private smoothGroundY = 0;
  private adsBlend = 0;
  private wasShooter = false;
  private wasVehicleThird = false;
  private _desired = new THREE.Vector3();
  private _dir = new THREE.Vector3();
  private _pulled = new THREE.Vector3();
  private _eyePos = new THREE.Vector3();

  constructor(fov: number, aspect: number) {
    this.camera = new THREE.PerspectiveCamera(fov, aspect, 0.065, 15000);
    this.camera.rotation.order = 'YXZ';
  }

  /** Horizontal camera heading (yaw where 0 = looking North -Z) for circular minimap rotation. */
  getCompassYaw(onFoot: boolean, vehicle?: ArcadeCar | null): number {
    const driving = !onFoot && !!vehicle;
    const mode = this.effectiveMode(onFoot, driving);
    if (mode === 'top') return 0;
    if (driving && vehicle && mode === 'first') {
      return vehicle.heading + Math.PI + this.cockpitYawOffset;
    }
    return this.yaw;
  }

  setColliders(list: AABB[]) {
    this.colliders = list;
  }

  resetVehicleLook(carHeading?: number) {
    this.cockpitYawOffset = 0;
    this.cockpitPitch = -0.04;
    this.cockpitRoll = 0;
    this.cockpitDynPitch = 0;
    this.cockpitTurnLook = 0;
    this.vehicleLookIdle = 99;
    if (carHeading !== undefined) {
      this.yaw = carHeading + Math.PI;
      this.pitch = -0.18;
    }
  }

  /** mouse-look (third/first modes): dx>0 turns right, dy>0 tilts down */
  addLook(dx: number, dy: number, sens: number, inVehicle = false) {
    this.vehicleLookIdle = 0;
    if (inVehicle && this.mode === 'first') {
      const VC = CONFIG.vehicleCam;
      this.cockpitYawOffset = clamp(this.cockpitYawOffset - dx * sens, -VC.firstYawLimit, VC.firstYawLimit);
      this.cockpitPitch = clamp(this.cockpitPitch - dy * sens, VC.firstMinPitch, VC.firstMaxPitch);
      return;
    }
    this.yaw -= dx * sens;
    this.pitch = clamp(this.pitch - dy * sens, CONFIG.shooter.minPitch, CONFIG.shooter.maxPitch);
  }

  /** external shake impulse (maps into trauma 0..1) */
  addShake(impulse: number) {
    if (!this.shakeEnabled || impulse <= 0) return;
    this.trauma = clamp(this.trauma + impulse * 0.65, 0, 1);
  }

  /** whether the camera should render in shooter/cockpit/chase mode right now */
  private effectiveMode(onFoot: boolean, driving: boolean): CameraMode {
    if (this.mode === 'top' || (!onFoot && !driving)) return 'top';
    return this.mode;
  }

  /** Advance trauma decay with unscaled time and sample smooth multi-frequency summed sines */
  private stepTraumaShake(realDt: number) {
    if (!this.shakeEnabled) {
      this.trauma = 0;
      this.shake = 0;
      this._shakeX = 0;
      this._shakeY = 0;
      this._shakeRoll = 0;
      return;
    }
    if (this.trauma <= 0.001) {
      this.trauma = 0;
      this.shake = 0;
      this._shakeX = 0;
      this._shakeY = 0;
      this._shakeRoll = 0;
      return;
    }
    this.trauma = Math.max(0, this.trauma - realDt * CONFIG.camera.impactShakeDecay * 0.28);
    if (this.trauma <= 0.001) {
      this.trauma = 0;
      this.shake = 0;
      this._shakeX = 0;
      this._shakeY = 0;
      this._shakeRoll = 0;
      return;
    }
    this.shake = this.trauma * this.trauma;
    this.shakeT += realDt;
    const t = this.shakeT;
    const s17 = Math.sin(t * 17.3);
    const s23 = Math.sin(t * 23.7);
    const s11 = Math.sin(t * 11.1);
    this._shakeX = 0.58 * s17 + 0.42 * s23;
    this._shakeY = 0.58 * s23 + 0.42 * s11;
    this._shakeRoll = 0.65 * s11 + 0.35 * Math.cos(t * 17.3);
  }

  update(
    dt: number,
    focusX: number,
    focusZ: number,
    velX: number,
    velZ: number,
    onFoot: boolean,
    aimX: number,
    aimZ: number,
    opts: RigUpdateOptions = {},
    unscaledDt?: number,
  ) {
    const vehicle = opts.vehicle ?? null;
    const driving = !onFoot && !!vehicle;
    const mode = this.effectiveMode(onFoot, driving);
    const realDt = Math.max(0, unscaledDt ?? opts.unscaledDt ?? dt);
    this.stepTraumaShake(realDt);
    if (mode === 'top') {
      this.wasShooter = false;
      this.wasVehicleThird = false;
      this.adsBlend = 0;
      this.smoothGroundY = opts.groundY ?? 0;
      this.updateTop(dt, focusX, focusZ, velX, velZ, onFoot, aimX, aimZ);
      return;
    }
    if (driving && vehicle) {
      this.wasShooter = false;
      this.adsBlend = 0;
      this.updateVehicle(dt, mode, vehicle);
      return;
    }
    this.wasVehicleThird = false;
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

    const shX = this._shakeX * this.shake * 0.45;
    const shZ = this._shakeY * this.shake * 0.45;
    const shRoll = this._shakeRoll * this.shake * 0.014;

    this.camera.position.set(this.look.x + shX, H, this.look.z + D + shZ);
    this.camera.rotation.set(0, 0, 0);
    this.camera.lookAt(this.look.x + shX * 0.4, 0, this.look.z + shZ * 0.4 - 0.5);
    if (shRoll !== 0) this.camera.rotation.z += shRoll;

    this.setFov(CONFIG.camera.fov, dt);
  }

  /** third-person chase cam & first-person cockpit cam inside any vehicle (cars, motos, vans, buses, trucks) */
  private updateVehicle(dt: number, mode: 'third' | 'first', car: ArcadeCar) {
    const VC = CONFIG.vehicleCam;
    const speedAbs = car.speedAbs;
    const speedNorm = clamp(speedAbs / 32, 0, 1);
    this.vehicleLookIdle += dt;

    if (!this.wasVehicleThird && mode === 'third') {
      this.smoothGroundY = car.y;
    } else {
      this.smoothGroundY = lerp(this.smoothGroundY, car.y, damp(12, dt));
    }

    const sh = this.shake * CONFIG.camera.shooterShakeMul;
    const shPitch = this._shakeY * sh * 0.045;
    const shYaw = this._shakeX * sh * 0.045;
    const shRoll = this._shakeRoll * sh * 0.055;

    if (mode === 'first') {
      this.wasVehicleThird = false;
      const isMoto = car.type === 'motorcycle' || car.type === 'scooter';
      // Gentle recentring of head glance only after driving forward steadily without moving mouse
      if (this.vehicleLookIdle > 1.5 && Math.abs(car.speed) > 2.5) {
        this.cockpitYawOffset = lerp(this.cockpitYawOffset, 0, damp(1.8, dt));
      }

      const eye = car.getEyeWorld(this._eyePos);
      // Road / engine micro-vibration (slightly more tactile on grass/off-road)
      const surfaceMul = car.isOnRoad ? 1.0 : 2.1;
      this.bobT += dt * (8 + speedAbs * 0.85);
      const vibY = Math.sin(this.bobT * 1.7) * 0.009 * speedNorm * surfaceMul;
      const vibLat = Math.cos(this.bobT * 0.9) * 0.004 * speedNorm * (surfaceMul - 0.5);

      // Dynamic cornering roll (moto leans into corners; cars have subtle lateral body roll)
      const targetRoll = isMoto
        ? -car.leanAngle * 0.58
        : car.steer * speedNorm * 0.026;
      this.cockpitRoll = lerp(this.cockpitRoll, targetRoll, damp(10, dt));

      // Acceleration squat & braking dive
      const targetDynPitch = car.accelPitch * (isMoto ? 0.72 : 0.48);
      this.cockpitDynPitch = lerp(this.cockpitDynPitch, targetDynPitch, damp(8, dt));

      // Subtle natural cornering look-ahead into the turn
      const turnLookTarget = -car.steer * speedNorm * (isMoto ? 0.105 : 0.055);
      this.cockpitTurnLook = lerp(this.cockpitTurnLook, turnLookTarget, damp(5.5, dt));

      const worldYaw = car.heading + Math.PI + this.cockpitYawOffset + this.cockpitTurnLook;
      const worldPitch = this.cockpitPitch + this.cockpitDynPitch;

      this.camera.position.set(
        eye.x + car.sideX * vibLat,
        eye.y + vibY,
        eye.z + car.sideZ * vibLat,
      );
      this.camera.rotation.set(worldPitch + shPitch, worldYaw + shYaw, this.cockpitRoll + shRoll);
      this.setFov(VC.firstFov + speedNorm * VC.firstSpeedFovKick, dt);
      return;
    }

    // ---- third-person vehicle chase cam ----
    const frame = VEHICLE_THIRD_FRAME[car.type] ?? VEHICLE_THIRD_FRAME.sedan;
    // Gently swing camera behind the vehicle when steering/driving without manual mouse look
    if (this.vehicleLookIdle > VC.autoCenterDelay && speedAbs > 1.2) {
      const targetYaw = car.heading + Math.PI;
      this.yaw = angleLerp(this.yaw, targetYaw, damp(VC.autoCenterRate, dt));
      this.pitch = lerp(this.pitch, -0.18, damp(2.2, dt));
    }

    const fwX = -Math.sin(this.yaw), fwZ = -Math.cos(this.yaw);
    const cosP = Math.cos(this.pitch);
    const sinP = Math.sin(this.pitch);
    const camFwdX = fwX * cosP;
    const camFwdY = sinP;
    const camFwdZ = fwZ * cosP;

    const pivotY = this.smoothGroundY + frame.height;
    const dist = frame.dist + speedNorm * 0.9;
    this._desired.set(
      car.x - camFwdX * dist,
      Math.max(this.smoothGroundY + 0.72, pivotY - camFwdY * dist),
      car.z - camFwdZ * dist
    );
    const pulled = this.pullIn(car.x, pivotY, car.z, this._desired);
    this.followPos.copy(pulled);
    if (!this.wasVehicleThird) {
      this.camera.position.copy(pulled);
      this.wasVehicleThird = true;
    } else {
      const posDamp = damp(18, dt);
      this.camera.position.x = lerp(this.camera.position.x, this.followPos.x, posDamp);
      this.camera.position.y = lerp(this.camera.position.y, this.followPos.y, posDamp);
      this.camera.position.z = lerp(this.camera.position.z, this.followPos.z, posDamp);
    }

    const lookDist = 28;
    const lookPivotY = this.smoothGroundY + frame.lookAheadY;
    this.camera.rotation.set(0, 0, 0);
    this.camera.lookAt(
      car.x + (camFwdX + shYaw * 0.3) * lookDist,
      lookPivotY + (camFwdY + shPitch * 0.3) * lookDist,
      car.z + camFwdZ * lookDist
    );
    if (shRoll !== 0) this.camera.rotation.z += shRoll * 0.7;

    this.setFov(VC.thirdFov + speedNorm * VC.thirdSpeedFovKick, dt);
  }

  /** third-person over-the-shoulder / first-person look framing (on foot) */
  private updateShooter(dt: number, mode: 'third' | 'first', focusX: number, focusZ: number, velX: number, velZ: number, opts: RigUpdateOptions) {
    const S = CONFIG.shooter;
    const first = mode === 'first';
    const speed = Math.hypot(velX, velZ);
    const speedNorm = clamp(speed / 10, 0, 1);
    const sprint = !!opts.sprint && !opts.aiming;
    const targetGround = opts.groundY ?? 0;

    if (!this.wasShooter) {
      this.smoothGroundY = targetGround;
    } else {
      this.smoothGroundY = lerp(this.smoothGroundY, targetGround, damp(12, dt));
    }

    this.adsBlend = lerp(this.adsBlend, opts.aiming ? 1 : 0, damp(12, dt));

    // head-bob phase advances with speed (walking / sprinting)
    this.bobT += dt * (4.4 + speed * 0.62);
    const bobAmp = (sprint ? S.headBobAmpSprint : S.headBobAmp) * speedNorm * (1 - this.adsBlend * 0.6);

    // camera horizontal basis — forward = (-sin yaw, -cos yaw), right = (-fwZ, fwX)
    const fwX = -Math.sin(this.yaw), fwZ = -Math.cos(this.yaw);
    const rightX = -fwZ, rightZ = fwX;

    // 3D view ray direction (pitch > 0 looks upward)
    const cosP = Math.cos(this.pitch);
    const sinP = Math.sin(this.pitch);
    const camFwdX = fwX * cosP;
    const camFwdY = sinP;
    const camFwdZ = fwZ * cosP;

    const sh = this.shake * CONFIG.camera.shooterShakeMul;
    const shPitch = this._shakeY * sh * 0.045;
    const shYaw = this._shakeX * sh * 0.045;
    const shRoll = this._shakeRoll * sh * 0.055;

    if (first) {
      const bobY = Math.sin(this.bobT * 2) * bobAmp;
      const swayX = rightX * Math.cos(this.bobT) * bobAmp * 0.75;
      const swayZ = rightZ * Math.cos(this.bobT) * bobAmp * 0.75;
      const bobPitch = sprint ? -0.025 * speedNorm : 0;
      this.camera.position.set(focusX + swayX, this.smoothGroundY + S.firstHeight + bobY, focusZ + swayZ);
      this.camera.rotation.set(this.pitch + shPitch + bobPitch, this.yaw + shYaw, shRoll);
    } else {
      const shoulderOff = lerp(S.shoulderOffset, S.adsShoulderOffset, this.adsBlend);
      const dist = lerp(S.thirdDist, S.thirdAdsDist, this.adsBlend);
      const pivotX = focusX + rightX * shoulderOff;
      const pivotY = this.smoothGroundY + S.thirdHeight;
      const pivotZ = focusZ + rightZ * shoulderOff;

      this._desired.set(
        pivotX - camFwdX * dist,
        Math.max(this.smoothGroundY + 0.52, pivotY - camFwdY * dist),
        pivotZ - camFwdZ * dist
      );
      // pull the camera in when a building blocks the view from player center
      const pulled = this.pullIn(focusX, pivotY, focusZ, this._desired);
      this.followPos.copy(pulled);
      if (!this.wasShooter) {
        this.camera.position.copy(pulled);
      }
      const posDamp = damp(22, dt);
      this.camera.position.x = lerp(this.camera.position.x, this.followPos.x, posDamp);
      this.camera.position.y = lerp(this.camera.position.y, this.followPos.y, posDamp);
      this.camera.position.z = lerp(this.camera.position.z, this.followPos.z, posDamp);

      const lookDist = 28;
      const lookX = pivotX + (camFwdX + shYaw * 0.35) * lookDist;
      const lookY = pivotY + (camFwdY + shPitch * 0.35) * lookDist;
      const lookZ = pivotZ + camFwdZ * lookDist;
      this.camera.rotation.set(0, 0, 0);
      this.camera.lookAt(lookX, lookY, lookZ);
      if (shRoll !== 0) this.camera.rotation.z += shRoll * 0.7;
    }

    this.wasShooter = true;

    // fov — per-mode base + ADS zoom + sprint kick
    const baseFov = first
      ? lerp(S.firstFov, S.firstAdsFov, this.adsBlend)
      : lerp(S.thirdFov, S.thirdAdsFov, this.adsBlend);
    const fovTarget = baseFov + (sprint ? (first ? S.sprintFovKick : S.sprintFovKick * 0.65) : 0);
    this.setFov(fovTarget, dt);
  }

  /** raycast from the head to the desired camera pos, clamped by building colliders */
  private pullIn(headX: number, headY: number, headZ: number, desired: THREE.Vector3): THREE.Vector3 {
    const dir = this._dir.set(desired.x - headX, desired.y - headY, desired.z - headZ);
    const len = dir.length();
    if (len < 1e-4) return this._pulled.copy(desired);
    dir.divideScalar(len);
    let best = len;
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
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
      if (tMin < best) best = Math.max(tMin - 0.35, 0.85);
    }
    return this._pulled.set(headX + dir.x * best, headY + dir.y * best, headZ + dir.z * best);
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

  snapTo(x: number, z: number, groundY = 0) {
    this.focus.set(x, 0, z);
    this.look.set(x, 0, z);
    this.smoothGroundY = groundY;
    this.adsBlend = 0;
    this.camera.position.set(x, CONFIG.camera.baseHeight, z + CONFIG.camera.baseDepth);
    this.wasShooter = false;
    this.wasVehicleThird = false;
  }
}
