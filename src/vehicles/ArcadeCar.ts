import * as THREE from 'three';
import { CONFIG, VEHICLE_PROFILES, type VehicleProfile } from '../config';
import { clamp, damp } from '../utils';
import {
  buildCar,
  getSharedRiderMaterials,
  getTaillightMaterial,
  updateLiveCockpitDisplay,
  type CarType,
  type BuiltCar,
} from '../world/CarFactory';
import {
  attachVehicleGlb,
  getGlbTaillightMaterial,
  isGlbVehicleType,
  type GlbModelKey,
} from '../world/vehicleGlbLoader';
import { resolveCircleAgainstCollider, type OrientedAABB } from '../world/orientedFrame';
import { getCircleGrid, getColliderGrid } from '../world/colliderGrid';
import {
  createNfsDriveState,
  registerNfsNearMiss,
  resolveArcadeWallImpact,
  stepNfsDriving,
  type NfsDriveState,
  type NfsVehicleSpec,
} from './nfsDrivingPhysics';

export interface CarInput {
  throttle: number;    // -1..1 (1 = forward)
  steer: number;       // -1..1 (+ = right)
  handbrake: boolean;
  boost?: boolean;     // Shift NOS boost (player-controlled only)
}

export interface CollisionInfo {
  onRoad: (x: number, z: number) => boolean;
  colliders: OrientedAABB[];
  circles?: readonly { x: number; z: number; r: number }[];
  bounds: { xMin: number; xMax: number; zMin: number; zMax: number };
}

const _zAxis = new THREE.Vector3(0, 0, 1);
const _armFrom = new THREE.Vector3();
const _armTo = new THREE.Vector3();
const _armDir = new THREE.Vector3();

const PARKED_KICKSTAND_LEAN = -0.11;

/**
 * Per-class 1:1 real-world metric visual scale factors applied to CarFactory rigs
 * (1 Three.js unit = 1 meter, calibrated against the ~1.58 m player & 1:1 Catania streets).
 */
