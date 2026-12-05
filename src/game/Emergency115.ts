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

const _ffGeo = new Map<string, THREE.BufferGeometry>();
const _ffMat = new Map<string, THREE.MeshStandardMaterial>();
function ffGeo(key: string, fn: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = _ffGeo.get(key);
  if (!g) { g = fn(); _ffGeo.set(key, g); }
  return g;
}
function ffMat(key: string, fn: () => THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  let m = _ffMat.get(key);
  if (!m) { m = fn(); _ffMat.set(key, m); }
  return m;
}

const _jetFrom = new THREE.Vector3();
const _jetTo = new THREE.Vector3();
const _jetDir = new THREE.Vector3();
const _zAxis = new THREE.Vector3(0, 0, 1);

/** Articulated Italian Vigili del Fuoco (115) firefighter with bunker gear, SCBA tank, helmet & animated water jet. */
class Firefighter115 {
  group = new THREE.Group();
  x = 0;
  z = 0;
  heading = 0;
  baseGroundY = 0;
  active = false;
  state: 'walk_to_fire' | 'spray' | 'return_to_truck' = 'walk_to_fire';

  private bobT = 0;
  private time = 0;
  private sprayBlend = 0;
  private speed = 4.2;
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

  private nozzleTip = new THREE.Object3D();
  /** World-space water/foam jet mesh attached to scene root so it aims accurately from nozzle to burning vehicle */
  jetGroup = new THREE.Group();
  private jetCore: THREE.Mesh;
  private jetMist: THREE.Mesh;
  private jetSplash: THREE.Mesh;

