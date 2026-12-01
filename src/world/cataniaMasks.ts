import { latLonToWorld } from './geoProjection';
import { rectIntersectsCorsoItaliaCorridor } from './corsoItaliaLayout';
import { LUNGOMARE_EXCLUSION_BOXES } from './lungomare/lungomareLayout';

/**
 * Shared pure-math exclusion masks for Catania Hero Zones and Phase 3 Landmarks.
 * Three.js-free so it can be imported by City.ts, osmCataniaStreamer.ts,
 * unit tests, and verification scripts without DOM/WebGL dependencies.
 */

export interface ExclusionBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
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
  /** Bounding exclusion AABB in world space. */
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
      minX: x - halfW,
      maxX: x + halfW,
      minZ: z - halfD,
      maxZ: z + halfD,
    },
  };
}

/**
 * Authoritative coordinates & exclusion footprints for the 9 iconic Catania landmarks
 * (Castello Ursino, Porto di Catania, Teatro Massimo Bellini, Monastero dei Benedettini,
 * Porta Garibaldi / Il Fortino, Stazione Centrale, Le Ciminiere, Ognina, Stadio Massimino).
 */
export const LANDMARK_ZONES: readonly LandmarkZoneSpec[] = [
  makeLandmarkZone('castello_ursino', 'Castello Ursino', 37.4989, 15.0846, 30, 30),
  makeLandmarkZone('porto_catania', 'Porto di Catania', 37.4965, 15.0955, 165, 118),
  makeLandmarkZone('teatro_massimo', 'Teatro Massimo Bellini', 37.5042, 15.0933, 34, 30),
  makeLandmarkZone('benedettini', "Monastero dei Benedettini · San Nicolò l'Arena", 37.5037, 15.0801, 68, 66),
  makeLandmarkZone('porta_garibaldi', 'Porta Garibaldi (Il Fortino) · Piazza Palestro', 37.4998, 15.0767, 44, 28),
  makeLandmarkZone('stazione_centrale', 'Stazione Centrale di Catania', 37.507, 15.1003, 54, 34),
  makeLandmarkZone('le_ciminiere', 'Le Ciminiere · Viale Africa', 37.5103, 15.1021, 46, 34),
  makeLandmarkZone('ognina', 'Porticciolo di Ognina · Lungomare Nord', 37.5268, 15.1154, 92, 86),
  makeLandmarkZone('stadio_massimino', 'Stadio Angelo Massimino', 37.5159, 15.0717, 70, 56),
] as const;

export const LANDMARK_BY_ID: Record<string, LandmarkZoneSpec> = Object.fromEntries(
  LANDMARK_ZONES.map((z) => [z.id, z]),
);

/**
 * Authoritative Hero Zone exclusion boxes covering the entire existing hand-crafted
 * City.ts core (Piazza Duomo, Via Etnea, Università, Quattro Canti, Stesicoro,
 * Villa Bellini, Piazza Roma, Viale XX Settembre, Piazza Trento, Corso Italia,
 * Piazza Giovanni Verga, Piazza Europa, Lungomare & existing populated sectors).
 */
export const HERO_EXCLUSION_BOXES: readonly ExclusionBox[] = [
  // Full existing hand-crafted City.ts grid (x ∈ [-235, 956], z ∈ [-1285, 130])
  {
    id: 'hero:city_core',
    minX: -235,
    maxX: 958,
    minZ: -1286,
    maxZ: 132,
  },
  // Extra Piazza del Duomo & Porto gateway apron
  {
    id: 'hero:duomo_apron',
    minX: -108,
    maxX: 112,
    minZ: -102,
    maxZ: 132,
  },
  // Lungomare north ramp connecting Piazza Europa (z=-546, x=944) smoothly toward Ognina
  {
    id: 'hero:lungomare_north_ribbon',
    minX: 930,
    maxX: 966,
    minZ: -1290,
    maxZ: -175,
  },
] as const;

/** True if point (x, z) falls inside any Hero Zone (including oblique Corso Italia corridor). */
export function isPointInHeroZone(x: number, z: number, pad = 2.0): boolean {
  for (let i = 0; i < HERO_EXCLUSION_BOXES.length; i++) {
    const b = HERO_EXCLUSION_BOXES[i];
    if (x >= b.minX - pad && x <= b.maxX + pad && z >= b.minZ - pad && z <= b.maxZ + pad) {
      return true;
    }
  }
  return rectIntersectsCorsoItaliaCorridor(x, z, Math.max(1, pad * 2), Math.max(1, pad * 2), 0.5);
}

/** True if point (x, z) falls inside any Phase 3 Landmark footprint. */
export function isPointInLandmarkZone(x: number, z: number, pad = 2.0): boolean {
  for (let i = 0; i < LANDMARK_ZONES.length; i++) {
    const b = LANDMARK_ZONES[i].box;
    if (x >= b.minX - pad && x <= b.maxX + pad && z >= b.minZ - pad && z <= b.maxZ + pad) {
      return true;
    }
  }
  return false;
}

/** True if AABB intersects any Hero Zone. */
export function isBoxInHeroZone(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  pad = 2.0,
): boolean {
  for (let i = 0; i < HERO_EXCLUSION_BOXES.length; i++) {
    const b = HERO_EXCLUSION_BOXES[i];
    if (
      minX <= b.maxX + pad &&
      maxX >= b.minX - pad &&
      minZ <= b.maxZ + pad &&
      maxZ >= b.minZ - pad
    ) {
      return true;
    }
  }
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  return rectIntersectsCorsoItaliaCorridor(cx, cz, maxX - minX, maxZ - minZ, pad);
}

/** True if AABB intersects any Phase 3 Landmark or bespoke Lungomare coastal footprint. */
export function isBoxInLandmarkZone(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  pad = 2.0,
): boolean {
  for (let i = 0; i < LANDMARK_ZONES.length; i++) {
    const b = LANDMARK_ZONES[i].box;
    if (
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
    if (
      minX <= b.maxX + pad &&
      maxX >= b.minX - pad &&
      minZ <= b.maxZ + pad &&
      maxZ >= b.minZ - pad
    ) {
      return true;
    }
  }
  // Bespoke Quartiere Cibali road network & neighborhood blocks surrounding Stadio Angelo Massimino
  if (
    minX <= -200 + pad &&
    maxX >= -725 - pad &&
    minZ <= -468 + pad &&
    maxZ >= -1260 - pad
  ) {
    return true;
  }
  return false;
}

/**
 * True if an OSM building polygon must be excluded because its AABB or any vertex/centroid
 * overlaps a Hero Zone or a Phase 3 Landmark footprint.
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
 * True if an axis-aligned generic lot in City.ts intersects one of the bespoke Phase 3 Landmarks
 * (used by City.ts to prevent generic procedural blocks from clipping into Castello Ursino,
 * Teatro Massimo Bellini, Benedettini, Stazione Centrale, or Le Ciminiere).
 */
export function isGenericLotInLandmark(cx: number, cz: number, w: number, d: number, pad = 2.0): boolean {
  return isBoxInLandmarkZone(cx - w * 0.5, cx + w * 0.5, cz - d * 0.5, cz + d * 0.5, pad);
}
