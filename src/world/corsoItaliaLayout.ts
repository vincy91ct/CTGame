import { CATANIA_Z, PAVE_Y, etneaLocalToWorld } from './duomoEtneaLayout';
import { CATANIA_GEO_ANCHORS, latLonToWorld } from './geoProjection';
import { makeOBB, obbToAABB, type OrientedAABB } from './orientedFrame';
import { mulberry32 } from '../utils';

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

const ROMA_WORLD = etneaLocalToWorld(0, CATANIA_Z.vialeReginaMargherita);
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
  /** Start of boulevard right outside Via Etnea eastern curb */
  startS: 6.0,
  /** Transition from Viale XX Settembre to Corso Italia at Piazza Trento (real OSM ~455 m from Piazza Roma) */
  trentoS: 455.0,
  /** Piazza Giovanni Verga along Corso Italia (real OSM ~745 m from Piazza Roma) */
  vergaS: 745.0,
  /** Piazza Europa overlooking the Ionian Sea (real OSM ~1,956 m from Piazza Roma) */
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

export interface CorsoPlazaSpec {
  id: 'trento' | 'verga' | 'europa';
  name: string;
  sCenter: number;
  halfS: number;
  uMin: number; // north extent (negative)
  uMax: number; // south extent (positive)
}

export const CORSO_PLAZAS: Record<CorsoPlazaSpec['id'], CorsoPlazaSpec> = {
  trento: {
    id: 'trento',
    name: 'Piazza Trento',
    sCenter: CORSO_METRICS.trentoS,
    halfS: 26.0,
    uMin: -18.0,
    uMax: 34.0,
  },
  verga: {
    id: 'verga',
    name: 'Piazza Giovanni Verga',
    sCenter: CORSO_METRICS.vergaS,
    halfS: 34.0,
    uMin: -44.0,
    uMax: 44.0,
  },
  europa: {
    id: 'europa',
    name: 'Piazza Europa · Lungomare',
    sCenter: CORSO_METRICS.europaS,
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
  crossStreet(500.0, 6.5, 6.5, 'Via Giacomo Leopardi Sud / Via Umberto'),
  crossStreet(CORSO_METRICS.trentoS, 26.5, 7.5, 'Piazza Trento / Via Vincenzo Giuffrida', true),
  crossStreet(870.0, 7.0, 7.0, 'Via Nicola Fabrizi / Via Monfalcone'),
  crossStreet(CORSO_METRICS.vergaS, 34.5, 8.0, 'Piazza Giovanni Verga / Via Francesco Crispi', true),
  crossStreet(1320.0, 7.5, 8.0, 'Viale della Libertà'),
  crossStreet(1560.0, 8.0, 8.0, 'Viale Vittorio Veneto / Metro Italia'),
  crossStreet(1810.0, 8.0, 7.5, 'Via Giacomo Leopardi / Via Messina'),
  crossStreet(CORSO_METRICS.europaS, 40.0, 9.0, 'Piazza Europa / Viale Africa · Lungomare', true),
];

/** Single source of truth for continuous sidewalk & building block spans between cross-streets and plazas. */
export const CORSO_ROAD_SPANS: readonly [number, number][] = [
  [12.0, 38.5],
  [51.5, 167.5],
  [182.5, 327.5],
  [342.5, 492.5],
  [507.5, CORSO_METRICS.trentoS - 27.5],
  [CORSO_METRICS.trentoS + 27.5, 862.0],
  [878.0, CORSO_METRICS.vergaS - 35.5],
  [CORSO_METRICS.vergaS + 35.5, 1311.5],
  [1328.5, 1551.0],
  [1569.0, 1801.0],
  [1819.0, CORSO_METRICS.europaS - 40.5],
];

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

  // Continuous mature boulevard tree rows (spaced ~18 m in 1:1 for clean density & GPU performance)
  const stepS = 18.0;
  for (let s = 18.0; s <= CORSO_PLAZAS.europa.sCenter - CORSO_PLAZAS.europa.halfS - 4.0; s += stepS) {
    if (isInCrossGap(s, 3.2)) continue;
    const cs = corsoCrossSectionAt(s);
    if (cs.hasControviali) {
      const medianTreeU = (cs.medianInner + cs.medianOuter) * 0.5;
      pushTree(s, -medianTreeU, 'boulevard', 1.08);
      pushTree(s, +medianTreeU, 'boulevard', 1.08);
    } else {
      const treeU = cs.halfMain + 2.15;
      pushTree(s, -treeU, 'boulevard', 1.02);
      pushTree(s, +treeU, 'boulevard', 1.02);
    }
  }

  // Piazza Trento shade trees
  const tr = CORSO_PLAZAS.trento;
  const trentoGardenTrees: [number, number][] = [
    [-5.5, 12.6], [+5.5, 12.6], [+12.6, 12.6],
    [-12.6, 17.2], [+12.6, 17.2],
    [-11.8, 21.8], [-5.5, 21.8], [+5.5, 21.8], [+12.6, 21.8],
    [-14.0, -11.5], [+14.0, -11.5],
  ];
  for (const [ds, du] of trentoGardenTrees) {
    pushTree(tr.sCenter + ds, du, 'plaza', 1.08);
  }

  // Piazza Giovanni Verga parterre trees
  const vg = CORSO_PLAZAS.verga;
  const vergaSpots: [number, number][] = [
    [-25.5, -16.5], [-19.5, -24.0], [-25.5, -32.0],
    [+25.5, -16.5], [+19.5, -24.0], [+25.5, -32.0],
    [-25.5, +16.0], [-18.5, +16.0], [-25.5, +33.0], [-18.5, +33.0],
    [+25.5, +16.0], [+18.5, +16.0], [+25.5, +33.0], [+18.5, +33.0],
  ];
  for (const [ds, du] of vergaSpots) {
    pushTree(vg.sCenter + ds, du, 'plaza', 1.05);
  }

  // Piazza Europa coastal palms
  const eu = CORSO_PLAZAS.europa;
  for (const du of [-28, -18, -9, +9, +18, +28]) {
    pushTree(eu.sCenter + 29.0, du, 'palm', 1.06);
  }
  for (const ds of [-26, -10, +8]) {
    pushTree(eu.sCenter + ds, -31.5, 'palm', 1.0);
    pushTree(eu.sCenter + ds, +29.5, 'palm', 1.0);
  }

  return list;
}

