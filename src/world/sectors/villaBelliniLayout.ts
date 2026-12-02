import type { CityBlock } from '../City';
import type { StreetEW, StreetNS } from './villaBellini';
import { pointInPolygon2D, type Point2D } from '../orientedFrame';

/**
 * Pure Three.js-free 1:1 Real Catania Giardino / Villa Bellini & Piazza Roma layout
 * and dual-level walkable ground-height model.
 *
 * Mounted directly in 1:1 Pure Geographic North world space strictly inside Catania's
 * real OpenStreetMap perimeter (~6.6 ha):
 *   - West:  Via Salvatore Tomaselli (flanking Viale degli Uomini Illustri down to Via Cimarosa)
 *   - North: Viale Regina Margherita & Piazza Roma (trapezoidal historic square + fountain)
 *   - NE:    Via Sant'Euplio true diagonal (~18.9° W of N) leaving all eastern palazzi intact
 *   - East:  Narrow Via Etnea entrance wing between Via Nino Insanguine & Via Angelo Litrico,
 *            spanning over Via Sant'Euplio via the Cavalcavia Monumentale & 1932 Scalone
 *   - SE/S:  Behind Bingo Bellini & tracing the curved northern arc of Via Domenico Cimarosa /
 *            Largo Paisiello down to Via Tomaselli
 */

/** Reference world-space frame preserved for backwards-compatible local/world conversions. */
export const VILLA_BELLINI_FRAME = {
  originX: -286.0,
  originZ: -1000.0,
  /** +11.17° CCW around Y aligned with Via Etnea corridor. */
  yaw: 0.195,
  cosYaw: Math.cos(0.195),
  sinYaw: Math.sin(0.195),
} as const;

/** Convert Villa Bellini legacy local (lx, lz) into 1:1 Pure Geographic North world (x, z). */
export function villaLocalToWorld(lx: number, lz: number): { x: number; z: number } {
  const { originX, originZ, cosYaw, sinYaw } = VILLA_BELLINI_FRAME;
  return {
    x: originX + lx * cosYaw + lz * sinYaw,
    z: originZ - lx * sinYaw + lz * cosYaw,
  };
}

/** Convert 1:1 Pure Geographic North world (wx, wz) into Villa Bellini local (lx, lz). */
export function villaWorldToLocal(wx: number, wz: number): { x: number; z: number } {
  const { originX, originZ, cosYaw, sinYaw } = VILLA_BELLINI_FRAME;
  const dx = wx - originX;
  const dz = wz - originZ;
  return {
    x: dx * cosYaw - dz * sinYaw,
    z: dx * sinYaw + dz * cosYaw,
  };
}

// ── 1. Authoritative 1:1 OSM World Polygons & Feature Anchors ──

/**
 * Exact 28-vertex 1:1 OSM perimeter of Giardino Bellini (Villa Bellini):
 * - Follows Via Tomaselli (W), Viale Regina Margherita / Piazza Roma (N),
 *   Via Sant'Euplio west curb (NE), Via Insanguine / Via Etnea / Via Litrico east wing (E),
 *   Bingo Bellini border (SE), and Via Domenico Cimarosa / Largo Paisiello curve (S).
 */
export const VILLA_BELLINI_POLYGON: readonly [number, number][] = [
  [-418.0, -1181.5],
  [-312.0, -1202.5],
  [-304.5, -1201.0],
  [-247.5, -1054.0],
  [-221.5, -985.5],
  [-215.5, -962.0],
  [-206.0, -969.5],
  [-157.5, -979.0],
  [-154.0, -963.5],
  [-147.5, -928.5],
  [-203.0, -923.0],
  [-207.0, -924.0],
  [-231.0, -917.5],
  [-242.0, -900.0],
  [-266.0, -875.5],
  [-295.5, -847.5],
  [-306.0, -844.5],
  [-318.0, -840.5],
  [-327.0, -833.0],
  [-333.5, -821.5],
  [-335.0, -804.0],
  [-334.5, -777.0],
  [-341.0, -767.0],
  [-379.5, -759.0],
  [-392.0, -882.0],
  [-402.0, -982.0],
  [-415.0, -1101.0],
  [-422.5, -1177.0],
];

/** Exact 1:1 OSM trapezoidal perimeter of Piazza Roma (bounded by Tomaselli, Via Roma N, Cantarella/Euplio, Regina Margherita). */
export const PIAZZA_ROMA_POLYGON: readonly [number, number][] = [
  [-422.5, -1196.2],
  [-420.6, -1229.5],
  [-415.8, -1256.8],
  [-380.4, -1263.8],
  [-337.8, -1272.4],
  [-323.8, -1248.7],
  [-306.5, -1219.5],
  [-369.0, -1206.8],
];

