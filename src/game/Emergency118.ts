import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ArcadeCar, type CollisionInfo } from '../vehicles/ArcadeCar';
import type { City } from '../world/City';
import { CONFIG } from '../config';
import { angleDiff, clamp, damp, lerp, mulberry32 } from '../utils';
import { circleIntersectsColliderList, getColliderGrid } from '../world/colliderGrid';
import type { OrientedAABB } from '../world/orientedFrame';

export interface EmergencyCasualty {
  x: number;
  z: number;
  pos3: THREE.Vector3;
  isDead: boolean;
  isInjured: boolean;
  emsClaimed: boolean;
  emsAssessed: boolean;
  needsMedicalAttention: boolean;
  reviveByParamedic?: () => void;
}

const _pmGeo = new Map<string, THREE.BufferGeometry>();
const _pmMat = new Map<string, THREE.MeshStandardMaterial>();
function pmGeo(key: string, fn: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = _pmGeo.get(key);
  if (!g) { g = fn(); _pmGeo.set(key, g); }
  return g;
}
function pmMat(key: string, fn: () => THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  let m = _pmMat.get(key);
  if (!m) { m = fn(); _pmMat.set(key, m); }
  return m;
}

/** Articulated Italian 118 paramedic (high-vis orange/neon jacket, reflective bands, medkit, kneeling CPR pose). */
class Paramedic118 {
  group = new THREE.Group();
  x = 0;
  z = 0;
  heading = 0;
  baseGroundY = 0;
  active = false;
  state: 'walk_to_patient' | 'treat' | 'return_to_amb' = 'walk_to_patient';

  private bobT = 0;
  private time = 0;
  private kneelBlend = 0;
  private speed = 3.8;

  private pelvisPivot = new THREE.Group();
  private torsoPivot = new THREE.Group();
  private headPivot = new THREE.Group();
  private leftShoulder = new THREE.Group();
  private leftElbow = new THREE.Group();
  private rightShoulder = new THREE.Group();
  private rightElbow = new THREE.Group();
  private leftHip = new THREE.Group();
  private leftKnee = new THREE.Group();
  private rightHip = new THREE.Group();
  private rightKnee = new THREE.Group();

