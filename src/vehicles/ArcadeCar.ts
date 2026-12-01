import * as THREE from 'three';
import { CONFIG, VEHICLE_PROFILES, type VehicleProfile } from '../config';
import { clamp, damp } from '../utils';
import { buildCar, type CarType, type BuiltCar } from '../world/CarFactory';

export interface CarInput {
  throttle: number;    // -1..1 (1 = forward)
  steer: number;       // -1..1 (+ = right)
  handbrake: boolean;
}

export interface CollisionInfo {
  onRoad: (x: number, z: number) => boolean;
  colliders: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }>;
  bounds: { xMin: number; xMax: number; zMin: number; zMax: number };
}

const _zAxis = new THREE.Vector3(0, 0, 1);
const _armFrom = new THREE.Vector3();
const _armTo = new THREE.Vector3();
const _armDir = new THREE.Vector3();

const PLAYER_JACKET_HEX = 0x2b5fb8;
const PLAYER_HELMET_HEX = 0xcf3e3e;
const AI_JACKET_HEX = 0x2e3540;
const AI_HELMET_HEX = 0x20242c;
const PARKED_KICKSTAND_LEAN = -0.11;

function aimUnitArm(pivot: THREE.Group, from: THREE.Vector3, to: THREE.Vector3) {
  pivot.position.copy(from);
  _armDir.subVectors(to, from);
  const len = _armDir.length();
  if (len < 1e-4) return;
  pivot.scale.set(1, 1, Math.max(0.08, len));
  _armDir.divideScalar(len);
  pivot.quaternion.setFromUnitVectors(_zAxis, _armDir);
}

export class ArcadeCar {
  mesh: BuiltCar;
  group: THREE.Group;
  type: CarType;
  private profile: VehicleProfile;

  x = 0;
  y = 0;
  z = 0;
  heading = 0;
  vx = 0;
  vz = 0;
  speed = 0;         // forward speed
  steer = 0;         // steer input (-1..1)
  lat = 0;           // lateral speed
  drift = false;
  drifting = false;
  controlled = false;
  aiDriven = false;
  firstPersonView = false;
  justExitedAt = -10;
  /** force continuous siren light-bar flashing (AI police cars) */
  forceSiren = false;
  time = 0;
  impactImpulse = 0;
  braking = false;
  /** Motorcycle lean angle around local Z (+ = leaning right into right turn, - = leaning left / kickstand) */
  leanAngle = 0;
  /** Longitudinal acceleration pitch cue (+ = accel squat, - = brake dive) for 1st-person cockpit camera */
  accelPitch = 0;
  private prevSpeed = 0;
  private stopFootBlend = 1;

  /** ---- damage ---- */
  health = 100;
  exploded = false;
  private bodyColor = new THREE.Color();
  private cabinColor = new THREE.Color();

  constructor(type: CarType, x: number, z: number, heading: number) {
    this.type = type;
    this.profile = VEHICLE_PROFILES[type] ?? VEHICLE_PROFILES.sedan;
    this.x = x; this.z = z; this.heading = heading;
    this.mesh = buildCar(type);
    this.group = this.mesh.group;
    this.group.scale.setScalar(1.2);
    this.group.position.set(x, 0, z);
    this.group.rotation.y = heading;
    this.bodyColor.copy(this.mesh.bodyMat.color);
    this.cabinColor.copy(this.mesh.cabinMat.color);
    this.initScratch();
    if (this.mesh.leanGroup) {
      this.leanAngle = PARKED_KICKSTAND_LEAN;
      this.mesh.leanGroup.rotation.z = this.leanAngle;
    }
    this.syncMotoRiderVisibility();
  }

  get damageRatio(): number { return 1 - this.health / 100; }

  get forwardX() { return Math.sin(this.heading); }
  get forwardZ() { return Math.cos(this.heading); }
  get sideX() { return Math.cos(this.heading); }
  get sideZ() { return -Math.sin(this.heading); }

