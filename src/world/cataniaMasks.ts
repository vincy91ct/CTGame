import {
  aabbIntersectsOBB,
  aabbIntersectsPolygon2D,
  makeOBB,
  pointInOBB,
  pointInPolygon2D,
  polygonsIntersect2D,
  scalePolygonAboutCenter,
  type OBBData,
  type OrientedAABB,
  type Point2D,
} from './orientedFrame';
import { CATANIA_GEO_ANCHORS, latLonToWorld } from './geoProjection';
import { isPointInSea } from './cataniaCoastline';
import {
  CATANIA_STANDALONE_STRUCTURES,
  STANDALONE_HERO_SPECS,
  STANDALONE_LANDMARK_SPECS,
  STRUCTURE_BY_ID,
  verifyNoStandaloneOverlaps,
  type StandaloneStructureSpec,
} from './cataniaRegistry';
import {
  distanceToPolygonEdge2D,
  isInViaSantEuplioRoadway,
  VILLA_BELLINI_POLYGON,
} from './sectors/villaBelliniLayout';
import { GIARDINO_PACINI_POLYGON } from './sectors/giardinoPaciniLayout';
import { PIAZZA_VERGA_INNER_ROAD_MASK } from './sectors/trentoVergaLayout';
import {
  PIAZZA_CAVOUR_GARDEN_POLYGON,
  PIAZZA_CAVOUR_PARKING_INNER_ROAD_MASK,
} from './sectors/piazzaCavourLayout';
import { GIARDINO_BIBLIOTECA_POLYGON } from './benedettini/benedettiniLayout';

/**
 * Pure Three.js-free Spatial Registry & Tight Per-Structure Masking System for 1:1 Catania.
 *
 * Architecture:
 *  - Every single landmark, church, palazzo, fountain, triumphal arch, park, and stadium is
 *    registered in `cataniaRegistry.ts` as an independent georeferenced entity aligned in
 *    position, yaw, and scale to the real integrated 1:1 OpenStreetMap Catania map.
 *  - Structures with non-rectangular silhouettes (`worldPolygon`) use exact 2D polygon queries
 *    so oblique or L-shaped plazas/buildings (Cathedral, La Floretta, Arcivescovile Sud,
 *    La Pescheria, Giardino Pacini, Piazza Borsellino) never mask adjacent OSM blocks or streets.
 *  - Passable arches & plazas (Porta Garibaldi, Porta Uzeda, Piazza Università, Piazza del Duomo,
 *    Piazza Paolo Borsellino) never clip real OSM through-roads.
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
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  obb: OBBData;
  box: OrientedAABB;
}

function specToLandmarkZone(spec: StandaloneStructureSpec): LandmarkZone {
  return {
    id: spec.landmarkId ?? spec.id,
    name: spec.name,
    lat: spec.lat,
    lon: spec.lon,
    x: spec.x,
    z: spec.z,
    halfW: spec.halfW,
    halfD: spec.halfD,
    yaw: spec.yaw,
    scaleX: spec.scaleX,
    scaleY: spec.scaleY,
    scaleZ: spec.scaleZ,
    obb: spec.obb,
    box: spec.box,
  };
}

// ── 1. Tight Per-Structure Hero Masks ──

/** Real-aligned Piazza Stesicoro geographic anchor (center between Anfiteatro Romano & Monumento Bellini). */
export const STESICORO_WORLD_ANCHOR = latLonToWorld(
  CATANIA_GEO_ANCHORS.stesicoro.lat,
  CATANIA_GEO_ANCHORS.stesicoro.lon,
);

/** All tight per-structure Hero OBBs (exported for diagnostics & compatibility). */
export const HERO_CORRIDOR_OBBS: readonly OBBData[] = STANDALONE_HERO_SPECS.map((s) => s.obb);

const HERO_RECT_OBBS: readonly OBBData[] = STANDALONE_HERO_SPECS
  .filter((s) => !s.worldPolygon)
  .map((s) => s.obb);

const HERO_POLYGONS: readonly (readonly Point2D[])[] = STANDALONE_HERO_SPECS
  .filter((s) => s.worldPolygon != null)
  .map((s) => s.worldPolygon!);

// ── 2. All 10 Iconic Catania Landmark Precincts (tight 1:1 real-OSM aligned OBBs) ──

export const LANDMARK_ZONES: readonly LandmarkZone[] = STANDALONE_LANDMARK_SPECS.map(
  specToLandmarkZone,
);

