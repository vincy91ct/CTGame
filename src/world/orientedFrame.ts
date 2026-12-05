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
  poly?: readonly Point2D[];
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

/** Build an exact OBB-backed collider (enclosing AABB broad-phase + exact OBB narrow-phase). */
export function obbToCollider(obb: OBBData, pad = 0): OrientedAABB {
  const effObb: OBBData =
    pad === 0
      ? obb
      : {
          ...obb,
          halfW: Math.max(0.01, obb.halfW + pad),
          halfD: Math.max(0.01, obb.halfD + pad),
        };
  const aabb = obbToAABB(effObb, 0);
  return {
    minX: aabb.minX,
    maxX: aabb.maxX,
    minZ: aabb.minZ,
    maxZ: aabb.maxZ,
    obb: effObb,
  };
}

/** Return the 4 world-space XZ corners of an OBB in perimeter order. */
export function obbCorners(obb: OBBData): [number, number][] {
  const dxW = obb.halfW * obb.cos;
  const dzW = -obb.halfW * obb.sin;
  const dxD = obb.halfD * obb.sin;
  const dzD = obb.halfD * obb.cos;
  return [
    [obb.cx - dxW - dxD, obb.cz - dzW - dzD],
    [obb.cx + dxW - dxD, obb.cz + dzW - dzD],
    [obb.cx + dxW + dxD, obb.cz + dzW + dzD],
    [obb.cx - dxW + dxD, obb.cz - dzW + dzD],
  ];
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
 * Compute minimum-area enclosing OBB aligned to one of the polygon's edges.
 * Useful for tight broad-phase/narrow-phase bounding of diagonal buildings.
 */
export function computePolygonOBB(poly: readonly Point2D[]): OBBData | null {
  const n = poly.length;
  if (n < 3) return null;

  let bestArea = Infinity;
  let bestOBB: OBBData | null = null;

  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    const ex = b[0] - a[0];
    const ez = b[1] - a[1];
    const len2 = ex * ex + ez * ez;
    if (len2 < 1e-4) continue;
    const invLen = 1 / Math.sqrt(len2);
    // Edge direction u = (cos, -sin), perp v = (sin, cos)
    const cos = ex * invLen;
    const sin = -ez * invLen;

    let minLx = Infinity;
    let maxLx = -Infinity;
    let minLz = Infinity;
    let maxLz = -Infinity;
    for (let k = 0; k < n; k++) {
      const px = poly[k][0];
      const pz = poly[k][1];
      const lx = px * cos - pz * sin;
      const lz = px * sin + pz * cos;
      if (lx < minLx) minLx = lx;
      if (lx > maxLx) maxLx = lx;
      if (lz < minLz) minLz = lz;
      if (lz > maxLz) maxLz = lz;
    }

    const w = maxLx - minLx;
    const d = maxLz - minLz;
    const area = w * d;
    if (area < bestArea) {
      bestArea = area;
      const lcx = (minLx + maxLx) * 0.5;
      const lcz = (minLz + maxLz) * 0.5;
      bestOBB = {
        cx: lcx * cos + lcz * sin,
        cz: -lcx * sin + lcz * cos,
        halfW: w * 0.5,
        halfD: d * 0.5,
        cos,
        sin,
      };
    }
  }
  return bestOBB;
}

/** Build an OrientedAABB backed by both enclosing OBB and exact 2D polygon footprint. */
export function polygonToCollider(poly: readonly Point2D[], minSpan = 0.6): OrientedAABB | null {
  if (poly.length < 3) return null;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < poly.length; i++) {
    const x = poly[i][0];
    const z = poly[i][1];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  if (maxX - minX < minSpan && maxZ - minZ < minSpan) return null;
  const obb = computePolygonOBB(poly) ?? undefined;
  if (obb && (obb.halfW * 2 < minSpan || obb.halfD * 2 < minSpan)) {
    return null;
  }
  return { minX, maxX, minZ, maxZ, obb, poly };
}