  get speedAbs() { return Math.sqrt(this.vx * this.vx + this.vz * this.vz); }

  get isOnRoad() {
    // recomputed per update; cached here
    return this._onRoadCache;
  }

  private _onRoadCache = true;
  private _wheelWorld = { x: 0, z: 0 };
  private _hoodWorld = { x: 0, z: 0 };
  private _circles = [{ x: 0, z: 0, r: 1 }, { x: 0, z: 0, r: 1 }];
  private _rearWheels: Array<{ x: number; z: number }> = [];

  private initScratch() {
    const rearCount = this.mesh.wheels.filter((w) => !w.isFront).length;
    this._rearWheels = Array.from({ length: rearCount }, () => ({ x: 0, z: 0 }));
  }

  /** toe position of a wheel (world-space) — used for skids, smoke and smoke FX */
  wheelWorld(lx: number, lz: number): { x: number; z: number } {
    const fx = this.forwardX, fz = this.forwardZ;
    const sx = this.sideX, sz = this.sideZ;
    this._wheelWorld.x = this.x + fx * lz + sx * lx;
    this._wheelWorld.z = this.z + fz * lz + sz * lx;
    return this._wheelWorld;
  }

  /** two collision circles ahead/behind the center — physics + player blocking */
  get collisionCircles(): Array<{ x: number; z: number; r: number }> {
    const fx = this.forwardX, fz = this.forwardZ;
    const off = this.profile.collisionOffset;
    const r = this.profile.collisionRadius * 0.98;
    this._circles[0].x = this.x + fx * off;
    this._circles[0].z = this.z + fz * off;
    this._circles[0].r = r;
    this._circles[1].x = this.x - fx * off;
    this._circles[1].z = this.z - fz * off;
    this._circles[1].r = r;
    return this._circles;
  }

  /** average collision radius — traffic & player blocking */
  get bodyRadius(): number { return this.profile.collisionRadius; }

  /** relative vehicle mass for heavy vs light collision physics */
  get mass(): number { return this.profile.mass; }

  /** minimum distance from point (px, pz) to the nearest edge of this vehicle */
  boardingDistTo(px: number, pz: number): number {
    const cc = this.collisionCircles;
    let best = Math.max(0, this.distTo(px, pz) - this.profile.collisionRadius);
    for (let i = 0; i < cc.length; i++) {
      const c = cc[i];
      const d = Math.max(0, Math.hypot(px - c.x, pz - c.z) - c.r);
      if (d < best) best = d;
    }
    return best;
  }

  /** Mark whether this vehicle is actively driven by AI traffic (shows AI rider on motorcycles) */
  setAiDriven(ai: boolean) {
    this.aiDriven = ai;
    if (ai && this.mesh.leanGroup) {
      this.leanAngle = 0;
      this.mesh.leanGroup.rotation.z = 0;
    }
    this.syncMotoRiderVisibility();
    this.updateDriverArmsAndRider(0, this.speedAbs);
  }

  private syncMotoRiderVisibility() {
    const rider = this.mesh.motoRider;
    if (!rider) return;
    const showRider = (this.controlled || this.aiDriven) && !this.firstPersonView && !this.exploded;
    rider.root.visible = showRider;
    rider.handlebarHands.visible = showRider;
    if (showRider) {
      if (this.controlled) {
        rider.jacketMat.color.setHex(PLAYER_JACKET_HEX);
        rider.helmetMat.color.setHex(PLAYER_HELMET_HEX);
      } else {
        rider.jacketMat.color.setHex(AI_JACKET_HEX);
        rider.helmetMat.color.setHex(AI_HELMET_HEX);
      }
    }
  }