export const LANDMARK_BY_ID: Readonly<Record<string, LandmarkZone>> = Object.fromEntries(
  LANDMARK_ZONES.map((z) => [z.id, z]),
);

const LANDMARK_RECT_OBBS: readonly OBBData[] = STANDALONE_LANDMARK_SPECS
  .filter((s) => !s.worldPolygon)
  .map((s) => s.obb);

const LANDMARK_POLYGONS: readonly (readonly Point2D[])[] = STANDALONE_LANDMARK_SPECS
  .filter((s) => s.worldPolygon != null)
  .map((s) => s.worldPolygon!);

// ── 3. Surgical Per-Structure Road Masks (real OSM through-roads stay 100% open!) ──

const SOLID_RECT_ROAD_MASKS: readonly OBBData[] = CATANIA_STANDALONE_STRUCTURES
  .filter((s) => s.roadMaskMode === 'solid' && !s.worldPolygon)
  .map((s) => makeOBB(s.x, s.z, s.halfW * s.roadMaskInset, s.halfD * s.roadMaskInset, s.yaw));

const SOLID_POLYGON_ROAD_MASKS: readonly {
  readonly outer: readonly Point2D[];
  readonly inset: readonly Point2D[];
}[] = CATANIA_STANDALONE_STRUCTURES
  .filter((s) => s.roadMaskMode === 'solid' && s.worldPolygon != null)
  .map((s) => ({
    outer: s.worldPolygon!,
    inset: scalePolygonAboutCenter(s.worldPolygon!, s.roadMaskInset),
  }));

const PACINI_ROAD_MASK_OUTER: readonly Point2D[] = GIARDINO_PACINI_POLYGON;
const PACINI_ROAD_MASK_INSET: readonly Point2D[] = scalePolygonAboutCenter(
  GIARDINO_PACINI_POLYGON,
  STRUCTURE_BY_ID.giardino_pacini.roadMaskInset,
);

// ── 4. Spatial Queries ──

/** Returns true if world point (x, z) falls inside any standalone hero structure. */
export function isPointInHeroZone(x: number, z: number, margin = 0): boolean {
  for (let i = 0; i < HERO_RECT_OBBS.length; i++) {
    if (pointInOBB(x, z, HERO_RECT_OBBS[i], margin)) return true;
  }
  for (let i = 0; i < HERO_POLYGONS.length; i++) {
    if (pointInPolygon2D(x, z, HERO_POLYGONS[i])) return true;
  }
  return false;
}

/** Returns true if world point (x, z) falls inside any of the Iconic Landmark precincts. */
export function isPointInLandmarkZone(x: number, z: number, margin = 0): boolean {
  for (let i = 0; i < LANDMARK_RECT_OBBS.length; i++) {
    if (pointInOBB(x, z, LANDMARK_RECT_OBBS[i], margin)) return true;
  }
  for (let i = 0; i < LANDMARK_POLYGONS.length; i++) {
    if (pointInPolygon2D(x, z, LANDMARK_POLYGONS[i])) return true;
  }
  return false;
}

/** Returns true if an axis-aligned box overlaps any standalone hero structure. */
export function isBoxInHeroZone(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  margin = 0,
): boolean {
  for (let i = 0; i < HERO_RECT_OBBS.length; i++) {
    if (aabbIntersectsOBB(minX, maxX, minZ, maxZ, HERO_RECT_OBBS[i], margin)) return true;
  }
  for (let i = 0; i < HERO_POLYGONS.length; i++) {
    if (aabbIntersectsPolygon2D(minX, maxX, minZ, maxZ, HERO_POLYGONS[i])) return true;
  }
  return false;
}

/** Returns true if an axis-aligned box overlaps any Landmark precinct OBB/polygon. */
export function isBoxInLandmarkZone(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  margin = 0,
): boolean {
  for (let i = 0; i < LANDMARK_RECT_OBBS.length; i++) {
    if (aabbIntersectsOBB(minX, maxX, minZ, maxZ, LANDMARK_RECT_OBBS[i], margin)) return true;
  }
  for (let i = 0; i < LANDMARK_POLYGONS.length; i++) {
    if (aabbIntersectsPolygon2D(minX, maxX, minZ, maxZ, LANDMARK_POLYGONS[i])) return true;
  }
  return false;
}

