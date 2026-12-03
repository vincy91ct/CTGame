import { CATANIA_GEO_ANCHORS, latLonToWorld } from './geoProjection';
import { makeOBB, obbToAABB, type OrientedAABB } from './orientedFrame';
import { mulberry32 } from '../utils';
import {
  FONTANA_MALAVOGLIA_CENTER,
  PALAZZO_GIUSTIZIA_CENTER,
  TRENTO_CENTER,
  trentoVergaGroundHeight,
  trentoVergaLocationName,
} from './sectors/trentoVergaLayout';

/**
 * Pure Three.js-free spatial geometry for the Viale XX Settembre -> Piazza Trento ->
 * Corso Italia -> Piazza Giovanni Verga -> Piazza Europa coastal boulevard in Catania.
 *
 * TRUE 1:1 Pure Geographic North scale (1 world unit = 1 real meter, -Z = True North):
 * - Origin: Via Etnea / Piazza Roma / Viale Regina Margherita junction (~(-295, -1280)).
 * - Target: Piazza Europa (37.51520° N, 15.10720° E -> ~(+1782, -1449)).
 * - True Google Maps distance Piazza Roma -> Piazza Europa ≈ 2,084 m.
 * - True Geographic bearing ≈ 4.65° North of East (CORSO_ANGLE_DEG ≈ -4.65° in XZ).
 * - Authentic square geometry:
 *   * Piazza Trento (~670 m from Roma): continuous N carriageway + southern shaded garden & ring road.
 *   * Piazza Giovanni Verga (~1,075 m from Roma): symmetric square split by Corso Italia,
 *     Palazzo di Giustizia (N), Fontana dei Malavoglia & Hotel Excelsior (S).
 *   * Piazza Europa (~2,084 m from Roma): Borghetto Europa terraced gardens opening onto Lungomare.
 */

const ROMA_WORLD = latLonToWorld(
  CATANIA_GEO_ANCHORS.roma.lat,
  CATANIA_GEO_ANCHORS.roma.lon,
);
const EUROPA_GEO_WORLD = latLonToWorld(
  CATANIA_GEO_ANCHORS.europa.lat,
  CATANIA_GEO_ANCHORS.europa.lon,
);

export const CORSO_ORIGIN = {
  x: Math.round(ROMA_WORLD.x * 100) / 100,
  z: Math.round(ROMA_WORLD.z * 100) / 100,
} as const;

const EUROPA_DX = EUROPA_GEO_WORLD.x - CORSO_ORIGIN.x;
const EUROPA_DZ = EUROPA_GEO_WORLD.z - CORSO_ORIGIN.z;
const EUROPA_DIST = Math.hypot(EUROPA_DX, EUROPA_DZ);

/** True Google Maps ENE angle in Pure Geographic North XZ coordinates (~ -4.65°). */
export const CORSO_ANGLE_RAD = Math.atan2(EUROPA_DZ, EUROPA_DX);
export const CORSO_ANGLE_DEG = (CORSO_ANGLE_RAD * 180) / Math.PI;

/** Unit tangent pointing ENE along Viale XX Settembre & Corso Italia (+s). */
export const CORSO_TX = Math.cos(CORSO_ANGLE_RAD);
export const CORSO_TZ = Math.sin(CORSO_ANGLE_RAD);

/** Unit lateral normal pointing SSE (+u = south side of boulevard, -u = north side). */
export const CORSO_NX = -CORSO_TZ;
export const CORSO_NZ = CORSO_TX;

/** Convert boulevard coordinates (s along ENE spine, u lateral +south/-north) into 1:1 world (x, z). */
export function corsoPoint(s: number, u = 0): { x: number; z: number } {
  return {
    x: CORSO_ORIGIN.x + CORSO_TX * s + CORSO_NX * u,
    z: CORSO_ORIGIN.z + CORSO_TZ * s + CORSO_NZ * u,
  };
}

/** Inverse projection from 1:1 world (x, z) into boulevard coordinates { s, u }. */
export function worldToCorso(x: number, z: number): { s: number; u: number } {
  const dx = x - CORSO_ORIGIN.x;
  const dz = z - CORSO_ORIGIN.z;
  return {
    s: dx * CORSO_TX + dz * CORSO_TZ,
    u: dx * CORSO_NX + dz * CORSO_NZ,
  };
}

