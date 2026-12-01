import type { CityBlock } from '../City';
import { clamp } from '../../utils';
import { CATANIA_Z, PAVE_Y, VIA_ETNEA_HALF_W } from '../duomoEtneaLayout';

export type Span = [number, number];

export interface StreetNS {
  x: number;
  w: number;
  name: string;
  spans?: Span[];
}

export interface StreetEW {
  z: number;
  w: number;
  name: string;
  xs?: Span[];
}

/** Shift from original Villa Bellini center (-390.0) to calibrated ~1:2 center (-626.0). */
export const VILLA_Z_OFFSET = CATANIA_Z.villaBelliniCenter - (-390.0); // -236.0
const VZ = VILLA_Z_OFFSET;

/** Exact Villa Bellini, Via Sant'Euplio underpass & Piazza Roma spatial constants (calibrated ~1:2 Via Etnea scale). */
export const VILLA_BELLINI_LAYOUT = {
  /** Main Giardino Bellini block footprint: x ∈ [-73.0, -5.5], z ∈ [-668.0, -584.0] */
  minX: -73.0,
  maxX: -5.5,
  minZ: -432.0 + VZ, // -668.0
  maxZ: -348.0 + VZ, // -584.0
  cz: CATANIA_Z.villaBelliniCenter, // -626.0

  /** Via Sant'Euplio passing directly underneath Villa Bellini's monumental bridge */
  santEuplio: {
    x: -18.5,
    w: 8.0,
    minX: -22.5,
    maxX: -14.5,
    tunnelMinZ: -416.0 + VZ, // -652.0
    tunnelMaxZ: -364.0 + VZ, // -600.0
    spanMinZ: -674.0,
    spanMaxZ: -448.0,
    roadY: 0.045,
    ceilingY: 4.95,
    bridgeDeckY: 5.35,
  },

  /** Main Via Etnea monumental staircase climbing from x = -5.5 up to bridge deck at x = -14.5 */
  etneaStair: {
    minX: -14.5,
    maxX: -6.2,
    minZ: -402.0 + VZ, // -638.0
    maxZ: -378.0 + VZ, // -614.0
  },

  /** Second entrance (Ingresso Nord) from Piazza Roma across Viale Regina Margherita */
  piazzaRomaGate: {
    cx: -37.5,
    minX: -46.0,
    maxX: -29.0,
    minZ: -432.0 + VZ, // -668.0
    maxZ: -415.0 + VZ, // -651.0
  },

  /** Western entrance from Via Salvatore Tomaselli leading to Viale degli Uomini Illustri */
  tomaselliGate: {
    minX: -73.0,
    maxX: -63.0,
    minZ: -398.0 + VZ, // -634.0
    maxZ: -382.0 + VZ, // -618.0
  },

  /** Piazza Roma urban square directly north of Villa Bellini's second entrance */
  piazzaRoma: {
    minX: -52.0,
    maxX: -5.5,
    minZ: -713.0,
    maxZ: -674.25,
    cx: -28.75,
    cz: CATANIA_Z.piazzaRomaCenter, // -693.625
    fountainX: -31.5,
    fountainZ: CATANIA_Z.piazzaRomaCenter,
  },

  /** Iconic interior landmarks */
  vascaCigni: { x: -29.5, z: -390.0 + VZ },
  orologioFloreale: { x: -38.8, z: -390.0 + VZ },
  bustoBellini: { x: -33.5, z: -376.5 + VZ },
  collinaSud: { x: -48.5, z: -367.5 + VZ, peakLift: 1.95 }, // Chiosco della Musica (1879)
  collinaNord: { x: -48.5, z: -412.5 + VZ, peakLift: 1.75 }, // Collina del Salvatore Belvedere
  piazzaleCentrale: { x: -50.0, z: -390.0 + VZ },
  vialeUominiIllustriX: -63.5,
} as const;

export const VILLA_BELLINI_CENTER = {
  x: -39.25,
  z: VILLA_BELLINI_LAYOUT.cz,
};

export const VILLA_BELLINI_NS_STREETS: StreetNS[] = [
  {
    x: VILLA_BELLINI_LAYOUT.santEuplio.x,
    w: VILLA_BELLINI_LAYOUT.santEuplio.w,
    name: "Via Sant'Euplio",
    spans: [[VILLA_BELLINI_LAYOUT.santEuplio.spanMinZ, VILLA_BELLINI_LAYOUT.santEuplio.spanMaxZ]],
  },
  {
    x: -76.0,
    w: 6.0,
    name: 'Via Salvatore Tomaselli',
    spans: [[-674.0, -448.0]],
  },
  {
    x: 36.0,
    w: 4.5,
    name: 'Via Umberto I (traversa est)',
    spans: [[-674.0, -471.0]],
  },
];

