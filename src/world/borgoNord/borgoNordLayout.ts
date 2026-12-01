import type { StreetPolyline } from '../streetPolylines';
import type { RoadJunctionSpec } from '../roadRibbonBuilder';

/**
 * Pure Three.js-free geospatial road-network layout for Northern Catania:
 * Borgo-Sanzio, Vulcania, Cittadella Universitaria, Policlinico, Tondo Gioeni,
 * Barriera del Bosco, Canalicchio, Trappeto, and Leucatia.
 *
 * Anchored seamlessly to Catania Hero Zone junctions:
 *  - Via Etnea axis x = 0 (z = -671 Piazza Roma, z = -1000 Piazza Cavour, z = -1245 Tondo Gioeni)
 *  - Viale XX Settembre Via Caronda crossing (x = 36, z = -665.9 / -671)
 *  - Piazza Trento / Corso Italia (x = 242.6, z = -636.6)
 *  - Quartiere Cibali links at x = -195 (z = -1000 Via Ingegnere, z = -1245 V.le Lorenzo Bolano)
 *    and Metro Cibali / Via Cibele (x = -480, z = -1095 / x = -448, z = -1245).
 *
 * North of Circonvallazione (z <= -1245) and west through Policlinico/Cittadella,
 * waypoints follow true OSM-projected curvature up to Barriera del Bosco / Gravina / Canalicchio.
 */

export interface BorgoNordLandmark {
  name: string;
  x: number;
  z: number;
}

export const BORGO_NORD_BOUNDS = {
  minX: -510,
  maxX: 880,
  minZ: -2245,
  maxZ: -630,
} as const;

/**
 * Major & crosstown junctions in Northern Catania (roundabouts & urban plazas).
 */
export const BORGO_NORD_JUNCTIONS: readonly RoadJunctionSpec[] = [
  {
    id: 'tondo_gioeni',
    name: 'Tondo Gioeni · Circonvallazione',
    x: 0,
    z: -1245,
    radius: 22,
    kind: 'roundabout',
    islandRadius: 10.5,
  },
  {
    id: 'piazza_aldo_moro',
    name: 'Piazza Aldo Moro · Vulcania',
    x: 296,
    z: -1015,
    radius: 20,
    kind: 'plaza',
  },
  {
    id: 'rotatoria_policlinico',
    name: 'Rotatoria Policlinico · Via Santa Sofia',
    x: -413,
    z: -1243.5,
    radius: 18,
    kind: 'roundabout',
    islandRadius: 8.5,
  },
  {
    id: 'piazza_del_carmelo',
    name: 'Piazza del Carmelo · Barriera del Bosco',
    x: -20.3,
    z: -1901.2,
    radius: 18,
    kind: 'plaza',
  },
  {
    id: 'rotatoria_canalicchio',
    name: 'Rotatoria Canalicchio · Via Carnazza',
    x: 414.7,
    z: -1775.9,
    radius: 18,
    kind: 'roundabout',
    islandRadius: 8.0,
  },
] as const;

/**
 * Complete Northern Catania georeferenced street polylines.
 * All entries carry `customRender: true` so `borgoNordModule.ts` owns 3D road rendering
 * while `City.ts`, traffic, minimap, and toponymy consume them uniformly.
 */
