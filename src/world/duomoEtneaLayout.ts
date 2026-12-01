/**
 * Pure geometry & coordinate layout for Piazza del Duomo, Cattedrale di Sant'Agata,
 * Giardino della Cattedrale ("La Floretta"), Via Vittorio Emanuele II,
 * Via Etnea and Piazza Università (Catania), plus exact 1:1 master Z anchors
 * extending north along the Via Etnea corridor from Piazza del Duomo to
 * Il Borgo (Piazza Cavour) and Circonvallazione / Tondo Gioeni.
 *
 * The entire Via Etnea Hero Spine is authored in local corridor coordinates
 * (local -Z = up Via Etnea toward Mount Etna) and mounted in world space via
 * `ETNEA_CORRIDOR_FRAME` (yaw = +13.30° CCW from True North, origin at Piazza del Duomo).
 *
 * Kept Three.js-free so it can be unit-tested in Node in milliseconds.
 * Scale: 1.000 world unit = 1.000 real meter (TRUE 1:1 Google Maps scale).
 */

import { VIA_ETNEA_YAW_RAD } from './geoProjection';
import {
  createOrientedFrame,
  localToWorld,
  worldToLocal,
  type OrientedFrame,
} from './orientedFrame';

export interface LayoutAABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface LayoutCircle {
  x: number;
  z: number;
  r: number;
}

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

export type CityBlockType =
  | 'buildings'
  | 'park'
  | 'plaza'
  | 'monastery'
  | 'castle'
  | 'theatre'
  | 'docks'
  | 'historic-buildings';

export type CityBlockStyle = 'lots' | 'courtyard' | 'church' | 'bare';

export interface CityBlock {
  x: number;
  z: number;
  w: number;
  d: number;
  type: CityBlockType;
  name: string;
  style?: CityBlockStyle;
}

/**
 * Master TRUE 1:1 metric longitudinal Z anchors along the Via Etnea corridor
 * (local -Z = NNW along Via Etnea toward Mount Etna).
 * Verified OpenStreetMap / Google Maps distances from Piazza del Duomo (duomoCenter = -31.125):
 * - Piazza Università: ~134 m  -> z = -165.0 (OSM: ~129-138 m)
 * - Quattro Canti / Via Sangiuliano: ~307 m -> z = -338.0 (OSM: 307 m)
 * - Piazza Stesicoro / Corso Sicilia: ~558 m -> z = -589.0 (OSM: 558 m)
 * - Giardino Bellini (Villa Bellini): ~914 m (ingresso Via Etnea, parco fino a Piazza Roma) -> cz = -945.0
 * - Viale Regina Margherita / Corso Italia Origin: ~1,231 m -> z = -1262.0
 * - Piazza Roma (Ingresso Nord Villa Bellini): ~1,251 m -> cz = -1282.625 (OSM: 1,251 m)
 * - Piazza Cavour (Il Borgo): ~1,686 m -> z = -1717.0 (OSM: 1,686 m)
 * - Circonvallazione / Tondo Gioeni: ~2,714 m -> z = -2745.0 (OSM: 2,714 m)
 */
export const CATANIA_Z = {
  duomoCenter: -31.125,
  viaVittorioEmanuele: -63.0,
  viaRoccaforte: -100.5,
  viaRosario: -121.25,
  piazzaUniversita: -165.0,
  viaCollegiata: -194.0,
  viaManzoni: -238.0,
  viaSantaBarbara: -272.0,
  viaBiondi: -305.0,
  quattroCanti: -338.0,
  viaPrefettura: -440.0,
  viaMinoriti: -542.0,
  piazzaStesicoro: -589.0,
  viaNeve: -638.0,
  viaGemmellaro: -726.0,
  viaTeocrito: -812.0,
  viaPaciniUmberto: -900.0,
  villaBelliniCenter: -945.0,
  viaSanMicheleNord: -990.0,
  viaCarondaSud: -1080.0,
  viaUmbertoSud: -1170.0,
  vialeReginaMargherita: -1262.0,
  piazzaRomaCenter: -1282.625,
  viaUghetti: -1303.0,
  viaAlbertoMario: -1388.0,
  viaImbriani: -1470.0,
  viaMonserrato: -1552.0,
  viaIngegnere: -1634.0,
  piazzaCavourBorgo: -1717.0,
  viaCibele: -1820.0,
  viaSantaSofia: -2125.0,
  viaFlemingSud: -2435.0,
  circonvallazione: -2745.0,
} as const;

/**
 * Authoritative rigid 2D frame placing the Via Etnea Hero Spine in 1:1 Pure Geographic North
 * world space: local Fontana dell'Elefante (-7.0, -31.125) maps to world (0, 0), rotated by
 * VIA_ETNEA_YAW_RAD (~13.30° CCW from True North) so Via Etnea runs on its exact Google Maps azimuth.
 */