export const VEHICLE_VISUAL_SCALE: Record<CarType, number> = {
  sedan: 1.0,       // Dual-model GLB: BMW Cabrio (4.62 m) & Chevrolet Coupe (4.68 m)
  sports: 1.0,      // W 2.17 m, H 1.39 m, L 4.55 m (Quaternius Sports Car GLB)
  gtr: 1.0,         // W 1.84 m, H 1.40 m, L 4.71 m (Nissan GT-R R35 GLB)
  lambo: 1.0,       // W 2.25 m, H 1.15 m, L 4.78 m (Lamborghini Aventador GLB)
  taxi: 1.0,        // W 1.99 m, H 1.44 m, L 4.65 m (Quaternius Taxi GLB)
  police: 1.0,      // W 2.22 m, H 1.54 m (with lightbar), L 4.65 m (Quaternius Police Car GLB)
  carabinieri: 1.0, // W 2.08 m, H 1.91 m (with lightbar), L 4.09 m
  van: 1.0,         // Body W 2.16 m (2.54 m w/ mirrors), H 1.99 m, L 4.65 m (Van.glb)
  ambulance: 1.0,   // W 2.33 m, H 2.52 m, L 5.05 m (Ambulance 118 GLB)
  bus: 1.0,         // Dual-model GLB: City Bus (W 2.58, H 2.51, L 8.10) & Montreal Bus (W 2.51, H 2.76, L 10.20)
  truck: 1.0,       // W 2.13 m, H 3.08 m, L 8.50 m (Cargo Truck .glb)
  firetruck: 1.0,   // W 2.58 m, H 3.26 m, L 6.80 m (Fire Truck.glb)
  garbage: 0.98,    // W 2.48 m, H 3.31 m, L 7.67 m
  motorcycle: 0.84, // W 0.75 m, H 1.18 m, L 2.23 m (Motorcycle.glb)
  scooter: 0.85,    // W 0.68 m body, H 1.41 m, L 1.90 m (Vespa.glb)
};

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
  /** Resolved GLB 3D model key (e.g. 'bmw' or 'chevrolet' for dual-model 'sedan') */
  glbModelKey: GlbModelKey | null = null;
  readonly visualScale: number;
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
  private prevHeading = 0;
  private stopFootBlend = 1;

  /** ---- 3D spring-damper chassis suspension ---- */
  suspPitch = 0;
  private suspPitchVel = 0;
  suspRoll = 0;
  private suspRollVel = 0;
  suspHeave = 0;
  private suspHeaveVel = 0;
  terrainPitch = 0;
  terrainRoll = 0;

  /** ---- NFS Arcade Driving state (strictly active while player-controlled) ---- */
  nfs: NfsDriveState = createNfsDriveState(75);
  private nfsSpec: NfsVehicleSpec | null = null;
  wallScrapeIntensity = 0;
  lastBankedDriftScore = 0;

  /** ---- damage & progressive fire ---- */
  maxHealth = 220;
  health = 220;
  exploded = false;
  onFire = false;
  burnTimer = 0;
  burnDuration = 0;
  fireIntensity = 0;
  /** Residual smoldering timer after detonation so Vigili del Fuoco 115 can extinguish exploded wrecks */
  smolderingTimer = 0;
  /** True while a 115 fire engine is actively assigned to this burning/smoldering vehicle */
  fireClaimed = false;
  /** True once Vigili del Fuoco 115 has extinguished this fire/wreck */
  fireExtinguished = false;
  driverFled = false;
  private bodyColor = new THREE.Color();
  private cabinColor = new THREE.Color();
  private fireEmissive = new THREE.Color(0xff4a10);
  private hasUniqueDamageMats = false;
  private taillightState: 'normal' | 'brake' | 'off' = 'normal';
  private shadowCasters: THREE.Mesh[] = [];
  private shadowsEnabled = true;
  private riderJacketMeshes: THREE.Mesh[] = [];
  private riderHelmetMeshes: THREE.Mesh[] = [];
  private riderIsPlayerMat = false;

  /** Optional global hook registered by Game so cloned damage materials share the active CSM shader cache */
  static onMaterialCloned: ((mat: THREE.Material) => void) | null = null;

  /** Lazily clones shared paint/glass materials only when this car is damaged/burning/exploded */
  private ensureUniqueDamageMats() {
    if (this.hasUniqueDamageMats) return;
    this.hasUniqueDamageMats = true;
    const oldBody = this.mesh.bodyMat;
    const oldCabin = this.mesh.cabinMat;
    const newBody = oldBody.clone();
    delete newBody.userData.__preCsmOnBeforeCompile;
    delete newBody.userData.__preCsmCacheKey;
    ArcadeCar.onMaterialCloned?.(newBody);
    const newCabin = oldCabin === oldBody ? newBody : oldCabin.clone();
    if (newCabin !== newBody) {
      delete newCabin.userData.__preCsmOnBeforeCompile;
      delete newCabin.userData.__preCsmCacheKey;
      ArcadeCar.onMaterialCloned?.(newCabin);
    }
    this.group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (obj.material === oldBody) obj.material = newBody;
      else if (obj.material === oldCabin) obj.material = newCabin;
    });
    this.mesh.bodyMat = newBody;
    this.mesh.cabinMat = newCabin;
  }

  constructor(type: CarType, x: number, z: number, heading: number) {
    this.type = type;
    this.profile = VEHICLE_PROFILES[type] ?? VEHICLE_PROFILES.sedan;
    this.maxHealth = this.profile.maxHealth;
    this.health = this.maxHealth;
    this.x = x; this.z = z; this.heading = heading;
    this.mesh = buildCar(type);
    this.group = this.mesh.group;
    this.visualScale = VEHICLE_VISUAL_SCALE[type] ?? 1.0;
    this.group.scale.setScalar(this.visualScale);
    this.group.position.set(x, 0, z);
    this.group.rotation.y = heading;
    this.bodyColor.copy(this.mesh.bodyMat.color);
    this.cabinColor.copy(this.mesh.cabinMat.color);
    this.initScratch();
    if (this.mesh.leanGroup) {
      this.leanAngle = PARKED_KICKSTAND_LEAN;
      this.mesh.leanGroup.rotation.z = this.leanAngle;
    }
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.castShadow) {
        this.shadowCasters.push(obj);
      }
    });
    if (this.mesh.motoRider) {
      const r = this.mesh.motoRider;
      r.root.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        if (obj.material === r.jacketMat) this.riderJacketMeshes.push(obj);
        else if (obj.material === r.helmetMat) this.riderHelmetMeshes.push(obj);
      });
    }
    this.syncMotoRiderVisibility();
    if (isGlbVehicleType(type)) {
      this.glbModelKey = attachVehicleGlb(this.mesh, type, {
        onMaterialCreated: (mat) => ArcadeCar.onMaterialCloned?.(mat),
        onApplied: () => this.onGlbVisualAttached(),
      });
    }
  }

  /** Synchronize shadows, damage tinting, taillights, and cockpit visibility after GLB visuals mount. */
  private onGlbVisualAttached() {
    this.initScratch();
    this.bodyColor.copy(this.mesh.bodyMat.color);
    this.cabinColor.copy(this.mesh.cabinMat.color);
    this.hasUniqueDamageMats = false;

    this.shadowCasters.length = 0;
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.castShadow) {
        this.shadowCasters.push(obj);
        obj.castShadow = this.shadowsEnabled;
      }
    });

    // Re-apply active taillight material using GLB UV-free ruby shaders
    const desiredTail = this.exploded ? 'off' : this.taillightState;
    this.taillightState = desiredTail === 'normal' ? 'off' : 'normal';
    this.setTaillightState(desiredTail);

    // Re-apply active damage / fire / explosion visual state if vehicle was damaged before GLB finished loading
    if (this.exploded) {
      this.ensureUniqueDamageMats();
      this.mesh.bodyMat.color.copy(this.bodyColor).multiplyScalar(0.32);
      this.mesh.cabinMat.color.copy(this.cabinColor).multiplyScalar(0.24);
      if (this.smolderingTimer > 0 && !this.fireExtinguished) {
        this.mesh.bodyMat.emissive.copy(this.fireEmissive);
        this.mesh.bodyMat.emissiveIntensity = 0.24;
      }
      if (this.mesh.lightBar) {
        this.mesh.lightBar.left.visible = false;
        this.mesh.lightBar.right.visible = false;
      }
    } else if (this.health < this.maxHealth || this.onFire) {
      this.ensureUniqueDamageMats();
      const t = clamp(1 - this.health / Math.max(1, this.maxHealth), 0, 1);
      this.mesh.bodyMat.color.copy(this.bodyColor).multiplyScalar(1 - t * 0.62);
      this.mesh.cabinMat.color.copy(this.cabinColor).multiplyScalar(1 - t * 0.72);
    }

    // Respect active 1st-person cockpit view if player boarded before GLB attached
    if (this.firstPersonView) {
      this.setCockpitView(true);
    }
  }

  /** Dynamically toggle shadow casting by distance to avoid rendering distant vehicle shadows into CSM cascades. */
  setShadowsEnabled(enabled: boolean) {
    if (this.shadowsEnabled === enabled) return;
    this.shadowsEnabled = enabled;
    for (let i = 0; i < this.shadowCasters.length; i++) {
      this.shadowCasters[i].castShadow = enabled;
    }
  }

  private setTaillightState(next: 'normal' | 'brake' | 'off') {
    if (this.taillightState === next) return;
    this.taillightState = next;
    const meshes = this.mesh.taillightMeshes;
    if (!meshes || meshes.length === 0) return;
    const mat = this.mesh.usesGlbTaillights ? getGlbTaillightMaterial(next) : getTaillightMaterial(next);
    ArcadeCar.onMaterialCloned?.(mat);
    for (let i = 0; i < meshes.length; i++) {
      meshes[i].material = mat;
    }
  }

  get damageRatio(): number { return clamp(1 - this.health / Math.max(1, this.maxHealth), 0, 1); }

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
    const sc = this.visualScale;
    this._wheelWorld.x = this.x + fx * (lz * sc) + sx * (lx * sc);
    this._wheelWorld.z = this.z + fz * (lz * sc) + sz * (lx * sc);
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
    if (showRider && this.riderIsPlayerMat !== this.controlled) {
      this.riderIsPlayerMat = this.controlled;
      const mats = getSharedRiderMaterials(this.controlled);
      ArcadeCar.onMaterialCloned?.(mats.jacketMat);
      ArcadeCar.onMaterialCloned?.(mats.helmetMat);
      for (let i = 0; i < this.riderJacketMeshes.length; i++) {
        this.riderJacketMeshes[i].material = mats.jacketMat;
      }
      for (let i = 0; i < this.riderHelmetMeshes.length; i++) {
        this.riderHelmetMeshes[i].material = mats.helmetMat;
      }
      rider.jacketMat = mats.jacketMat;
      rider.helmetMat = mats.helmetMat;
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
      const showInterior = firstPerson && !this.exploded;
      const attachParent = cp.interiorGroup.userData.attachParent as THREE.Object3D | undefined;
      if (showInterior) {
        cp.interiorGroup.userData.onDashboardMat = (mat: THREE.Material) => ArcadeCar.onMaterialCloned?.(mat);
        const ensureDash = cp.interiorGroup.userData.ensureDashboardMount as (() => void) | undefined;
        ensureDash?.();
        if (attachParent && cp.interiorGroup.parent !== attachParent) {
          attachParent.add(cp.interiorGroup);
          cp.interiorGroup.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              for (let m = 0; m < mats.length; m++) ArcadeCar.onMaterialCloned?.(mats[m]);
            }
          });
        }
        cp.interiorGroup.visible = true;
        cp.interiorGroup.matrixAutoUpdate = true;
        cp.interiorGroup.updateMatrixWorld(true);
      } else {
        cp.interiorGroup.visible = false;
        if (attachParent && cp.interiorGroup.parent === attachParent) {
          attachParent.remove(cp.interiorGroup);
        }
      }
      const fpGripHands = cp.interiorGroup.userData.fpGripHands as THREE.Object3D | undefined;
      if (fpGripHands) {
        fpGripHands.visible = showInterior;
      }
    }
    this.syncMotoRiderVisibility();
    if (firstPerson || this.mesh.motoRider?.root.visible) {
      this.updateDriverArmsAndRider(0, this.speedAbs);
    }
  }

  /** world-space driver eye position locked cleanly to chassis/lean transform for 1st-person cockpit camera */
  getEyeWorld(out: THREE.Vector3): THREE.Vector3 {
    const cp = this.mesh.cockpit;
    const host = this.mesh.chassisGroup ?? this.mesh.leanGroup ?? this.group;
    this.group.updateMatrixWorld(true);
    out.set(cp.seatLocal.x, cp.seatLocal.y, cp.seatLocal.z);
    host.localToWorld(out);
    return out;
  }

  /** Lazily build NFS vehicle physics spec from profile */
  private getNfsSpec(): NfsVehicleSpec {
    if (!this.nfsSpec) {
      const p = this.profile;
      this.nfsSpec = {
        type: this.type,
        maxSpeed: p.maxSpeed,
        reverseSpeed: p.reverseSpeed,
        accel: p.accel,
        brakeForce: p.brakeForce,
        drag: p.drag,
        grassDrag: p.grassDrag,
        grassMaxSpeed: p.grassMaxSpeed,
        grassAccelMul: p.grassAccelMul,
        steerMaxLow: p.steerMaxLow,
        steerMaxHigh: p.steerMaxHigh,
        steerSpeedRef: p.steerSpeedRef,
        yawResponse: p.yawResponse,
        grip: p.grip,
        handbrakeGrip: p.handbrakeGrip,
        isMoto: this.type === 'motorcycle' || this.type === 'scooter',
        isHeavy:
          this.type === 'bus' ||
          this.type === 'truck' ||
          this.type === 'van' ||
          this.type === 'ambulance' ||
          this.type === 'firetruck' ||
          this.type === 'garbage',
      };
    }
    return this.nfsSpec;
  }

  /** Trigger NOS near-miss bonus when player passes traffic at speed */
  registerNearMiss(): number {
    if (!this.controlled) return 0;
    return registerNfsNearMiss(this.nfs, this.speedAbs);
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
    this.health = this.maxHealth;
    this.exploded = false;
    if (this.hasUniqueDamageMats) {
      this.mesh.bodyMat.color.copy(this.bodyColor);
      this.mesh.cabinMat.color.copy(this.cabinColor);
    }
    this.setTaillightState('normal');
    if (this.mesh.lightBar) {
      this.mesh.lightBar.left.visible = true;
      this.mesh.lightBar.right.visible = true;
    }
    this.onFire = false;
    this.burnTimer = 0;
    this.burnDuration = 0;
    this.fireIntensity = 0;
    this.smolderingTimer = 0;
    this.fireClaimed = false;
    this.fireExtinguished = false;
    this.driverFled = false;
    this.suspPitch = 0;
    this.suspPitchVel = 0;
    this.suspRoll = 0;
    this.suspRollVel = 0;
    this.suspHeave = 0;
    this.suspHeaveVel = 0;
    this.terrainPitch = 0;
    this.terrainRoll = 0;
    this.prevHeading = heading;
    if (this.hasUniqueDamageMats) {
      this.mesh.bodyMat.emissive.setHex(0x000000);
      this.mesh.bodyMat.emissiveIntensity = 0;
    }
    if (this.mesh.chassisGroup) {
      this.mesh.chassisGroup.rotation.set(0, 0, 0);
      this.mesh.chassisGroup.position.y = 0;
    }
    this.group.rotation.x = 0;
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

  update(
    dt: number,
    input: CarInput | null,
    info: CollisionInfo,
    groundY = 0,
    getGroundHeight?: (x: number, z: number, refY?: number) => number,
  ) {
    this.y = groundY;
    this.time += dt;
    if (this.exploded) {
      this.group.position.set(this.x, groundY, this.z);
      return;
    }
    const p = this.profile;
    const isGrass = !info.onRoad(this.x, this.z);
    this._onRoadCache = !isGrass;

    const fwdX = this.forwardX, fwdZ = this.forwardZ;
    const sideX = this.sideX, sideZ = this.sideZ;

    const engineHealthMul = this.onFire ? 0.62 : this.health < this.maxHealth * 0.40 ? 0.84 : 1.0;
    let vF = 0;
    let vL = 0;
    let nfx = fwdX;
    let nfz = fwdZ;
    let nsx = sideX;
    let nsz = sideZ;
    let speedAbs = 0;
    this.wallScrapeIntensity = 0;
    this.lastBankedDriftScore = 0;

    if (this.controlled && input) {
      // ---- Isolated NFS Arcade Driving Physics (player-controlled vehicle ONLY) ----
      const nfsRes = stepNfsDriving(
        this.vx,
        this.vz,
        this.heading,
        this.nfs,
        {
          throttle: input.throttle,
          steer: input.steer,
          handbrake: input.handbrake,
          boost: !!input.boost,
        },
        this.getNfsSpec(),
        dt,
        { isGrass, engineHealthMul },
      );
      this.vx = nfsRes.vx;
      this.vz = nfsRes.vz;
      this.heading = nfsRes.heading;
      this.steer = nfsRes.steer;
      this.braking = nfsRes.braking;
      this.lastBankedDriftScore = nfsRes.bankedDriftScore;
      vF = nfsRes.vF;
      vL = nfsRes.vL;
      speedAbs = Math.hypot(vF, vL);
      nfx = Math.sin(this.heading);
      nfz = Math.cos(this.heading);
      nsx = Math.cos(this.heading);
      nsz = -Math.sin(this.heading);

      if (nfsRes.justShifted) {
        // Tactile chassis squat pulse on gear upshift
        this.kickSuspension(0.014, -0.022, 0);
      }
    } else {
      // ---- Original untouched physics for AI traffic, police, ambulances & parked cars ----
      vF = this.vx * fwdX + this.vz * fwdZ;
      vL = this.vx * sideX + this.vz * sideZ;

      const targetSteer = input ? input.steer : 0;
      this.steer = THREE.MathUtils.lerp(this.steer, targetSteer, damp(9, dt));

      speedAbs = Math.abs(vF);
      const roadMax = p.maxSpeed * engineHealthMul;
      const maxSpeed = (isGrass ? p.grassMaxSpeed : p.maxSpeed) * engineHealthMul;

      let engine = 0;
      this.braking = false;
      if (input) {
        if (input.throttle > 0) {
          engine = p.accel * Math.max(0, 1 - vF / maxSpeed) * (isGrass ? p.grassAccelMul : 1);
        } else if (input.throttle < 0) {
          if (vF > 0.8) {
            engine = -p.brakeForce;
            this.braking = true;
          } else {
            engine = -p.accel * 0.55 * (isGrass ? p.grassAccelMul : 1);
          }
        }
      }

      engine -= vF * (isGrass ? p.grassDrag : p.drag);
      vF += engine * dt;
      if (vF > maxSpeed) {
        vF = THREE.MathUtils.lerp(vF, maxSpeed, damp(2.2, dt));
      }
      vF = clamp(vF, -p.reverseSpeed, roadMax);

      const steerMax = THREE.MathUtils.lerp(p.steerMaxLow, p.steerMaxHigh, clamp(speedAbs / p.steerSpeedRef, 0, 1));
      const yawAuthority = clamp(speedAbs / 5, 0, 1) * 0.55 + 0.45 * clamp(speedAbs / 2, 0, 1);
      const turnRate = this.steer * steerMax * p.yawResponse * yawAuthority * (vF < -0.5 ? -1 : 1);
      this.heading -= turnRate * dt;

      nfx = Math.sin(this.heading);
      nfz = Math.cos(this.heading);
      nsx = Math.cos(this.heading);
      nsz = -Math.sin(this.heading);

      const grip = input && input.handbrake ? p.handbrakeGrip : p.grip;
      vL *= Math.exp(-grip * dt);

      this.vx = nfx * vF + nsx * vL;
      this.vz = nfz * vF + nsz * vL;
    }

    // integrate
    this.x += this.vx * dt;
    this.z += this.vz * dt;

    // keep inside world
    const B = info.bounds;
    this.x = clamp(this.x, B.xMin, B.xMax);
    this.z = clamp(this.z, B.zMin, B.zMax);

    // ---- collisions (two chassis circles vs OBB colliders AND circular props via O(1) spatial grids) ----
    this.impactImpulse = 0;
    const r = p.collisionRadius;
    const off = p.collisionOffset;
    const colGrid = getColliderGrid(info.colliders);
    const cirGrid = info.circles && info.circles.length > 0 ? getCircleGrid(info.circles) : null;
    const applySurfaceResponse = (nx: number, nz: number) => {
      if (this.controlled) {
        const slide = resolveArcadeWallImpact(this.vx, this.vz, nx, nz, p.collisionRestitution);
        this.vx = slide.vx;
        this.vz = slide.vz;
        this.impactImpulse = Math.max(this.impactImpulse, slide.impactImpulse);
        this.wallScrapeIntensity = Math.max(this.wallScrapeIntensity, slide.wallScrape);
        if (slide.wallScrape > 0.15) {
          this.nfs.wallScrape = Math.max(this.nfs.wallScrape, slide.wallScrape);
        }
      } else {
        const vn = this.vx * nx + this.vz * nz;
        if (vn < 0) {
          const restitution = p.collisionRestitution;
          this.vx -= (1 + restitution) * vn * nx;
          this.vz -= (1 + restitution) * vn * nz;
          this.impactImpulse = Math.max(this.impactImpulse, Math.abs(vn));
        }
      }
    };

    for (let iter = 0; iter < 2; iter++) {
      let anyHit = false;
      for (let dir = 1; dir >= -1; dir -= 2) {
        const cx = this.x + nfx * off * dir;
        const cz = this.z + nfz * off * dir;
        let pushX = 0;
        let pushZ = 0;

        colGrid.forEachInAABB(cx - r, cx + r, cz - r, cz + r, (b) => {
          const hit = resolveCircleAgainstCollider(cx + pushX, cz + pushZ, r, b);
          if (!hit) return;
          anyHit = true;
          pushX += hit.pushX;
          pushZ += hit.pushZ;
          applySurfaceResponse(hit.nx, hit.nz);
        });

        if (cirGrid) {
          cirGrid.forEachInAABB(cx - r, cx + r, cz - r, cz + r, (c) => {
            const pcx = cx + pushX;
            const pcz = cz + pushZ;
            const dx = pcx - c.x;
            const dz = pcz - c.z;
            const min = r + c.r;
            const d2 = dx * dx + dz * dz;
            if (d2 >= min * min) return;
            anyHit = true;
            let nx = 1;
            let nz = 0;
            let pen = min;
            if (d2 > 1e-8) {
              const d = Math.sqrt(d2);
              nx = dx / d;
              nz = dz / d;
              pen = min - d;
            }
            pushX += nx * pen;
            pushZ += nz * pen;
            applySurfaceResponse(nx, nz);
          });
        }

        this.x += pushX;
        this.z += pushZ;
      }
      if (!anyHit) break;
    }

    this.x = clamp(this.x, B.xMin, B.xMax);
    this.z = clamp(this.z, B.zMin, B.zMax);

    // longitudinal acceleration & lateral G-force cues for realistic 3D chassis suspension
    const rawAccel = dt > 1e-4 ? (vF - this.prevSpeed) / dt : 0;
    this.prevSpeed = vF;
    let dHeading = this.heading - this.prevHeading;
    while (dHeading > Math.PI) dHeading -= Math.PI * 2;
    while (dHeading < -Math.PI) dHeading += Math.PI * 2;
    this.prevHeading = this.heading;
    const yawRate = dt > 1e-4 ? dHeading / dt : 0;

    if (this.impactImpulse > 2.2) {
      const kImp = clamp(this.impactImpulse / 14, 0, 1);
      this.kickSuspension(-0.11 * kImp, 0.08 * kImp, (Math.random() - 0.5) * 0.09 * kImp);
    }

    const targetPitch = clamp(rawAccel * 0.0024, -0.055, 0.052);
    this.accelPitch = THREE.MathUtils.lerp(this.accelPitch, targetPitch, damp(7.5, dt));

    this.speed = vF;
    this.lat = vL;
    this.drift = this.controlled ? this.nfs.drifting || Math.abs(vL) > p.driftLatThreshold : Math.abs(vL) > p.driftLatThreshold;
    this.drifting = this.controlled
      ? this.nfs.drifting || this.nfs.driftIntensity > 0.24
      : this.drift || (!!input && !!input.handbrake && speedAbs > 6);

    // Terrain slope alignment (Via Etnea hill, coastal ramps, bridges)
    if (getGroundHeight && !this.mesh.leanGroup) {
      const sampleDist = Math.max(1.4, this.mesh.dims.length * 0.36);
      const yF = getGroundHeight(this.x + nfx * sampleDist, this.z + nfz * sampleDist, groundY);
      const yB = getGroundHeight(this.x - nfx * sampleDist, this.z - nfz * sampleDist, groundY);
      const yR = getGroundHeight(this.x + nsx * 1.0, this.z + nsz * 1.0, groundY);
      const yL = getGroundHeight(this.x - nsx * 1.0, this.z - nsz * 1.0, groundY);
      const slopeP = clamp(-Math.atan2(yF - yB, sampleDist * 2), -0.26, 0.26);
      const slopeR = clamp(Math.atan2(yR - yL, 2.0), -0.18, 0.18);
      const sk = damp(8.5, dt);
      this.terrainPitch = THREE.MathUtils.lerp(this.terrainPitch, slopeP, sk);
      this.terrainRoll = THREE.MathUtils.lerp(this.terrainRoll, slopeR, sk);
    }

    this.group.position.set(this.x, groundY, this.z);
    this.group.rotation.y = this.heading;
    // Skip visual-only suspension, wheel spinning, cockpit & rider IK when distance-culled off-screen
    if (!this.group.visible && !this.controlled) return;
    if (!this.mesh.leanGroup) {
      this.group.rotation.x = this.terrainPitch;
      this.group.rotation.z = this.terrainRoll;
    }

    // 3D spring-damper chassis suspension (4/6-wheel vehicles)
    if (this.mesh.chassisGroup) {
      const isHeavy =
        this.type === 'bus' ||
        this.type === 'truck' ||
        this.type === 'van' ||
        this.type === 'ambulance' ||
        this.type === 'firetruck' ||
        this.type === 'garbage';
      const isSport =
        this.type === 'sports' ||
        this.type === 'gtr' ||
        this.type === 'lambo' ||
        this.type === 'carabinieri';
      const stiffness = isSport ? 52 : isHeavy ? 28 : 38;
      const damping = isSport ? 9.5 : isHeavy ? 5.8 : 7.4;
      const pitchGain = isSport ? 0.0020 : isHeavy ? 0.0038 : 0.0029;
      const rollGain = isSport ? 0.0034 : isHeavy ? 0.0068 : 0.0052;

      // Positive pitch X dips nose (+Z); accelerating squats rear (-X), braking dives nose (+X)
      const eqPitch = clamp(-rawAccel * pitchGain, -0.075, 0.085);
      // Outward lateral body roll during cornering & drifting
      const latAccel = vF * yawRate + vL * 0.55;
      const eqRoll = clamp(latAccel * rollGain, -0.11, 0.11);
      // Subtle road/grass suspension vibration
      const bumpTarget = isGrass && speedAbs > 1.5
        ? Math.sin(this.time * (14 + speedAbs * 0.7)) * 0.032
        : 0;

      const subDt = Math.min(dt, 0.04);
      this.suspPitchVel += ((eqPitch - this.suspPitch) * stiffness - this.suspPitchVel * damping) * subDt;
      this.suspPitch = clamp(this.suspPitch + this.suspPitchVel * subDt, -0.12, 0.12);

      this.suspRollVel += ((eqRoll - this.suspRoll) * stiffness - this.suspRollVel * damping) * subDt;
      this.suspRoll = clamp(this.suspRoll + this.suspRollVel * subDt, -0.15, 0.15);

      this.suspHeaveVel += ((bumpTarget - this.suspHeave) * (stiffness * 1.15) - this.suspHeaveVel * (damping * 1.05)) * subDt;
      this.suspHeave = clamp(this.suspHeave + this.suspHeaveVel * subDt, -0.14, 0.12);

      this.mesh.chassisGroup.rotation.x = this.suspPitch;
      this.mesh.chassisGroup.rotation.z = this.suspRoll;
      this.mesh.chassisGroup.position.y = this.suspHeave;
    }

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
      const visualSteer = this.controlled ? this.nfs.steerVisual : this.steer;
      if (cp.steerAxis === 'y') {
        sw.rotation.y = -visualSteer * 0.38;
      } else {
        sw.rotation.z = visualSteer * 1.15;
      }
    }

    // Live cockpit dual gauges, shift-light LEDs, and digital LCD (updated when in 1st-person)
    if (this.firstPersonView && this.controlled) {
      const kmh = this.nfs.speedKmh;
      if (cp?.speedNeedle) {
        const kmhFrac = clamp(kmh / 240, 0, 1.04);
        cp.speedNeedle.rotation.z = -2.18 + kmhFrac * 4.36;
      }
      if (cp?.rpmNeedle) {
        const rpmFrac = clamp(this.nfs.rpmNorm, 0, 1.02);
        cp.rpmNeedle.rotation.z = -2.18 + rpmFrac * 4.36;
      }
      if (cp?.shiftLights && cp.shiftLights.length > 0) {
        const rpm = this.nfs.rpmNorm;
        const flashOn = rpm < 0.91 || Math.sin(this.time * 36) > 0;
        const thresholds = [0.52, 0.64, 0.74, 0.83, 0.90];
        for (let i = 0; i < cp.shiftLights.length; i++) {
          const mat = cp.shiftLights[i].material as THREE.MeshStandardMaterial;
          const lit = rpm >= (thresholds[i] ?? 0.9) && (i < 4 || flashOn);
          mat.emissiveIntensity = lit ? 2.4 : 0.08;
        }
      }
      const sirenActive =
        this.forceSiren ||
        this.type === 'police' ||
        this.type === 'carabinieri' ||
        this.type === 'ambulance' ||
        this.type === 'firetruck';
      updateLiveCockpitDisplay(
        kmh,
        this.nfs.gear,
        this.nfs.nos,
        this.nfs.nosActive,
        this.nfs.drifting,
        this.nfs.rpmNorm,
        sirenActive,
      );
    } else if (cp?.speedNeedle) {
      const ratio = clamp(speedAbs / Math.max(p.maxSpeed, 1), 0, 1.05);
      cp.speedNeedle.rotation.z = -2.18 + ratio * 4.36;
    }

    // Additive NOS / Backfire exhaust flames (player-controlled vehicle ONLY)
    if (this.mesh.exhaustFlames && this.mesh.exhaustFlames.length > 0) {
      const showNos = this.controlled && !this.exploded && this.nfs.nosHeat > 0.08;
      const showPop = this.controlled && !this.exploded && this.nfs.backfireTimer > 0;
      const showFlame = showNos || showPop;
      for (let i = 0; i < this.mesh.exhaustFlames.length; i++) {
        const fm = this.mesh.exhaustFlames[i];
        fm.visible = showFlame;
        if (showFlame) {
          const flicker = 0.78 + 0.42 * Math.sin(this.time * 68 + i * 2.1);
          const lenScale = showNos
            ? (0.85 + this.nfs.nosHeat * 0.95) * flicker
            : clamp(this.nfs.backfireTimer / 0.22, 0.2, 1) * 0.85 * flicker;
          const radScale = showNos ? 0.85 + 0.25 * flicker : 0.75 * flicker;
          fm.scale.set(radScale, radScale, lenScale);
          const mat = fm.material as THREE.MeshBasicMaterial;
          mat.color.setHex(showNos ? 0x38eeff : 0xff922b);
          mat.opacity = showNos ? 0.88 : 0.92;
        }
      }
    }

    // update 1st-person driver arms & 3rd-person motorcycle rider articulation
    this.updateDriverArmsAndRider(dt, speedAbs);

    // spin wheels
    const spin = (vF / 0.42) * dt;
    for (const w of this.mesh.wheels) {
      w.spinner.rotation.x += spin;
    }

    // taillight state (shared normal/brake materials — zero unique per-car materials)
    const brakingVis = (input && (input.throttle < 0 || this.braking)) || this.braking;
    this.setTaillightState(brakingVis ? 'brake' : 'normal');

    // emergency & municipal light bar flash
    if (this.mesh.lightBar) {
      if (this.type === 'garbage') {
        const active = this.controlled || this.forceSiren || this.aiDriven;
        const sweep = Math.sin(this.time * 10);
        const pulse = 0.45 + 0.55 * Math.abs(Math.sin(this.time * 14));
        (this.mesh.lightBar.left.material as THREE.MeshStandardMaterial).emissiveIntensity = active && sweep > -0.15 ? 3.0 * pulse : 0.28;
        (this.mesh.lightBar.right.material as THREE.MeshStandardMaterial).emissiveIntensity = active && sweep <= 0.15 ? 3.0 * pulse : 0.28;
      } else if (this.type === 'ambulance' || this.type === 'carabinieri' || this.type === 'firetruck') {
        const active = this.controlled || this.forceSiren || (this.type === 'carabinieri' && Math.sin(this.time * 2.2) > 0);
        const strobe = Math.sin(this.time * 22);
        const pulse = Math.sin(this.time * 44) > -0.25 ? 1 : 0.15;
        (this.mesh.lightBar.left.material as THREE.MeshStandardMaterial).emissiveIntensity = active && strobe > 0 ? 3.5 * pulse : 0.22;
        (this.mesh.lightBar.right.material as THREE.MeshStandardMaterial).emissiveIntensity = active && strobe <= 0 ? 3.5 * pulse : 0.22;
      } else {
        const active = this.controlled || this.forceSiren || (this.type === 'police' && Math.sin(this.time * 2.2) > 0);
        const phase = Math.sin(this.time * 16);
        (this.mesh.lightBar.left.material as THREE.MeshStandardMaterial).emissiveIntensity = active && phase > 0 ? 2.8 : 0.25;
        (this.mesh.lightBar.right.material as THREE.MeshStandardMaterial).emissiveIntensity = active && phase <= 0 ? 2.8 : 0.25;
      }
    }
  }

  /** Apply a spring jolt to the chassis suspension (collisions, potholes, explosions, bullets) */
  kickSuspension(heaveVel: number, pitchVel = 0, rollVel = 0) {
    if (!this.mesh.chassisGroup) return;
    this.suspHeaveVel = clamp(this.suspHeaveVel + heaveVel * 6.5, -2.5, 2.5);
    this.suspPitchVel = clamp(this.suspPitchVel + pitchVel * 6.0, -2.0, 2.0);
    this.suspRollVel = clamp(this.suspRollVel + rollVel * 6.0, -2.0, 2.0);
  }

  /** Apply momentum impulse from another vehicle or blast and trigger suspension recoil */
  applyCollisionImpulse(dvx: number, dvz: number, strength = 1) {
    if (this.exploded) return;
    this.vx += dvx;
    this.vz += dvz;
    const fx = this.forwardX, fz = this.forwardZ;
    const sx = this.sideX, sz = this.sideZ;
    const fComp = dvx * fx + dvz * fz;
    const sComp = dvx * sx + dvz * sz;
    this.kickSuspension(-0.07 * strength, clamp(-fComp * 0.018, -0.12, 0.12), clamp(sComp * 0.022, -0.14, 0.14));
  }

  /** Lock 1st-person driver forearms & 3rd-person motorcycle rider limbs smoothly onto moving controls */
  private updateDriverArmsAndRider(dt: number, speedAbs: number) {
    if (!this.group.visible && !this.controlled) return;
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
    const sc = this.visualScale;
    let idx = 0;
    for (const w of this.mesh.wheels) {
      if (!w.isFront && idx < this._rearWheels.length) {
        this._rearWheels[idx].x = this.x + fx * (w.lz * sc) + sx * (w.lx * sc);
        this._rearWheels[idx].z = this.z + fz * (w.lz * sc) + sz * (w.lx * sc);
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
    this.nfs.nosActive = false;
    this.nfs.nosHeat = 0;
    this.nfs.drifting = false;
    this.nfs.driftIntensity = 0;
    this.nfs.driftScore = 0;
    this.nfs.driftCombo = 1;
    this.nfs.backfireTimer = 0;
    if (this.mesh.exhaustFlames) {
      for (let i = 0; i < this.mesh.exhaustFlames.length; i++) {
        this.mesh.exhaustFlames[i].visible = false;
      }
    }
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
    this.nfs.nos = Math.max(this.nfs.nos, 75);
    this.nfs.nosLockout = false;
    this.nfs.drifting = false;
    this.nfs.driftScore = 0;
    this.nfs.driftCombo = 1;
    if (this.mesh.leanGroup) {
      this.leanAngle = 0;
      this.mesh.leanGroup.rotation.z = 0;
    }
    this.syncMotoRiderVisibility();
    this.updateDriverArmsAndRider(0, this.speedAbs);
  }

  /** apply damage; ignites vehicle progressively below fire threshold, returns true on immediate explosion */
  addDamage(amount: number, allowImmediateExplode = true): boolean {
    if (this.exploded) return false;
    this.ensureUniqueDamageMats();
    this.health = Math.max(0, this.health - amount);
    const t = clamp(1 - this.health / Math.max(1, this.maxHealth), 0, 1);
    this.mesh.bodyMat.color.copy(this.bodyColor).multiplyScalar(1 - t * 0.62);
    this.mesh.cabinMat.color.copy(this.cabinColor).multiplyScalar(1 - t * 0.72);
    if (this.health <= this.profile.fireThreshold && !this.onFire && this.health > 0) {
      this.ignite();
    }
    if (this.health <= 0) {
      if (allowImmediateExplode) {
        this.explode();
        return true;
      }
      if (!this.onFire) this.ignite(2.2);
      else this.burnTimer = Math.min(this.burnTimer, 0.45);
    }
    return false;
  }

  /** bullet hit against a vehicle — triggers sparks, chassis jolt, and progressive ignition before detonation */
  applyBulletHit(damage: number, hitEngine = false): { ignited: boolean; exploded: boolean } {
    if (this.exploded) return { ignited: false, exploded: false };
    const wasOnFire = this.onFire;
    const mult = hitEngine ? 1.32 : 1.0;
    const totalDmg = damage * mult;
    this.kickSuspension(-0.028, hitEngine ? 0.032 : -0.015, (Math.random() - 0.5) * 0.035);

    if (this.onFire) {
      // Shooting an already burning car accelerates detonation
      this.burnTimer = Math.max(0.15, this.burnTimer - 0.65);
      this.health = Math.max(0, this.health - totalDmg * 0.6);
      if (this.health <= 0 && this.burnTimer <= 0.35) {
        this.explode();
        return { ignited: false, exploded: true };
      }
      return { ignited: false, exploded: false };
    }

    this.ensureUniqueDamageMats();
    this.health = Math.max(1, this.health - totalDmg);
    const t = clamp(1 - this.health / Math.max(1, this.maxHealth), 0, 1);
    this.mesh.bodyMat.color.copy(this.bodyColor).multiplyScalar(1 - t * 0.62);
    this.mesh.cabinMat.color.copy(this.cabinColor).multiplyScalar(1 - t * 0.72);

    const igniteThreshold = hitEngine
      ? this.profile.fireThreshold + Math.round(this.maxHealth * 0.10)
      : this.profile.fireThreshold;
    if (this.health <= igniteThreshold) {
      this.ignite();
      return { ignited: !wasOnFire, exploded: false };
    }
    return { ignited: false, exploded: false };
  }

  /** Ignite the engine bay — progressive flames burn down to explosion */
  ignite(duration?: number) {
    if (this.exploded || this.onFire) return;
    this.onFire = true;
    this.fireExtinguished = false;
    this.fireClaimed = false;
    this.burnDuration = duration ?? (CONFIG.combat.carBurnDuration * (0.85 + Math.random() * 0.3));
    this.burnTimer = this.burnDuration;
    this.fireIntensity = 0.35;
    this.kickSuspension(-0.06, 0.04, 0.03);
  }

  /** True when this vehicle is actively burning or smoldering post-explosion and awaits Vigili del Fuoco 115 */
  get needsFireResponse(): boolean {
    return (this.onFire || (this.exploded && this.smolderingTimer > 0)) && !this.fireExtinguished && !this.fireClaimed;
  }

  /** True when residual flames/smoke should still render on this vehicle */
  get isSmoldering(): boolean {
    return this.exploded && this.smolderingTimer > 0 && !this.fireExtinguished;
  }

  /** Step active vehicle fire or post-explosion smolder; returns true on the exact frame the vehicle detonates */
  stepFire(dt: number): boolean {
    if (this.exploded) {
      if (this.smolderingTimer > 0 && !this.fireExtinguished) {
        this.smolderingTimer = Math.max(0, this.smolderingTimer - dt);
        const smolderFrac = clamp(this.smolderingTimer / 48, 0, 1);
        const flicker = 0.72 + 0.28 * Math.sin(this.time * 18 + this.x);
        this.ensureUniqueDamageMats();
        this.mesh.bodyMat.emissive.copy(this.fireEmissive);
        this.mesh.bodyMat.emissiveIntensity = smolderFrac > 0 ? (0.08 + smolderFrac * 0.26) * flicker : 0;
        if (this.smolderingTimer <= 0) {
          this.mesh.bodyMat.emissive.setHex(0x000000);
          this.mesh.bodyMat.emissiveIntensity = 0;
        }
      }
      return false;
    }
    if (!this.onFire) return false;
    this.burnTimer -= dt;
    const progress = clamp(1 - this.burnTimer / Math.max(0.1, this.burnDuration), 0, 1);
    this.fireIntensity = 0.35 + progress * 0.95;
    this.health = Math.max(0, (1 - progress) * this.profile.fireThreshold);
    const flicker = 0.7 + 0.3 * Math.sin(this.time * 24 + this.x);
    this.ensureUniqueDamageMats();
    this.mesh.bodyMat.emissive.copy(this.fireEmissive);
    this.mesh.bodyMat.emissiveIntensity = (0.12 + progress * 0.52) * flicker;
    if (this.burnTimer <= 0) {
      this.explode();
      return true;
    }
    return false;
  }

  /** Extinguish active engine fire or post-explosion smolder (Vigili del Fuoco 115) */
  extinguish() {
    this.onFire = false;
    this.fireIntensity = 0;
    this.burnTimer = 0;
    this.smolderingTimer = 0;
    this.fireExtinguished = true;
    this.fireClaimed = false;
    if (this.hasUniqueDamageMats) {
      this.mesh.bodyMat.emissive.setHex(0x000000);
      this.mesh.bodyMat.emissiveIntensity = 0;
    }
    if (!this.exploded) {
      this.health = Math.max(this.health, this.profile.fireThreshold + 24);
    }
  }

  /** explode — turns the car into a burnt-out wreck */
  explode() {
    if (this.exploded) return;
    this.ensureUniqueDamageMats();
    this.exploded = true;
    this.onFire = false;
    this.fireIntensity = 0;
    this.burnTimer = 0;
    this.smolderingTimer = 48;
    this.fireExtinguished = false;
    this.health = 0;
    this.mesh.bodyMat.emissive.copy(this.fireEmissive);
    this.mesh.bodyMat.emissiveIntensity = 0.28;
    this.mesh.bodyMat.color.copy(this.bodyColor).multiplyScalar(0.32);
    this.mesh.cabinMat.color.copy(this.cabinColor).multiplyScalar(0.24);
    this.setTaillightState('off');
    if (this.mesh.lightBar) {
      this.mesh.lightBar.left.visible = false;
      this.mesh.lightBar.right.visible = false;
    }
    if (this.mesh.chassisGroup) {
      this.mesh.chassisGroup.rotation.set(0.03, 0, 0.055);
      this.mesh.chassisGroup.position.y = -0.06;
    } else {
      this.mesh.group.rotation.z = 0.045;
    }
    this.speed = 0; this.vx = 0; this.vz = 0; this.lat = 0;
    this.controlled = false;
    this.aiDriven = false;
    this.setCockpitView(false);
  }

  /** hood position for engine smoke (world-ish, local) */
  getHoodWorld(): { x: number; z: number } {
    const fx = this.forwardX, fz = this.forwardZ;
    const nz = this.mesh.dims.noseZ * 0.9 * this.visualScale;
    this._hoodWorld.x = this.x + fx * nz;
    this._hoodWorld.z = this.z + fz * nz;
    return this._hoodWorld;
  }

  /** cheap idle animation for parked cars (police/ambulance beacon, parked kickstand, settled suspension) */
  tickIdle(dt: number) {
    this.time += dt;
    if (this.exploded) return;
    if (this.mesh.chassisGroup && (Math.abs(this.suspPitch) > 1e-3 || Math.abs(this.suspRoll) > 1e-3 || Math.abs(this.suspHeave) > 1e-3 || Math.abs(this.suspHeaveVel) > 1e-3)) {
      const subDt = Math.min(dt, 0.04);
      this.suspPitchVel += (-this.suspPitch * 34 - this.suspPitchVel * 7.5) * subDt;
      this.suspPitch += this.suspPitchVel * subDt;
      this.suspRollVel += (-this.suspRoll * 34 - this.suspRollVel * 7.5) * subDt;
      this.suspRoll += this.suspRollVel * subDt;
      this.suspHeaveVel += (-this.suspHeave * 40 - this.suspHeaveVel * 8.0) * subDt;
      this.suspHeave += this.suspHeaveVel * subDt;
      this.mesh.chassisGroup.rotation.x = this.suspPitch;
      this.mesh.chassisGroup.rotation.z = this.suspRoll;
      this.mesh.chassisGroup.position.y = this.suspHeave;
    }
    if (this.mesh.leanGroup && !this.controlled && !this.aiDriven) {
      this.leanAngle = THREE.MathUtils.lerp(this.leanAngle, PARKED_KICKSTAND_LEAN, damp(6, dt));
      this.mesh.leanGroup.rotation.z = this.leanAngle;
    }
    if (this.mesh.lightBar) {
      if (this.type === 'garbage') {
        const active = this.forceSiren || this.aiDriven;
        const phase = Math.sin(this.time * 10);
        (this.mesh.lightBar.left.material as THREE.MeshStandardMaterial).emissiveIntensity = active && phase > -0.15 ? 2.8 : 0.25;
        (this.mesh.lightBar.right.material as THREE.MeshStandardMaterial).emissiveIntensity = active && phase <= 0.15 ? 2.8 : 0.25;
      } else {
        const isBlueDual = this.type === 'ambulance' || this.type === 'carabinieri' || this.type === 'firetruck';
        const active =
          this.forceSiren ||
          ((this.type === 'police' || this.type === 'carabinieri') && Math.sin(this.time * 2.2) > 0);
        const phase = Math.sin(this.time * (isBlueDual ? 22 : 16));
        (this.mesh.lightBar.left.material as THREE.MeshStandardMaterial).emissiveIntensity = active && phase > 0 ? 3.1 : 0.25;
        (this.mesh.lightBar.right.material as THREE.MeshStandardMaterial).emissiveIntensity = active && phase <= 0 ? 3.1 : 0.25;
      }
    }
  }

  /** distance to a point */
  distTo(px: number, pz: number) {
    const dx = this.x - px, dz = this.z - pz;
    return Math.sqrt(dx * dx + dz * dz);
  }
}
