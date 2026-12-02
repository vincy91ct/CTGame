import type { StreetPolyline } from '../streetPolylines';
import type { RoadJunctionSpec } from '../roadRibbonBuilder';
import { latLonToWorld, legacyWorldToGeoWorld } from '../geoProjection';
import { CATANIA_Z, etneaLocalToWorld } from '../duomoEtneaLayout';
import { MONUMENT_ORIGINS } from '../monuments/monumentsLayout';
import { BENEDETTINI_ORIGIN } from '../benedettini/benedettiniLayout';

/**
 * Pure Three.js-free 1:1 Pure Geographic North geospatial layout for the Via Plebiscito
 * crescent and connected western historic-center Catania street network
 * (Castello Ursino, San Cristoforo, Piazza Palestro / Porta Garibaldi,
 * Piazza Santa Maria dell'Idria, Piazza Risorgimento, Piazza Dante / Benedettini,
 * Antico Corso, Via Rocca Romana / Via Lago di Nicito -> Piazza Santa Maria di Gesù).
 *
 * Every coordinate is projected at 1:1 WGS84 metric scale (-Z = True North, +X = True East)
 * and stitched onto Via Etnea (`etneaLocalToWorld`) and the detailed monument precincts
 * with zero overlap through monument footprints.
 */

function geoPt(lat: number, lon: number): [number, number] {
  const p = latLonToWorld(lat, lon);
  return [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10];
}

function etneaPt(lx: number, lz: number): [number, number] {
  const p = etneaLocalToWorld(lx, lz);
  return [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10];
}

function l2g(oldX: number, oldZ: number): [number, number] {
  return legacyWorldToGeoWorld(oldX, oldZ);
}

// Monument-anchored & Google Maps verified 1:1 junctions
const PT_DUOMO_GARIBALDI = etneaPt(-98.0, -58.0);
const PT_PIAZZA_MAZZINI = geoPt(37.5015, 15.0842);
const PT_GARIBALDI_MID = geoPt(37.5006, 15.0803);
const PT_PORTA_GARIBALDI: [number, number] = [
  MONUMENT_ORIGINS.portaGaribaldi.x,
  MONUMENT_ORIGINS.portaGaribaldi.z,
];
const PT_PALESTRO: [number, number] = [
  MONUMENT_ORIGINS.piazzaPalestro.x,
  MONUMENT_ORIGINS.piazzaPalestro.z,
];
const PT_PALESTRO_W = geoPt(37.4994, 15.0725);
const PT_VIA_PALERMO_START = l2g(-577.1, -88.7);

// Piazza Dante sits cleanly east of the Monastero dei Benedettini facade (never slicing through the monastery)
const BX = BENEDETTINI_ORIGIN.x;
const BZ = BENEDETTINI_ORIGIN.z;
const PT_PIAZZA_DANTE: [number, number] = [
  Math.round((BX + 90.0) * 10) / 10,
  Math.round((BZ + 8.0) * 10) / 10,
];
const PT_DANTE_SOUTH: [number, number] = [
  Math.round((BX + 88.0) * 10) / 10,
  Math.round((BZ + 56.0) * 10) / 10,
];
const PT_DANTE_NORTH: [number, number] = [
  Math.round((BX + 88.0) * 10) / 10,
  Math.round((BZ - 68.0) * 10) / 10,
];
const PT_BENEDETTINI_SW: [number, number] = [
  Math.round((BX - 78.0) * 10) / 10,
  Math.round((BZ + 56.0) * 10) / 10,
];
const PT_BENEDETTINI_NW: [number, number] = [
  Math.round((BX - 78.0) * 10) / 10,
  Math.round((BZ - 68.0) * 10) / 10,
];

const PT_IDRIA = l2g(-423.3, -279.0);
const PT_RISORGIMENTO = geoPt(37.5048, 15.0715);

// Castello Ursino north forecourt (Piazza Federico di Svevia), cleanly north of the moat (halfD = 29 m)
const UX = MONUMENT_ORIGINS.castelloUrsino.x;
const UZ = MONUMENT_ORIGINS.castelloUrsino.z;
const PT_FEDERICO_SVEVIA: [number, number] = [
  Math.round(UX * 10) / 10,
  Math.round((UZ - 35.0) * 10) / 10,
];

