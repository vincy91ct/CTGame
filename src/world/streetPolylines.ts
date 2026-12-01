/**
 * Non-linear (curved & angled) street network for Catania (Via Caronda, Via Plebiscito,
 * Via Passo Gravina, Via Vincenzo Giuffrida, Via Rocca Romana / Lago di Nicito,
 * Via Cardinale Dusmet Est / SS114 Porto, Via Cristoforo Colombo).
 *
 * Kept Three.js-free so it can be unit-tested in Node and shared cleanly across
 * City.ts (3D ribbons + building clearance + onRoad + toponymy), TrafficDirector.ts
 * (multi-segment curved steering & heavy-vehicle zoning), and HUD.ts (GTA minimap).
 */

import {
  CORSO_ITALIA_POINTS,
  CORSO_METRICS,
  VIALE_XX_SETTEMBRE_POINTS,
} from './corsoItaliaLayout';
import { CATANIA_Z, etneaLocalToWorld } from './duomoEtneaLayout';
import { LUNGOMARE_METRICS, LUNGOMARE_ROAD_WORLD_POINTS } from './lungomare/lungomareLayout';
import { CIBALI_POLYLINES } from './cibali/cibaliLayout';
import { PLEBISCITO_POLYLINES } from './plebiscito/plebiscitoLayout';
import { PORTO_SUD_POLYLINES } from './portoSud/portoSudLayout';
import { OVEST_NESIMA_POLYLINES } from './ovestNesima/ovestNesimaLayout';
import { BORGO_NORD_POLYLINES } from './borgoNord/borgoNordLayout';
import { EST_PICANELLO_POLYLINES } from './estPicanello/estPicanelloLayout';

export type RoadClass = 'pedestrian' | 'center' | 'bus-corridor' | 'peripheral' | 'port';

export interface StreetPolyline {
  id?: string;
  name: string;
  width: number;
  /** Optional per-segment widths (length = points.length - 1) for irregular streets like Via Plebiscito */
  segmentWidths?: number[];
  roadClass: RoadClass;
  points: [number, number][]; // [x, z] waypoints in world meters
  major?: boolean;
  /** True when bespoke 3D road/sidewalk geometry is built externally (skips generic City.ts ribbon) */
  customRender?: boolean;
}

function etneaPt(lx: number, lz: number): [number, number] {
  const p = etneaLocalToWorld(lx, lz);
  return [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10];
}

export const STREET_POLYLINES: StreetPolyline[] = [
  {
    id: 'via_etnea_alta',
    name: 'Via Etnea Alta (Stesicoro · Villa Bellini · Borgo · Tondo Gioeni)',
    width: 11.2,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      etneaPt(0, CATANIA_Z.piazzaStesicoro - 16),
      etneaPt(0, CATANIA_Z.viaPaciniUmberto),
      etneaPt(0, CATANIA_Z.vialeReginaMargherita),
      etneaPt(0, CATANIA_Z.piazzaCavourBorgo),
      etneaPt(0, CATANIA_Z.circonvallazione),
    ],
  },
  {
    id: 'via_etnea_pedonale',
    name: 'Via Etnea (Zona Pedonale · Duomo · Università · Stesicoro)',
    width: 11.0,
    roadClass: 'pedestrian',
    major: true,
    customRender: true,
    points: [
      etneaPt(0, CATANIA_Z.duomoCenter),
      etneaPt(0, CATANIA_Z.piazzaUniversita),
      etneaPt(0, CATANIA_Z.quattroCanti),
      etneaPt(0, CATANIA_Z.piazzaStesicoro),
    ],
  },
  {
    id: 'lungomare_viale_ruggero_lauria',
    name: 'Lungomare di Catania (Viale Ruggero di Lauria · Viale Artale Alagona)',
    width: LUNGOMARE_METRICS.roadWidth,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: LUNGOMARE_ROAD_WORLD_POINTS.map(([x, z]) => [x, z] as [number, number]),
  },
  {
    name: 'Viale XX Settembre',
    width: CORSO_METRICS.xxSettembreRoadW,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: VIALE_XX_SETTEMBRE_POINTS,
  },
  {
    name: 'Corso Italia',
    width: CORSO_METRICS.corsoItaliaRoadW,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: CORSO_ITALIA_POINTS,
  },
  // Complete Google Maps Quartiere Cibali road network linking Stadio Angelo Massimino to Catania
  ...CIBALI_POLYLINES,
  // Georeferenced Catania Stradario modules (Via Plebiscito, Porto Sud, Ovest/Nesima, Borgo Nord, Est/Picanello)
  ...PLEBISCITO_POLYLINES,
  ...PORTO_SUD_POLYLINES,
  ...OVEST_NESIMA_POLYLINES,
  ...BORGO_NORD_POLYLINES,
  ...EST_PICANELLO_POLYLINES,
];

