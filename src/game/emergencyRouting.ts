import {
  STRUCTURE_BY_ID,
  specLocalToWorld,
  worldToSpecLocal,
} from '../world/cataniaRegistry';
import { isPointInSea } from '../world/cataniaCoastline';
import { getCircleGrid, getColliderGrid, type CircleSpatialGrid, type ColliderSpatialGrid, type SpatialCircle } from '../world/colliderGrid';
import type { OrientedAABB } from '../world/orientedFrame';
import {
  STADIO_METRICS,
  isPointInStadion,
  isPointInStadioEntrance,
} from '../world/stadio/stadioLayout';

export interface RouteWaypoint {
  x: number;
  z: number;
  /** True when passing through a tight tunnel/gate where vehicles should stay centered & moderate speed. */
  isPortal?: boolean;
}

export interface EmergencyRouteOptions {
  colliders: readonly OrientedAABB[];
  /** Circular obstacles (fountains, statues, trees, poles, columns) to route cleanly around. */
  circles?: readonly SpatialCircle[];
  onRoad?: (x: number, z: number) => boolean;
  /** Clearance radius in meters (default 2.15m for ambulances/police cars, 0.55m for paramedics). */
  clearance?: number;
  /** Optional explicit grid step size in meters (auto-scales with route distance when omitted). */
  cellSize?: number;
  /** Allow routing through Stadio Angelo Massimino North/South tunnels onto the pitch. */
  allowStadiumPortals?: boolean;
}

export interface ObstacleVehicleLike {
  x: number;
  z: number;
  vx?: number;
  vz?: number;
  bodyRadius?: number;
  exploded?: boolean;
}

const STADIO_SPEC = STRUCTURE_BY_ID.stadio_massimino;

function stadioWorld(lx: number, lz: number): RouteWaypoint {
  const p = specLocalToWorld(lx, lz, STADIO_SPEC);
  return { x: p.x, z: p.z, isPortal: true };
}

/**
 * Exact vehicle-safe portal chains for Stadio Angelo Massimino:
 * - North Tunnel (Piazza Vincenzo Spedini, local -Z): 11m wide (lx in [-5.5, +5.5])
 * - South Gate (Via Cifali, local +Z): 9m wide (lx in [-4.5, +4.5])
 */
export const STADIO_VEHICLE_PORTALS = {
  north: {
    outerApproach: stadioWorld(0, -94.0),
    tunnelOuter: stadioWorld(0, -79.0),
    tunnelMid: stadioWorld(0, -58.0),
    innerExit: stadioWorld(0, -34.5),
  },
  south: {
    outerApproach: stadioWorld(0, 89.5),
    tunnelOuter: stadioWorld(0, 75.5),
    tunnelMid: stadioWorld(0, 56.0),
    innerExit: stadioWorld(0, 34.5),
  },
} as const;

/** Returns true if world (x, z) is inside the Stadio Angelo Massimino inner bowl (pitch / track / infield). */
export function isInsideStadioBowl(x: number, z: number): boolean {
  const { lx, lz } = worldToSpecLocal(x, z, STADIO_SPEC);
  return isPointInStadion(lx, lz, STADIO_METRICS.straightHalf, STADIO_METRICS.bowlInnerR + 1.5);
}

/** Returns true if world (x, z) is inside the outer stadium footprint or entrance tunnels. */
export function isInsideStadioComplex(x: number, z: number): boolean {
  const { lx, lz } = worldToSpecLocal(x, z, STADIO_SPEC);
  return (
    isPointInStadion(lx, lz, STADIO_METRICS.straightHalf, STADIO_METRICS.bowlWallOuterR + 2.0) ||
    isPointInStadioEntrance(x, z)
  );
}