const PT_ZURRIA_W = geoPt(37.4975, 15.0846);
const PT_ZURRIA_M = geoPt(37.4972, 15.0865);
const PT_ZURRIA_E = geoPt(37.4970, 15.0885);

// Piazza Santa Maria di Gesù & Viale Regina Margherita Ovest connecting cleanly to 1:1 Via Etnea
const PT_SM_GESU = geoPt(37.5119, 15.0795);
const PT_REGINA_ETNEA_W = etneaPt(-98.0, CATANIA_Z.vialeReginaMargherita);
const PT_REGINA_ROCCA: [number, number] = [
  Math.round(((PT_REGINA_ETNEA_W[0] + PT_SM_GESU[0]) * 0.5) * 10) / 10,
  Math.round(((PT_REGINA_ETNEA_W[1] + PT_SM_GESU[1]) * 0.5) * 10) / 10,
];

/** Raw legacy OSM waypoints for the 48-vertex Via Plebiscito historic crescent, converted to 1:1 Pure North. */
const RAW_PLEBISCITO_LEGACY: readonly [number, number][] = [
  [15.9, -14.9],
  [-30.8, 19.3],
  [-42.4, 28.4],
  [-66.2, 50.7],
  [-83.6, 68],
  [-93.5, 76.7],
  [-119.3, 92.3],
  [-126.4, 93.8],
  [-131.5, 93.9],
  [-136.5, 92.7],
  [-139.2, 91.7],
  [-183.7, 67.7],
  [-232.2, 40],
  [-276.7, 15.5],
  [-304.4, 1],
  [-367.8, -29.9],
  [-371.3, -32.2],
  [-380.4, -39.9],
  [-398, -56.9],
  [-405.9, -66.2],
  [-409.6, -73.1],
  [-423.1, -116.4],
  [-434.2, -147.1],
  [-435.9, -153.5],
  [-436.2, -159.4],
  [-434.7, -191.9],
  [-437.5, -222.8],
  [-437, -232.1],
  [-435.2, -245],
  [-429.2, -273.7],
  [-426.8, -276.9],
  [-423.3, -279],
  [-369, -292.3],
  [-324.7, -303.7],
  [-321.8, -305],
  [-302.1, -321.9],
  [-280.1, -341.9],
  [-228.4, -400.6],
  [-223.1, -403.6],
  [-207.1, -409.6],
  [-203.5, -409.4],
  [-202, -408.8],
  [-191.7, -400],
  [-168.6, -378.7],
  [-150.8, -365.9],
  [-148.9, -365.1],
  [-119.9, -362.7],
  [-90.6, -361.8],
];

/** Full 48-waypoint Via Plebiscito historic volcanic-basalt crescent (47 segments) at 1:1 Pure North. */
const VIA_PLEBISCITO_POINTS: [number, number][] = RAW_PLEBISCITO_LEGACY.map(([ox, oz], idx) => {
  if (idx === 0) return etneaPt(-30.0, 56.0);
  if (idx === 20) return PT_PORTA_GARIBALDI;
  return l2g(ox, oz);
});

const PT_PLEBISCITO_CASTELLO_SW = VIA_PLEBISCITO_POINTS[8];
const PT_PLEBISCITO_CASTELLO_SE = VIA_PLEBISCITO_POINTS[4];
const PT_PLEBISCITO_SAN_CRIST_1 = VIA_PLEBISCITO_POINTS[11];
const PT_PLEBISCITO_BELFIORE = VIA_PLEBISCITO_POINTS[14];
const PT_PLEBISCITO_SAN_CRIST_2 = VIA_PLEBISCITO_POINTS[16];
const PT_PLEBISCITO_SAN_CRIST_3 = VIA_PLEBISCITO_POINTS[18];
const PT_PLEBISCITO_FORTINO_N = VIA_PLEBISCITO_POINTS[25];
const PT_PLEBISCITO_LAGO = VIA_PLEBISCITO_POINTS[38];
const PT_PLEBISCITO_ANTICO = VIA_PLEBISCITO_POINTS[42];
const PT_PLEBISCITO_ROCCA = VIA_PLEBISCITO_POINTS[47];

