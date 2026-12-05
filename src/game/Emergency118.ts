import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ArcadeCar, type CollisionInfo } from '../vehicles/ArcadeCar';
import type { City } from '../world/City';
import { CONFIG } from '../config';
import { angleDiff, clamp, damp, lerp, mulberry32 } from '../utils';
import { circleIntersectsColliderList, getCircleGrid, type SpatialCircle } from '../world/colliderGrid';
import type { OrientedAABB } from '../world/orientedFrame';
import { isPointInSea } from '../world/cataniaCoastline';
import {
  STADIO_VEHICLE_PORTALS,
  computeVehicleAvoidance,
  findNearestClearPoint,
  findNearestRoadClearPoint,
  isInsideStadioBowl,
  isInsideStadioComplex,
  isSegmentClear,
  pickBestStadioPortal,
  planEmergencyRoute,
  sampleObstacleFeelers,
  type ObstacleVehicleLike,
  type RouteWaypoint,
} from './emergencyRouting';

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
  setCarryPosition?: (x: number, y: number, z: number, heading: number) => void;
  dropFromCarry?: (groundY: number) => void;
  finishLoadedByParamedic?: () => void;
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

/** Articulated Italian 118 paramedic (high-vis orange/neon jacket, reflective bands, medkit, CPR & body-carry poses). */
class Paramedic118 {
  group = new THREE.Group();
  x = 0;
  z = 0;
  heading = 0;
  baseGroundY = 0;
  active = false;
  state: 'walk_to_patient' | 'treat' | 'carry_body' | 'return_to_amb' = 'walk_to_patient';

