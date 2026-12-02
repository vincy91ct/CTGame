import {
  aabbIntersectsOBB,
  makeOBB,
  obbIntersectsOBB,
  obbToAABB,
  pointInOBB,
  type OBBData,
  type OrientedAABB,
} from './orientedFrame';
import { ETNEA_CORRIDOR_FRAME, etneaLocalToWorld } from './duomoEtneaLayout';
import { CATANIA_GEO_ANCHORS, latLonToWorld } from './geoProjection';
import { isPointInSea } from './cataniaCoastline';
import {
  VILLA_BELLINI_FRAME,
  VILLA_BELLINI_LAYOUT,
  isInViaSantEuplioRoadway,
  villaLocalToWorld,
} from './sectors/villaBelliniLayout';
import {
  GIARDINO_PACINI_PARK_ROAD_MASK,
  PACINI_ALCALA_ISLAND_OBB,
  PIAZZA_ALCALA_CORE_ROAD_MASK,
} from './sectors/giardinoPaciniLayout';

/**
 * Pure Three.js-free Spatial Registry & Monumental Island Masking System for 1:1 Catania.
 *
 * Architecture:
 *  - Outside Monumental Islands, real 1:1 OSM Catania roads & buildings are the SINGLE
 *    authoritative urban fabric (zero drifting legacy road/building ribbons).
 *  - Inside Monumental Islands (Piazza del Duomo & Università, realigned Piazza Stesicoro,
 *    expanded real-perimeter Villa Bellini, Piazza Roma, Corso Italia plazas, and the 9
 *    Iconic Catania Landmarks), handcrafted architecture is preserved cleanly while
 *    overlapping OSM buildings and interior cross-cutting OSM roads are masked at runtime.
 */

export interface LandmarkZone {
  id: string;
  name: string;
  lat: number;
  lon: number;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  yaw: number;
  obb: OBBData;
  box: OrientedAABB;
}

function makeLandmarkZone(
  id: string,
  name: string,
  lat: number,
  lon: number,
  halfW: number,
  halfD: number,
  yaw = 0,
): LandmarkZone {
  const pos = latLonToWorld(lat, lon);
  const x = Math.round(pos.x * 10) / 10;
  const z = Math.round(pos.z * 10) / 10;
  const obb = makeOBB(x, z, halfW, halfD, yaw);
  return {
    id,
    name,
    lat,
    lon,
    x,
    z,
    halfW,
    halfD,
    yaw,
    obb,
    box: obbToAABB(obb),
  };
}

// ── 1. Compact, Real-Aligned Monumental Islands (replaces drifting 2.8 km legacy corridors) ──

/**
 * Preserved Historic Core Island: Piazza del Duomo (Cattedrale, Elefante, Amenano, Pescheria,
 * Porta Uzeda, Via Dusmet north) + Piazza Università + Collegiata + Quattro Canti south.
 * Spans local z ∈ [-352, +24], handing off cleanly south of Via Dusmet to real 1:1 OSM Catania
 * and the real-aligned Giardino Pacini + Piazza Alcalà / Paolo Borsellino island.
 */
const DUOMO_UNI_CENTER = etneaLocalToWorld(0, -164);
const DUOMO_UNIVERSITA_ISLAND_OBB: OBBData = makeOBB(
  DUOMO_UNI_CENTER.x,
  DUOMO_UNI_CENTER.z,
  96,
  188,
  ETNEA_CORRIDOR_FRAME.yaw,
);

/**
 * Realigned Piazza Stesicoro Island (Anfiteatro Romano + Monumento a Vincenzo Bellini +
 * Fera 'o Luni + McDonald's corner), anchored directly on real CATANIA_GEO_ANCHORS.stesicoro.
 */
export const STESICORO_WORLD_ANCHOR = latLonToWorld(
  CATANIA_GEO_ANCHORS.stesicoro.lat,
  CATANIA_GEO_ANCHORS.stesicoro.lon,
);
const STESICORO_ISLAND_OBB: OBBData = makeOBB(
  STESICORO_WORLD_ANCHOR.x,
  STESICORO_WORLD_ANCHOR.z,
  74,
  40,
  ETNEA_CORRIDOR_FRAME.yaw,
);

/**
 * Expanded Real-Perimeter Giardino / Villa Bellini Island (~222 m × 394 m),
 * aligned directly with real OSM Via Etnea, Via Tomaselli, Viale Regina Margherita & Via Pacini.
 */
const VILLA_CENTER_WORLD = villaLocalToWorld(VILLA_BELLINI_LAYOUT.cx, VILLA_BELLINI_LAYOUT.cz);
const VILLA_BELLINI_ISLAND_OBB: OBBData = makeOBB(
  VILLA_CENTER_WORLD.x,
  VILLA_CENTER_WORLD.z,
  VILLA_BELLINI_LAYOUT.w * 0.5 + 3,
  VILLA_BELLINI_LAYOUT.d * 0.5 + 3,
  VILLA_BELLINI_FRAME.yaw,
);