  constructor(variant: 0 | 1) {
    const bunkerMat = ffMat('ff_bunker', () => new THREE.MeshStandardMaterial({ color: 0x162235, roughness: 0.72, metalness: 0.06 }));
    const hiVisYellow = ffMat('ff_hivis_y', () => new THREE.MeshStandardMaterial({
      color: 0xf4d22c,
      emissive: 0xb89614,
      emissiveIntensity: 0.24,
      roughness: 0.42,
    }));
    const hiVisRed = ffMat('ff_hivis_r', () => new THREE.MeshStandardMaterial({ color: 0xd92626, roughness: 0.48 }));
    const helmetMat = ffMat(variant === 0 ? 'ff_helmet_r' : 'ff_helmet_y', () => new THREE.MeshStandardMaterial({
      color: variant === 0 ? 0xd92323 : 0xf2c824,
      roughness: 0.24,
      metalness: 0.18,
    }));
    const visorMat = ffMat('ff_visor', () => new THREE.MeshStandardMaterial({ color: 0x1b232e, roughness: 0.18, metalness: 0.65 }));
    const scbaMat = ffMat('ff_scba', () => new THREE.MeshStandardMaterial({ color: 0xeeb922, roughness: 0.34, metalness: 0.45 }));
    const skinMat = ffMat(variant === 0 ? 'ff_skin0' : 'ff_skin1', () => new THREE.MeshStandardMaterial({
      color: variant === 0 ? 0xdfb18b : 0xc8926d,
      roughness: 0.56,
    }));
    const bootMat = ffMat('ff_boot', () => new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.65 }));
    const brassMat = ffMat('ff_brass', () => new THREE.MeshStandardMaterial({ color: 0xc9d2db, roughness: 0.28, metalness: 0.82 }));

    const rig = new THREE.Group();
    rig.scale.set(0.75, 0.75, 0.75);
    this.group.add(rig);

    this.pelvisPivot.position.set(0, 1.0, 0);
    rig.add(this.pelvisPivot);

    const pelvis = new THREE.Mesh(ffGeo('ff_pelvis', () => new RoundedBoxGeometry(0.54, 0.21, 0.32, 2, 0.07)), bunkerMat);
    pelvis.castShadow = true;
    this.pelvisPivot.add(pelvis);

    this.torsoPivot.position.set(0, 0.1, 0);
    this.pelvisPivot.add(this.torsoPivot);

    const torso = new THREE.Mesh(ffGeo('ff_torso', () => new RoundedBoxGeometry(0.60, 0.60, 0.36, 2, 0.1)), bunkerMat);
    torso.position.y = 0.30;
    torso.castShadow = true;
    this.torsoPivot.add(torso);

    // High-vis yellow + red Vigili del Fuoco bunker stripes
    const bandY1 = new THREE.Mesh(ffGeo('ff_band', () => new RoundedBoxGeometry(0.62, 0.068, 0.38, 1, 0.015)), hiVisYellow);
    bandY1.position.y = 0.15;
    const bandR = new THREE.Mesh(ffGeo('ff_band_r', () => new RoundedBoxGeometry(0.62, 0.055, 0.38, 1, 0.015)), hiVisRed);
    bandR.position.y = 0.22;
    const bandY2 = new THREE.Mesh(ffGeo('ff_band', () => new RoundedBoxGeometry(0.62, 0.068, 0.38, 1, 0.015)), hiVisYellow);
    bandY2.position.y = 0.44;
    this.torsoPivot.add(bandY1, bandR, bandY2);

    // SCBA compressed-air oxygen cylinder on back
    const scba = new THREE.Mesh(ffGeo('ff_scba_cyl', () => new THREE.CylinderGeometry(0.11, 0.11, 0.48, 10)), scbaMat);
    scba.position.set(0, 0.34, -0.25);
    scba.castShadow = true;
    this.torsoPivot.add(scba);

    // Head + Italian F1 fire helmet with protective visor
    this.headPivot.position.set(0, 0.70, 0.02);
    this.torsoPivot.add(this.headPivot);

    const head = new THREE.Mesh(ffGeo('ff_head', () => new THREE.SphereGeometry(0.21, 12, 10)), skinMat);
    head.position.y = 0.12;
    head.castShadow = true;
    this.headPivot.add(head);

    const helmetShell = new THREE.Mesh(ffGeo('ff_helmet', () => new THREE.SphereGeometry(0.255, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62)), helmetMat);
    helmetShell.position.set(0, 0.14, -0.01);
    helmetShell.castShadow = true;
    this.headPivot.add(helmetShell);

    const helmetBrim = new THREE.Mesh(ffGeo('ff_brim', () => new RoundedBoxGeometry(0.42, 0.04, 0.36, 1, 0.015)), helmetMat);
    helmetBrim.position.set(0, 0.10, -0.04);
    this.headPivot.add(helmetBrim);

    const visor = new THREE.Mesh(ffGeo('ff_visor_g', () => new RoundedBoxGeometry(0.30, 0.14, 0.14, 1, 0.03)), visorMat);
    visor.position.set(0, 0.13, 0.17);
    this.headPivot.add(visor);

    // Arms + fire hose branch pipe nozzle in right hand
    const upperArmGeo = ffGeo('ff_uarm', () => new THREE.CapsuleGeometry(0.088, 0.21, 4, 8));
    const foreArmGeo = ffGeo('ff_farm', () => new THREE.CapsuleGeometry(0.075, 0.19, 4, 8));
    const gloveGeo = ffGeo('ff_glove', () => new THREE.SphereGeometry(0.074, 8, 6));
    const buildArm = (shoulder: THREE.Group, elbow: THREE.Group, side: 1 | -1) => {
      shoulder.position.set(side * 0.36, 0.52, 0);
      this.torsoPivot.add(shoulder);
      const u = new THREE.Mesh(upperArmGeo, bunkerMat);
      u.position.y = -0.14;
      u.castShadow = true;
      shoulder.add(u);
      elbow.position.set(0, -0.28, 0);
      shoulder.add(elbow);
      const f = new THREE.Mesh(foreArmGeo, bunkerMat);
      f.position.y = -0.13;
      f.castShadow = true;
      elbow.add(f);
      const g = new THREE.Mesh(gloveGeo, bootMat);
      g.position.y = -0.26;
      elbow.add(g);
    };
    buildArm(this.leftShoulder, this.leftElbow, 1);
    buildArm(this.rightShoulder, this.rightElbow, -1);

    // Metallic fire-hose nozzle held forward
    const nozzleGroup = new THREE.Group();
    nozzleGroup.position.set(0, -0.30, 0.12);
    const hoseCollar = new THREE.Mesh(ffGeo('ff_nozzle_body', () => new THREE.CylinderGeometry(0.045, 0.055, 0.44, 8).rotateX(Math.PI / 2)), brassMat);
    hoseCollar.position.z = 0.16;
    const nozzleHead = new THREE.Mesh(ffGeo('ff_nozzle_tip', () => new THREE.CylinderGeometry(0.065, 0.042, 0.14, 8).rotateX(Math.PI / 2)), hiVisRed);
    nozzleHead.position.z = 0.40;
    nozzleGroup.add(hoseCollar, nozzleHead);
    this.nozzleTip.position.set(0, 0, 0.46);
    nozzleGroup.add(this.nozzleTip);
    this.rightElbow.add(nozzleGroup);

    // Legs
    const thighGeo = ffGeo('ff_thigh', () => new THREE.CapsuleGeometry(0.11, 0.27, 4, 8));
    const calfGeo = ffGeo('ff_calf', () => new THREE.CylinderGeometry(0.095, 0.08, 0.33, 8));
    const bootGeo = ffGeo('ff_bootg', () => new RoundedBoxGeometry(0.145, 0.10, 0.26, 1, 0.025));
    const buildLeg = (hip: THREE.Group, knee: THREE.Group, side: 1 | -1) => {
      hip.position.set(side * 0.15, -0.06, 0);
      this.pelvisPivot.add(hip);
      const th = new THREE.Mesh(thighGeo, bunkerMat);
      th.position.y = -0.19;
      th.castShadow = true;
      hip.add(th);
      knee.position.set(0, -0.40, 0);
      hip.add(knee);
      const cf = new THREE.Mesh(calfGeo, bunkerMat);
      cf.position.y = -0.18;
      cf.castShadow = true;
      knee.add(cf);
      const bt = new THREE.Mesh(bootGeo, bootMat);
      bt.position.set(0, -0.39, 0.032);
      knee.add(bt);
    };
    buildLeg(this.leftHip, this.leftKnee, 1);
    buildLeg(this.rightHip, this.rightKnee, -1);

    // Pressurized water/foam jet stream (unit-length cylinder along +Z, dynamically scaled & oriented each frame)
    const coreGeo = ffGeo('ff_jet_core', () => {
      const g = new THREE.CylinderGeometry(0.13, 0.045, 1, 8, 1, true);
      g.rotateX(Math.PI / 2);
      g.translate(0, 0, 0.5);
      return g;
    });
    const mistGeo = ffGeo('ff_jet_mist', () => {
      const g = new THREE.CylinderGeometry(0.32, 0.08, 1, 8, 1, true);
      g.rotateX(Math.PI / 2);
      g.translate(0, 0, 0.5);
      return g;
    });
    const splashGeo = ffGeo('ff_jet_splash', () => new THREE.SphereGeometry(0.48, 8, 6));

    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xe6f9ff,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mistMat = new THREE.MeshBasicMaterial({
      color: 0x99dcff,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const splashMat = new THREE.MeshBasicMaterial({
      color: 0xf0fbff,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });

    this.jetCore = new THREE.Mesh(coreGeo, coreMat);
    this.jetMist = new THREE.Mesh(mistGeo, mistMat);
    this.jetSplash = new THREE.Mesh(splashGeo, splashMat);
    this.jetGroup.add(this.jetCore, this.jetMist, this.jetSplash);
    this.jetGroup.visible = false;

    this.group.visible = false;
  }

  deploy(x: number, z: number, groundY: number, heading: number) {
    this.x = x;
    this.z = z;
    this.baseGroundY = groundY;
    this.heading = heading;
    this.active = true;
    this.state = 'walk_to_fire';
    this.sprayBlend = 0;
    this.waypoints = [];
    this.wpIdx = 0;
    this.replanCd = 0;
    this.stuckT = 0;
    this.group.visible = true;
    this.jetGroup.visible = false;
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
    this.jetGroup.visible = false;
    this.waypoints = [];
    this.wpIdx = 0;
  }

  moveToward(
    dt: number,
    tx: number,
    tz: number,
    groundY: number,
    colliders?: readonly OrientedAABB[],
    circles?: readonly SpatialCircle[],
    arriveRadius = 1.05,
  ): boolean {
    this.time += dt;
    this.baseGroundY = groundY;
    this.replanCd = Math.max(0, this.replanCd - dt);
    this.jetGroup.visible = false;

    const directDx = tx - this.x;
    const directDz = tz - this.z;
    const directD = Math.hypot(directDx, directDz);

    if (directD <= arriveRadius) {
      this.sprayBlend = lerp(this.sprayBlend, 0, damp(9, dt));
      this.applyPose(dt, false);
      return true;
    }

    let steerX = tx;
    let steerZ = tz;
    if (colliders && colliders.length > 0) {
      const directClear = isSegmentClear(this.x, this.z, tx, tz, colliders, 0.5, circles);
      if (directClear) {
        this.waypoints = [];
        this.wpIdx = 0;
      } else {
        if (this.waypoints.length === 0 || (this.replanCd <= 0 && this.stuckT > 0.6)) {
          this.waypoints = planEmergencyRoute(this.x, this.z, tx, tz, {
            colliders,
            circles,
            clearance: 0.62,
            allowStadiumPortals: true,
          });
          this.wpIdx = 0;
          this.replanCd = 1.25;
          this.stuckT = 0;
        }
        while (this.wpIdx < this.waypoints.length - 1) {
          const wp = this.waypoints[this.wpIdx];
          if (Math.hypot(wp.x - this.x, wp.z - this.z) < 2.2) {
            this.wpIdx++;
          } else {
            break;
          }
        }
        const wp = this.waypoints[this.wpIdx];
        if (wp) {
          steerX = wp.x;
          steerZ = wp.z;
        }
      }
    }

    const dx = steerX - this.x;
    const dz = steerZ - this.z;
    const d = Math.hypot(dx, dz) || 1;
    const desiredHeading = Math.atan2(dx, dz);
    this.heading += angleDiff(desiredHeading, this.heading) * damp(10, dt);

    const step = Math.min(d, this.speed * dt);
    const nx = this.x + (dx / d) * step;
    const nz = this.z + (dz / d) * step;

    const blockedAt = (px: number, pz: number) =>
      (colliders && circleIntersectsColliderList(px, pz, 0.45, colliders)) ||
      (circles && circles.length > 0 && getCircleGrid(circles).intersectsCircle(px, pz, 0.4));

    if (!blockedAt(nx, nz)) {
      this.x = nx;
      this.z = nz;
      this.stuckT = Math.max(0, this.stuckT - dt * 2);
    } else if (!blockedAt(nx, this.z)) {
      this.x = nx;
      this.stuckT += dt * 0.4;
    } else if (!blockedAt(this.x, nz)) {
      this.z = nz;
      this.stuckT += dt * 0.4;
    } else {
      this.stuckT += dt;
      if (this.stuckT > 0.85 && colliders) {
        const perpX = -dz / d;
        const perpZ = dx / d;
        const leftX = this.x + perpX * step * 1.4;
        const leftZ = this.z + perpZ * step * 1.4;
        const rightX = this.x - perpX * step * 1.4;
        const rightZ = this.z - perpZ * step * 1.4;
        if (!blockedAt(leftX, leftZ)) {
          this.x = leftX;
          this.z = leftZ;
        } else if (!blockedAt(rightX, rightZ)) {
          this.x = rightX;
          this.z = rightZ;
        }
      }
    }

    this.bobT += dt * 11;
    this.sprayBlend = lerp(this.sprayBlend, 0, damp(8, dt));
    this.applyPose(dt, true);
    return false;
  }

  sprayAt(dt: number, targetX: number, targetY: number, targetZ: number, groundY: number) {
    this.time += dt;
    this.baseGroundY = groundY;
    const h = Math.atan2(targetX - this.x, targetZ - this.z);
    this.heading += angleDiff(h, this.heading) * damp(10, dt);
    this.sprayBlend = lerp(this.sprayBlend, 1, damp(9, dt));
    this.applyPose(dt, false);

    // Compute world-space nozzle origin -> aim pressurized water/foam jet at the burning hood/chassis
    this.group.updateMatrixWorld(true);
    this.nozzleTip.getWorldPosition(_jetFrom);
    const sweepX = Math.sin(this.time * 4.5 + this.x) * 0.65;
    const sweepY = 0.85 + Math.sin(this.time * 6.2) * 0.25;
    _jetTo.set(targetX + sweepX, targetY + sweepY, targetZ);
    _jetDir.subVectors(_jetTo, _jetFrom);
    const dist = Math.max(0.5, _jetDir.length());
    _jetDir.divideScalar(dist);

    this.jetGroup.visible = this.sprayBlend > 0.35;
    this.jetGroup.position.copy(_jetFrom);
    this.jetGroup.quaternion.setFromUnitVectors(_zAxis, _jetDir);

    const pulse = 0.88 + 0.22 * Math.sin(this.time * 34 + this.z);
    this.jetCore.scale.set(pulse, pulse, dist);
    this.jetMist.scale.set(1.0 + 0.24 * Math.sin(this.time * 21), 1.0 + 0.24 * Math.cos(this.time * 19), dist);
    this.jetSplash.position.set(0, 0, dist);
    const splashS = 0.82 + 0.34 * Math.sin(this.time * 26);
    this.jetSplash.scale.set(splashS, splashS * 0.85, splashS);
  }

  private applyPose(dt: number, moving: boolean) {
    const k = damp(12, dt);
    const sp = this.sprayBlend;
    const swing = moving ? Math.sin(this.bobT) : 0;

    // Braced firefighter stance while spraying high-pressure hose
    this.pelvisPivot.position.y = lerp(
      this.pelvisPivot.position.y,
      1.0 + (moving ? Math.abs(Math.cos(this.bobT)) * 0.04 : 0) - sp * 0.08,
      k,
    );
    this.torsoPivot.rotation.x = lerp(this.torsoPivot.rotation.x, moving ? 0.14 : -sp * 0.08, k);
    this.torsoPivot.rotation.y = lerp(this.torsoPivot.rotation.y, moving ? -swing * 0.14 : sp * 0.12, k);
    this.headPivot.rotation.x = lerp(this.headPivot.rotation.x, -sp * 0.06, k);

    const hoseShake = sp * Math.sin(this.time * 22) * 0.03;
    const armL = moving ? swing * 0.65 : -sp * 1.18 + hoseShake;
    const armR = moving ? -swing * 0.65 : -sp * 1.24 - hoseShake;
    this.leftShoulder.rotation.x = lerp(this.leftShoulder.rotation.x, armL, k);
    this.rightShoulder.rotation.x = lerp(this.rightShoulder.rotation.x, armR, k);
    this.leftShoulder.rotation.z = lerp(this.leftShoulder.rotation.z, sp * -0.28, k);
    this.rightShoulder.rotation.z = lerp(this.rightShoulder.rotation.z, sp * 0.16, k);
    this.leftElbow.rotation.x = lerp(this.leftElbow.rotation.x, moving ? -0.35 : -sp * 0.42, k);
    this.rightElbow.rotation.x = lerp(this.rightElbow.rotation.x, moving ? -0.35 : -sp * 0.25, k);

    this.leftHip.rotation.x = lerp(this.leftHip.rotation.x, moving ? -swing * 0.72 : -sp * 0.22, k);
    this.rightHip.rotation.x = lerp(this.rightHip.rotation.x, moving ? swing * 0.72 : sp * 0.26, k);
    this.leftKnee.rotation.x = lerp(this.leftKnee.rotation.x, moving ? Math.max(0, swing) * 0.85 : sp * 0.25, k);
    this.rightKnee.rotation.x = lerp(this.rightKnee.rotation.x, moving ? Math.max(0, -swing) * 0.85 : sp * 0.15, k);

    this.group.position.set(this.x, this.baseGroundY, this.z);
    this.group.rotation.y = this.heading;
  }
}