export const PIAZZA_ROMA_CENTER = { x: -374.6, z: -1238.4 } as const;

export const PIAZZA_ROMA_PARTERRES: readonly (readonly [number, number][])[] = [
  // NW garden parterre (OSM way 52434465)
  [
    [-383.8, -1261.0],
    [-382.7, -1255.9],
    [-388.3, -1254.7],
    [-395.6, -1243.8],
    [-394.5, -1238.5],
    [-416.3, -1233.9],
    [-413.3, -1255.1],
  ],
  // NE garden parterre (OSM way 52434466)
  [
    [-376.3, -1262.5],
    [-375.2, -1257.4],
    [-370.0, -1258.5],
    [-358.6, -1251.1],
    [-357.7, -1246.4],
    [-329.1, -1252.5],
    [-339.2, -1270.0],
  ],
  // SW garden parterre (OSM way 52434468)
  [
    [-372.8, -1207.6],
    [-375.1, -1218.9],
    [-380.5, -1217.8],
    [-391.9, -1225.2],
    [-393.0, -1231.0],
    [-414.6, -1226.4],
    [-417.5, -1225.8],
    [-420.5, -1204.5],
    [-414.9, -1205.6],
    [-415.7, -1198.7],
  ],
  // SE garden parterre (OSM way 52434469)
  [
    [-367.6, -1220.5],
    [-365.3, -1209.1],
    [-310.7, -1220.4],
    [-325.1, -1245.5],
    [-327.4, -1245.1],
    [-356.2, -1238.9],
    [-354.9, -1232.6],
    [-362.2, -1221.6],
  ],
];

export const PIAZZA_ROMA_KIOSKS = {
  euplio: { x: -313.4, z: -1223.4, name: 'Chiosco Euplio' },
  linos: { x: -419.7, z: -1200.1, name: "Chiosco Lino's" },
} as const;

/** Exact real OSM centerline of Via Sant'Euplio bordering & passing underneath Villa Bellini. */
export const VILLA_SANT_EUPLIO_POLYLINE: readonly [number, number][] = [
  [-297.0, -1204.2], // Piazza Roma / Viale Regina Margherita corner
  [-240.5, -1055.7], // Via Andronico junction
  [-215.8, -989.3],
  [-212.0, -976.5],  // Via Nino Insanguine junction
  [-207.5, -958.8],  // North portal of Cavalcavia tunnel (OSM way 520927609)
  [-201.1, -924.4],  // South portal of Cavalcavia tunnel (OSM way 520927609)
  [-200.1, -916.7],  // Via Angelo Litrico junction
  [-196.1, -862.7],
];

/** Exact tunnel & Cavalcavia overpass coordinates derived from OSM ways 520927609 & 30226614. */
export const VILLA_SANT_EUPLIO_TUNNEL = {
  northPortal: [-207.5, -958.8] as readonly [number, number],
  southPortal: [-201.1, -924.4] as readonly [number, number],
  centerX: -204.3,
  centerZ: -941.6,
  /** Angle of Via Sant'Euplio tunnel segment from north to south (~+0.184 rad CCW from +Z/-Z). */
  roadYaw: Math.atan2(6.4, 34.4),
  length: Math.hypot(6.4, 34.4), // ~35.0 m
  roadHalfW: 6.8,
  deckY: 4.6,
  clearanceY: 4.15,
} as const;

/**
 * Authoritative 4-corner world polygon for the Cavalcavia Monumentale bridge deck
 * aligned cleanly over the real Via Sant'Euplio tunnel (OSM ways 520927609 & 30226614).
 */
export const VILLA_SANT_EUPLIO_BRIDGE_POLYGON: readonly [number, number][] = [
  [-214.0, -952.5],
  [-195.2, -956.8],
  [-191.2, -935.0],
  [-210.0, -930.7],
];

