import { CATANIA_GEO_ANCHORS, latLonToWorld } from './geoProjection';
import { CATANIA_Z, ETNEA_CORRIDOR_FRAME } from './duomoEtneaLayout';
import {
  CORSO_ANGLE_RAD,
  CORSO_METRICS,
  corsoPoint,
  rectIntersectsCorsoItaliaCorridor,
} from './corsoItaliaLayout';
import {
  LUNGOMARE_EXCLUSION_BOXES,
  LUNGOMARE_FRAME,
  LUNGOMARE_METRICS,
} from './lungomare/lungomareLayout';
import {
  aabbIntersectsOBB,
  localRectToOBB,
  makeOBB,
  obbIntersectsOBB,
  obbToAABB,
  pointInOBB,
  type OBBData,
} from './orientedFrame';

/**
 * Shared pure-math 1:1 exclusion masks for Catania Hero Corridors and 9 Iconic Landmarks.
 * Uses exact Oriented Bounding Boxes (OBBs) for tilted corridors (Via Etnea 13.3°,
 * Corso Italia -4.65°, Lungomare -27.9°) so intermediate 1:1 urban blocks remain
 * completely open for real map-data buildings with ZERO overlap against monuments or roads.
 *
 * Three.js-free so it can be imported by City.ts, osmCataniaStreamer.ts,
 * unit tests, and verification scripts without DOM/WebGL dependencies.
 */

export interface ExclusionBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  obb?: OBBData;
}

export interface LandmarkZoneSpec {
  id: string;
  name: string;
  lat: number;
  lon: number;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  /** Optional yaw in radians for orienting rectangular landmarks. */
  yaw: number;
  /** Bounding exclusion box (plus exact OBB) in 1:1 Pure North world space. */
  box: ExclusionBox;
}

function makeLandmarkZone(
  id: string,
  name: string,
  lat: number,
  lon: number,
  halfW: number,
  halfD: number,
  yaw = 0,
): LandmarkZoneSpec {
  const pt = latLonToWorld(lat, lon);
  const x = Math.round(pt.x * 10) / 10;
  const z = Math.round(pt.z * 10) / 10;
  const obb = makeOBB(x, z, halfW, halfD, yaw);
  const aabb = obbToAABB(obb);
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
    box: {
      id: `landmark:${id}`,
      minX: aabb.minX,
      maxX: aabb.maxX,
      minZ: aabb.minZ,
      maxZ: aabb.maxZ,
      obb,
    },
  };
}

/**
 * Authoritative 1:1 Pure Geographic North coordinates & exclusion footprints for the
 * 9 iconic Catania landmarks (verified against Google Maps WGS84 anchors).
 */
export const LANDMARK_ZONES: readonly LandmarkZoneSpec[] = [
  makeLandmarkZone('castello_ursino', 'Castello Ursino', CATANIA_GEO_ANCHORS.castelloUrsino.lat, CATANIA_GEO_ANCHORS.castelloUrsino.lon, 34, 34),
  makeLandmarkZone('porto_catania', 'Porto di Catania', CATANIA_GEO_ANCHORS.portoCatania.lat, CATANIA_GEO_ANCHORS.portoCatania.lon, 170, 125),
  makeLandmarkZone('teatro_massimo', 'Teatro Massimo Bellini', CATANIA_GEO_ANCHORS.teatroMassimo.lat, CATANIA_GEO_ANCHORS.teatroMassimo.lon, 38, 34),
  makeLandmarkZone('benedettini', "Monastero dei Benedettini · San Nicolò l'Arena", CATANIA_GEO_ANCHORS.benedettini.lat, CATANIA_GEO_ANCHORS.benedettini.lon, 82, 72),
  makeLandmarkZone('porta_garibaldi', 'Porta Garibaldi (Il Fortino) · Piazza Palestro', CATANIA_GEO_ANCHORS.portaGaribaldi.lat, CATANIA_GEO_ANCHORS.portaGaribaldi.lon, 48, 32),
  makeLandmarkZone('stazione_centrale', 'Stazione Centrale di Catania', CATANIA_GEO_ANCHORS.stazioneCentrale.lat, CATANIA_GEO_ANCHORS.stazioneCentrale.lon, 58, 40),
  makeLandmarkZone('le_ciminiere', 'Le Ciminiere · Viale Africa', CATANIA_GEO_ANCHORS.leCiminiere.lat, CATANIA_GEO_ANCHORS.leCiminiere.lon, 50, 38),
  makeLandmarkZone('ognina', 'Porticciolo di Ognina · Lungomare Nord', CATANIA_GEO_ANCHORS.ognina.lat, CATANIA_GEO_ANCHORS.ognina.lon, 92, 86),
  makeLandmarkZone('stadio_massimino', 'Stadio Angelo Massimino', CATANIA_GEO_ANCHORS.stadioMassimino.lat, CATANIA_GEO_ANCHORS.stadioMassimino.lon, 74, 60),
] as const;

