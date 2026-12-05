import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ArcadeCar } from '../vehicles/ArcadeCar';
import type { City } from '../world/City';
import { mulberry32, clamp, angleDiff, damp, lerp } from '../utils';
import { CONFIG } from '../config';
import type { NpcShotEvent } from '../people/GangMember';
import type { OrientedAABB } from '../world/orientedFrame';
import { circleIntersectsColliderList, getColliderGrid, type SpatialCircle } from '../world/colliderGrid';
import { isPointInSea } from '../world/cataniaCoastline';
import {
  STADIO_VEHICLE_PORTALS,
  computeVehicleAvoidance,
  findNearestRoadClearPoint,
  isInsideStadioBowl,
  isSegmentClear,
  pickBestStadioPortal,
  planEmergencyRoute,
  sampleObstacleFeelers,
  type ObstacleVehicleLike,
  type RouteWaypoint,
} from './emergencyRouting';

export interface PoliceTarget {
  x: number;
  z: number;
  y?: number;
  onFoot?: boolean;
  speed?: number;
  alive?: boolean;
}

export interface PoliceCombatHooks {
  hasLineOfSight: (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number) => boolean;
  onShot: (shot: NpcShotEvent) => void;
  onDismount?: (count: number) => void;
}

type Role = 'chaser' | 'flankL' | 'interceptor' | 'flankR';
type Mode = 'chase' | 'reverse';

// Shared geometry & material cache for articulated Polizia di Stato officers
const _poGeo = new Map<string, THREE.BufferGeometry>();
const _poMat = new Map<string, THREE.MeshStandardMaterial>();
function poGeo(key: string, fn: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = _poGeo.get(key);
  if (!g) { g = fn(); _poGeo.set(key, g); }
  return g;
}
function poMat(key: string, fn: () => THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  let m = _poMat.get(key);
  if (!m) { m = fn(); _poMat.set(key, m); }
  return m;
}

export type OfficerRole = 'assault' | 'cover' | 'enforcer';
export type LawEnforcementFaction = 'police' | 'carabinieri';

/** Articulated Polizia di Stato / Arma dei Carabinieri foot officer — tactical roles, pre-shot telegraph glow & tracers. */
export class PoliceOfficer {
  group = new THREE.Group();
  x = 0;
  z = 0;
  heading = 0;
  baseGroundY = 0;
  hp = 2.4;
  maxHp = 2.4;
  role: OfficerRole = 'assault';
  faction: LawEnforcementFaction = 'police';
  alive = true;
  emsClaimed = false;
  emsAssessed = false;
  state: 'pursue' | 'reboard' | 'dead' = 'pursue';
  cruiser: ArcadeCar | null = null;
  inCover = false;

  private poseSettled = false;
  private rng: () => number;
  private speed = 4.6;
  private bobT = 0;
  private time = 0;
  private flinchT = 0;
  private flinchVX = 0;
  private flinchVZ = 0;
  private fireCd = 0.7;
  private burstLeft = 0;
  private telegraphT = 0;
  private coverX = 0;
  private coverZ = 0;
  private hasCoverSpot = false;
  private coverSearchCd = 0;
  private coverPeekPhase = 0;
  private crouchAlpha = 0;
  private aimBlend = 0;
  private strafeDir = 1;
  private strafeT = 0;
  private deathT = 0;
  private deathTiltZ = 0;
  private _pos3 = new THREE.Vector3();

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
  private uniformMat: THREE.MeshStandardMaterial;
  private telegraphMesh: THREE.Mesh;
  private telegraphMat: THREE.MeshBasicMaterial;
  private bloodPool: THREE.Mesh;