/** Deterministic palazzi & signature Cataniote civic landmarks lining 1:1 Viale XX Settembre & Corso Italia. */
function buildCorsoBuildings(): CorsoBuildingPlacement[] {
  const rng = mulberry32(19602026);
  const list: CorsoBuildingPlacement[] = [];

  for (const [raw0, raw1] of CORSO_ROAD_SPANS) {
    const s0 = raw0 + 1.0;
    const s1 = raw1 - 1.0;
    const isXX = s1 <= CORSO_METRICS.trentoS;
    const outerSW = corsoSidewalkOuterAt((s0 + s1) * 0.5);
    const setback = outerSW + 0.85;

    for (const side of [-1, 1] as const) {
      let cur = s0;
      const totalLen = s1 - s0;
      const count = Math.max(1, Math.round(totalLen / 26.0));
      const raw = Array.from({ length: count }, () => 0.78 + rng() * 0.44);
      const sum = raw.reduce((a, v) => a + v, 0);

      for (let i = 0; i < count; i++) {
        const slotLen = (raw[i] / sum) * totalLen;
        const lenS = Math.max(10.0, slotLen - 0.9);
        const depU = isXX ? 14.5 + rng() * 2.5 : 15.5 + rng() * 3.0;
        const sCenter = cur + slotLen * 0.5;
        cur += slotLen;

        const uCenter = side * (setback + depU * 0.5);
        const pt = corsoPoint(sCenter, uCenter);
        const height = isXX
          ? 13.5 + rng() * 4.5
          : 16.0 + rng() * 6.8;

        list.push({
          s: sCenter,
          u: uCenter,
          x: pt.x,
          z: pt.z,
          lenS,
          depU,
          height,
          paletteIdx: Math.floor(rng() * 8),
          historic: isXX,
          side,
          kind: 'palazzo',
        });
      }
    }
  }

  const pushBackdrop = (
    sCenter: number,
    uCenter: number,
    lenS: number,
    depU: number,
    height: number,
    side: -1 | 1,
    kind: 'palazzo' | 'civic',
    paletteIdx: number,
    historic = false,
    landmark?: CorsoLandmarkId,
  ) => {
    const pt = corsoPoint(sCenter, uCenter);
    list.push({ s: sCenter, u: uCenter, x: pt.x, z: pt.z, lenS, depU, height, paletteIdx, historic, side, kind, landmark });
  };

  pushBackdrop(CORSO_PLAZAS.trento.sCenter - 15.5, -26.5, 20.0, 14.5, 16.5, -1, 'palazzo', 0, true, 'societa_elettrica');
  pushBackdrop(CORSO_PLAZAS.trento.sCenter + 15.5, -26.5, 20.0, 14.5, 18.0, -1, 'palazzo', 2, true, 'nh_hotel');
  pushBackdrop(CORSO_PLAZAS.trento.sCenter - 15.5, +42.5, 20.0, 14.0, 15.8, +1, 'palazzo', 7, true);
  pushBackdrop(CORSO_PLAZAS.trento.sCenter + 15.5, +42.5, 20.0, 14.0, 16.2, +1, 'palazzo', 1, false);

  pushBackdrop(CORSO_PLAZAS.verga.sCenter, -54.0, 58.0, 17.0, 21.5, -1, 'civic', 7, false, 'tribunale');
  pushBackdrop(CORSO_PLAZAS.verga.sCenter, +53.5, 52.0, 15.0, 19.2, +1, 'civic', 4, false, 'excelsior');

  pushBackdrop(CORSO_PLAZAS.europa.sCenter - 12.0, -47.5, 34.0, 14.0, 16.5, -1, 'palazzo', 1, false);
  pushBackdrop(CORSO_PLAZAS.europa.sCenter + 18.0, -47.5, 22.0, 14.0, 15.5, -1, 'palazzo', 7, false);
  pushBackdrop(CORSO_PLAZAS.europa.sCenter - 14.0, +46.0, 32.0, 14.5, 17.8, +1, 'palazzo', 0, false);

  return list;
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
  if (s <= CORSO_PLAZAS.europa.sCenter + 24.0 && Math.abs(u) <= cs.halfMain + extraMargin) {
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

  const eu = CORSO_PLAZAS.europa;
  if (s >= eu.sCenter - 32 && s <= eu.sCenter + 38 && Math.abs(u) <= 13.5 + extraMargin) {
    return true;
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

      const envHalfU = s < CORSO_METRICS.trentoS ? 29.5 : 40.5;
      if (Math.abs(u) <= envHalfU) return true;

      const tr = CORSO_PLAZAS.trento;
      if (Math.abs(s - tr.sCenter) <= tr.halfS + 5 && u >= -38 && u <= 53) return true;

      const vg = CORSO_PLAZAS.verga;
      if (Math.abs(s - vg.sCenter) <= vg.halfS + 6 && u >= -66 && u <= 65) return true;

      const eu = CORSO_PLAZAS.europa;
      if (Math.abs(s - eu.sCenter) <= eu.halfS + 8 && u >= -57 && u <= 56) return true;
    }
  }
  return false;
}

