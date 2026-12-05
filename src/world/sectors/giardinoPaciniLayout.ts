/**
 * Pure Three.js-free 1:1 Real Catania Giardino Pacini ("Villa 'ê varagghi"),
 * Curved Archi della Marina viaduct, and Piazza Paolo Borsellino (Piazza Alcalà) layout.
 *
 * Mounted directly on Catania's real 1:1 OSM parcels:
 *   - Giardino Pacini: exact 39-vertex `WAY 5029615` bounded flush by Via Dusmet (N),
 *     Via Pardo / Via Lavandaie (W/S), and Via Ionica (E).
 *   - Archi della Marina: curved multi-arch 19th-century railway viaduct sweeping WSW -> ENE
 *     across the northern coastal garden corridor (passable underneath along every street/path).
 *   - Piazza Paolo Borsellino: exact trapezoidal transit hub strictly east of Via Ionica,
 *     west of Rotatoria Porto / SS114 (`WAY 904591601`), north of Via Alcalà (`WAY 402553858`),
 *     and south of Archi della Marina (`z >= 72.5`).
 */

import { STRUCTURE_BY_ID } from '../cataniaRegistry';
import {
  createOrientedFrame,
  localToWorld,
  makeOBB,
  pointInPolygon2D,
  worldToLocal,
  type OBBData,
  type OrientedFrame,
  type Point2D,
} from '../orientedFrame';

export const GIARDINO_PACINI_BASE_Y = 0.12;
export const PIAZZA_BORSELLINO_BASE_Y = 0.08;

/** Exact 39-vertex real OSM perimeter (`WAY 5029615`) of Giardino Pacini. */
export const GIARDINO_PACINI_POLYGON: readonly Point2D[] =
  STRUCTURE_BY_ID.giardino_pacini.worldPolygon!;

/** Exact 8-vertex trapezoidal footprint of Piazza Paolo Borsellino (clear of Via Ionica, Rotatoria Porto, Via Alcalà). */
export const PIAZZA_BORSELLINO_POLYGON: readonly Point2D[] =
  STRUCTURE_BY_ID.piazza_borsellino.worldPolygon!;

/**
 * Real 1:1 curved centerline points of the elevated 19th-century Archi della Marina
 * masonry viaduct: Giardino Pacini -> Piazza Borsellino -> Via Cardinale Dusmet ->
 * Vecchia Dogana -> Via Calì -> Piazza San Francesco di Paola (where the real arches end).
 */
export const ARCHI_MARINA_SPLINE_POINTS: readonly Point2D[] = [
  [10, 102],
  [28, 92],
  [55, 80],
  [86, 72],
  [118, 69],
  [145, 70],
  [176, 74],
  [212, 82],
  [265, 86],
  [325, 92],
  [395, 102],
  [475, 109],
  [555, 97],
  [608, 82],
  [658, 57],
  [692, 36],
  [716, 18],
];

/**
 * Descending volcanic-stone abutment ramp transitioning the elevated Archi della Marina
 * rail deck down to ground-level grade between Piazza San Francesco di Paola and Via Sorace.
 */
export const ARCHI_TRANSITION_RAMP_POINTS: readonly Point2D[] = [
  [716, 18],
  [728, 5],
  [740, -10],
];

/**
 * Ground-level multi-track FS coastal railway corridor continuing seamlessly from the
 * end of the Archi della Marina transition ramp along Via Dusmet, behind Piazza dei Martiri
 * della Libertà and Via VI Aprile, directly into Stazione Catania Centrale's southern rail
 * throat (`COASTAL_RAIL_MASTER_SPINE[0] = [1128, -412]`). Strictly inland of the coastline.
 */
export const COASTAL_RAILWAY_SPLINE_POINTS: readonly Point2D[] = [
  [740, -10],
  [763, -44],
  [784, -82],
  [805, -125],
  [825, -165],
  [847, -208],
  [869, -246],
  [902, -288],
  [945, -330],
  [1002, -366],
  [1065, -391],
  [1128, -412],
];

/** Open-air Fiume Amenano canal flowing through Giardino Pacini toward Ponticello (`WAY 415155342`). */
export const AMENANO_CANAL_POINTS: readonly Point2D[] = [
  [67.0, 88.0],
  [70.5, 110.0],
  [74.0, 130.6],
  [79.0, 142.0],
];

/** Real OSM oval piazzetta (`WAY 415155326`) & Ponticello (`WAY 415155342`) anchors. */
export const PACINI_PIAZZETTA_CENTER: Point2D = [52.5, 109.5];
export const PONTICELLO_BRIDGE = {
  x: 74.0,
  z: 130.6,
  yaw: 0.45,
  span: 6.4,
  width: 4.8,
  peakDeltaY: 0.52,
} as const;
export const BORSELLINO_FOUNTAIN_CENTER: Point2D = [148.0, 128.0];
export const CHIOSCO_DUSMET_POS: Point2D = [76.5, 65.5];