  constructor(variant: 0 | 1) {
    const jacketMat = pmMat('pm_jacket', () => new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.58, metalness: 0.05 }));
    const hiVisMat = pmMat('pm_hivis', () => new THREE.MeshStandardMaterial({
      color: 0xd9ff3b,
      emissive: 0x99cc18,
      emissiveIntensity: 0.22,
      roughness: 0.45,
    }));
    const pantsMat = pmMat('pm_pants', () => new THREE.MeshStandardMaterial({ color: 0x1b2b44, roughness: 0.8 }));
    const skinMat = pmMat(variant === 0 ? 'pm_skin0' : 'pm_skin1', () => new THREE.MeshStandardMaterial({
      color: variant === 0 ? 0xe0b28b : 0xc9926c,
      roughness: 0.56,
    }));
    const hairMat = pmMat(variant === 0 ? 'pm_hair0' : 'pm_hair1', () => new THREE.MeshStandardMaterial({
      color: variant === 0 ? 0x261d17 : 0x3b2c20,
      roughness: 0.84,
    }));
    const bootMat = pmMat('pm_boot', () => new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.68 }));
    const kitMat = pmMat('pm_kit', () => new THREE.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.35 }));
    const crossMat = pmMat('pm_cross', () => new THREE.MeshStandardMaterial({ color: 0xd92b2b, roughness: 0.4 }));

    const rig = new THREE.Group();
    rig.scale.set(0.72, 0.72, 0.72);
    this.group.add(rig);

    this.pelvisPivot.position.set(0, 1.0, 0);
    rig.add(this.pelvisPivot);

    const pelvis = new THREE.Mesh(pmGeo('pm_pelvis', () => new RoundedBoxGeometry(0.50, 0.2, 0.30, 2, 0.07)), pantsMat);
    pelvis.castShadow = true;
    this.pelvisPivot.add(pelvis);

    this.torsoPivot.position.set(0, 0.1, 0);
    this.pelvisPivot.add(this.torsoPivot);

    const torso = new THREE.Mesh(pmGeo('pm_torso', () => new RoundedBoxGeometry(0.56, 0.56, 0.33, 2, 0.1)), jacketMat);
    torso.position.y = 0.29;
    torso.castShadow = true;
    this.torsoPivot.add(torso);

    // Reflective 118 safety stripes
    const bandLower = new THREE.Mesh(pmGeo('pm_band', () => new RoundedBoxGeometry(0.58, 0.07, 0.35, 1, 0.015)), hiVisMat);
    bandLower.position.y = 0.16;
    const bandUpper = new THREE.Mesh(pmGeo('pm_band', () => new RoundedBoxGeometry(0.58, 0.07, 0.35, 1, 0.015)), hiVisMat);
    bandUpper.position.y = 0.42;
    this.torsoPivot.add(bandLower, bandUpper);

    // Head + hair
    this.headPivot.position.set(0, 0.68, 0.02);
    this.torsoPivot.add(this.headPivot);

    const head = new THREE.Mesh(pmGeo('pm_head', () => new THREE.SphereGeometry(0.21, 12, 10)), skinMat);
    head.position.y = 0.12;
    head.castShadow = true;
    this.headPivot.add(head);

    const hair = new THREE.Mesh(pmGeo('pm_hair', () => new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56)), hairMat);
    hair.position.set(0, 0.14, -0.02);
    this.headPivot.add(hair);

    // Arms + white/red 118 medical bag in right hand (variant 0)
    const upperArmGeo = pmGeo('pm_uarm', () => new THREE.CapsuleGeometry(0.08, 0.21, 4, 8));
    const foreArmGeo = pmGeo('pm_farm', () => new THREE.CapsuleGeometry(0.068, 0.19, 4, 8));
    const handGeo = pmGeo('pm_hand', () => new THREE.SphereGeometry(0.068, 8, 6));
    const buildArm = (shoulder: THREE.Group, elbow: THREE.Group, side: 1 | -1) => {
      shoulder.position.set(side * 0.34, 0.50, 0);
      this.torsoPivot.add(shoulder);
      const u = new THREE.Mesh(upperArmGeo, jacketMat);
      u.position.y = -0.14;
      u.castShadow = true;
      shoulder.add(u);
      elbow.position.set(0, -0.28, 0);
      shoulder.add(elbow);
      const f = new THREE.Mesh(foreArmGeo, jacketMat);
      f.position.y = -0.13;
      f.castShadow = true;
      elbow.add(f);
      const h = new THREE.Mesh(handGeo, skinMat);
      h.position.y = -0.26;
      elbow.add(h);
    };
    buildArm(this.leftShoulder, this.leftElbow, 1);
    buildArm(this.rightShoulder, this.rightElbow, -1);

    if (variant === 0) {
      const bag = new THREE.Group();
      bag.position.set(-0.04, -0.34, 0.05);
      const box = new THREE.Mesh(pmGeo('pm_bag', () => new RoundedBoxGeometry(0.14, 0.24, 0.32, 1, 0.025)), kitMat);
      const c1 = new THREE.Mesh(pmGeo('pm_c1', () => new THREE.BoxGeometry(0.15, 0.04, 0.12)), crossMat);
      const c2 = new THREE.Mesh(pmGeo('pm_c2', () => new THREE.BoxGeometry(0.15, 0.12, 0.04)), crossMat);
      bag.add(box, c1, c2);
      this.rightElbow.add(bag);
    }

    // Legs
    const thighGeo = pmGeo('pm_thigh', () => new THREE.CapsuleGeometry(0.105, 0.27, 4, 8));
    const calfGeo = pmGeo('pm_calf', () => new THREE.CylinderGeometry(0.088, 0.072, 0.33, 8));
    const bootGeo = pmGeo('pm_bootg', () => new RoundedBoxGeometry(0.135, 0.095, 0.25, 1, 0.025));
    const buildLeg = (hip: THREE.Group, knee: THREE.Group, side: 1 | -1) => {
      hip.position.set(side * 0.145, -0.06, 0);
      this.pelvisPivot.add(hip);
      const th = new THREE.Mesh(thighGeo, pantsMat);
      th.position.y = -0.19;
      th.castShadow = true;
      hip.add(th);
      knee.position.set(0, -0.40, 0);
      hip.add(knee);
      const cf = new THREE.Mesh(calfGeo, pantsMat);
      cf.position.y = -0.18;
      cf.castShadow = true;
      knee.add(cf);
      const bt = new THREE.Mesh(bootGeo, bootMat);
      bt.position.set(0, -0.39, 0.032);
      knee.add(bt);
    };
    buildLeg(this.leftHip, this.leftKnee, 1);
    buildLeg(this.rightHip, this.rightKnee, -1);

    this.group.visible = false;
  }

  deploy(x: number, z: number, groundY: number, heading: number) {
    this.x = x;
    this.z = z;
    this.baseGroundY = groundY;
    this.heading = heading;
    this.active = true;
    this.state = 'walk_to_patient';
    this.kneelBlend = 0;
    this.group.visible = true;
    this.group.position.set(x, groundY, z);
    this.group.rotation.y = heading;
  }

  stow() {
    this.active = false;
    this.group.visible = false;
  }

  moveToward(dt: number, tx: number, tz: number, groundY: number, colliders?: readonly OrientedAABB[]): boolean {
    this.time += dt;
    this.baseGroundY = groundY;
    const dx = tx - this.x;
    const dz = tz - this.z;
    const d = Math.hypot(dx, dz);
    const desired = Math.atan2(dx, dz);
    this.heading += angleDiff(desired, this.heading) * damp(10, dt);

    if (d <= 0.95) {
      this.kneelBlend = lerp(this.kneelBlend, 0, damp(8, dt));
      this.applyPose(dt, false);
      return true;
    }

    const step = Math.min(d, this.speed * dt);
    const nx = this.x + (dx / d) * step;
    const nz = this.z + (dz / d) * step;
    if (!colliders || !circleIntersectsColliderList(nx, nz, 0.45, colliders)) {
      this.x = nx;
      this.z = nz;
    } else if (!circleIntersectsColliderList(nx, this.z, 0.45, colliders)) {
      this.x = nx;
    } else if (!circleIntersectsColliderList(this.x, nz, 0.45, colliders)) {
      this.z = nz;
    }
    this.bobT += dt * 10.5;
    this.kneelBlend = lerp(this.kneelBlend, 0, damp(9, dt));
    this.applyPose(dt, true);
    return false;
  }

  treatPose(dt: number, patientX: number, patientZ: number, groundY: number) {
    this.time += dt;
    this.baseGroundY = groundY;
    const desired = Math.atan2(patientX - this.x, patientZ - this.z);
    this.heading += angleDiff(desired, this.heading) * damp(10, dt);
    this.kneelBlend = lerp(this.kneelBlend, 1, damp(8, dt));
    this.applyPose(dt, false);
  }

  private applyPose(dt: number, moving: boolean) {
    const k = damp(10, dt);
    const active = moving ? 1 : 0;
    const s = Math.sin(this.bobT);
    const c = Math.cos(this.bobT);
    const kn = this.kneelBlend;
    const cprPulse = Math.sin(this.time * 7.2) * 0.14 * kn;

    // Lower pelvis when kneeling beside patient
    this.pelvisPivot.position.y = lerp(this.pelvisPivot.position.y, lerp(1.0 + Math.abs(s) * 0.035 * active, 0.56, kn), k);

    this.leftHip.rotation.x = lerp(this.leftHip.rotation.x, lerp(-s * 0.48 * active, -1.25, kn), k);
    this.rightHip.rotation.x = lerp(this.rightHip.rotation.x, lerp(s * 0.48 * active, -0.45, kn), k);
    this.leftKnee.rotation.x = lerp(this.leftKnee.rotation.x, lerp((Math.max(0, c) * 0.6 + 0.05) * active, 1.38, kn), k);
    this.rightKnee.rotation.x = lerp(this.rightKnee.rotation.x, lerp((Math.max(0, -c) * 0.6 + 0.05) * active, 1.48, kn), k);

    this.torsoPivot.rotation.x = lerp(this.torsoPivot.rotation.x, lerp(0.05 * active, 0.58 + cprPulse * 0.5, kn), k);
    this.leftShoulder.rotation.x = lerp(this.leftShoulder.rotation.x, lerp(s * 0.42 * active, -1.05 + cprPulse, kn), k);
    this.rightShoulder.rotation.x = lerp(this.rightShoulder.rotation.x, lerp(-s * 0.42 * active, -1.05 + cprPulse, kn), k);
    this.leftElbow.rotation.x = lerp(this.leftElbow.rotation.x, lerp(-0.25, -0.22, kn), k);
    this.rightElbow.rotation.x = lerp(this.rightElbow.rotation.x, lerp(-0.25, -0.22, kn), k);

    this.group.position.set(this.x, this.baseGroundY, this.z);
    this.group.rotation.y = this.heading;
  }
}