/** Authoritative world-space coordinates for every historical landmark inside Giardino Bellini. */
export const VILLA_BELLINI_MONUMENTS = {
  etneaGate: { x: -153.5, z: -955.0 },
  scaloneBottom: { x: -160.5, z: -953.5 },
  scaloneTop: { x: -192.5, z: -945.0 },
  cavalcaviaCenter: { x: -204.3, z: -941.6 },
  orologioFloreale: { x: -173.8, z: -939.6, radius: 10.6 },
  calendarioFloreale: { x: -177.0, z: -961.1, radius: 10.2 },
  vascaCigni: { x: -224.6, z: -937.7, rx: 11.2, rz: 11.2 },
  criptoportico: { x: -296.0, z: -944.0 },
  bustoBellini: { x: -280.0, z: -950.5 },
  parcoMaestranze: { x: -309.5, z: -1001.7, rx: 57.0, rz: 31.0, yaw: -0.22 },
  collinaNord: { x: -342.0, z: -1075.0, rx: 46.0, rz: 42.0, belvedereR: 23.5, topY: 9.0 },
  nwRing: { x: -359.1, z: -1152.0, radius: 10.5 },
  collinaSud: { x: -308.7, z: -914.3, rx: 36.0, rz: 32.0, pavilionR: 6.8, topY: 8.0 },
  chioscoBellini: { x: -226.5, z: -974.1 },
  boutiqueGelato: { x: -155.2, z: -969.4 },
  northGate: { x: -365.8, z: -1191.5, halfW: 11.0 },
  northGatehouseEast: { x: -361.9, z: -1188.1 },
  northGatehouseWest: { x: -369.8, z: -1186.4 },
  westGate: { x: -402.5, z: -982.0, halfW: 7.5 },
  southGate: { x: -356.0, z: -764.5, halfW: 9.0 },
  vialeUominiPath: [
    [-414.5, -1165.0],
    [-403.0, -1091.0],
    [-385.5, -990.0],
    [-378.0, -935.0],
    [-373.5, -844.0],
    [-363.0, -780.0],
  ] as readonly [number, number][],
} as const;

// Compute legacy local offsets from authoritative world coordinates for compatibility
const _entGateL = villaWorldToLocal(VILLA_BELLINI_MONUMENTS.etneaGate.x, VILLA_BELLINI_MONUMENTS.etneaGate.z);
const _scalBotL = villaWorldToLocal(VILLA_BELLINI_MONUMENTS.scaloneBottom.x, VILLA_BELLINI_MONUMENTS.scaloneBottom.z);
const _scalTopL = villaWorldToLocal(VILLA_BELLINI_MONUMENTS.scaloneTop.x, VILLA_BELLINI_MONUMENTS.scaloneTop.z);
const _cavL = villaWorldToLocal(VILLA_BELLINI_MONUMENTS.cavalcaviaCenter.x, VILLA_BELLINI_MONUMENTS.cavalcaviaCenter.z);
const _oroL = villaWorldToLocal(VILLA_BELLINI_MONUMENTS.orologioFloreale.x, VILLA_BELLINI_MONUMENTS.orologioFloreale.z);
const _vascaL = villaWorldToLocal(VILLA_BELLINI_MONUMENTS.vascaCigni.x, VILLA_BELLINI_MONUMENTS.vascaCigni.z);
const _belliniL = villaWorldToLocal(VILLA_BELLINI_MONUMENTS.bustoBellini.x, VILLA_BELLINI_MONUMENTS.bustoBellini.z);
const _maestL = villaWorldToLocal(VILLA_BELLINI_MONUMENTS.parcoMaestranze.x, VILLA_BELLINI_MONUMENTS.parcoMaestranze.z);
const _cSudL = villaWorldToLocal(VILLA_BELLINI_MONUMENTS.collinaSud.x, VILLA_BELLINI_MONUMENTS.collinaSud.z);
const _cNordL = villaWorldToLocal(VILLA_BELLINI_MONUMENTS.collinaNord.x, VILLA_BELLINI_MONUMENTS.collinaNord.z);
const _vialeL = villaWorldToLocal(-385.5, -990.0);
const _westGateL = villaWorldToLocal(VILLA_BELLINI_MONUMENTS.westGate.x, VILLA_BELLINI_MONUMENTS.westGate.z);
const _northGateL = villaWorldToLocal(VILLA_BELLINI_MONUMENTS.northGate.x, VILLA_BELLINI_MONUMENTS.northGate.z);
const _romaL = villaWorldToLocal(PIAZZA_ROMA_CENTER.x, PIAZZA_ROMA_CENTER.z);

export const VILLA_BELLINI_WORLD_CENTER = {
  x: -324.0,
  z: -992.0,
} as const;
const _centerL = villaWorldToLocal(VILLA_BELLINI_WORLD_CENTER.x, VILLA_BELLINI_WORLD_CENTER.z);