type FireTruckState = 'standby' | 'dispatching' | 'extinguishing' | 'reboarding' | 'departing';

interface FireTruckUnit {
  car: ArcadeCar;
  firefighters: [Firefighter115, Firefighter115];
  state: FireTruckState;
  target: ArcadeCar | null;
  extinguishTimer: number;
  reboardTimer: number;
  sprayFxAccum: number;
  stuckT: number;
  reverseT: number;
  reverseSteer: number;
  departTimer: number;
  departTarget: { x: number; z: number };
  dispatchT: number;
  waypoints: RouteWaypoint[];
  wpIdx: number;
  replanCd: number;
  progressT: number;
  lastProgressX: number;
  lastProgressZ: number;
  unstickAttempts: number;
  standoffSpots: [{ x: number; z: number }, { x: number; z: number }];
}

export interface Emergency115Callbacks {
  onDispatched?: (target: ArcadeCar) => void;
  onExtinguished?: (target: ArcadeCar) => void;
  onSteamPuff?: (x: number, y: number, z: number) => void;
}

/**
 * Vigili del Fuoco (115) — automatic fire response director for Catania.
 * Dispatches heavy APS 115 fire engines along real roads (A* road-first routing) whenever any vehicle
 * catches fire or explodes/smolders, deploys 2 articulated firefighters with water/foam jets to extinguish
 * the fire, then reboards and departs cleanly. All 115 engines are also drivable by the player.
 */