export const LANDMARK_BY_ID: Record<string, LandmarkZoneSpec> = Object.fromEntries(
  LANDMARK_ZONES.map((z) => [z.id, z]),
);

function makeHeroBoxFromOBB(id: string, obb: OBBData): ExclusionBox {
  const aabb = obbToAABB(obb);
  return {
    id,
    minX: aabb.minX,
    maxX: aabb.maxX,
    minZ: aabb.minZ,
    maxZ: aabb.maxZ,
    obb,
  };
}

// 1. Via Etnea Hero Corridor OBB (Piazza Alcalà/Dusmet -> Duomo -> Università -> Stesicoro -> Villa Bellini -> Borgo -> Tondo Gioeni)
const ETNEA_HERO_OBB = localRectToOBB(
  -104,
  104,
  CATANIA_Z.circonvallazione - 18,
  74,
  ETNEA_CORRIDOR_FRAME,
);

// 2. Viale XX Settembre & Corso Italia Hero Corridor OBB (Piazza Roma -> Trento -> Verga -> Piazza Europa)
const CORSO_MID_S = (CORSO_METRICS.startS + CORSO_METRICS.endS) * 0.5;
const CORSO_MID_PT = corsoPoint(CORSO_MID_S, 0);
const CORSO_HERO_OBB = makeOBB(
  CORSO_MID_PT.x,
  CORSO_MID_PT.z,
  (CORSO_METRICS.endS - CORSO_METRICS.startS) * 0.5 + 10,
  54,
  -CORSO_ANGLE_RAD,
);

// 3. Coastal Lungomare Hero Corridor OBB (San Giovanni Li Cuti -> Piazza Europa -> Nettuno -> Ognina -> Scogliera Nord)
const LUNGOMARE_HERO_OBB = localRectToOBB(
  890,
  1048,
  LUNGOMARE_METRICS.zNorthEnd - 10,
  LUNGOMARE_METRICS.zSouthEnd + 10,
  LUNGOMARE_FRAME,
);

/**
 * Authoritative 1:1 Oriented Hero Corridor exclusion zones.
 * Tightly hug Via Etnea (13.3° NNW), Corso Italia (-4.65° ENE), and Lungomare (-27.9° NNE)
 * so ALL intermediate urban neighborhoods remain open for real 1:1 map-data buildings.
 */
export const HERO_EXCLUSION_BOXES: readonly ExclusionBox[] = [
  makeHeroBoxFromOBB('hero:via_etnea_corridor', ETNEA_HERO_OBB),
  makeHeroBoxFromOBB('hero:corso_italia_corridor', CORSO_HERO_OBB),
  makeHeroBoxFromOBB('hero:lungomare_corridor', LUNGOMARE_HERO_OBB),
] as const;

export const HERO_EXCLUSION_OBBS: readonly { id: string; obb: OBBData }[] = [
  { id: 'hero:via_etnea_corridor', obb: ETNEA_HERO_OBB },
  { id: 'hero:corso_italia_corridor', obb: CORSO_HERO_OBB },
  { id: 'hero:lungomare_corridor', obb: LUNGOMARE_HERO_OBB },
] as const;

/** True if point (x, z) falls inside any 1:1 Hero Corridor (exact OBB test). */
export function isPointInHeroZone(x: number, z: number, pad = 2.0): boolean {
  for (let i = 0; i < HERO_EXCLUSION_OBBS.length; i++) {
    if (pointInOBB(x, z, HERO_EXCLUSION_OBBS[i].obb, pad)) {
      return true;
    }
  }
  return rectIntersectsCorsoItaliaCorridor(x, z, Math.max(1, pad * 2), Math.max(1, pad * 2), 0.5);
}

/** True if point (x, z) falls inside any 1:1 Iconic Landmark precinct. */
export function isPointInLandmarkZone(x: number, z: number, pad = 2.0): boolean {
  for (let i = 0; i < LANDMARK_ZONES.length; i++) {
    const b = LANDMARK_ZONES[i].box;
    if (b.obb) {
      if (pointInOBB(x, z, b.obb, pad)) return true;
    } else if (x >= b.minX - pad && x <= b.maxX + pad && z >= b.minZ - pad && z <= b.maxZ + pad) {
      return true;
    }
  }
  return false;
}