/** Exact walkable & drivable ground elevation across 1:1 Viale XX Settembre, Corso Italia & its three squares. */
export function corsoItaliaGroundHeight(x: number, z: number, sidewalk: number): number | null {
  const { s, u } = worldToCorso(x, z);
  if (s < CORSO_METRICS.startS || s > CORSO_METRICS.endS + 20) return null;

  const tr = CORSO_PLAZAS.trento;
  if (Math.abs(s - tr.sCenter) <= tr.halfS && u >= tr.uMin && u <= tr.uMax) {
    const ds = s - tr.sCenter;
    const halfR = corsoRoadHalfWidthAt(s);
    if (Math.abs(u) <= halfR) return 0.066;
    if (u < 0 && Math.abs(ds) <= TRENTO_GARDEN.northRoadHalfW) return 0.066;
    if (Math.abs(ds) <= TRENTO_GARDEN.halfS && u >= TRENTO_GARDEN.uNorth && u <= TRENTO_GARDEN.uSouth) {
      return PAVE_Y + 0.14;
    }
    if (u > halfR && u <= TRENTO_GARDEN.ringOuterU && Math.abs(ds) <= TRENTO_GARDEN.ringOuterS) {
      return 0.066;
    }
    return PAVE_Y;
  }

  const vg = CORSO_PLAZAS.verga;
  if (Math.abs(s - vg.sCenter) <= vg.halfS && u >= vg.uMin && u <= vg.uMax) {
    if (Math.abs(u) <= corsoRoadHalfWidthAt(s)) return 0.066;
    return PAVE_Y;
  }

  const eu = CORSO_PLAZAS.europa;
  if (Math.abs(s - eu.sCenter) <= eu.halfS && u >= eu.uMin && u <= eu.uMax) {
    if (s <= eu.sCenter + 22 && Math.abs(u) <= 13.0) return 0.066;
    return PAVE_Y;
  }

  if (s <= eu.sCenter - eu.halfS) {
    const cs = corsoCrossSectionAt(s);
    if (Math.abs(u) <= cs.halfMain) return 0.066;
    if (Math.abs(u) <= cs.sidewalkOuter + 1.0) {
      if (isInCrossGap(s, 0.2)) return 0.066;
      if (cs.hasControviali) {
        if (Math.abs(u) <= cs.medianOuter) return sidewalk;
        if (Math.abs(u) <= cs.controvialeOuter) return 0.066;
      }
      return sidewalk;
    }
  }

  return null;
}