export const ETNEA_CORRIDOR_FRAME: OrientedFrame = createOrientedFrame(
  0.0,
  0.0,
  VIA_ETNEA_YAW_RAD,
  -7.0,
  CATANIA_Z.duomoCenter,
);

/** Transform a Via Etnea corridor local coordinate (lx, lz) into 1:1 Pure North world (x, z). */
export function etneaLocalToWorld(lx: number, lz: number): { x: number; z: number } {
  return localToWorld(lx, lz, ETNEA_CORRIDOR_FRAME);
}

/** Transform a 1:1 Pure North world coordinate (wx, wz) into Via Etnea corridor local (x, z). */
export function etneaWorldToLocal(wx: number, wz: number): { x: number; z: number } {
  const local = worldToLocal(wx, wz, ETNEA_CORRIDOR_FRAME);
  return { x: local.lx, z: local.lz };
}

/** Legacy compatibility constant kept for any helper referencing shift offsets. */
export const NORTH_SHIFT = -156;

/** Paving top surface of Piazza del Duomo, Piazza Università, and stone plazas. */
export const PAVE_Y = 0.42;

/** Half-width of Via Etnea carriageway between blocks (total width = 11 m, + block sidewalks = ~14.6 m). */
export const VIA_ETNEA_HALF_W = 5.5;

/** Realistic 1:1 architectural scale factor for Cattedrale di Sant'Agata (normalized from legacy 1.24). */
export const CATHEDRAL_SCALE = 1.04;

/**
 * Piazza del Duomo open plaza (74 m E-W × 56.75 m N-S, matching real Piazza del Duomo dimensions).
 * West edge x0 = -44.0 aligns cleanly with the west corner of Palazzo degli Elefanti
 * so Palazzo del Duomo Ovest (x ∈ [-71.0, -44.0]) NEVER clips Palazzo degli Elefanti.
 */
export const PLAZA = {
  x0: -44.0,
  x1: 30.0,
  z0: -59.5,
  z1: -2.75,
} as const;

/** Via Vittorio Emanuele II — primary E-W artery along the north of Piazza Duomo & Floretta garden. */
export const VE_STREET = {
  z: CATANIA_Z.viaVittorioEmanuele, // -63.0
  w: 7.0, // spans z = -66.5 .. -59.5
} as const;

/** Piazza Università central square dimensions (spans both west & east of Via Etnea). */
export const PIAZZA_UNIVERSITA = {
  x0: -24.0,
  x1: 24.0,
  z0: CATANIA_Z.piazzaUniversita - 26.0, // -241.0
  z1: CATANIA_Z.piazzaUniversita + 26.0, // -189.0
  cx: 0,
  cz: CATANIA_Z.piazzaUniversita, // -215.0
} as const;

/** Monument placements inside Piazza del Duomo & Via Etnea corridor (local Etnea coordinates). */
export const DUOMO_PLACEMENTS = {
  elephantFountain: { x: -7.0, z: -33.0, r: 5.5 },
  amenanoFountain: { x: -8.8, z: -4.1 },
  cathedral: { x: 31.5, z: -30.5 },
  floretta: { minX: 28.0, maxX: 90.5, minZ: -59.1, maxZ: -45.2, gateZ: -52.2 },
  palazzoElefanti: { x: -24.75, z: -82.0, w: 38.5, d: 31.0 },
  palazzoDuomoOvest: { x: -57.5, z: -33.5, w: 27.0, d: 51.0 },
  palazzoChierici: { x: 6.5, z: -7.6, w: 19.6, d: 9.2 },
  portaUzeda: { x: 22.7, z: -3.6, archHalfW: 2.6, pierW: 3.6, depth: 3.8 },
  palazzoAngoloGaribaldi: { x: -28.0, z: 8.5, w: 13.5, d: 11.5 },
  pescheria: { minX: -20.5, maxX: 2.2, minZ: -2.75, maxZ: 14.25 },
  giardinoPacini: {
    minX: 2.2,
    maxX: 36.2,
    minZ: 21.75,
    maxZ: 45.2,
    canalMinX: 7.6,
    canalMaxX: 10.6,
    bridgeMinX: 7.0,
    bridgeMaxX: 11.2,
    bridgeMinZ: 32.2,
    bridgeMaxZ: 35.8,
    bustX: 20.6,
    bustZ: 34.0,
    gateMinX: 18.4,
    gateMaxX: 22.8,
    chioscoX: 30.4,
    chioscoZ: 38.6,
    fontanellaX: 15.2,
    fontanellaZ: 30.8,
  },
  viaDusmet: { minX: -100, maxX: 100, minZ: 14.25, maxZ: 21.75, centerZ: 18.0, w: 7.5 },
  archiMarina: {
    z: 25.2,
    depth: 2.2,
    firstPierX: -15.8,
    pitch: 10.4,
    pierCount: 6,
    pierW: 2.0,
    springH: 4.5,
  },
  piazzaAlcala: {
    minX: 2.2,
    maxX: 36.2,
    minZ: 45.2,
    maxZ: 68.5,
    fountainX: 23.5,
    fountainZ: 57.5,
    fountainR: 3.8,
  },
  badiaSantAgata: { x: 56.5, z: -82.0, w: 37.0, d: 31.0 },
  palazzoUniversita: { x: -43.0, z: CATANIA_Z.piazzaUniversita, w: 38.0, d: 52.0 },
  palazzoSanGiuliano: { x: 42.0, z: CATANIA_Z.piazzaUniversita, w: 36.0, d: 52.0 },
  palazzoSammartino: { x: 19.25, z: -82.0, w: 27.5, d: 31.0 },
  palazzoGioeni: { x: -14.75, z: CATANIA_Z.viaCollegiata - 13.0, w: 18.5, d: 20.0 },
  palazzoLaPiana: { x: 14.75, z: CATANIA_Z.viaCollegiata - 22.0, w: 18.5, d: 38.0 },
  collegiataBlock: { x: -14.75, z: CATANIA_Z.viaCollegiata - 32.0, w: 18.5, d: 18.0 },
} as const;