  constructor(
    x: number,
    z: number,
    groundY: number,
    heading: number,
    rng: () => number,
    role?: OfficerRole,
    faction: LawEnforcementFaction = 'police',
  ) {
    this.x = x;
    this.z = z;
    this.baseGroundY = groundY;
    this.heading = heading;
    this.rng = rng;
    this.faction = faction;
    const roll = rng();
    this.role = role ?? (roll < 0.38 ? 'cover' : roll < 0.74 ? 'assault' : 'enforcer');
    const ccBonusHp = faction === 'carabinieri' ? 0.35 : 0;
    if (this.role === 'cover') {
      this.hp = 2.2 + ccBonusHp;
      this.speed = 4.4;
    } else if (this.role === 'enforcer') {
      this.hp = 3.0 + ccBonusHp;
      this.speed = 4.9;
    } else {
      this.hp = 2.4 + ccBonusHp;
      this.speed = 4.75;
    }
    this.maxHp = this.hp;
    this.strafeDir = rng() < 0.5 ? 1 : -1;
    this.fireCd = 0.55 + rng() * 0.45;
    this.coverPeekPhase = rng() * 2.4;
    this.aimBlend = 0.85;

    const isCC = faction === 'carabinieri';
    // Uniform materials: Polizia di Stato (navy + sky-blue) vs Arma dei Carabinieri (midnight black + crimson + white bandolier)
    this.uniformMat = new THREE.MeshStandardMaterial({
      color: isCC ? 0x111520 : 0x1a3052,
      roughness: 0.72,
      metalness: 0.08,
    });
    const pantsMat = poMat(isCC ? 'cc_pants' : 'po_pants', () => new THREE.MeshStandardMaterial({
      color: isCC ? 0x0f1219 : 0x16253d,
      roughness: 0.8,
    }));
    const accentMat = poMat(isCC ? 'cc_accent' : 'po_accent', () => new THREE.MeshStandardMaterial({
      color: isCC ? 0xd21d2d : 0x4ca6f5,
      roughness: 0.52,
    }));
    const beltMat = poMat('po_belt', () => new THREE.MeshStandardMaterial({ color: 0xf1f4f8, roughness: 0.45 }));
    const goldMat = poMat(isCC ? 'cc_silver' : 'po_gold', () => new THREE.MeshStandardMaterial({
      color: isCC ? 0xe4eaf2 : 0xe8be4a,
      roughness: 0.25,
      metalness: 0.85,
    }));
    const skinMat = poMat('po_skin', () => new THREE.MeshStandardMaterial({ color: 0xdfad84, roughness: 0.56 }));
    const bootMat = poMat('po_boot', () => new THREE.MeshStandardMaterial({ color: 0x171a20, roughness: 0.65 }));
    const gunMat = poMat('po_gun', () => new THREE.MeshStandardMaterial({ color: 0x1d2128, roughness: 0.35, metalness: 0.78 }));

    const rig = new THREE.Group();
    rig.scale.set(0.74, 0.74, 0.74);
    this.group.add(rig);

    this.pelvisPivot.position.set(0, 1.0, 0);
    rig.add(this.pelvisPivot);

    const pelvis = new THREE.Mesh(poGeo('po_pelvis', () => new RoundedBoxGeometry(0.52, 0.2, 0.32, 2, 0.08)), pantsMat);
    pelvis.castShadow = true;
    this.pelvisPivot.add(pelvis);

    const belt = new THREE.Mesh(poGeo('po_belt', () => new RoundedBoxGeometry(0.55, 0.075, 0.35, 1, 0.025)), beltMat);
    belt.position.y = 0.08;
    this.pelvisPivot.add(belt);

    this.torsoPivot.position.set(0, 0.1, 0);
    this.pelvisPivot.add(this.torsoPivot);

    const torso = new THREE.Mesh(poGeo('po_torso', () => new RoundedBoxGeometry(0.58, 0.58, 0.34, 2, 0.1)), this.uniformMat);
    torso.position.y = 0.3;
    torso.castShadow = true;
    this.torsoPivot.add(torso);

    // Faction chest insignia (Polizia sky-blue chest band vs Carabinieri crimson trim + iconic white diagonal bandolier)
    const chestBand = new THREE.Mesh(poGeo('po_band', () => new RoundedBoxGeometry(0.60, 0.075, 0.36, 1, 0.02)), accentMat);
    chestBand.position.y = isCC ? 0.52 : 0.44;
    this.torsoPivot.add(chestBand);

    if (isCC) {
      const bandolier = new THREE.Mesh(poGeo('cc_bandolier', () => new RoundedBoxGeometry(0.085, 0.68, 0.365, 1, 0.02)), beltMat);
      bandolier.position.set(0, 0.31, 0);
      bandolier.rotation.z = 0.52;
      this.torsoPivot.add(bandolier);
    }

    const badge = new THREE.Mesh(poGeo('po_badge', () => new THREE.CylinderGeometry(0.045, 0.045, 0.02, 8).rotateX(Math.PI / 2)), goldMat);
    badge.position.set(0.14, 0.44, 0.18);
    this.torsoPivot.add(badge);

    // Head + peaked cap
    this.headPivot.position.set(0, 0.7, 0.02);
    this.torsoPivot.add(this.headPivot);

    const head = new THREE.Mesh(poGeo('po_head', () => new THREE.SphereGeometry(0.22, 12, 10)), skinMat);
    head.position.y = 0.12;
    head.castShadow = true;
    this.headPivot.add(head);

    const capCrown = new THREE.Mesh(poGeo('po_cap', () => new THREE.CylinderGeometry(0.24, 0.20, 0.12, 12)), this.uniformMat);
    capCrown.position.set(0, 0.27, -0.01);
    this.headPivot.add(capCrown);

    if (isCC) {
      const capBand = new THREE.Mesh(poGeo('cc_cap_band', () => new THREE.CylinderGeometry(0.208, 0.206, 0.042, 12)), accentMat);
      capBand.position.set(0, 0.225, -0.01);
      this.headPivot.add(capBand);
    }

    const capVisor = new THREE.Mesh(poGeo('po_visor', () => new RoundedBoxGeometry(0.26, 0.03, 0.18, 1, 0.01)), bootMat);
    capVisor.position.set(0, 0.21, 0.18);
    capVisor.rotation.x = 0.14;
    this.headPivot.add(capVisor);

    const capEmblem = new THREE.Mesh(poGeo('po_emblem', () => new THREE.BoxGeometry(0.07, 0.06, 0.03)), goldMat);
    capEmblem.position.set(0, 0.27, 0.20);
    this.headPivot.add(capEmblem);

    // Arms + service weapon (pistol or tactical carbine for assault/enforcer)
    const upperArmGeo = poGeo('po_uarm', () => new THREE.CapsuleGeometry(0.085, 0.22, 4, 8));
    const foreArmGeo = poGeo('po_farm', () => new THREE.CapsuleGeometry(0.072, 0.20, 4, 8));
    const handGeo = poGeo('po_hand', () => new THREE.SphereGeometry(0.072, 8, 6));
    const buildArm = (shoulder: THREE.Group, elbow: THREE.Group, side: 1 | -1) => {
      shoulder.position.set(side * 0.35, 0.52, 0);
      this.torsoPivot.add(shoulder);
      const u = new THREE.Mesh(upperArmGeo, this.uniformMat);
      u.position.y = -0.15;
      u.castShadow = true;
      shoulder.add(u);
      elbow.position.set(0, -0.30, 0);
      shoulder.add(elbow);
      const f = new THREE.Mesh(foreArmGeo, this.uniformMat);
      f.position.y = -0.14;
      f.castShadow = true;
      elbow.add(f);
      const h = new THREE.Mesh(handGeo, skinMat);
      h.position.y = -0.28;
      elbow.add(h);
    };
    buildArm(this.leftShoulder, this.leftElbow, 1);
    buildArm(this.rightShoulder, this.rightElbow, -1);

    const weapon = new THREE.Group();
    weapon.position.set(0, -0.32, 0.07);
    const isCarbine = this.role === 'assault' || this.role === 'enforcer';
    const slide = new THREE.Mesh(
      isCarbine
        ? poGeo('po_carbine', () => new RoundedBoxGeometry(0.065, 0.095, 0.46, 1, 0.015))
        : poGeo('po_slide', () => new RoundedBoxGeometry(0.055, 0.08, 0.28, 1, 0.012)),
      gunMat,
    );
    slide.position.set(0, 0.025, isCarbine ? 0.16 : 0.08);
    const grip = new THREE.Mesh(poGeo('po_grip', () => new RoundedBoxGeometry(0.048, 0.13, 0.07, 1, 0.01)), bootMat);
    grip.position.set(0, -0.04, -0.02);
    grip.rotation.x = 0.25;
    weapon.add(slide, grip);

    // Pre-shot muzzle telegraph sphere (warm orange-red flash right before firing)
    this.telegraphMat = new THREE.MeshBasicMaterial({
      color: 0xff6b35,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.telegraphMesh = new THREE.Mesh(
      poGeo('po_telegraph', () => new THREE.SphereGeometry(0.095, 8, 6)),
      this.telegraphMat,
    );
    this.telegraphMesh.position.set(0, 0.03, isCarbine ? 0.42 : 0.25);
    this.telegraphMesh.visible = false;
    weapon.add(this.telegraphMesh);

    this.rightElbow.add(weapon);

    // Legs
    const thighGeo = poGeo('po_thigh', () => new THREE.CapsuleGeometry(0.11, 0.28, 4, 8));
    const calfGeo = poGeo('po_calf', () => new THREE.CylinderGeometry(0.092, 0.076, 0.34, 8));
    const bootGeo = poGeo('po_bootg', () => new RoundedBoxGeometry(0.14, 0.1, 0.26, 1, 0.03));
    const buildLeg = (hip: THREE.Group, knee: THREE.Group, side: 1 | -1) => {
      hip.position.set(side * 0.15, -0.06, 0);
      this.pelvisPivot.add(hip);
      const th = new THREE.Mesh(thighGeo, pantsMat);
      th.position.y = -0.2;
      th.castShadow = true;
      hip.add(th);
      knee.position.set(0, -0.42, 0);
      hip.add(knee);
      const cf = new THREE.Mesh(calfGeo, pantsMat);
      cf.position.y = -0.19;
      cf.castShadow = true;
      knee.add(cf);
      const bt = new THREE.Mesh(bootGeo, bootMat);
      bt.position.set(0, -0.40, 0.035);
      knee.add(bt);
    };
    buildLeg(this.leftHip, this.leftKnee, 1);
    buildLeg(this.rightHip, this.rightKnee, -1);

    // Crimson decal revealed on permanent death (shared across all officers)
    const bloodMat = poMat('po_blood_mat', () => new THREE.MeshBasicMaterial({ color: 0x6f1116, transparent: true, opacity: 0.72, depthWrite: false }) as unknown as THREE.MeshStandardMaterial);
    this.bloodPool = new THREE.Mesh(poGeo('po_blood', () => new THREE.CircleGeometry(0.65, 14).rotateX(-Math.PI / 2)), bloodMat);
    this.bloodPool.position.set(0, 0.035, 0.40);
    this.bloodPool.visible = false;
    this.group.add(this.bloodPool);

    this.group.rotation.order = 'YXZ';
    this.group.position.set(x, groundY, z);
    this.group.rotation.y = heading;
  }

  get pos3() {
    this._pos3.set(this.x, this.baseGroundY, this.z);
    return this._pos3;
  }

  setPos(x: number, z: number, groundY = this.baseGroundY) {
    this.x = x;
    this.z = z;
    this.baseGroundY = groundY;
    this.group.position.set(x, groundY, z);
  }

  get isDead(): boolean { return !this.alive; }
  get isInjured(): boolean { return false; }

  private beingCarried = false;
  private loaded = false;

  get isLoaded(): boolean { return this.loaded; }

  get needsMedicalAttention(): boolean {
    return !this.alive && !this.emsAssessed && !this.beingCarried && !this.loaded;
  }

  /** Positioned horizontally between two 118 paramedics while being carried to the ambulance. */
  setCarryPosition(x: number, y: number, z: number, heading: number) {
    if (this.alive || this.loaded) return;
    this.beingCarried = true;
    this.poseSettled = true;
    this.bloodPool.visible = false;
    this.x = x;
    this.z = z;
    this.baseGroundY = y;
    this.heading = heading;
    this.group.rotation.y = heading;
    this.group.rotation.x = 1.54;
    this.group.rotation.z = 0;
    this.group.position.set(x, y + 0.72, z);
  }

  /** Drop fallen officer back onto ground if ambulance is hijacked/destroyed mid-carry. */
  dropFromCarry(groundY: number) {
    if (!this.beingCarried) return;
    this.beingCarried = false;
    this.emsClaimed = false;
    this.baseGroundY = groundY;
    this.group.position.set(this.x, groundY + 0.14, this.z);
    this.bloodPool.visible = true;
  }

  /** Hide fallen officer once loaded into the rear of a 118 ambulance. */
  finishLoadedByParamedic() {
    this.loaded = true;
    this.beingCarried = false;
    this.emsClaimed = false;
    this.emsAssessed = true;
    this.poseSettled = true;
    this.bloodPool.visible = false;
    this.group.visible = false;
  }

  hit(vx: number, vz: number, dmg = 1): 'flinch' | 'dead' {
    if (!this.alive) return 'dead';
    this.hp -= dmg;
    this.flinchT = 0.26;
    this.flinchVX = vx * 0.52;
    this.flinchVZ = vz * 0.52;
    // Taking fire interrupts telegraph briefly & pushes cover officers to seek shelter
    this.telegraphT = 0;
    this.telegraphMesh.visible = false;
    if (this.hp <= 0) {
      this.alive = false;
      this.state = 'dead';
      this.poseSettled = false;
      this.emsAssessed = false;
      this.deathT = 0;
      this.deathTiltZ = (this.rng() - 0.5) * 0.55;
      this.uniformMat.emissiveIntensity = 0;
      this.uniformMat.color.setHex(0x162235);
      this.bloodPool.visible = true;
      return 'dead';
    }
    this.uniformMat.emissive.setHex(0xffffff);
    this.uniformMat.emissiveIntensity = 0.85;
    return 'flinch';
  }

  killByImpact(vx: number, vz: number): boolean {
    if (!this.alive) return false;
    this.hp = 0;
    return this.hit(vx, vz, 3) === 'dead';
  }

  /** Search nearby building/prop colliders for a flanking cover corner shielded from target (O(1) spatial hash) */
  private findNearbyCover(targetX: number, targetZ: number, colliders: OrientedAABB[]): boolean {
    let bestScore = Infinity;
    let bx = 0;
    let bz = 0;
    const maxSearchDist = 20;
    const grid = getColliderGrid(colliders);
    grid.forEachInAABB(
      this.x - maxSearchDist,
      this.x + maxSearchDist,
      this.z - maxSearchDist,
      this.z + maxSearchDist,
      (c) => {
        const cx = (c.minX + c.maxX) * 0.5;
        const cz = (c.minZ + c.maxZ) * 0.5;
        const dx = cx - targetX;
        const dz = cz - targetZ;
        const dl = Math.hypot(dx, dz) || 1;
        const hw = (c.maxX - c.minX) * 0.5;
        const hd = (c.maxZ - c.minZ) * 0.5;
        if (hw > 30 || hd > 30) return;
        const perpX = -dz / dl;
        const perpZ = dx / dl;
        const side = this.strafeDir;
        const sx = cx + (dx / dl) * (Math.min(hw, hd) + 1.15) + perpX * side * 1.1;
        const sz = cz + (dz / dl) * (Math.min(hw, hd) + 1.15) + perpZ * side * 1.1;
        const distPlayer = Math.hypot(sx - targetX, sz - targetZ);
        if (distPlayer < 8.5 || distPlayer > 34) return;
        const distMe = Math.hypot(sx - this.x, sz - this.z);
        if (distMe > maxSearchDist) return;
        if (this.collidesWall(sx, sz, colliders)) return;
        const score = distMe + Math.abs(distPlayer - 17) * 0.55;
        if (score < bestScore) {
          bestScore = score;
          bx = sx;
          bz = sz;
        }
      },
    );
    if (bestScore < Infinity) {
      this.coverX = bx;
      this.coverZ = bz;
      this.hasCoverSpot = true;
      return true;
    }
    this.hasCoverSpot = false;
    return false;
  }

  update(
    dt: number,
    target: PoliceTarget,
    colliders: OrientedAABB[],
    getGroundY: (x: number, z: number) => number,
    hooks?: PoliceCombatHooks,
  ): boolean {
    if (this.loaded || this.beingCarried) return false;
    this.time += dt;
    this.baseGroundY = getGroundY(this.x, this.z);

    if (!this.alive) {
      this.telegraphMesh.visible = false;
      if (this.poseSettled) return false;
      this.deathT = Math.min(1, this.deathT + dt * 3.5);
      const ease = 1 - Math.pow(1 - this.deathT, 3);
      this.x += this.flinchVX * dt;
      this.z += this.flinchVZ * dt;
      this.flinchVX *= Math.exp(-4.5 * dt);
      this.flinchVZ *= Math.exp(-4.5 * dt);
      this.group.rotation.x = lerp(0, 1.46, ease);
      this.group.rotation.z = lerp(0, this.deathTiltZ, ease);
      this.group.position.set(this.x, this.baseGroundY + lerp(0, 0.25, ease), this.z);
      this.bloodPool.rotation.x = -this.group.rotation.x;
      const lk = damp(10, dt);
      this.leftShoulder.rotation.z = lerp(this.leftShoulder.rotation.z, 0.65, lk);
      this.rightShoulder.rotation.z = lerp(this.rightShoulder.rotation.z, -0.58, lk);
      this.leftShoulder.rotation.x = lerp(this.leftShoulder.rotation.x, -0.45, lk);
      this.rightShoulder.rotation.x = lerp(this.rightShoulder.rotation.x, -0.35, lk);
      if (this.deathT >= 1 && Math.hypot(this.flinchVX, this.flinchVZ) < 0.08) {
        this.poseSettled = true;
      }
      return false;
    }

    if (this.flinchT > 0) {
      this.flinchT = Math.max(0, this.flinchT - dt);
      this.x += this.flinchVX * dt;
      this.z += this.flinchVZ * dt;
      this.flinchVX *= Math.exp(-5 * dt);
      this.flinchVZ *= Math.exp(-5 * dt);
    }
    if (this.uniformMat.emissiveIntensity > 0) {
      this.uniformMat.emissiveIntensity = Math.max(0, this.uniformMat.emissiveIntensity - dt * 3.5);
    }

    this.fireCd = Math.max(0, this.fireCd - dt);
    this.coverSearchCd = Math.max(0, this.coverSearchCd - dt);
    const pdx = target.x - this.x;
    const pdz = target.z - this.z;
    const pDist = Math.hypot(pdx, pdz);

    // Reboard cruiser if suspect escaped far away in a vehicle and cruiser is healthy
    if (this.state === 'reboard' && this.cruiser && !this.cruiser.exploded && !this.cruiser.onFire) {
      this.inCover = false;
      this.telegraphT = 0;
      this.telegraphMesh.visible = false;
      const cdx = this.cruiser.x - this.x;
      const cdz = this.cruiser.z - this.z;
      const cd = Math.hypot(cdx, cdz);
      if (cd < 3.0) {
        return true; // signal reboarded!
      }
      const h = Math.atan2(cdx, cdz);
      this.heading += angleDiff(h, this.heading) * damp(9, dt);
      const step = this.speed * 1.1 * dt;
      const nx = this.x + (cdx / (cd || 1)) * step;
      const nz = this.z + (cdz / (cd || 1)) * step;
      if (!this.collidesWall(nx, nz, colliders)) {
        this.x = nx; this.z = nz;
      } else if (!this.collidesWall(nx, this.z, colliders)) {
        this.x = nx;
      } else if (!this.collidesWall(this.x, nz, colliders)) {
        this.z = nz;
      }
      this.bobT += dt * 11;
      this.aimBlend = lerp(this.aimBlend, 0, damp(8, dt));
      this.crouchAlpha = lerp(this.crouchAlpha, 0, damp(9, dt));
      this.applyPose(dt, true);
      return false;
    }

    if (
      this.cruiser &&
      !this.cruiser.exploded &&
      !this.cruiser.onFire &&
      pDist > CONFIG.police.reboardDist &&
      !target.onFoot &&
      (target.speed ?? 0) > 8
    ) {
      this.state = 'reboard';
      return false;
    }

    // Pursue & engage suspect on foot with tactical role behavior
    const ty = target.y ?? getGroundY(target.x, target.z);
    const eyeY = this.baseGroundY + (1.35 - this.crouchAlpha * 0.34);
    const hasLos = target.alive !== false && pDist < CONFIG.police.officerRange + 14 &&
      (!hooks || hooks.hasLineOfSight(this.x, eyeY, this.z, target.x, ty + 1.08, target.z));

    const aimHeading = Math.atan2(pdx, pdz);
    this.heading += angleDiff(aimHeading, this.heading) * damp(9.5, dt);

    this.strafeT -= dt;
    if (this.strafeT <= 0) {
      this.strafeT = 1.4 + this.rng() * 1.6;
      this.strafeDir = -this.strafeDir;
    }

    // Cover-role officers periodically pick a collider corner to crouch & peek from
    let wantCrouch = false;
    let mx = 0, mz = 0;
    const dSafe = pDist || 1;
    this.inCover = false;

    // Cover-role officers — or any wounded officer seeking shelter — pick a collider corner to crouch & peek from
    const wantsCoverTactic =
      (this.role === 'cover' || this.hp < this.maxHp * 0.65) &&
      pDist < 36 &&
      pDist > 7.5;
    if (wantsCoverTactic) {
      if (!this.hasCoverSpot && this.coverSearchCd <= 0) {
        this.findNearbyCover(target.x, target.z, colliders);
        this.coverSearchCd = 2.6;
      }
      if (this.hasCoverSpot) {
        const cdx = this.coverX - this.x;
        const cdz = this.coverZ - this.z;
        const cDist = Math.hypot(cdx, cdz);
        if (cDist > 1.1) {
          mx = cdx / cDist;
          mz = cdz / cDist;
        } else {
          this.inCover = true;
          this.coverPeekPhase += dt;
          // Duck behind cover between volleys, pop up to shoot
          const cycle = this.coverPeekPhase % 3.2;
          wantCrouch = cycle > 1.65 && this.telegraphT <= 0;
        }
      }
    }

    if (!this.inCover && mx === 0 && mz === 0) {
      const idealClose = this.role === 'enforcer' ? 9.5 : 15.5;
      const tooClose = this.role === 'enforcer' ? 5.5 : 9.0;
      if (!hasLos || pDist > idealClose + 4) {
        mx = (pdx / dSafe) * 0.85 + (-pdz / dSafe) * this.strafeDir * 0.35;
        mz = (pdz / dSafe) * 0.85 + (pdx / dSafe) * this.strafeDir * 0.35;
      } else if (pDist < tooClose) {
        mx = (-pdx / dSafe) * 0.72 + (-pdz / dSafe) * this.strafeDir * 0.58;
        mz = (-pdz / dSafe) * 0.72 + (pdx / dSafe) * this.strafeDir * 0.58;
      } else {
        mx = (-pdz / dSafe) * this.strafeDir * 0.65;
        mz = (pdx / dSafe) * this.strafeDir * 0.65;
      }
    }

    this.crouchAlpha = lerp(this.crouchAlpha, wantCrouch ? 1 : 0, damp(11, dt));
    this.aimBlend = lerp(
      this.aimBlend,
      !wantCrouch && hasLos && pDist < CONFIG.police.officerRange ? 1 : 0.25,
      damp(10, dt),
    );

    const mLen = Math.hypot(mx, mz);
    let moving = false;
    if (mLen > 0.1) {
      const spd = hasLos && pDist <= 18 ? this.speed * 0.66 : this.speed;
      const nx = this.x + (mx / mLen) * spd * dt;
      const nz = this.z + (mz / mLen) * spd * dt;
      if (!this.collidesWall(nx, nz, colliders)) {
        this.x = nx;
        this.z = nz;
        moving = true;
      } else if (!this.collidesWall(nx, this.z, colliders)) {
        this.x = nx;
        moving = true;
      } else if (!this.collidesWall(this.x, nz, colliders)) {
        this.z = nz;
        moving = true;
      } else {
        this.strafeDir = -this.strafeDir;
        this.hasCoverSpot = false;
      }
      if (moving) this.bobT += dt * (5.2 + spd * 1.4);
    }

    // Pre-shot muzzle telegraph + burst/single fire with accurate world origin & Halo-balanced 100HP damage
    const canEngage =
      !!hooks &&
      target.alive !== false &&
      hasLos &&
      !wantCrouch &&
      pDist <= CONFIG.police.officerRange + 4 &&
      Math.abs(angleDiff(aimHeading, this.heading)) < 0.45;

    if (canEngage && this.fireCd <= 0 && this.telegraphT <= 0 && this.burstLeft <= 0) {
      // Telegraph for 0.26s before unleashing shot/burst
      this.telegraphT = 0.26;
      this.burstLeft = this.role === 'assault' ? 3 : 1;
    }

    if (this.telegraphT > 0) {
      this.telegraphT = Math.max(0, this.telegraphT - dt);
      this.telegraphMesh.visible = true;
      const pulse = 0.55 + Math.sin(this.time * 42) * 0.45;
      this.telegraphMat.opacity = clamp(0.45 + pulse * 0.55, 0, 1);
      const sc = 0.75 + (1 - this.telegraphT / 0.26) * 0.65;
      this.telegraphMesh.scale.setScalar(sc);
      if (this.telegraphT <= 0) {
        this.telegraphMesh.visible = false;
        if (canEngage && hooks) {
          this.emitShot(target, ty, pdx, pdz, pDist, hooks);
          this.burstLeft = Math.max(0, this.burstLeft - 1);
          this.fireCd = this.burstLeft > 0 ? 0.14 : this.nextVolleyCooldown();
        } else {
          this.burstLeft = 0;
          this.fireCd = 0.5;
        }
      }
    } else if (this.burstLeft > 0 && this.fireCd <= 0) {
      if (canEngage && hooks) {
        this.emitShot(target, ty, pdx, pdz, pDist, hooks);
        this.burstLeft = Math.max(0, this.burstLeft - 1);
        this.fireCd = this.burstLeft > 0 ? 0.14 : this.nextVolleyCooldown();
      } else {
        this.burstLeft = 0;
        this.fireCd = 0.45;
      }
    } else {
      this.telegraphMesh.visible = false;
    }

    this.applyPose(dt, moving);
    return false;
  }

  private nextVolleyCooldown(): number {
    if (this.role === 'assault') return 1.35 + this.rng() * 0.45;
    if (this.role === 'cover') return 1.15 + this.rng() * 0.40;
    return 0.95 + this.rng() * 0.35;
  }

  private emitShot(
    _target: PoliceTarget,
    ty: number,
    pdx: number,
    pdz: number,
    pDist: number,
    hooks: PoliceCombatHooks,
  ) {
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    const fromX = this.x + fx * 0.58;
    const fromY = this.baseGroundY + (1.32 - this.crouchAlpha * 0.32);
    const fromZ = this.z + fz * 0.58;
    const baseSpread = this.role === 'cover' ? 0.036 : this.role === 'assault' ? 0.048 : 0.052;
    const spread = baseSpread + (pDist / CONFIG.police.officerRange) * 0.042;
    const dy = (ty + 1.02) - fromY;
    const bl = Math.hypot(pdx, dy, pdz) || 1;
    const dx = pdx / bl + (this.rng() - 0.5) * spread;
    const dyy = dy / bl + (this.rng() - 0.5) * spread * 0.32;
    const dz = pdz / bl + (this.rng() - 0.5) * spread;
    const dl = Math.hypot(dx, dyy, dz) || 1;
    const damage = this.role === 'enforcer' ? 16 : this.role === 'cover' ? 14 : 11;
    hooks.onShot({
      fromX,
      fromY,
      fromZ,
      dirX: dx / dl,
      dirY: dyy / dl,
      dirZ: dz / dl,
      damage,
      source: 'police',
    });
  }

  private collidesWall(x: number, z: number, colliders: OrientedAABB[]): boolean {
    return circleIntersectsColliderList(x, z, 0.5, colliders);
  }

  private applyPose(dt: number, moving: boolean) {
    const k = damp(11, dt);
    const active = moving ? 1 : 0;
    const s = Math.sin(this.bobT);
    const c = Math.cos(this.bobT);
    const flinch = clamp(this.flinchT / 0.26, 0, 1);
    const cr = this.crouchAlpha;

    this.pelvisPivot.position.y = lerp(this.pelvisPivot.position.y, 1.0 - cr * 0.32 + Math.abs(s) * 0.04 * active, k);
    this.leftHip.rotation.x = lerp(this.leftHip.rotation.x, -s * 0.52 * active - cr * 0.72, k);
    this.rightHip.rotation.x = lerp(this.rightHip.rotation.x, s * 0.52 * active - cr * 0.52, k);
    this.leftKnee.rotation.x = lerp(this.leftKnee.rotation.x, (Math.max(0, c) * 0.65 + 0.05) * active + cr * 1.15, k);
    this.rightKnee.rotation.x = lerp(this.rightKnee.rotation.x, (Math.max(0, -c) * 0.65 + 0.05) * active + cr * 1.02, k);

    this.torsoPivot.rotation.x = lerp(this.torsoPivot.rotation.x, 0.05 * active + cr * 0.24 - flinch * 0.35, k);
    this.torsoPivot.rotation.y = lerp(this.torsoPivot.rotation.y, lerp(s * 0.14 * active, -0.16, this.aimBlend), k);

    const aimR = -1.48;
    const aimL = -1.24;
    this.leftShoulder.rotation.x = lerp(this.leftShoulder.rotation.x, lerp(s * 0.45 * active, aimL, this.aimBlend), k);
    this.rightShoulder.rotation.x = lerp(this.rightShoulder.rotation.x, lerp(-s * 0.45 * active, aimR, this.aimBlend), k);
    this.leftShoulder.rotation.z = lerp(this.leftShoulder.rotation.z, lerp(0.12, -0.22, this.aimBlend), k);
    this.rightShoulder.rotation.z = lerp(this.rightShoulder.rotation.z, lerp(-0.12, 0.05, this.aimBlend), k);
    this.leftElbow.rotation.x = lerp(this.leftElbow.rotation.x, lerp(-0.25, -0.45, this.aimBlend), k);
    this.rightElbow.rotation.x = lerp(this.rightElbow.rotation.x, lerp(-0.25, -0.08, this.aimBlend), k);

    this.group.position.set(this.x, this.baseGroundY, this.z);
    this.group.rotation.y = this.heading;
  }
}

const ROLES: Role[] = ['chaser', 'flankL', 'interceptor', 'flankR'];

/** Parametri di comportamento: modificali qui senza toccare la logica. */
const TUNING = {
  leadMax: 1.4,            // secondi massimi di anticipo sulla posizione del giocatore
  flankDist: 14,           // distanza laterale dei fiancheggiatori (si riduce avvicinandosi)
  blockDist: 28,           // distanza massima davanti al giocatore per l'interceptor
  separationRadius: 7,     // raggio entro cui le volanti si respingono
  separationWeight: 1.1,
  feelerLen: 11,           // lunghezza dei "baffi" per evitare di uscire di strada
  feelerAngle: 0.55,
  feelerBias: 0.7,         // correzione (rad) applicata quando il baffo frontale esce di strada
  steerGain: 2.6,
  cornerSpeed: 14,         // sopra questa velocità frena se la curva è stretta
  driftSpeed: 16,          // sopra questa velocità usa il freno a mano in curve molto strette
  stuckTrigger: 0.7,       // secondi fermo prima di provare la retromarcia
  reverseTime: 0.9,
  maxUnstickTries: 2,      // dopo N retromarce fallite -> teleport di soccorso
  retreatTime: 0.7,        // dopo uno speronamento si defila per non incollarsi al giocatore
  farDistance: 150,        // oltre questa distanza per farTime secondi -> riposizionamento
  farTime: 5,
  spawnMin: 70,            // distanza di spawn preferita dal giocatore
  spawnMax: 170,
  spawnMinFromOthers: 25,
  spawnTries: 8,
  targetVelMax: 90,        // oltre questa velocità stimata si considera un teletrasporto
};

interface PoliceSlot {
  car: ArcadeCar;
  faction: LawEnforcementFaction;
  light: THREE.PointLight;
  stuckT: number;
  ramCd: number;
  role: Role;
  mode: Mode;
  modeT: number;
  reverseSteer: number;
  unstickTries: number;
  freeT: number;
  farT: number;
  retreatT: number;
  officers: PoliceOfficer[];
  dismountCd: number;
  crewDeployed: boolean;
  abandonedT: number;
  waypoints: RouteWaypoint[];
  wpIdx: number;
  replanCd: number;
  lastPlanGoalX: number;
  lastPlanGoalZ: number;
  progressT: number;
  lastProgressX: number;
  lastProgressZ: number;
}

/**
 * Police squad — pre-warmed cruisers + coordinated dismounted Polizia di Stato officers.
 */
export class PoliceAI {
  active: ArcadeCar[] = [];
  /** Currently active foot officers engaging the player */
  officers: PoliceOfficer[] = [];
  /** Permanently fallen officers remaining on the ground */
  fallenOfficers: PoliceOfficer[] = [];
  private slots: PoliceSlot[] = [];
  private slotByCar = new Map<ArcadeCar, PoliceSlot>();
  private sirenLight: THREE.PointLight | null = null;
  private scene: THREE.Scene | null = null;
  private city: City;
  private rng = mulberry32(47);
  private onRam: (speed: number, car: ArcadeCar) => void;
  private targetCount = 0;
  private wantedLevel = 0;
  private carabinieriAnnounced = false;
  onCarabinieriJoin: (() => void) | null = null;
  private respawnTimer = 0;
  private roleCounter = 0;
  private _spawnPos = { x: 0, z: 0 };
  private _goal = { x: 0, z: 0 };

  // stima della velocità del giocatore
  private lastTarget: PoliceTarget | null = null;
  private prevTx = 0;
  private prevTz = 0;
  private hasPrev = false;
  private tvx = 0;
  private tvz = 0;

  constructor(city: City, onRam: (speed: number, car: ArcadeCar) => void) {
    this.city = city;
    this.onRam = onRam;
  }

  attach(scene: THREE.Scene) {
    if (this.scene === scene) return;
    this.scene = scene;
    // Single shared permanently-visible PointLight tracking the closest active police/carabinieri cruiser
    const sharedLight = new THREE.PointLight(0x3a7bd5, 0, 22, 1.8);
    sharedLight.position.set(0, -100, 0);
    sharedLight.visible = true;
    scene.add(sharedLight);
    this.sirenLight = sharedLight;

    for (let i = 0; i < CONFIG.police.maxCars; i++) {
      // Slots 0, 2 = Polizia di Stato; slots 1, 3 = Arma dei Carabinieri (support from 2+ stars)
      const faction: LawEnforcementFaction = i % 2 === 1 ? 'carabinieri' : 'police';
      const car = new ArcadeCar(faction === 'carabinieri' ? 'carabinieri' : 'police', 0, -420 - i * 12, 0);
      car.group.visible = false;
      car.forceSiren = false;
      scene.add(car.group);
      const slot: PoliceSlot = {
        car, faction, light: sharedLight, stuckT: 0, ramCd: 0,
        role: 'chaser', mode: 'chase', modeT: 0, reverseSteer: 0.8,
        unstickTries: 0, freeT: 0, farT: 0, retreatT: 0,
        officers: [], dismountCd: 0, crewDeployed: false, abandonedT: 0,
        waypoints: [], wpIdx: 0, replanCd: 0,
        lastPlanGoalX: 0, lastPlanGoalZ: 0,
        progressT: 0, lastProgressX: 0, lastProgressZ: -420 - i * 12,
      };
      this.slots.push(slot);
      this.slotByCar.set(car, slot);
    }
  }

  setActiveCount(n: number, wantedLevel = n) {
    if (!this.scene) return;
    this.wantedLevel = wantedLevel;
    if (wantedLevel < 2) {
      this.carabinieriAnnounced = false;
    }
    this.targetCount = Math.min(CONFIG.police.maxCars, Math.max(0, n));

    // prune any exploded cars from active list
    for (let i = this.active.length - 1; i >= 0; i--) {
      if (this.active[i].exploded) this.active.splice(i, 1);
    }

    // At 1 star or 0 stars, recall Carabinieri units (only Polizia responds at 1 star)
    if (wantedLevel < 2) {
      for (let i = this.active.length - 1; i >= 0; i--) {
        const car = this.active[i];
        const slot = this.slotByCar.get(car);
        if (slot && slot.faction === 'carabinieri' && !car.controlled) {
          this.active.splice(i, 1);
          car.forceSiren = false;
          car.group.visible = false;
          slot.light.intensity = 0;
        }
      }
    }

    if (this.targetCount > this.active.length) {
      while (this.active.length < this.targetCount) {
        const slot = this.activateSlot();
        if (!slot) break;
        this.active.push(slot.car);
      }
      this.respawnTimer = CONFIG.police.respawnDelay;
    } else if (this.targetCount < this.active.length) {
      while (this.active.length > this.targetCount) {
        const car = this.active.pop()!;
        const slot = this.slotByCar.get(car);
        if (slot) {
          car.forceSiren = false;
          car.group.visible = false;
          slot.light.intensity = 0;
        }
      }
    }
  }

  /** called when a police car explodes */
  removeExploded(car: ArcadeCar) {
    const idx = this.active.indexOf(car);
    if (idx >= 0) this.active.splice(idx, 1);
    const slot = this.slotByCar.get(car);
    if (slot) {
      slot.light.intensity = 0;
      slot.stuckT = 0;
      slot.ramCd = 0;
    }
    if (this.active.length < this.targetCount) {
      this.respawnTimer = CONFIG.police.respawnDelay;
    }
  }

  /** punto di spawn casuale sulla rete stradale */
  private pickSpawnSpot(): { x: number; z: number; heading: number } {
    const routes = this.city.trafficRoutes;
    if (routes && routes.length > 0) {
      const r = routes[Math.floor(this.rng() * routes.length)];
      if (r.kind === 'polyline') {
        const pt = r.points[this.rng() < 0.5 ? 0 : r.points.length - 1];
        return { x: pt[0], z: pt[1], heading: Math.atan2(-pt[0], -pt[1]) };
      }
      const effW = r.width < 7 ? r.width + 1.8 : r.width + 1.5;
      const off = clamp(effW * 0.25, 1.55, 2.35);
      const lane = r.center + off * (this.rng() < 0.5 ? 1 : -1);
      const atMin = this.rng() < 0.5;
      const along = atMin ? r.min + 14 : r.max - 14;
      const x = r.axis === 'x' ? along : lane;
      const z = r.axis === 'x' ? lane : along;
      return { x, z, heading: Math.atan2(-x, -z) };
    }
    const axis = this.rng() < 0.5 ? 'x' : 'z';
    const centers = axis === 'x' ? this.city.roadCentersEW : this.city.roadCentersNS;
    const road = centers[Math.floor(this.rng() * centers.length)];
    const edge = axis === 'x'
      ? (this.rng() < 0.5 ? this.city.bounds.xMin + 14 : this.city.bounds.xMax - 14)
      : (this.rng() < 0.5 ? this.city.bounds.zMin + 14 : this.city.bounds.zMax - 14);
    const lane = road + 1.65 * (this.rng() < 0.5 ? 1 : -1);
    const x = axis === 'x' ? edge : lane;
    const z = axis === 'x' ? lane : edge;
    return { x, z, heading: Math.atan2(-x, -z) };
  }

  /**
   * Sceglie uno spawn a distanza "giusta" dal giocatore (né addosso, né
   * dall'altra parte della mappa) e lontano dalle altre volanti.
   */
  private pickSpawnSpotSmart(exclude?: ArcadeCar): { x: number; z: number; heading: number } {
    const t = this.lastTarget;
    // If target is inside Stadio Angelo Massimino, spawn cruisers outside the North/South tunnel portals facing in!
    if (t && isInsideStadioBowl(t.x, t.z)) {
      const side = (this.roleCounter % 2 === 0) ? 'north' : 'south';
      const portal = STADIO_VEHICLE_PORTALS[side];
      const awayX = portal.outerApproach.x - portal.innerExit.x;
      const awayZ = portal.outerApproach.z - portal.innerExit.z;
      const len = Math.hypot(awayX, awayZ) || 1;
      const sx = clamp(portal.outerApproach.x + (awayX / len) * 18, this.city.bounds.xMin + 12, this.city.bounds.xMax - 12);
      const sz = clamp(portal.outerApproach.z + (awayZ / len) * 18, this.city.bounds.zMin + 12, this.city.bounds.zMax - 12);
      const heading = Math.atan2(portal.tunnelOuter.x - sx, portal.tunnelOuter.z - sz);
      return { x: sx, z: sz, heading };
    }

    let best = this.pickSpawnSpot();
    const safeBest = findNearestRoadClearPoint(
      best.x,
      best.z,
      this.city.colliders,
      2.3,
      this.city.onRoad,
      this.city.circles,
      28,
    );
    best = { x: safeBest.x, z: safeBest.z, heading: best.heading };
    if (!t) return best;

    const ideal = (T_MIN + T_MAX) * 0.5;
    let bestScore = Infinity;
    for (let i = 0; i < TUNING.spawnTries + 4; i++) {
      const raw = i === 0 ? best : this.pickSpawnSpot();
      if (isPointInSea(raw.x, raw.z, -5)) continue;
      if (circleIntersectsColliderList(raw.x, raw.z, 2.3, this.city.colliders)) continue;
      const d = Math.hypot(raw.x - t.x, raw.z - t.z);
      let score = Math.abs(d - ideal);
      if (d < TUNING.spawnMin || d > TUNING.spawnMax) score += 200;
      if (!this.city.onRoad(raw.x, raw.z)) score += 90;
      for (const o of this.active) {
        if (o === exclude) continue;
        if (Math.hypot(raw.x - o.x, raw.z - o.z) < TUNING.spawnMinFromOthers) score += 150;
      }
      if (score < bestScore) { bestScore = score; best = raw; }
      if (score < 30) break; // abbastanza buono
    }
    return best;
  }

  private activateSlot(): PoliceSlot | null {
    const idleSlots = this.slots.filter((s) => !this.active.includes(s.car) && !s.car.controlled);
    if (idleSlots.length === 0) return null;

    let slot: PoliceSlot | undefined;
    if (this.wantedLevel < 2) {
      // 1 star: Polizia di Stato only
      slot = idleSlots.find((s) => s.faction === 'police');
    } else {
      // 2+ stars: guarantee Arma dei Carabinieri support joins alongside Polizia!
      const activePolice = this.active.filter((c) => c.type === 'police').length;
      const activeCarabinieri = this.active.filter((c) => c.type === 'carabinieri').length;
      if (activeCarabinieri === 0) {
        slot = idleSlots.find((s) => s.faction === 'carabinieri') ?? idleSlots[0];
      } else if (activePolice <= activeCarabinieri) {
        slot = idleSlots.find((s) => s.faction === 'police') ?? idleSlots[0];
      } else {
        slot = idleSlots.find((s) => s.faction === 'carabinieri') ?? idleSlots[0];
      }
    }
    if (!slot) return null;

    const spot = this.pickSpawnSpotSmart();
    const gy = this.city.getGroundHeight(spot.x, spot.z);
    slot.car.reset(spot.x, spot.z, spot.heading, gy);
    slot.car.group.visible = true;
    slot.car.forceSiren = true;
    slot.car.justExitedAt = -10;
    slot.light.intensity = 0;
    slot.stuckT = 0;
    slot.ramCd = 0;
    slot.mode = 'chase';
    slot.modeT = 0;
    slot.reverseSteer = 0.8;
    slot.unstickTries = 0;
    slot.freeT = 0;
    slot.farT = 0;
    slot.retreatT = 0;
    slot.crewDeployed = false;
    slot.abandonedT = 0;
    slot.dismountCd = 0;
    slot.officers.length = 0;
    slot.waypoints.length = 0;
    slot.wpIdx = 0;
    slot.replanCd = 0;
    slot.progressT = 0;
    slot.lastProgressX = spot.x;
    slot.lastProgressZ = spot.z;
    slot.role = ROLES[this.roleCounter++ % ROLES.length];
    if (slot.faction === 'carabinieri' && !this.carabinieriAnnounced) {
      this.carabinieriAnnounced = true;
      this.onCarabinieriJoin?.();
    }
    return slot;
  }

  /** stima la velocità del giocatore dalle posizioni successive */
  private trackTarget(dt: number, target: PoliceTarget) {
    this.lastTarget = target;
    if (this.hasPrev && dt > 1e-4) {
      const vx = (target.x - this.prevTx) / dt;
      const vz = (target.z - this.prevTz) / dt;
      if (Math.hypot(vx, vz) > TUNING.targetVelMax) {
        // teletrasporto / respawn del giocatore: azzera la stima
        this.tvx = 0; this.tvz = 0;
      } else {
        const k = Math.min(1, dt * 6);
        this.tvx += (vx - this.tvx) * k;
        this.tvz += (vz - this.tvz) * k;
      }
    }
    this.prevTx = target.x;
    this.prevTz = target.z;
    this.hasPrev = true;
  }

  /** calcola il punto da raggiungere in base al ruolo; scrive in this._goal */
  private computeGoal(slot: PoliceSlot, car: ArcadeCar, target: PoliceTarget, dist: number, speed: number) {
    const tSpeed = Math.hypot(this.tvx, this.tvz);
    const lead = clamp(dist / Math.max(speed, 10), 0, TUNING.leadMax);
    const px = target.x + this.tvx * lead;
    const pz = target.z + this.tvz * lead;

    // direzione "di marcia" del giocatore (o direzione auto->giocatore se fermo)
    let fx: number, fz: number;
    if (tSpeed > 2.5) { fx = this.tvx / tSpeed; fz = this.tvz / tSpeed; }
    else { const d = dist || 1; fx = (target.x - car.x) / d; fz = (target.z - car.z) / d; }
    const perpX = fz, perpZ = -fx;

    let gx = px, gz = pz;

    if (slot.retreatT > 0) {
      // dopo lo speronamento: si sposta di lato per riprendere velocità
      const side = slot.role === 'flankR' ? -1 : 1;
      gx = px + perpX * side * 12;
      gz = pz + perpZ * side * 12;
    } else if (slot.role === 'flankL' || slot.role === 'flankR') {
      const side = slot.role === 'flankL' ? 1 : -1;
      if (tSpeed > 7 && dist < 38) {
        // Tactical PIT box maneuver against a speeding getaway car: close onto rear-quarter fender
        const pitScale = clamp((dist - 5) / 20, 0.25, 1);
        gx = target.x - fx * 3.8 + perpX * side * (4.8 * pitScale + 2.4);
        gz = target.z - fz * 3.8 + perpZ * side * (4.8 * pitScale + 2.4);
      } else {
        const k = clamp((dist - 8) / 22, 0, 1); // vicino al giocatore converge
        gx = px + perpX * side * TUNING.flankDist * k;
        gz = pz + perpZ * side * TUNING.flankDist * k;
      }
    } else if (slot.role === 'interceptor' && tSpeed > 6 && dist > 25) {
      // punta davanti al giocatore per tagliargli la strada
      const ahead = clamp(tSpeed * 1.6, 12, TUNING.blockDist);
      gx = target.x + fx * ahead;
      gz = target.z + fz * ahead;
    }

    this._goal.x = gx;
    this._goal.z = gz;
  }

  update(
    dt: number,
    target: PoliceTarget,
    info: { onRoad: (x: number, z: number) => boolean; colliders: any[]; circles?: readonly SpatialCircle[]; bounds: any },
    getGroundY?: (x: number, z: number) => number,
    hooks?: PoliceCombatHooks,
    otherVehicles: readonly ObstacleVehicleLike[] = [],
  ) {
    if (!this.scene) return;

    this.trackTarget(dt, target);

    // respawn replacement cruisers after a short delay while wanted
    if (this.active.length < this.targetCount) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        const slot = this.activateSlot();
        if (slot) this.active.push(slot.car);
        this.respawnTimer = CONFIG.police.respawnDelay;
      }
    }

    let nearestActiveCar: ArcadeCar | null = null;
    let nearestActiveDist = Infinity;

    for (let i = 0; i < this.active.length; i++) {
      const car = this.active[i];
      if (car.exploded) continue;
      const slot = this.slotByCar.get(car);
      if (!slot) continue;

      const dx = target.x - car.x, dz = target.z - car.z;
      const dist = Math.hypot(dx, dz);
      const speed = car.speedAbs;
      if (dist < nearestActiveDist) {
        nearestActiveDist = dist;
        nearestActiveCar = car;
      }

      // timers
      slot.ramCd = Math.max(0, slot.ramCd - dt);
      slot.retreatT = Math.max(0, slot.retreatT - dt);
      slot.freeT = speed > 5 ? slot.freeT + dt : 0;
      if (slot.freeT > 3) slot.unstickTries = 0;

      // Prune dead officers from slot (fallen bodies stay permanently in fallenOfficers!)
      for (let oi = slot.officers.length - 1; oi >= 0; oi--) {
        if (!slot.officers[oi].alive) {
          slot.officers.splice(oi, 1);
        }
      }

      slot.dismountCd = Math.max(0, slot.dismountCd - dt);

      // If this cruiser already deployed its crew and both officers were eliminated, leave it parked until far/recycled
      if (slot.crewDeployed && slot.officers.length === 0) {
        slot.abandonedT += dt;
        const groundY = getGroundY ? getGroundY(car.x, car.z) : 0;
        car.update(dt, { throttle: speed > 0.8 ? -1 : 0, steer: 0, handbrake: true }, info, groundY, getGroundY);
        if ((dist > 85 && slot.abandonedT > 4) || (slot.abandonedT > 14 && this.officers.length === 0)) {
          const spot = this.pickSpawnSpotSmart(car);
          this.teleport(car, spot.x, spot.z, target, getGroundY);
          slot.crewDeployed = false;
          slot.abandonedT = 0;
          slot.stuckT = 0;
          slot.farT = 0;
          slot.mode = 'chase';
        }
        continue;
      }

      // If this cruiser has dismounted officers actively fighting on foot (or is burning), hold tactical cover position
      if (slot.officers.length > 0 || car.onFire) {
        const canBail = car.onFire && !slot.crewDeployed && this.officers.length < CONFIG.police.maxOfficers;
        if (canBail) {
          const spawned = this.dismountFromCruiser(slot, target, info.colliders, getGroundY);
          if (spawned > 0) hooks?.onDismount?.(spawned);
        }
        const groundY = getGroundY ? getGroundY(car.x, car.z) : 0;
        car.update(dt, { throttle: speed > 1.0 ? -1 : 0, steer: 0, handbrake: true }, info, groundY, getGroundY);
        continue;
      }

      // Determine whether this cruiser has arrived within tactical dismount zone (only if NOT separated by a solid building wall!)
      const carInBowl = isInsideStadioBowl(car.x, car.z);
      const targetInBowl = isInsideStadioBowl(target.x, target.z);
      const targetSlowOrFoot = !!target.onFoot || (target.speed ?? 0) < 9.5;
      const canSpawnMore = this.officers.length < CONFIG.police.maxOfficers;
      const clearDismountSight =
        carInBowl === targetInBowl &&
        dist < CONFIG.police.dismountDist + 8 &&
        isSegmentClear(car.x, car.z, target.x, target.z, info.colliders, 0.75);
      const inApproachBrakeZone =
        canSpawnMore &&
        slot.dismountCd <= 0 &&
        target.alive !== false &&
        targetSlowOrFoot &&
        clearDismountSight;

      // --- volante troppo lontana: riportala nella zona d'azione su una strada sicura ---
      slot.farT = dist > TUNING.farDistance ? slot.farT + dt : 0;
      if (slot.farT > TUNING.farTime) {
        const spot = this.pickSpawnSpotSmart(car);
        this.teleport(car, spot.x, spot.z, target, getGroundY);
        slot.farT = 0;
        slot.stuckT = 0;
        slot.mode = 'chase';
        slot.waypoints.length = 0;
        slot.replanCd = 0;
      }

      // --- controllo progresso spaziale & stallo: retromarcia intelligente verso lato aperto, poi replan stradale ---
      slot.progressT += dt;
      let progressStalled = false;
      if (slot.progressT >= 1.4) {
        const moved = Math.hypot(car.x - slot.lastProgressX, car.z - slot.lastProgressZ);
        slot.lastProgressX = car.x;
        slot.lastProgressZ = car.z;
        slot.progressT = 0;
        if (moved < 1.6 && !inApproachBrakeZone && slot.mode === 'chase') {
          progressStalled = true;
        } else if (moved > 4.5) {
          slot.unstickTries = 0;
        }
      }

      slot.stuckT = !inApproachBrakeZone && speed < 1.1 && slot.mode === 'chase'
        ? slot.stuckT + dt
        : (speed < 1.1 && !inApproachBrakeZone ? slot.stuckT : 0);

      const feelLook = clamp(10 + speed * 0.45, 10, 22);
      const feelers = sampleObstacleFeelers(
        car.x,
        car.z,
        car.heading,
        feelLook,
        info.colliders,
        info.circles ?? this.city.circles,
        1.15,
      );

      if (!inApproachBrakeZone && slot.mode === 'chase' && (slot.stuckT > TUNING.stuckTrigger || progressStalled)) {
        if (slot.unstickTries >= TUNING.maxUnstickTries || slot.stuckT > CONFIG.police.stuckRescueDelay) {
          const spot = this.spawnPointNear(target, car, 34, info);
          this.teleport(car, spot.x, spot.z, target, getGroundY);
          slot.unstickTries = 0;
          slot.waypoints.length = 0;
          slot.replanCd = 0;
        } else {
          slot.mode = 'reverse';
          slot.modeT = TUNING.reverseTime + 0.25;
          slot.reverseSteer = feelers.bestReverseSteer;
          slot.unstickTries++;
          slot.replanCd = 0;
        }
        slot.stuckT = 0;
      }

      // Fast tactical arrival braking & immediate 2-officer dismount
      if (inApproachBrakeZone) {
        const groundY = getGroundY ? getGroundY(car.x, car.z) : 0;
        const readyToStepOut =
          (dist <= CONFIG.police.dismountDist + 1.5 && speed < 7.0) ||
          (dist <= 13.5 && speed < 11.5);
        if (readyToStepOut) {
          const spawned = this.dismountFromCruiser(slot, target, info.colliders, getGroundY);
          if (spawned > 0) hooks?.onDismount?.(spawned);
          slot.dismountCd = 5.0;
          car.update(dt, { throttle: speed > 0.9 ? -1 : 0, steer: 0, handbrake: true }, info, groundY, getGroundY);
          continue;
        }
        // Brake hard and angle slightly sideways for tactical cover while approaching stop distance
        const angToTarget = Math.atan2(dx, dz);
        const approachErr = angleDiff(angToTarget, car.heading);
        const brakeSteer = dist < 17 ? clamp(-approachErr * 1.1 + (slot.role === 'flankR' ? -0.35 : 0.35), -1, 1) : clamp(-approachErr * 1.8, -1, 1);
        car.update(
          dt,
          { throttle: speed > 3.2 ? -1 : (dist > CONFIG.police.dismountDist ? 0.35 : 0), steer: brakeSteer, handbrake: speed > 4.2 },
          info,
          groundY,
          getGroundY,
        );
        continue;
      }

      // If boxed-in near the target with direct line of sight, dismount immediately instead of struggling
      if (canSpawnMore && slot.dismountCd <= 0 && slot.stuckT > 1.0 && dist < 34 && clearDismountSight) {
        const spawned = this.dismountFromCruiser(slot, target, info.colliders, getGroundY);
        if (spawned > 0) hooks?.onDismount?.(spawned);
        slot.dismountCd = 5.0;
        const groundY = getGroundY ? getGroundY(car.x, car.z) : 0;
        car.update(dt, { throttle: 0, steer: 0, handbrake: true }, info, groundY, getGroundY);
        continue;
      }

      // --- Full-city road-first A* navigation around buildings, fountains, trees & Stadio Massimino portals ---
      slot.replanCd = Math.max(0, slot.replanCd - dt);
      const cityCircles = info.circles ?? this.city.circles;
      this.computeGoal(slot, car, target, dist, speed);

      const directSightClear =
        carInBowl === targetInBowl &&
        dist < 30 &&
        isSegmentClear(car.x, car.z, this._goal.x, this._goal.z, info.colliders, 2.05, cityCircles);

      let navGoalX = this._goal.x;
      let navGoalZ = this._goal.z;
      let inStadiumPortal = false;
      let followingRoute = false;

      if (directSightClear) {
        // Same street / open plaza / stadium pitch with 100% clear sightline -> tactical direct pursuit & PIT flanking
        slot.waypoints.length = 0;
        slot.wpIdx = 0;
      } else {
        followingRoute = true;
        // Route to target (or flanking intercept if interceptor is far on open road) using real streets
        const routeGoalX = target.x;
        const routeGoalZ = target.z;
        const goalShifted = Math.hypot(routeGoalX - slot.lastPlanGoalX, routeGoalZ - slot.lastPlanGoalZ);
        const curWp = slot.waypoints[Math.min(slot.wpIdx, slot.waypoints.length - 1)];
        const wpBlocked =
          !!curWp &&
          !curWp.isPortal &&
          !isSegmentClear(car.x, car.z, curWp.x, curWp.z, info.colliders, 1.65, cityCircles);

        if (
          slot.waypoints.length === 0 ||
          (slot.replanCd <= 0 && (goalShifted > 13 || wpBlocked || slot.wpIdx >= slot.waypoints.length))
        ) {
          slot.waypoints = planEmergencyRoute(car.x, car.z, routeGoalX, routeGoalZ, {
            colliders: info.colliders,
            circles: cityCircles,
            onRoad: info.onRoad,
            clearance: 2.15,
            allowStadiumPortals: true,
          });
          slot.wpIdx = 0;
          slot.lastPlanGoalX = routeGoalX;
          slot.lastPlanGoalZ = routeGoalZ;
          slot.replanCd = 1.6;
        }

        while (slot.wpIdx < slot.waypoints.length - 1) {
          const wp = slot.waypoints[slot.wpIdx];
          const reachR = wp.isPortal ? 5.2 : 8.2;
          if (Math.hypot(wp.x - car.x, wp.z - car.z) <= reachR) {
            slot.wpIdx++;
          } else {
            break;
          }
        }

        const wp = slot.waypoints[Math.min(slot.wpIdx, slot.waypoints.length - 1)];
        if (wp) {
          navGoalX = wp.x;
          navGoalZ = wp.z;
          inStadiumPortal = !!wp.isPortal;
        }
      }

      const gx = navGoalX - car.x;
      const gz = navGoalZ - car.z;
      const gd = Math.hypot(gx, gz) || 1;
      let vx = gx / gd;
      let vz = gz / gd;

      // --- separazione dalle altre volanti ---
      const closeFactor = dist < 8 || inStadiumPortal ? 0.3 : (followingRoute ? 0.65 : 1);
      for (let j = 0; j < this.active.length; j++) {
        if (j === i) continue;
        const o = this.active[j];
        if (o.exploded) continue;
        const ox = car.x - o.x, oz = car.z - o.z;
        const od = Math.hypot(ox, oz);
        if (od > 0.01 && od < TUNING.separationRadius) {
          const w = (1 - od / TUNING.separationRadius) * TUNING.separationWeight * closeFactor;
          vx += (ox / od) * w;
          vz += (oz / od) * w;
        }
      }

      const angTo = Math.atan2(vx, vz);
      let err = angleDiff(angTo, car.heading);

      // --- 7-ray bumper-width building + circle + coastline avoidance feelers ---
      let obstacleSlow = false;
      if (feelers.hitFront) {
        const urgency = 1 - feelers.clrF / feelLook;
        if (feelers.clrL > feelers.clrR + 0.9) err += (0.75 + urgency * 1.05);
        else if (feelers.clrR > feelers.clrL + 0.9) err -= (0.75 + urgency * 1.05);
        else err += (slot.role === 'flankR' ? -1.05 : 1.05);
        if (feelers.clrF < 8.5 && speed > 9) obstacleSlow = true;
        if (feelers.boxedIn && slot.mode === 'chase') {
          slot.mode = 'reverse';
          slot.modeT = TUNING.reverseTime + 0.2;
          slot.reverseSteer = feelers.bestReverseSteer;
          slot.replanCd = 0;
        }
      } else if (!inStadiumPortal && !carInBowl && !followingRoute && info.onRoad(car.x, car.z)) {
        const h = car.heading;
        const L = TUNING.feelerLen;
        const fOk = info.onRoad(car.x + Math.sin(h) * L, car.z + Math.cos(h) * L);
        if (!fOk) {
          const hl = h + TUNING.feelerAngle, hr = h - TUNING.feelerAngle;
          const lOk = info.onRoad(car.x + Math.sin(hl) * L, car.z + Math.cos(hl) * L);
          const rOk = info.onRoad(car.x + Math.sin(hr) * L, car.z + Math.cos(hr) * L);
          const targetOnRoad = info.onRoad(target.x, target.z);
          if (targetOnRoad || dist > 25) {
            if (lOk && !rOk) err += TUNING.feelerBias;
            else if (rOk && !lOk) err -= TUNING.feelerBias;
          }
        }
      }

      // Avoid slamming into parked cars, ambulances & civilian traffic
      if (otherVehicles.length > 0 && dist > 8) {
        const va = computeVehicleAvoidance(car.x, car.z, car.heading, speed, otherVehicles, car);
        err += va.steerBias * 0.72;
        if (va.speedCapFactor < 0.5 && speed > 8.5) obstacleSlow = true;
        if (va.blockedAhead && speed < 2.0 && slot.mode === 'chase') {
          slot.mode = 'reverse';
          slot.modeT = 0.9;
          slot.reverseSteer = va.steerBias >= 0 ? 0.8 : -0.8;
          slot.replanCd = 0;
        }
      }

      // Predictive upcoming corner slowdown along A* street waypoints so cruisers carve crisp city turns instead of overshooting into facades
      let routeCornerCap = 26;
      if (followingRoute && slot.wpIdx + 1 < slot.waypoints.length) {
        const curWp = slot.waypoints[slot.wpIdx];
        const nextWp = slot.waypoints[slot.wpIdx + 1];
        const dCur = Math.hypot(curWp.x - car.x, curWp.z - car.z);
        if (dCur < 22) {
          const seg1Yaw = Math.atan2(curWp.x - car.x, curWp.z - car.z);
          const seg2Yaw = Math.atan2(nextWp.x - curWp.x, nextWp.z - curWp.z);
          const bend = Math.abs(angleDiff(seg2Yaw, seg1Yaw));
          if (bend > 0.55) {
            routeCornerCap = Math.min(routeCornerCap, clamp(17.5 - bend * 6.5, 8.0, 15.5));
          }
        }
      }

      const absErr = Math.abs(err);
      // Correct ArcadeCar steering polarity: heading -= steer * turnRate * dt
      let steer = clamp(-err * TUNING.steerGain, -1, 1);
      let throttle = inStadiumPortal ? (speed > 11.5 ? 0.15 : 0.74) : 1;
      let handbrake = false;

      if (slot.mode === 'reverse') {
        slot.modeT -= dt;
        throttle = -0.9;
        steer = slot.reverseSteer;
        if (slot.modeT <= 0) {
          slot.mode = 'chase';
          slot.replanCd = 0;
        }
      } else {
        if (obstacleSlow) throttle = Math.min(throttle, speed > 9 ? -0.35 : 0.22);
        if (speed > routeCornerCap) throttle = Math.min(throttle, speed > routeCornerCap + 3 ? -0.45 : 0.12);
        if (speed > TUNING.cornerSpeed && absErr > 0.85) throttle = Math.min(throttle, 0.25);
        if (speed > TUNING.driftSpeed && absErr > 1.15 && dist > 12 && !inStadiumPortal && !followingRoute) handbrake = true;
        if (absErr > 1.85 && speed > 7.5) throttle = Math.min(throttle, 0.15);
        if (slot.retreatT > 0) throttle = Math.min(throttle, 0.7);
      }

      const groundY = getGroundY ? getGroundY(car.x, car.z) : 0;
      car.update(dt, { throttle, steer, handbrake }, info, groundY, getGroundY);

      // --- speronamento ---
      const relSp = Math.hypot(car.vx, car.vz);
      if (dist < 3.4 && slot.ramCd <= 0 && relSp > 4.5) {
        this.onRam(relSp, car);
        slot.ramCd = CONFIG.police.ramCooldown;
        slot.retreatT = TUNING.retreatTime;
        const push = 6 + relSp * 0.4;
        car.vx = -car.forwardX * push * 0.35;
        car.vz = -car.forwardZ * push * 0.35;
      }
    }

    // Sync single shared siren PointLight to closest active cruiser
    if (this.sirenLight) {
      if (nearestActiveCar) {
        const phase = Math.sin(nearestActiveCar.time * 14);
        this.sirenLight.position.set(
          nearestActiveCar.x - nearestActiveCar.forwardX * 0.2,
          nearestActiveCar.y + 2.4,
          nearestActiveCar.z - nearestActiveCar.forwardZ * 0.2,
        );
        this.sirenLight.intensity = 6 + Math.abs(phase) * 5;
        if (nearestActiveCar.type === 'carabinieri') {
          this.sirenLight.color.setHex(phase > 0 ? 0x2a86ff : 0x6ec3ff);
        } else {
          this.sirenLight.color.setHex(phase > 0 ? 0x3a7bd5 : 0xff3b30);
        }
      } else {
        this.sirenLight.intensity = 0;
      }
    }

    // Update all dismounted active police officers & settled fallen bodies
    this.updateOfficers(dt, target, info.colliders, getGroundY ?? ((x, z) => this.city.getGroundHeight(x, z)), hooks);
  }

