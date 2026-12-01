import type { CityBlock } from '../City';
import { clamp } from '../../utils';
import {
  CATANIA_Z,
  PAVE_Y,
  VIA_ETNEA_HALF_W,
  etneaLocalToWorld,
  etneaWorldToLocal,
} from '../duomoEtneaLayout';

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

/** Shift from original Villa Bellini center (-390.0) to exact 1:1 center (-1300.0). */
export const VILLA_Z_OFFSET = CATANIA_Z.villaBelliniCenter - (-390.0); // -910.0
const VZ = VILLA_Z_OFFSET;

/** Exact Villa Bellini, Via Sant'Euplio underpass & Piazza Roma spatial constants (1:1 Via Etnea corridor local frame). */
export const VILLA_BELLINI_LAYOUT = {
  /** Main Giardino Bellini block footprint: x ∈ [-73.0, -5.5], z ∈ [-1342.0, -1258.0] */
  minX: -73.0,
  maxX: -5.5,
  minZ: -432.0 + VZ, // -1342.0
  maxZ: -348.0 + VZ, // -1258.0
  cz: CATANIA_Z.villaBelliniCenter, // -1300.0

  /** Via Sant'Euplio passing directly underneath Villa Bellini's monumental bridge */
  santEuplio: {
    x: -18.5,
    w: 8.0,
    minX: -22.5,
    maxX: -14.5,
    tunnelMinZ: -416.0 + VZ, // -1326.0
    tunnelMaxZ: -364.0 + VZ, // -1274.0
    spanMinZ: CATANIA_Z.vialeReginaMargherita - 3.0, // -1348.0
    spanMaxZ: CATANIA_Z.piazzaStesicoro - 23.0,      // -663.0
    roadY: 0.045,
    ceilingY: 4.95,
    bridgeDeckY: 5.35,
  },

  /** Main Via Etnea monumental staircase climbing from x = -5.5 up to bridge deck at x = -14.5 */
  etneaStair: {
    minX: -14.5,
    maxX: -6.2,
    minZ: -402.0 + VZ, // -1312.0
    maxZ: -378.0 + VZ, // -1288.0
  },

  /** Second entrance (Ingresso Nord) from Piazza Roma across Viale Regina Margherita */
  piazzaRomaGate: {
    cx: -37.5,
    minX: -46.0,
    maxX: -29.0,
    minZ: -432.0 + VZ, // -1342.0
    maxZ: -415.0 + VZ, // -1325.0
  },

  /** Western entrance from Via Salvatore Tomaselli leading to Viale degli Uomini Illustri */
  tomaselliGate: {
    minX: -73.0,
    maxX: -63.0,
    minZ: -398.0 + VZ, // -1308.0
    maxZ: -382.0 + VZ, // -1292.0
  },

  /** Piazza Roma urban square directly north of Villa Bellini's second entrance */
  piazzaRoma: {
    minX: -52.0,
    maxX: -5.5,
    minZ: CATANIA_Z.viaUghetti + 3.0,               // -1387.0
    maxZ: CATANIA_Z.vialeReginaMargherita - 3.25,   // -1348.25
    cx: -28.75,
    cz: CATANIA_Z.piazzaRomaCenter,                 // -1367.625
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
    spans: [[CATANIA_Z.vialeReginaMargherita - 3.0, CATANIA_Z.piazzaStesicoro - 23.0]],
  },
  {
    x: 36.0,
    w: 4.5,
    name: 'Via Umberto I (traversa est)',
    spans: [[CATANIA_Z.vialeReginaMargherita - 3.0, CATANIA_Z.viaNeve + 3.0]],
  },
];