const EUROPA_S = Math.round(EUROPA_DIST);
const END_S = EUROPA_S + 42.0;
const EUROPA_COAST_PT = corsoPoint(EUROPA_S + 45.0, 0);

export const CORSO_METRICS = {
  /** Start of boulevard right outside Piazza Roma / Villa Bellini north gate */
  startS: 6.0,
  /** Transition from Viale XX Settembre to Corso Italia at Piazza Trento (real WGS84 distance from Piazza Roma) */
  trentoS: 599.0,
  /** Piazza Giovanni Verga along Corso Italia (real WGS84 distance from Piazza Roma) */
  vergaS: 885.0,
  /** Piazza Europa overlooking the Ionian Sea (real WGS84 distance from Piazza Roma) */
  europaS: EUROPA_S,
  /** End of Piazza Europa coastal terrace before Lungomare / Viale Ruggero di Lauria */
  endS: END_S,

  /** Viale XX Settembre cross-section: wide 2-lane avenue + generous tree-lined sidewalks */
  xxSettembreRoadW: 9.6,
  xxSettembreSidewalkW: 4.4,

  /** Corso Italia cross-section: 3-lane + bus-lane central carriageway + twin spartitraffico medians + twin controviali + outer sidewalks */
  corsoItaliaRoadW: 11.6,
  corsoItaliaMedianW: 3.2,
  corsoItaliaControvialeW: 5.0,
  corsoItaliaSidewalkW: 3.6,

  /** World X reference of Lungomare (Viale Ruggero di Lauria) at Piazza Europa */
  lungomareX: Math.round(EUROPA_COAST_PT.x),
  lungomareW: 9.2,
  /** World X reference of Ionian Sea coastline at Piazza Europa */
  coastlineX: Math.round(EUROPA_COAST_PT.x + 8.0),
} as const;

const TRENTO_GEO_WORLD = latLonToWorld(
  CATANIA_GEO_ANCHORS.trento.lat,
  CATANIA_GEO_ANCHORS.trento.lon,
);
const VERGA_GEO_WORLD = latLonToWorld(
  CATANIA_GEO_ANCHORS.verga.lat,
  CATANIA_GEO_ANCHORS.verga.lon,
);
const TRENTO_SU = worldToCorso(TRENTO_GEO_WORLD.x, TRENTO_GEO_WORLD.z);
const VERGA_SU = worldToCorso(VERGA_GEO_WORLD.x, VERGA_GEO_WORLD.z);

export interface CorsoPlazaSpec {
  id: 'trento' | 'verga' | 'europa';
  name: string;
  sCenter: number;
  uCenter: number;
  halfS: number;
  uMin: number; // north extent relative to uCenter (negative)
  uMax: number; // south extent relative to uCenter (positive)
}

export const CORSO_PLAZAS: Record<CorsoPlazaSpec['id'], CorsoPlazaSpec> = {
  trento: {
    id: 'trento',
    name: 'Piazza Trento',
    sCenter: Math.round(TRENTO_SU.s * 10) / 10,
    uCenter: Math.round(TRENTO_SU.u * 10) / 10,
    halfS: 26.0,
    uMin: -18.0,
    uMax: 34.0,
  },
  verga: {
    id: 'verga',
    name: 'Piazza Giovanni Verga',
    sCenter: Math.round(VERGA_SU.s * 10) / 10,
    uCenter: Math.round(VERGA_SU.u * 10) / 10,
    halfS: 34.0,
    uMin: -44.0,
    uMax: 44.0,
  },
  europa: {
    id: 'europa',
    name: 'Piazza Europa · Lungomare',
    sCenter: CORSO_METRICS.europaS,
    uCenter: 0,
    halfS: 39.0,
    uMin: -38.0,
    uMax: 36.0,
  },
};

/** Exact Piazza Trento rectangular garden & perimeter roadway coordinates (shared by layout & renderer). */
export const TRENTO_GARDEN = {
  halfS: 16.5,
  uNorth: 9.5,
  uSouth: 24.5,
  ringOuterS: 22.5,
  ringOuterU: 30.5,
  northRoadHalfW: 4.0,
} as const;