  private isDoorSpotClear(
    x: number,
    z: number,
    colliders: OrientedAABB[],
  ): boolean {
    return !circleIntersectsColliderList(x, z, 0.65, colliders);
  }

  /** Always dismount 2 armed officers (driver + passenger) from clear doors around the cruiser */
  private dismountFromCruiser(
    slot: PoliceSlot,
    target: PoliceTarget,
    colliders: OrientedAABB[],
    getGroundY?: (x: number, z: number) => number,
  ): number {
    if (!this.scene) return 0;
    const car = slot.car;
    const slotsLeft = CONFIG.police.maxOfficers - this.officers.length;
    const count = Math.min(slotsLeft, 2);
    if (count <= 0) return 0;

    const sx = car.sideX, sz = car.sideZ;
    const fx = car.forwardX, fz = car.forwardZ;
    const candidates: Array<[number, number]> = [
      [car.x + sx * 2.25 + fx * 0.35, car.z + sz * 2.25 + fz * 0.35],
      [car.x - sx * 2.25 + fx * 0.35, car.z - sz * 2.25 + fz * 0.35],
      [car.x - fx * 3.1 + sx * 1.1, car.z - fz * 3.1 + sz * 1.1],
      [car.x - fx * 3.1 - sx * 1.1, car.z - fz * 3.1 - sz * 1.1],
      [car.x + fx * 3.1, car.z + fz * 3.1],
    ];

    let spawned = 0;
    const used = new Set<number>();
    for (let k = 0; k < count; k++) {
      let chosenIdx = -1;
      // Prefer left/right doors first, falling back to rear/front if parked flush against a building
      for (let c = 0; c < candidates.length; c++) {
        if (used.has(c)) continue;
        const cx = clamp(candidates[c][0], this.city.bounds.xMin + 6, this.city.bounds.xMax - 6);
        const cz = clamp(candidates[c][1], this.city.bounds.zMin + 6, this.city.bounds.zMax - 6);
        if (this.isDoorSpotClear(cx, cz, colliders)) {
          chosenIdx = c;
          break;
        }
      }
      if (chosenIdx < 0) chosenIdx = k;
      used.add(chosenIdx);
      const ox = clamp(candidates[chosenIdx][0], this.city.bounds.xMin + 6, this.city.bounds.xMax - 6);
      const oz = clamp(candidates[chosenIdx][1], this.city.bounds.zMin + 6, this.city.bounds.zMax - 6);
      const gy = getGroundY ? getGroundY(ox, oz) : this.city.getGroundHeight(ox, oz);
      const heading = Math.atan2(target.x - ox, target.z - oz);
      const role: OfficerRole = k === 0 ? 'assault' : (this.rng() < 0.6 ? 'cover' : 'enforcer');
      const officer = new PoliceOfficer(ox, oz, gy, heading, this.rng, role, slot.faction);
      officer.cruiser = car;
      this.scene.add(officer.group);
      this.officers.push(officer);
      slot.officers.push(officer);
      spawned++;
    }
    if (spawned > 0) {
      slot.crewDeployed = true;
      slot.abandonedT = 0;
    }
    return spawned;
  }

