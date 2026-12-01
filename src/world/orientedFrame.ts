/**
 * Pure Three.js-free 2D rigid frame and Oriented Bounding Box (OBB) math
 * for mounting Catania's hand-crafted 1:1 architectural ensembles at their exact
 * real-world WGS84 coordinates and true Google Maps azimuths (Pure Geographic North = -Z).
 *
 * Coordinate convention (matching Three.js Y-up right-handed rotation.y = yaw):
 *   wx = originX + lx * cos(yaw) + lz * sin(yaw)
 *   wz = originZ - lx * sin(yaw) + lz * cos(yaw)
 *
 * Inverse (world -> local):
 *   dx = wx - originX, dz = wz - originZ
 *   lx =  dx * cos(yaw) - dz * sin(yaw)
 *   lz =  dx * sin(yaw) + dz * cos(yaw)
 */

export interface OrientedFrame {
  readonly originX: number;
  readonly originZ: number;
  readonly yaw: number;
  readonly cos: number;
  readonly sin: number;
  /** Optional local pivot subtracted before rotation (so a specific local feature sits at originX, originZ). */
  readonly pivotLx: number;
  readonly pivotLz: number;
}

export interface OBBData {
  /** Center in world XZ */
  cx: number;
  cz: number;
  /** Half-extents along local X and local Z axes */
  halfW: number;
  halfD: number;
  /** cos(yaw), sin(yaw) of local-to-world Y rotation */
  cos: number;
  sin: number;
}

export interface OrientedAABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  obb?: OBBData;
}

export interface LocalBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function createOrientedFrame(
  originX: number,
  originZ: number,
  yaw: number,
  pivotLx = 0,
  pivotLz = 0,
): OrientedFrame {
  return {
    originX,
    originZ,
    yaw,
    cos: Math.cos(yaw),
    sin: Math.sin(yaw),
    pivotLx,
    pivotLz,
  };
}

/** Transform local (lx, lz) into world (x, z). */
export function localToWorld(
  lx: number,
  lz: number,
  frame: OrientedFrame,
): { x: number; z: number } {
  const rx = lx - frame.pivotLx;
  const rz = lz - frame.pivotLz;
  return {
    x: frame.originX + rx * frame.cos + rz * frame.sin,
    z: frame.originZ - rx * frame.sin + rz * frame.cos,
  };
}

/** Transform world (wx, wz) into frame-local (lx, lz). */
export function worldToLocal(
  wx: number,
  wz: number,
  frame: OrientedFrame,
): { lx: number; lz: number } {
  const dx = wx - frame.originX;
  const dz = wz - frame.originZ;
  return {
    lx: dx * frame.cos - dz * frame.sin + frame.pivotLx,
    lz: dx * frame.sin + dz * frame.cos + frame.pivotLz,
  };
}

/**
 * Compute Three.js Group world position (px, pz) for a group with `group.rotation.y = frame.yaw`
 * such that local point `(pivotLx, pivotLz)` lands exactly at `(originX, originZ)`.
 */
export function frameGroupPosition(frame: OrientedFrame): { x: number; z: number } {
  return localToWorld(0, 0, frame);
}

/** Transform a local-space AABB into a world-space OrientedAABB (broad-phase AABB + exact OBB). */
export function transformLocalCollider(
  localBox: LocalBox,
  frame: OrientedFrame,
): OrientedAABB {
  const lcx = (localBox.minX + localBox.maxX) * 0.5;
  const lcz = (localBox.minZ + localBox.maxZ) * 0.5;
  const halfW = (localBox.maxX - localBox.minX) * 0.5;
  const halfD = (localBox.maxZ - localBox.minZ) * 0.5;

  const wCenter = localToWorld(lcx, lcz, frame);
  const absCos = Math.abs(frame.cos);
  const absSin = Math.abs(frame.sin);
  const extX = halfW * absCos + halfD * absSin;
  const extZ = halfW * absSin + halfD * absCos;

  if (Math.abs(frame.yaw) < 1e-6) {
    return {
      minX: wCenter.x - halfW,
      maxX: wCenter.x + halfW,
      minZ: wCenter.z - halfD,
      maxZ: wCenter.z + halfD,
    };
  }

  return {
    minX: wCenter.x - extX,
    maxX: wCenter.x + extX,
    minZ: wCenter.z - extZ,
    maxZ: wCenter.z + extZ,
    obb: {
      cx: wCenter.x,
      cz: wCenter.z,
      halfW,
      halfD,
      cos: frame.cos,
      sin: frame.sin,
    },
  };
}

/** Build an OBBData directly from world center, half-extents, and yaw. */
export function makeOBB(
  cx: number,
  cz: number,
  halfW: number,
  halfD: number,
  yaw = 0,
): OBBData {
  return {
    cx,
    cz,
    halfW,
    halfD,
    cos: Math.cos(yaw),
    sin: Math.sin(yaw),
  };
}