/** Picks the shorter Stadio Massimino vehicle portal ('north' Piazza Spedini or 'south' Via Cifali). */
export function pickBestStadioPortal(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  entering: boolean,
): 'north' | 'south' {
  const n = STADIO_VEHICLE_PORTALS.north;
  const s = STADIO_VEHICLE_PORTALS.south;
  const nCost = entering
    ? Math.hypot(n.outerApproach.x - fromX, n.outerApproach.z - fromZ) +
      Math.hypot(toX - n.innerExit.x, toZ - n.innerExit.z)
    : Math.hypot(n.innerExit.x - fromX, n.innerExit.z - fromZ) +
      Math.hypot(toX - n.outerApproach.x, toZ - n.outerApproach.z);
  const sCost = entering
    ? Math.hypot(s.outerApproach.x - fromX, s.outerApproach.z - fromZ) +
      Math.hypot(toX - s.innerExit.x, toZ - s.innerExit.z)
    : Math.hypot(s.innerExit.x - fromX, s.innerExit.z - fromZ) +
      Math.hypot(toX - s.outerApproach.x, toZ - s.outerApproach.z);
  return nCost <= sCost ? 'north' : 'south';
}

function isPointObstructed(
  x: number,
  z: number,
  colGrid: ColliderSpatialGrid,
  cirGrid: CircleSpatialGrid | null,
  clearance: number,
): boolean {
  if (isPointInSea(x, z, -3.5)) return true;
  if (colGrid.intersectsCircle(x, z, clearance)) return true;
  if (cirGrid && cirGrid.intersectsCircle(x, z, clearance * 0.85)) return true;
  return false;
}

/** Checks whether the straight segment (x0,z0)->(x1,z1) is free of static colliders, circles, and sea with given radius. */
export function isSegmentClear(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  colliders: readonly OrientedAABB[],
  clearance: number,
  circles?: readonly SpatialCircle[],
  requireRoad?: (x: number, z: number) => boolean,
): boolean {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.25) return true;
  const colGrid = getColliderGrid(colliders);
  const cirGrid = circles && circles.length > 0 ? getCircleGrid(circles) : null;
  const step = Math.max(1.15, Math.min(2.2, clearance * 0.8));
  const steps = Math.ceil(dist / step);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = x0 + dx * t;
    const z = z0 + dz * t;
    if (isPointObstructed(x, z, colGrid, cirGrid, clearance)) return false;
    if (requireRoad && !requireRoad(x, z) && !isPointInStadioEntrance(x, z) && !isInsideStadioBowl(x, z)) {
      return false;
    }
  }
  return true;
}

/** Find the closest collider- and circle-free point near (x, z) by expanding radial rings. */
export function findNearestClearPoint(
  x: number,
  z: number,
  colliders: readonly OrientedAABB[],
  clearance: number,
  maxRadius = 22,
  circles?: readonly SpatialCircle[],
): { x: number; z: number } {
  const colGrid = getColliderGrid(colliders);
  const cirGrid = circles && circles.length > 0 ? getCircleGrid(circles) : null;
  if (!isPointObstructed(x, z, colGrid, cirGrid, clearance)) {
    return { x, z };
  }
  for (let r = 2.0; r <= maxRadius; r += 2.2) {
    const count = 16;
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2;
      const cx = x + Math.cos(a) * r;
      const cz = z + Math.sin(a) * r;
      if (!isPointObstructed(cx, cz, colGrid, cirGrid, clearance)) {
        return { x: cx, z: cz };
      }
    }
  }
  return { x, z };
}

/**
 * Find the closest clear point near (x, z), strongly preferring a paved drivable road (`onRoad`).
 * Used for emergency vehicle spawns, recovery repositioning, and unreachable-building fallbacks.
 */
export function findNearestRoadClearPoint(
  x: number,
  z: number,
  colliders: readonly OrientedAABB[],
  clearance: number,
  onRoad?: (px: number, pz: number) => boolean,
  circles?: readonly SpatialCircle[],
  maxRadius = 32,
): { x: number; z: number } {
  const colGrid = getColliderGrid(colliders);
  const cirGrid = circles && circles.length > 0 ? getCircleGrid(circles) : null;
  const isOk = (px: number, pz: number) => !isPointObstructed(px, pz, colGrid, cirGrid, clearance);

  if (isOk(x, z) && (!onRoad || onRoad(x, z))) {
    return { x, z };
  }

  let fallback: { x: number; z: number } | null = isOk(x, z) ? { x, z } : null;
  for (let r = 2.5; r <= maxRadius; r += 2.5) {
    const count = 16;
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2;
      const cx = x + Math.cos(a) * r;
      const cz = z + Math.sin(a) * r;
      if (!isOk(cx, cz)) continue;
      if (!onRoad || onRoad(cx, cz)) return { x: cx, z: cz };
      if (!fallback) fallback = { x: cx, z: cz };
    }
  }
  return fallback ?? { x, z };
}