export const VILLA_BELLINI_EW_STREETS: StreetEW[] = [
  { z: CATANIA_Z.viaNeve, w: 6.0, name: 'Via Neve / Via Gemmellaro', xs: [[-100, 100]] },
  { z: CATANIA_Z.viaTeocrito, w: 6.0, name: 'Via Teocrito / Via San Michele Nord', xs: [[-100, 100]] },
  { z: CATANIA_Z.viaPaciniUmberto, w: 6.0, name: 'Via Pacini', xs: [[-100, -5.5]] },
  { z: CATANIA_Z.viaPaciniUmberto, w: 6.0, name: 'Via Umberto I', xs: [[5.5, 100]] },
  { z: CATANIA_Z.vialeReginaMargherita, w: 6.5, name: 'Viale Regina Margherita (Piazza Roma)', xs: [[-100, 0]] },
];

const eastEtneaW = 33.75 - VIA_ETNEA_HALF_W; // 28.25 -> spans [+5.5, +33.75]
const eastEtneaX = VIA_ETNEA_HALF_W + eastEtneaW / 2; // 19.625

export const VILLA_BELLINI_BLOCKS: CityBlock[] = [
  // Fascia Intermedia 1 tra Palazzo del Toscano (z=-471) e Via Teocrito (z=-522) — Palazzi generici Via Etnea
  { x: -89.5, z: -499.5, w: 21.0, d: 45.0, type: 'buildings', name: 'Via Tomaselli Sud' },
  { x: -47.75, z: -499.5, w: 50.5, d: 45.0, type: 'historic-buildings', style: 'lots', name: "Palazzi Via Sant'Euplio Sud" },
  { x: -10.0, z: -499.5, w: 9.0, d: 45.0, type: 'historic-buildings', style: 'lots', name: 'Palazzi Via Etnea · Neve Ovest' },
  { x: eastEtneaX, z: -499.5, w: eastEtneaW, d: 45.0, type: 'historic-buildings', style: 'lots', name: 'Palazzi Via Etnea · Gemmellaro Est' },
  { x: 69.125, z: -499.5, w: 61.75, d: 45.0, type: 'buildings', name: 'Quartiere San Michele / Teocrito' },

  // Fascia Intermedia 2 tra Via Teocrito (z=-528) e Via Pacini / Via Umberto I (z=-578)
  { x: -89.5, z: -553.0, w: 21.0, d: 50.0, type: 'buildings', name: 'Via Salvatore Tomaselli / Cibali Sud' },
  { x: -47.75, z: -553.0, w: 50.5, d: 50.0, type: 'historic-buildings', style: 'lots', name: "Via Pacini / Via Sant'Euplio" },
  { x: -10.0, z: -553.0, w: 9.0, d: 50.0, type: 'historic-buildings', style: 'lots', name: "Palazzi Via Etnea / Sant'Euplio" },
  { x: eastEtneaX, z: -553.0, w: eastEtneaW, d: 50.0, type: 'historic-buildings', style: 'lots', name: 'Palazzi Via Etnea Est' },
  { x: 69.125, z: -553.0, w: 61.75, d: 50.0, type: 'buildings', name: 'Quartiere Umberto Sud' },

  // Fascia Villa Bellini tra Via Pacini / Via Umberto I (z=-584) e Viale Regina Margherita / Viale XX Settembre
  { x: -89.5, z: CATANIA_Z.villaBelliniCenter, w: 21.0, d: 84, type: 'buildings', name: 'Via Salvatore Tomaselli Ovest' },
  { x: -39.25, z: CATANIA_Z.villaBelliniCenter, w: 67.5, d: 84, type: 'park', style: 'bare', name: 'Giardino Bellini (Villa Bellini)' },
  // East of Via Etnea: north edge sits cleanly south of oblique Viale XX Settembre & its southern generic palazzi
  { x: eastEtneaX, z: -611.0, w: eastEtneaW, d: 54, type: 'historic-buildings', style: 'lots', name: 'Via Etnea / Villa Bellini Est' },
  { x: 69.125, z: -608.0, w: 61.75, d: 48, type: 'buildings', name: 'Quartiere Umberto Nord' },
];

