import {
  circleIntersectsCollider,
  rayIntersectColliderXZ,
  resolveCircleAgainstCollider,
  type OrientedAABB,
} from './orientedFrame';

const CELL_SIZE = 32;
const INV_CELL = 1 / CELL_SIZE;
const KEY_BIAS = 4096;
const KEY_STRIDE = 8192;

function cellKey(cx: number, cz: number): number {
  return (cx + KEY_BIAS) * KEY_STRIDE + (cz + KEY_BIAS);
}

/**
 * Zero-allocation 2D spatial hash grid for OrientedAABB building/obstacle colliders.
 * Turns O(N) full-city collider scans in ArcadeCar, Player, CameraRig, PoliceAI,
 * Emergency118, and GangMember into O(1) local cell lookups.
 */
export class ColliderSpatialGrid {
  private cells = new Map<number, number[]>();
  private source: readonly OrientedAABB[] = [];
  private stamps = new Uint32Array(0);
  private stamp = 0;
  private dirty = true;
  private indexedCount = -1;

  markDirty(): void {
    this.dirty = true;
  }

  ensureSynced(colliders: readonly OrientedAABB[]): void {
    if (!this.dirty && this.source === colliders && this.indexedCount === colliders.length) {
      return;
    }
    this.rebuild(colliders);
  }

  rebuild(colliders: readonly OrientedAABB[]): void {
    this.source = colliders;
    this.indexedCount = colliders.length;
    this.dirty = false;

    // Clear existing buckets while keeping array allocations warm
    for (const bucket of this.cells.values()) {
      bucket.length = 0;
    }

    if (this.stamps.length < colliders.length) {
      this.stamps = new Uint32Array(Math.max(256, colliders.length + 128));
      this.stamp = 0;
    }

    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      const minCx = Math.floor(b.minX * INV_CELL);
      const maxCx = Math.floor(b.maxX * INV_CELL);
      const minCz = Math.floor(b.minZ * INV_CELL);
      const maxCz = Math.floor(b.maxZ * INV_CELL);
      for (let cx = minCx; cx <= maxCx; cx++) {
        for (let cz = minCz; cz <= maxCz; cz++) {
          const k = cellKey(cx, cz);
          let bucket = this.cells.get(k);
          if (!bucket) {
            bucket = [];
            this.cells.set(k, bucket);
          }
          bucket.push(i);
        }
      }
    }
  }

  private nextStamp(): number {
    this.stamp++;
    if (this.stamp >= 0xfffffff0) {
      this.stamps.fill(0);
      this.stamp = 1;
    }
    return this.stamp;
  }

  /**
   * Visit every unique collider overlapping the given world-space AABB.
   * Return `true` from `visitor` to stop early.
   */
  forEachInAABB(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    visitor: (collider: OrientedAABB) => boolean | void,
  ): void {
    const src = this.source;
    if (src.length === 0) return;

    const minCx = Math.floor(minX * INV_CELL);
    const maxCx = Math.floor(maxX * INV_CELL);
    const minCz = Math.floor(minZ * INV_CELL);
    const maxCz = Math.floor(maxZ * INV_CELL);
    const s = this.nextStamp();
    const stamps = this.stamps;

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const bucket = this.cells.get(cellKey(cx, cz));
        if (!bucket || bucket.length === 0) continue;
        for (let i = 0; i < bucket.length; i++) {
          const idx = bucket[i];
          if (stamps[idx] === s) continue;
          stamps[idx] = s;
          if (visitor(src[idx]) === true) return;
        }
      }
    }
  }

  intersectsCircle(cx: number, cz: number, r: number): boolean {
    let hit = false;
    this.forEachInAABB(cx - r, cx + r, cz - r, cz + r, (b) => {
      if (circleIntersectsCollider(cx, cz, r, b)) {
        hit = true;
        return true;
      }
    });
    return hit;
  }

  raycastXZ(ox: number, oz: number, dx: number, dz: number, maxT: number): number | null {
    const ex = ox + dx * maxT;
    const ez = oz + dz * maxT;
    const minX = Math.min(ox, ex) - 1;
    const maxX = Math.max(ox, ex) + 1;
    const minZ = Math.min(oz, ez) - 1;
    const maxZ = Math.max(oz, ez) + 1;
    let best = maxT;
    let found = false;
    this.forEachInAABB(minX, maxX, minZ, maxZ, (b) => {
      const t = rayIntersectColliderXZ(ox, oz, dx, dz, b, 0, best);
      if (t !== null && t < best) {
        best = t;
        found = true;
      }
    });
    return found ? best : null;
  }

  /**
   * Visit every unique collider intersecting the XZ bounding box of a ray segment [minT, maxT].
   */
  forEachAlongRayXZ(
    ox: number,
    oz: number,
    dx: number,
    dz: number,
    minT: number,
    maxT: number,
    visitor: (collider: OrientedAABB) => boolean | void,
  ): void {
    const x0 = ox + dx * minT;
    const z0 = oz + dz * minT;
    const x1 = ox + dx * maxT;
    const z1 = oz + dz * maxT;
    const minX = Math.min(x0, x1) - 1;
    const maxX = Math.max(x0, x1) + 1;
    const minZ = Math.min(z0, z1) - 1;
    const maxZ = Math.max(z0, z1) + 1;
    this.forEachInAABB(minX, maxX, minZ, maxZ, visitor);
  }
}