/**
 * Adaptive multi-scale road-first A* pathfinder over Catania's buildings (`colliders`),
 * circular obstacles (`circles`: fountains, trees, statues, poles), coastline, and drivable streets (`onRoad`).
 *
 * Key guarantees:
 *  - Checks both cell centers AND step midpoints so paths NEVER tunnel through thin walls/fences;
 *  - Strongly favors drivable streets & street centerlines over cutting through plazas/courtyards;
 *  - Dynamically adapts cell size so long urban detours (up to 520m+ across multiple blocks) always resolve;
 *  - Never appends an obstructed direct jump when a goal is enclosed behind a solid wall.
 */
function planLocalGridAStar(
  sx: number,
  sz: number,
  gx: number,
  gz: number,
  opts: EmergencyRouteOptions,
): RouteWaypoint[] {
  const clearance = opts.clearance ?? 2.15;
  const colliders = opts.colliders;
  const circles = opts.circles;
  const onRoad = opts.onRoad;

  const colGrid = getColliderGrid(colliders);
  const cirGrid = circles && circles.length > 0 ? getCircleGrid(circles) : null;

  const directDist = Math.hypot(gx - sx, gz - sz);
  if (directDist < 5.5 && isSegmentClear(sx, sz, gx, gz, colliders, clearance * 0.85, circles)) {
    return [{ x: gx, z: gz }];
  }

  // Fast-path: only skip A* when VERY close AND straight segment is completely free of buildings & circles (and stays on road if both ends are on road)
  const bothOnRoad = !!onRoad && onRoad(sx, sz) && onRoad(gx, gz);
  if (
    directDist <= 26 &&
    isSegmentClear(sx, sz, gx, gz, colliders, clearance + 0.35, circles, bothOnRoad ? onRoad : undefined)
  ) {
    return [{ x: gx, z: gz }];
  }

  const startClear = findNearestClearPoint(sx, sz, colliders, clearance * 0.9, 18, circles);
  const goalClear = findNearestClearPoint(gx, gz, colliders, clearance * 0.9, 24, circles);

  // Generous search padding so vehicles can detour cleanly around large historic palazzi & parallel arterial streets
  const pad = Math.max(60, Math.min(145, directDist * 0.44));
  const minX = Math.min(startClear.x, goalClear.x) - pad;
  const maxX = Math.max(startClear.x, goalClear.x) + pad;
  const minZ = Math.min(startClear.z, goalClear.z) - pad;
  const maxZ = Math.max(startClear.z, goalClear.z) + pad;

  const spanX = maxX - minX;
  const spanZ = maxZ - minZ;
  const maxGridDim = 76;
  const baseCell =
    opts.cellSize ??
    (directDist <= 95 ? 4.0 : directDist <= 190 ? 5.2 : 6.8);
  const cellSize = Math.max(baseCell, spanX / (maxGridDim - 1), spanZ / (maxGridDim - 1));

  const cols = Math.max(6, Math.min(maxGridDim, Math.ceil(spanX / cellSize) + 1));
  const rows = Math.max(6, Math.min(maxGridDim, Math.ceil(spanZ / cellSize) + 1));
  const total = cols * rows;

  const clampCol = (x: number) => Math.max(0, Math.min(cols - 1, Math.round((x - minX) / cellSize)));
  const clampRow = (z: number) => Math.max(0, Math.min(rows - 1, Math.round((z - minZ) / cellSize)));
  const cellX = (c: number) => minX + c * cellSize;
  const cellZ = (r: number) => minZ + r * cellSize;

  const sc = clampCol(startClear.x);
  const sr = clampRow(startClear.z);
  const gc = clampCol(goalClear.x);
  const gr = clampRow(goalClear.z);
  const startIdx = sr * cols + sc;
  const goalIdx = gr * cols + gc;

  if (startIdx === goalIdx) {
    return [{ x: goalClear.x, z: goalClear.z }];
  }

  // Lazy-evaluated walkability cache: 0 = unknown, 1 = walkable road, 2 = walkable offroad, 3 = blocked
  const cellState = new Uint8Array(total);
  const evalCell = (idx: number): number => {
    const cached = cellState[idx];
    if (cached !== 0) return cached;
    if (idx === startIdx || idx === goalIdx) {
      cellState[idx] = 1;
      return 1;
    }
    const c = idx % cols;
    const r = (idx - c) / cols;
    const wx = cellX(c);
    const wz = cellZ(r);
    if (isPointObstructed(wx, wz, colGrid, cirGrid, clearance)) {
      cellState[idx] = 3;
      return 3;
    }
    const roadLike =
      !onRoad ||
      onRoad(wx, wz) ||
      isPointInStadioEntrance(wx, wz) ||
      isInsideStadioBowl(wx, wz);
    cellState[idx] = roadLike ? 1 : 2;
    return cellState[idx];
  };

  // Need edge-midpoint obstacle verification whenever grid step exceeds ~1.7× vehicle radius (prevents thin-wall tunneling!)
  const checkEdgeMidpoint = cellSize > clearance * 1.65;

  const gScore = new Float32Array(total);
  gScore.fill(Infinity);
  const parent = new Int32Array(total);
  parent.fill(-1);
  const closed = new Uint8Array(total);

  // Binary min-heap on cell indices
  const heapIdx = new Int32Array(total);
  const heapF = new Float32Array(total);
  let heapSize = 0;

  const heapPush = (idx: number, f: number) => {
    let i = heapSize++;
    heapIdx[i] = idx;
    heapF[i] = f;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapF[p] <= heapF[i]) break;
      const ti = heapIdx[p]; heapIdx[p] = heapIdx[i]; heapIdx[i] = ti;
      const tf = heapF[p]; heapF[p] = heapF[i]; heapF[i] = tf;
      i = p;
    }
  };

  const heapPop = (): number => {
    const top = heapIdx[0];
    heapSize--;
    if (heapSize > 0) {
      heapIdx[0] = heapIdx[heapSize];
      heapF[0] = heapF[heapSize];
      let i = 0;
      while (true) {
        const l = i * 2 + 1;
        const r = l + 1;
        let smallest = i;
        if (l < heapSize && heapF[l] < heapF[smallest]) smallest = l;
        if (r < heapSize && heapF[r] < heapF[smallest]) smallest = r;
        if (smallest === i) break;
        const ti = heapIdx[i]; heapIdx[i] = heapIdx[smallest]; heapIdx[smallest] = ti;
        const tf = heapF[i]; heapF[i] = heapF[smallest]; heapF[smallest] = tf;
        i = smallest;
      }
    }
    return top;
  };

  gScore[startIdx] = 0;
  heapPush(startIdx, Math.hypot(gc - sc, gr - sr));

  const DIRS: readonly [number, number, number][] = [
    [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
    [1, 1, Math.SQRT2], [-1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, -1, Math.SQRT2],
  ];

  let found = false;
  let closestIdx = startIdx;
  let closestH = Math.hypot(gc - sc, gr - sr);
  let expanded = 0;
  const maxExpand = 3600;

  while (heapSize > 0 && expanded < maxExpand) {
    const cur = heapPop();
    if (closed[cur]) continue;
    closed[cur] = 1;
    expanded++;

    if (cur === goalIdx) {
      found = true;
      break;
    }

    const cc = cur % cols;
    const cr = (cur - cc) / cols;
    const hCur = Math.hypot(gc - cc, gr - cr);
    if (hCur < closestH) {
      closestH = hCur;
      closestIdx = cur;
    }

    const curWx = cellX(cc);
    const curWz = cellZ(cr);
    const baseG = gScore[cur];

    for (let d = 0; d < 8; d++) {
      const nc = cc + DIRS[d][0];
      const nr = cr + DIRS[d][1];
      if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
      const nIdx = nr * cols + nc;
      if (closed[nIdx]) continue;

      const st = evalCell(nIdx);
      if (st === 3) continue;

      // Prevent diagonal corner-cutting across solid walls
      if (d >= 4) {
        const s1 = evalCell(cr * cols + nc);
        const s2 = evalCell(nr * cols + cc);
        if (s1 === 3 || s2 === 3) continue;
      }

      // Prevent tunneling across thin walls/fences/fountains between coarse cell centers
      if (checkEdgeMidpoint && nIdx !== goalIdx) {
        const mx = (curWx + cellX(nc)) * 0.5;
        const mz = (curWz + cellZ(nr)) * 0.5;
        if (isPointObstructed(mx, mz, colGrid, cirGrid, clearance * 0.92)) continue;
      }

      // Strong road-network preference: vehicles stay on paved streets & corridors rather than cutting across sidewalks/plazas
      let terrainMul = st === 1 ? 1.0 : 3.4;

      // Centerline cushion: penalize cells right next to building facades/walls so turning cars never scrape corners
      if (
        (nc + 1 < cols && evalCell(nr * cols + (nc + 1)) === 3) ||
        (nc - 1 >= 0 && evalCell(nr * cols + (nc - 1)) === 3) ||
        (nr + 1 < rows && evalCell((nr + 1) * cols + nc) === 3) ||
        (nr - 1 >= 0 && evalCell((nr - 1) * cols + nc) === 3)
      ) {
        terrainMul += 0.9;
      }

      const ng = baseG + DIRS[d][2] * terrainMul;
      if (ng < gScore[nIdx]) {
        gScore[nIdx] = ng;
        parent[nIdx] = cur;
        const h = Math.hypot(gc - nc, gr - nr);
        heapPush(nIdx, ng + h * 1.15);
      }
    }
  }

  const endIdx = found ? goalIdx : closestIdx;
  const rawPts: RouteWaypoint[] = [];
  let cur = endIdx;
  let guard = 0;
  while (cur !== -1 && cur !== startIdx && guard < total) {
    const c = cur % cols;
    const r = (cur - c) / cols;
    rawPts.push({ x: cellX(c), z: cellZ(r) });
    cur = parent[cur];
    guard++;
  }
  rawPts.reverse();

  // Only replace the final cell with exact `goalClear` if A* actually reached the goal (or has clear LOS to it)!
  // NEVER blindly overwrite a partial path with an obstructed jump through a building wall!
  if (rawPts.length > 0) {
    if (found) {
      const prevPt = rawPts.length >= 2 ? rawPts[rawPts.length - 2] : startClear;
      if (isSegmentClear(prevPt.x, prevPt.z, goalClear.x, goalClear.z, colliders, clearance * 0.9, circles)) {
        rawPts[rawPts.length - 1] = { x: goalClear.x, z: goalClear.z };
      } else {
        rawPts.push({ x: goalClear.x, z: goalClear.z });
      }
    }
  } else if (isSegmentClear(startClear.x, startClear.z, goalClear.x, goalClear.z, colliders, clearance * 0.85, circles)) {
    rawPts.push({ x: goalClear.x, z: goalClear.z });
  } else {
    // Fallback to nearest reachable road point beside the car rather than aiming through a wall
    const nearRoad = findNearestRoadClearPoint(startClear.x, startClear.z, colliders, clearance, onRoad, circles, 22);
    rawPts.push(nearRoad);
  }

  // Road-preserving string-pull smoothing: collapses collinear street segments while NEVER cutting across building corners or off-road plazas
  const smoothed: RouteWaypoint[] = [];
  let anchorX = startClear.x;
  let anchorZ = startClear.z;
  let i = 0;
  while (i < rawPts.length) {
    let farthest = i;
    const anchorOnRoad = !!onRoad && onRoad(anchorX, anchorZ);
    const lookMax = Math.min(rawPts.length - 1, i + 10);
    for (let j = lookMax; j > i; j--) {
      const targetPt = rawPts[j];
      const keepOnRoad = anchorOnRoad && !!onRoad && onRoad(targetPt.x, targetPt.z);
      if (
        isSegmentClear(
          anchorX,
          anchorZ,
          targetPt.x,
          targetPt.z,
          colliders,
          clearance + 0.45,
          circles,
          keepOnRoad ? onRoad : undefined,
        )
      ) {
        farthest = j;
        break;
      }
    }
    const chosen = rawPts[farthest];
    smoothed.push(chosen);
    anchorX = chosen.x;
    anchorZ = chosen.z;
    i = farthest + 1;
  }

  return smoothed;
}