  private bobT = 0;
  private time = 0;
  private kneelBlend = 0;
  private carryBlend = 0;
  private speed = 4.1;
  private waypoints: RouteWaypoint[] = [];
  private wpIdx = 0;
  private replanCd = 0;
  private stuckT = 0;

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
    this.carryBlend = 0;
    this.waypoints = [];
    this.wpIdx = 0;
    this.replanCd = 0;
    this.stuckT = 0;
    this.group.visible = true;
    this.group.position.set(x, groundY, z);
    this.group.rotation.y = heading;
  }

  clearPath() {
    this.waypoints = [];
    this.wpIdx = 0;
    this.replanCd = 0;
    this.stuckT = 0;
  }

  stow() {
    this.active = false;
    this.group.visible = false;
    this.waypoints = [];
    this.wpIdx = 0;
  }

  moveToward(
    dt: number,
    tx: number,
    tz: number,
    groundY: number,
    colliders?: readonly OrientedAABB[],
    carrying = false,
    circles?: readonly SpatialCircle[],
  ): boolean {
    this.time += dt;
    this.baseGroundY = groundY;
    this.replanCd = Math.max(0, this.replanCd - dt);

    const directDx = tx - this.x;
    const directDz = tz - this.z;
    const directD = Math.hypot(directDx, directDz);
    const arriveRadius = carrying ? 1.15 : 0.95;

    if (directD <= arriveRadius) {
      this.kneelBlend = lerp(this.kneelBlend, 0, damp(8, dt));
      this.carryBlend = lerp(this.carryBlend, carrying ? 1 : 0, damp(9, dt));
      this.applyPose(dt, false);
      return true;
    }

    // Advance along planned local foot waypoints if active
    let gx = tx;
    let gz = tz;
    if (this.waypoints.length > 0 && this.wpIdx < this.waypoints.length) {
      while (this.wpIdx < this.waypoints.length - 1) {
        const wp = this.waypoints[this.wpIdx];
        if (Math.hypot(wp.x - this.x, wp.z - this.z) < 1.35) this.wpIdx++;
        else break;
      }
      gx = this.waypoints[this.wpIdx].x;
      gz = this.waypoints[this.wpIdx].z;
    }

    const dx = gx - this.x;
    const dz = gz - this.z;
    const d = Math.hypot(dx, dz) || 1;
    const desired = Math.atan2(dx, dz);
    this.heading += angleDiff(desired, this.heading) * damp(10, dt);

    const moveSpeed = carrying ? this.speed * 0.78 : this.speed;
    const step = Math.min(d, moveSpeed * dt);
    const nx = this.x + (dx / d) * step;
    const nz = this.z + (dz / d) * step;
    const cirGrid = circles && circles.length > 0 ? getCircleGrid(circles) : null;
    const hitObs = (px: number, pz: number, rad = 0.44) =>
      (!!colliders && circleIntersectsColliderList(px, pz, rad, colliders)) ||
      (!!cirGrid && cirGrid.intersectsCircle(px, pz, rad));
    let moved = false;

    if (!hitObs(nx, nz)) {
      this.x = nx;
      this.z = nz;
      moved = true;
    } else if (!hitObs(nx, this.z)) {
      this.x = nx;
      moved = true;
    } else if (!hitObs(this.x, nz)) {
      this.z = nz;
      moved = true;
    }

    if (moved) {
      this.stuckT = Math.max(0, this.stuckT - dt * 1.5);
    } else {
      this.stuckT += dt;
      if (colliders && this.replanCd <= 0) {
        this.waypoints = planEmergencyRoute(this.x, this.z, tx, tz, {
          colliders,
          circles,
          clearance: 0.55,
          cellSize: 2.5,
          allowStadiumPortals: true,
        });
        this.wpIdx = 0;
        this.replanCd = 1.6;
      }
      if (this.stuckT > 2.0) {
        // Gentle lateral sidestep if blocked by a tiny corner or post
        const perpX = -dz / d;
        const perpZ = dx / d;
        const sidex = this.x + perpX * moveSpeed * dt;
        const sidez = this.z + perpZ * moveSpeed * dt;
        if (!hitObs(sidex, sidez, 0.42)) {
          this.x = sidex;
          this.z = sidez;
        }
      }
    }

    this.bobT += dt * (carrying ? 8.2 : 10.5);
    this.kneelBlend = lerp(this.kneelBlend, 0, damp(9, dt));
    this.carryBlend = lerp(this.carryBlend, carrying ? 1 : 0, damp(9, dt));
    this.applyPose(dt, true);
    return false;
  }

  treatPose(dt: number, patientX: number, patientZ: number, groundY: number) {
    this.time += dt;
    this.baseGroundY = groundY;
    const desired = Math.atan2(patientX - this.x, patientZ - this.z);
    this.heading += angleDiff(desired, this.heading) * damp(10, dt);
    this.kneelBlend = lerp(this.kneelBlend, 1, damp(8, dt));
    this.carryBlend = lerp(this.carryBlend, 0, damp(8, dt));
    this.applyPose(dt, false);
  }

  private applyPose(dt: number, moving: boolean) {
    const k = damp(10, dt);
    const active = moving ? 1 : 0;
    const s = Math.sin(this.bobT);
    const c = Math.cos(this.bobT);
    const kn = this.kneelBlend;
    const cr = this.carryBlend;
    const cprPulse = Math.sin(this.time * 7.2) * 0.14 * kn;

    // Lower pelvis when kneeling beside patient
    this.pelvisPivot.position.y = lerp(this.pelvisPivot.position.y, lerp(1.0 + Math.abs(s) * 0.035 * active, 0.56, kn), k);

    this.leftHip.rotation.x = lerp(this.leftHip.rotation.x, lerp(-s * 0.48 * active, -1.25, kn), k);
    this.rightHip.rotation.x = lerp(this.rightHip.rotation.x, lerp(s * 0.48 * active, -0.45, kn), k);
    this.leftKnee.rotation.x = lerp(this.leftKnee.rotation.x, lerp((Math.max(0, c) * 0.6 + 0.05) * active, 1.38, kn), k);
    this.rightKnee.rotation.x = lerp(this.rightKnee.rotation.x, lerp((Math.max(0, -c) * 0.6 + 0.05) * active, 1.48, kn), k);

    const torsoWalk = lerp(0.05 * active, 0.16, cr);
    this.torsoPivot.rotation.x = lerp(this.torsoPivot.rotation.x, lerp(torsoWalk, 0.58 + cprPulse * 0.5, kn), k);

    const walkArmL = lerp(s * 0.42 * active, -0.58, cr);
    const walkArmR = lerp(-s * 0.42 * active, -0.58, cr);
    const walkElbow = lerp(-0.25, -0.92, cr);
    this.leftShoulder.rotation.x = lerp(this.leftShoulder.rotation.x, lerp(walkArmL, -1.05 + cprPulse, kn), k);
    this.rightShoulder.rotation.x = lerp(this.rightShoulder.rotation.x, lerp(walkArmR, -1.05 + cprPulse, kn), k);
    this.leftElbow.rotation.x = lerp(this.leftElbow.rotation.x, lerp(walkElbow, -0.22, kn), k);
    this.rightElbow.rotation.x = lerp(this.rightElbow.rotation.x, lerp(walkElbow, -0.22, kn), k);

    this.group.position.set(this.x, this.baseGroundY, this.z);
    this.group.rotation.y = this.heading;
  }
}

type AmbulanceState = 'standby' | 'dispatching' | 'treating' | 'carrying' | 'reboarding' | 'departing';

interface AmbulanceUnit {
  car: ArcadeCar;
  light: THREE.PointLight;
  paramedics: [Paramedic118, Paramedic118];
  state: AmbulanceState;
  target: EmergencyCasualty | null;
  treatTimer: number;
  treatWalkTimer: number;
  carryTimer: number;
  reboardTimer: number;
  departTarget: { x: number; z: number };
  departTimer: number;
  stuckT: number;
  reverseT: number;
  reverseSteer: number;
  dispatchT: number;
  waypoints: RouteWaypoint[];
  wpIdx: number;
  replanCd: number;
  progressT: number;
  lastProgressX: number;
  lastProgressZ: number;
  unstickAttempts: number;
}

export interface Emergency118Callbacks {
  onDispatched?: (target: EmergencyCasualty) => void;
  onRevived?: (target: EmergencyCasualty) => void;
  onBodyLoaded?: (target: EmergencyCasualty) => void;
  onAssessedFatal?: (target: EmergencyCasualty) => void;
}

export interface EmergencyResponderRef {
  x: number;
  z: number;
  radius: number;
}