/**
 * Authentic irregular per-segment widths (length = 47 = points.length - 1):
 * - Tight historic bends near Castello Ursino & Antico Corso: 5.8 - 6.4 m
 * - Mid stretches through San Cristoforo & north corridor: 6.8 - 7.6 m
 * - Wider square approaches (Piazza Palestro, Via Vitt. Emanuele / Idria, Via Rocca Romana): 8.0 - 8.6 m
 */
const VIA_PLEBISCITO_SEGMENT_WIDTHS: number[] = [
  6.6, 6.4, 6.2,
  6.0, 5.8, 5.8, 5.9, 6.0, 6.0, 6.2, 6.4,
  6.8, 7.0, 7.2, 7.4,
  7.8, 8.2, 8.4, 8.6, 8.4, 8.0,
  7.4, 7.2, 7.2, 7.4, 7.4, 7.6, 7.8,
  8.2, 8.4, 8.6, 8.4, 8.2, 8.0,
  7.4, 7.2, 7.0, 7.4,
  6.4, 6.0, 5.8, 5.9, 6.2, 6.4,
  7.0, 7.8, 8.2,
];

export const PLEBISCITO_JUNCTIONS: readonly RoadJunctionSpec[] = [
  {
    id: 'piazza_federico_di_svevia',
    name: 'Piazza Federico di Svevia (Castello Ursino)',
    x: PT_FEDERICO_SVEVIA[0],
    z: PT_FEDERICO_SVEVIA[1],
    radius: 16,
    kind: 'plaza',
  },
  {
    id: 'piazza_palestro',
    name: 'Piazza Palestro (Porta Garibaldi · Il Fortino)',
    x: PT_PALESTRO[0],
    z: PT_PALESTRO[1],
    radius: 18,
    kind: 'plaza',
  },
  {
    id: 'piazza_risorgimento',
    name: 'Piazza Risorgimento',
    x: PT_RISORGIMENTO[0],
    z: PT_RISORGIMENTO[1],
    radius: 24,
    kind: 'roundabout',
    islandRadius: 9.5,
  },
  {
    id: 'piazza_santa_maria_idria',
    name: "Piazza Santa Maria dell'Idria",
    x: PT_IDRIA[0],
    z: PT_IDRIA[1],
    radius: 14,
    kind: 'plaza',
  },
  {
    id: 'piazza_dante',
    name: 'Piazza Dante (Monastero dei Benedettini)',
    x: PT_PIAZZA_DANTE[0],
    z: PT_PIAZZA_DANTE[1],
    radius: 16,
    kind: 'plaza',
  },
  {
    id: 'piazza_santa_maria_di_gesu',
    name: 'Piazza Santa Maria di Gesù',
    x: PT_SM_GESU[0],
    z: PT_SM_GESU[1],
    radius: 18,
    kind: 'roundabout',
    islandRadius: 5.5,
  },
];

export const PLEBISCITO_LANDMARKS = {
  castelloUrsinoPiazza: {
    name: 'Piazza Federico di Svevia (Castello Ursino)',
    x: PT_FEDERICO_SVEVIA[0],
    z: PT_FEDERICO_SVEVIA[1],
  },
  piazzaPalestro: {
    name: 'Piazza Palestro (Porta Garibaldi · Il Fortino)',
    x: PT_PALESTRO[0],
    z: PT_PALESTRO[1],
  },
  piazzaRisorgimento: {
    name: 'Piazza Risorgimento',
    x: PT_RISORGIMENTO[0],
    z: PT_RISORGIMENTO[1],
  },
  piazzaIdria: {
    name: "Piazza Santa Maria dell'Idria",
    x: PT_IDRIA[0],
    z: PT_IDRIA[1],
  },
  piazzaDante: {
    name: 'Piazza Dante (Monastero dei Benedettini)',
    x: PT_PIAZZA_DANTE[0],
    z: PT_PIAZZA_DANTE[1],
  },
  piazzaSantaMariaDiGesu: {
    name: 'Piazza Santa Maria di Gesù',
    x: PT_SM_GESU[0],
    z: PT_SM_GESU[1],
  },
  viaPlebiscitoSanCristoforo: {
    name: 'Via Plebiscito · San Cristoforo',
    x: PT_PLEBISCITO_BELFIORE[0],
    z: PT_PLEBISCITO_BELFIORE[1],
  },
} as const;

