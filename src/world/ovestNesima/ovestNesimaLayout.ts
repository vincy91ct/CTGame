import type { StreetPolyline } from '../streetPolylines';
import type { RoadJunctionSpec } from '../roadRibbonBuilder';
import type { MedianPostSpec } from '../circonvallazioneShared';
import { legacyWorldToGeoWorld, latLonToWorld } from '../geoProjection';
import { MONUMENT_ORIGINS } from '../monuments/monumentsLayout';
import { STADIO_ORIGIN } from '../stadio/stadioLayout';

/**
 * Pure Three.js-free 1:1 Pure Geographic North geospatial layout for Western Catania &
 * Nesima / Rapisardi / Monte Po / San Nullo / Trappeto / San Giovanni Galermo.
 * Stitched cleanly onto 1:1 Quartiere Cibali (`STADIO_ORIGIN`) and Piazza Palestro.
 */

export interface OvestNesimaLandmark {
  id: string;
  name: string;
  x: number;
  z: number;
}

function l2g(oldX: number, oldZ: number): [number, number] {
  return legacyWorldToGeoWorld(oldX, oldZ);
}

const r1 = (v: number) => Math.round(v * 10) / 10;
const rapisardiEastWorld = latLonToWorld(37.5082, 15.0762);
const PT_CIBALI_RAPISARDI_E: [number, number] = [r1(rapisardiEastWorld.x), r1(rapisardiEastWorld.z)];
const PT_CIBALI_RAPISARDI_S: [number, number] = [r1(STADIO_ORIGIN.x), r1(STADIO_ORIGIN.z + 245)];
const PT_CIBALI_RAPISARDI_W: [number, number] = [r1(STADIO_ORIGIN.x - 360), r1(STADIO_ORIGIN.z + 75)];
const PT_CIBALI_CIFALI_W: [number, number] = [r1(STADIO_ORIGIN.x - 340), r1(STADIO_ORIGIN.z - 106)];
const PT_CIBALI_BOLANO_W: [number, number] = [r1(STADIO_ORIGIN.x - 340), r1(STADIO_ORIGIN.z - 560)];
const PT_PALESTRO: [number, number] = [
  MONUMENT_ORIGINS.piazzaPalestro.x,
  MONUMENT_ORIGINS.piazzaPalestro.z,
];

const PT_EROI_UNGHERIA = l2g(-1295, -652);
const PT_RISORGIMENTO = l2g(-635, -216);
const PT_METRO_NESIMA = l2g(-1152, -1066);
const PT_SAN_NULLO = l2g(-856, -1109);
const PT_MONTE_PO = l2g(-1606.5, -916.2);
const PT_PALERMO_RAPISARDI = l2g(-1442.5, -652);
const PT_VIALE_TIRRENO = l2g(-545, -1700);
const PT_SAN_GIOVANNI_GALERMO = l2g(-773.7, -2154.3);

export const OVEST_NESIMA_JUNCTIONS: readonly RoadJunctionSpec[] = [
  {
    id: 'piazza_eroi_ungheria',
    name: "Piazza Eroi d'Ungheria · Nesima",
    x: PT_EROI_UNGHERIA[0],
    z: PT_EROI_UNGHERIA[1],
    radius: 26,
    kind: 'roundabout',
    islandRadius: 11,
  },
  {
    id: 'piazza_risorgimento',
    name: 'Piazza Risorgimento · Corso Indipendenza',
    x: PT_RISORGIMENTO[0],
    z: PT_RISORGIMENTO[1],
    radius: 20,
    kind: 'roundabout',
    islandRadius: 8,
  },
  {
    id: 'rotatoria_metro_nesima',
    name: 'Rotatoria Metro Nesima (FCE) · Viale Lorenzo Bolano',
    x: PT_METRO_NESIMA[0],
    z: PT_METRO_NESIMA[1],
    radius: 22,
    kind: 'roundabout',
    islandRadius: 9,
  },
  {
    id: 'rotatoria_san_nullo',
    name: 'Rotatoria San Nullo · Via Sebastiano Catania',
    x: PT_SAN_NULLO[0],
    z: PT_SAN_NULLO[1],
    radius: 19,
    kind: 'roundabout',
    islandRadius: 7.5,
  },
  {
    id: 'rotatoria_monte_po',
    name: 'Rotatoria Monte Po · Via Palermo',
    x: PT_MONTE_PO[0],
    z: PT_MONTE_PO[1],
    radius: 22,
    kind: 'roundabout',
    islandRadius: 9,
  },
  {
    id: 'incrocio_palermo_rapisardi',
    name: 'Incrocio Via Palermo · Viale Mario Rapisardi',
    x: PT_PALERMO_RAPISARDI[0],
    z: PT_PALERMO_RAPISARDI[1],
    radius: 14,
    kind: 'intersection',
  },
] as const;