export const VILLA_BELLINI_LAYOUT = {
  cx: _centerL.x,
  cz: _centerL.z,
  minX: -125.0,
  maxX: 130.0,
  minZ: -215.0,
  maxZ: 235.0,
  w: 255.0,
  d: 450.0,
  wallH: 2.0,
  railH: 1.0,
  etneaEntrance: {
    gateX: _entGateL.x,
    stairStartX: _scalBotL.x,
    stairEndX: _scalTopL.x,
    bridgeDeckY: VILLA_SANT_EUPLIO_TUNNEL.deckY,
    cz: _cavL.z,
    halfW: 13.0,
    portalW: 10.5,
    portalH: 5.6,
  },
  santEuplio: {
    x: _cavL.x,
    w: VILLA_SANT_EUPLIO_TUNNEL.roadHalfW * 2,
    minX: _cavL.x - VILLA_SANT_EUPLIO_TUNNEL.roadHalfW,
    maxX: _cavL.x + VILLA_SANT_EUPLIO_TUNNEL.roadHalfW,
    spanMinZ: -200.0,
    spanMaxZ: 150.0,
    tunnelMinZ: _cavL.z - 17.5,
    tunnelMaxZ: _cavL.z + 17.5,
    bridgeMinX: _cavL.x - 10.0,
    bridgeMaxX: _cavL.x + 10.0,
    deckY: VILLA_SANT_EUPLIO_TUNNEL.deckY,
    clearanceY: VILLA_SANT_EUPLIO_TUNNEL.clearanceY,
  },
  parterre: {
    baseY: 2.6,
  },
  vascaCigni: {
    x: _vascaL.x,
    z: _vascaL.z,
    rx: VILLA_BELLINI_MONUMENTS.vascaCigni.rx,
    rz: VILLA_BELLINI_MONUMENTS.vascaCigni.rz,
    rimH: 0.72,
    waterH: 0.48,
    baseY: 4.0,
  },
  bustoBellini: {
    x: _belliniL.x,
    z: _belliniL.z,
    baseY: 3.0,
  },
  orologioFloreale: {
    x: _oroL.x,
    z: _oroL.z,
    radius: VILLA_BELLINI_MONUMENTS.orologioFloreale.radius,
    baseY: 2.2,
  },
  piazzaleCentrale: {
    x: _maestL.x,
    z: _maestL.z,
    rx: 57.0,
    rz: 31.0,
    baseY: 3.0,
  },
  collinaSud: {
    x: _cSudL.x,
    z: _cSudL.z,
    rx: VILLA_BELLINI_MONUMENTS.collinaSud.rx,
    rz: VILLA_BELLINI_MONUMENTS.collinaSud.rz,
    topY: VILLA_BELLINI_MONUMENTS.collinaSud.topY,
    pavilionR: VILLA_BELLINI_MONUMENTS.collinaSud.pavilionR,
  },
  collinaNord: {
    x: _cNordL.x,
    z: _cNordL.z,
    rx: VILLA_BELLINI_MONUMENTS.collinaNord.rx,
    rz: VILLA_BELLINI_MONUMENTS.collinaNord.rz,
    topY: VILLA_BELLINI_MONUMENTS.collinaNord.topY,
    belvedereR: VILLA_BELLINI_MONUMENTS.collinaNord.belvedereR,
  },
  vialeUominiIllustri: {
    x: _vialeL.x,
    minZ: -175.0,
    maxZ: 210.0,
    halfW: 6.5,
    baseY: 2.6,
    bustCountPerSide: 12,
  },
  tomaselliGate: {
    x: _westGateL.x,
    z: _westGateL.z,
    halfW: VILLA_BELLINI_MONUMENTS.westGate.halfW,
  },
  northGate: {
    x: _northGateL.x,
    z: _northGateL.z,
    halfW: VILLA_BELLINI_MONUMENTS.northGate.halfW,
  },
  piazzaRoma: {
    cx: _romaL.x,
    cz: _romaL.z,
    fountainX: _romaL.x,
    fountainZ: _romaL.z,
    worldX: PIAZZA_ROMA_CENTER.x,
    worldZ: PIAZZA_ROMA_CENTER.z,
  },
} as const;

export const VILLA_BELLINI_NS_STREETS: StreetNS[] = [];
export const VILLA_BELLINI_EW_STREETS: StreetEW[] = [];
export const VILLA_BELLINI_BLOCKS: CityBlock[] = [];