/** Convenience check for generic district builders: skip if inside ANY Landmark precinct. */
export function isGenericLotInLandmark(cx: number, cz: number, w: number, d: number, margin = 4): boolean {
  return isBoxInLandmarkZone(cx - w * 0.5, cx + w * 0.5, cz - d * 0.5, cz + d * 0.5, margin);
}

interface MaskBounds2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

function polyBounds2D(poly: readonly (readonly [number, number])[]): MaskBounds2D {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < poly.length; i++) {
    const x = poly[i][0];
    const z = poly[i][1];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return { minX, maxX, minZ, maxZ };
}

function obbBounds2D(obb: { cx: number; cz: number; halfW: number; halfD: number; cos: number; sin: number }): MaskBounds2D {
  const rx = Math.abs(obb.cos) * obb.halfW + Math.abs(obb.sin) * obb.halfD;
  const rz = Math.abs(obb.sin) * obb.halfW + Math.abs(obb.cos) * obb.halfD;
  return { minX: obb.cx - rx, maxX: obb.cx + rx, minZ: obb.cz - rz, maxZ: obb.cz + rz };
}

let _maskBoundsCache: {
  heroRectBounds: MaskBounds2D[];
  heroPolyBounds: MaskBounds2D[];
  landmarkBounds: MaskBounds2D[];
  bibliotecaBounds: MaskBounds2D;
  union: MaskBounds2D;
} | null = null;

function getMaskBoundsCache() {
  if (_maskBoundsCache) return _maskBoundsCache;
  const union: MaskBounds2D = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  const grow = (b: MaskBounds2D) => {
    if (b.minX < union.minX) union.minX = b.minX;
    if (b.maxX > union.maxX) union.maxX = b.maxX;
    if (b.minZ < union.minZ) union.minZ = b.minZ;
    if (b.maxZ > union.maxZ) union.maxZ = b.maxZ;
  };
  const heroRectBounds = HERO_RECT_OBBS.map((o) => {
    const b = obbBounds2D(o);
    grow(b);
    return b;
  });
  const heroPolyBounds = HERO_POLYGONS.map((p) => {
    const b = polyBounds2D(p);
    grow(b);
    return b;
  });
  const landmarkBounds = LANDMARK_ZONES.map((lz) => {
    const spec = STRUCTURE_BY_ID[lz.id];
    const b = spec?.worldPolygon ? polyBounds2D(spec.worldPolygon) : obbBounds2D(lz.obb);
    grow(b);
    return b;
  });
  const bibliotecaBounds = polyBounds2D(GIARDINO_BIBLIOTECA_POLYGON);
  grow(bibliotecaBounds);
  _maskBoundsCache = { heroRectBounds, heroPolyBounds, landmarkBounds, bibliotecaBounds, union };
  return _maskBoundsCache;
}

/**
 * Returns true if an OSM building polygon should be excluded at runtime because it overlaps
 * a standalone handcrafted structure, an Iconic Landmark, or lies in the Ionian Sea.
 * Uses precomputed AABB broad-phase rejection + exact 2D polygon checks for irregular footprints.
 */
export function isPolygonExcludedFromOSM(
  pts: readonly (readonly [number, number])[],
  margin = 1.5,
): boolean {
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

  const cache = getMaskBoundsCache();
  const u = cache.union;
  if (maxX < u.minX - margin || minX > u.maxX + margin || maxZ < u.minZ - margin || minZ > u.maxZ + margin) {
    return false;
  }

  for (let i = 0; i < HERO_RECT_OBBS.length; i++) {
    const b = cache.heroRectBounds[i];
    if (maxX < b.minX - margin || minX > b.maxX + margin || maxZ < b.minZ - margin || minZ > b.maxZ + margin) {
      continue;
    }
    if (
      pointInOBB(cx, cz, HERO_RECT_OBBS[i], margin) ||
      aabbIntersectsOBB(minX, maxX, minZ, maxZ, HERO_RECT_OBBS[i], margin * 0.5)
    ) {
      return true;
    }
  }

  let insetPts: (readonly [number, number])[] | null = null;
  const getInset = () => (insetPts ??= scalePolygonAboutCenter(pts, 0.90, [cx, cz]));

  for (let i = 0; i < HERO_POLYGONS.length; i++) {
    const b = cache.heroPolyBounds[i];
    if (maxX < b.minX || minX > b.maxX || maxZ < b.minZ || minZ > b.maxZ) continue;
    const poly = HERO_POLYGONS[i];
    if (pointInPolygon2D(cx, cz, poly) || polygonsIntersect2D(getInset(), poly)) {
      return true;
    }
  }
  for (let i = 0; i < LANDMARK_ZONES.length; i++) {
    const b = cache.landmarkBounds[i];
    if (maxX < b.minX - margin || minX > b.maxX + margin || maxZ < b.minZ - margin || minZ > b.maxZ + margin) {
      continue;
    }
    const lz = LANDMARK_ZONES[i];
    const spec = STRUCTURE_BY_ID[lz.id];
    if (spec?.worldPolygon) {
      if (pointInPolygon2D(cx, cz, spec.worldPolygon) || polygonsIntersect2D(getInset(), spec.worldPolygon)) {
        return true;
      }
    } else if (pointInOBB(cx, cz, lz.obb, margin) || aabbIntersectsOBB(minX, maxX, minZ, maxZ, lz.obb, margin * 0.5)) {
      return true;
    }
  }
  const bb = cache.bibliotecaBounds;
  if (
    maxX >= bb.minX && minX <= bb.maxX && maxZ >= bb.minZ && minZ <= bb.maxZ &&
    (pointInPolygon2D(cx, cz, GIARDINO_BIBLIOTECA_POLYGON) ||
      polygonsIntersect2D(getInset(), GIARDINO_BIBLIOTECA_POLYGON))
  ) {
    return true;
  }
  return false;
}