export const DUOMO_ETNEA_NS_STREETS: StreetNS[] = [
  { x: -76.0, w: 5.0, name: 'Via San Giuseppe al Duomo', spans: [[CATANIA_Z.quattroCanti + 3.5, -2.75]] },
  { x: 35.5, w: 5.0, name: "Via della Loggetta / Via Sant'Agata", spans: [[-97.5, -66.5]] },
  { x: 62.5, w: 5.0, name: 'Via Antonino Longo / Piazza Scammacca', spans: [[CATANIA_Z.quattroCanti + 3.5, -103.5]] },
  { x: 96.5, w: 7.0, name: 'Via Ventimiglia / Via Raddusa', spans: [[-97.5, -2.75]] },
];

export const DUOMO_ETNEA_EW_STREETS: StreetEW[] = [
  { z: VE_STREET.z, w: VE_STREET.w, name: 'Via Vittorio Emanuele II (nord del Duomo)', xs: [[-100, 100]] },
  { z: CATANIA_Z.viaRoccaforte, w: 6.0, name: 'Via Roccaforte / Via Santa Maria del Rosario', xs: [[-100, 100]] },
  { z: CATANIA_Z.viaRosario, w: 5.0, name: 'Via Santa Maria del Rosario / Via Bicocca', xs: [[-100, 100]] },
  { z: CATANIA_Z.viaCollegiata, w: 6.0, name: 'Via Collegiata / Via Euplio Reina', xs: [[-73.5, 100]] },
  { z: CATANIA_Z.viaManzoni, w: 6.0, name: 'Via Alessandro Manzoni / Via San Michele', xs: [[-100, 100]] },
  { z: CATANIA_Z.viaSantaBarbara, w: 6.0, name: 'Via Santa Barbara / Via Spampinato', xs: [[-100, 100]] },
  { z: CATANIA_Z.viaBiondi, w: 6.0, name: 'Via Biondi / Piazza Manganelli', xs: [[-100, 100]] },
];

/** Names of Duomo/Università custom-paved bare blocks that MUST NOT get a duplicate generic slab in City.ts. */
export const CUSTOM_PAVED_DUOMO_BLOCKS = new Set<string>([
  'Palazzo del Duomo Ovest / Via Garibaldi',
  'Cattedrale e Giardino della Floretta',
  'Piazza Università',
  'Piazza Università (lato est)',
]);