/** Legacy frame export kept pointing at real `giardino_pacini` spec. */
export const GIARDINO_PACINI_FRAME: OrientedFrame = createOrientedFrame(
  STRUCTURE_BY_ID.giardino_pacini.x,
  STRUCTURE_BY_ID.giardino_pacini.z,
  STRUCTURE_BY_ID.giardino_pacini.yaw,
  0,
  0,
);

export function paciniLocalToWorld(lx: number, lz: number): { x: number; z: number } {
  return localToWorld(lx, lz, GIARDINO_PACINI_FRAME);
}

export function paciniWorldToLocal(wx: number, wz: number): { x: number; z: number } {
  const local = worldToLocal(wx, wz, GIARDINO_PACINI_FRAME);
  return { x: local.lx, z: local.lz };
}

export const GIARDINO_PACINI_LAYOUT = {
  park: {
    baseY: GIARDINO_PACINI_BASE_Y,
    piazzettaX: PACINI_PIAZZETTA_CENTER[0],
    piazzettaZ: PACINI_PIAZZETTA_CENTER[1],
    piazzettaR: 9.8,
    bridgePeakDeltaY: PONTICELLO_BRIDGE.peakDeltaY,
  },
  piazzaAlcala: {
    baseY: PIAZZA_BORSELLINO_BASE_Y,
    fountainX: BORSELLINO_FOUNTAIN_CENTER[0],
    fountainZ: BORSELLINO_FOUNTAIN_CENTER[1],
    fountainR: 5.2,
  },
  archiMarina: {
    springH: 4.8,
    depth: 3.4,
  },
} as const;

export const PACINI_ALCALA_ISLAND_OBB: OBBData = STRUCTURE_BY_ID.giardino_pacini.obb;
export const GIARDINO_PACINI_PARK_ROAD_MASK: OBBData = makeOBB(87.0, 86.5, 42.0, 44.0, 0.5);
export const PIAZZA_ALCALA_CORE_ROAD_MASK: OBBData = makeOBB(144.0, 123.5, 18.0, 32.0, 0.5);

/** World-space polygon & landmark geometry for crisp 2D minimap and full-screen map rendering. */
export function getGiardinoPaciniMapGeometry(): {
  parkCorners: [number, number][];
  plazaCorners: [number, number][];
  canalLine: [[number, number], [number, number]];
  canalPoints: [number, number][];
  piazzettaCenter: [number, number];
  fountainCenter: [number, number];
  archiLine: [[number, number], [number, number]];
  archiPoints: [number, number][];
  coastalRailwayPoints: [number, number][];
} {
  return {
    parkCorners: GIARDINO_PACINI_POLYGON.map(([x, z]) => [x, z]),
    plazaCorners: PIAZZA_BORSELLINO_POLYGON.map(([x, z]) => [x, z]),
    canalLine: [
      [AMENANO_CANAL_POINTS[0][0], AMENANO_CANAL_POINTS[0][1]],
      [
        AMENANO_CANAL_POINTS[AMENANO_CANAL_POINTS.length - 1][0],
        AMENANO_CANAL_POINTS[AMENANO_CANAL_POINTS.length - 1][1],
      ],
    ],
    canalPoints: AMENANO_CANAL_POINTS.map(([x, z]) => [x, z]),
    piazzettaCenter: [PACINI_PIAZZETTA_CENTER[0], PACINI_PIAZZETTA_CENTER[1]],
    fountainCenter: [BORSELLINO_FOUNTAIN_CENTER[0], BORSELLINO_FOUNTAIN_CENTER[1]],
    archiLine: [
      [ARCHI_MARINA_SPLINE_POINTS[0][0], ARCHI_MARINA_SPLINE_POINTS[0][1]],
      [
        ARCHI_MARINA_SPLINE_POINTS[ARCHI_MARINA_SPLINE_POINTS.length - 1][0],
        ARCHI_MARINA_SPLINE_POINTS[ARCHI_MARINA_SPLINE_POINTS.length - 1][1],
      ],
    ],
    archiPoints: ARCHI_MARINA_SPLINE_POINTS.map(([x, z]) => [x, z]),
    coastalRailwayPoints: [
      [ARCHI_TRANSITION_RAMP_POINTS[0][0], ARCHI_TRANSITION_RAMP_POINTS[0][1]],
      [ARCHI_TRANSITION_RAMP_POINTS[1][0], ARCHI_TRANSITION_RAMP_POINTS[1][1]],
      ...COASTAL_RAILWAY_SPLINE_POINTS.map(([x, z]): [number, number] => [x, z]),
    ],
  };
}