export const VILLA_BELLINI_LANDMARKS: { name: string; x: number; z: number }[] = [
  { name: 'Villa Bellini (Ingresso Via Etnea)', x: -8.0, z: VILLA_BELLINI_LAYOUT.cz },
  { name: "Sottopasso Via Sant'Euplio", x: -18.5, z: VILLA_BELLINI_LAYOUT.cz },
  { name: 'Vasca dei Cigni · Villa Bellini', x: VILLA_BELLINI_LAYOUT.vascaCigni.x, z: VILLA_BELLINI_LAYOUT.vascaCigni.z },
  { name: 'Orologio Floreale · Villa Bellini', x: VILLA_BELLINI_LAYOUT.orologioFloreale.x, z: VILLA_BELLINI_LAYOUT.orologioFloreale.z },
  { name: 'Chiosco della Musica · Collina Sud', x: VILLA_BELLINI_LAYOUT.collinaSud.x, z: VILLA_BELLINI_LAYOUT.collinaSud.z },
  { name: 'Collina del Salvatore · Belvedere Nord', x: VILLA_BELLINI_LAYOUT.collinaNord.x, z: VILLA_BELLINI_LAYOUT.collinaNord.z },
  { name: 'Piazza Roma (Ingresso Nord Villa Bellini)', x: VILLA_BELLINI_LAYOUT.piazzaRoma.fountainX, z: VILLA_BELLINI_LAYOUT.piazzaRoma.fountainZ },
  { name: 'Via Umberto I', x: 20.0, z: CATANIA_Z.viaPaciniUmberto },
  { name: 'Viale Regina Margherita', x: -35.0, z: CATANIA_Z.vialeReginaMargherita },
];