export const DUOMO_ETNEA_BLOCKS: CityBlock[] = [
  // ——— Fascia Piazza del Duomo / Cattedrale (z: -59.5 .. -2.75, d = 56.75, cz = -31.125) ———
  { x: -89.25, z: -31.125, w: 21.5, d: 56.75, type: 'historic-buildings', style: 'lots', name: 'Civita' },
  { x: -58.75, z: -31.125, w: 29.5, d: 56.75, type: 'plaza', style: 'bare', name: 'Palazzo del Duomo Ovest / Via Garibaldi' },
  { x: 61.5, z: -31.125, w: 63.0, d: 56.75, type: 'plaza', style: 'bare', name: 'Cattedrale e Giardino della Floretta' },

  // ——— Fascia Palazzo degli Elefanti & Badia di Sant'Agata (z: -97.5 .. -66.5, d = 31.0, cz = -82.0) ———
  { x: -89.25, z: -82.0, w: 21.5, d: 31.0, type: 'buildings', name: 'Borgo Sanzio Sud' },
  { x: -58.75, z: -82.0, w: 29.5, d: 31.0, type: 'historic-buildings', style: 'lots', name: 'Via Stadio Grassi' },
  { x: -24.75, z: -82.0, w: 38.5, d: 31.0, type: 'plaza', style: 'bare', name: 'Palazzo degli Elefanti' },
  { x: 19.25, z: -82.0, w: 27.5, d: 31.0, type: 'plaza', style: 'bare', name: 'Palazzo Sammartino (Via Etnea)' },
  { x: 56.5, z: -82.0, w: 37.0, d: 31.0, type: 'plaza', style: 'bare', name: "Badia di Sant'Agata" },
  { x: 84.0, z: -82.0, w: 18.0, d: 31.0, type: 'historic-buildings', style: 'lots', name: 'Palazzo Marletta / Centro Est' },

  // ——— Fascia Intermedia 1: Roccaforte -> Via Rosario (z: -118.75 .. -103.5, d = 15.25, cz = -111.125) ———
  { x: -89.25, z: -111.125, w: 21.5, d: 15.25, type: 'historic-buildings', style: 'lots', name: 'Via San Giuseppe al Duomo Centro' },
  { x: -39.5, z: -111.125, w: 68.0, d: 15.25, type: 'historic-buildings', style: 'lots', name: 'Palazzi Via Etnea · Roccaforte Ovest' },
  { x: 32.75, z: -111.125, w: 54.5, d: 15.25, type: 'historic-buildings', style: 'lots', name: 'Palazzi Via Etnea · Roccaforte Est' },
  { x: 82.5, z: -111.125, w: 35.0, d: 15.25, type: 'historic-buildings', style: 'lots', name: 'Via Landolina / Centro Storico Est' },

  // ——— Fascia Intermedia 2: Via Rosario -> Piazza Università Sud (z: -139.0 .. -123.75, d = 15.25, cz = -131.375) ———
  { x: -89.25, z: -131.375, w: 21.5, d: 15.25, type: 'historic-buildings', style: 'lots', name: 'Via Crociferi Sud' },
  { x: -39.5, z: -131.375, w: 68.0, d: 15.25, type: 'historic-buildings', style: 'lots', name: 'Palazzi Via Etnea · Università Sud-Ovest' },
  { x: 32.75, z: -131.375, w: 54.5, d: 15.25, type: 'historic-buildings', style: 'lots', name: 'Palazzi Via Etnea · Università Sud-Est' },
  { x: 82.5, z: -131.375, w: 35.0, d: 15.25, type: 'historic-buildings', style: 'lots', name: 'Via Bicocca / Scammacca Sud' },

  // ——— Fascia Piazza Università (z: -191.0 .. -139.0, d = 52.0, cz = -165.0) ———
  { x: -89.25, z: CATANIA_Z.piazzaUniversita, w: 21.5, d: 52.0, type: 'buildings', name: 'Borgo Sanzio' },
  { x: -67.75, z: CATANIA_Z.piazzaUniversita, w: 11.5, d: 52.0, type: 'historic-buildings', style: 'lots', name: 'Via Crociferi Sud-Est' },
  { x: -43.0, z: CATANIA_Z.piazzaUniversita, w: 38.0, d: 52.0, type: 'plaza', style: 'bare', name: "Palazzo dell'Università" },
  { x: -14.75, z: CATANIA_Z.piazzaUniversita, w: 18.5, d: 52.0, type: 'plaza', style: 'bare', name: 'Piazza Università' },
  { x: 14.75, z: CATANIA_Z.piazzaUniversita, w: 18.5, d: 52.0, type: 'plaza', style: 'bare', name: 'Piazza Università (lato est)' },
  { x: 42.0, z: CATANIA_Z.piazzaUniversita, w: 36.0, d: 52.0, type: 'plaza', style: 'bare', name: 'Palazzo San Giuliano' },
  { x: 82.5, z: CATANIA_Z.piazzaUniversita, w: 35.0, d: 52.0, type: 'buildings', name: 'Piazza Scammacca' },

  // ——— Fascia Collegiata & Piazza Ogninella (z: -235.0 .. -197.0, d = 38.0, cz = -216.0) ———
  { x: -89.25, z: -216.0, w: 21.5, d: 38.0, type: 'buildings', name: 'Borgo Sanzio Nord' },
  { x: -48.75, z: -216.0, w: 49.5, d: 38.0, type: 'historic-buildings', style: 'lots', name: 'Basilica della Collegiata' },
  { x: -14.75, z: -216.0, w: 18.5, d: 38.0, type: 'plaza', style: 'bare', name: "Palazzo Gioeni d'Angiò / Via Etnea Nord Ovest" },
  { x: 14.75, z: -216.0, w: 18.5, d: 38.0, type: 'plaza', style: 'bare', name: 'Palazzo La Piana / Via Etnea Nord Est' },
  { x: 42.0, z: -216.0, w: 36.0, d: 38.0, type: 'historic-buildings', style: 'lots', name: 'Via Vasta' },
  { x: 72.5, z: -216.0, w: 15.0, d: 38.0, type: 'plaza', name: 'Piazza Ogninella' },
  { x: 90.0, z: -216.0, w: 20.0, d: 38.0, type: 'historic-buildings', style: 'lots', name: 'Via Perrotta / Via Penninello' },

  // ——— Fascia Intermedia 3: Manzoni -> Santa Barbara (z: -269.0 .. -241.0, d = 28.0, cz = -255.0) ———
  { x: -89.25, z: -255.0, w: 21.5, d: 28.0, type: 'buildings', name: 'Via Crociferi Centro' },
  { x: -39.5, z: -255.0, w: 68.0, d: 28.0, type: 'historic-buildings', style: 'lots', name: 'Palazzi Via Etnea · Collegiata Nord Ovest' },
  { x: 32.75, z: -255.0, w: 54.5, d: 28.0, type: 'historic-buildings', style: 'lots', name: 'Palazzi Via Etnea · San Michele Est' },
  { x: 82.5, z: -255.0, w: 35.0, d: 28.0, type: 'buildings', name: 'Via San Michele / Piazza Ogninella Nord' },

  // ——— Fascia Intermedia 4: Santa Barbara -> Biondi (z: -302.0 .. -275.0, d = 27.0, cz = -288.5) ———
  { x: -89.25, z: -288.5, w: 21.5, d: 27.0, type: 'buildings', name: 'Via Crociferi Nord' },
  { x: -39.5, z: -288.5, w: 68.0, d: 27.0, type: 'historic-buildings', style: 'lots', name: 'Palazzi Via Etnea · Santa Barbara Ovest' },
  { x: 32.75, z: -288.5, w: 54.5, d: 27.0, type: 'historic-buildings', style: 'lots', name: 'Palazzi Via Etnea · Biondi Est' },
  { x: 82.5, z: -288.5, w: 35.0, d: 27.0, type: 'buildings', name: 'Via Biondi / Piazza Manganelli' },

  // ——— Fascia Intermedia 5: Approccio Quattro Canti (z: -334.5 .. -308.0, d = 26.5, cz = -321.25) ———
  { x: -89.25, z: -321.25, w: 21.5, d: 26.5, type: 'buildings', name: 'Via Santa Barbara Ovest' },
  { x: -39.5, z: -321.25, w: 68.0, d: 26.5, type: 'historic-buildings', style: 'lots', name: 'Palazzi Via Etnea · Quattro Canti Sud-Ovest' },
  { x: 32.75, z: -321.25, w: 54.5, d: 26.5, type: 'historic-buildings', style: 'lots', name: 'Palazzi Via Etnea · Quattro Canti Sud-Est' },
  { x: 82.5, z: -321.25, w: 35.0, d: 26.5, type: 'buildings', name: 'Palazzo Manganelli / Via Antonino di Sangiuliano' },
];