/** World-space spawn/teleport anchors (standing cleanly on open paved promenades). */
export const GIARDINO_PACINI_SPAWN = { x: 56.5, z: 102.5 };
export const PIAZZA_BORSELLINO_SPAWN = { x: 146.5, z: 109.5 };

/** World-space landmarks exported for HUD, City.landmarks, and teleport catalog. */
export const GIARDINO_PACINI_LANDMARKS: readonly { name: string; x: number; z: number }[] = [
  { name: 'Giardino Pacini', x: 56.5, z: 102.5 },
  { name: 'Archi della Marina · Giardino Pacini', x: 86.0, z: 72.0 },
  { name: 'Piazza Alcalà (Piazza Paolo Borsellino)', x: 146.5, z: 109.5 },
];

/** Ambient pedestrian stroll loops strictly inside Giardino Pacini & Piazza Paolo Borsellino. */
export const GIARDINO_PACINI_PEDESTRIAN_LOOPS: readonly (readonly { x: number; z: number }[])[] = [
  [
    { x: 46.0, z: 96.0 },
    { x: 59.0, z: 102.0 },
    { x: 65.0, z: 120.0 },
    { x: 74.0, z: 130.6 },
    { x: 85.0, z: 134.0 },
    { x: 96.0, z: 110.0 },
    { x: 86.0, z: 76.0 },
    { x: 64.0, z: 78.0 },
  ],
  [
    { x: 145.0, z: 82.0 },
    { x: 156.0, z: 84.0 },
    { x: 156.0, z: 148.0 },
    { x: 136.0, z: 134.0 },
  ],
];

function minDistanceToPolyline(x: number, z: number, pts: readonly Point2D[]): number {
  let minD2 = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0];
    const az = pts[i][1];
    const bx = pts[i + 1][0];
    const bz = pts[i + 1][1];
    const abx = bx - ax;
    const abz = bz - az;
    const ab2 = abx * abx + abz * abz;
    const t = ab2 > 1e-6 ? Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / ab2)) : 0;
    const px = ax + abx * t;
    const pz = az + abz * t;
    const d2 = (x - px) * (x - px) + (z - pz) * (z - pz);
    if (d2 < minD2) minD2 = d2;
  }
  return Math.sqrt(minD2);
}

/** World-space walkable ground height resolver for real 1:1 Giardino Pacini & Piazza Paolo Borsellino. */
export function giardinoPaciniGroundHeight(wx: number, wz: number): number | null {
  // 1. Arched pedestrian Ponticello sull'Amenano (WAY 415155342)
  {
    const dx = wx - PONTICELLO_BRIDGE.x;
    const dz = wz - PONTICELLO_BRIDGE.z;
    const cos = Math.cos(PONTICELLO_BRIDGE.yaw);
    const sin = Math.sin(PONTICELLO_BRIDGE.yaw);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    const hs = PONTICELLO_BRIDGE.span * 0.5;
    const hw = PONTICELLO_BRIDGE.width * 0.5;
    if (Math.abs(lx) <= hs && Math.abs(lz) <= hw) {
      const u = Math.max(-1, Math.min(1, lx / hs));
      return GIARDINO_PACINI_BASE_Y + PONTICELLO_BRIDGE.peakDeltaY * (1 - u * u);
    }
  }

  // 2. Exact real OSM Giardino Pacini polygon (WAY 5029615)
  if (pointInPolygon2D(wx, wz, GIARDINO_PACINI_POLYGON)) {
    return GIARDINO_PACINI_BASE_Y;
  }

  // 3. Exact trapezoidal Piazza Paolo Borsellino (clear of Via Ionica, Rotatoria Porto, Via Alcalà)
  if (pointInPolygon2D(wx, wz, PIAZZA_BORSELLINO_POLYGON)) {
    return PIAZZA_BORSELLINO_BASE_Y;
  }

  return null;
}

/** World-space place label for HUD street banner inside Giardino Pacini & Piazza Paolo Borsellino. */
export function giardinoPaciniLocationName(wx: number, wz: number): string | null {
  if (minDistanceToPolyline(wx, wz, ARCHI_MARINA_SPLINE_POINTS) <= 4.5) {
    return wx < 220 ? 'Archi della Marina · Giardino Pacini' : 'Archi della Marina · Via Cardinale Dusmet';
  }
  if (minDistanceToPolyline(wx, wz, COASTAL_RAILWAY_SPLINE_POINTS) <= 6.2) {
    return 'Ferrovia Costiera · Via VI Aprile';
  }
  if (pointInPolygon2D(wx, wz, GIARDINO_PACINI_POLYGON)) {
    return 'Giardino Pacini';
  }
  if (pointInPolygon2D(wx, wz, PIAZZA_BORSELLINO_POLYGON)) {
    return 'Piazza Alcalà · Piazza Paolo Borsellino';
  }
  return null;
}