export interface SpatialCircle {
  x: number;
  z: number;
  r: number;
}

/**
 * Zero-allocation 2D spatial hash grid for circular prop/tree/pole colliders.
 * Turns O(N) scans over 3,900+ city circles into O(1) local cell lookups.
 */
export class CircleSpatialGrid {
  private cells = new Map<number, number[]>();
  private source: readonly SpatialCircle[] = [];
  private stamps = new Uint32Array(0);
  private stamp = 0;
  private indexedCount = -1;

  ensureSynced(circles: readonly SpatialCircle[]): void {
    if (this.source === circles && this.indexedCount === circles.length) {
      return;
    }
    this.rebuild(circles);
  }

  rebuild(circles: readonly SpatialCircle[]): void {
    this.source = circles;
    this.indexedCount = circles.length;
    for (const bucket of this.cells.values()) {
      bucket.length = 0;
    }
    if (this.stamps.length < circles.length) {
      this.stamps = new Uint32Array(Math.max(256, circles.length + 128));
      this.stamp = 0;
    }
    for (let i = 0; i < circles.length; i++) {
      const c = circles[i];
      const minCx = Math.floor((c.x - c.r) * INV_CELL);
      const maxCx = Math.floor((c.x + c.r) * INV_CELL);
      const minCz = Math.floor((c.z - c.r) * INV_CELL);
      const maxCz = Math.floor((c.z + c.r) * INV_CELL);
      for (let cx = minCx; cx <= maxCx; cx++) {
        for (let cz = minCz; cz <= maxCz; cz++) {
          const k = cellKey(cx, cz);
          let bucket = this.cells.get(k);
          if (!bucket) {
            bucket = [];
            this.cells.set(k, bucket);
          }
          bucket.push(i);
        }
      }
    }
  }

  private nextStamp(): number {
    this.stamp++;
    if (this.stamp >= 0xfffffff0) {
      this.stamps.fill(0);
      this.stamp = 1;
    }
    return this.stamp;
  }