type AmbulanceState = 'standby' | 'dispatching' | 'treating' | 'reboarding' | 'departing';

interface AmbulanceUnit {
  car: ArcadeCar;
  light: THREE.PointLight;
  paramedics: [Paramedic118, Paramedic118];
  state: AmbulanceState;
  target: EmergencyCasualty | null;
  treatTimer: number;
  departTarget: { x: number; z: number };
  departTimer: number;
  stuckT: number;
  reverseT: number;
  dispatchT: number;
}

export interface Emergency118Callbacks {
  onDispatched?: (target: EmergencyCasualty) => void;
  onRevived?: (target: EmergencyCasualty) => void;
  onAssessedFatal?: (target: EmergencyCasualty) => void;
}

/**
 * Pronto Soccorso 118 Director — dispatches Italian 118 ambulances to injured or killed
 * citizens anywhere in Catania (including pedestrian-only Piazza del Duomo & lower Via Etnea),
 * disembarks 2 articulated paramedics to treat/revive injured victims or assess fatalities,
 * then re-boards and departs cleanly.
 */
export class Emergency118 {
  private units: AmbulanceUnit[] = [];
  private scene: THREE.Scene | null = null;
  private city: City;
  private rng = mulberry32(118);
  private scanCd = 0;
  private callbacks: Emergency118Callbacks;