  private updateOfficers(
    dt: number,
    target: PoliceTarget,
    colliders: OrientedAABB[],
    getGroundY: (x: number, z: number) => number,
    hooks?: PoliceCombatHooks,
  ) {
    for (let i = this.officers.length - 1; i >= 0; i--) {
      const off = this.officers[i];
      if (!off.alive) {
        this.officers.splice(i, 1);
        this.fallenOfficers.push(off);
        continue;
      }
      // If wanted level cleared, officers reboard/leave quietly
      if (this.targetCount === 0) {
        if (off.cruiser && !off.cruiser.exploded) {
          off.state = 'reboard';
        } else {
          if (this.scene) this.scene.remove(off.group);
          this.officers.splice(i, 1);
          continue;
        }
      }
      const reboarded = off.update(dt, target, colliders, getGroundY, hooks);
      if (reboarded) {
        if (this.scene) this.scene.remove(off.group);
        if (off.cruiser) {
          const sl = this.slotByCar.get(off.cruiser);
          if (sl) {
            const idx = sl.officers.indexOf(off);
            if (idx >= 0) sl.officers.splice(idx, 1);
            sl.crewDeployed = false;
            sl.abandonedT = 0;
          }
        }
        this.officers.splice(i, 1);
      }
    }

    // Settle death collapse animation for permanently fallen officers
    for (let i = 0; i < this.fallenOfficers.length; i++) {
      this.fallenOfficers[i].update(dt, target, colliders, getGroundY);
    }
  }