export const PLEBISCITO_POLYLINES: readonly StreetPolyline[] = [
  {
    id: 'plebiscito_via_plebiscito',
    name: 'Via Plebiscito',
    width: 7.0,
    segmentWidths: VIA_PLEBISCITO_SEGMENT_WIDTHS,
    roadClass: 'center',
    major: true,
    customRender: true,
    points: VIA_PLEBISCITO_POINTS,
  },
  {
    id: 'plebiscito_via_lago_di_nicito',
    name: 'Via Lago di Nicito',
    width: 7.4,
    roadClass: 'center',
    major: true,
    customRender: true,
    points: [
      PT_PLEBISCITO_LAGO,
      l2g(-201.6, -601.1),
      PT_SM_GESU,
    ],
  },
  {
    id: 'plebiscito_via_rocca_romana',
    name: 'Via Rocca Romana · Viale Regina Margherita Ovest',
    width: 7.4,
    roadClass: 'center',
    major: true,
    customRender: true,
    points: [
      PT_PLEBISCITO_ROCCA,
      l2g(-108.0, -455.0),
      l2g(-122.0, -560.0),
      PT_REGINA_ROCCA,
      PT_SM_GESU,
    ],
  },
  {
    id: 'plebiscito_viale_regina_margherita_ovest',
    name: 'Viale Regina Margherita Ovest',
    width: 8.6,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      PT_REGINA_ETNEA_W,
      PT_REGINA_ROCCA,
      PT_SM_GESU,
    ],
  },
  {
    id: 'plebiscito_via_garibaldi_ovest',
    name: 'Via Giuseppe Garibaldi Ovest · Via Palermo',
    width: 7.8,
    segmentWidths: [7.6, 8.2, 8.4, 8.2, 8.0],
    roadClass: 'center',
    major: true,
    customRender: true,
    points: [
      PT_PIAZZA_MAZZINI,
      PT_GARIBALDI_MID,
      PT_PORTA_GARIBALDI,
      PT_PALESTRO,
      PT_PALESTRO_W,
      PT_VIA_PALERMO_START,
    ],
  },
  {
    id: 'plebiscito_via_vittorio_emanuele_ovest',
    name: 'Via Vittorio Emanuele II Ovest',
    width: 7.8,
    segmentWidths: [7.6, 7.8, 8.0, 8.2, 8.4],
    roadClass: 'center',
    major: true,
    customRender: true,
    points: [
      PT_DANTE_SOUTH,
      PT_BENEDETTINI_SW,
      l2g(-380.0, -242.0),
      PT_IDRIA,
      l2g(-490.0, -315.0),
      PT_RISORGIMENTO,
    ],
  },
  {
    id: 'plebiscito_via_antico_corso',
    name: 'Via Antico Corso',
    width: 6.2,
    roadClass: 'center',
    customRender: true,
    points: [
      PT_PLEBISCITO_ANTICO,
      l2g(-196.5, -364.7),
      PT_DANTE_NORTH,
    ],
  },
  {
    id: 'plebiscito_via_santa_maddalena',
    name: 'Via Santa Maddalena',
    width: 6.0,
    roadClass: 'center',
    customRender: true,
    points: [
      l2g(-94.9, -453.1),
      l2g(-90.2, -437.1),
      l2g(-87.2, -405.2),
      l2g(-87.9, -364.3),
      PT_PLEBISCITO_ROCCA,
      l2g(-92.0, -333.0),
      l2g(-104.9, -257.9),
    ],
  },
  {
    id: 'plebiscito_via_cappuccini',
    name: 'Via Cappuccini',
    width: 6.0,
    roadClass: 'center',
    customRender: true,
    points: [
      PT_PLEBISCITO_ROCCA,
      l2g(-61.5, -382.8),
      etneaPt(-98.0, CATANIA_Z.piazzaStesicoro),
    ],
  },
  {
    id: 'plebiscito_via_salvatore_tomaselli',
    name: 'Via Salvatore Tomaselli',
    width: 6.4,
    roadClass: 'center',
    customRender: true,
    points: [
      PT_REGINA_ETNEA_W,
      l2g(-87.7, -451.8),
      l2g(-94.9, -453.1),
    ],
  },
  {
    id: 'plebiscito_via_teatro_greco',
    name: 'Via Teatro Greco · Via Vittorio Emanuele II',
    width: 6.4,
    roadClass: 'center',
    customRender: true,
    points: [
      etneaPt(-98.0, -63.0),
      l2g(-134.6, -177.2),
      PT_DANTE_SOUTH,
      PT_PIAZZA_DANTE,
    ],
  },
  {
    id: 'plebiscito_via_sangiuliano_ovest',
    name: 'Via Antonino di Sangiuliano Ovest',
    width: 7.4,
    roadClass: 'center',
    major: true,
    customRender: true,
    points: [
      etneaPt(-98.0, CATANIA_Z.quattroCanti),
      l2g(-104.9, -257.9),
      PT_DANTE_NORTH,
    ],
  },
  {
    id: 'plebiscito_via_belfiore',
    name: 'Via Belfiore',
    width: 6.8,
    roadClass: 'center',
    customRender: true,
    points: [
      l2g(-496.6, 336.6),
      PT_PLEBISCITO_BELFIORE,
    ],
  },
  {
    id: 'plebiscito_via_san_calogero',
    name: 'Via San Calogero',
    width: 5.8,
    roadClass: 'center',
    customRender: true,
    points: [
      PT_FEDERICO_SVEVIA,
      l2g(-94.3, -12.3),
      etneaPt(-98.0, 20.0),
    ],
  },
  {
    id: 'plebiscito_via_transito',
    name: 'Via Transito',
    width: 5.8,
    roadClass: 'center',
    customRender: true,
    points: [
      l2g(-160.2, -38.4),
      l2g(-152.5, -40.5),
      PT_PIAZZA_MAZZINI,
    ],
  },
  {
    id: 'plebiscito_via_zurria',
    name: 'Via Zurria',
    width: 6.4,
    roadClass: 'center',
    customRender: true,
    points: [
      PT_PLEBISCITO_CASTELLO_SW,
      PT_ZURRIA_W,
      PT_ZURRIA_M,
      PT_ZURRIA_E,
    ],
  },
  {
    id: 'plebiscito_via_gesuiti_dante',
    name: 'Via Gesuiti · Piazza Dante Nord',
    width: 6.0,
    roadClass: 'center',
    customRender: true,
    points: [
      PT_PIAZZA_DANTE,
      PT_DANTE_NORTH,
      PT_BENEDETTINI_NW,
    ],
  },
  {
    id: 'plebiscito_via_osservatorio_benedettini',
    name: 'Via Osservatorio · Monastero dei Benedettini',
    width: 6.0,
    roadClass: 'center',
    customRender: true,
    points: [
      PT_BENEDETTINI_SW,
      PT_BENEDETTINI_NW,
      PT_PLEBISCITO_ANTICO,
    ],
  },
  {
    id: 'plebiscito_via_garibaldi_centro',
    name: 'Via Giuseppe Garibaldi · Piazza Mazzini',
    width: 7.4,
    roadClass: 'center',
    major: true,
    customRender: true,
    points: [
      PT_DUOMO_GARIBALDI,
      PT_PIAZZA_MAZZINI,
    ],
  },
  {
    id: 'plebiscito_via_gisira',
    name: 'Via Gisira · Pescheria / Castello Ursino',
    width: 5.6,
    roadClass: 'center',
    customRender: true,
    points: [
      PT_PIAZZA_MAZZINI,
      [Math.round((PT_PIAZZA_MAZZINI[0] + PT_FEDERICO_SVEVIA[0]) * 0.5 * 10) / 10,
       Math.round((PT_PIAZZA_MAZZINI[1] + PT_FEDERICO_SVEVIA[1]) * 0.5 * 10) / 10],
      PT_FEDERICO_SVEVIA,
    ],
  },
  {
    id: 'plebiscito_via_castello_ursino_ring',
    name: 'Piazza Federico di Svevia · Anello Castello Ursino',
    width: 6.2,
    roadClass: 'center',
    customRender: true,
    points: [
      PT_FEDERICO_SVEVIA,
      [Math.round((UX - 36.0) * 10) / 10, Math.round((UZ - 28.0) * 10) / 10],
      [Math.round((UX - 36.0) * 10) / 10, Math.round((UZ + 34.0) * 10) / 10],
      PT_PLEBISCITO_CASTELLO_SW,
    ],
  },
  {
    id: 'plebiscito_via_auteri_castello',
    name: 'Via Auteri · Castello Ursino Est',
    width: 5.8,
    roadClass: 'center',
    customRender: true,
    points: [
      PT_FEDERICO_SVEVIA,
      [Math.round((UX + 36.0) * 10) / 10, Math.round((UZ - 28.0) * 10) / 10],
      [Math.round((UX + 36.0) * 10) / 10, Math.round((UZ + 34.0) * 10) / 10],
      PT_PLEBISCITO_CASTELLO_SE,
    ],
  },
  {
    id: 'plebiscito_via_san_cristoforo',
    name: 'Via San Cristoforo · Via Cordai',
    width: 6.0,
    roadClass: 'center',
    customRender: true,
    points: [
      PT_PLEBISCITO_SAN_CRIST_1,
      l2g(-248.0, 46.0),
      l2g(-318.0, 12.0),
      PT_PLEBISCITO_SAN_CRIST_2,
      PT_PLEBISCITO_SAN_CRIST_3,
    ],
  },
  {
    id: 'plebiscito_via_fortino_vecchio',
    name: 'Via Fortino Vecchio · Piazza Palestro Nord',
    width: 6.0,
    roadClass: 'center',
    customRender: true,
    points: [
      PT_PALESTRO_W,
      l2g(-462.0, -138.0),
      PT_PLEBISCITO_FORTINO_N,
    ],
  },
];

