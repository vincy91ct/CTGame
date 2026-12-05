import * as THREE from 'three';
import type { Animal as ProcAnimal } from 'procedural-animals';
import { clamp, damp } from '../utils';
import {
  enqueueProceduralAnimal,
  type QueuedAnimalHandle,
  type UrbanAnimalSpecies,
} from './proceduralAnimalPool';

export type AnimalSpecies = UrbanAnimalSpecies;

interface SeedSpec {
  seed: number;
  variant: string;
  size: number;
}

interface SpeciesConfig {
  quality: 'low' | 'crowd';
  defaultLod: 0 | 1 | 2;
  castShadow: boolean;
  speed: number;
  fleeBoost: number;
  roamRadius: number;
  restChance: number;
  defaultSize: number;
  maxHp: number;
  colRadius: number;
  hitRadius: number;
  hitHeight: number;
  variantSizes?: Readonly<Record<string, number>>;
  seeds: ReadonlyArray<SeedSpec>;
}

let _sharedAnimalBloodGeo: THREE.BufferGeometry | null = null;
let _sharedAnimalBloodMat: THREE.MeshBasicMaterial | null = null;
function getAnimalBloodAssets(): { geo: THREE.BufferGeometry; mat: THREE.MeshBasicMaterial } {
  if (!_sharedAnimalBloodGeo) {
    _sharedAnimalBloodGeo = new THREE.CircleGeometry(0.42, 12);
    _sharedAnimalBloodGeo.rotateX(-Math.PI / 2);
  }
  if (!_sharedAnimalBloodMat) {
    _sharedAnimalBloodMat = new THREE.MeshBasicMaterial({
      color: 0x6f1116,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
  }
  return { geo: _sharedAnimalBloodGeo, mat: _sharedAnimalBloodMat };
}

/**
 * 1:1 metric size overrides calibrated against the 1.76 m Player and 1:1 Catania streets.
 * Passed via procedural-animals `overrides.size` so skeleton IK, paws, eyes, and dynamic
 * similarity motion scale cleanly while keeping `animal.object` strictly at identity transform.
 */
const SPECIES_CONFIG: Record<AnimalSpecies, SpeciesConfig> = {
  dog: {
    quality: 'low',
    defaultLod: 0,
    castShadow: true,
    speed: 2.85,
    fleeBoost: 1.75,
    roamRadius: 8.5,
    restChance: 0.22,
    defaultSize: 1.22,
    maxHp: 2.0,
    colRadius: 0.44,
    hitRadius: 0.54,
    hitHeight: 0.96,
    variantSizes: {
      shepherd: 1.24,  // ~0.96 m ear height (~0.68 m shoulder), ~1.64 m nose-to-tail
      retriever: 1.22, // ~0.86 m head height (~0.62 m shoulder), ~1.51 m nose-to-tail
      terrier: 0.80,   // ~0.61 m head height (~0.44 m shoulder), ~0.84 m nose-to-tail
    },
    seeds: [
      { seed: 101, variant: 'shepherd', size: 1.24 },
      { seed: 204, variant: 'retriever', size: 1.22 },
      { seed: 309, variant: 'terrier', size: 0.80 },
      { seed: 417, variant: 'shepherd', size: 1.24 },
    ],
  },
  cat: {
    quality: 'low',
    defaultLod: 0,
    castShadow: true,
    speed: 2.15,
    fleeBoost: 1.65,
    roamRadius: 8.0,
    restChance: 0.26,
    defaultSize: 1.48, // ~0.45 m ear height (~0.33 m shoulder), ~0.98 m nose-to-tail
    maxHp: 1.0,
    colRadius: 0.34,
    hitRadius: 0.42,
    hitHeight: 0.56,
    seeds: [
      { seed: 501, variant: 'mackerel', size: 1.48 },
      { seed: 512, variant: 'ginger', size: 1.48 },
      { seed: 523, variant: 'tuxedo', size: 1.48 },
      { seed: 534, variant: 'calico', size: 1.48 },
      { seed: 545, variant: 'grey', size: 1.48 },
    ],
  },
  rat: {
    quality: 'crowd',
    defaultLod: 2,
    castShadow: false,
    speed: 2.2,
    fleeBoost: 1.5,
    roamRadius: 5.0,
    restChance: 0.14,
    defaultSize: 2.05, // ~0.20 m back height, ~0.62 m nose-to-tail (readable urban Rattus norvegicus)
    maxHp: 1.0,
    colRadius: 0.22,
    hitRadius: 0.34,
    hitHeight: 0.34,
    seeds: [
      { seed: 601, variant: 'wild', size: 2.05 },
      { seed: 602, variant: 'dark', size: 2.05 },
      { seed: 603, variant: 'agouti', size: 2.05 },
    ],
  },
  crow: {
    quality: 'crowd',
    defaultLod: 2,
    castShadow: false,
    speed: 1.45,
    fleeBoost: 1.55,
    roamRadius: 7.5,
    restChance: 0.34,
    defaultSize: 1.32, // ~0.44 m standing height, ~0.59 m bill-to-tail (European hooded/carrion crow)
    maxHp: 1.0,
    colRadius: 0.26,
    hitRadius: 0.36,
    hitHeight: 0.52,
    seeds: [
      { seed: 701, variant: 'carrion', size: 1.32 },
      { seed: 702, variant: 'hooded', size: 1.32 },
    ],
  },
  pigeon: {
    quality: 'crowd',
    defaultLod: 2,
    castShadow: false,
    speed: 1.32,
    fleeBoost: 1.45,
    roamRadius: 6.5,
    restChance: 0.42,
    defaultSize: 1.18, // ~0.39 m standing height, ~0.53 m bill-to-tail (Catania piazza rock dove)
    maxHp: 1.0,
    colRadius: 0.26,
    hitRadius: 0.36,
    hitHeight: 0.48,
    seeds: [
      { seed: 801, variant: 'rock', size: 1.18 },
      { seed: 802, variant: 'rock', size: 1.18 },
      { seed: 803, variant: 'checkered', size: 1.18 },
      { seed: 804, variant: 'white', size: 1.18 },
    ],
  },
};

export function getAnimalScaleOverride(species: AnimalSpecies, variant?: string): number {
  const cfg = SPECIES_CONFIG[species];
  if (variant && cfg.variantSizes && variant in cfg.variantSizes) {
    return cfg.variantSizes[variant];
  }
  return cfg.defaultSize;
}

export interface AnimalOptions {
  variant?: string;
  roamRadius?: number;
  size?: number;
}

/** Articulated procedural urban animal powered asynchronously by threejs-procedural-animals */
export class Animal {
  group = new THREE.Group();
  species: AnimalSpecies;
  x = 0;
  z = 0;
  heading = 0;
  hp = 1;
  maxHp = 1;
  alive = true;
  readonly colRadius: number;
  readonly hitRadius: number;
  readonly hitHeight: number;

  private baseGroundY = 0;
  private _pos3 = new THREE.Vector3();
  private _followPos = new THREE.Vector3();
  private _followVel = new THREE.Vector3();
  private readonly _followOpts = { heading: 0 };
  private rng: () => number;
  private homeX: number;
  private homeZ: number;
  private radius: number;
  private target: { x: number; z: number };
  private state: 'wander' | 'flee' | 'sleep' | 'dead' = 'wander';
  private restTimer = 0;
  private checkTimer = 0;
  private fleeTimer = 0;
  private speed: number;
  private fleeBoost: number;
  private fleeSoundCooldown = 0;
  private knockVX = 0;
  private knockVZ = 0;
  private deathT = 0;
  private deathSide = 1;
  private poseSettled = false;
  private hitCooldown = 0;
  private bloodPool: THREE.Mesh | null = null;

  private proc: ProcAnimal | null = null;
  private buildHandle: QueuedAnimalHandle | null = null;
  private activeAction: 'sleep' | 'eat' | null = null;
  private currentLod: 0 | 1 | 2;
  private disposed = false;

  constructor(
    species: AnimalSpecies,
    homeX: number,
    homeZ: number,
    rng: () => number,
    initialGroundY = 0,
    options?: AnimalOptions
  ) {
    this.species = species;
    this.rng = rng;
    this.baseGroundY = initialGroundY;
    this.homeX = homeX;
    this.homeZ = homeZ;
    this.x = homeX;
    this.z = homeZ;
    this.heading = rng() * Math.PI * 2;

    const cfg = SPECIES_CONFIG[species];
    this.maxHp = cfg.maxHp;
    this.hp = cfg.maxHp;
    this.colRadius = cfg.colRadius;
    this.hitRadius = cfg.hitRadius;
    this.hitHeight = cfg.hitHeight;
    this.deathSide = rng() < 0.5 ? 1 : -1;
    this.radius = options?.roamRadius ?? cfg.roamRadius;
    this.speed = cfg.speed;
    this.fleeBoost = cfg.fleeBoost;
    this.currentLod = cfg.defaultLod;
    this.target = {
      x: homeX + (rng() - 0.5) * this.radius * 1.4,
      z: homeZ + (rng() - 0.5) * this.radius * 1.4,
    };

    const matchedSpec = options?.variant
      ? cfg.seeds.find((s) => s.variant === options.variant)
      : undefined;
    const seedSpec = matchedSpec ?? cfg.seeds[Math.floor(rng() * cfg.seeds.length) % cfg.seeds.length];
    const variant = options?.variant ?? seedSpec.variant;
    const targetSize = options?.size ?? getAnimalScaleOverride(species, variant);

    // Keep root group strictly at identity transform per procedural-animals contract
    this.group.position.set(0, 0, 0);
    this.group.rotation.set(0, 0, 0);
    this.group.scale.set(1, 1, 1);

    this.buildHandle = enqueueProceduralAnimal(
      species,
      {
        seed: seedSpec.seed,
        variant,
        quality: cfg.quality,
        castShadow: cfg.castShadow,
        receiveShadow: true,
        position: new THREE.Vector3(this.x, this.baseGroundY, this.z),
        heading: this.heading,
        ground: () => this.baseGroundY,
        overrides: { size: targetSize },
      },
      homeX,
      homeZ
    );

    this.buildHandle.promise.then((animal) => {
      this.buildHandle = null;
      if (!animal) return;
      if (this.disposed) {
        try {
          animal.dispose();
        } catch {
          /* ignore */
        }
        return;
      }

      this.proc = animal;
      animal.setLod(this.currentLod);
      this._followPos.set(this.x, this.baseGroundY, this.z);
      this._followVel.set(0, 0, 0);
      animal.follow(this._followPos, this._followVel, { heading: this.heading });
      animal.update(0);
      this.group.add(animal.object);
      if (!this.alive) {
        this.applyDeadTransform(1);
      } else {
        this.syncActionState();
      }
    });
  }

  get isDead(): boolean {
    return !this.alive;
  }

  private pickTarget() {
    const ang = this.rng() * Math.PI * 2;
    const d = Math.sqrt(this.rng()) * this.radius;
    this.target = {
      x: this.homeX + Math.cos(ang) * d,
      z: this.homeZ + Math.sin(ang) * d,
    };
  }

  private syncActionState() {
    const proc = this.proc;
    if (!proc) return;

    if (this.state === 'sleep') {
      const wantAction = this.species === 'pigeon' || this.species === 'crow' ? 'eat' : 'sleep';
      if (this.activeAction !== wantAction) {
        this.activeAction = wantAction;
        void proc.play(wantAction, { loop: true }).catch(() => {});
      }
    } else if (this.activeAction !== null) {
      this.activeAction = null;
      proc.stopAction();
    }
  }

  startle(awayX: number, awayZ: number) {
    if (!this.alive) return;
    this.state = 'flee';
    this.restTimer = 0;
    this.fleeTimer = 3.5 + this.rng() * 2.0;
    const len = Math.hypot(awayX, awayZ) || 1;
    const nx = awayX / len;
    const nz = awayZ / len;
    this.target.x = clamp(this.x + nx * 7, this.homeX - this.radius - 1.5, this.homeX + this.radius + 1.5);
    this.target.z = clamp(this.z + nz * 7, this.homeZ - this.radius - 1.5, this.homeZ + this.radius + 1.5);
    this.heading = Math.atan2(nx, nz);

    if (this.proc) {
      this.syncActionState();
      if ((this.species === 'pigeon' || this.species === 'crow') && this.fleeSoundCooldown <= 0) {
        this.fleeSoundCooldown = 1.6;
        void this.proc.play('jump').catch(() => {});
      }
    }
  }

  /** Apply firearm damage + knockback; returns 'hurt' or 'dead'. */
  hitByBullet(impX: number, impZ: number, dmg = 1): 'hurt' | 'dead' {
    if (!this.alive) return 'dead';
    this.hp -= dmg;
    this.knockVX += impX * 0.55;
    this.knockVZ += impZ * 0.55;
    if (this.hp <= 0) {
      this.die();
      return 'dead';
    }
    this.startle(impX, impZ);
    return 'hurt';
  }

  /** Apply vehicle impact damage + knockback; kills reliably at moderate/high speed. */
  hitByVehicle(impX: number, impZ: number, vehicleSpeed: number): 'hurt' | 'dead' {
    if (!this.alive) return 'dead';
    if (this.hitCooldown > 0) return 'hurt';
    this.hitCooldown = 0.35;
    const dmg = vehicleSpeed >= 5.2 ? this.maxHp + 1 : vehicleSpeed >= 3.2 ? 1.0 : 0.5;
    this.hp -= dmg;
    this.knockVX += impX;
    this.knockVZ += impZ;
    if (this.hp <= 0) {
      this.die();
      return 'dead';
    }
    this.startle(impX, impZ);
    return 'hurt';
  }

  private die() {
    this.alive = false;
    this.hp = 0;
    this.state = 'dead';
    this.deathT = 0;
    this.poseSettled = false;
    if (this.proc && this.activeAction !== null) {
      this.activeAction = null;
      this.proc.stopAction();
    }
    if (!this.bloodPool) {
      const { geo, mat } = getAnimalBloodAssets();
      const pool = new THREE.Mesh(geo, mat);
      const scale = this.species === 'dog' ? 1.0 : this.species === 'cat' ? 0.72 : 0.48;
      pool.scale.set(scale, 1, scale);
      pool.position.set(this.x, this.baseGroundY + 0.032, this.z);
      this.group.add(pool);
      this.bloodPool = pool;
    } else {
      this.bloodPool.visible = true;
      this.bloodPool.position.set(this.x, this.baseGroundY + 0.032, this.z);
    }
  }

  private applyDeadTransform(ease: number) {
    if (!this.proc) return;
    const obj = this.proc.object;
    // Rotate child proc.object onto its side while keeping this.group strictly at identity transform!
    obj.rotation.order = 'YXZ';
    obj.rotation.y = this.heading;
    obj.rotation.z = this.deathSide * 1.48 * ease;
    obj.position.set(this.x, this.baseGroundY + 0.08 * ease, this.z);
  }

  setPos(x: number, z: number, groundY = this.baseGroundY) {
    this.x = x;
    this.z = z;
    this.baseGroundY = groundY;
    if (this.bloodPool) {
      this.bloodPool.position.set(this.x, this.baseGroundY + 0.032, this.z);
    }
    if (this.proc) {
      if (!this.alive) {
        const ease = 1 - Math.pow(1 - clamp(this.deathT, 0, 1), 3);
        this.applyDeadTransform(ease);
      } else {
        this._followPos.set(this.x, this.baseGroundY, this.z);
        this._followVel.set(0, 0, 0);
        this.proc.follow(this._followPos, this._followVel, { heading: this.heading });
      }
    }
  }

  update(dt: number, playerX: number, playerZ: number, groundY = this.baseGroundY, animate = true) {
    if (this.disposed) return;

    this.baseGroundY = groundY;
    if (this.hitCooldown > 0) this.hitCooldown = Math.max(0, this.hitCooldown - dt);

    // Dead collapse & knockback slide settling
    if (!this.alive) {
      if (this.poseSettled) return;
      this.deathT = Math.min(1, this.deathT + dt * 4.2);
      const ease = 1 - Math.pow(1 - this.deathT, 3);
      if (Math.abs(this.knockVX) > 0.02 || Math.abs(this.knockVZ) > 0.02) {
        this.x += this.knockVX * dt;
        this.z += this.knockVZ * dt;
        const decay = Math.exp(-5.8 * dt);
        this.knockVX *= decay;
        this.knockVZ *= decay;
      }
      if (this.bloodPool) {
        this.bloodPool.position.set(this.x, this.baseGroundY + 0.032, this.z);
      }
      this.applyDeadTransform(ease);
      if (this.deathT >= 1 && Math.hypot(this.knockVX, this.knockVZ) < 0.06) {
        this.knockVX = 0;
        this.knockVZ = 0;
        this.poseSettled = true;
      }
      return;
    }

    if (Math.abs(this.knockVX) > 0.02 || Math.abs(this.knockVZ) > 0.02) {
      this.x += this.knockVX * dt;
      this.z += this.knockVZ * dt;
      const decay = Math.exp(-6.5 * dt);
      this.knockVX *= decay;
      this.knockVZ *= decay;
    }

    this.checkTimer -= dt;
    if (this.fleeTimer > 0) this.fleeTimer = Math.max(0, this.fleeTimer - dt);
    if (this.fleeSoundCooldown > 0) this.fleeSoundCooldown -= dt;

    const dx = playerX - this.x;
    const dz = playerZ - this.z;
    const distToPlayerSq = dx * dx + dz * dz;
    const fleeRadius = this.species === 'rat' ? 6.8 : this.species === 'pigeon' ? 4.4 : 5.5;

    if (distToPlayerSq < fleeRadius * fleeRadius) {
      this.state = 'flee';
      this.fleeTimer = Math.max(this.fleeTimer, 1.5);
      const ang = Math.atan2(-dx, -dz);
      this.target.x = this.x + Math.sin(ang) * 7;
      this.target.z = this.z + Math.cos(ang) * 7;
    } else if (this.state === 'flee' && this.fleeTimer <= 0) {
      this.state = 'wander';
      this.pickTarget();
    } else if (this.state === 'sleep') {
      this.restTimer -= dt;
      if (this.restTimer <= 0) {
        this.state = 'wander';
        this.pickTarget();
      }
    } else if (this.checkTimer <= 0) {
      const cfg = SPECIES_CONFIG[this.species];
      this.checkTimer = 2.5 + this.rng() * 3.5;
      if (this.rng() < cfg.restChance) {
        this.state = 'sleep';
        this.restTimer = 2.5 + this.rng() * 4.0;
      } else {
        this.pickTarget();
      }
    }

    let speed = 0;
    if (this.state === 'wander' || this.state === 'flee') {
      const ddx = this.target.x - this.x;
      const ddz = this.target.z - this.z;
      const d = Math.hypot(ddx, ddz);
      if (d < 0.75) {
        this.pickTarget();
      } else {
        const desired = Math.atan2(ddx, ddz);
        let dh = desired - this.heading;
        while (dh > Math.PI) dh -= Math.PI * 2;
        while (dh < -Math.PI) dh += Math.PI * 2;
        this.heading += dh * damp(7, dt);
        speed = this.state === 'flee' ? this.speed + this.fleeBoost : this.speed * 0.55;
        this.x += Math.sin(this.heading) * speed * dt;
        this.z += Math.cos(this.heading) * speed * dt;
      }
    }

    const bx = clamp(this.x, this.homeX - this.radius - 1.5, this.homeX + this.radius + 1.5);
    const bz = clamp(this.z, this.homeZ - this.radius - 1.5, this.homeZ + this.radius + 1.5);
    if (bx !== this.x) this.x = bx;
    if (bz !== this.z) this.z = bz;

    const proc = this.proc;
    if (!proc) return;

    const baseLod = SPECIES_CONFIG[this.species].defaultLod;
    let targetLod: 0 | 1 | 2 = baseLod;
    if (baseLod < 2) {
      if (distToPlayerSq > 55 * 55) targetLod = 2;
      else if (distToPlayerSq > 28 * 28) targetLod = 1;
      else targetLod = 0;
    }
    if (targetLod !== this.currentLod) {
      this.currentLod = targetLod;
      proc.setLod(targetLod);
    }

    this.syncActionState();

    this._followPos.set(this.x, this.baseGroundY, this.z);
    if (this.state === 'sleep' || speed <= 0.01) {
      this._followVel.set(0, 0, 0);
    } else {
      this._followVel.set(Math.sin(this.heading) * speed, 0, Math.cos(this.heading) * speed);
    }

    this._followOpts.heading = this.heading;
    proc.follow(this._followPos, this._followVel, this._followOpts);

    if (animate && this.group.visible) {
      proc.update(dt);
    }
  }

  get pos3() {
    this._pos3.set(this.x, this.baseGroundY, this.z);
    return this._pos3;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.buildHandle?.cancel();
    this.buildHandle = null;
    if (this.bloodPool) {
      this.group.remove(this.bloodPool);
      this.bloodPool = null;
    }
    if (this.proc) {
      this.group.remove(this.proc.object);
      try {
        this.proc.dispose();
      } catch {
        /* ignore */
      }
      this.proc = null;
    }
  }
}