function resolveCircleAgainstPolygon2D(
  cx: number,
  cz: number,
  r: number,
  poly: readonly Point2D[],
): { pushX: number; pushZ: number; nx: number; nz: number } | null {
  const n = poly.length;
  if (n < 3) return null;

  let bestDistSq = Infinity;
  let bestClX = cx;
  let bestClZ = cz;
  let bestEdgeIdx = 0;
  let area2 = 0;

  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    area2 += a[0] * b[1] - b[0] * a[1];

    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const lenSq = dx * dx + dz * dz;
    let clX = a[0];
    let clZ = a[1];
    if (lenSq > 1e-8) {
      const t = Math.max(0, Math.min(1, ((cx - a[0]) * dx + (cz - a[1]) * dz) / lenSq));
      clX = a[0] + t * dx;
      clZ = a[1] + t * dz;
    }
    const vx = cx - clX;
    const vz = cz - clZ;
    const d2 = vx * vx + vz * vz;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      bestClX = clX;
      bestClZ = clZ;
      bestEdgeIdx = i;
    }
  }

  const inside = pointInPolygon2D(cx, cz, poly);
  if (!inside && bestDistSq >= r * r) {
    return null;
  }

  const dist = Math.sqrt(bestDistSq);
  let nx: number;
  let nz: number;
  let pen: number;

  if (inside) {
    pen = dist + r;
    if (dist > 1e-4) {
      nx = (bestClX - cx) / dist;
      nz = (bestClZ - cz) / dist;
    } else {
      const a = poly[bestEdgeIdx];
      const b = poly[(bestEdgeIdx + 1) % n];
      const ex = b[0] - a[0];
      const ez = b[1] - a[1];
      const eLen = Math.hypot(ex, ez) || 1;
      // Outward normal based on winding signed area
      const s = area2 >= 0 ? 1 : -1;
      nx = (s * ez) / eLen;
      nz = (-s * ex) / eLen;
    }
  } else {
    pen = r - dist;
    if (dist > 1e-4) {
      nx = (cx - bestClX) / dist;
      nz = (cz - bestClZ) / dist;
    } else {
      const a = poly[bestEdgeIdx];
      const b = poly[(bestEdgeIdx + 1) % n];
      const ex = b[0] - a[0];
      const ez = b[1] - a[1];
      const eLen = Math.hypot(ex, ez) || 1;
      const s = area2 >= 0 ? 1 : -1;
      nx = (s * ez) / eLen;
      nz = (-s * ex) / eLen;
    }
  }

  return { pushX: nx * pen, pushZ: nz * pen, nx, nz };
}

function circleIntersectsPolygon2D(
  cx: number,
  cz: number,
  r: number,
  poly: readonly Point2D[],
): boolean {
  if (pointInPolygon2D(cx, cz, poly)) return true;
  const r2 = r * r;
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const lenSq = dx * dx + dz * dz;
    let clX = a[0];
    let clZ = a[1];
    if (lenSq > 1e-8) {
      const t = Math.max(0, Math.min(1, ((cx - a[0]) * dx + (cz - a[1]) * dz) / lenSq));
      clX = a[0] + t * dx;
      clZ = a[1] + t * dz;
    }
    const vx = cx - clX;
    const vz = cz - clZ;
    if (vx * vx + vz * vz < r2) return true;
  }
  return false;
}

function rayIntersectPolygon2DXZ(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  poly: readonly Point2D[],
  tMinInit: number,
  tMaxInit: number,
): number | null {
  if (tMinInit > tMaxInit) return null;
  if (pointInPolygon2D(ox + dx * tMinInit, oz + dz * tMinInit, poly)) {
    return tMinInit;
  }
  let bestT = Infinity;
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    const sx = b[0] - a[0];
    const sz = b[1] - a[1];
    const denom = dx * sz - dz * sx;
    if (Math.abs(denom) < 1e-9) continue;
    const qpx = a[0] - ox;
    const qpz = a[1] - oz;
    const t = (qpx * sz - qpz * sx) / denom;
    if (t < tMinInit || t > tMaxInit || t >= bestT) continue;
    const u = (qpx * dz - qpz * dx) / denom;
    if (u >= -1e-4 && u <= 1 + 1e-4) {
      bestT = t;
    }
  }
  return bestT < Infinity ? bestT : null;
}

