import { STRUCTURE_BY_ID } from '../cataniaRegistry';
import { pointInOBB, pointInPolygon2D } from '../orientedFrame';
import {
  PIAZZA_ROMA_POLYGON,
  VILLA_BELLINI_POLYGON,
  distanceToPolygonEdge2D,
} from '../sectors/villaBelliniLayout';

/**
 * Pure Three.js-free geometric selector for Via Etnea Basolato Lavico paving:
 * - Covers the continuous Via Etnea axis from Piazza del Duomo to Villa Bellini
 *   plus immediate lateral cross-street approaches between the plazas (~56 m each side).
 * - Strictly excludes existing monumental plaza surfaces (Piazza del Duomo,
 *   Piazza Università, Piazza Stesicoro plazas/monuments, Villa Bellini & Piazza Roma)
 *   so their existing bespoke pavings remain 100% untouched.
 */

export const BASOLATO_TILE_METERS = 2.2;
export const BASOLATO_LATERAL_HALF_W = 56.0;

export const VIA_ETNEA_DUOMO_BELLINI_AXIS: readonly [number, number][] = [
  [43.4, -0.8],      // Porta Uzeda / Duomo south axis
  [28.1, -77.2],     // Piazza Duomo north -> Via Vittorio Emanuele II
  [10.9, -165.2],    // Piazza Università center
  [-18.8, -315.6],   // Quattro Canti (Via Antonino di Sangiuliano)
  [-73.0, -592.0],   // Piazza Stesicoro (between Anfiteatro & Bellini)
  [-138.5, -925.5],  // Villa Bellini SE / Via Angelo Litrico
  [-148.5, -974.9],  // Villa Bellini Ingresso / Via Umberto Primo
  [-199.4, -1234.5], // Viale Regina Margherita / Viale XX Settembre / Villa Bellini NE
];

const PROTECTED_PLAZA_OBBS = [
  STRUCTURE_BY_ID.piazza_duomo_plaza.obb,
  STRUCTURE_BY_ID.piazza_universita_plaza.obb,
  STRUCTURE_BY_ID.monumento_bellini_stesicoro.obb,
  STRUCTURE_BY_ID.anfiteatro_romano.obb,
  STRUCTURE_BY_ID.metro_stesicoro.obb,
] as const;

export function distanceToViaEtneaAxis(x: number, z: number): number {
  let bestSq = Infinity;
  for (let i = 0; i < VIA_ETNEA_DUOMO_BELLINI_AXIS.length - 1; i++) {
    const a = VIA_ETNEA_DUOMO_BELLINI_AXIS[i];
    const b = VIA_ETNEA_DUOMO_BELLINI_AXIS[i + 1];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz;
    if (l2 < 1e-6) continue;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
    const ex = x - (a[0] + t * dx);
    const ez = z - (a[1] + t * dz);
    const d2 = ex * ex + ez * ez;
    if (d2 < bestSq) bestSq = d2;
  }
  return Math.sqrt(bestSq);
}

/**
 * Returns true if world point (x, z) lies inside any existing monumental plaza paving
 * that must NOT be overwritten or touched (Piazza del Duomo, Piazza Università,
 * Piazza Stesicoro monuments/plazas, Villa Bellini interior, Piazza Roma).
 *
 * Uses a `-1.5 m` inset on Piazza Duomo & Piazza Università so street basolato tucks
 * cleanly under their `PAVE_Y = 0.42` perimeter curbs with zero hairline gap.
 */
export function isPointInProtectedPlazaPaving(x: number, z: number): boolean {
  for (let i = 0; i < PROTECTED_PLAZA_OBBS.length; i++) {
    if (pointInOBB(x, z, PROTECTED_PLAZA_OBBS[i], -1.5)) {
      return true;
    }
  }
  if (
    pointInPolygon2D(x, z, VILLA_BELLINI_POLYGON) &&
    distanceToPolygonEdge2D(x, z, VILLA_BELLINI_POLYGON) >= 0.4
  ) {
    return true;
  }
  if (pointInPolygon2D(x, z, PIAZZA_ROMA_POLYGON)) {
    return true;
  }
  return false;
}

/**
 * Returns true if world point (x, z) belongs to the Via Etnea Basolato Lavico corridor
 * (Duomo -> Piazza Università -> Quattro Canti -> Piazza Stesicoro -> Villa Bellini
 * plus immediate lateral side-street approaches between the plazas).
 */
