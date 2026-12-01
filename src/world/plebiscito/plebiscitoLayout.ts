import type { StreetPolyline } from '../streetPolylines';
import type { RoadJunctionSpec } from '../roadRibbonBuilder';
import { latLonToWorld } from '../geoProjection';

/**
 * Pure Three.js-free geospatial layout for the Via Plebiscito crescent and
 * connected western historic-center Catania street network
 * (Castello Ursino, San Cristoforo, Piazza Palestro / Porta Garibaldi,
 * Piazza Santa Maria dell'Idria, Piazza Risorgimento, Piazza Dante / Benedettini,
 * Antico Corso, Via Rocca Romana / Via Lago di Nicito -> Piazza Santa Maria di Gesù).
 *
 * Waypoints are sourced from projected OSM Catania centerlines (`world_catania_streets.json`)
 * plus calibrated `latLonToWorld(lat, lon)` connectors from `geoProjection.ts`.
 */

function geoPt(lat: number, lon: number): [number, number] {
  const p = latLonToWorld(lat, lon);
  return [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10];
}

// Calibrated geo-projected connectors for plazas and cross-streets
const PT_PIAZZA_MAZZINI = geoPt(37.5015, 15.0842); // ~[-106.5, -92.0]
const PT_GARIBALDI_MID = geoPt(37.5006, 15.0803); // ~[-260.9, -81.6]
const PT_PALESTRO = [-409.6, -73.1] as [number, number]; // Via Plebiscito vertex 20 (Porta Garibaldi)
const PT_PALESTRO_W = geoPt(37.4996, 15.0754); // ~[-453.5, -74.5]
const PT_VIA_PALERMO_START = [-577.1, -88.7] as [number, number];

const PT_PIAZZA_DANTE = [-220.0, -190.0] as [number, number]; // Open Piazza Dante plaza south of San Nicolò l'Arena
const PT_IDRIA = [-423.3, -279.0] as [number, number]; // Via Plebiscito vertex 31 / Via Vittorio Emanuele II
const PT_RISORGIMENTO = geoPt(37.5048, 15.0715); // ~[-545.8, -349.2]

const PT_FEDERICO_SVEVIA = [-118.0, 10.0] as [number, number]; // North forecourt of Castello Ursino
const PT_ZURRIA_W = geoPt(37.4975, 15.0846); // ~[-132.3, 98.2]
const PT_ZURRIA_M = geoPt(37.4972, 15.0865); // ~[-64.6, 127.6]
const PT_ZURRIA_E = geoPt(37.4970, 15.0885); // ~[7.9, 153.1]

const PT_SM_GESU = [-195.0, -671.0] as [number, number]; // Piazza Santa Maria di Gesù / Viale Regina Margherita
const PT_REGINA_ROCCA = [-130.0, -671.0] as [number, number]; // Viale Regina Margherita / Via Rocca Romana