export const OVEST_NESIMA_LANDMARKS: readonly OvestNesimaLandmark[] = [
  {
    id: 'piazza_eroi_ungheria',
    name: "Piazza Eroi d'Ungheria · Nesima",
    x: PT_EROI_UNGHERIA[0],
    z: PT_EROI_UNGHERIA[1],
  },
  {
    id: 'piazza_risorgimento',
    name: 'Piazza Risorgimento · Corso Indipendenza',
    x: PT_RISORGIMENTO[0],
    z: PT_RISORGIMENTO[1],
  },
  {
    id: 'metro_nesima',
    name: 'Stazione Metro Nesima (FCE) · Viale Lorenzo Bolano',
    x: PT_METRO_NESIMA[0],
    z: PT_METRO_NESIMA[1],
  },
  {
    id: 'rotatoria_san_nullo',
    name: 'Rotatoria San Nullo · Via Sebastiano Catania',
    x: PT_SAN_NULLO[0],
    z: PT_SAN_NULLO[1],
  },
  {
    id: 'monte_po',
    name: 'Monte Po · Via Palermo',
    x: PT_MONTE_PO[0],
    z: PT_MONTE_PO[1],
  },
  {
    id: 'piazza_palestro',
    name: 'Piazza Palestro (Il Fortino) · Via Palermo',
    x: PT_PALESTRO[0],
    z: PT_PALESTRO[1],
  },
  {
    id: 'viale_tirreno',
    name: 'Viale Tirreno · Trappeto Nord',
    x: PT_VIALE_TIRRENO[0],
    z: PT_VIALE_TIRRENO[1],
  },
  {
    id: 'san_giovanni_galermo',
    name: 'San Giovanni Galermo · Via Galermo',
    x: PT_SAN_GIOVANNI_GALERMO[0],
    z: PT_SAN_GIOVANNI_GALERMO[1],
  },
] as const;