/** Compact Piazza Roma island just north of Villa Bellini's north gate. */
const PIAZZA_ROMA_ANCHOR = latLonToWorld(CATANIA_GEO_ANCHORS.roma.lat, CATANIA_GEO_ANCHORS.roma.lon);
const PIAZZA_ROMA_ISLAND_OBB: OBBData = makeOBB(
  PIAZZA_ROMA_ANCHOR.x,
  PIAZZA_ROMA_ANCHOR.z,
  36,
  22,
  VILLA_BELLINI_FRAME.yaw,
);

/** Real-anchored Corso Italia focal plazas (Piazza Trento, Piazza Giovanni Verga, Piazza Europa). */
const TRENTO_ANCHOR = latLonToWorld(CATANIA_GEO_ANCHORS.trento.lat, CATANIA_GEO_ANCHORS.trento.lon);
const VERGA_ANCHOR = latLonToWorld(CATANIA_GEO_ANCHORS.verga.lat, CATANIA_GEO_ANCHORS.verga.lon);
const EUROPA_ANCHOR = latLonToWorld(CATANIA_GEO_ANCHORS.europa.lat, CATANIA_GEO_ANCHORS.europa.lon);

const CORSO_TRENTO_ISLAND_OBB: OBBData = makeOBB(
  TRENTO_ANCHOR.x,
  TRENTO_ANCHOR.z,
  44,
  34,
  0.19,
);
const CORSO_VERGA_ISLAND_OBB: OBBData = makeOBB(
  VERGA_ANCHOR.x,
  VERGA_ANCHOR.z,
  58,
  44,
  0.19,
);
const CORSO_EUROPA_ISLAND_OBB: OBBData = makeOBB(
  EUROPA_ANCHOR.x,
  EUROPA_ANCHOR.z,
  56,
  46,
  0.19,
);

/** All Monumental Island OBBs (building exclusion zones for OSM chunks & legacy generators). */
export const HERO_CORRIDOR_OBBS: readonly OBBData[] = [
  DUOMO_UNIVERSITA_ISLAND_OBB,
  PACINI_ALCALA_ISLAND_OBB,
  STESICORO_ISLAND_OBB,
  VILLA_BELLINI_ISLAND_OBB,
  PIAZZA_ROMA_ISLAND_OBB,
  CORSO_TRENTO_ISLAND_OBB,
  CORSO_VERGA_ISLAND_OBB,
  CORSO_EUROPA_ISLAND_OBB,
] as const;

const HERO_CORRIDOR_NAMES: readonly string[] = [
  'island:duomo_universita',
  'island:giardino_pacini_piazza_alcala',
  'island:piazza_stesicoro',
  'island:villa_bellini_expanded',
  'island:piazza_roma',
  'island:piazza_trento',
  'island:piazza_verga',
  'island:piazza_europa',
] as const;

// ── 2. Iconic Catania Landmark Precincts (1:1 Pure Geographic North WGS84) ──

export const LANDMARK_ZONES: readonly LandmarkZone[] = [
  makeLandmarkZone('castello_ursino', 'Castello Ursino · Piazza Federico di Svevia', 37.4986, 15.0841, 66, 62, 0.05),
  makeLandmarkZone('benedettini', 'Monastero dei Benedettini · San Nicolò l’Arena', 37.5026, 15.0800, 96, 86, 0.08),
  makeLandmarkZone('teatro_romano', 'Teatro Romano e Odeon di Catania', 37.5026, 15.08437, 58, 44, 0.06),
  makeLandmarkZone('teatro_massimo', 'Teatro Massimo Bellini · Piazza Vincenzo Bellini', 37.50382, 15.09043, 58, 52, 0.14),
  makeLandmarkZone('porta_garibaldi', 'Porta Garibaldi (Ferdinandea) · Piazza Palestro', 37.5005, 15.0762, 54, 48, 0.05),
  makeLandmarkZone('stazione_centrale', 'Stazione Catania Centrale · Piazza Papa Giovanni XXIII', 37.50592, 15.09904, 86, 68, 0.18),
  makeLandmarkZone('le_ciminiere', 'Centro Fieristico Le Ciminiere · Viale Africa', 37.5089, 15.1011, 78, 66, 0.22),
  makeLandmarkZone('porto_catania', 'Porto di Catania · Moli e Capitaneria', 37.49672, 15.0955, 118, 92, 0.12),
  makeLandmarkZone('stadio_massimino', 'Stadio Angelo Massimino · Cibali', 37.5159, 15.0715, 118, 96, 0.10),
  makeLandmarkZone('ognina', 'Porticciolo di Ognina · Lungomare', 37.5266, 15.1142, 74, 62, 0.15),
] as const;

