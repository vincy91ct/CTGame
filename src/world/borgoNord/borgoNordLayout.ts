import type { StreetPolyline } from '../streetPolylines';
import type { RoadJunctionSpec } from '../roadRibbonBuilder';
import type { MedianPostSpec } from '../circonvallazioneShared';
import { legacyWorldToGeoWorld } from '../geoProjection';
import { CATANIA_Z, etneaLocalToWorld } from '../duomoEtneaLayout';
import { CORSO_METRICS, corsoPoint } from '../corsoItaliaLayout';
import { STADIO_ORIGIN } from '../stadio/stadioLayout';

/**
 * Pure Three.js-free 1:1 Pure Geographic North geospatial road-network layout for Northern Catania:
 * Borgo-Sanzio, Vulcania, Cittadella Universitaria, Policlinico, Tondo Gioeni,
 * Barriera del Bosco, Canalicchio, Trappeto, and Leucatia.
 */

export interface BorgoNordLandmark {
  name: string;
  x: number;
  z: number;
}

function l2g(oldX: number, oldZ: number): [number, number] {
  return legacyWorldToGeoWorld(oldX, oldZ);
}

function etneaPt(lx: number, lz: number): [number, number] {
  const p = etneaLocalToWorld(lx, lz);
  return [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10];
}

function cp(s: number, u = 0): [number, number] {
  const p = corsoPoint(s, u);
  return [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10];
}

const PT_CIBALI_CIRCONV_W = etneaPt(-98.0, CATANIA_Z.circonvallazione);
const PT_CIBALI_BOLANO_MID: [number, number] = [
  Math.round((STADIO_ORIGIN.x - 80) * 10) / 10,
  Math.round((STADIO_ORIGIN.z - 560) * 10) / 10,
];

const PT_TONDO_GIOENI = etneaPt(0, CATANIA_Z.circonvallazione);
const PT_TONDO_GIOENI_N = etneaPt(0, CATANIA_Z.circonvallazione - 16);
const PT_BORGO_ETNEA = etneaPt(-14, CATANIA_Z.piazzaCavourBorgo);
const PT_CARONDA_START = etneaPt(96, CATANIA_Z.vialeReginaMargherita);
const PT_TRENTO_N = cp(CORSO_METRICS.trentoS, -18);

const PT_ALDO_MORO = l2g(296, -1015);
const PT_POLICLINICO = l2g(-413, -1243.5);
const PT_PIAZZA_CARMELO = l2g(-20.3, -1901.2);
const PT_CANALICCHIO = l2g(414.7, -1775.9);
const PT_CIRCONV_GIUFFRIDA = l2g(365.7, -1287.3);

export const BORGO_NORD_JUNCTIONS: readonly RoadJunctionSpec[] = [
  {
    id: 'tondo_gioeni',
    name: 'Tondo Gioeni · Circonvallazione',
    x: PT_TONDO_GIOENI[0],
    z: PT_TONDO_GIOENI[1],
    radius: 24,
    kind: 'roundabout',
    islandRadius: 11.0,
  },
  {
    id: 'piazza_aldo_moro',
    name: 'Piazza Aldo Moro · Vulcania',
    x: PT_ALDO_MORO[0],
    z: PT_ALDO_MORO[1],
    radius: 20,
    kind: 'plaza',
  },
  {
    id: 'rotatoria_policlinico',
    name: 'Rotatoria Policlinico · Via Santa Sofia',
    x: PT_POLICLINICO[0],
    z: PT_POLICLINICO[1],
    radius: 19,
    kind: 'roundabout',
    islandRadius: 8.5,
  },
  {
    id: 'piazza_del_carmelo',
    name: 'Piazza del Carmelo · Barriera del Bosco',
    x: PT_PIAZZA_CARMELO[0],
    z: PT_PIAZZA_CARMELO[1],
    radius: 18,
    kind: 'plaza',
  },
  {
    id: 'rotatoria_canalicchio',
    name: 'Rotatoria Canalicchio · Via Carnazza',
    x: PT_CANALICCHIO[0],
    z: PT_CANALICCHIO[1],
    radius: 18,
    kind: 'roundabout',
    islandRadius: 8.0,
  },
] as const;