  constructor(city: City, callbacks: Emergency118Callbacks = {}) {
    this.city = city;
    this.callbacks = callbacks;
  }

  attach(scene: THREE.Scene) {
    if (this.scene === scene) return;
    this.scene = scene;

    // Single shared permanently-visible PointLight tracking the active 118 ambulance
    // (cuts PointLight shader loop count & guarantees zero shader recompiles on dispatch/standby).
    const sharedLight = new THREE.PointLight(0x2ea4ff, 0, 22, 1.8);
    sharedLight.position.set(0, -100, 0);
    sharedLight.visible = true;
    scene.add(sharedLight);

    for (let i = 0; i < CONFIG.emergency.maxAmbulances; i++) {
      const car = new ArcadeCar('ambulance', -20, -480 - i * 16, 0);
      car.group.visible = false;
      car.forceSiren = false;
      scene.add(car.group);

      const p0 = new Paramedic118(0);
      const p1 = new Paramedic118(1);
      scene.add(p0.group, p1.group);

      this.units.push({
        car,
        light: sharedLight,
        paramedics: [p0, p1],
        state: 'standby',
        target: null,
        treatTimer: 0,
        departTarget: { x: 0, z: 0 },
        departTimer: 0,
        stuckT: 0,
        reverseT: 0,
        dispatchT: 0,
      });
    }
  }