export const LANDMARK_BY_ID: Readonly<Record<string, LandmarkZone>> = Object.fromEntries(
  LANDMARK_ZONES.map((z) => [z.id, z]),
);

// ── 3. Monumental Road Exclusion Masks (interior plazas/monuments where OSM roads must NOT cut through) ──

/** Pedestrian-only Piazza del Duomo & Cattedrale interior (Via Vittorio Emanuele & Via Dusmet pass cleanly around it). */
const DUOMO_PLAZA_ROAD_MASK = makeOBB(
  etneaLocalToWorld(-2, -16).x,
  etneaLocalToWorld(-2, -16).z,
  48,
  44,
  ETNEA_CORRIDOR_FRAME.yaw,
);

/** Pedestrian Piazza Università courtyard. */
const UNIVERSITA_PLAZA_ROAD_MASK = makeOBB(
  etneaLocalToWorld(0, -148).x,
  etneaLocalToWorld(0, -148).z,
  36,
  34,
  ETNEA_CORRIDOR_FRAME.yaw,
);

/** Anfiteatro Romano excavated pit (west side of Piazza Stesicoro, west of Via Etnea). */
const ANFITEATRO_ROAD_MASK = makeOBB(
  STESICORO_WORLD_ANCHOR.x - 28,
  STESICORO_WORLD_ANCHOR.z + 2,
  32,
  26,
  ETNEA_CORRIDOR_FRAME.yaw,
);

/** Tight interior building cores for the landmarks (so surrounding ring streets stay intact!). */
const LANDMARK_CORE_ROAD_MASKS: readonly OBBData[] = LANDMARK_ZONES.map((z) =>
  makeOBB(z.x, z.z, z.halfW * 0.62, z.halfD * 0.62, z.yaw),
);

const MONUMENTAL_ROAD_MASK_OBBS: readonly OBBData[] = [
  DUOMO_PLAZA_ROAD_MASK,
  UNIVERSITA_PLAZA_ROAD_MASK,
  GIARDINO_PACINI_PARK_ROAD_MASK,
  PIAZZA_ALCALA_CORE_ROAD_MASK,
  ANFITEATRO_ROAD_MASK,
  ...LANDMARK_CORE_ROAD_MASKS,
];

// ── 4. Spatial Queries ──

/** Returns true if world point (x, z) falls inside any Monumental Island OBB (with optional margin). */
export function isPointInHeroZone(x: number, z: number, margin = 0): boolean {
  for (let i = 0; i < HERO_CORRIDOR_OBBS.length; i++) {
    if (pointInOBB(x, z, HERO_CORRIDOR_OBBS[i], margin)) return true;
  }
  return false;
}

/** Returns true if world point (x, z) falls inside any of the 9 Iconic Landmark precincts. */
export function isPointInLandmarkZone(x: number, z: number, margin = 0): boolean {
  for (let i = 0; i < LANDMARK_ZONES.length; i++) {
    if (pointInOBB(x, z, LANDMARK_ZONES[i].obb, margin)) return true;
  }
  return false;
}

/** Returns true if an axis-aligned box overlaps any Monumental Island OBB. */
export function isBoxInHeroZone(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  margin = 0,
): boolean {
  for (let i = 0; i < HERO_CORRIDOR_OBBS.length; i++) {
    if (aabbIntersectsOBB(minX, maxX, minZ, maxZ, HERO_CORRIDOR_OBBS[i], margin)) return true;
  }
  return false;
}

/** Returns true if an axis-aligned box overlaps any of the 9 Landmark precincts. */
export function isBoxInLandmarkZone(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  margin = 0,
): boolean {
  for (let i = 0; i < LANDMARK_ZONES.length; i++) {
    if (aabbIntersectsOBB(minX, maxX, minZ, maxZ, LANDMARK_ZONES[i].obb, margin)) return true;
  }
  return false;
}

/** Convenience check for generic district builders: skip if inside ANY Landmark precinct. */
export function isGenericLotInLandmark(cx: number, cz: number, w: number, d: number, margin = 6): boolean {
  return isBoxInLandmarkZone(cx - w * 0.5, cx + w * 0.5, cz - d * 0.5, cz + d * 0.5, margin);
}

/**
 * Returns true if an OSM building polygon should be excluded at runtime because it overlaps
 * a preserved Monumental Island, an Iconic Landmark precinct, or lies in the Ionian Sea.
 */