export const BORGO_NORD_POLYLINES: readonly StreetPolyline[] = [
  {
    id: 'borgo_via_caronda',
    name: 'Via Caronda',
    width: 7.4,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      PT_CARONDA_START,
      l2g(43.0, -735.0),
      l2g(48.5, -799.5),
      l2g(50.5, -820.0),
      l2g(57.5, -900.0),
      l2g(66.5, -1000.0),
      l2g(75.5, -1103.4),
      l2g(77.0, -1116.2),
      l2g(81.0, -1180.0),
      l2g(82.0, -1245.0),
      l2g(75.0, -1287.5),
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
      PT_BORGO_ETNEA,
      l2g(-16.4, -1035.4),
      l2g(-23.4, -1058.4),
      l2g(-30.1, -1069.2),
      l2g(-51.4, -1085.1),
      l2g(-55.3, -1162.9),
      l2g(-71.7, -1205.3),
      l2g(-78.2, -1241.3),
      l2g(-68.0, -1268.0),
      l2g(-58.0, -1284.0),
      l2g(-63.0, -1291.5),
      l2g(-67.6, -1329.7),
      l2g(-74.6, -1352.0),
      l2g(-91.8, -1386.0),
      l2g(-97.5, -1422.2),
      l2g(-96.9, -1446.6),
      l2g(-89.5, -1484.0),
      l2g(-68.3, -1547.7),
      l2g(-43.5, -1591.4),
      l2g(-39.9, -1619.3),
      l2g(-49.8, -1639.6),
      l2g(-132.6, -1758.1),
      l2g(-147.3, -1781.2),
      l2g(-153.7, -1791.1),
      l2g(-192.8, -1867.9),
      l2g(-206.9, -1913.6),
      l2g(-210.9, -1941.5),
      l2g(-196.6, -1976.2),
      l2g(-195.5, -1985.4),
      l2g(-208.3, -2023.7),
      l2g(-219.2, -2047.1),
      l2g(-232.7, -2070.2),
      l2g(-240.8, -2100.6),
      l2g(-228.9, -2143.0),
      l2g(-218.3, -2147.7),
      l2g(-192.3, -2138.6),
      l2g(-162.7, -2136.4),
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
      l2g(-153.7, -1791.1),
      l2g(-153.3, -1821.9),
      l2g(-136.3, -1827.3),
      l2g(-95.0, -1832.4),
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
      PT_TRENTO_N,
      l2g(244.5, -658.0),
      l2g(258.0, -779.0),
      l2g(270.0, -868.0),
      l2g(285.0, -950.0),
      PT_ALDO_MORO,
      l2g(318.0, -1110.0),
      l2g(345.0, -1200.0),
      PT_CIRCONV_GIUFFRIDA,
      l2g(380.0, -1395.0),
      l2g(393.0, -1515.0),
      l2g(405.0, -1645.0),
      PT_CANALICCHIO,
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
      PT_TONDO_GIOENI,
      l2g(0.0, -1291.0),
      l2g(-5.4, -1301.7),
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
      l2g(-5.4, -1301.7),
      l2g(-12.4, -1305.5),
      l2g(-15.9, -1315.0),
      l2g(-12.9, -1340.0),
      l2g(-9.5, -1360.7),
      l2g(-3.0, -1374.0),
      l2g(-3.9, -1398.0),
      l2g(-32.1, -1460.2),
      l2g(51.6, -1516.5),
      l2g(57.2, -1535.6),
      l2g(61.1, -1801.6),
      l2g(46.3, -1827.3),
      PT_PIAZZA_CARMELO,
      l2g(-22.2, -1909.5),
      l2g(-14.0, -2030.3),
      l2g(9.3, -2075.7),
      l2g(17.9, -2092.7),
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
      l2g(17.9, -2092.7),
      l2g(-70.4, -2148.4),
      l2g(-95.9, -2163.6),
      l2g(-111.6, -2164.7),
      l2g(-156.1, -2151.3),
      l2g(-179.6, -2158.0),
      l2g(-214.2, -2196.7),
      l2g(-233.2, -2212.4),
      l2g(-259.7, -2236.3),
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
      l2g(-499.3, -995.0),
      l2g(-487.2, -1052.3),
      l2g(-478.7, -1074.2),
      l2g(-480.0, -1095.5),
      l2g(-442.2, -1116.0),
      l2g(-431.1, -1130.3),
      l2g(-431.4, -1185.4),
      l2g(-420.4, -1209.4),
      PT_POLICLINICO,
      l2g(-420.5, -1300.0),
      l2g(-411.3, -1342.5),
      l2g(-396.6, -1373.0),
      l2g(-389.5, -1396.9),
      l2g(-383.7, -1429.1),
      l2g(-384.1, -1439.1),
      l2g(-398.9, -1482.7),
      l2g(-404.2, -1517.8),
      l2g(-429.7, -1613.8),
      l2g(-432.3, -1633.5),
      l2g(-430.2, -1647.9),
      l2g(-420.9, -1657.5),
      l2g(-401.1, -1693.3),
      l2g(-407.2, -1770.0),
      l2g(-404.7, -1779.9),
      l2g(-372.4, -1862.5),
      l2g(-361.1, -1904.1),
      l2g(-351.6, -1923.9),
      l2g(-339.9, -1934.7),
      l2g(-322.5, -1940.1),
      l2g(-308.1, -1939.7),
      l2g(-292.5, -1934.6),
      l2g(-206.9, -1913.6),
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
      l2g(-374.6, -1217.9),
      l2g(-391.4, -1219.9),
      l2g(-402.6, -1226.2),
      l2g(-408.4, -1236.1),
      l2g(-412.5, -1265.3),
      l2g(-409.8, -1337.1),
      l2g(-392.0, -1377.2),
      l2g(-380.3, -1435.4),
      l2g(-418.1, -1589.9),
      l2g(-423.7, -1627.3),
      l2g(-420.5, -1651.6),
      l2g(-398.0, -1692.7),
      l2g(-400.1, -1768.8),
      l2g(-404.7, -1779.9),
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
      PT_TONDO_GIOENI_N,
      l2g(-24.0, -1296.0),
      l2g(-63.0, -1291.5),
      l2g(-163.0, -1282.0),
      l2g(-231.6, -1261.0),
      l2g(-280.0, -1255.0),
      l2g(-327.2, -1232.0),
      l2g(-357.8, -1223.0),
      l2g(-395.6, -1218.0),
      l2g(-415.0, -1219.5),
      PT_POLICLINICO,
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
      PT_POLICLINICO,
      l2g(-406.0, -1212.5),
      l2g(-356.0, -1215.5),
      l2g(-325.0, -1224.5),
      l2g(-278.0, -1247.5),
      l2g(-230.0, -1253.5),
      l2g(-162.5, -1274.5),
      l2g(-58.0, -1284.0),
      l2g(-14.0, -1289.0),
      PT_TONDO_GIOENI,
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
      PT_CIBALI_BOLANO_MID,
      PT_POLICLINICO,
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
      PT_CIBALI_CIRCONV_W,
      l2g(-162.5, -1274.5),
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
      PT_TONDO_GIOENI_N,
      l2g(48.0, -1280.0),
      l2g(75.0, -1288.0),
      l2g(116.5, -1303.0),
      l2g(193.1, -1319.0),
      l2g(215.4, -1321.0),
      l2g(339.1, -1297.0),
      PT_CIRCONV_GIUFFRIDA,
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
      PT_TONDO_GIOENI,
      l2g(52.0, -1272.0),
      l2g(75.0, -1280.5),
      l2g(171.5, -1309.0),
      l2g(212.3, -1311.5),
      l2g(244.8, -1309.5),
      PT_CIRCONV_GIUFFRIDA,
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
      l2g(171.5, -1309.0),
      l2g(160.0, -1410.0),
      l2g(151.0, -1503.7),
      l2g(154.3, -1534.1),
      l2g(178.0, -1572.0),
      l2g(192.1, -1614.0),
      l2g(183.8, -1660.4),
      l2g(192.3, -1704.7),
      l2g(184.5, -1796.1),
      l2g(184.8, -1873.5),
      l2g(186.2, -1889.0),
      l2g(195.3, -1913.5),
      l2g(221.4, -1939.5),
      l2g(225.9, -1943.5),
      l2g(237.9, -1971.6),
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
      PT_CANALICCHIO,
      l2g(185.0, -1862.0),
      l2g(50.4, -1904.4),
      l2g(-14.3, -1910.0),
      PT_PIAZZA_CARMELO,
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
      PT_CANALICCHIO,
      l2g(527.1, -1837.3),
      l2g(553.7, -1838.4),
      l2g(585.8, -1845.6),
      l2g(637.7, -1871.4),
      l2g(714.2, -1891.3),
      l2g(730.9, -1893.0),
      l2g(763.4, -1898.6),
      l2g(797.6, -1925.5),
      l2g(865.7, -1967.4),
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
      etneaPt(96, -1620),
      l2g(48.5, -795.0),
      l2g(141.6, -785.4),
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
      l2g(141.6, -785.4),
      l2g(258.0, -779.0),
      l2g(542.6, -764.2),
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
      cp(180, -16),
      l2g(73.2, -653.7),
      l2g(81.9, -661.0),
      l2g(92.9, -673.4),
      l2g(108.9, -705.9),
      l2g(113.4, -707.4),
      l2g(130.8, -754.9),
      l2g(141.6, -785.4),
      l2g(210.8, -970.9),
      l2g(236.0, -1015.0),
      PT_ALDO_MORO,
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
      etneaPt(96, -1650),
      l2g(50.5, -820.0),
      l2g(140.0, -841.4),
      l2g(270.0, -868.0),
      l2g(352.6, -883.8),
    ],
  },
] as const;