  /** toggle 1st-person cockpit interior vs exterior roof/windshield occlusion */
  setCockpitView(firstPerson: boolean) {
    this.firstPersonView = firstPerson;
    const cp = this.mesh.cockpit;
    if (cp) {
      for (let i = 0; i < cp.exteriorHide.length; i++) {
        cp.exteriorHide[i].visible = !firstPerson;
      }
      cp.interiorGroup.visible = firstPerson && !this.exploded;
      const fpGripHands = cp.interiorGroup.userData.fpGripHands as THREE.Object3D | undefined;
      if (fpGripHands) {
        fpGripHands.visible = firstPerson && !this.exploded;
      }
    }
    this.syncMotoRiderVisibility();
    if (firstPerson || this.mesh.motoRider?.root.visible) {
      this.updateDriverArmsAndRider(0, this.speedAbs);
    }
  }

  /** world-space driver eye position for 1st-person cockpit camera */
  getEyeWorld(out: THREE.Vector3): THREE.Vector3 {
    const cp = this.mesh.cockpit;
    const sc = this.group.scale.x;
    let sx = cp.seatLocal.x * sc;
    let sy = cp.seatLocal.y * sc;
    const sz = cp.seatLocal.z * sc;
    if (this.mesh.leanGroup && Math.abs(this.leanAngle) > 1e-4) {
      const cosL = Math.cos(this.leanAngle);
      const sinL = Math.sin(this.leanAngle);
      const rx = sx * cosL - sy * sinL;
      const ry = sx * sinL + sy * cosL;
      sx = rx;
      sy = ry;
    }
    out.set(
      this.x + this.forwardX * sz + this.sideX * sx,
      this.y + sy,
      this.z + this.forwardZ * sz + this.sideZ * sx
    );
    return out;
  }

  setGroundY(y: number) {
    this.y = y;
    this.group.position.y = y;
  }

  reset(x: number, z: number, heading: number, groundY = 0) {
    this.x = x; this.y = groundY; this.z = z; this.heading = heading;
    this.vx = 0; this.vz = 0; this.speed = 0; this.lat = 0; this.steer = 0;
    this.drift = false; this.drifting = false; this.braking = false;
    this.controlled = false; this.aiDriven = false; this.justExitedAt = -10;
    this.impactImpulse = 0;
    this.accelPitch = 0;
    this.prevSpeed = 0;
    this.stopFootBlend = 1;
    this.health = 100;
    this.exploded = false;
    this.mesh.bodyMat.color.copy(this.bodyColor);
    this.mesh.cabinMat.color.copy(this.cabinColor);
    for (const m of this.mesh.taillightMats) m.emissiveIntensity = 1.3;
    if (this.mesh.lightBar) {
      this.mesh.lightBar.left.visible = true;
      this.mesh.lightBar.right.visible = true;
    }
    this.group.rotation.z = 0;
    this.group.rotation.y = heading;
    this.group.position.set(x, groundY, z);
    if (this.mesh.leanGroup) {
      this.leanAngle = PARKED_KICKSTAND_LEAN;
      this.mesh.leanGroup.rotation.z = this.leanAngle;
    } else {
      this.leanAngle = 0;
    }
    this.setCockpitView(false);
  }