  /** world position of the hood for smoke fx */
  hoodOf(car: ArcadeCar) { return car.getHoodWorld(); }

  private teleport(
    car: ArcadeCar,
    x: number,
    z: number,
    target: PoliceTarget,
    getGroundY?: (x: number, z: number) => number
  ) {
    const gy = getGroundY ? getGroundY(x, z) : this.city.getGroundHeight(x, z);
    car.x = x; car.z = z;
    car.heading = Math.atan2(target.x - x, target.z - z);
    car.vx = 0; car.vz = 0; car.speed = 0; car.lat = 0;
    car.setGroundY(gy);
    car.group.position.set(car.x, gy, car.z);
    car.group.rotation.y = car.heading;
  }

  private spawnPointNear(
    target: PoliceTarget,
    car: ArcadeCar,
    dist = 30,
    info?: { onRoad: (x: number, z: number) => boolean; colliders: any[]; circles?: readonly SpatialCircle[] },
  ): { x: number; z: number } {
    if (isInsideStadioBowl(target.x, target.z)) {
      const side = pickBestStadioPortal(car.x, car.z, target.x, target.z, true);
      const portal = STADIO_VEHICLE_PORTALS[side];
      this._spawnPos.x = portal.outerApproach.x;
      this._spawnPos.z = portal.outerApproach.z;
      return this._spawnPos;
    }
    const dirX = car.x - target.x, dirZ = car.z - target.z;
    const d = Math.hypot(dirX, dirZ) || 1;
    const rawX = clamp(target.x + (dirX / d) * dist, this.city.bounds.xMin + 12, this.city.bounds.xMax - 12);
    const rawZ = clamp(target.z + (dirZ / d) * dist, this.city.bounds.zMin + 12, this.city.bounds.zMax - 12);
    const clear = findNearestRoadClearPoint(
      rawX,
      rawZ,
      info?.colliders ?? this.city.colliders,
      2.35,
      info?.onRoad ?? this.city.onRoad,
      info?.circles ?? this.city.circles,
      36,
    );
    this._spawnPos.x = clamp(clear.x, this.city.bounds.xMin + 12, this.city.bounds.xMax - 12);
    this._spawnPos.z = clamp(clear.z, this.city.bounds.zMin + 12, this.city.bounds.zMax - 12);
    return this._spawnPos;
  }