/** Squared distance from point (px, pz) to line segment (ax, az)-(bx, bz). */
export function distSqPointToSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-8) {
    const ex = px - ax;
    const ez = pz - az;
    return ex * ex + ez * ez;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  const cx = ax + t * dx;
  const cz = az + t * dz;
  const ex = px - cx;
  const ez = pz - cz;
  return ex * ex + ez * ez;
}

/** Returns the width of segment `segIdx` on a StreetPolyline (honoring optional `segmentWidths`). */
export function segmentWidthAt(poly: StreetPolyline, segIdx: number): number {
  const sw = poly.segmentWidths;
  if (sw && segIdx >= 0 && segIdx < sw.length) {
    return sw[segIdx];
  }
  return poly.width;
}

/** Shortest Euclidean distance from point (px, pz) to a StreetPolyline centerline. */
export function distPointToPolyline(px: number, pz: number, poly: StreetPolyline): number {
  let bestSq = Infinity;
  const pts = poly.points;
  for (let i = 0; i < pts.length - 1; i++) {
    const dSq = distSqPointToSegment(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (dSq < bestSq) bestSq = dSq;
  }
  return Math.sqrt(bestSq);
}

/** Minimum signed clearance (distance minus segment half-width) from (px, pz) to a StreetPolyline. */
export function clearancePointToPolyline(px: number, pz: number, poly: StreetPolyline): number {
  let bestClearance = Infinity;
  const pts = poly.points;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = Math.sqrt(distSqPointToSegment(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
    const clearance = d - segmentWidthAt(poly, i) * 0.5;
    if (clearance < bestClearance) bestClearance = clearance;
  }
  return bestClearance;
}

export interface PolylineBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxHalfW: number;
}

const _polyBoundsCache = new WeakMap<StreetPolyline, PolylineBounds>();

/** Returns cached world-space AABB (including half-width) for a StreetPolyline. */
export function getPolylineBounds(poly: StreetPolyline): PolylineBounds {
  let b = _polyBoundsCache.get(poly);
  if (b) return b;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let maxW = poly.width;
  if (poly.segmentWidths) {
    for (let i = 0; i < poly.segmentWidths.length; i++) {
      if (poly.segmentWidths[i] > maxW) maxW = poly.segmentWidths[i];
    }
  }
  const half = maxW * 0.5;
  const pts = poly.points;
  for (let i = 0; i < pts.length; i++) {
    const x = pts[i][0];
    const z = pts[i][1];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  b = { minX: minX - half, maxX: maxX + half, minZ: minZ - half, maxZ: maxZ + half, maxHalfW: half };
  _polyBoundsCache.set(poly, b);
  return b;
}

const POLY_CELL_SIZE = 64;
const POLY_INV_CELL = 1 / POLY_CELL_SIZE;
const POLY_KEY_BIAS = 4096;
const POLY_KEY_STRIDE = 8192;
let _polyGrid: Map<number, StreetPolyline[]> | null = null;

function getPolylineGrid(): Map<number, StreetPolyline[]> {
  if (_polyGrid) return _polyGrid;
  const grid = new Map<number, StreetPolyline[]>();
  const pad = 6; // extra margin for road/location queries
  for (let i = 0; i < STREET_POLYLINES.length; i++) {
    const poly = STREET_POLYLINES[i];
    if (poly.points.length < 2) continue;
    const b = getPolylineBounds(poly);
    const minCx = Math.floor((b.minX - pad) * POLY_INV_CELL);
    const maxCx = Math.floor((b.maxX + pad) * POLY_INV_CELL);
    const minCz = Math.floor((b.minZ - pad) * POLY_INV_CELL);
    const maxCz = Math.floor((b.maxZ + pad) * POLY_INV_CELL);
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const k = (cx + POLY_KEY_BIAS) * POLY_KEY_STRIDE + (cz + POLY_KEY_BIAS);
        let arr = grid.get(k);
        if (!arr) {
          arr = [];
          grid.set(k, arr);
        }
        arr.push(poly);
      }
    }
  }
  _polyGrid = grid;
  return grid;
}

