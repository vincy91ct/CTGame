import { CATANIA_Z, PAVE_Y, type LayoutAABB } from './duomoEtneaLayout';
import { mulberry32 } from '../utils';

/**
 * Pure Three.js-free spatial geometry for the Viale XX Settembre -> Piazza Trento ->
 * Corso Italia -> Piazza Giovanni Verga -> Piazza Europa coastal boulevard in Catania.
 *
 * Calibrated ~1:2 urban scale matching Via Etnea (Duomo -> Borgo ~970 m):
 * - Real distance Piazza Roma -> Piazza Europa ≈ 1,800 m -> ~898 m in-game.
 * - Real ESE oblique bearing ≈ 8.0° south of due east in the Via-Etnea-North frame.
 * - Authentic square geometry:
 *   * Piazza Trento: continuous N carriageway + rectangular southern shaded park & ring road.
 *   * Piazza Giovanni Verga: symmetric square split by Corso Italia, Palazzo di Giustizia (N),
 *     Fontana dei Malavoglia & Hotel Excelsior (S).
 *   * Piazza Europa: Borghetto Europa terraced gardens opening onto Viale Ruggero di Lauria.
 */

export const CORSO_ORIGIN = {
  x: 0,
  z: CATANIA_Z.vialeReginaMargherita, // -671.0 (Via Etnea / Piazza Roma intersection)
} as const;

/** Real-world slight ESE oblique angle (8.0° south of east) relative to Via Etnea = North (-z). */
export const CORSO_ANGLE_DEG = 8.0;
export const CORSO_ANGLE_RAD = (CORSO_ANGLE_DEG * Math.PI) / 180;

/** Unit tangent pointing ESE along Viale XX Settembre & Corso Italia (+s). */
export const CORSO_TX = Math.cos(CORSO_ANGLE_RAD);
export const CORSO_TZ = Math.sin(CORSO_ANGLE_RAD);

/** Unit lateral normal pointing SSW (+u = south side of boulevard, -u = north side). */
export const CORSO_NX = -CORSO_TZ;
export const CORSO_NZ = CORSO_TX;

/** Convert boulevard coordinates (s along ESE spine, u lateral +south/-north) into world (x, z). */
export function corsoPoint(s: number, u = 0): { x: number; z: number } {
  return {
    x: CORSO_ORIGIN.x + CORSO_TX * s + CORSO_NX * u,
    z: CORSO_ORIGIN.z + CORSO_TZ * s + CORSO_NZ * u,
  };
}

/** Inverse projection from world (x, z) into boulevard coordinates { s, u }. */
export function worldToCorso(x: number, z: number): { s: number; u: number } {
  const dx = x - CORSO_ORIGIN.x;
  const dz = z - CORSO_ORIGIN.z;
  return {
    s: dx * CORSO_TX + dz * CORSO_TZ,
    u: dx * CORSO_NX + dz * CORSO_NZ,
  };
}