/** True if AABB intersects any 1:1 Hero Corridor (exact AABB-vs-OBB SAT test). */
export function isBoxInHeroZone(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  pad = 2.0,
): boolean {
  for (let i = 0; i < HERO_EXCLUSION_OBBS.length; i++) {
    if (aabbIntersectsOBB(minX, maxX, minZ, maxZ, HERO_EXCLUSION_OBBS[i].obb, pad)) {
      return true;
    }
  }
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  return rectIntersectsCorsoItaliaCorridor(cx, cz, maxX - minX, maxZ - minZ, pad);
}

/** True if AABB intersects any 1:1 Iconic Landmark or bespoke Lungomare coastal footprint. */
export function isBoxInLandmarkZone(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  pad = 2.0,
): boolean {
  for (let i = 0; i < LANDMARK_ZONES.length; i++) {
    const b = LANDMARK_ZONES[i].box;
    if (b.obb) {
      if (aabbIntersectsOBB(minX, maxX, minZ, maxZ, b.obb, pad)) return true;
    } else if (
      minX <= b.maxX + pad &&
      maxX >= b.minX - pad &&
      minZ <= b.maxZ + pad &&
      maxZ >= b.minZ - pad
    ) {
      return true;
    }
  }
  for (let i = 0; i < LUNGOMARE_EXCLUSION_BOXES.length; i++) {
    const b = LUNGOMARE_EXCLUSION_BOXES[i];
    if (b.obb) {
      if (aabbIntersectsOBB(minX, maxX, minZ, maxZ, b.obb, pad)) return true;
    } else if (
      minX <= b.maxX + pad &&
      maxX >= b.minX - pad &&
      minZ <= b.maxZ + pad &&
      maxZ >= b.minZ - pad
    ) {
      return true;
    }
  }
  return false;
}

/**
 * True if an OSM/map-data building polygon must be excluded because its AABB overlaps
 * any Hero Corridor OBB or any of the 9 Iconic Landmark precincts.
 */
export function isPolygonExcludedFromOSM(
  pts: readonly (readonly [number, number])[],
  pad = 2.5,
): boolean {
  if (pts.length < 3) return true;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const x = pts[i][0];
    const z = pts[i][1];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  if (isBoxInHeroZone(minX, maxX, minZ, maxZ, pad)) return true;
  if (isBoxInLandmarkZone(minX, maxX, minZ, maxZ, pad)) return true;
  return false;
}

/**
 * True if an axis-aligned generic lot intersects any bespoke Iconic Landmark precinct.
 */
export function isGenericLotInLandmark(cx: number, cz: number, w: number, d: number, pad = 2.0): boolean {
  return isBoxInLandmarkZone(cx - w * 0.5, cx + w * 0.5, cz - d * 0.5, cz + d * 0.5, pad);
}

/**
 * Strict architectural overlap audit across all independent monument precincts and hero corridors.
 * Returns an array of overlapping pair descriptions (MUST be empty in 1:1 Catania).
 * Note: `ognina` is an integral station of `hero:lungomare_corridor`, and `corso_italia`
 * meets `via_etnea` at Piazza Roma & `lungomare` at Piazza Europa (intentional junctions).
 */
export function verifyNoPrecinctOverlaps(): string[] {
  const violations: string[] = [];

  // 1. Check all 9 Landmark precincts pairwise against each other (ZERO overlaps permitted)
  for (let i = 0; i < LANDMARK_ZONES.length; i++) {
    const a = LANDMARK_ZONES[i];
    if (!a.box.obb) continue;
    for (let j = i + 1; j < LANDMARK_ZONES.length; j++) {
      const b = LANDMARK_ZONES[j];
      if (!b.box.obb) continue;
      if (obbIntersectsOBB(a.box.obb, b.box.obb)) {
        violations.push(`Landmark overlap: ${a.id} <-> ${b.id}`);
      }
    }
  }

  // 2. Check all 8 standalone monuments against all 3 Hero Corridor OBBs (excluding ognina inside lungomare)
  for (const lm of LANDMARK_ZONES) {
    if (!lm.box.obb) continue;
    for (const hero of HERO_EXCLUSION_OBBS) {
      if (lm.id === 'ognina' && hero.id === 'hero:lungomare_corridor') continue;
      if (obbIntersectsOBB(lm.box.obb, hero.obb)) {
        violations.push(`Monument-Hero overlap: ${lm.id} <-> ${hero.id}`);
      }
    }
  }

  return violations;
}