  forEachInAABB(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    visitor: (circle: SpatialCircle) => boolean | void,
  ): void {
    const src = this.source;
    if (src.length === 0) return;
    const minCx = Math.floor(minX * INV_CELL);
    const maxCx = Math.floor(maxX * INV_CELL);
    const minCz = Math.floor(minZ * INV_CELL);
    const maxCz = Math.floor(maxZ * INV_CELL);
    const s = this.nextStamp();
    const stamps = this.stamps;
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const bucket = this.cells.get(cellKey(cx, cz));
        if (!bucket || bucket.length === 0) continue;
        for (let i = 0; i < bucket.length; i++) {
          const idx = bucket[i];
          if (stamps[idx] === s) continue;
          stamps[idx] = s;
          if (visitor(src[idx]) === true) return;
        }
      }
    }
  }

  intersectsCircle(x: number, z: number, pad: number): boolean {
    let hit = false;
    this.forEachInAABB(x - pad, x + pad, z - pad, z + pad, (c) => {
      const rr = c.r + pad;
      const dx = x - c.x;
      const dz = z - c.z;
      if (dx * dx + dz * dz < rr * rr) {
        hit = true;
        return true;
      }
    });
    return hit;
  }

  /** Raycast in XZ plane against all circular colliders expanded by `pad`, returning closest hit distance in [0, maxT]. */
  raycastXZ(ox: number, oz: number, dx: number, dz: number, maxT: number, pad = 0): number | null {
    const ex = ox + dx * maxT;
    const ez = oz + dz * maxT;
    const expand = pad + 3.5;
    const minX = Math.min(ox, ex) - expand;
    const maxX = Math.max(ox, ex) + expand;
    const minZ = Math.min(oz, ez) - expand;
    const maxZ = Math.max(oz, ez) + expand;
    let best = maxT;
    let found = false;
    this.forEachInAABB(minX, maxX, minZ, maxZ, (c) => {
      const R = c.r + pad;
      const fx = ox - c.x;
      const fz = oz - c.z;
      const b = fx * dx + fz * dz;
      const cTerm = fx * fx + fz * fz - R * R;
      if (cTerm <= 0) {
        // Ray starts inside expanded circle; flag hit only if moving further inward
        if (b < 0 && 0.05 < best) {
          best = 0.05;
          found = true;
        }
        return;
      }
      if (b > 0) return; // Circle is behind ray origin
      const disc = b * b - cTerm;
      if (disc < 0) return;
      const t = -b - Math.sqrt(disc);
      if (t >= 0 && t < best) {
        best = t;
        found = true;
      }
    });
    return found ? best : null;
  }

  /**
   * Visit every unique circular collider intersecting the XZ bounding box of a ray segment [minT, maxT].
   */
  forEachAlongRayXZ(
    ox: number,
    oz: number,
    dx: number,
    dz: number,
    minT: number,
    maxT: number,
    visitor: (circle: SpatialCircle) => boolean | void,
  ): void {
    const x0 = ox + dx * minT;
    const z0 = oz + dz * minT;
    const x1 = ox + dx * maxT;
    const z1 = oz + dz * maxT;
    const expand = 4.0;
    const minX = Math.min(x0, x1) - expand;
    const maxX = Math.max(x0, x1) + expand;
    const minZ = Math.min(z0, z1) - expand;
    const maxZ = Math.max(z0, z1) + expand;
    this.forEachInAABB(minX, maxX, minZ, maxZ, visitor);
  }
}

const _circleGridCache = new WeakMap<readonly SpatialCircle[], CircleSpatialGrid>();

export function getCircleGrid(circles: readonly SpatialCircle[]): CircleSpatialGrid {
  let grid = _circleGridCache.get(circles);
  if (!grid) {
    grid = new CircleSpatialGrid();
    _circleGridCache.set(circles, grid);
  }
  grid.ensureSynced(circles);
  return grid;
}

const _gridCache = new WeakMap<readonly OrientedAABB[], ColliderSpatialGrid>();

export function getColliderGrid(colliders: readonly OrientedAABB[]): ColliderSpatialGrid {
  let grid = _gridCache.get(colliders);
  if (!grid) {
    grid = new ColliderSpatialGrid();
    _gridCache.set(colliders, grid);
  }
  grid.ensureSynced(colliders);
  return grid;
}

export function markCollidersDirty(colliders: readonly OrientedAABB[]): void {
  const grid = _gridCache.get(colliders);
  if (grid) grid.markDirty();
}

export function resolveCircleAgainstColliderList(
  cx: number,
  cz: number,
  r: number,
  colliders: readonly OrientedAABB[],
  onHit: (pushX: number, pushZ: number, nx: number, nz: number) => void,
): void {
  const grid = getColliderGrid(colliders);
  grid.forEachInAABB(cx - r, cx + r, cz - r, cz + r, (b) => {
    const hit = resolveCircleAgainstCollider(cx, cz, r, b);
    if (hit) {
      onHit(hit.pushX, hit.pushZ, hit.nx, hit.nz);
    }
  });
}

export function circleIntersectsColliderList(
  cx: number,
  cz: number,
  r: number,
  colliders: readonly OrientedAABB[],
): boolean {
  return getColliderGrid(colliders).intersectsCircle(cx, cz, r);
}

export function raycastColliderListXZ(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  maxT: number,
  colliders: readonly OrientedAABB[],
): number | null {
  return getColliderGrid(colliders).raycastXZ(ox, oz, dx, dz, maxT);
}