/**
 * Resolve circle (cx, cz, r) against an OrientedAABB (fast AABB + OBB broad phase, exact polygon/OBB narrow phase).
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

  if (b.obb && b.poly && b.poly.length >= 3) {
    const obb = b.obb;
    const relX = cx - obb.cx;
    const relZ = cz - obb.cz;
    const lx = relX * obb.cos - relZ * obb.sin;
    const lz = relX * obb.sin + relZ * obb.cos;
    const clX = Math.max(-obb.halfW, Math.min(obb.halfW, lx));
    const clZ = Math.max(-obb.halfD, Math.min(obb.halfD, lz));
    const dx = lx - clX;
    const dz = lz - clZ;
    if (dx * dx + dz * dz >= r * r) return null;
  }

  if (b.poly && b.poly.length >= 3) {
    return resolveCircleAgainstPolygon2D(cx, cz, r, b.poly);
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
  if (b.obb) {
    const obb = b.obb;
    const relX = cx - obb.cx;
    const relZ = cz - obb.cz;
    const lx = relX * obb.cos - relZ * obb.sin;
    const lz = relX * obb.sin + relZ * obb.cos;
    const clX = Math.max(-obb.halfW, Math.min(obb.halfW, lx));
    const clZ = Math.max(-obb.halfD, Math.min(obb.halfD, lz));
    const dx = lx - clX;
    const dz = lz - clZ;
    if (dx * dx + dz * dz >= r * r) return false;
  }
  if (b.poly && b.poly.length >= 3) {
    return circleIntersectsPolygon2D(cx, cz, r, b.poly);
  }
  return true;
}

/**
 * 2D XZ ray vs OrientedAABB / Polygon intersection (for camera pull-in & building wall raycasts).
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

  if (b.poly && b.poly.length >= 3) {
    return rayIntersectPolygon2DXZ(ox, oz, dx, dz, b.poly, tMin, tMax);
  }

  return tMin;
}

export type Point2D = readonly [number, number];

/** True if world point (x, z) lies inside 2D polygon `poly` (even-odd ray cast). */
export function pointInPolygon2D(
  x: number,
  z: number,
  poly: readonly Point2D[],
): boolean {
  const n = poly.length;
  if (n < 3) return false;
  let inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    const intersect =
      (zi > z) !== (zj > z) &&
      x < ((xj - xi) * (z - zi)) / (zj - zi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/** Area-weighted centroid (falls back to vertex average if degenerate). */
export function polygonCentroid2D(poly: readonly Point2D[]): [number, number] {
  const n = poly.length;
  if (n === 0) return [0, 0];
  let area2 = 0;
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < n; i++) {
    const [x0, z0] = poly[i];
    const [x1, z1] = poly[(i + 1) % n];
    const cross = x0 * z1 - x1 * z0;
    area2 += cross;
    cx += (x0 + x1) * cross;
    cz += (z0 + z1) * cross;
  }
  if (Math.abs(area2) > 1e-6) {
    return [cx / (3 * area2), cz / (3 * area2)];
  }
  let sx = 0;
  let sz = 0;
  for (let i = 0; i < n; i++) {
    sx += poly[i][0];
    sz += poly[i][1];
  }
  return [sx / n, sz / n];
}

/** Scale polygon vertices radially about centroid (factor < 1 insets, > 1 expands). */
export function scalePolygonAboutCenter(
  poly: readonly Point2D[],
  factor: number,
  center?: readonly [number, number],
): [number, number][] {
  const [cx, cz] = center ?? polygonCentroid2D(poly);
  return poly.map(([px, pz]) => [
    cx + (px - cx) * factor,
    cz + (pz - cz) * factor,
  ]);
}

function segmentsIntersect2D(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
  dx: number,
  dz: number,
): boolean {
  const rX = bx - ax;
  const rZ = bz - az;
  const sX = dx - cx;
  const sZ = dz - cz;
  const denom = rX * sZ - rZ * sX;
  const qpx = cx - ax;
  const qpz = cz - az;
  if (Math.abs(denom) < 1e-9) {
    // Collinear check (exclude pure endpoint grazing with small 1e-4 slack)
    if (Math.abs(qpx * rZ - qpz * rX) > 1e-5) return false;
    const r2 = rX * rX + rZ * rZ;
    if (r2 < 1e-9) return false;
    const t0 = (qpx * rX + qpz * rZ) / r2;
    const t1 = t0 + (sX * rX + sZ * rZ) / r2;
    const lo = Math.min(t0, t1);
    const hi = Math.max(t0, t1);
    return hi > 1e-4 && lo < 1 - 1e-4;
  }
  const t = (qpx * sZ - qpz * sX) / denom;
  const u = (qpx * rZ - qpz * rX) / denom;
  return t > 1e-4 && t < 1 - 1e-4 && u > 1e-4 && u < 1 - 1e-4;
}

/** Exact 2D intersection check for arbitrary (including concave) simple polygons. */
export function polygonsIntersect2D(
  polyA: readonly Point2D[],
  polyB: readonly Point2D[],
): boolean {
  if (polyA.length < 3 || polyB.length < 3) return false;
  let minAX = Infinity, maxAX = -Infinity, minAZ = Infinity, maxAZ = -Infinity;
  for (let i = 0; i < polyA.length; i++) {
    const x = polyA[i][0], z = polyA[i][1];
    if (x < minAX) minAX = x;
    if (x > maxAX) maxAX = x;
    if (z < minAZ) minAZ = z;
    if (z > maxAZ) maxAZ = z;
  }
  let minBX = Infinity, maxBX = -Infinity, minBZ = Infinity, maxBZ = -Infinity;
  for (let i = 0; i < polyB.length; i++) {
    const x = polyB[i][0], z = polyB[i][1];
    if (x < minBX) minBX = x;
    if (x > maxBX) maxBX = x;
    if (z < minBZ) minBZ = z;
    if (z > maxBZ) maxBZ = z;
  }
  if (maxAX < minBX || maxBX < minAX || maxAZ < minBZ || maxBZ < minAZ) {
    return false;
  }

  for (let i = 0; i < polyA.length; i++) {
    const a1 = polyA[i];
    const a2 = polyA[(i + 1) % polyA.length];
    for (let j = 0; j < polyB.length; j++) {
      const b1 = polyB[j];
      const b2 = polyB[(j + 1) % polyB.length];
      if (segmentsIntersect2D(a1[0], a1[1], a2[0], a2[1], b1[0], b1[1], b2[0], b2[1])) {
        return true;
      }
    }
  }

  // Containment check using edge midpoints & vertices slightly pulled toward centroid
  const [cax, caz] = polygonCentroid2D(polyA);
  if (pointInPolygon2D(cax, caz, polyB)) return true;
  const [cbx, cbz] = polygonCentroid2D(polyB);
  if (pointInPolygon2D(cbx, cbz, polyA)) return true;

  for (let i = 0; i < polyA.length; i++) {
    const a1 = polyA[i];
    const a2 = polyA[(i + 1) % polyA.length];
    if (pointInPolygon2D((a1[0] + a2[0]) * 0.5, (a1[1] + a2[1]) * 0.5, polyB)) {
      return true;
    }
  }
  for (let j = 0; j < polyB.length; j++) {
    const b1 = polyB[j];
    const b2 = polyB[(j + 1) % polyB.length];
    if (pointInPolygon2D((b1[0] + b2[0]) * 0.5, (b1[1] + b2[1]) * 0.5, polyA)) {
      return true;
    }
  }
  return false;
}

/** Exact test whether a world AABB overlaps a 2D polygon (optionally inflated around centroid). */
export function aabbIntersectsPolygon2D(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  poly: readonly Point2D[],
): boolean {
  const boxPoly: readonly Point2D[] = [
    [minX, minZ],
    [maxX, minZ],
    [maxX, maxZ],
    [minX, maxZ],
  ];
  return polygonsIntersect2D(boxPoly, poly);
}