/** High-precision dynamic toponymy for 1:1 Viale XX Settembre, Corso Italia, and all three squares. */
export function corsoItaliaLocationName(x: number, z: number): string | null {
  const { s, u } = worldToCorso(x, z);
  if (s < CORSO_METRICS.startS || s > CORSO_METRICS.endS + 6) return null;

  const tr = CORSO_PLAZAS.trento;
  if (Math.abs(s - tr.sCenter) <= tr.halfS + 1.5 && u >= tr.uMin - 2 && u <= tr.uMax + 2) {
    return 'Piazza Trento';
  }

  const vg = CORSO_PLAZAS.verga;
  if (Math.abs(s - vg.sCenter) <= vg.halfS + 1.5 && u >= vg.uMin - 2 && u <= vg.uMax + 2) {
    return 'Piazza Giovanni Verga';
  }

  const eu = CORSO_PLAZAS.europa;
  if (Math.abs(s - eu.sCenter) <= eu.halfS + 3.0 && u >= eu.uMin - 3 && u <= eu.uMax + 3) {
    return 'Piazza Europa · Lungomare';
  }

  const outerSW = corsoSidewalkOuterAt(s) + 3.5;
  if (Math.abs(u) <= outerSW) {
    if (s < tr.sCenter - tr.halfS) return 'Viale XX Settembre';
    if (s < eu.sCenter - eu.halfS) return 'Corso Italia';
  }

  return null;
}

/** Master 1:1 polyline waypoints for Viale XX Settembre and Corso Italia. */
export const VIALE_XX_SETTEMBRE_POINTS: [number, number][] = [
  [CORSO_ORIGIN.x, CORSO_ORIGIN.z],
  [corsoPoint(175, 0).x, corsoPoint(175, 0).z],
  [corsoPoint(335, 0).x, corsoPoint(335, 0).z],
  [corsoPoint(500, 0).x, corsoPoint(500, 0).z],
  [corsoPoint(CORSO_METRICS.trentoS, 0).x, corsoPoint(CORSO_METRICS.trentoS, 0).z],
];

export const CORSO_ITALIA_POINTS: [number, number][] = [
  [corsoPoint(CORSO_METRICS.trentoS, 0).x, corsoPoint(CORSO_METRICS.trentoS, 0).z],
  [corsoPoint(CORSO_METRICS.vergaS, 0).x, corsoPoint(CORSO_METRICS.vergaS, 0).z],
  [corsoPoint(1320, 0).x, corsoPoint(1320, 0).z],
  [corsoPoint(1560, 0).x, corsoPoint(1560, 0).z],
  [corsoPoint(1810, 0).x, corsoPoint(1810, 0).z],
  [corsoPoint(CORSO_METRICS.europaS, 0).x, corsoPoint(CORSO_METRICS.europaS, 0).z],
];

export const CORSO_FULL_CORRIDOR_POINTS: [number, number][] = [
  ...VIALE_XX_SETTEMBRE_POINTS,
  ...CORSO_ITALIA_POINTS.slice(1),
];

export const CORSO_ITALIA_LANDMARKS: { name: string; x: number; z: number }[] = [
  { name: 'Viale XX Settembre', ...corsoPoint(335, 0) },
  { name: 'Piazza Trento', ...corsoPoint(CORSO_PLAZAS.trento.sCenter, 14) },
  { name: 'Palazzo di Giustizia · Piazza Verga', ...corsoPoint(CORSO_PLAZAS.verga.sCenter, -36) },
  { name: 'Fontana dei Malavoglia · Piazza Verga', ...corsoPoint(CORSO_PLAZAS.verga.sCenter, +25) },
  { name: 'Corso Italia', ...corsoPoint(1440, 0) },
  { name: 'Metro Italia · Viale Vittorio Veneto', ...corsoPoint(1560, -12) },
  { name: 'Piazza Europa · Lungomare', ...corsoPoint(CORSO_PLAZAS.europa.sCenter, 0) },
  { name: 'Viale Ruggero di Lauria (Lungomare)', ...corsoPoint(CORSO_PLAZAS.europa.sCenter + 45, 0) },
];