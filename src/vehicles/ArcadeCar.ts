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

export class ArcadeCar {
  mesh: BuiltCar;
  group: THREE.Group;
  type: CarType;
  private profile: VehicleProfile;

  x = 0;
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
  justExitedAt = -10;
  /** force continuous siren light-bar flashing (AI police cars) */
  forceSiren = false;
  time = 0;
  impactImpulse = 0;
  braking = false;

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
    this.group.scale.setScalar(1.12);
    this.group.position.set(x, 0, z);
    this.group.rotation.y = heading;
    this.bodyColor.copy(this.mesh.bodyMat.color);
    this.cabinColor.copy(this.mesh.cabinMat.color);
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

  /** toe position of a wheel (world-space) — used for skids, smoke and smoke FX */
  wheelWorld(lx: number, lz: number): { x: number; z: number } {
    const fx = this.forwardX, fz = this.forwardZ;
    const sx = this.sideX, sz = this.sideZ;
    return { x: this.x + fx * lz + sx * lx, z: this.z + fz * lz + sz * lx };
  }

  /** two collision circles ahead/behind the center — physics + player blocking */
  get collisionCircles(): Array<{ x: number; z: number; r: number }> {
    const fx = this.forwardX, fz = this.forwardZ;
    const off = this.profile.collisionOffset;
    const r = this.profile.collisionRadius * 0.98;
    return [
      { x: this.x + fx * off, z: this.z + fz * off, r },
      { x: this.x - fx * off, z: this.z - fz * off, r },
    ];
  }

  /** average collision radius — traffic & player blocking */
  get bodyRadius(): number { return this.profile.collisionRadius; }

  update(dt: number, input: CarInput | null, info: CollisionInfo) {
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
    for (const dir of [1, -1]) {
      const cx = this.x + nfx * off * dir;
      const cz = this.z + nfz * off * dir;
      let pushX = 0, pushZ = 0;
      for (const b of info.colliders) {
        const nx = clamp(cx, b.minX, b.maxX);
        const nz = clamp(cz, b.minZ, b.maxZ);
        let dx = cx - nx, dz = cz - nz;
        let dist = Math.sqrt(dx * dx + dz * dz);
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

    // keep the car roughly level: no 3D tilt (arcade)
    this.speed = vF;
    this.lat = vL;
    this.drift = Math.abs(vL) > p.driftLatThreshold;
    this.drifting = this.drift || (!!input && !!input.handbrake && speedAbs > 6);

    this.group.position.set(this.x, 0, this.z);
    this.group.rotation.y = this.heading;

    // steer wheel visuals (front wheels only)
    const steerVis = this.steer * 0.42;
    for (const w of this.mesh.wheels) {
      if (w.isFront) w.group.rotation.y = steerVis;
    }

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

  /** world positions of the rear wheels (for skids / smoke) */
  rearWheels(): Array<{ x: number; z: number }> {
    return this.mesh.wheels
      .filter((w) => !w.isFront)
      .map((w) => this.wheelWorld(w.lx, w.lz));
  }

  /** detach the car from the player */
  exit() {
    this.controlled = false;
    this.justExitedAt = this.time;
    this.vx = 0; this.vz = 0; this.speed = 0; this.lat = 0;
    this.steer = 0;
  }

  /** entry: a small reverse nudge is applied by the caller */
  enter() {
    this.controlled = true;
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
  }

  /** hood position for engine smoke (world-ish, local) */
  getHoodWorld(): { x: number; z: number } {
    return this.wheelWorld(0, this.mesh.dims.noseZ * 0.9);
  }

  /** cheap idle animation for parked cars (police beacon) */
  tickIdle(dt: number) {
    this.time += dt;
    if (this.exploded) return;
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