/** Authoritative 1:1 world-space landmark list inside Giardino Bellini & Piazza Roma. */
export const VILLA_BELLINI_LANDMARKS: { name: string; x: number; z: number }[] = [
  { name: 'Villa Bellini (Ingresso Via Etnea)', ...VILLA_BELLINI_MONUMENTS.etneaGate },
  { name: "Sottopasso Via Sant'Euplio", x: VILLA_SANT_EUPLIO_TUNNEL.centerX, z: VILLA_SANT_EUPLIO_TUNNEL.centerZ },
  { name: 'Orologio Floreale · Villa Bellini', x: VILLA_BELLINI_MONUMENTS.orologioFloreale.x, z: VILLA_BELLINI_MONUMENTS.orologioFloreale.z },
  { name: 'Vasca dei Cigni · Villa Bellini', x: VILLA_BELLINI_MONUMENTS.vascaCigni.x, z: VILLA_BELLINI_MONUMENTS.vascaCigni.z },
  { name: 'Villa Bellini · Criptoportico', ...VILLA_BELLINI_MONUMENTS.criptoportico },
  { name: 'Parco Maestranze · Piazzale delle Carrozze', x: VILLA_BELLINI_MONUMENTS.parcoMaestranze.x, z: VILLA_BELLINI_MONUMENTS.parcoMaestranze.z },
  { name: 'Chiosco della Musica · Collina Sud', x: VILLA_BELLINI_MONUMENTS.collinaSud.x, z: VILLA_BELLINI_MONUMENTS.collinaSud.z },
  { name: 'Collina del Salvatore · Belvedere Nord', x: VILLA_BELLINI_MONUMENTS.collinaNord.x, z: VILLA_BELLINI_MONUMENTS.collinaNord.z },
  { name: 'Viale degli Uomini Illustri · Villa Bellini', x: -380.0, z: -950.0 },
  { name: 'Piazza Roma (Ingresso Nord Villa Bellini)', ...PIAZZA_ROMA_CENTER },
].map((lm) => ({
  name: lm.name,
  x: Math.round(lm.x * 10) / 10,
  z: Math.round(lm.z * 10) / 10,
}));

// ── 2. Exact 2D Polygon & Polyline Distance Geometry Helpers ──

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function pointToSegmentDistSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-8) {
    const dx = px - ax;
    const dz = pz - az;
    return dx * dx + dz * dz;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  const cx = ax + vx * t;
  const cz = az + vz * t;
  const dx = px - cx;
  const dz = pz - cz;
  return dx * dx + dz * dz;
}