export const BORGO_NORD_POLYLINES: readonly StreetPolyline[] = [
  {
    id: 'borgo_via_caronda',
    name: 'Via Caronda',
    width: 7.4,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      [36.0, -665.9],
      [36.8, -671.0],
      [43.0, -735.0],
      [48.5, -799.5],
      [50.5, -820.0],
      [57.5, -900.0],
      [66.5, -1000.0],
      [75.5, -1103.4],
      [77.0, -1116.2],
      [81.0, -1180.0],
      [82.0, -1245.0],
      [75.0, -1287.5],
    ],
  },
  {
    id: 'borgo_via_passo_gravina',
    name: 'Via Passo Gravina',
    width: 8.0,
    roadClass: 'peripheral',
    major: true,
    customRender: true,
    points: [
      [-12.0, -1000.0],
      [-16.4, -1035.4],
      [-23.4, -1058.4],
      [-30.1, -1069.2],
      [-51.4, -1085.1],
      [-55.3, -1162.9],
      [-71.7, -1205.3],
      [-78.2, -1241.3],
      [-68.0, -1268.0],
      [-58.0, -1284.0],
      [-63.0, -1291.5],
      [-67.6, -1329.7],
      [-74.6, -1352.0],
      [-91.8, -1386.0],
      [-97.5, -1422.2],
      [-96.9, -1446.6],
      [-89.5, -1484.0],
      [-68.3, -1547.7],
      [-43.5, -1591.4],
      [-39.9, -1619.3],
      [-49.8, -1639.6],
      [-132.6, -1758.1],
      [-147.3, -1781.2],
      [-153.7, -1791.1],
      [-192.8, -1867.9],
      [-206.9, -1913.6],
      [-210.9, -1941.5],
      [-196.6, -1976.2],
      [-195.5, -1985.4],
      [-208.3, -2023.7],
      [-219.2, -2047.1],
      [-232.7, -2070.2],
      [-240.8, -2100.6],
      [-228.9, -2143.0],
      [-218.3, -2147.7],
      [-192.3, -2138.6],
      [-162.7, -2136.4],
    ],
  },
  {
    id: 'borgo_via_passo_gravina_fasano',
    name: 'Via Passo Gravina · Traversa Fasano',
    width: 6.4,
    roadClass: 'center',
    major: false,
    customRender: true,
    points: [
      [-153.7, -1791.1],
      [-153.3, -1821.9],
      [-136.3, -1827.3],
      [-95.0, -1832.4],
    ],
  },
  {
    id: 'borgo_via_vincenzo_giuffrida',
    name: 'Via Vincenzo Giuffrida',
    width: 8.6,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      [242.6, -636.6],
      [244.5, -658.0],
      [258.0, -779.0],
      [270.0, -868.0],
      [285.0, -950.0],
      [296.0, -1015.0],
      [318.0, -1110.0],
      [345.0, -1200.0],
      [365.7, -1287.3],
      [380.0, -1395.0],
      [393.0, -1515.0],
      [405.0, -1645.0],
      [414.7, -1775.9],
    ],
  },
  {
    id: 'borgo_via_etnea_nord_tondo',
    name: 'Via Etnea Nord',
    width: 8.4,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      [0.0, -1245.0],
      [0.0, -1291.0],
      [-5.4, -1301.7],
    ],
  },
  {
    id: 'borgo_via_del_bosco',
    name: 'Via del Bosco (Barriera)',
    width: 7.8,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      [-5.4, -1301.7],
      [-12.4, -1305.5],
      [-15.9, -1315.0],
      [-12.9, -1340.0],
      [-9.5, -1360.7],
      [-3.0, -1374.0],
      [-3.9, -1398.0],
      [-32.1, -1460.2],
      [51.6, -1516.5],
      [57.2, -1535.6],
      [61.1, -1801.6],
      [46.3, -1827.3],
      [-20.3, -1901.2],
      [-22.2, -1909.5],
      [-14.0, -2030.3],
      [9.3, -2075.7],
      [17.9, -2092.7],
    ],
  },
  {
    id: 'borgo_via_etnea_nord_gravina',
    name: 'Via Etnea Nord · Barriera / Gravina',
    width: 7.8,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      [17.9, -2092.7],
      [-70.4, -2148.4],
      [-95.9, -2163.6],
      [-111.6, -2164.7],
      [-156.1, -2151.3],
      [-179.6, -2158.0],
      [-214.2, -2196.7],
      [-233.2, -2212.4],
      [-259.7, -2236.3],
    ],
  },
  {
    id: 'borgo_via_santa_sofia_ovest',
    name: 'Via Santa Sofia (Policlinico · Cittadella)',
    width: 7.6,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      [-499.3, -995.0],
      [-487.2, -1052.3],
      [-478.7, -1074.2],
      [-480.0, -1095.5],
      [-442.2, -1116.0],
      [-431.1, -1130.3],
      [-431.4, -1185.4],
      [-420.4, -1209.4],
      [-413.0, -1243.5],
      [-420.5, -1300.0],
      [-411.3, -1342.5],
      [-396.6, -1373.0],
      [-389.5, -1396.9],
      [-383.7, -1429.1],
      [-384.1, -1439.1],
      [-398.9, -1482.7],
      [-404.2, -1517.8],
      [-429.7, -1613.8],
      [-432.3, -1633.5],
      [-430.2, -1647.9],
      [-420.9, -1657.5],
      [-401.1, -1693.3],
      [-407.2, -1770.0],
      [-404.7, -1779.9],
      [-372.4, -1862.5],
      [-361.1, -1904.1],
      [-351.6, -1923.9],
      [-339.9, -1934.7],
      [-322.5, -1940.1],
      [-308.1, -1939.7],
      [-292.5, -1934.6],
      [-206.9, -1913.6],
    ],
  },
  {
    id: 'borgo_via_santa_sofia_est',
    name: 'Via Santa Sofia (Cittadella Universitaria Est)',
    width: 6.8,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      [-374.6, -1217.9],
      [-391.4, -1219.9],
      [-402.6, -1226.2],
      [-408.4, -1236.1],
      [-412.5, -1265.3],
      [-409.8, -1337.1],
      [-392.0, -1377.2],
      [-380.3, -1435.4],
      [-418.1, -1589.9],
      [-423.7, -1627.3],
      [-420.5, -1651.6],
      [-398.0, -1692.7],
      [-400.1, -1768.8],
      [-404.7, -1779.9],
    ],
  },
  {
    id: 'borgo_viale_andrea_doria_nord',
    name: 'Viale Andrea Doria (Circonvallazione Nord)',
    width: 7.0,
    roadClass: 'peripheral',
    major: true,
    customRender: true,
    points: [
      [0.0, -1252.0],
      [-24.0, -1296.0],
      [-63.0, -1291.5],
      [-163.0, -1282.0],
      [-231.6, -1261.0],
      [-280.0, -1255.0],
      [-327.2, -1232.0],
      [-357.8, -1223.0],
      [-395.6, -1218.0],
      [-415.0, -1219.5],
      [-413.0, -1243.5],
    ],
  },
  {
    id: 'borgo_viale_andrea_doria_sud',
    name: 'Viale Andrea Doria (Circonvallazione Sud)',
    width: 7.0,
    roadClass: 'peripheral',
    major: true,
    customRender: true,
    points: [
      [-413.0, -1243.5],
      [-406.0, -1212.5],
      [-356.0, -1215.5],
      [-325.0, -1224.5],
      [-278.0, -1247.5],
      [-230.0, -1253.5],
      [-162.5, -1274.5],
      [-58.0, -1284.0],
      [-14.0, -1289.0],
      [0.0, -1245.0],
    ],
  },
  {
    id: 'borgo_circonvallazione_cibali_link',
    name: 'Viale Andrea Doria · Raccordo Cibali',
    width: 8.2,
    roadClass: 'peripheral',
    major: true,
    customRender: true,
    points: [
      [-448.0, -1245.0],
      [-413.0, -1243.5],
    ],
  },
  {
    id: 'borgo_circonvallazione_bolano_link',
    name: 'Viale Andrea Doria · Raccordo Viale Lorenzo Bolano',
    width: 8.2,
    roadClass: 'peripheral',
    major: true,
    customRender: true,
    points: [
      [-195.0, -1245.0],
      [-162.5, -1274.5],
    ],
  },
  {
    id: 'borgo_viale_odorico_pordenone_nord',
    name: 'Viale Odorico da Pordenone (Circonvallazione Nord)',
    width: 7.2,
    roadClass: 'peripheral',
    major: true,
    customRender: true,
    points: [
      [0.0, -1252.0],
      [48.0, -1280.0],
      [75.0, -1288.0],
      [116.5, -1303.0],
      [193.1, -1319.0],
      [215.4, -1321.0],
      [339.1, -1297.0],
      [365.7, -1287.3],
    ],
  },
  {
    id: 'borgo_viale_odorico_pordenone_sud',
    name: 'Viale Odorico da Pordenone (Circonvallazione Sud)',
    width: 7.2,
    roadClass: 'peripheral',
    major: true,
    customRender: true,
    points: [
      [0.0, -1245.0],
      [52.0, -1272.0],
      [75.0, -1280.5],
      [171.5, -1309.0],
      [212.3, -1311.5],
      [244.8, -1309.5],
      [365.7, -1287.3],
    ],
  },
  {
    id: 'borgo_via_leucatia',
    name: 'Via Leucatia',
    width: 6.8,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      [171.5, -1309.0],
      [160.0, -1410.0],
      [151.0, -1503.7],
      [154.3, -1534.1],
      [178.0, -1572.0],
      [192.1, -1614.0],
      [183.8, -1660.4],
      [192.3, -1704.7],
      [184.5, -1796.1],
      [184.8, -1873.5],
      [186.2, -1889.0],
      [195.3, -1913.5],
      [221.4, -1939.5],
      [225.9, -1943.5],
      [237.9, -1971.6],
    ],
  },
  {
    id: 'borgo_via_pietro_novelli',
    name: 'Via Pietro Novelli',
    width: 7.4,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      [414.7, -1775.9],
      [185.0, -1862.0],
      [50.4, -1904.4],
      [-14.3, -1910.0],
      [-20.3, -1901.2],
    ],
  },
  {
    id: 'borgo_via_carnazza',
    name: 'Via Carnazza (Canalicchio · Trappeto)',
    width: 7.4,
    roadClass: 'peripheral',
    major: true,
    customRender: true,
    points: [
      [414.7, -1775.9],
      [527.1, -1837.3],
      [553.7, -1838.4],
      [585.8, -1845.6],
      [637.7, -1871.4],
      [714.2, -1891.3],
      [730.9, -1893.0],
      [763.4, -1898.6],
      [797.6, -1925.5],
      [865.7, -1967.4],
    ],
  },
  {
    id: 'borgo_via_monserrato',
    name: 'Via Monserrato',
    width: 6.4,
    roadClass: 'center',
    major: false,
    customRender: true,
    points: [
      [0.0, -799.5],
      [48.5, -795.0],
      [141.6, -785.4],
    ],
  },
  {
    id: 'borgo_via_gabriele_dannunzio',
    name: "Via Gabriele D'Annunzio",
    width: 6.8,
    roadClass: 'bus-corridor',
    major: false,
    customRender: true,
    points: [
      [141.6, -785.4],
      [258.0, -779.0],
      [542.6, -764.2],
    ],
  },
  {
    id: 'borgo_via_imbriani',
    name: 'Via Matteo Renato Imbriani',
    width: 6.6,
    roadClass: 'center',
    major: false,
    customRender: true,
    points: [
      [52.0, -644.5],
      [73.2, -653.7],
      [81.9, -661.0],
      [92.9, -673.4],
      [108.9, -705.9],
      [113.4, -707.4],
      [130.8, -754.9],
      [141.6, -785.4],
      [210.8, -970.9],
      [236.0, -1015.0],
      [296.0, -1015.0],
    ],
  },
  {
    id: 'borgo_via_canfora',
    name: 'Via Canfora',
    width: 6.4,
    roadClass: 'center',
    major: false,
    customRender: true,
    points: [
      [0.0, -810.0],
      [50.5, -820.0],
      [140.0, -841.4],
      [270.0, -868.0],
      [352.6, -883.8],
    ],
  },
] as const;