  update(dt: number, input: CarInput | null, info: CollisionInfo, groundY = 0) {
    this.y = groundY;
    this.time += dt;
    if (this.exploded) return;
    const p = this.profile;
    const isGrass = !info.onRoad(this.x, this.z);
    this._onRoadCache = !isGrass;

    const fwdX = this.forwardX, fwdZ = this.forwardZ;
    const sideX = this.sideX, sideZ = this.sideZ;

    // current speed components
    let vF = this.vx * fwdX + this.vz * fwdZ;
    let vL = this.vx * sideX + this.vz * sideZ;

    // steering input (smoothed)
    const targetSteer = input ? input.steer : 0;
    this.steer = THREE.MathUtils.lerp(this.steer, targetSteer, damp(9, dt));

    const speedAbs = Math.abs(vF);
    const maxSpeed = isGrass ? p.grassMaxSpeed : p.maxSpeed;

    // throttle / brake
    let engine = 0;
    this.braking = false;
    if (input) {
      if (input.throttle > 0) {
        engine = p.accel * Math.max(0, 1 - vF / maxSpeed) * (isGrass ? p.grassAccelMul : 1);
      } else if (input.throttle < 0) {
        if (vF > 0.8) {
          engine = -p.brakeForce; // brake
          this.braking = true;
        } else {
          engine = -p.accel * 0.55 * (isGrass ? p.grassAccelMul : 1); // reverse
        }
      }
    }

    // drag
    engine -= vF * (isGrass ? p.grassDrag : p.drag);

    vF += engine * dt;
    vF = clamp(vF, -p.reverseSpeed, maxSpeed);

    // steering / yaw
    const steerMax = THREE.MathUtils.lerp(p.steerMaxLow, p.steerMaxHigh, clamp(speedAbs / p.steerSpeedRef, 0, 1));
    const yawAuthority = clamp(speedAbs / 5, 0, 1) * 0.55 + 0.45 * clamp(speedAbs / 2, 0, 1);
    const turnRate = this.steer * steerMax * p.yawResponse * yawAuthority * (vF < -0.5 ? -1 : 1);
    this.heading -= turnRate * dt;

    // re-decompose after heading change
    const nfx = Math.sin(this.heading), nfz = Math.cos(this.heading);
    const nsx = Math.cos(this.heading), nsz = -Math.sin(this.heading);

    // lateral grip
    const grip = input && input.handbrake ? p.handbrakeGrip : p.grip;
    vL *= Math.exp(-grip * dt);

    // recompose velocity
    this.vx = nfx * vF + nsx * vL;
    this.vz = nfz * vF + nsz * vL;

    // integrate
    this.x += this.vx * dt;
    this.z += this.vz * dt;

    // keep inside world
    const B = info.bounds;
    this.x = clamp(this.x, B.xMin, B.xMax);
    this.z = clamp(this.z, B.zMin, B.zMax);

    // ---- collisions (two circles) ----
    this.impactImpulse = 0;
    const r = p.collisionRadius;
    const off = p.collisionOffset;
    for (let dir = 1; dir >= -1; dir -= 2) {
      const cx = this.x + nfx * off * dir;
      const cz = this.z + nfz * off * dir;
      let pushX = 0, pushZ = 0;
      for (const b of info.colliders) {
        const nx = clamp(cx, b.minX, b.maxX);
        const nz = clamp(cz, b.minZ, b.maxZ);
        let dx = cx - nx, dz = cz - nz;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < r) {
          if (dist < 1e-4) {
            const penLeft = cx - b.minX, penRight = b.maxX - cx;
            const penBack = cz - b.minZ, penFront = b.maxZ - cz;
            const minX = Math.min(penLeft, penRight), minZ = Math.min(penBack, penFront);
            if (minX < minZ) {
              dx = penLeft < penRight ? -1 : 1; dz = 0;
              pushX += dx * (minX + r);
            } else {
              dz = penBack < penFront ? -1 : 1; dx = 0;
              pushZ += dz * (minZ + r);
            }
            continue;
          }
          const pen = r - dist;
          dx /= dist; dz /= dist;
          pushX += dx * pen; pushZ += dz * pen;
          const vn = this.vx * dx + this.vz * dz;
          if (vn < 0) {
            const restitution = p.collisionRestitution;
            this.vx -= (1 + restitution) * vn * dx;
            this.vz -= (1 + restitution) * vn * dz;
            this.impactImpulse = Math.max(this.impactImpulse, Math.abs(vn));
          }
        }
      }
      this.x += pushX; this.z += pushZ;
    }

    // longitudinal acceleration cue for 1st-person cockpit squat / braking dive
    const rawAccel = dt > 1e-4 ? (vF - this.prevSpeed) / dt : 0;
    this.prevSpeed = vF;
    const targetPitch = clamp(rawAccel * 0.0022, -0.048, 0.045);
    this.accelPitch = THREE.MathUtils.lerp(this.accelPitch, targetPitch, damp(7.5, dt));