export class Emergency115 {
  private city: City;
  private scene: THREE.Scene | null = null;
  private units: FireTruckUnit[] = [];
  private sharedLight: THREE.PointLight | null = null;
  private rng = mulberry32(1152026);
  private scanCd = 0;
  private callbacks: Emergency115Callbacks;
  private readonly _activeCarsBuf: ArcadeCar[] = [];

  constructor(city: City, callbacks: Emergency115Callbacks = {}) {
    this.city = city;
    this.callbacks = callbacks;
  }

  attach(scene: THREE.Scene) {
    if (this.scene === scene) return;
    this.scene = scene;

    // Single shared permanently-visible PointLight for active 115 blue strobes (zero WebGL shader recompiles)
    const light = new THREE.PointLight(0x2e88ff, 0, 26, 1.8);
    light.position.set(0, -100, 0);
    light.visible = true;
    scene.add(light);
    this.sharedLight = light;

    for (let i = 0; i < CONFIG.fireDept.maxTrucks; i++) {
      const car = new ArcadeCar('firetruck', -480 - i * 18, -480, 0);
      car.group.visible = false;
      car.forceSiren = false;
      scene.add(car.group);

      const ff0 = new Firefighter115(0);
      const ff1 = new Firefighter115(1);
      scene.add(ff0.group, ff1.group, ff0.jetGroup, ff1.jetGroup);

      this.units.push({
        car,
        firefighters: [ff0, ff1],
        state: 'standby',
        target: null,
        extinguishTimer: 0,
        reboardTimer: 0,
        sprayFxAccum: 0,
        stuckT: 0,
        reverseT: 0,
        reverseSteer: 0,
        departTimer: 0,
        departTarget: { x: 0, z: 0 },
        dispatchT: 0,
        waypoints: [],
        wpIdx: 0,
        replanCd: 0,
        progressT: 0,
        lastProgressX: -480 - i * 18,
        lastProgressZ: -480,
        unstickAttempts: 0,
        standoffSpots: [{ x: 0, z: 0 }, { x: 0, z: 0 }],
      });
    }
  }