export const VILLA_BELLINI_EW_STREETS: StreetEW[] = [
  { z: CATANIA_Z.viaNeve, w: 6.0, name: 'Via Neve / Via Gemmellaro Sud', xs: [[-100, 100]] },
  { z: CATANIA_Z.viaGemmellaro, w: 6.0, name: 'Via Gemmellaro / Via San Michele', xs: [[-100, 100]] },
  { z: CATANIA_Z.viaTeocrito, w: 6.0, name: 'Via Teocrito / Via San Michele Nord', xs: [[-100, 100]] },
  { z: CATANIA_Z.viaPaciniUmberto, w: 6.0, name: 'Via Pacini', xs: [[-100, -5.5]] },
  { z: CATANIA_Z.viaPaciniUmberto, w: 6.0, name: 'Via Umberto I', xs: [[5.5, 100]] },
  { z: CATANIA_Z.viaSanMicheleNord, w: 6.0, name: 'Via Costanzo / Via Sant’Euplio Nord', xs: [[-100, -79], [5.5, 100]] },
  { z: CATANIA_Z.viaCarondaSud, w: 6.0, name: 'Via Caronda Sud / Via Cimarosa', xs: [[-100, -79], [5.5, 100]] },
  { z: CATANIA_Z.viaUmbertoSud, w: 6.0, name: 'Via Umberto Nord / Via Montesano', xs: [[-100, -79], [5.5, 100]] },
  { z: CATANIA_Z.vialeReginaMargherita, w: 6.5, name: 'Viale Regina Margherita (Piazza Roma)', xs: [[-100, 0]] },
];

const eastEtneaW = 33.75 - VIA_ETNEA_HALF_W; // 28.25 -> spans [+5.5, +33.75]
const eastEtneaX = VIA_ETNEA_HALF_W + eastEtneaW / 2; // 19.625

function makeEtneaRowBlocks(zMin: number, zMax: number, tag: string): CityBlock[] {
  const cz = (zMin + zMax) * 0.5;
  const d = zMax - zMin;
  return [
    { x: -89.5, z: cz, w: 21.0, d, type: 'buildings', name: `Via Tomaselli · ${tag}` },
    { x: -47.75, z: cz, w: 50.5, d, type: 'historic-buildings', style: 'lots', name: `Palazzi Via Sant'Euplio · ${tag}` },
    { x: -10.0, z: cz, w: 9.0, d, type: 'historic-buildings', style: 'lots', name: `Palazzi Via Etnea Ovest · ${tag}` },
    { x: eastEtneaX, z: cz, w: eastEtneaW, d, type: 'historic-buildings', style: 'lots', name: `Palazzi Via Etnea Est · ${tag}` },
    { x: 69.125, z: cz, w: 61.75, d, type: 'buildings', name: `Quartiere Umberto / San Michele · ${tag}` },
  ];
}

function makeVillaNorthParkRowBlocks(
  zMin: number,
  zMax: number,
  tag: string,
  trimEastNorth = 0,
): CityBlock[] {
  const cz = (zMin + zMax) * 0.5;
  const d = zMax - zMin;
  const eastMinZ = zMin + trimEastNorth;
  const eastCz = (eastMinZ + zMax) * 0.5;
  const eastD = zMax - eastMinZ;
  return [
    { x: -89.5, z: cz, w: 21.0, d, type: 'buildings', name: `Via Tomaselli Nord · ${tag}` },
    { x: -47.75, z: cz, w: 50.5, d, type: 'park', name: `Giardino Bellini Nord · ${tag}` },
    { x: -10.0, z: cz, w: 9.0, d, type: 'park', name: `Giardino Bellini · Terrazza Via Etnea (${tag})` },
    { x: eastEtneaX, z: eastCz, w: eastEtneaW, d: eastD, type: 'historic-buildings', style: 'lots', name: `Palazzi Via Etnea Est · ${tag}` },
    { x: 69.125, z: eastCz, w: 61.75, d: eastD, type: 'buildings', name: `Quartiere Umberto / Corso Italia · ${tag}` },
  ];
}

export const VILLA_BELLINI_BLOCKS: CityBlock[] = [
  // 3 exact 1:1 intermediate Via Etnea bands between Palazzo del Toscano (-682) and Via Pacini/Umberto (-992)
  ...makeEtneaRowBlocks(-783.0, -688.0, 'Neve'),
  ...makeEtneaRowBlocks(-887.0, -789.0, 'Gemmellaro'),
  ...makeEtneaRowBlocks(-992.0, -893.0, 'Teocrito'),

  // Fascia Monumentale Villa Bellini tra Via Pacini / Via Umberto I (-998) e z = -1082 (~1,008 m dal Duomo)
  { x: -89.5, z: CATANIA_Z.villaBelliniCenter, w: 21.0, d: 84, type: 'buildings', name: 'Via Salvatore Tomaselli Ovest' },
  { x: -39.25, z: CATANIA_Z.villaBelliniCenter, w: 67.5, d: 84, type: 'park', style: 'bare', name: 'Giardino Bellini (Villa Bellini)' },
  { x: eastEtneaX, z: CATANIA_Z.villaBelliniCenter, w: eastEtneaW, d: 84, type: 'historic-buildings', style: 'lots', name: 'Via Etnea / Villa Bellini Est' },
  { x: 69.125, z: CATANIA_Z.villaBelliniCenter, w: 61.75, d: 84, type: 'buildings', name: 'Quartiere Umberto Nord' },

  // Estensione Nord Giardino Bellini (viali alberati e piazzale nord) + palazzi Via Etnea Est fino a Viale Regina Margherita (-1328.75)
  ...makeVillaNorthParkRowBlocks(-1164.0, -1088.0, 'Viale dei Platani'),
  ...makeVillaNorthParkRowBlocks(-1246.0, -1170.0, 'Piazzale delle Carrozze'),
  // East blocks trimmed south of oblique Viale XX Settembre / Corso Italia origin (-1332)
  ...makeVillaNorthParkRowBlocks(-1328.75, -1252.0, 'Ingresso Piazza Roma', 20.0),
];