export interface CorsoCrossStreet {
  s: number;
  x: number;
  halfGap: number;
  width: number;
  name: string;
  isPlaza?: boolean;
}

function crossStreet(
  s: number,
  halfGap: number,
  width: number,
  name: string,
  isPlaza?: boolean,
): CorsoCrossStreet {
  return {
    s,
    x: Math.round(corsoPoint(s, 0).x * 10) / 10,
    halfGap,
    width,
    name,
    ...(isPlaza ? { isPlaza: true } : {}),
  };
}

/** Real north-south streets intersecting Viale XX Settembre & Corso Italia in authentic 1:1 West -> East order. */
export const CORSO_CROSS_STREETS: CorsoCrossStreet[] = [
  crossStreet(45.0, 5.5, 5.5, "Via Caronda / Via Sant'Euplio"),
  crossStreet(175.0, 6.5, 6.5, 'Via Luigi Capuana / Via Conte Ruggero'),
  crossStreet(335.0, 6.5, 6.5, 'Via Guglielmo Oberdan / Via Enrico Pantano'),
  crossStreet(CORSO_METRICS.trentoS, 27.5, 7.5, 'Piazza Trento / Via Vincenzo Giuffrida', true),
  crossStreet(588.0, 6.5, 6.5, 'Via Aloi / Via Umberto / Via Giacomo Leopardi Sud'),
  crossStreet(CORSO_METRICS.vergaS, 36.0, 8.0, 'Piazza Giovanni Verga / Via Francesco Crispi', true),
  crossStreet(900.0, 7.0, 7.0, 'Via Gabriello Carnazza / Via Nicola Fabrizi'),
  crossStreet(1320.0, 7.5, 8.0, 'Viale della Libertà'),
  crossStreet(1560.0, 8.0, 8.0, 'Viale Vittorio Veneto / Metro Italia'),
  crossStreet(1810.0, 8.0, 7.5, 'Via Giacomo Leopardi / Via Messina'),
  crossStreet(CORSO_METRICS.europaS, 40.5, 9.0, 'Piazza Europa / Viale Africa · Lungomare', true),
];

/** Single source of truth for continuous sidewalk & building block spans between cross-streets and plazas (never overlapping squares). */
export const CORSO_ROAD_SPANS: readonly [number, number][] = CORSO_CROSS_STREETS.map((cs, idx) => {
  const start = idx === 0 ? 12.0 : CORSO_CROSS_STREETS[idx - 1].s + CORSO_CROSS_STREETS[idx - 1].halfGap + 1.0;
  const end = cs.s - cs.halfGap - 1.0;
  return [start, end] as [number, number];
}).filter(([a, b]) => b - a >= 10.0);

export interface CorsoCrossSection {
  hasControviali: boolean;
  halfMain: number;
  medianInner: number;
  medianOuter: number;
  controvialeInner: number;
  controvialeOuter: number;
  sidewalkOuter: number;
}

/** True along Corso Italia proper (east of Piazza Trento up to Piazza Europa, outside Piazza Verga). */
export function hasControvialiAt(s: number): boolean {
  const trentoEast = CORSO_PLAZAS.trento.sCenter + CORSO_PLAZAS.trento.halfS;
  const vergaWest = CORSO_PLAZAS.verga.sCenter - CORSO_PLAZAS.verga.halfS;
  const vergaEast = CORSO_PLAZAS.verga.sCenter + CORSO_PLAZAS.verga.halfS;
  const europaWest = CORSO_PLAZAS.europa.sCenter - CORSO_PLAZAS.europa.halfS;
  return (s >= trentoEast && s <= vergaWest) || (s >= vergaEast && s <= europaWest);
}