    this.speed = vF;
    this.lat = vL;
    this.drift = Math.abs(vL) > p.driftLatThreshold;
    this.drifting = this.drift || (!!input && !!input.handbrake && speedAbs > 6);

    this.group.position.set(this.x, groundY, this.z);
    this.group.rotation.y = this.heading;

    // motorcycle dynamic cornering lean (ground-pivoted)
    if (this.mesh.leanGroup) {
      const hasRider = this.controlled || this.aiDriven;
      const leanFactor = clamp(speedAbs / 12.5, 0, 1);
      const targetLean = hasRider
        ? clamp(this.steer * leanFactor * 0.36 * (vF < -0.5 ? -0.4 : 1), -0.38, 0.38)
        : PARKED_KICKSTAND_LEAN;
      this.leanAngle = THREE.MathUtils.lerp(this.leanAngle, targetLean, damp(8.5, dt));
      this.mesh.leanGroup.rotation.z = this.leanAngle;
    }

    // steer wheel visuals (front wheels only) + 1st-person cockpit steering wheel / handlebars
    const steerVis = -this.steer * (this.type === 'motorcycle' || this.type === 'scooter' ? 0.38 : 0.42);
    for (const w of this.mesh.wheels) {
      if (w.isFront) w.group.rotation.y = steerVis;
    }
    const cp = this.mesh.cockpit;
    const sw = cp?.steeringWheel;
    if (sw) {
      if (cp.steerAxis === 'y') {
        sw.rotation.y = -this.steer * 0.38;
      } else {
        sw.rotation.z = this.steer * 0.95;
      }
    }

    // live speedometer needle (8 o'clock = -2.0 rad -> clockwise through 12 o'clock -> 4 o'clock = +2.0 rad)
    if (cp?.speedNeedle) {
      const ratio = clamp(speedAbs / Math.max(p.maxSpeed, 1), 0, 1.05);
      cp.speedNeedle.rotation.z = -2.0 + ratio * 4.0;
    }

    // update 1st-person driver arms & 3rd-person motorcycle rider articulation
    this.updateDriverArmsAndRider(dt, speedAbs);

    // spin wheels
    const spin = (vF / 0.42) * dt;
    for (const w of this.mesh.wheels) {
      w.spinner.rotation.x += spin;
    }

    // taillight intensity
    const tailTarget = (input && (input.throttle < 0 || this.braking)) || this.braking ? 2.6 : 1.3;
    for (const m of this.mesh.taillightMats) m.emissiveIntensity = tailTarget;