function smooth01(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

/** True when (x, z) lies inside the Via Sant'Euplio drivable asphalt corridor passing under Villa Bellini. */
export function isInViaSantEuplioRoadway(x: number, z: number): boolean {
  const se = VILLA_BELLINI_LAYOUT.santEuplio;
  return x >= se.minX && x <= se.maxX && z >= se.spanMinZ && z <= se.spanMaxZ;
}

/**
 * Pure two-level walkable & drivable ground height across Giardino Bellini,
 * Via Sant'Euplio underpass/overpass bridge, twin hills, and Piazza Roma.
 */
export function villaBelliniGroundHeight(
  x: number,
  z: number,
  sidewalk: number,
  currentY?: number,
): number | null {
  const L = VILLA_BELLINI_LAYOUT;
  const se = L.santEuplio;
  const pr = L.piazzaRoma;

  // 1. Piazza Roma north of Viale Regina Margherita
  if (x >= pr.minX && x <= pr.maxX && z >= pr.minZ && z <= pr.maxZ) {
    const dFount = Math.hypot(x - pr.fountainX, z - pr.fountainZ);
    if (dFount < 8.5) {
      return PAVE_Y + 0.16; // raised central garden ring
    }
    return PAVE_Y;
  }

  // Outside Villa Bellini park footprint
  if (x < L.minX || x > L.maxX || z < L.minZ || z > L.maxZ) return null;

  // 2. Via Sant'Euplio underpass corridor (two-level: road below at 0.045m, monumental bridge above at 5.35m)
  if (x >= se.minX && x <= se.maxX) {
    const onBridgeZ = z >= se.tunnelMinZ && z <= se.tunnelMaxZ;
    if (onBridgeZ && currentY !== undefined && currentY >= 2.4) {
      return se.bridgeDeckY;
    }
    return se.roadY;
  }

  // 3. East entrance strip between Via Etnea (-5.5) and Via Sant'Euplio (-14.5)
  if (x > se.maxX && x <= L.maxX) {
    if (z >= L.etneaStair.minZ && z <= L.etneaStair.maxZ) {
      const t = clamp((L.etneaStair.maxX - x) / (L.etneaStair.maxX - L.etneaStair.minX), 0, 1);
      return sidewalk + (se.bridgeDeckY - sidewalk) * t;
    }
    if (z >= se.tunnelMinZ && z <= se.tunnelMaxZ) {
      const t = smooth01((-6.5 - x) / (-6.5 - se.maxX));
      return sidewalk + (se.bridgeDeckY - sidewalk) * t;
    }
    return sidewalk;
  }

  // 4. Main elevated Villa Bellini park interior (west of Via Sant'Euplio: x ∈ [-73.0, -22.5])
  const terraceY = se.bridgeDeckY;

  if (z <= L.piazzaRomaGate.maxZ && x >= L.piazzaRomaGate.minX && x <= L.piazzaRomaGate.maxX) {
    const t = clamp((z - L.piazzaRomaGate.minZ) / (L.piazzaRomaGate.maxZ - L.piazzaRomaGate.minZ), 0, 1);
    return sidewalk + (terraceY - sidewalk) * t;
  }

  if (x <= L.tomaselliGate.maxX && z >= L.tomaselliGate.minZ && z <= L.tomaselliGate.maxZ) {
    const t = clamp((x - L.tomaselliGate.minX) / (L.tomaselliGate.maxX - L.tomaselliGate.minX), 0, 1);
    return sidewalk + (terraceY - sidewalk) * t;
  }

  if (z < L.minZ + 1.5 || z > L.maxZ - 1.5 || x < L.minX + 1.5) {
    return sidewalk;
  }

  const dSud = Math.hypot((x - L.collinaSud.x) / 14.5, (z - L.collinaSud.z) / 15.0);
  const sudLift = L.collinaSud.peakLift * smooth01(1 - dSud);

  const dChiosco = Math.hypot(x - L.collinaSud.x, z - L.collinaSud.z);
  const chioscoPodium = dChiosco < 5.6 ? 0.65 * smooth01((5.6 - dChiosco) / 1.0) : 0;

  const dNord = Math.hypot((x - L.collinaNord.x) / 14.5, (z - L.collinaNord.z) / 15.0);
  const nordLift = L.collinaNord.peakLift * smooth01(1 - dNord);

  const dClock = Math.hypot((x - L.orologioFloreale.x) / 6.0, (z - L.orologioFloreale.z) / 6.5);
  const clockLift = 0.55 * smooth01(1 - dClock);

  return terraceY + Math.max(sudLift + chioscoPodium, nordLift, clockLift);
}

/** High-precision sub-zone & level-aware location resolver for Villa Bellini, Via Sant'Euplio & Piazza Roma. */
export function villaBelliniLocationName(x: number, z: number, currentY?: number): string | null {
  const L = VILLA_BELLINI_LAYOUT;
  const se = L.santEuplio;
  const pr = L.piazzaRoma;

  if (x >= pr.minX && x <= pr.maxX && z >= pr.minZ && z <= pr.maxZ) {
    return 'Piazza Roma · Ingresso Nord Villa Bellini';
  }

  if (x >= se.minX && x <= se.maxX && z >= L.minZ && z <= L.maxZ) {
    const onBridgeZ = z >= se.tunnelMinZ && z <= se.tunnelMaxZ;
    if (onBridgeZ && currentY !== undefined && currentY >= 2.4) {
      return 'Cavalcavia Monumentale · Giardino Bellini';
    }
    if (onBridgeZ) {
      return "Sottopasso Via Sant'Euplio · Villa Bellini";
    }
    return "Via Sant'Euplio";
  }

  if (x < L.minX || x > L.maxX || z < L.minZ || z > L.maxZ) return null;

  if (z <= L.piazzaRomaGate.maxZ + 1.0 && x >= L.piazzaRomaGate.minX && x <= L.piazzaRomaGate.maxX) {
    return 'Ingresso Piazza Roma · Giardino Bellini';
  }
  if (x > se.maxX && z >= L.etneaStair.minZ - 2 && z <= L.etneaStair.maxZ + 2) {
    return 'Scalinata Monumentale (Via Etnea) · Giardino Bellini';
  }
  if (Math.hypot(x - L.collinaSud.x, z - L.collinaSud.z) <= 6.2) {
    return 'Chiosco della Musica · Collina Sud (Villa Bellini)';
  }
  if (Math.hypot(x - L.collinaNord.x, z - L.collinaNord.z) <= 7.0) {
    return 'Collina del Salvatore · Belvedere Nord (Villa Bellini)';
  }
  if (Math.hypot(x - L.orologioFloreale.x, z - L.orologioFloreale.z) <= 5.2) {
    return 'Orologio Floreale · Giardino Bellini';
  }
  if (Math.hypot(x - L.vascaCigni.x, z - L.vascaCigni.z) <= 6.5) {
    return 'Vasca dei Cigni · Giardino Bellini';
  }
  if (x <= -58.5 && z >= L.minZ + 6 && z <= L.maxZ - 6) {
    return 'Viale degli Uomini Illustri · Giardino Bellini';
  }
  return 'Giardino Bellini (Villa Bellini)';
}
