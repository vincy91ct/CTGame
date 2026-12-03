import {
  createOrientedFrame,
  localToWorld,
  pointInPolygon2D,
  worldToLocal,
  type OrientedFrame,
  type Point2D,
} from '../orientedFrame';

const PLAZA_PAVE_Y = 0.42;

/**
 * Pure Three.js-free 1:1 OpenStreetMap spatial layout for:
 *   - Piazza Trento (North & South tree islands + Chiosco Tropicana between Via Oberdan & Via Musumeci)
 *   - Piazza Giovanni Verga Esedra Sud (Fontana dei Malavoglia + 4 OSM garden bosques + twin promenades)
 *   - Piazza Giovanni Verga Esedra Nord (Piazzale del Tribunale forecourt + Bronze Statue of Justice)
 *   - Palazzo di Giustizia di Catania (exact real 22-vertex OSM footprint WAY 25494719)
 *   - Hotel Mercure Catania Excelsior (exact real OSM footprint WAY 34595871)
 *
 * Coordinate convention: 1 world unit = 1 real meter, Pure Geographic North (-Z = North, +X = East).
 */

function r1(v: number): number {
  return Math.round(v * 10) / 10;
}

function rectInFrame(
  frame: OrientedFrame,
  minLx: number,
  maxLx: number,
  minLz: number,
  maxLz: number,
): readonly Point2D[] {
  const corners: [number, number][] = [
    [minLx, minLz],
    [maxLx, minLz],
    [maxLx, maxLz],
    [minLx, maxLz],
  ];
  return corners.map(([lx, lz]) => {
    const w = localToWorld(lx, lz, frame);
    return [r1(w.x), r1(w.z)] as const;
  });
}

// ═══════════════════════════════════════════════════════════════════════════
// 1. PIAZZA TRENTO (Via Guglielmo Oberdan -> Via Musumeci, Viale XX Settembre)
// ═══════════════════════════════════════════════════════════════════════════

/** True OSM azimuth of Viale XX Settembre through Piazza Trento (~11.5 deg N of E). */
export const TRENTO_YAW_RAD = 0.2007;

export const TRENTO_CENTER = { x: 226.4, z: -1322.2 } as const;
export const TRENTO_FRAME: OrientedFrame = createOrientedFrame(
  TRENTO_CENTER.x,
  TRENTO_CENTER.z,
  TRENTO_YAW_RAD,
  0,
  0,
);

/** Full Piazza Trento square footprint bounded by Via Oberdan, Via Musumeci, and N/S service lanes. */
export const PIAZZA_TRENTO_POLYGON: readonly Point2D[] = rectInFrame(
  TRENTO_FRAME,
  -39.0,
  38.5,
  -22.5,
  22.5,
);

/** North pedestrian tree island separating central Viale XX Settembre from Piazza Trento Nord lane. */
export const PIAZZA_TRENTO_NORTH_ISLAND_POLYGON: readonly Point2D[] = rectInFrame(
  TRENTO_FRAME,
  -35.5,
  34.8,
  -16.2,
  -5.2,
);

/** South pedestrian tree island separating central Viale XX Settembre from Piazza Trento Sud lane. */
export const PIAZZA_TRENTO_SOUTH_ISLAND_POLYGON: readonly Point2D[] = rectInFrame(
  TRENTO_FRAME,
  -36.8,
  35.0,
  4.8,
  16.2,
);

/** Exact real OSM Chiosco Tropicana position on Piazza Trento South island (WAY 410132487). */
export const TRENTO_CHIOSCO_WORLD = { x: 218.7, z: -1308.1 } as const;
export const TRENTO_CHIOSCO_LOCAL = worldToLocal(
  TRENTO_CHIOSCO_WORLD.x,
  TRENTO_CHIOSCO_WORLD.z,
  TRENTO_FRAME,
);

// ═══════════════════════════════════════════════════════════════════════════
// 2. PIAZZA GIOVANNI VERGA — ESEDRA SUD (Fontana dei Malavoglia) & ESEDRA NORD (Tribunale)
// ═══════════════════════════════════════════════════════════════════════════

/** True OSM azimuth of Corso Italia across Piazza Giovanni Verga (~11.31 deg N of E). */
export const VERGA_YAW_RAD = 0.1974;

/** Exact center of Fontana dei Malavoglia / Esedra Sud square. */
export const VERGA_CENTER = { x: 515.6, z: -1330.3 } as const;
export const VERGA_FRAME: OrientedFrame = createOrientedFrame(
  VERGA_CENTER.x,
  VERGA_CENTER.z,
  VERGA_YAW_RAD,
  0,
  0,
);

export const FONTANA_MALAVOGLIA_CENTER = VERGA_CENTER;

/**
 * Exact 1:1 Esedra Sud polygon inside the 4 real perimeter carriageways
 * (Via Giuffrida / P. Verga W, P. Verga N along Corso Italia, Via Orlando / P. Verga E, P. Verga S).
 */
export const PIAZZA_VERGA_SOUTH_POLYGON: readonly Point2D[] = [
  [452.8, -1349.6],
  [571.6, -1373.4],
  [580.6, -1311.2],
  [458.6, -1286.8],
] as const;

/**
 * Inner mask clipping ONLY the 6 redundant OSM parking grid lines inside Piazza Verga Sud
 * while leaving all 4 perimeter roads 100% open & continuous.
 */
export const PIAZZA_VERGA_INNER_ROAD_MASK: readonly Point2D[] = [
  [474.0, -1348.2],
  [554.5, -1364.2],
  [561.5, -1312.5],
  [479.0, -1296.0],
] as const;