const VILLA_BELLINI_LANDMARKS_LOCAL: { name: string; x: number; z: number }[] = [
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

/** World-space (1:1 Pure North) landmarks for Villa Bellini & Piazza Roma. */
export const VILLA_BELLINI_LANDMARKS: { name: string; x: number; z: number }[] =
  VILLA_BELLINI_LANDMARKS_LOCAL.map((lm) => {
    const w = etneaLocalToWorld(lm.x, lm.z);
    return { name: lm.name, x: Math.round(w.x * 10) / 10, z: Math.round(w.z * 10) / 10 };
  });

function smooth01(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

/** Local-space check for Via Sant'Euplio roadway passing under Villa Bellini. */
export function isInViaSantEuplioRoadwayLocal(x: number, z: number): boolean {
  const se = VILLA_BELLINI_LAYOUT.santEuplio;
  return x >= se.minX && x <= se.maxX && z >= se.spanMinZ && z <= se.spanMaxZ;
}

/** World-space (1:1 Pure North) check for Via Sant'Euplio roadway passing under Villa Bellini. */
export function isInViaSantEuplioRoadway(wx: number, wz: number): boolean {
  const local = etneaWorldToLocal(wx, wz);
  return isInViaSantEuplioRoadwayLocal(local.x, local.z);
}

/**
 * Local-space two-level walkable & drivable ground height across Giardino Bellini,
 * Via Sant'Euplio underpass/overpass bridge, twin hills, and Piazza Roma.
 */
export function villaBelliniGroundHeightLocal(
  x: number,
  z: number,
  sidewalk: number,
  currentY?: number,
): number | null {
  const L = VILLA_BELLINI_LAYOUT;
  const se = L.santEuplio;
  const pr = L.piazzaRoma;

  if (x >= pr.minX && x <= pr.maxX && z >= pr.minZ && z <= pr.maxZ) {
    const dFount = Math.hypot(x - pr.fountainX, z - pr.fountainZ);
    if (dFount < 8.5) {
      return PAVE_Y + 0.16;
    }
    return PAVE_Y;
  }

  if (x < L.minX || x > L.maxX || z < L.minZ || z > L.maxZ) return null;

  if (x >= se.minX && x <= se.maxX) {
    const onBridgeZ = z >= se.tunnelMinZ && z <= se.tunnelMaxZ;
    if (onBridgeZ && currentY !== undefined && currentY >= 2.4) {
      return se.bridgeDeckY;
    }
    return se.roadY;
  }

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

/** World-space (1:1 Pure North) two-level ground height across Giardino Bellini & Piazza Roma. */
export function villaBelliniGroundHeight(
  wx: number,
  wz: number,
  sidewalk: number,
  currentY?: number,
): number | null {
  const local = etneaWorldToLocal(wx, wz);
  return villaBelliniGroundHeightLocal(local.x, local.z, sidewalk, currentY);
}

/** Local-space sub-zone & level-aware location resolver for Villa Bellini, Via Sant'Euplio & Piazza Roma. */
export function villaBelliniLocationNameLocal(x: number, z: number, currentY?: number): string | null {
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

/** World-space (1:1 Pure North) sub-zone & level-aware location resolver for Villa Bellini & Piazza Roma. */
export function villaBelliniLocationName(wx: number, wz: number, currentY?: number): string | null {
  const local = etneaWorldToLocal(wx, wz);
  return villaBelliniLocationNameLocal(local.x, local.z, currentY);
}