  private _activeCarsBuf: ArcadeCar[] = [];

  /** Active ambulances visible in the world (used for traffic yielding, hitscan, minimap) */
  get activeCars(): ArcadeCar[] {
    this._activeCarsBuf.length = 0;
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.state !== 'standby' && u.car.group.visible && !u.car.exploded) {
        this._activeCarsBuf.push(u.car);
      }
    }
    return this._activeCarsBuf;
  }

  /** True if at least one ambulance is actively driving with sirens */
  get sirenActive(): boolean {
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if ((u.state === 'dispatching' || u.state === 'treating') && !u.car.exploded && !u.car.controlled) {
        return true;
      }
    }
    return false;
  }

  update(
    dt: number,
    casualties: EmergencyCasualty[],
    info: CollisionInfo,
    getGroundY: (x: number, z: number, refY?: number) => number,
    focusX: number,
    focusZ: number,
  ) {
    this.scanCd = Math.max(0, this.scanCd - dt);

    // 1. Dispatch idle ambulances to unassessed casualties (prioritize injured over dead)
    if (this.scanCd <= 0) {
      this.scanCd = 0.75;
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (u.state !== 'standby') continue;
        const pick = this.pickBestCasualty(casualties, focusX, focusZ);
        if (!pick) break;
        this.dispatchUnit(u, pick, getGroundY);
      }
    }

    // 2. Tick every active 118 ambulance unit
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.state === 'standby') continue;

      const car = u.car;

      // If ambulance exploded or was hijacked by player, release target & return unit to standby once stowed
      if (car.exploded || car.controlled) {
        if (u.target) {
          u.target.emsClaimed = false;
          u.target = null;
        }
        u.paramedics[0].stow();
        u.paramedics[1].stow();
        u.light.intensity = 0;
        if (car.exploded) u.state = 'standby';
        continue;
      }

      // Flashing blue roof PointLight (world-space synced at scene root)
      const strobe = Math.sin(car.time * 22) > 0;
      u.light.position.set(car.x + car.forwardX * 0.8, car.y + 3.0, car.z + car.forwardZ * 0.8);
      u.light.intensity = u.state === 'departing' ? 0 : (strobe ? 16 : 6);
      u.light.color.setHex(strobe ? 0x29a3ff : 0xa8e4ff);
      car.forceSiren = u.state === 'dispatching' || u.state === 'treating';

      if (u.state === 'dispatching') {
        u.dispatchT += dt;
        const tgt = u.target;
        if (!tgt || tgt.emsAssessed || (u.dispatchT > 22 && Math.hypot(tgt.x - car.x, tgt.z - car.z) > 25)) {
          if (tgt && !tgt.emsAssessed) tgt.emsClaimed = false;
          u.target = null;
          this.beginDeparture(u, focusX, focusZ);
          continue;
        }

        const dx = tgt.x - car.x;
        const dz = tgt.z - car.z;
        const dist = Math.hypot(dx, dz);

        if (dist <= CONFIG.emergency.arriveDist) {
          // Stop safely beside casualty and disembark 2 paramedics
          const gy = getGroundY(car.x, car.z, car.y);
          car.update(dt, { throttle: car.speedAbs > 0.8 ? -1 : 0, steer: 0, handbrake: true }, info, gy, getGroundY);
          if (car.speedAbs < 1.6) {
            this.deployParamedics(u, tgt, getGroundY);
            u.state = 'treating';
            u.treatTimer = CONFIG.emergency.treatDuration;
          }
          continue;
        }

        this.driveToward(dt, u, tgt.x, tgt.z, dist, info, getGroundY);
      } else if (u.state === 'treating') {
        const gy = getGroundY(car.x, car.z, car.y);
        car.update(dt, { throttle: 0, steer: 0, handbrake: true }, info, gy, getGroundY);
        const tgt = u.target;
        if (!tgt) {
          u.state = 'reboarding';
          continue;
        }

        // Two paramedics walk to opposite sides of the casualty, then kneel and treat
        const angleBase = Math.atan2(car.x - tgt.x, car.z - tgt.z);
        let arrivedCount = 0;
        for (let pIdx = 0; pIdx < 2; pIdx++) {
          const pm = u.paramedics[pIdx];
          const sideAng = angleBase + (pIdx === 0 ? 0.65 : -0.65);
          const standX = tgt.x + Math.sin(sideAng) * 1.15;
          const standZ = tgt.z + Math.cos(sideAng) * 1.15;
          const pGy = getGroundY(pm.x, pm.z, pm.baseGroundY);
          if (pm.state === 'walk_to_patient') {
            const reached = pm.moveToward(dt, standX, standZ, pGy, info.colliders);
            if (reached) pm.state = 'treat';
          } else {
            pm.treatPose(dt, tgt.x, tgt.z, pGy);
            arrivedCount++;
          }
        }

        if (arrivedCount === 2) {
          u.treatTimer -= dt;
          if (u.treatTimer <= 0) {
            if (tgt.isInjured && tgt.reviveByParamedic) {
              tgt.reviveByParamedic();
              this.callbacks.onRevived?.(tgt);
            } else {
              tgt.emsAssessed = true;
              tgt.emsClaimed = false;
              this.callbacks.onAssessedFatal?.(tgt);
            }

            // Look for another nearby unassessed casualty within 18m before reboarding
            const nextNearby = this.findNearbyCasualty(casualties, tgt.x, tgt.z, 18);
            if (nextNearby) {
              nextNearby.emsClaimed = true;
              u.target = nextNearby;
              u.treatTimer = CONFIG.emergency.treatDuration;
              u.paramedics[0].state = 'walk_to_patient';
              u.paramedics[1].state = 'walk_to_patient';
            } else {
              u.target = null;
              u.state = 'reboarding';
              u.paramedics[0].state = 'return_to_amb';
              u.paramedics[1].state = 'return_to_amb';
            }
          }
        }
      } else if (u.state === 'reboarding') {
        const gy = getGroundY(car.x, car.z, car.y);
        car.update(dt, { throttle: 0, steer: 0, handbrake: true }, info, gy, getGroundY);
        const rearX = car.x - car.forwardX * 2.8;
        const rearZ = car.z - car.forwardZ * 2.8;
        let stowedCount = 0;
        for (let pIdx = 0; pIdx < 2; pIdx++) {
          const pm = u.paramedics[pIdx];
          if (!pm.active) { stowedCount++; continue; }
          const pGy = getGroundY(pm.x, pm.z, pm.baseGroundY);
          const back = pm.moveToward(dt, rearX + car.sideX * (pIdx === 0 ? 0.55 : -0.55), rearZ + car.sideZ * (pIdx === 0 ? 0.55 : -0.55), pGy, info.colliders);
          if (back) {
            pm.stow();
            stowedCount++;
          }
        }
        if (stowedCount === 2) {
          this.beginDeparture(u, focusX, focusZ);
        }
      } else if (u.state === 'departing') {
        u.departTimer -= dt;
        const dx = u.departTarget.x - car.x;
        const dz = u.departTarget.z - car.z;
        const dist = Math.hypot(dx, dz);
        const distFromFocus = Math.hypot(car.x - focusX, car.z - focusZ);
        if (dist < 10 || distFromFocus > 145 || u.departTimer <= 0) {
          car.group.visible = false;
          car.forceSiren = false;
          u.light.intensity = 0;
          u.state = 'standby';
          continue;
        }
        this.driveToward(dt, u, u.departTarget.x, u.departTarget.z, dist, info, getGroundY);
      }
    }
  }

  private pickBestCasualty(casualties: EmergencyCasualty[], focusX: number, focusZ: number): EmergencyCasualty | null {
    let best: EmergencyCasualty | null = null;
    let bestScore = Infinity;
    for (let i = 0; i < casualties.length; i++) {
      const c = casualties[i];
      if (!c.needsMedicalAttention || c.emsClaimed) continue;
      const d = Math.hypot(c.x - focusX, c.z - focusZ);
      if (d > 220) continue; // dispatch within active city zone
      // Injured living citizens always receive strong triage priority over already-deceased victims
      const score = d - (c.isInjured ? 180 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return best;
  }

  private findNearbyCasualty(casualties: EmergencyCasualty[], x: number, z: number, radius: number): EmergencyCasualty | null {
    let best: EmergencyCasualty | null = null;
    let bestD = radius;
    for (let i = 0; i < casualties.length; i++) {
      const c = casualties[i];
      if (!c.needsMedicalAttention || c.emsClaimed) continue;
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }

  private dispatchUnit(
    u: AmbulanceUnit,
    target: EmergencyCasualty,
    getGroundY: (x: number, z: number, refY?: number) => number,
  ) {
    target.emsClaimed = true;
    u.target = target;
    u.state = 'dispatching';
    u.stuckT = 0;
    u.reverseT = 0;
    u.dispatchT = 0;

    // Pick a clean spawn point ~75..105m away on a road (never inside a building)
    const spawn = this.findSpawnPoint(target.x, target.z);
    const gy = getGroundY(spawn.x, spawn.z);
    const heading = Math.atan2(target.x - spawn.x, target.z - spawn.z);
    u.car.reset(spawn.x, spawn.z, heading, gy);
    u.car.aiDriven = true;
    u.car.forceSiren = true;
    u.car.group.visible = true;
    this.callbacks.onDispatched?.(target);
  }

  private deployParamedics(
    u: AmbulanceUnit,
    target: EmergencyCasualty,
    getGroundY: (x: number, z: number, refY?: number) => number,
  ) {
    const car = u.car;
    for (let k = 0; k < 2; k++) {
      const side = k === 0 ? 1 : -1;
      const px = car.x - car.forwardX * 2.5 + car.sideX * side * 1.15;
      const pz = car.z - car.forwardZ * 2.5 + car.sideZ * side * 1.15;
      const gy = getGroundY(px, pz, car.y);
      const heading = Math.atan2(target.x - px, target.z - pz);
      u.paramedics[k].deploy(px, pz, gy, heading);
    }
  }

  private beginDeparture(u: AmbulanceUnit, focusX: number, focusZ: number) {
    u.state = 'departing';
    u.departTimer = 16;
    const ang = this.rng() * Math.PI * 2;
    u.departTarget.x = clamp(focusX + Math.cos(ang) * 140, this.city.bounds.xMin + 14, this.city.bounds.xMax - 14);
    u.departTarget.z = clamp(focusZ + Math.sin(ang) * 140, this.city.bounds.zMin + 14, this.city.bounds.zMax - 14);
  }

  private findSpawnPoint(tx: number, tz: number): { x: number; z: number } {
    const B = this.city.bounds;
    const ns = this.city.roadCentersNS;
    const ew = this.city.roadCentersEW;
    for (let tries = 0; tries < 18; tries++) {
      const ang = this.rng() * Math.PI * 2;
      const dist = 68 + this.rng() * 40;
      let sx = clamp(tx + Math.cos(ang) * dist, B.xMin + 12, B.xMax - 12);
      let sz = clamp(tz + Math.sin(ang) * dist, B.zMin + 12, B.zMax - 12);
      // Snap toward nearest road axis when convenient
      if (tries < 12 && ns.length > 0 && ew.length > 0) {
        if (tries % 2 === 0) {
          let bestX = ns[0], bestD = Infinity;
          for (const rx of ns) { const d = Math.abs(rx - sx); if (d < bestD) { bestD = d; bestX = rx; } }
          if (bestD < 35) sx = bestX;
        } else {
          let bestZ = ew[0], bestD = Infinity;
          for (const rz of ew) { const d = Math.abs(rz - sz); if (d < bestD) { bestD = d; bestZ = rz; } }
          if (bestD < 35) sz = bestZ;
        }
      }
      if (!this.collidesBuilding(sx, sz, 2.4)) {
        return { x: sx, z: sz };
      }
    }
    return {
      x: clamp(tx + 55, B.xMin + 14, B.xMax - 14),
      z: clamp(tz, B.zMin + 14, B.zMax - 14),
    };
  }

  private collidesBuilding(x: number, z: number, r: number): boolean {
    return circleIntersectsColliderList(x, z, r, this.city.colliders);
  }

  /** Smooth obstacle-avoiding emergency driving (allowed in pedestrian zones!) */
  private driveToward(
    dt: number,
    u: AmbulanceUnit,
    tx: number,
    tz: number,
    dist: number,
    info: CollisionInfo,
    getGroundY: (x: number, z: number, refY?: number) => number,
  ) {
    const car = u.car;
    const spd = car.speedAbs;

    if (spd < 1.3 && dist > CONFIG.emergency.arriveDist + 1) {
      u.stuckT += dt;
      if (u.stuckT > 1.35) {
        u.reverseT = 1.05;
        u.stuckT = 0;
      }
    } else {
      u.stuckT = Math.max(0, u.stuckT - dt * 0.6);
    }

    const desired = Math.atan2(tx - car.x, tz - car.z);
    let err = angleDiff(desired, car.heading);

    // 5-ray spatial building avoidance feelers (does NOT reject pedestrian zones!)
    const h = car.heading;
    const feelDist = clamp(9 + spd * 0.42, 9, 20);
    const colGrid = getColliderGrid(info.colliders);
    const hitF = colGrid.raycastXZ(car.x, car.z, Math.sin(h), Math.cos(h), feelDist);
    const hitL1 = colGrid.raycastXZ(car.x, car.z, Math.sin(h + 0.46), Math.cos(h + 0.46), feelDist);
    const hitR1 = colGrid.raycastXZ(car.x, car.z, Math.sin(h - 0.46), Math.cos(h - 0.46), feelDist);
    const hitL2 = colGrid.raycastXZ(car.x, car.z, Math.sin(h + 0.92), Math.cos(h + 0.92), feelDist * 0.85);
    const hitR2 = colGrid.raycastXZ(car.x, car.z, Math.sin(h - 0.92), Math.cos(h - 0.92), feelDist * 0.85);

    const clrF = hitF ?? feelDist;
    const clrL = (hitL1 ?? feelDist) * 0.65 + (hitL2 ?? feelDist * 0.85) * 0.35;
    const clrR = (hitR1 ?? feelDist) * 0.65 + (hitR2 ?? feelDist * 0.85) * 0.35;
    let obstacleSlow = false;
    if (hitF !== null && clrF < feelDist * 0.92) {
      const urgency = 1 - clrF / feelDist;
      if (clrL > clrR + 1.0) err += (0.85 + urgency * 0.95);
      else if (clrR > clrL + 1.0) err -= (0.85 + urgency * 0.95);
      else err += 1.05;
      if (clrF < 7.0 && spd > 9) obstacleSlow = true;
      if (clrF < 4.5 && clrL < 5.5 && clrR < 5.5 && u.reverseT <= 0) {
        u.reverseT = 0.95;
      }
    }

    let steer = clamp(err * 2.5, -1, 1);
    let throttle = dist < 16 ? 0.54 : 0.90;
    const handbrake = false;

    if (u.reverseT > 0) {
      u.reverseT -= dt;
      throttle = -0.85;
      steer = -steer;
    } else if (obstacleSlow) {
      throttle = 0.25;
    } else if (Math.abs(err) > 0.95 && spd > 10) {
      throttle = 0.25;
    } else if (dist < 13 && spd > 8) {
      throttle = -0.45;
    }

    const gy = getGroundY(car.x, car.z, car.y);
    car.update(dt, { throttle, steer, handbrake }, info, gy, getGroundY);
  }
}