/** Minimum Euclidean distance from (px, pz) to any edge of a closed polygon. */
export function distanceToPolygonEdge2D(
  px: number,
  pz: number,
  poly: readonly Point2D[],
): number {
  let minSq = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const dSq = pointToSegmentDistSq(px, pz, poly[j][0], poly[j][1], poly[i][0], poly[i][1]);
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

/** Minimum Euclidean distance from (px, pz) to an open polyline. */
export function distanceToPolyline2D(
  px: number,
  pz: number,
  pts: readonly Point2D[],
): number {
  let minSq = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const dSq = pointToSegmentDistSq(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

/** True when world (wx, wz) lies inside the exact real Giardino Bellini polygon (with optional uniform margin). */
export function isPointInExpandedVillaBellini(wx: number, wz: number, margin = 0): boolean {
  const inside = pointInPolygon2D(wx, wz, VILLA_BELLINI_POLYGON);
  if (margin === 0) return inside;
  if (margin > 0) {
    return inside || distanceToPolygonEdge2D(wx, wz, VILLA_BELLINI_POLYGON) <= margin;
  }
  return inside && distanceToPolygonEdge2D(wx, wz, VILLA_BELLINI_POLYGON) >= -margin;
}

/** True when world (wx, wz) lies on the real Via Sant'Euplio roadway passing along/under Villa Bellini. */
export function isInViaSantEuplioRoadway(wx: number, wz: number): boolean {
  return distanceToPolyline2D(wx, wz, VILLA_SANT_EUPLIO_POLYLINE) <= VILLA_SANT_EUPLIO_TUNNEL.roadHalfW + 0.6;
}

/** Local-coordinate wrapper kept for API compatibility. */
export function isInViaSantEuplioRoadwayLocal(lx: number, lz: number): boolean {
  const w = villaLocalToWorld(lx, lz);
  return isInViaSantEuplioRoadway(w.x, w.z);
}

// ── 3. Dual-Level Terrain & Bridge Elevation Model (1:1 World Space) ──

// Cavalcavia bridge axis from East Staircase Landing [-192.5, -945.0] across [-204.3, -941.6] to West Roundabout [-216.0, -938.4]
const BRIDGE_AX = -192.5;
const BRIDGE_AZ = -945.0;
const BRIDGE_BX = -216.0;
const BRIDGE_BZ = -938.4;
const BRIDGE_DX = BRIDGE_BX - BRIDGE_AX;
const BRIDGE_DZ = BRIDGE_BZ - BRIDGE_AZ;
const BRIDGE_LEN = Math.hypot(BRIDGE_DX, BRIDGE_DZ);
const BRIDGE_UX = BRIDGE_DX / BRIDGE_LEN;
const BRIDGE_UZ = BRIDGE_DZ / BRIDGE_LEN;
const BRIDGE_NX = -BRIDGE_UZ;
const BRIDGE_NZ = BRIDGE_UX;

// Staircase axis from Via Etnea Portal [-155.5, -954.8] up WNW to Stair Top Landing [-192.5, -945.0]
const STAIR_AX = -155.5;
const STAIR_AZ = -954.8;
const STAIR_BX = -192.5;
const STAIR_BZ = -945.0;
const STAIR_DX = STAIR_BX - STAIR_AX;
const STAIR_DZ = STAIR_BZ - STAIR_AZ;
const STAIR_LEN = Math.hypot(STAIR_DX, STAIR_DZ);
const STAIR_UX = STAIR_DX / STAIR_LEN;
const STAIR_UZ = STAIR_DZ / STAIR_LEN;
const STAIR_NX = -STAIR_UZ;
const STAIR_NZ = STAIR_UX;

/**
 * Exact continuous walkable ground height inside the real Giardino Bellini (world coordinates).
 * Returns null outside the exact real perimeter polygon (and outside Piazza Roma).
 *
 * Dual-level Via Sant'Euplio separation:
 *  - Street traffic / pedestrians below (`currentY < 2.2`): returns street elevation `0` beneath the Cavalcavia.
 *  - Pedestrians walking across the Via Etnea 1932 Staircase & Cavalcavia bridge (`currentY >= 2.2`):
 *    returns `4.6 m` smoothly connecting East Terrace -> Cavalcavia -> Vasca dei Cigni -> Park hills.
 */
export function villaBelliniGroundHeight(
  wx: number,
  wz: number,
  sidewalkY: number,
  currentY = 0,
): number | null {
  if (!isPointInExpandedVillaBellini(wx, wz, 0.8)) {
    return null;
  }

  const distEuplio = distanceToPolyline2D(wx, wz, VILLA_SANT_EUPLIO_POLYLINE);
  const dTunnel = pointToSegmentDistSq(
    wx,
    wz,
    VILLA_SANT_EUPLIO_TUNNEL.northPortal[0],
    VILLA_SANT_EUPLIO_TUNNEL.northPortal[1],
    VILLA_SANT_EUPLIO_TUNNEL.southPortal[0],
    VILLA_SANT_EUPLIO_TUNNEL.southPortal[1],
  );
  const bPerp = Math.abs((wx - BRIDGE_AX) * BRIDGE_NX + (wz - BRIDGE_AZ) * BRIDGE_NZ);
  const inBridgeDeck = dTunnel <= 115 && bPerp <= 11.2;

  // 1. Via Sant'Euplio roadway & Cavalcavia overpass
  if (distEuplio <= VILLA_SANT_EUPLIO_TUNNEL.roadHalfW + 0.4) {
    if (inBridgeDeck && currentY >= 2.2) {
      return VILLA_SANT_EUPLIO_TUNNEL.deckY;
    }
    return 0;
  }

  // Determine whether point is in the East Via Etnea Wing vs Main Western Park
  // Tunnel center line runs roughly along x ≈ -204.3 + (z + 941.6) * 0.186
  const tunnelLineX = -204.3 + (wz + 941.6) * 0.186;
  const isEastWing = wx > tunnelLineX && wz >= -983.0 && wz <= -920.0;

  // 2. East Terrace Wing (Via Etnea Gateway -> Scalone 1932 -> Cavalcavia East Abutment)
  if (isEastWing) {
    const sAlong = (wx - STAIR_AX) * STAIR_UX + (wz - STAIR_AZ) * STAIR_UZ;
    const sPerp = Math.abs((wx - STAIR_AX) * STAIR_NX + (wz - STAIR_AZ) * STAIR_NZ);

    // Grand ceremonial staircase ascending from Via Etnea to Cavalcavia deck (4.6 m)
    if (sPerp <= 11.5) {
      if (sAlong <= 3.0) return sidewalkY;
      if (sAlong <= STAIR_LEN) {
        const t = smoothstep(3.0, STAIR_LEN, sAlong);
        return sidewalkY + t * (VILLA_SANT_EUPLIO_TUNNEL.deckY - sidewalkY);
      }
      return VILLA_SANT_EUPLIO_TUNNEL.deckY;
    }

    // Sloped Orologio Floreale (north bank) & Calendario Floreale (south bank)
    const eastEdgeDist = Math.max(0, tunnelLineX + 54.0 - wx);
    const bankRise = smoothstep(2.0, 32.0, eastEdgeDist) * 2.1;
    const stairBlend = smoothstep(3.0, STAIR_LEN, Math.max(0, sAlong)) * (VILLA_SANT_EUPLIO_TUNNEL.deckY - sidewalkY - bankRise);
    const shoulder = 1 - smoothstep(11.5, 22.0, sPerp);
    return sidewalkY + bankRise + shoulder * Math.max(0, stairBlend) * 0.7;
  }

  // 3. Main Western Giardino Bellini (west of Via Sant'Euplio)
  const distEdge = distanceToPolygonEdge2D(wx, wz, VILLA_BELLINI_POLYGON);
  const edgeSmooth = smoothstep(0.0, 9.0, distEdge);
  let y = sidewalkY + (2.6 - sidewalkY) * edgeSmooth;

  // Cavalcavia West Terrace -> Vasca dei Cigni -> Criptoportico descent
  const vc = VILLA_BELLINI_MONUMENTS.vascaCigni;
  const dVasca = Math.hypot(wx - vc.x, wz - vc.z);
  const bAlong = (wx - BRIDGE_AX) * BRIDGE_UX + (wz - BRIDGE_AZ) * BRIDGE_UZ;
  if (bAlong >= -4 && bAlong <= BRIDGE_LEN + 10 && bPerp <= 15.0) {
    const bridgeHold = 1 - smoothstep(10.5, 15.0, bPerp);
    const rampDown = 1 - smoothstep(BRIDGE_LEN - 4, BRIDGE_LEN + 10, bAlong);
    const targetY = 3.8 + rampDown * (VILLA_SANT_EUPLIO_TUNNEL.deckY - 3.8);
    y = Math.max(y, y + (targetY - y) * bridgeHold);
  }
  if (dVasca <= 26.0) {
    const vascaLift = (1 - smoothstep(13.0, 26.0, dVasca)) * 1.4;
    y = Math.max(y, 2.6 + vascaLift);
  }

  // Parco Maestranze / Piazzale delle Carrozze level sand arena plateau (~3.0 m)
  const pm = VILLA_BELLINI_MONUMENTS.parcoMaestranze;
  const dxPm = wx - pm.x;
  const dzPm = wz - pm.z;
  const cosPm = Math.cos(-pm.yaw);
  const sinPm = Math.sin(-pm.yaw);
  const lxPm = dxPm * cosPm - dzPm * sinPm;
  const lzPm = dxPm * sinPm + dzPm * cosPm;
  const pmD = Math.hypot(lxPm / (pm.rx * 1.15), lzPm / (pm.rz * 1.15));
  if (pmD < 1.0) {
    const pmLift = (1 - smoothstep(0.65, 1.0, pmD)) * (3.0 - 2.6);
    y = Math.max(y, 2.6 + pmLift);
  }

  // Collina Sud (Southern hill + 1879 Chiosco della Musica, rising smoothly to 8.0 m)
  const cs = VILLA_BELLINI_MONUMENTS.collinaSud;
  const csD = Math.hypot((wx - cs.x) / cs.rx, (wz - cs.z) / cs.rz);
  if (csD < 1.0) {
    const hillProfile = 1 - smoothstep(0.24, 1.0, csD);
    y = Math.max(y, 2.6 + hillProfile * (cs.topY - 2.6));
  }

  // Collina Nord — Collina del Salvatore (24m Belvedere circle rising smoothly to 9.0 m)
  const cn = VILLA_BELLINI_MONUMENTS.collinaNord;
  const cnD = Math.hypot((wx - cn.x) / cn.rx, (wz - cn.z) / cn.rz);
  if (cnD < 1.0) {
    const hillProfile = 1 - smoothstep(0.45, 1.0, cnD);
    y = Math.max(y, 2.6 + hillProfile * (cn.topY - 2.6));
  }

  // NW Northern Belvedere Ring (~3.6 m)
  const nw = VILLA_BELLINI_MONUMENTS.nwRing;
  const nwD = Math.hypot(wx - nw.x, wz - nw.z);
  if (nwD < 20.0) {
    y = Math.max(y, 2.6 + (1 - smoothstep(10.0, 20.0, nwD)) * 1.0);
  }

  // Smooth grade down to exact sidewalk level at North, West, and South Perimeter Gates
  const ng = VILLA_BELLINI_MONUMENTS.northGate;
  const dNorthGate = Math.hypot(wx - ng.x, wz - ng.z);
  if (dNorthGate < 18.0) {
    const t = smoothstep(5.0, 18.0, dNorthGate);
    y = sidewalkY + (y - sidewalkY) * t;
  }
  const wg = VILLA_BELLINI_MONUMENTS.westGate;
  const dWestGate = Math.hypot(wx - wg.x, wz - wg.z);
  if (dWestGate < 15.0) {
    const t = smoothstep(4.0, 15.0, dWestGate);
    y = sidewalkY + (y - sidewalkY) * t;
  }
  const sg = VILLA_BELLINI_MONUMENTS.southGate;
  const dSouthGate = Math.hypot(wx - sg.x, wz - sg.z);
  if (dSouthGate < 16.0) {
    const t = smoothstep(4.5, 16.0, dSouthGate);
    y = sidewalkY + (y - sidewalkY) * t;
  }

  return y;
}

/** Local-space wrapper preserved for Villa Bellini terrain builder & tests. */
export function villaBelliniGroundHeightLocal(
  lx: number,
  lz: number,
  sidewalkY: number,
  currentY = 0,
): number | null {
  const w = villaLocalToWorld(lx, lz);
  return villaBelliniGroundHeight(w.x, w.z, sidewalkY, currentY);
}

/** Contextual Catania toponymy inside Giardino Bellini & Piazza Roma. */
export function villaBelliniLocationName(wx: number, wz: number, currentY = 0): string | null {
  if (pointInPolygon2D(wx, wz, PIAZZA_ROMA_POLYGON)) {
    return 'Piazza Roma (Ingresso Nord Villa Bellini)';
  }
  if (!isPointInExpandedVillaBellini(wx, wz, 1.5)) {
    return null;
  }

  if (isInViaSantEuplioRoadway(wx, wz)) {
    const dTunnel = pointToSegmentDistSq(
      wx,
      wz,
      VILLA_SANT_EUPLIO_TUNNEL.northPortal[0],
      VILLA_SANT_EUPLIO_TUNNEL.northPortal[1],
      VILLA_SANT_EUPLIO_TUNNEL.southPortal[0],
      VILLA_SANT_EUPLIO_TUNNEL.southPortal[1],
    );
    if (dTunnel <= 115 && currentY >= 2.2) {
      return "Cavalcavia Monumentale · Villa Bellini (su Via Sant'Euplio)";
    }
    return "Via Sant'Euplio · Sottopasso Villa Bellini";
  }

  const m = VILLA_BELLINI_MONUMENTS;
  if (Math.hypot(wx - m.orologioFloreale.x, wz - m.orologioFloreale.z) <= 18) {
    return 'Orologio Floreale · Giardino Bellini';
  }
  if (Math.hypot(wx - m.calendarioFloreale.x, wz - m.calendarioFloreale.z) <= 16) {
    return 'Calendario Botanico · Giardino Bellini';
  }
  if (wx > -196 && wz >= -980 && wz <= -924) {
    return 'Villa Bellini · Scalinata Monumentale Via Etnea';
  }
  if (Math.hypot(wx - m.vascaCigni.x, wz - m.vascaCigni.z) <= 18) {
    return 'Vasca dei Cigni · Giardino Bellini';
  }
  if (Math.hypot((wx - m.collinaSud.x) / m.collinaSud.rx, (wz - m.collinaSud.z) / m.collinaSud.rz) <= 0.85) {
    return 'Chiosco della Musica · Collina Sud (Villa Bellini)';
  }
  if (Math.hypot((wx - m.collinaNord.x) / m.collinaNord.rx, (wz - m.collinaNord.z) / m.collinaNord.rz) <= 0.85) {
    return 'Collina del Salvatore · Belvedere Nord (Villa Bellini)';
  }
  if (Math.hypot(wx - m.criptoportico.x, wz - m.criptoportico.z) <= 22) {
    return 'Villa Bellini · Criptoportico';
  }
  if (Math.hypot(wx - m.parcoMaestranze.x, wz - m.parcoMaestranze.z) <= 50) {
    return 'Parco Maestranze · Piazzale delle Carrozze';
  }
  if (distanceToPolyline2D(wx, wz, m.vialeUominiPath) <= 14) {
    return 'Viale degli Uomini Illustri · Giardino Bellini';
  }

  return 'Giardino Bellini (Villa Bellini)';
}