const DUOMO_ETNEA_LANDMARKS_LOCAL: { name: string; x: number; z: number }[] = [
  { name: 'Piazza del Duomo', x: -7.0, z: -31.125 },
  { name: "Cattedrale di Sant'Agata", x: DUOMO_PLACEMENTS.cathedral.x, z: DUOMO_PLACEMENTS.cathedral.z },
  { name: 'Giardino della Cattedrale (La Floretta)', x: 52.0, z: DUOMO_PLACEMENTS.floretta.gateZ },
  { name: 'Palazzo degli Elefanti', x: DUOMO_PLACEMENTS.palazzoElefanti.x, z: -69.0 },
  { name: 'Palazzo del Seminario dei Chierici', x: 6.5, z: -7.6 },
  { name: "Fontana dell'Elefante", x: DUOMO_PLACEMENTS.elephantFountain.x, z: DUOMO_PLACEMENTS.elephantFountain.z },
  { name: "Fontana dell'Amenano", x: -8.8, z: -4.1 },
  { name: 'Porta Uzeda', x: 22.7, z: -3.6 },
  { name: 'La Pescheria', x: -10.6, z: 8.5 },
  { name: 'Via Cardinale Giuseppe Benedetto Dusmet', x: 22.7, z: 18.0 },
  { name: 'Archi della Marina', x: 20.6, z: 25.2 },
  { name: 'Giardino Pacini', x: 20.6, z: 34.0 },
  { name: 'Piazza Alcalà (Piazza Paolo Borsellino)', x: 23.5, z: 57.5 },
  { name: 'Via Vittorio Emanuele II', x: 0, z: VE_STREET.z },
  { name: "Badia di Sant'Agata", x: 56.5, z: -72.0 },
  { name: 'Via Etnea', x: 0, z: -120.0 },
  { name: 'Via Roccaforte', x: 25.0, z: CATANIA_Z.viaRoccaforte },
  { name: 'Piazza Università', x: 0, z: PIAZZA_UNIVERSITA.cz },
  { name: "Palazzo dell'Università", x: -43.0, z: PIAZZA_UNIVERSITA.cz },
  { name: 'Palazzo San Giuliano', x: 42.0, z: PIAZZA_UNIVERSITA.cz },
  { name: 'Basilica della Collegiata', x: -14.75, z: DUOMO_PLACEMENTS.collegiataBlock.z },
];