export const OVEST_NESIMA_POLYLINES: readonly StreetPolyline[] = [
  {
    id: 'ovest_viale_rapisardi_ovest',
    name: 'Viale Mario Rapisardi Ovest · Nesima',
    width: 9.6,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      PT_CIBALI_RAPISARDI_W,
      l2g(-725, -650),
      l2g(-910, -650.5),
      l2g(-1100, -651.5),
      l2g(-1266.6, -652.3),
      PT_EROI_UNGHERIA,
      l2g(-1322.6, -651.5),
      l2g(-1429, -652.1),
      PT_PALERMO_RAPISARDI,
    ],
  },
  {
    id: 'ovest_via_palermo',
    name: 'Via Palermo · San Leone · Monte Po',
    width: 9.0,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      PT_PALESTRO,
      l2g(-577.1, -88.7),
      l2g(-639.7, -86.7),
      l2g(-891.1, -80.7),
      l2g(-938.9, -81.9),
      l2g(-1146, -289),
      l2g(-1353.8, -497.2),
      l2g(-1415.6, -554.5),
      l2g(-1438.6, -600),
      l2g(-1441.9, -640.7),
      PT_PALERMO_RAPISARDI,
      l2g(-1446, -753.9),
      l2g(-1511.5, -796.8),
      PT_MONTE_PO,
      l2g(-1624.9, -927.7),
      l2g(-1657.8, -935.3),
    ],
  },
  {
    id: 'ovest_corso_indipendenza',
    name: "Corso Indipendenza · Piazza Risorgimento · Piazza Eroi d'Ungheria",
    width: 10.5,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      PT_RISORGIMENTO,
      l2g(-649.3, -216.9),
      l2g(-730.6, -224.5),
      l2g(-803.4, -241.5),
      l2g(-827.6, -249.1),
      l2g(-927.5, -284.2),
      l2g(-975.3, -310),
      l2g(-1025.5, -345.9),
      l2g(-1200.5, -526.1),
      l2g(-1273, -618.2),
      PT_EROI_UNGHERIA,
    ],
  },
  {
    id: 'ovest_corso_indipendenza_nord',
    name: 'Corso Indipendenza Nord · Via Michele Scammacca (Nesima)',
    width: 9.6,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      PT_EROI_UNGHERIA,
      l2g(-1250, -790),
      l2g(-1202, -932),
      PT_METRO_NESIMA,
    ],
  },
  {
    id: 'ovest_viale_bolano',
    name: 'Viale Lorenzo Bolano · Circonvallazione Ovest · Nesima',
    width: 10.5,
    roadClass: 'peripheral',
    major: true,
    customRender: true,
    points: [
      PT_CIBALI_BOLANO_W,
      l2g(-788, -1178),
      PT_SAN_NULLO,
      l2g(-1000, -1088),
      l2g(-1131, -1068.8),
      PT_METRO_NESIMA,
      l2g(-1168.2, -1068.6),
      l2g(-1364.4, -1038.8),
      l2g(-1495, -1004),
      PT_MONTE_PO,
    ],
  },
  {
    id: 'ovest_via_sebastiano_catania',
    name: 'Via Sebastiano Catania · San Nullo · Galermo',
    width: 8.0,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      PT_CIBALI_CIFALI_W,
      l2g(-725.5, -932.4),
      l2g(-753.7, -951.2),
      l2g(-779.4, -999.1),
      l2g(-784.2, -1017.8),
      l2g(-806.8, -1039.4),
      l2g(-813.8, -1063.1),
      l2g(-847.5, -1103.6),
      PT_SAN_NULLO,
      l2g(-869.7, -1127.4),
      l2g(-883.3, -1179.6),
      l2g(-917.8, -1209.5),
      l2g(-939.3, -1259.8),
      l2g(-956, -1312.4),
      l2g(-957.3, -1342.2),
      l2g(-958.6, -1370.1),
      l2g(-978, -1414.9),
      l2g(-1006.2, -1436.7),
      l2g(-1017, -1458.7),
      l2g(-972.7, -1499.3),
      l2g(-954, -1536.2),
      l2g(-920.4, -1579.8),
      l2g(-889, -1665),
      l2g(-868.1, -1773.1),
      l2g(-838.6, -1814.1),
      l2g(-796.2, -1844.2),
    ],
  },
  {
    id: 'ovest_via_san_nullo',
    name: 'Via San Nullo · Trappeto',
    width: 7.6,
    roadClass: 'center',
    customRender: true,
    points: [
      PT_CIBALI_BOLANO_W,
      l2g(-749.8, -1276.8),
      l2g(-765.6, -1286.3),
      l2g(-797.1, -1296.9),
      l2g(-843.1, -1298.8),
      l2g(-894.2, -1316.8),
      l2g(-925.4, -1335.2),
      l2g(-957.3, -1342.2),
    ],
  },
  {
    id: 'ovest_via_galermo',
    name: 'Via Galermo · San Giovanni Galermo',
    width: 8.0,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      l2g(-564, -1245),
      l2g(-546.1, -1320.6),
      l2g(-531.8, -1359.8),
      l2g(-530.3, -1386.2),
      l2g(-516.9, -1410.6),
      l2g(-536.8, -1431.8),
      l2g(-583.6, -1448.2),
      l2g(-599.2, -1480.9),
      l2g(-609.2, -1513.3),
      l2g(-625, -1527),
      l2g(-634.4, -1529.5),
      l2g(-660.3, -1593.5),
      l2g(-701.5, -1638.5),
      l2g(-717.2, -1690.2),
      l2g(-725, -1725),
      l2g(-744.9, -1747.7),
      l2g(-796.2, -1844.2),
      l2g(-808.8, -1943.5),
      l2g(-767.1, -2053.5),
      l2g(-766.5, -2107.9),
      PT_SAN_GIOVANNI_GALERMO,
      l2g(-770.2, -2242.6),
      l2g(-804.9, -2296.1),
    ],
  },
  {
    id: 'ovest_viale_tirreno',
    name: 'Viale Tirreno · Trappeto Nord',
    width: 8.5,
    roadClass: 'bus-corridor',
    customRender: true,
    points: [
      l2g(-625, -1527),
      l2g(-597.4, -1526.5),
      l2g(-574.6, -1530.4),
      l2g(-549.5, -1546.3),
      l2g(-539, -1576.5),
      l2g(-552.5, -1608.8),
      l2g(-584.2, -1647.9),
      l2g(-575.3, -1673.9),
      l2g(-546.9, -1699.2),
      l2g(-496.8, -1805.8),
      l2g(-473, -1835),
      l2g(-497.4, -1873.4),
      l2g(-524.4, -1890.4),
      l2g(-549.7, -1890),
      l2g(-666.1, -1855.8),
      l2g(-691.7, -1833.2),
      l2g(-697.3, -1802.2),
      l2g(-690.5, -1772.5),
      l2g(-694.1, -1752.4),
      l2g(-710.2, -1733.4),
      l2g(-725, -1725),
    ],
  },
  {
    id: 'ovest_via_curia',
    name: 'Via Curia · Rapisardi · Corso Indipendenza',
    width: 6.5,
    roadClass: 'center',
    customRender: true,
    points: [
      l2g(-577.1, -88.7),
      l2g(-554.7, -172.4),
      l2g(-584.1, -238.1),
      l2g(-606.5, -253.3),
      l2g(-632, -269),
      l2g(-642.6, -278.9),
      l2g(-648.3, -304.1),
      l2g(-673.2, -304.7),
      l2g(-703.9, -312.3),
      l2g(-725.9, -326.3),
      l2g(-741.3, -338.2),
      l2g(-729.4, -350.8),
      l2g(-746.6, -411.5),
      l2g(-739.4, -471.7),
      l2g(-741, -505.3),
      l2g(-710.4, -647),
      l2g(-725, -650),
    ],
  },
  {
    id: 'ovest_via_aurora',
    name: 'Via Aurora · Piazza Risorgimento',
    width: 7.2,
    roadClass: 'center',
    customRender: true,
    points: [
      l2g(-639.7, -86.7),
      l2g(-634.5, -173.4),
      PT_RISORGIMENTO,
      l2g(-632, -269),
    ],
  },
  {
    id: 'ovest_via_giuseppe_fava_sud',
    name: 'Via Giuseppe Fava Sud · Piazza Palestro',
    width: 7.2,
    roadClass: 'center',
    customRender: true,
    points: [
      PT_PALESTRO,
      l2g(-432, -180),
      l2g(-424, -320),
      l2g(-420, -445),
      l2g(-418, -500),
      PT_CIBALI_RAPISARDI_S,
    ],
  },
  {
    id: 'ovest_via_ammiraglio_toscano',
    name: 'Via Ammiraglio Toscano · San Leone',
    width: 7.0,
    roadClass: 'center',
    customRender: true,
    points: [
      l2g(-1025.5, -345.9),
      l2g(-885, -385),
      l2g(-746.6, -411.5),
      l2g(-580, -430),
      l2g(-420, -445),
      PT_CIBALI_RAPISARDI_E,
    ],
  },
] as const;