export function isPolygonExcludedFromOSM(pts: readonly (readonly [number, number])[], margin = 4): boolean {
  if (pts.length === 0) return true;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let sx = 0;
  let sz = 0;
  for (let i = 0; i < pts.length; i++) {
    const x = pts[i][0];
    const z = pts[i][1];
    sx += x;
    sz += z;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
    if (isPointInSea(x, z)) return true;
  }
  const cx = sx / pts.length;
  const cz = sz / pts.length;
  if (isPointInSea(cx, cz)) return true;
  if (isPointInHeroZone(cx, cz, margin) || isPointInLandmarkZone(cx, cz, margin)) return true;
  if (isBoxInHeroZone(minX, maxX, minZ, maxZ, margin * 0.5)) return true;
  if (isBoxInLandmarkZone(minX, maxX, minZ, maxZ, margin * 0.5)) return true;
  return false;
}

/**
 * Returns true if an OSM road point cuts across a pedestrian-only Monumental Island interior
 * (Piazza del Duomo, Piazza Università, Anfiteatro Romano pit, Villa Bellini gardens EXCEPT
 * Via Sant'Euplio underpass, or the 9 landmark building cores) or lies in the Ionian Sea.
 */
export function isPointInMonumentalRoadMask(x: number, z: number): boolean {
  if (isPointInSea(x, z)) return true;

  // Expanded Villa Bellini interior gardens are pedestrian-only, EXCEPT Via Sant'Euplio passing beneath the bridge!
  if (pointInOBB(x, z, VILLA_BELLINI_ISLAND_OBB, -3)) {
    if (!isInViaSantEuplioRoadway(x, z)) return true;
  }

  for (let i = 0; i < MONUMENTAL_ROAD_MASK_OBBS.length; i++) {
    if (pointInOBB(x, z, MONUMENTAL_ROAD_MASK_OBBS[i], 0)) return true;
  }
  return false;
}

/**
 * Clip/split a road polyline so segments entering masked Monumental Plaza interiors or the Ionian Sea
 * are cleanly omitted while keeping surrounding city avenues intact.
 */
export function clipPolylineOutsideMasks(
  pts: readonly (readonly [number, number])[],
  excludeFn: (x: number, z: number) => boolean = isPointInMonumentalRoadMask,
): [number, number][][] {
  if (pts.length < 2) return [];
  const pieces: [number, number][][] = [];
  let current: [number, number][] = [];

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const mx = (a[0] + b[0]) * 0.5;
    const mz = (a[1] + b[1]) * 0.5;
    const blocked = excludeFn(a[0], a[1]) || excludeFn(b[0], b[1]) || excludeFn(mx, mz);

    if (!blocked) {
      if (current.length === 0) {
        current.push([a[0], a[1]]);
      }
      current.push([b[0], b[1]]);
    } else if (current.length >= 2) {
      pieces.push(current);
      current = [];
    } else {
      current = [];
    }
  }
  if (current.length >= 2) {
    pieces.push(current);
  }
  return pieces;
}

// ── 5. Pure Audit Functions (verified in cataniaMapIntegrity.test.ts) ──

export interface PrecinctOverlap {
  a: string;
  b: string;
}

/** Verify ZERO pairwise overlaps among all Monumental Islands and the 9 Landmark precincts. */
export function verifyNoPrecinctOverlaps(): PrecinctOverlap[] {
  const all: { name: string; obb: OBBData }[] = [
    ...HERO_CORRIDOR_OBBS.map((obb, idx) => ({ name: HERO_CORRIDOR_NAMES[idx], obb })),
    ...LANDMARK_ZONES.map((z) => ({ name: `landmark:${z.id}`, obb: z.obb })),
  ];
  const overlaps: PrecinctOverlap[] = [];
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      if (obbIntersectsOBB(all[i].obb, all[j].obb, 0)) {
        overlaps.push({ a: all[i].name, b: all[j].name });
      }
    }
  }
  return overlaps;
}

export interface LandmarkAnchorAudit {
  id: string;
  name: string;
  expectedX: number;
  expectedZ: number;
  actualX: number;
  actualZ: number;
  errorMeters: number;
}

/** Verify every Landmark precinct matches its real WGS84 (lat, lon) projection within < 1 m. */
export function verifyLandmarkAnchors(): LandmarkAnchorAudit[] {
  return LANDMARK_ZONES.map((z) => {
    const expected = latLonToWorld(z.lat, z.lon);
    const err = Math.hypot(expected.x - z.x, expected.z - z.z);
    return {
      id: z.id,
      name: z.name,
      expectedX: Math.round(expected.x * 100) / 100,
      expectedZ: Math.round(expected.z * 100) / 100,
      actualX: z.x,
      actualZ: z.z,
      errorMeters: Math.round(err * 1000) / 1000,
    };
  });
}