/** World-space (1:1 Pure North) landmarks for the Duomo -> Via Etnea -> Piazza Università corridor. */
export const DUOMO_ETNEA_LANDMARKS: { name: string; x: number; z: number }[] =
  DUOMO_ETNEA_LANDMARKS_LOCAL.map((lm) => {
    const w = etneaLocalToWorld(lm.x, lm.z);
    return { name: lm.name, x: Math.round(w.x * 10) / 10, z: Math.round(w.z * 10) / 10 };
  });

/** Pure AABB overlap check with small tolerance so touching edges don't count as overlaps. */
export function boxesOverlap(a: LayoutAABB, b: LayoutAABB, eps = 0.05): boolean {
  return (
    a.minX < b.maxX - eps &&
    a.maxX > b.minX + eps &&
    a.minZ < b.maxZ - eps &&
    a.maxZ > b.minZ + eps
  );
}

export function blockToAABB(b: Pick<CityBlock, 'x' | 'z' | 'w' | 'd'>): LayoutAABB {
  return {
    minX: b.x - b.w / 2,
    maxX: b.x + b.w / 2,
    minZ: b.z - b.d / 2,
    maxZ: b.z + b.d / 2,
  };
}

export function pointInAABB(x: number, z: number, box: LayoutAABB, pad = 0): boolean {
  return (
    x >= box.minX - pad &&
    x <= box.maxX + pad &&
    z >= box.minZ - pad &&
    z <= box.maxZ + pad
  );
}