  /** All currently visible 115 fire engines (zero-GC buffer) */
  get activeCars(): ArcadeCar[] {
    const out = this._activeCarsBuf;
    out.length = 0;
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.state !== 'standby' || u.car.controlled) {
        if (u.car.group.visible) out.push(u.car);
      }
    }
    return out;
  }

  /** True when at least one AI-driven 115 fire engine is actively responding with siren */
  get hasActiveSiren(): boolean {
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if ((u.state === 'dispatching' || u.state === 'departing') && !u.car.controlled && !u.car.exploded) {
        return true;
      }
    }
    return false;
  }

  update(
    dt: number,
    vehicles: ArcadeCar[],
    focusX: number,
    focusZ: number,
    info: CollisionInfo,
    getGroundY: (x: number, z: number, refY?: number) => number,
    otherVehicles: readonly ObstacleVehicleLike[] = [],
  ) {
    if (!this.scene) return;

    // 1) Periodically scan for burning or smoldering exploded vehicles needing Vigili del Fuoco 115
    this.scanCd = Math.max(0, this.scanCd - dt);
    if (this.scanCd <= 0) {
      this.scanCd = 0.65;
      const idleUnit = this.units.find((u) => u.state === 'standby' && !u.car.controlled);
      if (idleUnit) {
        const fireTarget = this.findNearestFire(vehicles, focusX, focusZ);
        if (fireTarget) {
          this.dispatchUnit(idleUnit, fireTarget, info, getGroundY);
        }
      }
    }

    // 2) Step each 115 unit state machine
    let nearestLightCar: ArcadeCar | null = null;
    let nearestLightDist = Infinity;

    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      const car = u.car;

      // Player hijacked/entered this fire engine -> cleanly hand over control & release target!
      if (car.controlled) {
        if (u.target) {
          u.target.fireClaimed = false;
          u.target = null;
        }
        u.firefighters[0].stow();
        u.firefighters[1].stow();
        u.state = 'standby';
        continue;
      }

      if (u.state === 'standby') {
        if (car.group.visible && !car.exploded) {
          // Was previously driven by the player and parked: leave parked in world until far away
          const dFocus = Math.hypot(car.x - focusX, car.z - focusZ);
          if (dFocus > 210) {
            car.group.visible = false;
            car.forceSiren = false;
          } else {
            car.tickIdle(dt);
          }
        }
        continue;
      }

      if (car.exploded) {
        if (u.target) {
          u.target.fireClaimed = false;
          u.target = null;
        }
        u.firefighters[0].stow();
        u.firefighters[1].stow();
        u.state = 'standby';
        continue;
      }

      const dFocus = Math.hypot(car.x - focusX, car.z - focusZ);
      if (car.forceSiren && dFocus < nearestLightDist) {
        nearestLightDist = dFocus;
        nearestLightCar = car;
      }

      if (u.state === 'dispatching') {
        const target = u.target;
        const stillBurning = !!target && (target.onFire || target.isSmoldering) && !target.fireExtinguished;
        if (!target || !stillBurning) {
          if (target) target.fireClaimed = false;
          u.target = null;
          this.beginDeparture(u, focusX, focusZ, info);
          continue;
        }

        u.dispatchT += dt;
        const dist = Math.hypot(target.x - car.x, target.z - car.z);
        const sameBowlSide = isInsideStadioBowl(car.x, car.z) === isInsideStadioBowl(target.x, target.z);
        const cityCircles = info.circles ?? this.city.circles;
        const clearToFire = isSegmentClear(car.x, car.z, target.x, target.z, info.colliders, 1.0, cityCircles);

        if (sameBowlSide && dist <= CONFIG.fireDept.arriveDist && (clearToFire || dist <= 7.5)) {
          const gy = getGroundY(car.x, car.z, car.y);
          car.update(dt, { throttle: car.speedAbs > 0.6 ? -1 : 0, steer: 0, handbrake: true }, info, gy, getGroundY);
          if (car.speedAbs < 1.35) {
            this.deployFirefighters(u, target, info.colliders, getGroundY);
            u.state = 'extinguishing';
            u.extinguishTimer = CONFIG.fireDept.extinguishDuration;
            u.sprayFxAccum = 0;
          }
          continue;
        }

        this.driveAlongRoute(dt, u, target.x, target.z, dist, info, getGroundY, otherVehicles);

        // Safety fallback if somehow unreachable after 48s: relocate to clear road curb near fire
        if (u.dispatchT > 48) {
          const near = findNearestRoadClearPoint(
            target.x + 11,
            target.z + 9,
            info.colliders,
            2.45,
            info.onRoad,
            cityCircles,
            32,
          );
          const gy = getGroundY(near.x, near.z);
          const h = Math.atan2(target.x - near.x, target.z - near.z);
          car.reset(near.x, near.z, h, gy);
          car.aiDriven = true;
          car.forceSiren = true;
          car.group.visible = true;
          this.deployFirefighters(u, target, info.colliders, getGroundY);
          u.state = 'extinguishing';
          u.extinguishTimer = CONFIG.fireDept.extinguishDuration;
          u.sprayFxAccum = 0;
        }
      } else if (u.state === 'extinguishing') {
        const gyCar = getGroundY(car.x, car.z, car.y);
        car.update(dt, { throttle: 0, steer: 0, handbrake: true }, info, gyCar, getGroundY);

        const target = u.target;
        const stillNeedsWork = !!target && (target.onFire || target.isSmoldering) && !target.fireExtinguished;
        if (!target || !stillNeedsWork) {
          if (target) target.fireClaimed = false;
          u.target = null;
          this.startReboard(u);
          continue;
        }

        // Prevent a burning car from detonating mid-extinguish once firefighters are actively dousing it
        const cityCircles = info.circles ?? this.city.circles;
        let bothSpraying = true;
        for (let k = 0; k < 2; k++) {
          const ff = u.firefighters[k];
          const spot = u.standoffSpots[k];
          const gy = getGroundY(ff.x, ff.z, ff.baseGroundY);
          if (ff.state === 'walk_to_fire') {
            bothSpraying = false;
            const arrived = ff.moveToward(dt, spot.x, spot.z, gy, info.colliders, cityCircles, 1.35);
            if (arrived || Math.hypot(ff.x - target.x, ff.z - target.z) <= 6.2) {
              ff.state = 'spray';
            }
          } else {
            ff.sprayAt(dt, target.x, target.y, target.z, gy);
          }
        }

        if (bothSpraying) {
          u.extinguishTimer -= dt;
          // Hold burn timer steady while water jets actively cool the engine bay
          if (target.onFire && target.burnTimer < 1.2) {
            target.burnTimer = 1.2;
          }
          const frac = clamp(u.extinguishTimer / CONFIG.fireDept.extinguishDuration, 0, 1);
          if (target.onFire) {
            target.fireIntensity = Math.min(target.fireIntensity, Math.max(0.08, frac * 0.9));
          }

          // Emit steam puffs on target vehicle while dousing
          u.sprayFxAccum += dt;
          if (u.sprayFxAccum >= 0.14) {
            u.sprayFxAccum = 0;
            this.callbacks.onSteamPuff?.(
              target.x + (this.rng() - 0.5) * 2.0,
              target.y + 0.9 + this.rng() * 0.7,
              target.z + (this.rng() - 0.5) * 2.0,
            );
          }

          if (u.extinguishTimer <= 0) {
            target.extinguish();
            this.callbacks.onExtinguished?.(target);
            u.target = null;

            // Check if another burning/smoldering vehicle is close enough to handle immediately
            const another = this.findNearbyFire(vehicles, car.x, car.z, 26);
            if (another) {
              another.fireClaimed = true;
              u.target = another;
              this.computeStandoffSpots(u, another, info.colliders);
              u.firefighters[0].state = 'walk_to_fire';
              u.firefighters[1].state = 'walk_to_fire';
              u.firefighters[0].clearPath();
              u.firefighters[1].clearPath();
              u.extinguishTimer = CONFIG.fireDept.extinguishDuration;
            } else {
              this.startReboard(u);
            }
          }
        }
      } else if (u.state === 'reboarding') {
        const gyCar = getGroundY(car.x, car.z, car.y);
        car.update(dt, { throttle: 0, steer: 0, handbrake: true }, info, gyCar, getGroundY);
        u.reboardTimer += dt;

        const cityCircles = info.circles ?? this.city.circles;
        let allBoarded = true;
        for (let k = 0; k < 2; k++) {
          const ff = u.firefighters[k];
          if (!ff.active) continue;
          const side = k === 0 ? 1 : -1;
          const doorX = car.x + car.forwardX * 1.4 + car.sideX * side * 1.9;
          const doorZ = car.z + car.forwardZ * 1.4 + car.sideZ * side * 1.9;
          const gy = getGroundY(ff.x, ff.z, ff.baseGroundY);
          const arrived = ff.moveToward(dt, doorX, doorZ, gy, info.colliders, cityCircles, 1.35);
          if (arrived || Math.hypot(ff.x - car.x, ff.z - car.z) < 3.6 || u.reboardTimer > 12.0) {
            ff.stow();
          } else {
            allBoarded = false;
          }
        }

        if (allBoarded) {
          u.reboardTimer = 0;
          this.beginDeparture(u, focusX, focusZ, info);
        }
      } else if (u.state === 'departing') {
        u.departTimer -= dt;
        const distGoal = Math.hypot(u.departTarget.x - car.x, u.departTarget.z - car.z);
        this.driveAlongRoute(dt, u, u.departTarget.x, u.departTarget.z, distGoal, info, getGroundY, otherVehicles);

        if (dFocus > 165 || distGoal < 12 || u.departTimer <= 0) {
          car.forceSiren = false;
          car.group.visible = false;
          u.state = 'standby';
          u.target = null;
          u.waypoints = [];
        }
      }
    }

    // 3) Sync single shared blue strobe PointLight to closest active 115 truck
    if (this.sharedLight) {
      if (nearestLightCar) {
        const phase = Math.sin(nearestLightCar.time * 22);
        this.sharedLight.position.set(
          nearestLightCar.x + nearestLightCar.forwardX * 2.2,
          nearestLightCar.y + 3.8,
          nearestLightCar.z + nearestLightCar.forwardZ * 2.2,
        );
        this.sharedLight.intensity = phase > 0 ? 10.5 : 3.2;
      } else {
        this.sharedLight.intensity = 0;
      }
    }
  }

  private findNearestFire(vehicles: ArcadeCar[], focusX: number, focusZ: number): ArcadeCar | null {
    let best: ArcadeCar | null = null;
    let bestScore = Infinity;
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (!v.needsFireResponse) continue;
      if (!v.group.visible) continue;
      const d = Math.hypot(v.x - focusX, v.z - focusZ);
      if (d > 260) continue;
      // Strongly prioritize actively burning cars over already-exploded smoldering wrecks
      const score = d - (v.onFire ? 150 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = v;
      }
    }
    return best;
  }

  private findNearbyFire(vehicles: ArcadeCar[], x: number, z: number, radius: number): ArcadeCar | null {
    const inBowl = isInsideStadioBowl(x, z);
    let best: ArcadeCar | null = null;
    let bestD = radius;
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (!v.needsFireResponse || !v.group.visible) continue;
      if (isInsideStadioBowl(v.x, v.z) !== inBowl) continue;
      const d = Math.hypot(v.x - x, v.z - z);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  private dispatchUnit(
    u: FireTruckUnit,
    target: ArcadeCar,
    info: CollisionInfo,
    getGroundY: (x: number, z: number, refY?: number) => number,
  ) {
    target.fireClaimed = true;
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
      clearance: 2.35,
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

  private computeStandoffSpots(u: FireTruckUnit, target: ArcadeCar, colliders: readonly OrientedAABB[]) {
    const dx = u.car.x - target.x;
    const dz = u.car.z - target.z;
    const d = Math.hypot(dx, dz) || 1;
    const dirX = dx / d;
    const dirZ = dz / d;
    const perpX = -dirZ;
    const perpZ = dirX;

    for (let k = 0; k < 2; k++) {
      const side = k === 0 ? 1 : -1;
      const rawX = target.x + dirX * 5.2 + perpX * side * 2.2;
      const rawZ = target.z + dirZ * 5.2 + perpZ * side * 2.2;
      const clear = findNearestClearPoint(rawX, rawZ, colliders, 0.55, 6);
      u.standoffSpots[k].x = clear.x;
      u.standoffSpots[k].z = clear.z;
    }
  }

  private deployFirefighters(
    u: FireTruckUnit,
    target: ArcadeCar,
    colliders: readonly OrientedAABB[],
    getGroundY: (x: number, z: number, refY?: number) => number,
  ) {
    this.computeStandoffSpots(u, target, colliders);
    const car = u.car;
    for (let k = 0; k < 2; k++) {
      const side = k === 0 ? 1 : -1;
      const rawX = car.x + car.forwardX * 1.6 + car.sideX * side * 2.15;
      const rawZ = car.z + car.forwardZ * 1.6 + car.sideZ * side * 2.15;
      const clear = findNearestClearPoint(rawX, rawZ, colliders, 0.55, 6);
      const gy = getGroundY(clear.x, clear.z, car.y);
      const heading = Math.atan2(target.x - clear.x, target.z - clear.z);
      u.firefighters[k].deploy(clear.x, clear.z, gy, heading);
    }
  }

  private startReboard(u: FireTruckUnit) {
    u.state = 'reboarding';
    for (let k = 0; k < 2; k++) {
      u.firefighters[k].state = 'return_to_truck';
      u.firefighters[k].clearPath();
      u.firefighters[k].jetGroup.visible = false;
    }
  }

  private beginDeparture(u: FireTruckUnit, focusX: number, focusZ: number, info: CollisionInfo) {
    u.state = 'departing';
    u.departTimer = 26;
    u.stuckT = 0;
    u.reverseT = 0;
    u.progressT = 0;
    u.unstickAttempts = 0;
    u.lastProgressX = u.car.x;
    u.lastProgressZ = u.car.z;

    const B = this.city.bounds;
    let dx = clamp(focusX + 150, B.xMin + 18, B.xMax - 18);
    let dz = clamp(focusZ, B.zMin + 18, B.zMax - 18);

    if (isInsideStadioComplex(u.car.x, u.car.z)) {
      const side = pickBestStadioPortal(u.car.x, u.car.z, focusX + 120, focusZ, false);
      const portal = STADIO_VEHICLE_PORTALS[side];
      const outDirX = portal.outerApproach.x - portal.innerExit.x;
      const outDirZ = portal.outerApproach.z - portal.innerExit.z;
      const outLen = Math.hypot(outDirX, outDirZ) || 1;
      dx = clamp(portal.outerApproach.x + (outDirX / outLen) * 85, B.xMin + 18, B.xMax - 18);
      dz = clamp(portal.outerApproach.z + (outDirZ / outLen) * 85, B.zMin + 18, B.zMax - 18);
    } else {
      for (let tries = 0; tries < 12; tries++) {
        const ang = this.rng() * Math.PI * 2;
        const candX = clamp(focusX + Math.cos(ang) * 155, B.xMin + 18, B.xMax - 18);
        const candZ = clamp(focusZ + Math.sin(ang) * 155, B.zMin + 18, B.zMax - 18);
        if (!isPointInSea(candX, candZ, -6) && !isInsideStadioComplex(candX, candZ) && !circleIntersectsColliderList(candX, candZ, 2.7, info.colliders)) {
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
      clearance: 2.35,
      allowStadiumPortals: true,
    });
    u.wpIdx = 0;
    u.replanCd = 2.0;
  }

  private findSpawnPoint(tx: number, tz: number, info: CollisionInfo): { x: number; z: number } {
    const B = this.city.bounds;

    if (isInsideStadioBowl(tx, tz)) {
      const side = pickBestStadioPortal(tx, tz, tx, tz, true);
      const portal = STADIO_VEHICLE_PORTALS[side];
      const awayX = portal.outerApproach.x - portal.innerExit.x;
      const awayZ = portal.outerApproach.z - portal.innerExit.z;
      const awayLen = Math.hypot(awayX, awayZ) || 1;
      for (const extra of [28, 18, 8, 0]) {
        const sx = clamp(portal.outerApproach.x + (awayX / awayLen) * extra, B.xMin + 16, B.xMax - 16);
        const sz = clamp(portal.outerApproach.z + (awayZ / awayLen) * extra, B.zMin + 16, B.zMax - 16);
        if (!circleIntersectsColliderList(sx, sz, 2.7, info.colliders) && !isPointInSea(sx, sz, -4)) {
          return { x: sx, z: sz };
        }
      }
      return { x: portal.outerApproach.x, z: portal.outerApproach.z };
    }

    const ns = this.city.roadCentersNS;
    const ew = this.city.roadCentersEW;
    let fallback: { x: number; z: number } | null = null;
    const cityCircles = info.circles ?? this.city.circles;

    for (let tries = 0; tries < 24; tries++) {
      const ang = this.rng() * Math.PI * 2;
      const dist = 62 + this.rng() * 44;
      let sx = clamp(tx + Math.cos(ang) * dist, B.xMin + 16, B.xMax - 16);
      let sz = clamp(tz + Math.sin(ang) * dist, B.zMin + 16, B.zMax - 16);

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
      if (circleIntersectsColliderList(sx, sz, 2.75, info.colliders)) continue;
      if (cityCircles && cityCircles.length > 0 && getCircleGrid(cityCircles).intersectsCircle(sx, sz, 2.4)) continue;

      if (info.onRoad(sx, sz)) return { x: sx, z: sz };
      if (!fallback) fallback = { x: sx, z: sz };
    }

    if (fallback) return fallback;
    return findNearestRoadClearPoint(
      clamp(tx + 55, B.xMin + 16, B.xMax - 16),
      clamp(tz, B.zMin + 16, B.zMax - 16),
      info.colliders,
      2.65,
      info.onRoad,
      cityCircles,
      36,
    );
  }

  private driveAlongRoute(
    dt: number,
    u: FireTruckUnit,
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

    if (u.waypoints.length === 0) {
      u.waypoints = planEmergencyRoute(car.x, car.z, goalX, goalZ, {
        colliders: info.colliders,
        circles: cityCircles,
        onRoad: info.onRoad,
        clearance: 2.35,
        allowStadiumPortals: true,
      });
      u.wpIdx = 0;
    }

    while (u.wpIdx < u.waypoints.length - 1) {
      const wp = u.waypoints[u.wpIdx];
      const reachR = wp.isPortal ? 5.2 : 8.4;
      if (Math.hypot(wp.x - car.x, wp.z - car.z) <= reachR) {
        u.wpIdx++;
      } else {
        break;
      }
    }

    let activeWp = u.waypoints[Math.min(u.wpIdx, u.waypoints.length - 1)] ?? { x: goalX, z: goalZ };

    if (
      u.replanCd <= 0 &&
      !activeWp.isPortal &&
      !isSegmentClear(car.x, car.z, activeWp.x, activeWp.z, info.colliders, 1.85, cityCircles)
    ) {
      u.waypoints = planEmergencyRoute(car.x, car.z, goalX, goalZ, {
        colliders: info.colliders,
        circles: cityCircles,
        onRoad: info.onRoad,
        clearance: 2.35,
        allowStadiumPortals: true,
      });
      u.wpIdx = 0;
      u.replanCd = 1.6;
      activeWp = u.waypoints[0] ?? { x: goalX, z: goalZ };
    }

    // Track net progress for stuck-recovery & replanning
    u.progressT += dt;
    if (u.progressT >= 1.9) {
      const moved = Math.hypot(car.x - u.lastProgressX, car.z - u.lastProgressZ);
      u.lastProgressX = car.x;
      u.lastProgressZ = car.z;
      u.progressT = 0;
      if (moved < 2.2) {
        u.unstickAttempts++;
        u.waypoints = planEmergencyRoute(car.x, car.z, goalX, goalZ, {
          colliders: info.colliders,
          circles: cityCircles,
          onRoad: info.onRoad,
          clearance: 2.35,
          allowStadiumPortals: true,
        });
        u.wpIdx = 0;
        u.replanCd = 1.6;
        if (u.unstickAttempts >= 3 && u.reverseT <= 0) {
          const nextWp = u.waypoints[0] ?? { x: goalX, z: goalZ };
          const rescue = findNearestRoadClearPoint(
            car.x,
            car.z,
            info.colliders,
            2.5,
            info.onRoad,
            cityCircles,
            28,
          );
          const gy = getGroundY(rescue.x, rescue.z, car.y);
          car.x = rescue.x;
          car.z = rescue.z;
          car.heading = Math.atan2(nextWp.x - rescue.x, nextWp.z - rescue.z);
          car.vx = 0;
          car.vz = 0;
          car.speed = 0;
          car.setGroundY(gy);
          u.unstickAttempts = 0;
        }
      } else {
        u.unstickAttempts = 0;
      }
    }

    const feelDist = clamp(12 + spd * 0.52, 12, 24);
    const feelers = sampleObstacleFeelers(car.x, car.z, car.heading, feelDist, info.colliders, cityCircles, 1.35);

    if (spd < 1.0 && goalDist > CONFIG.fireDept.arriveDist && u.reverseT <= 0) {
      u.stuckT += dt;
      if (u.stuckT > 1.1) {
        u.stuckT = 0;
        u.reverseT = 1.15;
        u.reverseSteer = feelers.bestReverseSteer;
      }
    } else {
      u.stuckT = Math.max(0, u.stuckT - dt * 1.5);
    }

    const dx = activeWp.x - car.x;
    const dz = activeWp.z - car.z;
    const desiredHeading = Math.atan2(dx, dz);
    let err = angleDiff(desiredHeading, car.heading);

    const isFinalApproach = u.wpIdx >= u.waypoints.length - 1 && goalDist < 22;
    let speedCap = activeWp.isPortal ? 11.5 : 18.5;
    if (isFinalApproach) {
      speedCap = clamp((goalDist - 6.5) * 1.25, 4.2, 13.0);
    }

    // Predictive upcoming corner slowdown so the heavy fire engine turns crisply without clipping walls
    if (!activeWp.isPortal && u.wpIdx + 1 < u.waypoints.length && Math.hypot(dx, dz) < 22) {
      const nextWp = u.waypoints[u.wpIdx + 1];
      const seg2Yaw = Math.atan2(nextWp.x - activeWp.x, nextWp.z - activeWp.z);
      const bend = Math.abs(angleDiff(seg2Yaw, desiredHeading));
      if (bend > 0.5) {
        speedCap = Math.min(speedCap, clamp(15.0 - bend * 6.0, 6.4, 14.0));
      }
    }

    if (feelers.hitFront) {
      const urgency = 1 - feelers.clrF / feelDist;
      if (feelers.clrL > feelers.clrR + 0.85) err += 0.62 + urgency * 1.0;
      else if (feelers.clrR > feelers.clrL + 0.85) err -= 0.62 + urgency * 1.0;
      else err += err >= 0 ? 0.85 : -0.85;
      if (feelers.clrF < 8.5) speedCap = Math.min(speedCap, 7.0);
      if (feelers.boxedIn && u.reverseT <= 0) {
        u.reverseT = 1.1;
        u.reverseSteer = feelers.bestReverseSteer;
      }
    }

    if (otherVehicles.length > 0) {
      const vehAvoid = computeVehicleAvoidance(car.x, car.z, car.heading, spd, otherVehicles, car);
      err += vehAvoid.steerBias * 0.78;
      speedCap = Math.min(speedCap, 17.5 * vehAvoid.speedCapFactor);
      if (vehAvoid.blockedAhead && spd < 2.2 && u.reverseT <= 0) {
        u.reverseT = 0.9;
        u.reverseSteer = vehAvoid.steerBias >= 0 ? 0.78 : -0.78;
      }
    }

    let steer = clamp(-err * 2.35, -1, 1);
    let throttle = 0.85;
    const handbrake = false;

    if (u.reverseT > 0) {
      u.reverseT -= dt;
      throttle = -0.82;
      steer = u.reverseSteer;
    } else {
      const absErr = Math.abs(err);
      if (absErr > 1.15) speedCap = Math.min(speedCap, 6.0);
      else if (absErr > 0.6) speedCap = Math.min(speedCap, 10.2);

      if (spd > speedCap + 2.0) throttle = -0.58;
      else if (spd > speedCap) throttle = 0.08;
      else throttle = clamp((speedCap - spd) * 0.25 + 0.35, 0.35, 0.92);
    }

    const gy = getGroundY(car.x, car.z, car.y);
    car.update(dt, { throttle, steer, handbrake }, info, gy, getGroundY);
  }
}