/** Full cross-section distances (|u| from centerline) at longitudinal station s. */
export function corsoCrossSectionAt(s: number): CorsoCrossSection {
  if (s < CORSO_PLAZAS.trento.sCenter - CORSO_PLAZAS.trento.halfS) {
    const halfMain = CORSO_METRICS.xxSettembreRoadW * 0.5;
    return {
      hasControviali: false,
      halfMain,
      medianInner: halfMain,
      medianOuter: halfMain,
      controvialeInner: halfMain,
      controvialeOuter: halfMain,
      sidewalkOuter: halfMain + CORSO_METRICS.xxSettembreSidewalkW,
    };
  }
  const halfMain = CORSO_METRICS.corsoItaliaRoadW * 0.5;
  const hasC = hasControvialiAt(s);
  if (!hasC) {
    return {
      hasControviali: false,
      halfMain,
      medianInner: halfMain,
      medianOuter: halfMain,
      controvialeInner: halfMain,
      controvialeOuter: halfMain,
      sidewalkOuter: halfMain + CORSO_METRICS.corsoItaliaSidewalkW,
    };
  }
  const medianInner = halfMain;
  const medianOuter = medianInner + CORSO_METRICS.corsoItaliaMedianW;
  const controvialeInner = medianOuter;
  const controvialeOuter = controvialeInner + CORSO_METRICS.corsoItaliaControvialeW;
  const sidewalkOuter = controvialeOuter + CORSO_METRICS.corsoItaliaSidewalkW;
  return {
    hasControviali: true,
    halfMain,
    medianInner,
    medianOuter,
    controvialeInner,
    controvialeOuter,
    sidewalkOuter,
  };
}

export function corsoRoadHalfWidthAt(s: number): number {
  return s < CORSO_PLAZAS.trento.sCenter - CORSO_PLAZAS.trento.halfS
    ? CORSO_METRICS.xxSettembreRoadW * 0.5
    : CORSO_METRICS.corsoItaliaRoadW * 0.5;
}

export function corsoSidewalkOuterAt(s: number): number {
  return corsoCrossSectionAt(s).sidewalkOuter;
}

export interface CorsoTreePlacement {
  s: number;
  u: number;
  x: number;
  z: number;
  kind: 'boulevard' | 'plaza' | 'palm';
  scale: number;
  tint: number;
  yaw: number;
}

export type CorsoLandmarkId = 'tribunale' | 'excelsior' | 'societa_elettrica' | 'nh_hotel';

export interface CorsoBuildingPlacement {
  s: number;
  u: number;
  x: number;
  z: number;
  lenS: number;
  depU: number;
  height: number;
  paletteIdx: number;
  historic: boolean;
  side: -1 | 1;
  kind: 'palazzo' | 'civic';
  landmark?: CorsoLandmarkId;
}

function isInCrossGap(s: number, extraMargin: number): boolean {
  for (let i = 0; i < CORSO_CROSS_STREETS.length; i++) {
    const cs = CORSO_CROSS_STREETS[i];
    if (Math.abs(s - cs.s) < cs.halfGap + extraMargin) return true;
  }
  return false;
}

/** Deterministic roadside & square trees along 1:1 Viale XX Settembre, Corso Italia & the three squares. */
function buildCorsoTrees(): CorsoTreePlacement[] {
  const rng = mulberry32(20091870);
  const list: CorsoTreePlacement[] = [];

  const pushTree = (s: number, u: number, kind: CorsoTreePlacement['kind'], scaleBase = 1.0) => {
    const pt = corsoPoint(s, u);
    list.push({
      s,
      u,
      x: pt.x,
      z: pt.z,
      kind,
      scale: scaleBase * (0.88 + rng() * 0.24),
      tint: rng(),
      yaw: rng() * Math.PI * 2,
    });
  };

  // Piazza Trento & Piazza Giovanni Verga shade trees are placed directly in their true -11.5°/-11.3° OSM frames.
  // Piazza Europa coastal palms:
  const eu = CORSO_PLAZAS.europa;
  for (const du of [-28, -18, -9, +9, +18, +28]) {
    pushTree(eu.sCenter + 29.0, eu.uCenter + du, 'palm', 1.06);
  }
  for (const ds of [-26, -10, +8]) {
    pushTree(eu.sCenter + ds, eu.uCenter - 31.5, 'palm', 1.0);
    pushTree(eu.sCenter + ds, eu.uCenter + 29.5, 'palm', 1.0);
  }

  return list;
}