/** True if point (x, z) lies on any curved/angled polyline roadway (plus optional extra margin). */
export function isPointOnPolylineRoad(x: number, z: number, extraMargin = 0): boolean {
  const cx = Math.floor(x * POLY_INV_CELL);
  const cz = Math.floor(z * POLY_INV_CELL);
  const bucket = getPolylineGrid().get((cx + POLY_KEY_BIAS) * POLY_KEY_STRIDE + (cz + POLY_KEY_BIAS));
  if (!bucket) return false;
  for (let i = 0; i < bucket.length; i++) {
    const p = bucket[i];
    const b = getPolylineBounds(p);
    if (x < b.minX - extraMargin || x > b.maxX + extraMargin || z < b.minZ - extraMargin || z > b.maxZ + extraMargin) {
      continue;
    }
    if (p.segmentWidths) {
      if (clearancePointToPolyline(x, z, p) <= extraMargin) return true;
    } else {
      const half = p.width * 0.5 + extraMargin;
      if (distPointToPolyline(x, z, p) <= half) return true;
    }
  }
  return false;
}

/** Returns the name of the curved/angled polyline street if (x, z) is on or immediately beside it. */
export function polylineLocationName(x: number, z: number, margin = 2.0): string | null {
  const cx = Math.floor(x * POLY_INV_CELL);
  const cz = Math.floor(z * POLY_INV_CELL);
  const bucket = getPolylineGrid().get((cx + POLY_KEY_BIAS) * POLY_KEY_STRIDE + (cz + POLY_KEY_BIAS));
  if (!bucket) return null;
  let bestName: string | null = null;
  let bestClearance = Infinity;
  for (let i = 0; i < bucket.length; i++) {
    const p = bucket[i];
    const b = getPolylineBounds(p);
    if (x < b.minX - margin || x > b.maxX + margin || z < b.minZ - margin || z > b.maxZ + margin) {
      continue;
    }
    const clearance = p.segmentWidths
      ? clearancePointToPolyline(x, z, p)
      : distPointToPolyline(x, z, p) - p.width * 0.5;
    if (clearance <= margin && clearance < bestClearance) {
      bestClearance = clearance;
      bestName = p.name;
    }
  }
  return bestName;
}

/**
 * Checks whether an axis-aligned rectangle centered at (cx, cz) with size (w, d)
 * comes within `pad` meters of any polyline street carriageway.
 * Used when placing generic palazzi inside urban blocks so zero buildings ever clip curved roads.
 */
export function rectIntersectsAnyPolyline(
  cx: number,
  cz: number,
  w: number,
  d: number,
  pad = 2.0,
): boolean {
  const hw = w * 0.5;
  const hd = d * 0.5;
  // Sample center, 4 corners, and 4 edge midpoints plus segment-vs-AABB closest distance
  for (let i = 0; i < STREET_POLYLINES.length; i++) {
    const poly = STREET_POLYLINES[i];
    const pts = poly.points;

    for (let s = 0; s < pts.length - 1; s++) {
      const clearance = segmentWidthAt(poly, s) * 0.5 + pad;
      const clearSq = clearance * clearance;
      const ax = pts[s][0];
      const az = pts[s][1];
      const bx = pts[s + 1][0];
      const bz = pts[s + 1][1];

      // Quick AABB reject for this segment
      const segMinX = Math.min(ax, bx) - clearance;
      const segMaxX = Math.max(ax, bx) + clearance;
      const segMinZ = Math.min(az, bz) - clearance;
      const segMaxZ = Math.max(az, bz) + clearance;
      if (cx + hw < segMinX || cx - hw > segMaxX || cz + hd < segMinZ || cz - hd > segMaxZ) {
        continue;
      }

      // Subdivide segment into samples every ~3 m and check distance to AABB
      const segLen = Math.hypot(bx - ax, bz - az);
      const steps = Math.max(2, Math.ceil(segLen / 3.0));
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        const sx = ax + (bx - ax) * t;
        const sz = az + (bz - az) * t;
        const clampedX = Math.max(cx - hw, Math.min(cx + hw, sx));
        const clampedZ = Math.max(cz - hd, Math.min(cz + hd, sz));
        const dx = sx - clampedX;
        const dz = sz - clampedZ;
        if (dx * dx + dz * dz < clearSq) {
          return true;
        }
      }
    }
  }
  return false;
}