/** Build an OBBData from a local rectangle inside an OrientedFrame. */
export function localRectToOBB(
  minLx: number,
  maxLx: number,
  minLz: number,
  maxLz: number,
  frame: OrientedFrame,
): OBBData {
  const lcx = (minLx + maxLx) * 0.5;
  const lcz = (minLz + maxLz) * 0.5;
  const wc = localToWorld(lcx, lcz, frame);
  return {
    cx: wc.x,
    cz: wc.z,
    halfW: (maxLx - minLx) * 0.5,
    halfD: (maxLz - minLz) * 0.5,
    cos: frame.cos,
    sin: frame.sin,
  };
}

/** Axis-aligned bounding box tightly enclosing an OBB. */
export function obbToAABB(obb: OBBData, pad = 0): LocalBox {
  const ac = Math.abs(obb.cos);
  const as = Math.abs(obb.sin);
  const extX = obb.halfW * ac + obb.halfD * as + pad;
  const extZ = obb.halfW * as + obb.halfD * ac + pad;
  return {
    minX: obb.cx - extX,
    maxX: obb.cx + extX,
    minZ: obb.cz - extZ,
    maxZ: obb.cz + extZ,
  };
}

/** True if world point (x, z) lies inside OBB inflated by `pad`. */
export function pointInOBB(x: number, z: number, obb: OBBData, pad = 0): boolean {
  const dx = x - obb.cx;
  const dz = z - obb.cz;
  const lx = dx * obb.cos - dz * obb.sin;
  const lz = dx * obb.sin + dz * obb.cos;
  return Math.abs(lx) <= obb.halfW + pad && Math.abs(lz) <= obb.halfD + pad;
}

/**
 * Exact 2D Separating Axis Theorem (SAT) test between two OBBs (inflated by `pad`).
 * Returns true if they overlap by more than `-pad`.
 */
export function obbIntersectsOBB(a: OBBData, b: OBBData, pad = 0): boolean {
  const dx = b.cx - a.cx;
  const dz = b.cz - a.cz;

  // Local axes of A: uA = (a.cos, -a.sin), vA = (a.sin, a.cos)
  // Local axes of B: uB = (b.cos, -b.sin), vB = (b.sin, b.cos)
  const axes: readonly [number, number][] = [
    [a.cos, -a.sin],
    [a.sin, a.cos],
    [b.cos, -b.sin],
    [b.sin, b.cos],
  ];

  const aHw = a.halfW + pad;
  const aHd = a.halfD + pad;
  const bHw = b.halfW;
  const bHd = b.halfD;

  for (let i = 0; i < 4; i++) {
    const ax = axes[i][0];
    const az = axes[i][1];
    const dist = Math.abs(dx * ax + dz * az);
    const projA =
      aHw * Math.abs(a.cos * ax - a.sin * az) +
      aHd * Math.abs(a.sin * ax + a.cos * az);
    const projB =
      bHw * Math.abs(b.cos * ax - b.sin * az) +
      bHd * Math.abs(b.sin * ax + b.cos * az);
    if (dist > projA + projB) return false;
  }
  return true;
}

/** Exact test whether a world AABB intersects an OBB (inflated by `pad`). */
export function aabbIntersectsOBB(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  obb: OBBData,
  pad = 0,
): boolean {
  const boxObb: OBBData = {
    cx: (minX + maxX) * 0.5,
    cz: (minZ + maxZ) * 0.5,
    halfW: (maxX - minX) * 0.5,
    halfD: (maxZ - minZ) * 0.5,
    cos: 1,
    sin: 0,
  };
  return obbIntersectsOBB(obb, boxObb, pad);
}

/**
 * Resolve circle (cx, cz, r) against an OrientedAABB (fast AABB broad phase + exact OBB narrow phase).
 * Returns pushout vector and unit normal if penetrating, otherwise null.
 */