/**
 * Pronto Soccorso 118 Director — dispatches Italian 118 ambulances with A* road/obstacle
 * routing (including direct access onto the Stadio Angelo Massimino pitch via the North/South
 * tunnels), vehicle avoidance, and articulated paramedics who revive injured citizens on-site
 * and carry/load deceased bodies into the ambulance before departing cleanly.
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
        treatWalkTimer: 0,
        carryTimer: 0,
        reboardTimer: 0,
        departTarget: { x: 0, z: 0 },
        departTimer: 0,
        stuckT: 0,
        reverseT: 0,
        reverseSteer: 0,
        dispatchT: 0,
        waypoints: [],
        wpIdx: 0,
        replanCd: 0,
        progressT: 0,
        lastProgressX: 0,
        lastProgressZ: 0,
        unstickAttempts: 0,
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

  /** Zero-GC helper exposing active ambulance & paramedic positions so curious crowds step back. */
  fillResponderRefs(out: EmergencyResponderRef[]) {
    out.length = 0;
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.state === 'standby' || u.car.exploded || !u.car.group.visible) continue;
      out.push({ x: u.car.x, z: u.car.z, radius: 3.4 });
      for (let p = 0; p < 2; p++) {
        const pm = u.paramedics[p];
        if (pm.active) {
          out.push({ x: pm.x, z: pm.z, radius: 1.35 });
        }
      }
    }
  }

  /** True if at least one ambulance is actively driving with sirens */
  get sirenActive(): boolean {
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (
        (u.state === 'dispatching' || u.state === 'treating' || u.state === 'carrying') &&
        !u.car.exploded &&
        !u.car.controlled
      ) {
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
    otherVehicles: readonly ObstacleVehicleLike[] = [],
  ) {
    this.scanCd = Math.max(0, this.scanCd - dt);

    // 1. Dispatch idle ambulances to unassessed casualties (prioritize injured over dead)
    if (this.scanCd <= 0) {
      this.scanCd = 0.75;
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (u.state !== 'standby' || u.car.controlled) continue;
        const pick = this.pickBestCasualty(casualties, focusX, focusZ);
        if (!pick) break;
        this.dispatchUnit(u, pick, info, getGroundY);
      }
    }

    // 2. Tick every active 118 ambulance unit
    let lightOwnerAssigned = false;
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.state === 'standby') continue;

      const car = u.car;

      // If ambulance exploded or was hijacked by player, release target (drop carried body!), stow paramedics & reset to standby
      if (car.exploded || car.controlled) {
        if (u.target) {
          if (u.state === 'carrying') {
            const dropY = getGroundY(u.target.x, u.target.z, car.y);
            u.target.dropFromCarry?.(dropY);
          }
          u.target.emsClaimed = false;
          u.target = null;
        }
        u.paramedics[0].stow();
        u.paramedics[1].stow();
        u.state = 'standby';
        u.light.intensity = 0;
        car.forceSiren = false;
        continue;
      }

      // Flashing blue roof PointLight (synced to primary active ambulance)
      const sirenOn = u.state === 'dispatching' || u.state === 'treating' || u.state === 'carrying';
      car.forceSiren = sirenOn;
      if (!lightOwnerAssigned && sirenOn) {
        lightOwnerAssigned = true;
        const strobe = Math.sin(car.time * 22) > 0;
        u.light.position.set(car.x + car.forwardX * 0.8, car.y + 3.0, car.z + car.forwardZ * 0.8);
        u.light.intensity = strobe ? 16 : 6;
        u.light.color.setHex(strobe ? 0x29a3ff : 0xa8e4ff);
      }

      if (u.state === 'dispatching') {
        u.dispatchT += dt;
        const tgt = u.target;
        if (!tgt || tgt.emsAssessed || (u.dispatchT > 65 && Math.hypot(tgt.x - car.x, tgt.z - car.z) > 30)) {
          if (tgt && !tgt.emsAssessed) tgt.emsClaimed = false;
          u.target = null;
          this.beginDeparture(u, focusX, focusZ, info);
          continue;
        }

        const dx = tgt.x - car.x;
        const dz = tgt.z - car.z;
        const dist = Math.hypot(dx, dz);

        // Only disembark once on the same side of the stadium wall AND NOT separated from the patient by a building wall!
        const sameBowlSide = isInsideStadioBowl(car.x, car.z) === isInsideStadioBowl(tgt.x, tgt.z);
        const clearToPatient =
          dist <= CONFIG.emergency.arriveDist + 1.4 &&
          (dist <= 5.5 || isSegmentClear(car.x, car.z, tgt.x, tgt.z, info.colliders, 0.7));
        if (sameBowlSide && clearToPatient) {
          const gy = getGroundY(car.x, car.z, car.y);
          car.update(dt, { throttle: car.speedAbs > 0.8 ? -1 : 0, steer: 0, handbrake: true }, info, gy, getGroundY);
          if (car.speedAbs < 1.8) {
            this.deployParamedics(u, tgt, info.colliders, getGroundY);
            u.state = 'treating';
            u.treatTimer = CONFIG.emergency.treatDuration;
          }
          continue;
        }

        this.driveAlongRoute(dt, u, tgt.x, tgt.z, dist, info, getGroundY, otherVehicles);
      } else if (u.state === 'treating') {
        const gy = getGroundY(car.x, car.z, car.y);
        car.update(dt, { throttle: 0, steer: 0, handbrake: true }, info, gy, getGroundY);
        const tgt = u.target;
        if (!tgt) {
          u.state = 'reboarding';
          continue;
        }

        // Two paramedics walk around any obstacles to opposite sides of the casualty, then kneel and treat
        u.treatWalkTimer += dt;
        const angleBase = Math.atan2(car.x - tgt.x, car.z - tgt.z);
        let arrivedCount = 0;
        const cityCircles = info.circles ?? this.city.circles;
        for (let pIdx = 0; pIdx < 2; pIdx++) {
          const pm = u.paramedics[pIdx];
          const sideAng = angleBase + (pIdx === 0 ? 0.65 : -0.65);
          const rawStandX = tgt.x + Math.sin(sideAng) * 1.15;
          const rawStandZ = tgt.z + Math.cos(sideAng) * 1.15;
          const clearSpot = findNearestClearPoint(rawStandX, rawStandZ, info.colliders, 0.5, 4.0, cityCircles);
          const standX = clearSpot.x;
          const standZ = clearSpot.z;
          const pGy = getGroundY(pm.x, pm.z, pm.baseGroundY);
          if (pm.state === 'walk_to_patient') {
            const reached = pm.moveToward(dt, standX, standZ, pGy, info.colliders, false, cityCircles);
            if (reached || u.treatWalkTimer > 12.0) pm.state = 'treat';
          } else {
            pm.treatPose(dt, tgt.x, tgt.z, pGy);
            arrivedCount++;
          }
        }

        if (arrivedCount === 2) {
          u.treatTimer -= dt;
          if (u.treatTimer <= 0) {
            if (tgt.isInjured && tgt.reviveByParamedic) {
              // Revive injured citizen on-site
              tgt.reviveByParamedic();
              this.callbacks.onRevived?.(tgt);
              this.pickNextOrReboard(u, casualties, tgt.x, tgt.z);
            } else if (tgt.setCarryPosition && tgt.finishLoadedByParamedic) {
              // Dead body: both paramedics lift and carry the body to the rear ambulance doors!
              u.state = 'carrying';
              u.carryTimer = 14.0;
              u.paramedics[0].state = 'carry_body';
              u.paramedics[1].state = 'carry_body';
              u.paramedics[0].clearPath();
              u.paramedics[1].clearPath();
            } else {
              tgt.emsAssessed = true;
              tgt.emsClaimed = false;
              this.callbacks.onAssessedFatal?.(tgt);
              this.pickNextOrReboard(u, casualties, tgt.x, tgt.z);
            }
          }
        }
      } else if (u.state === 'carrying') {
        const gy = getGroundY(car.x, car.z, car.y);
        car.update(dt, { throttle: 0, steer: 0, handbrake: true }, info, gy, getGroundY);
        const tgt = u.target;
        if (!tgt) {
          u.state = 'reboarding';
          continue;
        }

        u.carryTimer -= dt;
        const rearX = car.x - car.forwardX * 3.0;
        const rearZ = car.z - car.forwardZ * 3.0;
        const cityCircles = info.circles ?? this.city.circles;
        let arrivedCount = 0;
        for (let pIdx = 0; pIdx < 2; pIdx++) {
          const pm = u.paramedics[pIdx];
          const sideOff = pIdx === 0 ? 0.62 : -0.62;
          const destX = rearX + car.sideX * sideOff;
          const destZ = rearZ + car.sideZ * sideOff;
          const pGy = getGroundY(pm.x, pm.z, pm.baseGroundY);
          const reached = pm.moveToward(dt, destX, destZ, pGy, info.colliders, true, cityCircles);
          if (reached) arrivedCount++;
        }

        // Smoothly carry the corpse horizontally between the two paramedics
        const p0 = u.paramedics[0];
        const p1 = u.paramedics[1];
        const midX = (p0.x + p1.x) * 0.5;
        const midZ = (p0.z + p1.z) * 0.5;
        const midY = getGroundY(midX, midZ, gy);
        const carryHeading = Math.atan2(rearX - midX, rearZ - midZ);
        tgt.setCarryPosition?.(midX, midY, midZ, carryHeading);

        if (arrivedCount === 2 || u.carryTimer <= 0) {
          tgt.finishLoadedByParamedic?.();
          this.callbacks.onBodyLoaded?.(tgt);
          this.callbacks.onAssessedFatal?.(tgt);
          this.pickNextOrReboard(u, casualties, rearX, rearZ);
        }
      } else if (u.state === 'reboarding') {
        const gy = getGroundY(car.x, car.z, car.y);
        car.update(dt, { throttle: 0, steer: 0, handbrake: true }, info, gy, getGroundY);
        u.reboardTimer += dt;
        const rearX = car.x - car.forwardX * 2.8;
        const rearZ = car.z - car.forwardZ * 2.8;
        const cityCircles = info.circles ?? this.city.circles;
        let stowedCount = 0;
        for (let pIdx = 0; pIdx < 2; pIdx++) {
          const pm = u.paramedics[pIdx];
          if (!pm.active) { stowedCount++; continue; }
          const pGy = getGroundY(pm.x, pm.z, pm.baseGroundY);
          const back = pm.moveToward(
            dt,
            rearX + car.sideX * (pIdx === 0 ? 0.55 : -0.55),
            rearZ + car.sideZ * (pIdx === 0 ? 0.55 : -0.55),
            pGy,
            info.colliders,
            false,
            cityCircles,
          );
          if (back || u.reboardTimer > 12.0) {
            pm.stow();
            stowedCount++;
          }
        }
        if (stowedCount === 2) {
          u.reboardTimer = 0;
          u.treatWalkTimer = 0;
          this.beginDeparture(u, focusX, focusZ, info);
        }
      } else if (u.state === 'departing') {
        u.departTimer -= dt;
        const dx = u.departTarget.x - car.x;
        const dz = u.departTarget.z - car.z;
        const dist = Math.hypot(dx, dz);
        const distFromFocus = Math.hypot(car.x - focusX, car.z - focusZ);
        if ((dist < 12 && !isInsideStadioComplex(car.x, car.z)) || (distFromFocus > 155 && !isInsideStadioComplex(car.x, car.z)) || u.departTimer <= 0) {
          car.group.visible = false;
          car.forceSiren = false;
          u.state = 'standby';
          continue;
        }
        this.driveAlongRoute(dt, u, u.departTarget.x, u.departTarget.z, dist, info, getGroundY, otherVehicles);
      }
    }

    if (!lightOwnerAssigned && this.units.length > 0) {
      this.units[0].light.intensity = 0;
    }
  }

  private pickNextOrReboard(u: AmbulanceUnit, casualties: EmergencyCasualty[], refX: number, refZ: number) {
    const nextNearby = this.findNearbyCasualty(casualties, refX, refZ, 24);
    if (nextNearby) {
      nextNearby.emsClaimed = true;
      u.target = nextNearby;
      u.state = 'treating';
      u.treatTimer = CONFIG.emergency.treatDuration;
      u.paramedics[0].state = 'walk_to_patient';
      u.paramedics[1].state = 'walk_to_patient';
      u.paramedics[0].clearPath();
      u.paramedics[1].clearPath();
    } else {
      u.target = null;
      u.state = 'reboarding';
      u.paramedics[0].state = 'return_to_amb';
      u.paramedics[1].state = 'return_to_amb';
      u.paramedics[0].clearPath();
      u.paramedics[1].clearPath();
    }
  }

  private pickBestCasualty(casualties: EmergencyCasualty[], focusX: number, focusZ: number): EmergencyCasualty | null {
    let best: EmergencyCasualty | null = null;
    let bestScore = Infinity;
    for (let i = 0; i < casualties.length; i++) {
      const c = casualties[i];
      if (!c.needsMedicalAttention || c.emsClaimed) continue;
      const d = Math.hypot(c.x - focusX, c.z - focusZ);
      if (d > 240) continue;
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
    const inBowl = isInsideStadioBowl(x, z);
    let best: EmergencyCasualty | null = null;
    let bestScore = Infinity;
    for (let i = 0; i < casualties.length; i++) {
      const c = casualties[i];
      if (!c.needsMedicalAttention || c.emsClaimed) continue;
      if (isInsideStadioBowl(c.x, c.z) !== inBowl) continue;
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < radius) {
        const score = d - (c.isInjured ? 12 : 0);
        if (score < bestScore) {
          bestScore = score;
          best = c;
        }
      }
    }
    return best;
  }

  private dispatchUnit(
    u: AmbulanceUnit,
    target: EmergencyCasualty,
    info: CollisionInfo,
    getGroundY: (x: number, z: number, refY?: number) => number,
  ) {
    target.emsClaimed = true;
    u.target = target;
    u.state = 'dispatching';
    u.stuckT = 0;
    u.reverseT = 0;
    u.reverseSteer = 0;
    u.dispatchT = 0;
    u.progressT = 0;
    u.unstickAttempts = 0;
    u.replanCd = 1.5;

    const spawn = this.findSpawnPoint(target.x, target.z, info);
    u.waypoints = planEmergencyRoute(spawn.x, spawn.z, target.x, target.z, {
      colliders: info.colliders,
      circles: info.circles ?? this.city.circles,
      onRoad: info.onRoad,
      clearance: 2.15,
      allowStadiumPortals: true,
    });
    u.wpIdx = 0;

    const firstWp = u.waypoints[0] ?? { x: target.x, z: target.z };
    const gy = getGroundY(spawn.x, spawn.z);
    const heading = Math.atan2(firstWp.x - spawn.x, firstWp.z - spawn.z);
    u.car.reset(spawn.x, spawn.z, heading, gy);
    u.car.aiDriven = true;
    u.car.forceSiren = true;
    u.car.group.visible = true;
    u.lastProgressX = spawn.x;
    u.lastProgressZ = spawn.z;
    this.callbacks.onDispatched?.(target);
  }

  private deployParamedics(
    u: AmbulanceUnit,
    target: EmergencyCasualty,
    colliders: readonly OrientedAABB[],
    getGroundY: (x: number, z: number, refY?: number) => number,
  ) {
    const car = u.car;
    for (let k = 0; k < 2; k++) {
      const side = k === 0 ? 1 : -1;
      const rawX = car.x - car.forwardX * 2.7 + car.sideX * side * 1.1;
      const rawZ = car.z - car.forwardZ * 2.7 + car.sideZ * side * 1.1;
      const clear = findNearestClearPoint(rawX, rawZ, colliders, 0.52, 6);
      const gy = getGroundY(clear.x, clear.z, car.y);
      const heading = Math.atan2(target.x - clear.x, target.z - clear.z);
      u.paramedics[k].deploy(clear.x, clear.z, gy, heading);
    }
  }

  private beginDeparture(u: AmbulanceUnit, focusX: number, focusZ: number, info: CollisionInfo) {
    u.state = 'departing';
    u.departTimer = 24;
    u.stuckT = 0;
    u.reverseT = 0;
    u.progressT = 0;
    u.unstickAttempts = 0;
    u.lastProgressX = u.car.x;
    u.lastProgressZ = u.car.z;

    const B = this.city.bounds;
    let dx = clamp(focusX + 140, B.xMin + 16, B.xMax - 16);
    let dz = clamp(focusZ, B.zMin + 16, B.zMax - 16);

    if (isInsideStadioComplex(u.car.x, u.car.z)) {
      // Drive cleanly out through the nearest stadium tunnel onto the main road outside
      const side = pickBestStadioPortal(u.car.x, u.car.z, focusX + 120, focusZ, false);
      const portal = STADIO_VEHICLE_PORTALS[side];
      const outDirX = portal.outerApproach.x - portal.innerExit.x;
      const outDirZ = portal.outerApproach.z - portal.innerExit.z;
      const outLen = Math.hypot(outDirX, outDirZ) || 1;
      dx = clamp(portal.outerApproach.x + (outDirX / outLen) * 80, B.xMin + 16, B.xMax - 16);
      dz = clamp(portal.outerApproach.z + (outDirZ / outLen) * 80, B.zMin + 16, B.zMax - 16);
    } else {
      for (let tries = 0; tries < 12; tries++) {
        const ang = this.rng() * Math.PI * 2;
        const candX = clamp(focusX + Math.cos(ang) * 145, B.xMin + 16, B.xMax - 16);
        const candZ = clamp(focusZ + Math.sin(ang) * 145, B.zMin + 16, B.zMax - 16);
        if (!isPointInSea(candX, candZ, -6) && !isInsideStadioComplex(candX, candZ) && !this.collidesBuilding(candX, candZ, 2.6)) {
          dx = candX;
          dz = candZ;
          break;
        }
      }
    }

    u.departTarget.x = dx;
    u.departTarget.z = dz;
    u.waypoints = planEmergencyRoute(u.car.x, u.car.z, dx, dz, {
      colliders: info.colliders,
      circles: info.circles ?? this.city.circles,
      onRoad: info.onRoad,
      clearance: 2.15,
      allowStadiumPortals: true,
    });
    u.wpIdx = 0;
    u.replanCd = 2.0;
  }

  private findSpawnPoint(tx: number, tz: number, info: CollisionInfo): { x: number; z: number } {
    const B = this.city.bounds;

    // If casualty is inside Stadio Angelo Massimino, spawn just outside the best tunnel approach!
    if (isInsideStadioBowl(tx, tz)) {
      const side = pickBestStadioPortal(tx, tz, tx, tz, true);
      const portal = STADIO_VEHICLE_PORTALS[side];
      const awayX = portal.outerApproach.x - portal.innerExit.x;
      const awayZ = portal.outerApproach.z - portal.innerExit.z;
      const awayLen = Math.hypot(awayX, awayZ) || 1;
      for (const extra of [28, 18, 8, 0]) {
        const sx = clamp(portal.outerApproach.x + (awayX / awayLen) * extra, B.xMin + 14, B.xMax - 14);
        const sz = clamp(portal.outerApproach.z + (awayZ / awayLen) * extra, B.zMin + 14, B.zMax - 14);
        if (!this.collidesBuilding(sx, sz, 2.5) && !isPointInSea(sx, sz, -4)) {
          return { x: sx, z: sz };
        }
      }
      return { x: portal.outerApproach.x, z: portal.outerApproach.z };
    }

    const ns = this.city.roadCentersNS;
    const ew = this.city.roadCentersEW;
    let fallback: { x: number; z: number } | null = null;

    for (let tries = 0; tries < 24; tries++) {
      const ang = this.rng() * Math.PI * 2;
      const dist = 58 + this.rng() * 44;
      let sx = clamp(tx + Math.cos(ang) * dist, B.xMin + 14, B.xMax - 14);
      let sz = clamp(tz + Math.sin(ang) * dist, B.zMin + 14, B.zMax - 14);

      if (tries < 18 && ns.length > 0 && ew.length > 0) {
        if (tries % 2 === 0) {
          let bestX = ns[0], bestD = Infinity;
          for (const rx of ns) { const d = Math.abs(rx - sx); if (d < bestD) { bestD = d; bestX = rx; } }
          if (bestD < 40) sx = bestX;
        } else {
          let bestZ = ew[0], bestD = Infinity;
          for (const rz of ew) { const d = Math.abs(rz - sz); if (d < bestD) { bestD = d; bestZ = rz; } }
          if (bestD < 40) sz = bestZ;
        }
      }

      if (isPointInSea(sx, sz, -6) || isInsideStadioComplex(sx, sz)) continue;
      if (this.collidesBuilding(sx, sz, 2.6)) continue;
      const cityCircles = info.circles ?? this.city.circles;
      if (cityCircles && cityCircles.length > 0 && getCircleGrid(cityCircles).intersectsCircle(sx, sz, 2.2)) continue;

      if (info.onRoad(sx, sz)) {
        return { x: sx, z: sz };
      }
      if (!fallback) fallback = { x: sx, z: sz };
    }

    if (fallback) return fallback;
    return findNearestRoadClearPoint(
      clamp(tx + 50, B.xMin + 14, B.xMax - 14),
      clamp(tz, B.zMin + 14, B.zMax - 14),
      info.colliders,
      2.5,
      info.onRoad,
      info.circles ?? this.city.circles,
      36,
    );
  }

  private collidesBuilding(x: number, z: number, r: number): boolean {
    return circleIntersectsColliderList(x, z, r, this.city.colliders);
  }

  /**
   * Intelligent road-first A* waypoint + 7-ray bumper-width building/circle feeler + dynamic vehicle avoidance driver.
   * Uses the exact ArcadeCar steering polarity (steer = -headingError * gain) so
   * ambulances follow real streets around palazzi, fountains & trees, dodge traffic/parked cars,
   * and drive cleanly through Stadio Massimino tunnels onto the grass pitch without getting stuck.
   */
  private driveAlongRoute(
    dt: number,
    u: AmbulanceUnit,
    goalX: number,
    goalZ: number,
    goalDist: number,
    info: CollisionInfo,
    getGroundY: (x: number, z: number, refY?: number) => number,
    otherVehicles: readonly ObstacleVehicleLike[],
  ) {
    const car = u.car;
    const spd = car.speedAbs;
    const cityCircles = info.circles ?? this.city.circles;
    u.replanCd = Math.max(0, u.replanCd - dt);

    // Ensure we always have a valid waypoint list
    if (u.waypoints.length === 0) {
      u.waypoints = planEmergencyRoute(car.x, car.z, goalX, goalZ, {
        colliders: info.colliders,
        circles: cityCircles,
        onRoad: info.onRoad,
        clearance: 2.15,
        allowStadiumPortals: true,
      });
      u.wpIdx = 0;
    }

    // Advance passed waypoints (tighter tolerance on stadium tunnel portals so the van stays centered!)
    while (u.wpIdx < u.waypoints.length - 1) {
      const wp = u.waypoints[u.wpIdx];
      const reachR = wp.isPortal ? 5.2 : 8.0;
      if (Math.hypot(wp.x - car.x, wp.z - car.z) <= reachR) {
        u.wpIdx++;
      } else {
        break;
      }
    }

    let activeWp = u.waypoints[Math.min(u.wpIdx, u.waypoints.length - 1)] ?? { x: goalX, z: goalZ };

    // If the car drifted off course and a building/fountain now blocks the line to activeWp, replan immediately!
    if (
      u.replanCd <= 0 &&
      !activeWp.isPortal &&
      !isSegmentClear(car.x, car.z, activeWp.x, activeWp.z, info.colliders, 1.7, cityCircles)
    ) {
      u.waypoints = planEmergencyRoute(car.x, car.z, goalX, goalZ, {
        colliders: info.colliders,
        circles: cityCircles,
        onRoad: info.onRoad,
        clearance: 2.15,
        allowStadiumPortals: true,
      });
      u.wpIdx = 0;
      u.replanCd = 1.6;
      activeWp = u.waypoints[0] ?? { x: goalX, z: goalZ };
    }

    const wpDx = activeWp.x - car.x;
    const wpDz = activeWp.z - car.z;
    const wpDist = Math.hypot(wpDx, wpDz);
    const inPortal = !!activeWp.isPortal;

    // 7-ray bumper-width building + circle + coastline feelers
    const feelDist = clamp(9.0 + spd * 0.48, 9.0, inPortal ? 12 : 20);
    const feelers = sampleObstacleFeelers(
      car.x,
      car.z,
      car.heading,
      feelDist,
      info.colliders,
      cityCircles,
      1.18,
    );

    // Track real spatial progress so wedged ambulances reverse cleanly & replan along real roads
    u.progressT += dt;
    if (u.progressT >= 1.45) {
      const moved = Math.hypot(car.x - u.lastProgressX, car.z - u.lastProgressZ);
      u.lastProgressX = car.x;
      u.lastProgressZ = car.z;
      u.progressT = 0;
      if (moved < 1.5 && goalDist > CONFIG.emergency.arriveDist + 1.5 && u.reverseT <= 0) {
        u.unstickAttempts++;
        if (u.unstickAttempts >= 3) {
          // Last-resort graceful unstick onto the nearest clear paved street spot & immediate fresh A* route
          const clear = findNearestRoadClearPoint(
            car.x + (wpDx / (wpDist || 1)) * 4.5,
            car.z + (wpDz / (wpDist || 1)) * 4.5,
            info.colliders,
            2.4,
            info.onRoad,
            cityCircles,
            24,
          );
          const gy = getGroundY(clear.x, clear.z, car.y);
          car.x = clear.x;
          car.z = clear.z;
          car.y = gy;
          car.vx = 0;
          car.vz = 0;
          u.waypoints = planEmergencyRoute(clear.x, clear.z, goalX, goalZ, {
            colliders: info.colliders,
            circles: cityCircles,
            onRoad: info.onRoad,
            clearance: 2.15,
            allowStadiumPortals: true,
          });
          u.wpIdx = 0;
          const nextW = u.waypoints[0] ?? activeWp;
          car.heading = Math.atan2(nextW.x - clear.x, nextW.z - clear.z);
          u.unstickAttempts = 0;
          u.replanCd = 2.0;
        } else {
          u.reverseT = 1.2;
          u.reverseSteer = feelers.bestReverseSteer;
          if (u.replanCd <= 0) {
            u.waypoints = planEmergencyRoute(car.x, car.z, goalX, goalZ, {
              colliders: info.colliders,
              circles: cityCircles,
              onRoad: info.onRoad,
              clearance: 2.15,
              allowStadiumPortals: true,
            });
            u.wpIdx = 0;
            u.replanCd = 1.8;
          }
        }
      } else if (moved > 4.5) {
        u.unstickAttempts = 0;
      }
    }

    const desired = Math.atan2(wpDx, wpDz);
    let err = angleDiff(desired, car.heading);

    let speedCap = inPortal ? 11.5 : 19.0;

    // Predictive upcoming corner slowdown so the ambulance takes crisp 90° street turns without hitting corners
    if (!inPortal && u.wpIdx + 1 < u.waypoints.length && wpDist < 22) {
      const nextWp = u.waypoints[u.wpIdx + 1];
      const seg2Yaw = Math.atan2(nextWp.x - activeWp.x, nextWp.z - activeWp.z);
      const bend = Math.abs(angleDiff(seg2Yaw, desired));
      if (bend > 0.5) {
        speedCap = Math.min(speedCap, clamp(15.5 - bend * 6.2, 6.8, 14.5));
      }
    }

    if (feelers.hitFront) {
      const urgency = 1 - feelers.clrF / feelDist;
      if (feelers.clrL > feelers.clrR + 0.85) err += (0.62 + urgency * 1.0);
      else if (feelers.clrR > feelers.clrL + 0.85) err -= (0.62 + urgency * 1.0);
      else err += (err >= 0 ? 0.85 : -0.85);
      if (feelers.clrF < 8.0) speedCap = Math.min(speedCap, 7.2);
      if (feelers.boxedIn && u.reverseT <= 0) {
        u.reverseT = 1.1;
        u.reverseSteer = feelers.bestReverseSteer;
      }
    }

    // Dynamic vehicle avoidance (parked cars, civilian traffic, police cruisers, other ambulances)
    if (otherVehicles.length > 0) {
      const vehAvoid = computeVehicleAvoidance(car.x, car.z, car.heading, spd, otherVehicles, car);
      err += vehAvoid.steerBias * 0.78;
      speedCap = Math.min(speedCap, 18.0 * vehAvoid.speedCapFactor);
      if (vehAvoid.blockedAhead && spd < 2.2 && u.reverseT <= 0) {
        u.reverseT = 0.9;
        u.reverseSteer = vehAvoid.steerBias >= 0 ? 0.78 : -0.78;
      }
    }

    // CRITICAL: ArcadeCar updates `heading -= steer * turnRate * dt` while driving forward,
    // so positive heading error `err` requires NEGATIVE `steer`!
    let steer = clamp(-err * 2.4, -1, 1);
    let throttle = 0.85;
    const handbrake = false;

    if (u.reverseT > 0) {
      u.reverseT -= dt;
      throttle = -0.84;
      steer = u.reverseSteer;
    } else {
      // Smooth cornering & approach speed control
      const absErr = Math.abs(err);
      if (absErr > 1.15) speedCap = Math.min(speedCap, 6.2);
      else if (absErr > 0.6) speedCap = Math.min(speedCap, 10.5);
      if (goalDist < 18) speedCap = Math.min(speedCap, clamp(goalDist * 0.62, 4.2, 13.0));

      if (spd > speedCap + 2.0) throttle = -0.58;
      else if (spd > speedCap) throttle = 0.08;
      else throttle = clamp((speedCap - spd) * 0.25 + 0.35, 0.35, 0.92);
    }

    const gy = getGroundY(car.x, car.z, car.y);
    car.update(dt, { throttle, steer, handbrake }, info, gy, getGroundY);
  }
}