function computeOvestNesimaBounds() {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const poly of OVEST_NESIMA_POLYLINES) {
    const pad = poly.width * 0.5 + 12;
    for (const [x, z] of poly.points) {
      if (x - pad < minX) minX = x - pad;
      if (x + pad > maxX) maxX = x + pad;
      if (z - pad < minZ) minZ = z - pad;
      if (z + pad > maxZ) maxZ = z + pad;
    }
  }
  for (const j of OVEST_NESIMA_JUNCTIONS) {
    const pad = j.radius + 12;
    if (j.x - pad < minX) minX = j.x - pad;
    if (j.x + pad > maxX) maxX = j.x + pad;
    if (j.z - pad < minZ) minZ = j.z - pad;
    if (j.z + pad > maxZ) maxZ = j.z + pad;
  }
  return {
    minX: Math.floor(minX),
    maxX: Math.ceil(maxX),
    minZ: Math.floor(minZ),
    maxZ: Math.ceil(maxZ),
  } as const;
}

export const OVEST_NESIMA_BOUNDS = computeOvestNesimaBounds();

function distToSegSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  if (len2 < 1e-6) return (px - ax) * (px - ax) + (pz - az) * (pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2));
  const cx = ax + t * dx;
  const cz = az + t * dz;
  return (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
}