export function isPointInViaEtneaBasolatoCorridor(
  x: number,
  z: number,
  roadName?: string,
): boolean {
  if (z > 40 || z < -1242 || x > 140 || x < -280) return false;
  if (isPointInProtectedPlazaPaving(x, z)) return false;

  const dAxis = distanceToViaEtneaAxis(x, z);

  // South spur of Via Etnea immediately south of Piazza Duomo toward Porta Uzeda
  if (z > 2) {
    return roadName === 'Via Etnea' && z <= 38 && dAxis <= 18.0;
  }

  // Main Via Etnea axis + immediate lateral approaches up to Villa Bellini / Piazza Roma corner
  if (z <= 2 && z >= -1240) {
    if (dAxis <= BASOLATO_LATERAL_HALF_W) return true;
  }

  return false;
}

export interface BasolatoRoadSplit {
  basolatoPieces: [number, number][][];
  asphaltPieces: [number, number][][];
}

/**
 * Splits an OSM road polyline into strictly disjoint `basolatoPieces` and `asphaltPieces`
 * so zero overlapping triangles are ever emitted (no z-fighting), existing plaza pavings
 * stay untouched, and lateral cross-streets taper smoothly out to asphalt past ~56 m.
 */
export function splitRoadPolylineForBasolato(
  pts: readonly (readonly [number, number])[],
  roadName?: string,
  roadClass?: string,
): BasolatoRoadSplit {
  if (pts.length < 2) {
    return { basolatoPieces: [], asphaltPieces: [] };
  }

  if (roadClass === 'cycleway') {
    return {
      basolatoPieces: [],
      asphaltPieces: [pts.map(([x, z]) => [x, z] as [number, number])],
    };
  }

  // Fast O(N_pts) rejection for chunks outside the Duomo -> Villa Bellini bounding box
  let anyNear = false;
  for (let i = 0; i < pts.length; i++) {
    const [px, pz] = pts[i];
    if (px >= -295 && px <= 165 && pz >= -1265 && pz <= 55) {
      anyNear = true;
      break;
    }
  }
  if (!anyNear) {
    return {
      basolatoPieces: [],
      asphaltPieces: [pts.map(([x, z]) => [x, z] as [number, number])],
    };
  }

  const basolatoPieces: [number, number][][] = [];
  const asphaltPieces: [number, number][][] = [];
  let curBas: [number, number][] = [];
  let curAsp: [number, number][] = [];

  const flushBas = () => {
    if (curBas.length >= 2) basolatoPieces.push(curBas);
    curBas = [];
  };
  const flushAsp = () => {
    if (curAsp.length >= 2) asphaltPieces.push(curAsp);
    curAsp = [];
  };

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const segLen = Math.hypot(dx, dz);
    if (segLen < 0.05) continue;

    // Only subdivide when segment overlaps the broader corridor neighborhood
    const segMinX = Math.min(a[0], b[0]);
    const segMaxX = Math.max(a[0], b[0]);
    const segMinZ = Math.min(a[1], b[1]);
    const segMaxZ = Math.max(a[1], b[1]);
    const inCandidateBox =
      segMaxX >= -295 && segMinX <= 165 && segMaxZ >= -1265 && segMinZ <= 55;

    const subSteps = inCandidateBox && segLen > 12.0 ? Math.ceil(segLen / 10.0) : 1;

    for (let k = 0; k < subSteps; k++) {
      const t0 = k / subSteps;
      const t1 = (k + 1) / subSteps;
      const p0x = a[0] + dx * t0;
      const p0z = a[1] + dz * t0;
      const p1x = a[0] + dx * t1;
      const p1z = a[1] + dz * t1;
      const mx = (p0x + p1x) * 0.5;
      const mz = (p0z + p1z) * 0.5;

      // Skip emitting road mesh underneath protected Piazza Duomo / Università slabs
      if (
        pointInOBB(mx, mz, STRUCTURE_BY_ID.piazza_duomo_plaza.obb, -1.5) ||
        pointInOBB(mx, mz, STRUCTURE_BY_ID.piazza_universita_plaza.obb, -1.5)
      ) {
        flushBas();
        flushAsp();
        continue;
      }

      if (inCandidateBox && isPointInViaEtneaBasolatoCorridor(mx, mz, roadName)) {
        flushAsp();
        if (curBas.length === 0) curBas.push([p0x, p0z]);
        curBas.push([p1x, p1z]);
      } else {
        flushBas();
        if (curAsp.length === 0) curAsp.push([p0x, p0z]);
        curAsp.push([p1x, p1z]);
      }
    }
  }

  flushBas();
  flushAsp();
  return { basolatoPieces, asphaltPieces };
}