export interface ObstacleFeelerResult {
  /** Minimum clear distance straight ahead across center + left/right bumper rays. */
  clrF: number;
  /** Weighted clearance on the +heading (left) side. */
  clrL: number;
  /** Weighted clearance on the -heading (right) side. */
  clrR: number;
  /** True if any forward bumper ray hit within lookDist. */
  hitFront: boolean;
  /** True if tightly boxed in ahead and on both flanks (should reverse cleanly). */
  boxedIn: boolean;
  /** Preferred steering direction while reversing (+1 or -1) to swing nose toward the more open flank. */
  bestReverseSteer: number;
}

/**
 * 7-ray bumper-width obstacle feeler against BOTH building colliders AND circular obstacles
 * (fountains, trees, statues, poles) + coastline.
 * Prevents emergency vehicles from snagging left/right fenders on building corners or trees.
 */
export function sampleObstacleFeelers(
  carX: number,
  carZ: number,
  heading: number,
  lookDist: number,
  colliders: readonly OrientedAABB[],
  circles?: readonly SpatialCircle[],
  bumperHalfWidth = 1.15,
): ObstacleFeelerResult {
  const colGrid = getColliderGrid(colliders);
  const cirGrid = circles && circles.length > 0 ? getCircleGrid(circles) : null;

  const cast = (ox: number, oz: number, ang: number, maxD: number, circlePad: number): number => {
    const dx = Math.sin(ang);
    const dz = Math.cos(ang);
    let best = maxD;
    const hCol = colGrid.raycastXZ(ox, oz, dx, dz, best);
    if (hCol !== null && hCol < best) best = hCol;
    if (cirGrid) {
      const hCir = cirGrid.raycastXZ(ox, oz, dx, dz, best, circlePad);
      if (hCir !== null && hCir < best) best = hCir;
    }
    // Check sea boundary at tip & midpoint
    if (isPointInSea(ox + dx * Math.min(best, maxD * 0.55), oz + dz * Math.min(best, maxD * 0.55), -3.0)) {
      best = Math.min(best, maxD * 0.4);
    }
    return best;
  };

  // In ArcadeCar: forward = (sin h, cos h); +heading side (left) = (cos h, -sin h)
  const sx = Math.cos(heading);
  const sz = -Math.sin(heading);

  const fCenter = cast(carX, carZ, heading, lookDist, 0.9);
  const fLeftBumper = cast(carX + sx * bumperHalfWidth, carZ + sz * bumperHalfWidth, heading, lookDist * 0.92, 0.55);
  const fRightBumper = cast(carX - sx * bumperHalfWidth, carZ - sz * bumperHalfWidth, heading, lookDist * 0.92, 0.55);

  const l1 = cast(carX, carZ, heading + 0.42, lookDist, 0.85);
  const r1 = cast(carX, carZ, heading - 0.42, lookDist, 0.85);
  const l2 = cast(carX, carZ, heading + 0.92, lookDist * 0.82, 0.75);
  const r2 = cast(carX, carZ, heading - 0.92, lookDist * 0.82, 0.75);

  const clrF = Math.min(fCenter, fLeftBumper, fRightBumper);
  const clrL = Math.min(l1, fLeftBumper + 1.8) * 0.62 + l2 * 0.38;
  const clrR = Math.min(r1, fRightBumper + 1.8) * 0.62 + r2 * 0.38;
  const hitFront = clrF < lookDist * 0.9;
  const boxedIn = clrF < 4.4 && clrL < 5.4 && clrR < 5.4;
  // While reversing (vF < -0.5), ArcadeCar heading += steer * dt -> +steer swings nose toward +heading (left)
  const bestReverseSteer = clrL >= clrR ? 0.82 : -0.82;

  return { clrF, clrL, clrR, hitFront, boxedIn, bestReverseSteer };
}