function computePlebiscitoBounds() {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const poly of PLEBISCITO_POLYLINES) {
    const pad = poly.width * 0.5 + 10;
    for (const [x, z] of poly.points) {
      if (x - pad < minX) minX = x - pad;
      if (x + pad > maxX) maxX = x + pad;
      if (z - pad < minZ) minZ = z - pad;
      if (z + pad > maxZ) maxZ = z + pad;
    }
  }
  for (const j of PLEBISCITO_JUNCTIONS) {
    const pad = j.radius + 10;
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

export const PLEBISCITO_BOUNDS = computePlebiscitoBounds();

function distSqToSegment(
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
  if (len2 < 1e-8) {
    const ex = px - ax;
    const ez = pz - az;
    return ex * ex + ez * ez;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2));
  const cx = ax + t * dx;
  const cz = az + t * dz;
  const ex = px - cx;
  const ez = pz - cz;
  return ex * ex + ez * ez;
}

function polyClearance(px: number, pz: number, poly: StreetPolyline): number {
  const pts = poly.points;
  const sw = poly.segmentWidths;
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const segW = sw && i < sw.length ? sw[i] : poly.width;
    const d = Math.sqrt(distSqToSegment(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
    const clearance = d - segW * 0.5;
    if (clearance < best) best = clearance;
  }
  return best;
}

function isWithinPlebiscitoBounds(x: number, z: number, pad: number): boolean {
  return (
    x >= PLEBISCITO_BOUNDS.minX - pad &&
    x <= PLEBISCITO_BOUNDS.maxX + pad &&
    z >= PLEBISCITO_BOUNDS.minZ - pad &&
    z <= PLEBISCITO_BOUNDS.maxZ + pad
  );
}

/**
 * Returns true if world coordinate (x, z) sits on any Plebiscito network carriageway
 * or junction disk (plus optional `extraMargin`).
 */
export function isPointInPlebiscitoRoad(x: number, z: number, extraMargin = 0): boolean {
  if (!isWithinPlebiscitoBounds(x, z, extraMargin + 12)) return false;

  for (let i = 0; i < PLEBISCITO_POLYLINES.length; i++) {
    if (polyClearance(x, z, PLEBISCITO_POLYLINES[i]) <= extraMargin) {
      return true;
    }
  }
  for (let i = 0; i < PLEBISCITO_JUNCTIONS.length; i++) {
    const j = PLEBISCITO_JUNCTIONS[i];
    const r = j.radius + extraMargin;
    const dx = x - j.x;
    const dz = z - j.z;
    if (dx * dx + dz * dz <= r * r) return true;
  }
  return false;
}

/**
 * Visual ground elevation (Y) along the Via Plebiscito road network & junction plazas.
 * Strictly returns `null` outside `PLEBISCITO_POLYLINES` and `PLEBISCITO_JUNCTIONS`
 * so existing Hero Zones (`duomoEtnea`, `benedettini`, etc.) are never overwritten.
 */
export function plebiscitoGroundHeight(x: number, z: number, _sidewalk = 0.24): number | null {
  if (!isWithinPlebiscitoBounds(x, z, 6)) return null;

  for (let i = 0; i < PLEBISCITO_JUNCTIONS.length; i++) {
    const j = PLEBISCITO_JUNCTIONS[i];
    if (j.islandRadius && j.islandRadius > 0.5) {
      const d2 = (x - j.x) * (x - j.x) + (z - j.z) * (z - j.z);
      if (d2 <= j.islandRadius * j.islandRadius) {
        return 0.26;
      }
    }
  }

  for (let i = 0; i < PLEBISCITO_POLYLINES.length; i++) {
    if (polyClearance(x, z, PLEBISCITO_POLYLINES[i]) <= 0.25) {
      return 0.066;
    }
  }

  for (let i = 0; i < PLEBISCITO_JUNCTIONS.length; i++) {
    const j = PLEBISCITO_JUNCTIONS[i];
    const r = j.radius + 0.25;
    const d2 = (x - j.x) * (x - j.x) + (z - j.z) * (z - j.z);
    if (d2 <= r * r) {
      return j.kind === 'plaza' ? 0.08 : 0.066;
    }
  }

  return null;
}

/**
 * Toponymy resolver for the Via Plebiscito road network & western historic-center plazas.
 * Strictly returns `null` when outside `PLEBISCITO_POLYLINES` and `PLEBISCITO_JUNCTIONS`
 * (within street/square margin) so Hero Zone labels remain untouched.
 */
export function plebiscitoLocationName(x: number, z: number): string | null {
  if (!isWithinPlebiscitoBounds(x, z, 8)) return null;

  let bestJunctionName: string | null = null;
  let bestJunctionDistSq = Infinity;
  for (let i = 0; i < PLEBISCITO_JUNCTIONS.length; i++) {
    const j = PLEBISCITO_JUNCTIONS[i];
    const r = j.radius + 2.5;
    const d2 = (x - j.x) * (x - j.x) + (z - j.z) * (z - j.z);
    if (d2 <= r * r && d2 < bestJunctionDistSq) {
      bestJunctionDistSq = d2;
      bestJunctionName = j.name;
    }
  }
  if (bestJunctionName) return bestJunctionName;

  const margin = 2.5;
  let bestStreetName: string | null = null;
  let bestClearance = Infinity;
  for (let i = 0; i < PLEBISCITO_POLYLINES.length; i++) {
    const p = PLEBISCITO_POLYLINES[i];
    const clearance = polyClearance(x, z, p);
    if (clearance <= margin && clearance < bestClearance) {
      bestClearance = clearance;
      bestStreetName = p.name;
    }
  }
  return bestStreetName;
}