export const BORGO_NORD_LANDMARKS: readonly BorgoNordLandmark[] = [
  { name: 'Tondo Gioeni · Circonvallazione', x: 0, z: -1245 },
  { name: 'Piazza Aldo Moro · Vulcania', x: 296, z: -1015 },
  { name: 'Policlinico Universitario · Via Santa Sofia', x: -413, z: -1243.5 },
  { name: 'Cittadella Universitaria · Via Santa Sofia', x: -392, z: -1377.2 },
  { name: 'Parco Gioeni · Via del Bosco', x: -12.9, z: -1340 },
  { name: 'Piazza del Carmelo · Barriera del Bosco', x: -20.3, z: -1901.2 },
  { name: 'Rotatoria Canalicchio · Via Carnazza', x: 414.7, z: -1775.9 },
  { name: 'Via Passo Gravina · Fasano', x: -91.8, z: -1386 },
  { name: 'Via Caronda · Borgo Nord', x: 66.5, z: -1000 },
  { name: 'Via Vincenzo Giuffrida · Borgo-Sanzio', x: 258, z: -779 },
  { name: 'Via Leucatia · Barriera', x: 184.5, z: -1796.1 },
  { name: 'Via Carnazza · Trappeto', x: 637.7, z: -1871.4 },
] as const;

function distSqPointToSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-8) {
    const ex = px - ax;
    const ez = pz - az;
    return ex * ex + ez * ez;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  const cx = ax + t * dx;
  const cz = az + t * dz;
  const ex = px - cx;
  const ez = pz - cz;
  return ex * ex + ez * ez;
}

function segmentWidthAt(poly: StreetPolyline, segIdx: number): number {
  const sw = poly.segmentWidths;
  if (sw && segIdx >= 0 && segIdx < sw.length) {
    return sw[segIdx];
  }
  return poly.width;
}

function withinBorgoNordBounds(x: number, z: number, pad = 28): boolean {
  return (
    x >= BORGO_NORD_BOUNDS.minX - pad &&
    x <= BORGO_NORD_BOUNDS.maxX + pad &&
    z >= BORGO_NORD_BOUNDS.minZ - pad &&
    z <= BORGO_NORD_BOUNDS.maxZ + pad
  );
}

/**
 * Returns true if world point (x, z) lies on any Northern Catania roadway or junction
 * (plus optional `extraMargin` in meters).
 */
export function isPointInBorgoNordRoad(x: number, z: number, extraMargin = 0): boolean {
  if (!withinBorgoNordBounds(x, z, extraMargin + 28)) {
    return false;
  }

  for (let i = 0; i < BORGO_NORD_JUNCTIONS.length; i++) {
    const j = BORGO_NORD_JUNCTIONS[i];
    const r = j.radius + extraMargin;
    const dx = x - j.x;
    const dz = z - j.z;
    if (dx * dx + dz * dz <= r * r) {
      return true;
    }
  }

  for (let i = 0; i < BORGO_NORD_POLYLINES.length; i++) {
    const poly = BORGO_NORD_POLYLINES[i];
    const pts = poly.points;
    for (let s = 0; s < pts.length - 1; s++) {
      const halfW = segmentWidthAt(poly, s) * 0.5 + extraMargin;
      const dSq = distSqPointToSegment(x, z, pts[s][0], pts[s][1], pts[s + 1][0], pts[s + 1][1]);
      if (dSq <= halfW * halfW) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Exact ground surface elevation (Y) across Northern Catania roads, junctions, and curb strips.
 * Returns `null` outside roads and junctions so surrounding terrain/Hero Zones stay untouched.
 */
export function borgoNordGroundHeight(x: number, z: number, _sidewalk = 0.24): number | null {
  if (!withinBorgoNordBounds(x, z, 28)) {
    return null;
  }

  for (let i = 0; i < BORGO_NORD_JUNCTIONS.length; i++) {
    const j = BORGO_NORD_JUNCTIONS[i];
    const dx = x - j.x;
    const dz = z - j.z;
    const distSq = dx * dx + dz * dz;
    if (j.islandRadius && j.islandRadius > 0.5 && distSq <= j.islandRadius * j.islandRadius) {
      return 0.26;
    }
    if (distSq <= j.radius * j.radius) {
      return j.kind === 'plaza' ? 0.08 : 0.066;
    }
  }

  if (isPointInBorgoNordRoad(x, z, 0.25)) {
    return 0.066;
  }

  // Low lava-stone curb strips immediately flanking carriageways (0.44 m wide)
  if (isPointInBorgoNordRoad(x, z, 0.72)) {
    return 0.22;
  }

  return null;
}

/**
 * High-precision street & junction toponymy for Northern Catania.
 * Returns `null` outside roads and junctions.
 */
export function borgoNordLocationName(x: number, z: number): string | null {
  if (!withinBorgoNordBounds(x, z, 28)) {
    return null;
  }

  let bestJunctionName: string | null = null;
  let bestJunctionClearance = Infinity;
  for (let i = 0; i < BORGO_NORD_JUNCTIONS.length; i++) {
    const j = BORGO_NORD_JUNCTIONS[i];
    const dist = Math.hypot(x - j.x, z - j.z);
    const clearance = dist - j.radius;
    if (clearance <= 3.0 && clearance < bestJunctionClearance) {
      bestJunctionClearance = clearance;
      bestJunctionName = j.name;
    }
  }
  if (bestJunctionName) {
    return bestJunctionName;
  }

  let bestStreetName: string | null = null;
  let bestStreetClearance = Infinity;
  const margin = 2.4;
  for (let i = 0; i < BORGO_NORD_POLYLINES.length; i++) {
    const poly = BORGO_NORD_POLYLINES[i];
    const pts = poly.points;
    for (let s = 0; s < pts.length - 1; s++) {
      const dist = Math.sqrt(
        distSqPointToSegment(x, z, pts[s][0], pts[s][1], pts[s + 1][0], pts[s + 1][1]),
      );
      const clearance = dist - segmentWidthAt(poly, s) * 0.5;
      if (clearance <= margin && clearance < bestStreetClearance) {
        bestStreetClearance = clearance;
        bestStreetName = poly.name;
      }
    }
  }

  return bestStreetName;
}