/**
 * High-level route planner for 118 ambulances, police cruisers, and paramedics.
 * Automatically splices Stadio Angelo Massimino North/South tunnel portals whenever
 * entering or exiting the stadium pitch so emergency vehicles drive smoothly onto the grass.
 */
export function planEmergencyRoute(
  sx: number,
  sz: number,
  gx: number,
  gz: number,
  opts: EmergencyRouteOptions,
): RouteWaypoint[] {
  const allowPortals = opts.allowStadiumPortals !== false;

  if (allowPortals) {
    const startInBowl = isInsideStadioBowl(sx, sz);
    const goalInBowl = isInsideStadioBowl(gx, gz);

    if (!startInBowl && goalInBowl) {
      // Entering Stadio Massimino from city streets -> route to best tunnel forecourt, then straight onto the pitch!
      const side = pickBestStadioPortal(sx, sz, gx, gz, true);
      const portal = STADIO_VEHICLE_PORTALS[side];
      const approach = planLocalGridAStar(sx, sz, portal.outerApproach.x, portal.outerApproach.z, opts);
      return [
        ...approach,
        portal.tunnelOuter,
        portal.tunnelMid,
        portal.innerExit,
        { x: gx, z: gz },
      ];
    }

    if (startInBowl && !goalInBowl) {
      // Exiting Stadio Massimino back to Catania streets -> drive cleanly out the nearest tunnel, then road route!
      const side = pickBestStadioPortal(sx, sz, gx, gz, false);
      const portal = STADIO_VEHICLE_PORTALS[side];
      const exitLeg = planLocalGridAStar(portal.outerApproach.x, portal.outerApproach.z, gx, gz, opts);
      return [
        portal.innerExit,
        portal.tunnelMid,
        portal.tunnelOuter,
        portal.outerApproach,
        ...exitLeg,
      ];
    }

    if (startInBowl && goalInBowl) {
      // Both already inside stadium bowl -> open pitch/track navigation
      return [{ x: gx, z: gz }];
    }
  }

  return planLocalGridAStar(sx, sz, gx, gz, opts);
}