/**
 * Returns true if an OSM road point cuts deep inside a solid building footprint,
 * excavated archaeological pit, or historic park interior (except Via Sant'Euplio
 * passing under Villa Bellini's bridge), or lies in the Ionian Sea.
 *
 * Passable monuments (Porta Garibaldi, Porta Uzeda, Piazza Università, Piazza del Duomo,
 * Piazza Paolo Borsellino) NEVER block real OSM streets!
 */
export function isPointInMonumentalRoadMask(x: number, z: number): boolean {
  if (isPointInSea(x, z)) return true;

  // Villa Bellini interior gardens are pedestrian-only, EXCEPT Via Sant'Euplio passing beneath the bridge!
  if (
    pointInPolygon2D(x, z, VILLA_BELLINI_POLYGON) &&
    distanceToPolygonEdge2D(x, z, VILLA_BELLINI_POLYGON) >= 2.5
  ) {
    if (!isInViaSantEuplioRoadway(x, z)) return true;
  }

  // Giardino Pacini interior gardens (strict subset of WAY 5029615 inset away from Via Dusmet & Via Ionica)
  if (
    pointInPolygon2D(x, z, PACINI_ROAD_MASK_OUTER) &&
    pointInPolygon2D(x, z, PACINI_ROAD_MASK_INSET)
  ) {
    return true;
  }

  // Interior parking-aisle stubs inside Piazza Giovanni Verga Sud esplanade (perimeter roads stay 100% open!)
  if (pointInPolygon2D(x, z, PIAZZA_VERGA_INNER_ROAD_MASK)) {
    return true;
  }

  // Interior garden & raw south parking grid stubs inside Piazza Cavour (perimeter roads & Via Etnea stay 100% open!)
  if (
    pointInPolygon2D(x, z, PIAZZA_CAVOUR_PARKING_INNER_ROAD_MASK) ||
    (pointInPolygon2D(x, z, PIAZZA_CAVOUR_GARDEN_POLYGON) &&
      distanceToPolygonEdge2D(x, z, PIAZZA_CAVOUR_GARDEN_POLYGON) >= 1.8)
  ) {
    return true;
  }

  for (let i = 0; i < SOLID_RECT_ROAD_MASKS.length; i++) {
    if (pointInOBB(x, z, SOLID_RECT_ROAD_MASKS[i], 0)) return true;
  }
  for (let i = 0; i < SOLID_POLYGON_ROAD_MASKS.length; i++) {
    const m = SOLID_POLYGON_ROAD_MASKS[i];
    if (pointInPolygon2D(x, z, m.outer) && pointInPolygon2D(x, z, m.inset)) return true;
  }
  return false;
}

/**
 * Clip/split a road polyline so segments entering solid monument footprints or the Ionian Sea
 * are cleanly omitted while keeping surrounding city avenues & through-streets intact.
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

/** Verify ZERO pairwise overlaps among all standalone structures & landmarks. */
export function verifyNoPrecinctOverlaps(): PrecinctOverlap[] {
  return verifyNoStandaloneOverlaps();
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