/** Local-space ground height rule for the Duomo + Via Etnea + Piazza Università corridor. */
export function duomoEtneaGroundHeightLocal(x: number, z: number, _sidewalk: number): number | null {
  // Cathedral Floretta lush garden soil/lawn beds
  const fl = DUOMO_PLACEMENTS.floretta;
  if (
    x >= fl.minX + 0.8 &&
    x <= fl.maxX - 0.8 &&
    z >= fl.minZ + 0.8 &&
    z <= fl.maxZ - 0.6
  ) {
    return PAVE_Y + 0.16;
  }
  // Piazza del Duomo open plaza
  if (x >= PLAZA.x0 && x <= PLAZA.x1 && z >= PLAZA.z0 && z <= PLAZA.z1) {
    const cat = DUOMO_PLACEMENTS.cathedral;
    if (
      x >= cat.x - 4.0 * CATHEDRAL_SCALE &&
      x <= cat.x &&
      z >= cat.z - 11.8 * CATHEDRAL_SCALE &&
      z <= cat.z + 11.8 * CATHEDRAL_SCALE
    ) {
      return PAVE_Y + 0.72 * CATHEDRAL_SCALE;
    }
    return PAVE_Y;
  }
  // Cathedral & Floretta block east + Palazzo Duomo Ovest & Via Garibaldi west of Piazza Duomo
  if (x > PLAZA.x1 && x <= 93.0 && z >= PLAZA.z0 && z <= PLAZA.z1) {
    return PAVE_Y;
  }
  if (x >= -73.5 && x < PLAZA.x0 && z >= PLAZA.z0 && z <= PLAZA.z1) {
    return PAVE_Y;
  }
  // Monumental lava-stone steps descending behind Fontana dell'Amenano into La Pescheria
  if (x >= -20.5 && x <= -3.2 && z > PLAZA.z1 && z <= 2.75) {
    const t = Math.max(0, Math.min(1, (z - PLAZA.z1) / (2.75 - PLAZA.z1)));
    return PAVE_Y * (1 - t) + 0.08 * t;
  }
  // Sloped basalt Discesa di Porta Uzeda & historic Chierici/Arcivescovado terrace descending to Via Cardinale Dusmet
  if (x >= 2.2 && x <= 36.2 && z > PLAZA.z1 && z <= 14.25) {
    if (x >= 19.6 && x <= 26.2) {
      if (z <= 8.0) {
        const t = Math.max(0, Math.min(1, (z - PLAZA.z1) / (8.0 - PLAZA.z1)));
        return PAVE_Y * (1 - t) + 0.045 * t;
      }
      return 0.045;
    }
    return 0.08;
  }
  // La Pescheria cobblestone fish-market basin
  if (
    x >= DUOMO_PLACEMENTS.pescheria.minX &&
    x <= DUOMO_PLACEMENTS.pescheria.maxX &&
    z > 2.75 &&
    z <= DUOMO_PLACEMENTS.pescheria.maxZ
  ) {
    return 0.08;
  }
  // Via Cardinale Giuseppe Benedetto Dusmet
  const vd = DUOMO_PLACEMENTS.viaDusmet;
  if (x >= vd.minX && x <= vd.maxX && z > vd.minZ && z <= vd.maxZ) {
    return 0.045;
  }
  // Giardino Pacini & Amenano footbridge
  const gp = DUOMO_PLACEMENTS.giardinoPacini;
  if (x >= gp.minX && x <= gp.maxX && z > gp.minZ && z <= gp.maxZ) {
    if (
      x >= gp.bridgeMinX &&
      x <= gp.bridgeMaxX &&
      z >= gp.bridgeMinZ &&
      z <= gp.bridgeMaxZ
    ) {
      const halfSpan = (gp.bridgeMaxX - gp.bridgeMinX) / 2;
      const cx = (gp.bridgeMinX + gp.bridgeMaxX) / 2;
      const u = Math.max(-1, Math.min(1, (x - cx) / halfSpan));
      return 0.1 + 0.38 * (1 - u * u);
    }
    return 0.1;
  }
  // Piazza Alcalà (Piazza Paolo Borsellino)
  const pa = DUOMO_PLACEMENTS.piazzaAlcala;
  if (x >= pa.minX && x <= pa.maxX && z > pa.minZ && z <= pa.maxZ) {
    return 0.06;
  }
  // Via Giuseppe Garibaldi historic entrance corridor
  if (x >= -73.5 && x < -20.5 && z > PLAZA.z1 && z <= 2.75) {
    return 0.045;
  }
  // Via Vittorio Emanuele II historic basalt strip
  if (Math.abs(z - VE_STREET.z) <= VE_STREET.w / 2 && x >= -100 && x <= 100) {
    return 0.045;
  }
  // Piazza Università continuous limestone & basalt slab
  if (
    x >= PIAZZA_UNIVERSITA.x0 &&
    x <= PIAZZA_UNIVERSITA.x1 &&
    z >= PIAZZA_UNIVERSITA.z0 &&
    z <= PIAZZA_UNIVERSITA.z1
  ) {
    return PAVE_Y;
  }
  // Via Etnea basalt roadway through Palazzo degli Elefanti -> Collegiata -> Quattro Canti
  if (Math.abs(x) <= VIA_ETNEA_HALF_W && z <= PLAZA.z0 && z >= CATANIA_Z.quattroCanti + 3.5) {
    return 0.045;
  }
  // Cross streets in the Duomo -> Quattro Canti corridor
  if (Math.abs(z - CATANIA_Z.viaRoccaforte) <= 3.0 && x >= -100 && x <= 100) return 0.035;
  if (Math.abs(z - CATANIA_Z.viaRosario) <= 2.5 && x >= -100 && x <= 100) return 0.035;
  if (Math.abs(z - CATANIA_Z.viaCollegiata) <= 3.0 && x >= -73.5 && x <= 100) return 0.035;
  if (Math.abs(z - CATANIA_Z.viaManzoni) <= 3.0 && x >= -100 && x <= 100) return 0.035;
  if (Math.abs(z - CATANIA_Z.viaSantaBarbara) <= 3.0 && x >= -100 && x <= 100) return 0.035;
  if (Math.abs(z - CATANIA_Z.viaBiondi) <= 3.0 && x >= -100 && x <= 100) return 0.035;

  // Inner courtyards of Palazzo degli Elefanti, Palazzo dell'Università, Palazzo San Giuliano
  const pe = DUOMO_PLACEMENTS.palazzoElefanti;
  if (Math.abs(x - pe.x) <= 8.5 && Math.abs(z - pe.z) <= 5.5) return PAVE_Y;
  const pu = DUOMO_PLACEMENTS.palazzoUniversita;
  if (Math.abs(x - pu.x) <= 9.0 && Math.abs(z - pu.z) <= 13.0) return PAVE_Y;
  const ps = DUOMO_PLACEMENTS.palazzoSanGiuliano;
  if (Math.abs(x - ps.x) <= 8.5 && Math.abs(z - ps.z) <= 13.0) return PAVE_Y;

  return null;
}