/**
 * Computes lateral steering bias and speed factor to avoid colliding with other vehicles
 * (parked cars, civilian traffic, police cruisers, or another ambulance) ahead of an emergency car.
 */
export function computeVehicleAvoidance(
  carX: number,
  carZ: number,
  heading: number,
  speed: number,
  others: readonly ObstacleVehicleLike[],
  selfRef?: unknown,
): { steerBias: number; speedCapFactor: number; blockedAhead: boolean } {
  const fx = Math.sin(heading);
  const fz = Math.cos(heading);
  const rx = Math.cos(heading); // right-hand lateral unit vector in (+sin, +cos) heading frame
  const rz = -Math.sin(heading);

  const lookAhead = Math.min(20, 8.5 + speed * 0.55);
  let steerBias = 0;
  let speedCapFactor = 1.0;
  let blockedAhead = false;

  for (let i = 0; i < others.length; i++) {
    const o = others[i];
    if (!o || o === selfRef || o.exploded) continue;
    const dx = o.x - carX;
    const dz = o.z - carZ;
    const distSq = dx * dx + dz * dz;
    if (distSq > lookAhead * lookAhead || distSq < 0.01) continue;

    const fwd = dx * fx + dz * fz;
    if (fwd < 0.4 || fwd > lookAhead) continue;

    const lat = dx * rx + dz * rz; // + = right of our nose, - = left of our nose
    const pad = (o.bodyRadius ?? 2.0) + 1.55;
    if (Math.abs(lat) > pad + 1.1) continue;

    const urgency = 1 - fwd / lookAhead;
    // Steer away from the obstacle: if obstacle is to our right (lat >= 0), steer left (+angle in atan2(x,z)?)
    // Note: in ArcadeCar heading += steer, positive err turns toward +atan2(dx, dz):
    // fx = sin(h), fz = cos(h) -> increasing h rotates (sin h, cos h) toward (+cos h, -sin h) = RIGHT!
    // Wait: d/dh(sin h) = cos h = rx, d/dh(cos h) = -sin h = rz! So +heading turns RIGHT, -heading turns LEFT!
    const turnDir = lat >= 0 ? -1 : 1; // obstacle on right (+lat) -> steer left (-err)
    steerBias += turnDir * (0.55 + urgency * 1.15);

    if (fwd < 7.5 && Math.abs(lat) < pad * 0.88) {
      speedCapFactor = Math.min(speedCapFactor, 0.35);
      if (fwd < 4.4 && Math.abs(lat) < pad * 0.72) {
        blockedAhead = true;
      }
    } else if (fwd < 12.5 && Math.abs(lat) < pad) {
      speedCapFactor = Math.min(speedCapFactor, 0.65);
    }
  }

  return {
    steerBias: Math.max(-1.6, Math.min(1.6, steerBias)),
    speedCapFactor,
    blockedAhead,
  };
}