export function resolveCircleAgainstCollider(
  cx: number,
  cz: number,
  r: number,
  b: OrientedAABB,
): { pushX: number; pushZ: number; nx: number; nz: number } | null {
  // Fast broad-phase AABB reject
  if (cx + r <= b.minX || cx - r >= b.maxX || cz + r <= b.minZ || cz - r >= b.maxZ) {
    return null;
  }

  if (!b.obb) {
    const clX = Math.max(b.minX, Math.min(b.maxX, cx));
    const clZ = Math.max(b.minZ, Math.min(b.maxZ, cz));
    let dx = cx - clX;
    let dz = cz - clZ;
    const dist = Math.hypot(dx, dz);
    if (dist >= r) return null;
    if (dist < 1e-4) {
      const penL = cx - b.minX;
      const penR = b.maxX - cx;
      const penB = cz - b.minZ;
      const penF = b.maxZ - cz;
      const mX = Math.min(penL, penR);
      const mZ = Math.min(penB, penF);
      if (mX < mZ) {
        const s = penL < penR ? -1 : 1;
        return { pushX: s * (mX + r), pushZ: 0, nx: s, nz: 0 };
      }
      const s = penB < penF ? -1 : 1;
      return { pushX: 0, pushZ: s * (mZ + r), nx: 0, nz: s };
    }
    const pen = r - dist;
    dx /= dist;
    dz /= dist;
    return { pushX: dx * pen, pushZ: dz * pen, nx: dx, nz: dz };
  }

  const obb = b.obb;
  const relX = cx - obb.cx;
  const relZ = cz - obb.cz;
  const lx = relX * obb.cos - relZ * obb.sin;
  const lz = relX * obb.sin + relZ * obb.cos;

  const clX = Math.max(-obb.halfW, Math.min(obb.halfW, lx));
  const clZ = Math.max(-obb.halfD, Math.min(obb.halfD, lz));
  let dlx = lx - clX;
  let dlz = lz - clZ;
  const dist = Math.hypot(dlx, dlz);
  if (dist >= r) return null;

  let lnx: number;
  let lnz: number;
  let pen: number;
  if (dist < 1e-4) {
    const penL = lx + obb.halfW;
    const penR = obb.halfW - lx;
    const penB = lz + obb.halfD;
    const penF = obb.halfD - lz;
    const mX = Math.min(penL, penR);
    const mZ = Math.min(penB, penF);
    if (mX < mZ) {
      lnx = penL < penR ? -1 : 1;
      lnz = 0;
      pen = mX + r;
    } else {
      lnx = 0;
      lnz = penB < penF ? -1 : 1;
      pen = mZ + r;
    }
  } else {
    lnx = dlx / dist;
    lnz = dlz / dist;
    pen = r - dist;
  }

  // Rotate local normal back to world space
  const nx = lnx * obb.cos + lnz * obb.sin;
  const nz = -lnx * obb.sin + lnz * obb.cos;
  return { pushX: nx * pen, pushZ: nz * pen, nx, nz };
}

/** True if circle (cx, cz, r) overlaps OrientedAABB. */
export function circleIntersectsCollider(
  cx: number,
  cz: number,
  r: number,
  b: OrientedAABB,
): boolean {
  if (cx + r <= b.minX || cx - r >= b.maxX || cz + r <= b.minZ || cz - r >= b.maxZ) {
    return false;
  }
  if (!b.obb) return true;
  const obb = b.obb;
  const relX = cx - obb.cx;
  const relZ = cz - obb.cz;
  const lx = relX * obb.cos - relZ * obb.sin;
  const lz = relX * obb.sin + relZ * obb.cos;
  const clX = Math.max(-obb.halfW, Math.min(obb.halfW, lx));
  const clZ = Math.max(-obb.halfD, Math.min(obb.halfD, lz));
  const dx = lx - clX;
  const dz = lz - clZ;
  return dx * dx + dz * dz < r * r;
}

/**
 * 2D XZ ray vs OrientedAABB slab intersection (for camera pull-in & building wall raycasts).
 * Returns smallest hit parameter `t` in [tMinInit, tMaxInit], or null if no hit.
 */
export function rayIntersectColliderXZ(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  b: OrientedAABB,
  tMinInit: number,
  tMaxInit: number,
): number | null {
  let rox: number;
  let roz: number;
  let rdx: number;
  let rdz: number;
  let minX: number;
  let maxX: number;
  let minZ: number;
  let maxZ: number;

  if (!b.obb) {
    rox = ox;
    roz = oz;
    rdx = dx;
    rdz = dz;
    minX = b.minX;
    maxX = b.maxX;
    minZ = b.minZ;
    maxZ = b.maxZ;
  } else {
    const obb = b.obb;
    const relX = ox - obb.cx;
    const relZ = oz - obb.cz;
    rox = relX * obb.cos - relZ * obb.sin;
    roz = relX * obb.sin + relZ * obb.cos;
    rdx = dx * obb.cos - dz * obb.sin;
    rdz = dx * obb.sin + dz * obb.cos;
    minX = -obb.halfW;
    maxX = obb.halfW;
    minZ = -obb.halfD;
    maxZ = obb.halfD;
  }

  let tMin = tMinInit;
  let tMax = tMaxInit;

  if (Math.abs(rdx) < 1e-8) {
    if (rox < minX || rox > maxX) return null;
  } else {
    let t1 = (minX - rox) / rdx;
    let t2 = (maxX - rox) / rdx;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  if (Math.abs(rdz) < 1e-8) {
    if (roz < minZ || roz > maxZ) return null;
  } else {
    let t1 = (minZ - roz) / rdz;
    let t2 = (maxZ - roz) / rdz;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  return tMin;
}