    // police light bar flash (only types that have one)
    if (this.mesh.lightBar) {
      const phase = Math.sin(this.time * 16);
      const active = this.controlled || this.forceSiren || Math.sin(this.time * 2.2) > 0;
      (this.mesh.lightBar.left.material as THREE.MeshStandardMaterial).emissiveIntensity = active && phase > 0 ? 2.8 : 0.25;
      (this.mesh.lightBar.right.material as THREE.MeshStandardMaterial).emissiveIntensity = active && phase <= 0 ? 2.8 : 0.25;
    }
  }

  /** Lock 1st-person driver forearms & 3rd-person motorcycle rider limbs smoothly onto moving controls */
  private updateDriverArmsAndRider(dt: number, speedAbs: number) {
    const cp = this.mesh.cockpit;
    const arms = cp?.driverArms;
    const rider = this.mesh.motoRider;
    const needFirstPersonArms = !!(this.firstPersonView && !this.exploded && arms && cp.interiorGroup.visible);
    const needMotoRider = !!(rider && rider.root.visible && !this.exploded);

    if (!needFirstPersonArms && !needMotoRider) return;

    const speedNorm = clamp(speedAbs / Math.max(this.profile.maxSpeed, 1), 0, 1);

    if (needMotoRider && rider) {
      const k = dt > 0 ? damp(10, dt) : 1;
      // Forward aero tuck at higher speeds + subtle breathing at idle
      const idleBreath = Math.sin(this.time * 2.4) * 0.015 * (1 - speedNorm);
      const targetTorsoX = 0.34 + speedNorm * 0.24 + idleBreath;
      const targetTorsoZ = this.leanAngle * 0.18;
      rider.torsoPivot.rotation.x = THREE.MathUtils.lerp(rider.torsoPivot.rotation.x, targetTorsoX, k);
      rider.torsoPivot.rotation.z = THREE.MathUtils.lerp(rider.torsoPivot.rotation.z, targetTorsoZ, k);

      // Head looks into corners and stabilizes level against bike lean
      const targetHeadY = -this.steer * 0.34;
      const targetHeadZ = -this.leanAngle * 0.48;
      const targetHeadX = -0.26 - speedNorm * 0.14;
      rider.headPivot.rotation.y = THREE.MathUtils.lerp(rider.headPivot.rotation.y, targetHeadY, k);
      rider.headPivot.rotation.z = THREE.MathUtils.lerp(rider.headPivot.rotation.z, targetHeadZ, k);
      rider.headPivot.rotation.x = THREE.MathUtils.lerp(rider.headPivot.rotation.x, targetHeadX, k);

      // Plant left boot down on asphalt when stopped; lift back onto footpeg once rolling
      const footTarget = speedAbs < 1.3 ? 1 : 0;
      this.stopFootBlend = dt > 0 ? THREE.MathUtils.lerp(this.stopFootBlend, footTarget, damp(8, dt)) : footTarget;
      rider.leftHip.rotation.set(
        THREE.MathUtils.lerp(-0.98, -0.18, this.stopFootBlend),
        0,
        THREE.MathUtils.lerp(0.24, 0.36, this.stopFootBlend),
      );
      rider.leftKnee.rotation.set(
        THREE.MathUtils.lerp(1.38, 0.24, this.stopFootBlend),
        0,
        THREE.MathUtils.lerp(-0.12, -0.18, this.stopFootBlend),
      );
    }

    // Update world matrices once so nested steering wheel / handlebar grips & torso shoulders resolve cleanly
    this.group.updateMatrixWorld(true);

    if (needFirstPersonArms && arms) {
      arms.leftGripTarget.getWorldPosition(_armTo);
      cp.interiorGroup.worldToLocal(_armTo);
      aimUnitArm(arms.leftArmPivot, arms.leftShoulder, _armTo);

      arms.rightGripTarget.getWorldPosition(_armTo);
      cp.interiorGroup.worldToLocal(_armTo);
      aimUnitArm(arms.rightArmPivot, arms.rightShoulder, _armTo);
    }

    if (needMotoRider && rider && arms) {
      rider.leftShoulderMarker.getWorldPosition(_armFrom);
      rider.root.worldToLocal(_armFrom);
      arms.leftGripTarget.getWorldPosition(_armTo);
      rider.root.worldToLocal(_armTo);
      aimUnitArm(rider.leftArmPivot, _armFrom, _armTo);

      rider.rightShoulderMarker.getWorldPosition(_armFrom);
      rider.root.worldToLocal(_armFrom);
      arms.rightGripTarget.getWorldPosition(_armTo);
      rider.root.worldToLocal(_armTo);
      aimUnitArm(rider.rightArmPivot, _armFrom, _armTo);
    }
  }

  /** world positions of the rear wheels (for skids / smoke) */
  rearWheels(): Array<{ x: number; z: number }> {
    const fx = this.forwardX, fz = this.forwardZ;
    const sx = this.sideX, sz = this.sideZ;
    let idx = 0;
    for (const w of this.mesh.wheels) {
      if (!w.isFront && idx < this._rearWheels.length) {
        this._rearWheels[idx].x = this.x + fx * w.lz + sx * w.lx;
        this._rearWheels[idx].z = this.z + fz * w.lz + sz * w.lx;
        idx++;
      }
    }
    return this._rearWheels;
  }

  /** detach the car from the player */
  exit() {
    this.controlled = false;
    this.aiDriven = false;
    this.setCockpitView(false);
    this.justExitedAt = this.time;
    this.vx = 0; this.vz = 0; this.speed = 0; this.lat = 0;
    this.steer = 0;
    this.accelPitch = 0;
    this.prevSpeed = 0;
    if (this.mesh.leanGroup && !this.exploded) {
      this.leanAngle = PARKED_KICKSTAND_LEAN;
      this.mesh.leanGroup.rotation.z = this.leanAngle;
    }
  }

  /** entry: a small reverse nudge is applied by the caller */
  enter() {
    this.aiDriven = false;
    this.controlled = true;
    this.prevSpeed = this.speed;
    if (this.mesh.leanGroup) {
      this.leanAngle = 0;
      this.mesh.leanGroup.rotation.z = 0;
    }
    this.syncMotoRiderVisibility();
    this.updateDriverArmsAndRider(0, this.speedAbs);
  }

  /** apply damage; returns true when the car explodes */
  addDamage(amount: number): boolean {
    if (this.exploded) return false;
    this.health = Math.max(0, this.health - amount);
    const t = 1 - this.health / 100;
    this.mesh.bodyMat.color.copy(this.bodyColor).multiplyScalar(1 - t * 0.62);
    this.mesh.cabinMat.color.copy(this.cabinColor).multiplyScalar(1 - t * 0.72);
    if (this.health <= 0) {
      this.explode();
      return true;
    }
    return false;
  }

  /** explode — turns the car into a burnt-out wreck */
  explode() {
    if (this.exploded) return;
    this.exploded = true;
    this.health = 0;
    this.mesh.bodyMat.color.copy(this.bodyColor).multiplyScalar(0.38);
    this.mesh.cabinMat.color.copy(this.cabinColor).multiplyScalar(0.3);
    for (const m of this.mesh.taillightMats) m.emissiveIntensity = 0.1;
    if (this.mesh.lightBar) {
      this.mesh.lightBar.left.visible = false;
      this.mesh.lightBar.right.visible = false;
    }
    this.mesh.group.rotation.z = 0.045;
    this.speed = 0; this.vx = 0; this.vz = 0; this.lat = 0;
    this.controlled = false;
    this.aiDriven = false;
    this.setCockpitView(false);
  }

  /** hood position for engine smoke (world-ish, local) */
  getHoodWorld(): { x: number; z: number } {
    const fx = this.forwardX, fz = this.forwardZ;
    const nz = this.mesh.dims.noseZ * 0.9;
    this._hoodWorld.x = this.x + fx * nz;
    this._hoodWorld.z = this.z + fz * nz;
    return this._hoodWorld;
  }

  /** cheap idle animation for parked cars (police beacon + parked kickstand rest) */
  tickIdle(dt: number) {
    this.time += dt;
    if (this.exploded) return;
    if (this.mesh.leanGroup && !this.controlled && !this.aiDriven) {
      this.leanAngle = THREE.MathUtils.lerp(this.leanAngle, PARKED_KICKSTAND_LEAN, damp(6, dt));
      this.mesh.leanGroup.rotation.z = this.leanAngle;
    }
    if (this.mesh.lightBar) {
      const phase = Math.sin(this.time * 16);
      const active = Math.sin(this.time * 2.2) > 0;
      (this.mesh.lightBar.left.material as THREE.MeshStandardMaterial).emissiveIntensity = active && phase > 0 ? 2.6 : 0.25;
      (this.mesh.lightBar.right.material as THREE.MeshStandardMaterial).emissiveIntensity = active && phase <= 0 ? 2.6 : 0.25;
    }
  }

  /** distance to a point */
  distTo(px: number, pz: number) {
    const dx = this.x - px, dz = this.z - pz;
    return Math.sqrt(dx * dx + dz * dz);
  }
}