/** Corso buildings: Tribunale & Hotel Excelsior are now built directly at their real 1:1 OSM footprints in corsoItalia.ts. */
function buildCorsoBuildings(): CorsoBuildingPlacement[] {
  return [];
}

export const CORSO_TREES: CorsoTreePlacement[] = buildCorsoTrees();
export const CORSO_BUILDINGS: CorsoBuildingPlacement[] = buildCorsoBuildings();

/**
 * Generates an exact Oriented Bounding Box (`OrientedAABB`) matching the rotated
 * boulevard palazzo so pedestrians, vehicles, and camera collision align seamlessly
 * along the tilted 1:1 ENE Corso Italia axis with zero sidewalk intrusion.
 */
export function orientedBuildingSubAABBs(b: CorsoBuildingPlacement): OrientedAABB[] {
  const obb = makeOBB(b.x, b.z, b.lenS * 0.5, b.depU * 0.5, -CORSO_ANGLE_RAD);
  const aabb = obbToAABB(obb);
  return [{ ...aabb, obb }];
}

/** True if (x, z) lies inside the drivable carriageway or controviali of Viale XX Settembre / Corso Italia. */
export function isPointOnCorsoItaliaRoad(x: number, z: number, extraMargin = 0): boolean {
  const { s, u } = worldToCorso(x, z);
  if (s < CORSO_METRICS.startS - extraMargin || s > CORSO_METRICS.endS + extraMargin) {
    return false;
  }

  const cs = corsoCrossSectionAt(s);
  if (s <= CORSO_PLAZAS.europa.sCenter - 26.0 && Math.abs(u) <= cs.halfMain + extraMargin) {
    return true;
  }

  if (cs.hasControviali) {
    if (
      Math.abs(u) >= cs.controvialeInner - extraMargin &&
      Math.abs(u) <= cs.controvialeOuter + extraMargin
    ) {
      return true;
    }
    if (isInCrossGap(s, extraMargin) && Math.abs(u) <= cs.sidewalkOuter + extraMargin) {
      return true;
    }
  }

  const tr = CORSO_PLAZAS.trento;
  const dsTr = s - tr.sCenter;
  if (Math.abs(dsTr) <= tr.halfS + extraMargin && u >= tr.uMin - extraMargin && u <= tr.uMax + extraMargin) {
    if (u < 0 && Math.abs(dsTr) <= TRENTO_GARDEN.northRoadHalfW + extraMargin) return true;
    if (
      u >= cs.halfMain - extraMargin &&
      u <= TRENTO_GARDEN.ringOuterU + extraMargin &&
      Math.abs(dsTr) <= TRENTO_GARDEN.ringOuterS + extraMargin
    ) {
      const inGarden =
        Math.abs(dsTr) < TRENTO_GARDEN.halfS - extraMargin &&
        u > TRENTO_GARDEN.uNorth + extraMargin &&
        u < TRENTO_GARDEN.uSouth - extraMargin;
      if (!inGarden) return true;
    }
  }

  return false;
}

/**
 * True if an axis-aligned rectangle (cx, cz, w, d) intersects the 1:1 Viale XX Settembre /
 * Corso Italia boulevard, its flanking oriented palazzi envelope, or any of the three squares.
 */
export function rectIntersectsCorsoItaliaCorridor(
  cx: number,
  cz: number,
  w: number,
  d: number,
  pad = 1.0,
): boolean {
  const hw = w * 0.5 + pad;
  const hd = d * 0.5 + pad;

  const sampleXs = [cx - hw, cx, cx + hw];
  const sampleZs = [cz - hd, cz, cz + hd];

  for (let ix = 0; ix < sampleXs.length; ix++) {
    for (let iz = 0; iz < sampleZs.length; iz++) {
      const { s, u } = worldToCorso(sampleXs[ix], sampleZs[iz]);
      if (s < CORSO_METRICS.startS - 1.5 || s > CORSO_METRICS.endS + 16) continue;

      const tr = CORSO_PLAZAS.trento;
      const duTr = u - tr.uCenter;
      if (Math.abs(s - tr.sCenter) <= tr.halfS + 5 && duTr >= tr.uMin - 4 && duTr <= tr.uMax + 4) return true;

      const vg = CORSO_PLAZAS.verga;
      const duVg = u - vg.uCenter;
      if (Math.abs(s - vg.sCenter) <= vg.halfS + 6 && duVg >= vg.uMin - 18 && duVg <= vg.uMax + 18) return true;
    }
  }
  return false;
}