function computeBorgoNordBounds() {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const poly of BORGO_NORD_POLYLINES) {
    const pad = poly.width * 0.5 + 12;
    for (const [x, z] of poly.points) {
      if (x - pad < minX) minX = x - pad;
      if (x + pad > maxX) maxX = x + pad;
      if (z - pad < minZ) minZ = z - pad;
      if (z + pad > maxZ) maxZ = z + pad;
    }
  }
  for (const j of BORGO_NORD_JUNCTIONS) {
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

export const BORGO_NORD_BOUNDS = computeBorgoNordBounds();

const PT_CITTADELLA = l2g(-392, -1377.2);
const PT_PARCO_GIOENI = l2g(-12.9, -1340);
const PT_FASANO = l2g(-91.8, -1386);
const PT_CARONDA_N = l2g(66.5, -1000);
const PT_GIUFFRIDA = l2g(258, -779);
const PT_LEUCATIA = l2g(184.5, -1796.1);
const PT_TRAPPETO = l2g(637.7, -1871.4);

export const BORGO_NORD_LANDMARKS: readonly BorgoNordLandmark[] = [
  { name: 'Tondo Gioeni · Circonvallazione', x: PT_TONDO_GIOENI[0], z: PT_TONDO_GIOENI[1] },
  { name: 'Piazza Aldo Moro · Vulcania', x: PT_ALDO_MORO[0], z: PT_ALDO_MORO[1] },
  { name: 'Policlinico Universitario · Via Santa Sofia', x: PT_POLICLINICO[0], z: PT_POLICLINICO[1] },
  { name: 'Cittadella Universitaria · Via Santa Sofia', x: PT_CITTADELLA[0], z: PT_CITTADELLA[1] },
  { name: 'Parco Gioeni · Via del Bosco', x: PT_PARCO_GIOENI[0], z: PT_PARCO_GIOENI[1] },
  { name: 'Piazza del Carmelo · Barriera del Bosco', x: PT_PIAZZA_CARMELO[0], z: PT_PIAZZA_CARMELO[1] },
  { name: 'Rotatoria Canalicchio · Via Carnazza', x: PT_CANALICCHIO[0], z: PT_CANALICCHIO[1] },
  { name: 'Via Passo Gravina · Fasano', x: PT_FASANO[0], z: PT_FASANO[1] },
  { name: 'Via Caronda · Borgo Nord', x: PT_CARONDA_N[0], z: PT_CARONDA_N[1] },
  { name: 'Via Vincenzo Giuffrida · Borgo-Sanzio', x: PT_GIUFFRIDA[0], z: PT_GIUFFRIDA[1] },
  { name: 'Via Leucatia · Barriera', x: PT_LEUCATIA[0], z: PT_LEUCATIA[1] },
  { name: 'Via Carnazza · Trappeto', x: PT_TRAPPETO[0], z: PT_TRAPPETO[1] },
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

export function borgoNordGroundHeight(x: number, z: number, _sidewalk = 0.24): number | null {
  if (Math.hypot(x - TONDO_GIOENI_REAL_COORDS.belvedereX, z - TONDO_GIOENI_REAL_COORDS.belvedereZ) <= 5.5) {
    return 0.28;
  }
  if (Math.hypot(x - TONDO_GIOENI_REAL_COORDS.islandX, z - TONDO_GIOENI_REAL_COORDS.islandZ) <= 2.6) {
    return 0.26;
  }
  if (Math.hypot(x - POLICLINICO_REAL_SPECS.helipad[0], z - POLICLINICO_REAL_SPECS.helipad[1]) <= 13.0) {
    return 0.14;
  }
  if (Math.hypot(x - CITTADELLA_REAL_SPECS.gate[0], z - CITTADELLA_REAL_SPECS.gate[1]) <= 12.0) {
    return 0.16;
  }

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

  if (isPointInBorgoNordRoad(x, z, 0.72)) {
    return 0.22;
  }

  return null;
}

export function borgoNordLocationName(x: number, z: number): string | null {
  if (
    Math.hypot(x - TONDO_GIOENI_REAL_COORDS.belvedereX, z - TONDO_GIOENI_REAL_COORDS.belvedereZ) <= 28.0 ||
    Math.hypot(x - TONDO_GIOENI_REAL_COORDS.islandX, z - TONDO_GIOENI_REAL_COORDS.islandZ) <= 28.0
  ) {
    return 'Tondo Gioeni · Parco Gioeni Belvedere';
  }
  if (Math.hypot(x - TONDO_GIOENI_REAL_COORDS.southLawnX, z - TONDO_GIOENI_REAL_COORDS.southLawnZ) <= 26.0) {
    return 'Parco Gioeni · Belvedere Etna';
  }
  if (Math.hypot(x - POLICLINICO_REAL_SPECS.helipad[0], z - POLICLINICO_REAL_SPECS.helipad[1]) <= 46.0) {
    return 'Policlinico Universitario · Elisoccorso';
  }
  if (
    Math.hypot(x - CITTADELLA_REAL_SPECS.gate[0], z - CITTADELLA_REAL_SPECS.gate[1]) <= 36.0 ||
    Math.hypot(x - CITTADELLA_REAL_SPECS.track[0], z - CITTADELLA_REAL_SPECS.track[1]) <= 135.0
  ) {
    return 'Cittadella Universitaria · CUS Catania';
  }
  for (const [px, pz] of PORDENONE_MEDIAN_POSTS) {
    if (Math.hypot(x - px, z - pz) <= 24.0) return 'Viale Odorico da Pordenone';
  }
  for (const [px, pz] of DORIA_MEDIAN_POSTS) {
    if (Math.hypot(x - px, z - pz) <= 24.0) return 'Viale Andrea Doria';
  }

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

export const TONDO_GIOENI_REAL_COORDS = {
  belvedereX: -362.7,
  belvedereZ: -2702.9,
  islandX: -392.0,
  islandZ: -2758.0,
  southLawnX: -343.4,
  southLawnZ: -2358.0,
} as const;

export const CITTADELLA_REAL_SPECS = {
  gate: [-1418.0, -2370.0] as const,
  pitchW: [-1445.1, -2623.1] as const,
  pitchE: [-1320.7, -2657.4] as const,
  track: [-1378.5, -2693.4] as const,
  meadow: [-1245.5, -2656.8] as const,
  garden: [-1169.4, -2615.7] as const,
} as const;

export const POLICLINICO_REAL_SPECS = {
  helipad: [-1416.9, -2853.8] as const,
} as const;

export const PORDENONE_MEDIAN_POSTS: readonly MedianPostSpec[] = [
  [-348.4, -2774.5, 1.99],
  [-321.9, -2786.3, 1.99],
  [-293.8, -2798.8, 1.99],
  [-265.8, -2811.4, 1.99],
  [-237.7, -2824.1, 1.99],
  [-211.5, -2835.6, 1.94],
  [-182.0, -2846.2, 1.78],
  [25.0, -2869.3, -1.52],
  [-11.2, -2868.1, -1.62],
  [-42.1, -2867.6, -1.56],
  [-69.1, -2866.9, -1.64],
  [182.8, -2874.7, 1.59],
  [214.0, -2875.3, 1.59],
] as const;

export const DORIA_MEDIAN_POSTS: readonly MedianPostSpec[] = [
  [-1436.2, -2336.9, -1.26],
  [-1467.7, -2327.6, -1.34],
  [-1412.2, -2345.0, 1.94],
  [-1387.3, -2354.9, 1.98],
  [-1367.1, -2364.1, 2.01],
  [-1339.1, -2379.2, 2.07],
  [-1308.6, -2396.0, 2.08],
  [-1283.2, -2412.0, 2.01],
  [-786.3, -2649.3, 1.86],
  [-746.0, -2661.9, 1.89],
  [-714.1, -2672.7, 1.89],
  [-682.0, -2683.2, 1.89],
  [-652.7, -2692.5, 1.88],
  [-996.6, -2569.7, 2.14],
  [-970.3, -2585.0, 2.02],
  [-925.8, -2601.7, 1.91],
  [-875.5, -2619.2, 1.91],
  [-850.3, -2628.0, 1.91],
  [-823.2, -2637.3, 1.9],
  [-1138.6, -2491.0, -1.23],
  [-1016.0, -2558.3, -1.07],
  [-1044.6, -2542.0, -0.99],
] as const;
