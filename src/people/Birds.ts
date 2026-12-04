import * as THREE from 'three';
import type { Animal as ProcAnimal } from 'procedural-animals';
import { clamp } from '../utils';
import {
  enqueueProceduralAnimal,
  type QueuedAnimalHandle,
} from './proceduralAnimalPool';

export type BirdFlockSpecies = 'pigeon' | 'crow';

export interface BirdFlockOptions {
  species?: BirdFlockSpecies;
  count?: number;
  height?: number;
  radius?: number;
}

interface FlockMember {
  species: BirdFlockSpecies;
  angle: number;
  radius: number;
  angSpeed: number;
  flySpeed: number;
  height: number;
  phase: number;
  wobble: number;
  proc: ProcAnimal | null;
  buildHandle: QueuedAnimalHandle | null;
}

const BIRD_SEEDS: Record<BirdFlockSpecies, ReadonlyArray<{ seed: number; variant: string }>> = {
  pigeon: [
    { seed: 901, variant: 'rock' },
    { seed: 902, variant: 'rock' },
    { seed: 903, variant: 'checkered' },
    { seed: 904, variant: 'white' },
  ],
  crow: [
    { seed: 951, variant: 'carrion' },
    { seed: 952, variant: 'hooded' },
  ],
};

/** Circling flock of procedural feathered pigeons or crows over Catania */
export class BirdFlock {
  group = new THREE.Group();
  readonly species: BirdFlockSpecies;
  private birds: FlockMember[] = [];
  private center: { x: number; z: number };
  private baseHeight: number;
  private baseRadius: number;
  private disposed = false;

  constructor(
    centerX: number,
    centerZ: number,
    rng: () => number,
    options?: BirdFlockOptions
  ) {
    this.center = { x: centerX, z: centerZ };
    this.species = options?.species ?? (rng() < 0.72 ? 'pigeon' : 'crow');
    this.baseHeight = options?.height ?? 15 + rng() * 8;
    this.baseRadius = options?.radius ?? 22 + rng() * 14;

    // Keep flock root group at identity transform (world-space bird bones)
    this.group.position.set(0, 0, 0);
    this.group.rotation.set(0, 0, 0);
    this.group.scale.set(1, 1, 1);

    const count = options?.count ?? 4 + Math.floor(rng() * 3);
    const seedPool = BIRD_SEEDS[this.species];

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + rng() * 0.45;
      const radius = this.baseRadius + (rng() - 0.5) * 8;
      const height = this.baseHeight + (rng() - 0.5) * 4.5;
      const flySpeed = this.species === 'pigeon' ? 9.4 + rng() * 1.4 : 10.2 + rng() * 1.4;
      const angSpeed = flySpeed / Math.max(12, radius);
      const bx = centerX + Math.cos(angle) * radius;
      const bz = centerZ + Math.sin(angle) * radius;
      const initHeading = Math.atan2(-Math.sin(angle), Math.cos(angle));
      const seedSpec = seedPool[Math.floor(rng() * seedPool.length) % seedPool.length];
      const phase = rng();

      const member: FlockMember = {
        species: this.species,
        angle,
        radius,
        angSpeed,
        flySpeed,
        height,
        phase,
        wobble: rng() * Math.PI * 2,
        proc: null,
        buildHandle: null,
      };

      const handle = enqueueProceduralAnimal(
        this.species,
        {
          seed: seedSpec.seed,
          variant: seedSpec.variant,
          quality: 'crowd',
          castShadow: false,
          receiveShadow: false,
          position: new THREE.Vector3(bx, height, bz),
          heading: initHeading,
          ground: () => Math.max(0, this.baseHeight - 6),
          overrides: {
            size: this.species === 'pigeon' ? 1.42 : 1.42,
          },
        },
        centerX,
        centerZ
      );

      member.buildHandle = handle;
      this.birds.push(member);

      handle.promise.then((animal) => {
        member.buildHandle = null;
        if (!animal) return;
        if (this.disposed) {
          try {
            animal.dispose();
          } catch {
            /* ignore */
          }
          return;
        }

        animal.setLod(2);
        // Enter sustained airborne cruise immediately at spawn altitude
        const motion = (animal as any).motion;
        if (motion) {
          const pivotY = motion.cfg?.pivotY ?? 0.16;
          motion.mode = 'air';
          motion._flying = true;
          motion.speed = member.flySpeed;
          motion.heading = initHeading;
          if (motion.pos) motion.pos.set(bx, member.height, bz);
          if (motion.body) motion.body.set(bx, member.height + pivotY, bz);
          motion.airLeg?.reset?.(1);
          if (motion.fl) {
            motion.fl.psi = member.phase;
            motion.fl.open?.reset?.(1);
          }
        }
        animal.move({
          speed: member.flySpeed,
          heading: initHeading,
          climb: 0,
          gait: 'fly',
        });
        animal.update(0);
        member.proc = animal;
        this.group.add(animal.object);
      });
    }
  }

  update(dt: number, t: number, focusX?: number, focusZ?: number) {
    if (this.disposed) return;

    if (focusX !== undefined && focusZ !== undefined) {
      const dx = this.center.x - focusX;
      const dz = this.center.z - focusZ;
      const d2 = dx * dx + dz * dz;
      const visible = d2 < 260 * 260;
      this.group.visible = visible;
      if (!visible || d2 > 220 * 220) return;
    }

    const safeDt = Math.min(dt, 0.05);

    for (let i = 0; i < this.birds.length; i++) {
      const b = this.birds[i];
      b.angle += b.angSpeed * safeDt;
      const proc = b.proc;
      if (!proc) continue;

      const leadAngle = b.angle + 0.35;
      const tx = this.center.x + Math.cos(leadAngle) * b.radius;
      const tz = this.center.z + Math.sin(leadAngle) * b.radius;
      const desiredHeading = Math.atan2(tx - proc.position.x, tz - proc.position.z);
      const targetY =
        b.height + Math.sin(t * 1.4 + b.wobble) * 1.5 + Math.cos(t * 0.65 + b.phase * 6.28) * 0.9;
      const climb = clamp((targetY - proc.position.y) * 1.35, -2.5, 2.5);

      proc.move({
        speed: b.flySpeed,
        heading: desiredHeading,
        climb,
        gait: 'fly',
      });
      proc.update(safeDt);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (let i = 0; i < this.birds.length; i++) {
      const b = this.birds[i];
      b.buildHandle?.cancel();
      b.buildHandle = null;
      if (b.proc) {
        this.group.remove(b.proc.object);
        try {
          b.proc.dispose();
        } catch {
          /* ignore */
        }
        b.proc = null;
      }
    }
  }
}