/** World-space (1:1 Pure North) ground height resolver for Duomo + Via Etnea + Piazza Università. */
export function duomoEtneaGroundHeight(wx: number, wz: number, sidewalk: number): number | null {
  const local = etneaWorldToLocal(wx, wz);
  return duomoEtneaGroundHeightLocal(local.x, local.z, sidewalk);
}

/** Local-space place/street label for the historic Duomo -> Pescheria -> Via Etnea -> Piazza Università corridor. */
export function duomoEtneaLocationNameLocal(x: number, z: number): string | null {
  const fl = DUOMO_PLACEMENTS.floretta;
  if (x >= fl.minX && x <= fl.maxX && z >= fl.minZ && z <= fl.maxZ) {
    return 'Giardino della Cattedrale (La Floretta)';
  }
  const pu = DUOMO_PLACEMENTS.portaUzeda;
  if (Math.abs(x - pu.x) <= pu.archHalfW + 1.4 && z >= pu.z - pu.depth && z <= 14.25) {
    return 'Porta Uzeda';
  }
  const vd = DUOMO_PLACEMENTS.viaDusmet;
  if (x >= vd.minX && x <= vd.maxX && z >= vd.minZ && z <= vd.maxZ) {
    return 'Via Cardinale Giuseppe Benedetto Dusmet';
  }
  const am = DUOMO_PLACEMENTS.archiMarina;
  const amMinX = am.firstPierX - am.pierW / 2;
  const amMaxX = am.firstPierX + (am.pierCount - 1) * am.pitch + am.pierW / 2;
  if (x >= amMinX && x <= amMaxX && z >= am.z - am.depth * 0.75 && z <= am.z + am.depth * 0.75) {
    return x >= DUOMO_PLACEMENTS.giardinoPacini.minX
      ? 'Archi della Marina · Giardino Pacini'
      : 'Archi della Marina · Via Cardinale Dusmet';
  }
  const gp = DUOMO_PLACEMENTS.giardinoPacini;
  if (x >= gp.minX && x <= gp.maxX && z > gp.minZ && z <= gp.maxZ) {
    return 'Giardino Pacini';
  }
  const pa = DUOMO_PLACEMENTS.piazzaAlcala;
  if (x >= pa.minX && x <= pa.maxX && z > pa.minZ && z <= pa.maxZ) {
    return 'Piazza Alcalà (Piazza Paolo Borsellino)';
  }
  if (x > DUOMO_PLACEMENTS.pescheria.maxX && x < 19.6 && z > PLAZA.z1 + 0.4 && z <= 14.25) {
    return 'Via Cardinale Giuseppe Benedetto Dusmet';
  }
  const pe = DUOMO_PLACEMENTS.pescheria;
  if (x >= pe.minX && x <= pe.maxX && z > PLAZA.z1 + 0.4 && z <= pe.maxZ) {
    return 'La Pescheria di Catania';
  }
  if (
    (x >= -73.5 && x < PLAZA.x0 && z >= -8.0 && z <= 2.75) ||
    (x >= PLAZA.x0 && x <= -20.5 && z > PLAZA.z1 - 0.4 && z <= 2.75)
  ) {
    return 'Via Giuseppe Garibaldi';
  }
  if (x >= PLAZA.x0 && x <= PLAZA.x1 && z >= PLAZA.z0 && z <= PLAZA.z1 + 0.4) {
    return 'Piazza del Duomo';
  }
  if (Math.abs(z - VE_STREET.z) <= VE_STREET.w / 2 + 1.5 && x >= -100 && x <= 100) {
    return 'Via Vittorio Emanuele II';
  }
  if (
    x >= PIAZZA_UNIVERSITA.x0 - 4 &&
    x <= PIAZZA_UNIVERSITA.x1 + 4 &&
    z >= PIAZZA_UNIVERSITA.z0 &&
    z <= PIAZZA_UNIVERSITA.z1
  ) {
    return 'Piazza Università';
  }
  if (Math.abs(x) <= VIA_ETNEA_HALF_W + 2.4 && z < PLAZA.z0 && z >= CATANIA_Z.quattroCanti + 3.5) {
    return 'Via Etnea';
  }
  return null;
}

/** World-space (1:1 Pure North) place/street label for the Duomo -> Via Etnea -> Piazza Università corridor. */
export function duomoEtneaLocationName(wx: number, wz: number): string | null {
  const local = etneaWorldToLocal(wx, wz);
  return duomoEtneaLocationNameLocal(local.x, local.z);
}