/** Exact walkable & drivable ground elevation across 1:1 Piazza Trento, Piazza Giovanni Verga, Piazza Europa & Corso Italia medians. */
export function corsoItaliaGroundHeight(x: number, z: number, sidewalk: number): number | null {
  const plazaH = trentoVergaGroundHeight(x, z, sidewalk);
  if (plazaH !== null) return plazaH;

  const { s, u } = worldToCorsoOsm(x, z);
  if (s >= 900 && s <= 1865) {
    // North planted spartitraffico median island (u: -9.0..-6.0)
    if (u >= -9.0 && u <= -6.0) {
      for (const [a, b] of CORSO_NORTH_MEDIAN_SPANS) {
        if (s >= a && s <= b) return 0.24;
      }
    }
    // South planted spartitraffico median island (u: +5.9..+8.5)
    if (u >= 5.9 && u <= 8.5) {
      for (const [a, b] of CORSO_SOUTH_MEDIAN_SPANS) {
        if (s >= a && s <= b) return 0.24;
      }
    }
    // Outer pedestrian sidewalks (u: -19.2..-16.2 and +15.8..+18.6)
    if ((u >= -19.2 && u <= -16.2) || (u >= 15.8 && u <= 18.6)) {
      return 0.22;
    }
  }
  return null;
}

/** High-precision dynamic toponymy for 1:1 Piazza Trento, Piazza Giovanni Verga, Viale XX Settembre & Corso Italia. */
export function corsoItaliaLocationName(x: number, z: number): string | null {
  const tvName = trentoVergaLocationName(x, z);
  if (tvName) return tvName;

  for (const pad of METRO_ITALIA_PLAZAS) {
    if (Math.hypot(x - pad.x, z - pad.z) <= 13.0) {
      return 'Metro Italia · Corso Italia';
    }
  }

  const { s, u } = worldToCorsoOsm(x, z);
  if (s >= 905 && s <= 1865 && Math.abs(u) <= 21.0) {
    if (u >= -9.0 && u <= -6.0) {
      for (const [a, b] of CORSO_NORTH_MEDIAN_SPANS) {
        if (s >= a && s <= b) return 'Corso Italia · Spartitraffico Alberato';
      }
    }
    return 'Corso Italia';
  }
  if (s >= 22 && s <= 490 && Math.abs(u) <= 14.5) {
    return 'Viale Venti Settembre';
  }
  return null;
}

/** True 1:1 OSM centerline from Piazza Roma (-298.0, -1213.6) to Piazza Europa W (1583.5, -1602.1), -11.67° ENE. */
export const CORSO_OSM_START = { x: -298.0, z: -1213.6 } as const;
export const CORSO_OSM_END = { x: 1583.5, z: -1602.1 } as const;
const OSM_DX = CORSO_OSM_END.x - CORSO_OSM_START.x;
const OSM_DZ = CORSO_OSM_END.z - CORSO_OSM_START.z;
export const CORSO_OSM_LENGTH = Math.hypot(OSM_DX, OSM_DZ);
export const CORSO_OSM_TX = OSM_DX / CORSO_OSM_LENGTH;
export const CORSO_OSM_TZ = OSM_DZ / CORSO_OSM_LENGTH;
export const CORSO_OSM_NX = -CORSO_OSM_TZ;
export const CORSO_OSM_NZ = CORSO_OSM_TX;
export const CORSO_OSM_YAW_RAD = -Math.atan2(OSM_DZ, OSM_DX);

export function corsoOsmPoint(s: number, u = 0): { x: number; z: number } {
  return {
    x: CORSO_OSM_START.x + CORSO_OSM_TX * s + CORSO_OSM_NX * u,
    z: CORSO_OSM_START.z + CORSO_OSM_TZ * s + CORSO_OSM_NZ * u,
  };
}