  /** Spawn a balanced 3-officer tactical Polizia di Stato squad around a point (assault + cover + enforcer) */
  spawnTacticalSquadNear(
    x: number,
    z: number,
    colliders: OrientedAABB[],
    getGroundY: (px: number, pz: number) => number,
    distance = 17,
  ): number {
    if (!this.scene) return 0;
    const roles: OfficerRole[] = ['assault', 'cover', 'enforcer'];
    const angles = [0.25, 1.45, -1.25];
    let spawned = 0;
    for (let i = 0; i < roles.length; i++) {
      if (this.officers.length >= CONFIG.police.maxOfficers) break;
      const baseAng = angles[i];
      let ox = x + Math.sin(baseAng) * distance;
      let oz = z + Math.cos(baseAng) * distance;
      let clear = false;
      for (let attempt = 0; attempt < 8; attempt++) {
        const ang = baseAng + attempt * 0.45;
        const dist = distance + (attempt % 2) * 3.5;
        const cx = clamp(x + Math.sin(ang) * dist, this.city.bounds.xMin + 8, this.city.bounds.xMax - 8);
        const cz = clamp(z + Math.cos(ang) * dist, this.city.bounds.zMin + 8, this.city.bounds.zMax - 8);
        if (this.isDoorSpotClear(cx, cz, colliders)) {
          ox = cx;
          oz = cz;
          clear = true;
          break;
        }
      }
      if (!clear) continue;
      const gy = getGroundY(ox, oz);
      const heading = Math.atan2(x - ox, z - oz);
      const faction: LawEnforcementFaction = this.wantedLevel >= 2 && i % 2 === 1 ? 'carabinieri' : 'police';
      const officer = new PoliceOfficer(ox, oz, gy, heading, this.rng, roles[i], faction);
      this.scene.add(officer.group);
      this.officers.push(officer);
      spawned++;
    }
    return spawned;
  }

  /** live police + carabinieri cars (used by HUD / smoke / combat) */
  get live(): ArcadeCar[] { return this.active; }

  /** live Polizia di Stato cruisers only */
  get livePolizia(): ArcadeCar[] { return this.active.filter((c) => c.type === 'police'); }

  /** live Arma dei Carabinieri Gazzelle only */
  get liveCarabinieri(): ArcadeCar[] { return this.active.filter((c) => c.type === 'carabinieri'); }
}

const T_MIN = TUNING.spawnMin;
const T_MAX = TUNING.spawnMax;