export const CORSO_METRICS = {
  /** Start of boulevard right outside Via Etnea eastern curb */
  startS: 5.5,
  /** Transition from Viale XX Settembre to Corso Italia at Piazza Trento (~490 m real -> 245 m) */
  trentoS: 245.0,
  /** Piazza Giovanni Verga along Corso Italia (~816 m real -> 408 m) */
  vergaS: 408.0,
  /** Piazza Europa overlooking the Ionian Sea (~1,800 m real -> 898 m) */
  europaS: 898.0,
  /** End of Piazza Europa coastal terrace before Lungomare / Viale Ruggero di Lauria */
  endS: 937.0,

  /** Viale XX Settembre cross-section: wide 2-lane avenue + generous tree-lined sidewalks */
  xxSettembreRoadW: 9.6,
  xxSettembreSidewalkW: 4.4,

  /** Corso Italia cross-section: 3-lane + bus-lane central carriageway + twin spartitraffico medians + twin controviali + outer sidewalks */
  corsoItaliaRoadW: 11.6,
  corsoItaliaMedianW: 3.2,
  corsoItaliaControvialeW: 5.0,
  corsoItaliaSidewalkW: 3.6,

  /** Lungomare (Viale Ruggero di Lauria) N-S coastal road east of Piazza Europa */
  lungomareX: 944.0,
  lungomareW: 9.0,
  /** Ionian Sea coastline X coordinate (water extends east from here) */
  coastlineX: 952.0,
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
  /** Rectangular urban square: straight N carriageway + large shaded garden & perimeter road on the S side */
  trento: {
    id: 'trento',
    name: 'Piazza Trento',
    sCenter: CORSO_METRICS.trentoS,
    halfS: 26.0,
    uMin: -18.0,
    uMax: 34.0,
  },
  /** Symmetric monumental square split by Corso Italia: Palazzo di Giustizia (N), Fontana dei Malavoglia & Excelsior (S) */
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

/** Real north-south streets intersecting Viale XX Settembre & Corso Italia in authentic West -> East order. */
export const CORSO_CROSS_STREETS: CorsoCrossStreet[] = [
  { s: 36.4,  x: 36.0,  halfGap: 5.5,  width: 5.5, name: "Via Caronda / Via Sant'Euplio" },
  { s: 97.0,  x: 96.0,  halfGap: 6.5,  width: 6.5, name: 'Via Luigi Capuana / Via Conte Ruggero' },
  { s: 171.7, x: 170.0, halfGap: 6.5,  width: 6.5, name: 'Via Guglielmo Oberdan / Via Enrico Pantano' },
  { s: 245.0, x: 242.6, halfGap: 26.5, width: 7.5, name: 'Piazza Trento / Via Vincenzo Giuffrida', isPlaza: true },
  { s: 408.0, x: 404.0, halfGap: 34.5, width: 8.0, name: 'Piazza Giovanni Verga / Via Francesco Crispi', isPlaza: true },
  { s: 530.0, x: 524.8, halfGap: 7.5,  width: 8.0, name: 'Viale della Libertà' },
  { s: 655.0, x: 648.6, halfGap: 8.0,  width: 8.0, name: 'Viale Vittorio Veneto / Metro Italia' },
  { s: 775.0, x: 767.5, halfGap: 8.0,  width: 7.5, name: 'Via Giacomo Leopardi / Via Messina' },
  { s: 898.0, x: 889.3, halfGap: 40.0, width: 9.0, name: 'Piazza Europa / Viale Africa · Lungomare', isPlaza: true },
];

/** Single source of truth for continuous sidewalk & building block spans between cross-streets and plazas. */
export const CORSO_ROAD_SPANS: readonly [number, number][] = [
  [11.0, 30.0],    // Via Etnea -> Via Caronda / Sant'Euplio
  [42.5, 89.5],    // Via Caronda -> Via Capuana
  [104.5, 164.5],  // Via Capuana -> Via Oberdan / Pantano
  [179.0, 217.5],  // Via Oberdan -> Piazza Trento
  [272.5, 372.5],  // Piazza Trento -> Piazza Giovanni Verga
  [443.5, 521.5],  // Piazza Verga -> Viale della Libertà
  [538.5, 646.0],  // Viale della Libertà -> Viale Vittorio Veneto (Metro Italia)
  [664.0, 766.0],  // Metro Italia -> Via Leopardi / Via Messina
  [784.0, 857.5],  // Via Leopardi -> Piazza Europa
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

/** Exact carriageway half-width at longitudinal station s (widens cleanly entering Piazza Trento / Corso Italia). */
export function corsoRoadHalfWidthAt(s: number): number {
  return s < CORSO_PLAZAS.trento.sCenter - CORSO_PLAZAS.trento.halfS
    ? CORSO_METRICS.xxSettembreRoadW * 0.5
    : CORSO_METRICS.corsoItaliaRoadW * 0.5;
}

/** Exact outer sidewalk distance |u| from centerline at longitudinal station s. */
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
  lenS: number; // dimension parallel to boulevard
  depU: number; // dimension perpendicular to boulevard
  height: number;
  paletteIdx: number;
  historic: boolean;
  side: -1 | 1; // -1 = north, +1 = south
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

/** Deterministic roadside & square trees along Viale XX Settembre, Corso Italia & the three squares. */
function buildCorsoTrees(): CorsoTreePlacement[] {
  const rng = mulberry32(20091870); // 20 Settembre 1870 seed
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

  // 1. Continuous mature boulevard tree rows (Viale XX Settembre sidewalks + Corso Italia spartitraffico medians & outer sidewalks)
  const stepS = 13.0;
  for (let s = 15.0; s <= CORSO_PLAZAS.europa.sCenter - CORSO_PLAZAS.europa.halfS - 4.0; s += stepS) {
    if (isInCrossGap(s, 3.2)) continue;
    const cs = corsoCrossSectionAt(s);
    if (cs.hasControviali) {
      // Twin tree-lined spartitraffico medians separating central Corso Italia from N/S controviali
      const medianTreeU = (cs.medianInner + cs.medianOuter) * 0.5;
      pushTree(s, -medianTreeU, 'boulevard', 1.08);
      pushTree(s, +medianTreeU, 'boulevard', 1.08);
    } else {
      const treeU = cs.halfMain + 2.15;
      pushTree(s, -treeU, 'boulevard', 1.02);
      pushTree(s, +treeU, 'boulevard', 1.02);
    }
  }

  // 2. Piazza Trento — lush shade trees inside the rectangular southern garden (clear of central monument & chiosco)
  const tr = CORSO_PLAZAS.trento;
  const trentoGardenTrees: [number, number][] = [
    [-5.5, 12.6], [+5.5, 12.6], [+12.6, 12.6],
    [-12.6, 17.2], [+12.6, 17.2],
    [-11.8, 21.8], [-5.5, 21.8], [+5.5, 21.8], [+12.6, 21.8],
    // North sidewalk accent trees in front of Liberty palazzi
    [-14.0, -11.5], [+14.0, -11.5],
  ];
  for (const [ds, du] of trentoGardenTrees) {
    pushTree(tr.sCenter + ds, du, 'plaza', 1.08);
  }

  // 3. Piazza Giovanni Verga — flanking parterres on N (keeping Palazzo di Giustizia axis open) & 4 parterres around Fontana dei Malavoglia on S
  const vg = CORSO_PLAZAS.verga;
  const vergaSpots: [number, number][] = [
    // North side lateral parterres (flanking the central ceremonial esplanade)
    [-25.5, -16.5], [-19.5, -24.0], [-25.5, -32.0],
    [+25.5, -16.5], [+19.5, -24.0], [+25.5, -32.0],
    // South side 4 landscaped parterres framing Fontana dei Malavoglia at (0, +24.8)
    [-25.5, +16.0], [-18.5, +16.0], [-25.5, +33.0], [-18.5, +33.0],
    [+25.5, +16.0], [+18.5, +16.0], [+25.5, +33.0], [+18.5, +33.0],
  ];
  for (const [ds, du] of vergaSpots) {
    pushTree(vg.sCenter + ds, du, 'plaza', 1.05);
  }

  // 4. Piazza Europa — Mediterranean coastal palms lining the seaside terrace & promenade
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

/** Deterministic palazzi & signature Cataniote civic landmarks lining Viale XX Settembre, Corso Italia & the three squares. */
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
      const count = Math.max(1, Math.round(totalLen / 18.5));
      const raw = Array.from({ length: count }, () => 0.78 + rng() * 0.44);
      const sum = raw.reduce((a, v) => a + v, 0);

      for (let i = 0; i < count; i++) {
        const slotLen = (raw[i] / sum) * totalLen;
        const lenS = Math.max(9.0, slotLen - 0.8);
        const depU = isXX ? 14.0 + rng() * 2.5 : 15.0 + rng() * 3.0;
        const sCenter = cur + slotLen * 0.5;
        cur += slotLen;

        const uCenter = side * (setback + depU * 0.5);
        const pt = corsoPoint(sCenter, uCenter);
        const height = isXX
          ? 13.0 + rng() * 4.5   // 4-5 story Liberty/late-19th c. Viale XX Settembre palazzi
          : 15.6 + rng() * 6.8;  // 5-7 story stately Corso Italia modernist palazzi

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

  // Piazza Trento: Liberty north front (Palazzo della Società Elettrica + NH Catania Centro) & south palazzi behind garden
  pushBackdrop(CORSO_PLAZAS.trento.sCenter - 15.5, -26.5, 20.0, 14.5, 16.5, -1, 'palazzo', 0, true, 'societa_elettrica');
  pushBackdrop(CORSO_PLAZAS.trento.sCenter + 15.5, -26.5, 20.0, 14.5, 18.0, -1, 'palazzo', 2, true, 'nh_hotel');
  pushBackdrop(CORSO_PLAZAS.trento.sCenter - 15.5, +42.5, 20.0, 14.0, 15.8, +1, 'palazzo', 7, true);
  pushBackdrop(CORSO_PLAZAS.trento.sCenter + 15.5, +42.5, 20.0, 14.0, 16.2, +1, 'palazzo', 1, false);

  // Piazza Giovanni Verga: Palazzo di Giustizia (Tribunale di Catania) on North, Grand Hotel Excelsior on South
  pushBackdrop(CORSO_PLAZAS.verga.sCenter, -54.0, 58.0, 17.0, 21.5, -1, 'civic', 7, false, 'tribunale');
  pushBackdrop(CORSO_PLAZAS.verga.sCenter, +53.5, 52.0, 15.0, 19.2, +1, 'civic', 4, false, 'excelsior');

  // Piazza Europa: Borghetto Europa north backdrop & southern waterfront apartments
  pushBackdrop(CORSO_PLAZAS.europa.sCenter - 12.0, -47.5, 34.0, 14.0, 16.5, -1, 'palazzo', 1, false);
  pushBackdrop(CORSO_PLAZAS.europa.sCenter + 18.0, -47.5, 22.0, 14.0, 15.5, -1, 'palazzo', 7, false);
  pushBackdrop(CORSO_PLAZAS.europa.sCenter - 14.0, +46.0, 32.0, 14.5, 17.8, +1, 'palazzo', 0, false);

  return list;
}

export const CORSO_TREES: CorsoTreePlacement[] = buildCorsoTrees();
export const CORSO_BUILDINGS: CorsoBuildingPlacement[] = buildCorsoBuildings();

/**
 * Generates conservative axis-aligned sub-AABBs inscribed cleanly inside a rotated
 * boulevard palazzo so pedestrians, vehicles, and camera collision match the 8° oblique
 * facade accurately without ever intruding onto the sidewalks.
 */
export function orientedBuildingSubAABBs(b: CorsoBuildingPlacement): LayoutAABB[] {
  const count = b.lenS >= 42 ? 5 : b.lenS >= 28 ? 4 : b.lenS >= 16 ? 3 : 2;
  const subLen = b.lenS / count;
  const halfS = Math.max(1.2, subLen * 0.5 - Math.abs(CORSO_TZ) * b.depU * 0.14);
  const halfU = Math.max(2.0, b.depU * 0.5 - Math.abs(CORSO_TZ) * subLen * 0.52);
  const out: LayoutAABB[] = [];
  for (let i = 0; i < count; i++) {
    const ds = -b.lenS * 0.5 + (i + 0.5) * subLen;
    const pt = corsoPoint(b.s + ds, b.u);
    out.push({
      minX: pt.x - halfS,
      maxX: pt.x + halfS,
      minZ: pt.z - halfU,
      maxZ: pt.z + halfU,
    });
  }
  return out;
}

/** True if (x, z) lies inside the drivable carriageway (or Corso Italia controviali) of Viale XX Settembre, Piazza Trento ring, Corso Italia, or Piazza Europa. */
export function isPointOnCorsoItaliaRoad(x: number, z: number, extraMargin = 0): boolean {
  const { s, u } = worldToCorso(x, z);
  if (s < CORSO_METRICS.startS - extraMargin || s > CORSO_METRICS.endS + extraMargin) {
    return false;
  }

  // 1. Continuous main carriageway (Viale XX Settembre -> Piazza Trento North -> Corso Italia)
  const cs = corsoCrossSectionAt(s);
  if (s <= CORSO_PLAZAS.europa.sCenter + 24.0 && Math.abs(u) <= cs.halfMain + extraMargin) {
    return true;
  }

  // 1b. Twin Corso Italia controviali (parallel N/S service roads) + cross-street openings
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

  // 2. Piazza Trento perimeter ring roadway wrapping around the rectangular southern garden + Via Giuffrida N arm
  const tr = CORSO_PLAZAS.trento;
  const dsTr = s - tr.sCenter;
  if (Math.abs(dsTr) <= tr.halfS + extraMargin && u >= tr.uMin - extraMargin && u <= tr.uMax + extraMargin) {
    // North arm (Via Vincenzo Giuffrida)
    if (u < 0 && Math.abs(dsTr) <= TRENTO_GARDEN.northRoadHalfW + extraMargin) return true;
    // South perimeter ring (inside outer ring, outside rectangular garden)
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

  // 3. Piazza Europa coastal junction connecting Corso Italia into Lungomare
  const eu = CORSO_PLAZAS.europa;
  if (s >= eu.sCenter - 32 && s <= eu.sCenter + 26 && Math.abs(u) <= 13.5 + extraMargin) {
    return true;
  }

  return false;
}

/**
 * True if an axis-aligned rectangle (cx, cz, w, d) intersects the Viale XX Settembre /
 * Corso Italia boulevard, its flanking oriented palazzi envelope, or any of the three squares.
 * Used by City.ts to prevent legacy grid blocks/buildings from clipping the oblique corridor.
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

  // Quick world-space AABB reject covering s ∈ [0, 960], u ∈ [-70, +70]
  if (cx + hw < CORSO_METRICS.startS - 2 || cx - hw > CORSO_METRICS.coastlineX + 10) return false;
  if (cz + hd < -755 || cz - hd > -455) return false;

  const sampleXs = [cx - hw, cx, cx + hw];
  const sampleZs = [cz - hd, cz, cz + hd];

  for (let ix = 0; ix < sampleXs.length; ix++) {
    for (let iz = 0; iz < sampleZs.length; iz++) {
      const { s, u } = worldToCorso(sampleXs[ix], sampleZs[iz]);
      if (s < CORSO_METRICS.startS - 1.5 || s > CORSO_METRICS.endS + 16) continue;

      const envHalfU = s < CORSO_METRICS.trentoS ? 28.5 : 39.5;
      if (Math.abs(u) <= envHalfU) return true;

      // Piazza Trento rectangular square + north/south palazzi
      const tr = CORSO_PLAZAS.trento;
      if (Math.abs(s - tr.sCenter) <= tr.halfS + 5 && u >= -38 && u <= 53) return true;

      // Piazza Giovanni Verga + Palazzo di Giustizia (N) + Hotel Excelsior (S)
      const vg = CORSO_PLAZAS.verga;
      if (Math.abs(s - vg.sCenter) <= vg.halfS + 6 && u >= -66 && u <= 65) return true;

      // Piazza Europa + Borghetto Europa coastal terrace
      const eu = CORSO_PLAZAS.europa;
      if (Math.abs(s - eu.sCenter) <= eu.halfS + 8 && u >= -57 && u <= 56) return true;
    }
  }
  return false;
}

/**
 * Exact walkable & drivable ground elevation across Viale XX Settembre, Corso Italia,
 * Piazza Trento, Piazza Giovanni Verga, and Piazza Europa.
 */
export function corsoItaliaGroundHeight(x: number, z: number, sidewalk: number): number | null {
  const { s, u } = worldToCorso(x, z);
  if (s < CORSO_METRICS.startS || s > CORSO_METRICS.endS + 20) return null;

  // Lungomare coastal roadway east of Piazza Europa
  if (Math.abs(x - CORSO_METRICS.lungomareX) <= CORSO_METRICS.lungomareW * 0.5 + 0.5 && z >= -1255 && z <= -180) {
    return 0.055;
  }

  // 1. Piazza Trento (straight N carriageway + raised rectangular S garden + perimeter ring road)
  const tr = CORSO_PLAZAS.trento;
  if (Math.abs(s - tr.sCenter) <= tr.halfS && u >= tr.uMin && u <= tr.uMax) {
    const ds = s - tr.sCenter;
    const halfR = corsoRoadHalfWidthAt(s);
    if (Math.abs(u) <= halfR) return 0.066;
    if (u < 0 && Math.abs(ds) <= TRENTO_GARDEN.northRoadHalfW) return 0.066;
    if (Math.abs(ds) <= TRENTO_GARDEN.halfS && u >= TRENTO_GARDEN.uNorth && u <= TRENTO_GARDEN.uSouth) {
      return PAVE_Y + 0.14; // raised planted rectangular garden of Piazza Trento
    }
    if (u > halfR && u <= TRENTO_GARDEN.ringOuterU && Math.abs(ds) <= TRENTO_GARDEN.ringOuterS) {
      return 0.066; // perimeter service roadway around the garden
    }
    return PAVE_Y;
  }

  // 2. Piazza Giovanni Verga (symmetric N & S plazas split cleanly by Corso Italia)
  const vg = CORSO_PLAZAS.verga;
  if (Math.abs(s - vg.sCenter) <= vg.halfS && u >= vg.uMin && u <= vg.uMax) {
    if (Math.abs(u) <= corsoRoadHalfWidthAt(s)) return 0.066;
    return PAVE_Y;
  }

  // 3. Piazza Europa (terraced coastal square overlooking the Ionian Sea)
  const eu = CORSO_PLAZAS.europa;
  if (Math.abs(s - eu.sCenter) <= eu.halfS && u >= eu.uMin && u <= eu.uMax) {
    if (s <= eu.sCenter + 22 && Math.abs(u) <= 13.0) return 0.066;
    return PAVE_Y;
  }

  // 4. Viale XX Settembre & Corso Italia carriageway, spartitraffico medians, controviali & outer sidewalks
  if (s <= eu.sCenter - eu.halfS) {
    const cs = corsoCrossSectionAt(s);
    if (Math.abs(u) <= cs.halfMain) return 0.066;
    if (Math.abs(u) <= cs.sidewalkOuter + 1.0) {
      if (isInCrossGap(s, 0.2)) return 0.066;
      if (cs.hasControviali) {
        if (Math.abs(u) <= cs.medianOuter) return sidewalk; // raised tree-lined spartitraffico
        if (Math.abs(u) <= cs.controvialeOuter) return 0.066; // drivable north/south controviale
      }
      return sidewalk;
    }
  }

  return null;
}

/** High-precision dynamic toponymy for Viale XX Settembre, Corso Italia, and all three squares. */
export function corsoItaliaLocationName(x: number, z: number): string | null {
  if (Math.abs(x - CORSO_METRICS.lungomareX) <= CORSO_METRICS.lungomareW * 0.5 + 3.0 && z >= -1255 && z <= -180) {
    return 'Viale Ruggero di Lauria (Lungomare)';
  }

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

/** Master polyline waypoints for Viale XX Settembre and Corso Italia (for traffic, minimap & road tests). */
export const VIALE_XX_SETTEMBRE_POINTS: [number, number][] = [
  [0, CORSO_ORIGIN.z],
  [corsoPoint(97, 0).x, corsoPoint(97, 0).z],
  [corsoPoint(172, 0).x, corsoPoint(172, 0).z],
  [corsoPoint(CORSO_METRICS.trentoS, 0).x, corsoPoint(CORSO_METRICS.trentoS, 0).z],
];

export const CORSO_ITALIA_POINTS: [number, number][] = [
  [corsoPoint(CORSO_METRICS.trentoS, 0).x, corsoPoint(CORSO_METRICS.trentoS, 0).z],
  [corsoPoint(CORSO_METRICS.vergaS, 0).x, corsoPoint(CORSO_METRICS.vergaS, 0).z],
  [corsoPoint(530, 0).x, corsoPoint(530, 0).z],
  [corsoPoint(655, 0).x, corsoPoint(655, 0).z],
  [corsoPoint(775, 0).x, corsoPoint(775, 0).z],
  [corsoPoint(CORSO_METRICS.europaS, 0).x, corsoPoint(CORSO_METRICS.europaS, 0).z],
];

export const CORSO_FULL_CORRIDOR_POINTS: [number, number][] = [
  ...VIALE_XX_SETTEMBRE_POINTS,
  ...CORSO_ITALIA_POINTS.slice(1),
];

export const CORSO_ITALIA_LANDMARKS: { name: string; x: number; z: number }[] = [
  { name: 'Viale XX Settembre', ...corsoPoint(122, 0) },
  { name: 'Piazza Trento', ...corsoPoint(CORSO_PLAZAS.trento.sCenter, 14) },
  { name: 'Palazzo di Giustizia · Piazza Verga', ...corsoPoint(CORSO_PLAZAS.verga.sCenter, -36) },
  { name: 'Fontana dei Malavoglia · Piazza Verga', ...corsoPoint(CORSO_PLAZAS.verga.sCenter, +25) },
  { name: 'Corso Italia', ...corsoPoint(590, 0) },
  { name: 'Metro Italia · Viale Vittorio Veneto', ...corsoPoint(655, -12) },
  { name: 'Piazza Europa · Lungomare', ...corsoPoint(CORSO_PLAZAS.europa.sCenter, 0) },
  { name: 'Viale Ruggero di Lauria (Lungomare)', x: CORSO_METRICS.lungomareX, z: corsoPoint(CORSO_PLAZAS.europa.sCenter, 0).z },
];