export function worldToCorsoOsm(x: number, z: number): { s: number; u: number } {
  const dx = x - CORSO_OSM_START.x;
  const dz = z - CORSO_OSM_START.z;
  return {
    s: dx * CORSO_OSM_TX + dz * CORSO_OSM_TZ,
    u: dx * CORSO_OSM_NX + dz * CORSO_OSM_NZ,
  };
}

/** Verified cross-street-free spartitraffico spans along Corso Italia North (u = -7.5 m) & South (u = +7.2 m). */
export const CORSO_NORTH_MEDIAN_SPANS: readonly [number, number][] = [
  [902, 974],
  [986, 1104],
  [1116, 1228],
  [1248, 1294],
  [1312, 1358],
  [1378, 1508],
  [1528, 1604],
  [1622, 1734],
  [1752, 1808],
  [1826, 1864],
];

export const CORSO_SOUTH_MEDIAN_SPANS: readonly [number, number][] = [
  [902, 974],
  [986, 1128],
  [1146, 1228],
  [1248, 1288],
  [1382, 1508],
  [1528, 1604],
  [1622, 1704],
  [1752, 1808],
  [1826, 1864],
];

/** Viale XX Settembre sidewalk planting & lamp spans (skipping Via Etnea, Caronda, Vespri, Grotte Bianche). */
export const XX_SETTEMBRE_SIDEWALK_SPANS: readonly [number, number][] = [
  [28, 92],
  [160, 206],
  [234, 376],
  [398, 480],
];

/** Verified Metro Italia (FCE) open corner entrance plazas along Corso Italia / Viale Vittorio Veneto. */
export const METRO_ITALIA_PLAZAS: readonly { id: string; x: number; z: number; yaw: number; side: 'N' | 'S' }[] = [
  { id: 'metro_italia_nord', x: 1244.5, z: -1556.6, yaw: CORSO_OSM_YAW_RAD, side: 'N' },
  { id: 'metro_italia_sud', x: 1224.4, z: -1505.5, yaw: CORSO_OSM_YAW_RAD + Math.PI, side: 'S' },
];

/** Master 1:1 polyline waypoints following real OSM centerlines for Viale Venti Settembre and Corso Italia. */
export const VIALE_XX_SETTEMBRE_POINTS: [number, number][] = [
  [-298.0, -1213.6],
  [-199.4, -1234.5],
  [-114.5, -1252.0],
  [5.0, -1276.7],
  [85.9, -1293.5],
  [179.7, -1313.1],
  [TRENTO_CENTER.x, TRENTO_CENTER.z],
  [272.0, -1332.0],
  [356.4, -1349.4],
  [441.0, -1367.3],
];

export const CORSO_ITALIA_POINTS: [number, number][] = [
  [441.0, -1367.3],
  [507.0, -1380.4],
  [580.4, -1395.2],
  [661.4, -1411.9],
  [815.4, -1443.6],
  [973.4, -1476.1],
  [1176.1, -1517.8],
  [1379.8, -1559.7],
  [1583.5, -1602.1],
];

export const CORSO_FULL_CORRIDOR_POINTS: [number, number][] = [
  ...VIALE_XX_SETTEMBRE_POINTS,
  ...CORSO_ITALIA_POINTS.slice(1),
];

export const CORSO_ITALIA_LANDMARKS: { name: string; x: number; z: number }[] = [
  { name: 'Viale XX Settembre · Piazza Roma', x: -199.4, z: -1234.5 },
  { name: 'Piazza Trento', x: TRENTO_CENTER.x, z: TRENTO_CENTER.z },
  { name: 'Palazzo di Giustizia · Piazza Verga', x: PALAZZO_GIUSTIZIA_CENTER.x, z: PALAZZO_GIUSTIZIA_CENTER.z },
  { name: 'Fontana dei Malavoglia · Piazza Verga', x: FONTANA_MALAVOGLIA_CENTER.x, z: FONTANA_MALAVOGLIA_CENTER.z },
  { name: 'Metro Italia · Corso Italia', x: 1244.5, z: -1556.6 },
  { name: 'Corso Italia · Viale della Libertà', x: 914.6, z: -1463.9 },
  { name: 'Piazza Europa · Lungomare', ...corsoPoint(CORSO_PLAZAS.europa.sCenter, CORSO_PLAZAS.europa.uCenter) },
];