/** Full 48-waypoint Via Plebiscito historic volcanic-basalt crescent (47 segments). */
const VIA_PLEBISCITO_POINTS: [number, number][] = [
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

/**
 * Authentic irregular per-segment widths (length = 47 = points.length - 1):
 * - Tight historic bends near Castello Ursino & Antico Corso: 5.8 - 6.4 m
 * - Mid stretches through San Cristoforo & north corridor: 6.8 - 7.6 m
 * - Wider square approaches (Piazza Palestro, Via Vitt. Emanuele / Idria, Via Rocca Romana): 8.0 - 8.6 m
 */
const VIA_PLEBISCITO_SEGMENT_WIDTHS: number[] = [
  6.6, 6.4, 6.2, // Via Garibaldi / Porto approach
  6.0, 5.8, 5.8, 5.9, 6.0, 6.0, 6.2, 6.4, // Castello Ursino SW historic bend
  6.8, 7.0, 7.2, 7.4, // San Cristoforo WNW stretch (past Via Belfiore)
  7.8, 8.2, 8.4, 8.6, 8.4, 8.0, // Piazza Palestro (Porta Garibaldi) approach & crossing
  7.4, 7.2, 7.2, 7.4, 7.4, 7.6, 7.8, // North stretch toward Via Vittorio Emanuele II
  8.2, 8.4, 8.6, 8.4, 8.2, 8.0, // Piazza S.M. dell'Idria / Via Vittorio Emanuele II square
  7.4, 7.2, 7.0, 7.4, // NE climb toward Via Lago di Nicito
  6.4, 6.0, 5.8, 5.9, 6.2, 6.4, // Tight historic Antico Corso / Benedettini bends
  7.0, 7.8, 8.2, // SE/E approach to Via Rocca Romana & Via Santa Maddalena
];

export const PLEBISCITO_BOUNDS = {
  minX: -585,
  maxX: 24,
  minZ: -690,
  maxZ: 345,
} as const;

export const PLEBISCITO_JUNCTIONS: readonly RoadJunctionSpec[] = [
  {
    id: 'piazza_federico_di_svevia',
    name: 'Piazza Federico di Svevia (Castello Ursino)',
    x: PT_FEDERICO_SVEVIA[0],
    z: PT_FEDERICO_SVEVIA[1],
    radius: 15,
    kind: 'plaza',
  },
  {
    id: 'piazza_palestro',
    name: 'Piazza Palestro (Porta Garibaldi · Il Fortino)',
    x: PT_PALESTRO[0],
    z: PT_PALESTRO[1],
    radius: 16,
    kind: 'plaza',
  },
  {
    id: 'piazza_risorgimento',
    name: 'Piazza Risorgimento',
    x: PT_RISORGIMENTO[0],
    z: PT_RISORGIMENTO[1],
    radius: 22,
    kind: 'roundabout',
    islandRadius: 9,
  },
  {
    id: 'piazza_santa_maria_idria',
    name: "Piazza Santa Maria dell'Idria",
    x: PT_IDRIA[0],
    z: PT_IDRIA[1],
    radius: 13,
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
    radius: 16,
    kind: 'roundabout',
    islandRadius: 4.5,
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
    x: -304.4,
    z: 1.0,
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
      [-223.1, -403.6],
      [-201.6, -601.1],
      PT_SM_GESU,
    ],
  },
  {
    id: 'plebiscito_via_rocca_romana',
    name: 'Via Rocca Romana · Viale Regina Margherita Ovest',
    width: 7.2,
    roadClass: 'center',
    major: true,
    customRender: true,
    points: [
      [-90.6, -361.8],
      [-108.0, -455.0],
      [-122.0, -560.0],
      PT_REGINA_ROCCA,
      PT_SM_GESU,
    ],
  },
  {
    id: 'plebiscito_via_garibaldi_ovest',
    name: 'Via Giuseppe Garibaldi Ovest · Via Palermo',
    width: 7.8,
    segmentWidths: [7.6, 8.2, 8.4, 8.0],
    roadClass: 'center',
    major: true,
    customRender: true,
    points: [
      PT_PIAZZA_MAZZINI,
      PT_GARIBALDI_MID,
      PT_PALESTRO,
      PT_PALESTRO_W,
      PT_VIA_PALERMO_START,
    ],
  },
  {
    id: 'plebiscito_via_vittorio_emanuele_ovest',
    name: 'Via Vittorio Emanuele II Ovest',
    width: 7.8,
    segmentWidths: [7.6, 7.8, 8.2, 8.2, 8.4],
    roadClass: 'center',
    major: true,
    customRender: true,
    points: [
      PT_PIAZZA_DANTE,
      [-329.6, -208.4],
      [-380.0, -242.0],
      PT_IDRIA,
      [-490.0, -315.0],
      PT_RISORGIMENTO,
    ],
  },
  {
    id: 'plebiscito_via_antico_corso',
    name: 'Via Antico Corso',
    width: 6.0,
    roadClass: 'center',
    customRender: true,
    points: [
      [-191.7, -400],
      [-196.5, -364.7],
      [-212.7, -299.1],
    ],
  },
  {
    id: 'plebiscito_via_santa_maddalena',
    name: 'Via Santa Maddalena',
    width: 6.0,
    roadClass: 'center',
    customRender: true,
    points: [
      [-94.9, -453.1],
      [-90.2, -437.1],
      [-87.2, -405.2],
      [-87.9, -364.3],
      [-90.6, -361.8],
      [-92, -333],
      [-104.9, -257.9],
    ],
  },
  {
    id: 'plebiscito_via_cappuccini',
    name: 'Via Cappuccini',
    width: 5.8,
    roadClass: 'center',
    customRender: true,
    points: [
      [-90.6, -361.8],
      [-61.5, -382.8],
      [-50.7, -368.2],
      [-25.5, -366.9],
    ],
  },
  {
    id: 'plebiscito_via_salvatore_tomaselli',
    name: 'Via Salvatore Tomaselli',
    width: 6.4,
    roadClass: 'center',
    customRender: true,
    points: [
      [-67.9, -633.6],
      [-87.7, -451.8],
      [-94.9, -453.1],
    ],
  },
  {
    id: 'plebiscito_via_teatro_greco',
    name: 'Via Teatro Greco',
    width: 6.2,
    roadClass: 'center',
    customRender: true,
    points: [
      [-67.5, -171.2],
      [-134.6, -177.2],
      [-212.9, -189.7],
      [-230.5, -192.5],
      [-329.6, -208.4],
    ],
  },
  {
    id: 'plebiscito_via_belfiore',
    name: 'Via Belfiore',
    width: 6.8,
    roadClass: 'center',
    customRender: true,
    points: [
      [-496.6, 336.6],
      [-304.4, 1],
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
      [-94.3, -12.3],
      [-35.4, -43.8],
      [-25, -46.6],
    ],
  },
  {
    id: 'plebiscito_via_transito',
    name: 'Via Transito',
    width: 5.8,
    roadClass: 'center',
    customRender: true,
    points: [
      [-160.2, -38.4],
      [-152.5, -40.5],
      [-76.2, -66.2],
    ],
  },
  {
    id: 'plebiscito_via_zurria',
    name: 'Via Zurria',
    width: 6.4,
    roadClass: 'center',
    customRender: true,
    points: [
      [-131.5, 93.9],
      PT_ZURRIA_W,
      PT_ZURRIA_M,
      PT_ZURRIA_E,
    ],
  },
  {
    id: 'plebiscito_via_gesuiti_dante',
    name: 'Via Gesuiti · Piazza Dante Nord',
    width: 5.8,
    roadClass: 'center',
    customRender: true,
    points: [
      [-166.5, -184.0],
      [-165.5, -242.0],
      [-178.0, -296.5],
      [-212.7, -299.1],
    ],
  },
  {
    id: 'plebiscito_via_osservatorio_benedettini',
    name: 'Via Osservatorio · Monastero dei Benedettini',
    width: 5.8,
    roadClass: 'center',
    customRender: true,
    points: [
      [-308.0, -205.0],
      [-308.5, -264.0],
      [-304.0, -296.5],
      [-212.7, -299.1],
    ],
  },
  // Newly scanned Centro Storico connectors (Via Garibaldi Est, Castello Ursino ring, Via Gisira, San Cristoforo & Fortino)
  {
    id: 'plebiscito_via_garibaldi_centro',
    name: 'Via Giuseppe Garibaldi · Piazza Mazzini',
    width: 7.4,
    roadClass: 'center',
    major: true,
    customRender: true,
    points: [
      [-38.0, -58.0],
      [-76.2, -66.2],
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
      [-76.2, -66.2],
      [-98.0, -34.0],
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
      [-150.0, 12.0],
      [-150.0, 62.0],
      [-131.5, 93.9],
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
      [-86.0, 12.0],
      [-86.0, 62.0],
      [-83.6, 68.0],
    ],
  },
  {
    id: 'plebiscito_via_san_cristoforo',
    name: 'Via San Cristoforo · Via Cordai',
    width: 6.0,
    roadClass: 'center',
    customRender: true,
    points: [
      [-183.7, 67.7],
      [-248.0, 46.0],
      [-318.0, 12.0],
      [-371.3, -32.2],
      [-398.0, -56.9],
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
      [-462.0, -138.0],
      [-434.7, -191.9],
    ],
  },
];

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

  // Raised roundabout central islands sit above converging carriageway ribbons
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

  // Prefer named junction / plaza when inside its square footprint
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

  // Otherwise return the closest street polyline within carriageway + sidewalk margin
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