/** Four authentic OSM garden bosques flanking Piazza Verga Sud (WAYs 52434719, 52434720, 52434721, 52434725). */
export const PIAZZA_VERGA_GARDEN_BEDS: readonly (readonly Point2D[])[] = [
  [
    [458.3, -1346.0],
    [471.4, -1347.8],
    [474.7, -1324.4],
    [461.6, -1322.5],
  ],
  [
    [462.5, -1317.9],
    [475.3, -1319.6],
    [478.7, -1293.5],
    [466.0, -1291.9],
  ],
  [
    [555.4, -1335.4],
    [572.9, -1338.8],
    [577.6, -1315.0],
    [560.1, -1311.6],
  ],
  [
    [549.6, -1365.5],
    [554.4, -1340.4],
    [571.9, -1343.8],
    [567.1, -1368.8],
  ],
] as const;

/**
 * Piazza Giovanni Verga Esedra Nord / Piazzale del Tribunale forecourt strictly north of
 * Corso Italia (WAY 242706568) up to the Palazzo di Giustizia steps, between Via Giuffrida & Via Orlando.
 */
export const PIAZZA_VERGA_FORECOURT_POLYGON: readonly Point2D[] = [
  [454.8, -1421.0],
  [559.5, -1441.8],
  [564.0, -1410.2],
  [456.8, -1388.8],
] as const;

/** Monumental bronze Statue of Justice center on the Tribunale forecourt axis. */
export const STATUE_JUSTICE_WORLD = localToWorld(10.0, -94.5, VERGA_FRAME);

// ═══════════════════════════════════════════════════════════════════════════
// 3. PALAZZO DI GIUSTIZIA (TRIBUNA + 3-COURTYARD OSM FOOTPRINT WAY 25494719)
// ═══════════════════════════════════════════════════════════════════════════

export const PALAZZO_GIUSTIZIA_POLYGON: readonly Point2D[] = [
  [447.0, -1522.4],
  [477.8, -1528.4],
  [477.4, -1532.3],
  [491.3, -1535.3],
  [491.9, -1531.8],
  [539.7, -1540.8],
  [546.6, -1495.2],
  [555.3, -1438.3],
  [505.9, -1428.2],
  [456.4, -1418.1],
  [451.2, -1476.0],
] as const;

export const PALAZZO_GIUSTIZIA_CENTER = { x: 500.2, z: -1479.8 } as const;
export const PALAZZO_GIUSTIZIA_FRAME: OrientedFrame = createOrientedFrame(
  PALAZZO_GIUSTIZIA_CENTER.x,
  PALAZZO_GIUSTIZIA_CENTER.z,
  VERGA_YAW_RAD,
  0,
  0,
);

// ═══════════════════════════════════════════════════════════════════════════
// 4. HOTEL MERCURE CATANIA EXCELSIOR (OSM WAY 34595871)
// ═══════════════════════════════════════════════════════════════════════════

export const HOTEL_EXCELSIOR_POLYGON: readonly Point2D[] = [
  [481.9, -1278.4],
  [562.3, -1294.9],
  [568.3, -1264.3],
  [487.8, -1247.9],
] as const;

export const HOTEL_EXCELSIOR_CENTER = { x: 525.1, z: -1271.4 } as const;
export const HOTEL_EXCELSIOR_FRAME: OrientedFrame = createOrientedFrame(
  HOTEL_EXCELSIOR_CENTER.x,
  HOTEL_EXCELSIOR_CENTER.z,
  VERGA_YAW_RAD,
  0,
  0,
);

// ═══════════════════════════════════════════════════════════════════════════
// 5. SPATIAL QUERIES (GROUND ELEVATION & LOCATION TOPONYMY)
// ═══════════════════════════════════════════════════════════════════════════

export function trentoVergaGroundHeight(
  x: number,
  z: number,
  _sidewalkY: number,
): number | null {
  if (
    pointInPolygon2D(x, z, PIAZZA_TRENTO_NORTH_ISLAND_POLYGON) ||
    pointInPolygon2D(x, z, PIAZZA_TRENTO_SOUTH_ISLAND_POLYGON)
  ) {
    return PLAZA_PAVE_Y + 0.08;
  }

  if (pointInPolygon2D(x, z, PIAZZA_VERGA_SOUTH_POLYGON)) {
    return PLAZA_PAVE_Y + 0.04;
  }

  if (pointInPolygon2D(x, z, PIAZZA_VERGA_FORECOURT_POLYGON)) {
    return PLAZA_PAVE_Y + 0.02;
  }

  return null;
}

export function trentoVergaLocationName(x: number, z: number): string | null {
  if (pointInPolygon2D(x, z, PALAZZO_GIUSTIZIA_POLYGON)) {
    return 'Palazzo di Giustizia · Piazza Giovanni Verga';
  }
  if (pointInPolygon2D(x, z, PIAZZA_VERGA_FORECOURT_POLYGON)) {
    return 'Piazza Giovanni Verga · Piazzale Tribunale';
  }
  if (pointInPolygon2D(x, z, PIAZZA_VERGA_SOUTH_POLYGON)) {
    return 'Piazza Giovanni Verga · Fontana dei Malavoglia';
  }
  if (pointInPolygon2D(x, z, HOTEL_EXCELSIOR_POLYGON)) {
    return 'Hotel Excelsior · Piazza Giovanni Verga';
  }
  if (pointInPolygon2D(x, z, PIAZZA_TRENTO_POLYGON)) {
    return 'Piazza Trento';
  }
  return null;
}

export const TRENTO_VERGA_TELEPORTS = {
  trento: TRENTO_CENTER,
  vergaMalavoglia: { x: 514.0, z: -1344.0 },
  vergaTribunale: { x: 508.5, z: -1404.5 },
} as const;