/**
 * Returns true if world coordinate (x, z) sits on any Western Catania / Nesima
 * road carriageway or junction disk (+ optional extraMargin).
 */
export function isPointInOvestNesimaRoad(x: number, z: number, extraMargin = 0): boolean {
  const pad = extraMargin + 32;
  if (
    x < OVEST_NESIMA_BOUNDS.minX - pad ||
    x > OVEST_NESIMA_BOUNDS.maxX + pad ||
    z < OVEST_NESIMA_BOUNDS.minZ - pad ||
    z > OVEST_NESIMA_BOUNDS.maxZ + pad
  ) {
    return false;
  }

  for (let i = 0; i < OVEST_NESIMA_JUNCTIONS.length; i++) {
    const j = OVEST_NESIMA_JUNCTIONS[i];
    const r = j.radius + extraMargin;
    const dx = x - j.x;
    const dz = z - j.z;
    if (dx * dx + dz * dz <= r * r) return true;
  }

  for (let i = 0; i < OVEST_NESIMA_POLYLINES.length; i++) {
    const poly = OVEST_NESIMA_POLYLINES[i];
    const halfW = poly.width * 0.5 + extraMargin;
    const halfW2 = halfW * halfW;
    const pts = poly.points;
    for (let j = 0; j < pts.length - 1; j++) {
      if (distToSegSq(x, z, pts[j][0], pts[j][1], pts[j + 1][0], pts[j + 1][1]) <= halfW2) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Ground elevation (Y) along Western Catania & Nesima roads and roundabouts.
 * Strictly returns `null` outside roads and junctions so Cibali, Hero Zones, and
 * OSM-streamed neighborhoods retain their own elevation.
 */
export function ovestNesimaGroundHeight(x: number, z: number, _sidewalk = 0.24): number | null {
  if (
    x < OVEST_NESIMA_BOUNDS.minX - 32 ||
    x > OVEST_NESIMA_BOUNDS.maxX + 32 ||
    z < OVEST_NESIMA_BOUNDS.minZ - 32 ||
    z > OVEST_NESIMA_BOUNDS.maxZ + 32
  ) {
    return null;
  }

  for (let i = 0; i < OVEST_NESIMA_JUNCTIONS.length; i++) {
    const j = OVEST_NESIMA_JUNCTIONS[i];
    if (j.islandRadius && j.islandRadius > 0.5) {
      const ir = j.islandRadius + 0.35;
      const dx = x - j.x;
      const dz = z - j.z;
      if (dx * dx + dz * dz <= ir * ir) {
        return 0.26;
      }
    }
  }

  if (isPointInOvestNesimaRoad(x, z, 0.25)) {
    return 0.066;
  }

  if (isPointInOvestNesimaRoad(x, z, 0.7)) {
    return 0.22;
  }

  return null;
}

/**
 * Toponymy resolver for Western Catania & Nesima roads and junctions.
 * Strictly returns `null` outside roads and junctions so surrounding districts keep their names.
 */
export function ovestNesimaLocationName(x: number, z: number): string | null {
  let bestUsoDist = Infinity;
  for (const [px, pz] of USODIMARE_MEDIAN_POSTS) {
    const d = Math.hypot(x - px, z - pz);
    if (d < bestUsoDist) bestUsoDist = d;
  }
  let bestBolanoDist = Infinity;
  for (const [px, pz] of BOLANO_MEDIAN_POSTS) {
    const d = Math.hypot(x - px, z - pz);
    if (d < bestBolanoDist) bestBolanoDist = d;
  }
  if (bestBolanoDist <= 24.0 && bestBolanoDist <= bestUsoDist) {
    return 'Viale Lorenzo Bolano · Circonvallazione';
  }
  if (bestUsoDist <= 24.0) {
    return 'Viale Antoniotto Usodimare · Circonvallazione';
  }

  if (
    x < OVEST_NESIMA_BOUNDS.minX - 36 ||
    x > OVEST_NESIMA_BOUNDS.maxX + 36 ||
    z < OVEST_NESIMA_BOUNDS.minZ - 36 ||
    z > OVEST_NESIMA_BOUNDS.maxZ + 36
  ) {
    return null;
  }

  for (let i = 0; i < OVEST_NESIMA_JUNCTIONS.length; i++) {
    const j = OVEST_NESIMA_JUNCTIONS[i];
    const r = j.radius + 3.2;
    const dx = x - j.x;
    const dz = z - j.z;
    if (dx * dx + dz * dz <= r * r) {
      return j.name;
    }
  }

  let bestName: string | null = null;
  let bestClearance = Infinity;
  for (let i = 0; i < OVEST_NESIMA_POLYLINES.length; i++) {
    const poly = OVEST_NESIMA_POLYLINES[i];
    const halfW = poly.width * 0.5;
    const pts = poly.points;
    let minD2 = Infinity;
    for (let j = 0; j < pts.length - 1; j++) {
      const d2 = distToSegSq(x, z, pts[j][0], pts[j][1], pts[j + 1][0], pts[j + 1][1]);
      if (d2 < minD2) minD2 = d2;
    }
    const clearance = Math.sqrt(minD2) - halfW;
    if (clearance <= 3.2 && clearance < bestClearance) {
      bestClearance = clearance;
      bestName = poly.name;
    }
  }

  return bestName;
}

export const USODIMARE_MEDIAN_POSTS: readonly MedianPostSpec[] = [
  [-2057.1, -2219.7, 1.88],
  [-2015.6, -2227.8, 1.75],
  [-1982.7, -2233.7, 1.75],
  [-1955.9, -2238.4, 1.75],
  [-1929.2, -2243.2, 1.75],
  [-1902.5, -2248.2, 1.75],
  [-1876.4, -2253.0, 1.75],
  [-1853.2, -2257.4, 1.75],
  [-2149.4, -2145.3, -0.3],
  [-2161.3, -2119.3, -0.41],
  [-2173.3, -2092.0, -0.41],
  [-2185.4, -2064.7, -0.41],
  [-2200.5, -2031.6, -0.46],
  [-2215.8, -2004.4, -0.61],
  [-2229.7, -1986.6, -0.88],
  [-2264.6, -1956.6, -0.92],
  [-2286.7, -1941.3, -0.97],
  [-2310.3, -1929.1, -1.05],
  [-2340.0, -1916.6, -1.2],
  [-2371.2, -1904.5, -1.2],
  [-2399.8, -1893.5, -1.2],
  [-2428.3, -1882.5, -1.2],
  [-2456.8, -1871.4, -1.2],
] as const;

export const BOLANO_MEDIAN_POSTS: readonly MedianPostSpec[] = [
  [-2477.8, -1863.3, -1.2],
  [-2521.7, -1846.6, -1.21],
  [-2546.5, -1837.2, -1.21],
  [-2571.4, -1827.8, -1.21],
  [-2596.2, -1818.4, -1.21],
  [-2621.0, -1809.0, -1.21],
  [-2645.9, -1799.6, -1.21],
  [-2670.7, -1790.1, -1.21],
  [-2695.5, -1780.7, -1.21],
  [-2720.4, -1771.3, -1.21],
  [-2750.7, -1759.8, -1.21],
  [-2774.1, -1751.0, -1.2],
  [-2816.3, -1734.9, -1.21],
  [-2840.8, -1725.6, -1.21],
  [-2865.3, -1716.3, -1.21],
  [-2889.9, -1707.0, -1.21],
  [-2914.4, -1697.7, -1.21],
  [-2938.9, -1688.3, -1.21],
  [-2963.4, -1679.0, -1.21],
  [-2990.2, -1668.8, -1.21],
  [-3019.2, -1657.7, -1.21],
  [-3056.6, -1643.3, -1.2],
  [-3084.0, -1629.8, -1.31],
] as const;
