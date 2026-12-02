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
  pointInPolygon2D,
  worldToLocal,
  type OrientedFrame,
} from './orientedFrame';
import { STRUCTURE_BY_ID, worldToSpecLocal } from './cataniaRegistry';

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
  viaRoccaforte: -135.5,
  viaRosario: -135.5,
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
  floretta: { minX: 28.0, maxX: 90.5, minZ: -59.1, maxZ: -42.2, gateZ: -50.6 },
  palazzoElefanti: { x: -24.75, z: -99.5, w: 38.5, d: 66.0 },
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
  palazzoSammartino: { x: 19.25, z: -99.5, w: 27.5, d: 66.0 },
  palazzoGioeni: { x: -14.75, z: CATANIA_Z.viaCollegiata - 13.0, w: 18.5, d: 20.0 },
  palazzoLaPiana: { x: 14.75, z: CATANIA_Z.viaCollegiata - 22.0, w: 18.5, d: 38.0 },
  collegiataBlock: { x: -14.75, z: CATANIA_Z.viaCollegiata - 32.0, w: 18.5, d: 18.0 },
} as const;

export const DUOMO_ETNEA_NS_STREETS: StreetNS[] = [
  { x: -76.0, w: 5.0, name: 'Via San Giuseppe al Duomo', spans: [[CATANIA_Z.quattroCanti + 3.5, -2.75]] },
  { x: 35.5, w: 5.0, name: "Via della Loggetta / Via Sant'Agata", spans: [[-132.5, -66.5]] },
  { x: 62.5, w: 5.0, name: 'Via Antonino Longo / Piazza Scammacca', spans: [[CATANIA_Z.quattroCanti + 3.5, -138.5]] },
  { x: 96.5, w: 7.0, name: 'Via Ventimiglia / Via Raddusa', spans: [[-132.5, -2.75]] },
];

export const DUOMO_ETNEA_EW_STREETS: StreetEW[] = [
  { z: VE_STREET.z, w: VE_STREET.w, name: 'Via Vittorio Emanuele II (nord del Duomo)', xs: [[-100, 100]] },
  { z: CATANIA_Z.viaRoccaforte, w: 6.0, name: 'Via Bicocca / Via Santa Maria del Rosario / Via Roccaforte', xs: [[-100, 100]] },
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

  // ——— Fascia Palazzo degli Elefanti, Palazzo Sammartino & Badia di Sant'Agata (z: -132.5 .. -66.5, d = 66.0, cz = -99.5) ———
  // Connessa direttamente a Piazza Università attraverso la sola Via Bicocca / Via Santa Maria del Rosario (nessun isolato fittizio intermedio!)
  { x: -89.25, z: -99.5, w: 21.5, d: 66.0, type: 'historic-buildings', style: 'lots', name: 'Via San Giuseppe al Duomo · Via Crociferi Sud' },
  { x: -58.75, z: -99.5, w: 29.5, d: 66.0, type: 'historic-buildings', style: 'lots', name: 'Via Stadio Grassi / Retro Municipio' },
  { x: -24.75, z: -99.5, w: 38.5, d: 66.0, type: 'plaza', style: 'bare', name: 'Palazzo degli Elefanti' },
  { x: 19.25, z: -99.5, w: 27.5, d: 66.0, type: 'plaza', style: 'bare', name: 'Palazzo Sammartino (Via Etnea)' },
  { x: 56.5, z: -82.0, w: 37.0, d: 31.0, type: 'plaza', style: 'bare', name: "Badia di Sant'Agata" },
  { x: 84.0, z: -82.0, w: 18.0, d: 31.0, type: 'historic-buildings', style: 'lots', name: 'Palazzo Marletta / Centro Est' },
  { x: 65.5, z: -115.0, w: 55.0, d: 35.0, type: 'historic-buildings', style: 'lots', name: 'Via Landolina / Badia Nord' },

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

/** World-space (1:1 Pure North) landmarks for every standalone Duomo & Piazza Università structure. */
export const DUOMO_ETNEA_LANDMARKS: { name: string; x: number; z: number }[] = [
  { name: 'Piazza del Duomo', x: STRUCTURE_BY_ID.piazza_duomo_plaza.x, z: STRUCTURE_BY_ID.piazza_duomo_plaza.z },
  { name: "Cattedrale di Sant'Agata", x: STRUCTURE_BY_ID.cattedrale_sant_agata.x, z: STRUCTURE_BY_ID.cattedrale_sant_agata.z },
  { name: 'Giardino della Cattedrale (La Floretta)', x: STRUCTURE_BY_ID.giardino_floretta.x, z: STRUCTURE_BY_ID.giardino_floretta.z },
  { name: 'Palazzo degli Elefanti', x: STRUCTURE_BY_ID.palazzo_elefanti.x, z: STRUCTURE_BY_ID.palazzo_elefanti.z },
  { name: 'Palazzo del Seminario dei Chierici', x: STRUCTURE_BY_ID.palazzo_chierici.x, z: STRUCTURE_BY_ID.palazzo_chierici.z },
  { name: 'Palazzo San Demetrio · Via Garibaldi', x: STRUCTURE_BY_ID.palazzo_san_demetrio.x, z: STRUCTURE_BY_ID.palazzo_san_demetrio.z },
  { name: 'Palazzo Arcivescovile Sud · Museo Diocesano', x: STRUCTURE_BY_ID.palazzo_arcivescovile_sud.x, z: STRUCTURE_BY_ID.palazzo_arcivescovile_sud.z },
  { name: "Fontana dell'Elefante", x: STRUCTURE_BY_ID.fontana_elefante.x, z: STRUCTURE_BY_ID.fontana_elefante.z },
  { name: "Fontana dell'Amenano", x: STRUCTURE_BY_ID.fontana_amenano.x, z: STRUCTURE_BY_ID.fontana_amenano.z },
  { name: 'Porta Uzeda', x: STRUCTURE_BY_ID.porta_uzeda.x, z: STRUCTURE_BY_ID.porta_uzeda.z },
  { name: 'La Pescheria', x: STRUCTURE_BY_ID.la_pescheria.x, z: STRUCTURE_BY_ID.la_pescheria.z },
  { name: "Badia di Sant'Agata", x: STRUCTURE_BY_ID.badia_sant_agata.x, z: STRUCTURE_BY_ID.badia_sant_agata.z },
  { name: 'Piazza Università', x: STRUCTURE_BY_ID.piazza_universita_plaza.x, z: STRUCTURE_BY_ID.piazza_universita_plaza.z },
  { name: "Palazzo dell'Università", x: STRUCTURE_BY_ID.palazzo_universita.x, z: STRUCTURE_BY_ID.palazzo_universita.z },
  { name: 'Palazzo San Giuliano', x: STRUCTURE_BY_ID.palazzo_san_giuliano.x, z: STRUCTURE_BY_ID.palazzo_san_giuliano.z },
  { name: 'Basilica della Collegiata', x: STRUCTURE_BY_ID.basilica_collegiata.x, z: STRUCTURE_BY_ID.basilica_collegiata.z },
];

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

/** Local-space ground height rule (kept for legacy unit tests exercising local corridor math). */
export function duomoEtneaGroundHeightLocal(x: number, z: number, _sidewalk: number): number | null {
  const fl = DUOMO_PLACEMENTS.floretta;
  if (x >= fl.minX + 0.8 && x <= fl.maxX - 0.8 && z >= fl.minZ + 0.8 && z <= fl.maxZ - 0.6) {
    return PAVE_Y + 0.16;
  }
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
  if (x >= -20.5 && x <= -3.2 && z > PLAZA.z1 && z <= 2.75) {
    const t = Math.max(0, Math.min(1, (z - PLAZA.z1) / (2.75 - PLAZA.z1)));
    return PAVE_Y * (1 - t) + 0.08 * t;
  }
  if (
    x >= DUOMO_PLACEMENTS.pescheria.minX &&
    x <= DUOMO_PLACEMENTS.pescheria.maxX &&
    z > 2.75 &&
    z <= DUOMO_PLACEMENTS.pescheria.maxZ
  ) {
    return 0.08;
  }
  if (
    x >= PIAZZA_UNIVERSITA.x0 &&
    x <= PIAZZA_UNIVERSITA.x1 &&
    z >= PIAZZA_UNIVERSITA.z0 &&
    z <= PIAZZA_UNIVERSITA.z1
  ) {
    return PAVE_Y;
  }
  return null;
}

/**
 * World-space (1:1 Pure North) ground height resolver for every disassembled standalone
 * Piazza del Duomo & Piazza Università structure. Returns `null` on real OSM streets so
 * real OSM road elevation seamlessly underlies the surrounding historic center.
 */
export function duomoEtneaGroundHeight(wx: number, wz: number, _sidewalk: number): number | null {
  // 1. Giardino della Cattedrale (La Floretta — exact polygon WAY 58102763)
  {
    const spec = STRUCTURE_BY_ID.giardino_floretta;
    if (spec.worldPolygon && pointInPolygon2D(wx, wz, spec.worldPolygon)) {
      return PAVE_Y + 0.16;
    }
  }
  // 2. Cattedrale di Sant'Agata sagrato steps + 12-vertex cruciform polygon
  {
    const spec = STRUCTURE_BY_ID.cattedrale_sant_agata;
    const { lx, lz } = worldToSpecLocal(wx, wz, spec);
    if (lx >= -spec.nativeW * 0.5 - 1.5 && lx <= -spec.nativeW * 0.5 + 4.5 && Math.abs(lz) <= 12.2) {
      return PAVE_Y + 0.72;
    }
    if (spec.worldPolygon && pointInPolygon2D(wx, wz, spec.worldPolygon)) {
      return PAVE_Y;
    }
  }
  // 3. Piazza del Duomo open paving slab
  {
    const spec = STRUCTURE_BY_ID.piazza_duomo_plaza;
    const { lx, lz } = worldToSpecLocal(wx, wz, spec);
    if (Math.abs(lx) <= spec.nativeW * 0.5 && Math.abs(lz) <= spec.nativeD * 0.5) {
      return PAVE_Y;
    }
  }
  // 4. La Pescheria L-shaped sunken cobblestone basin + 12-step Amenano & Benedetto staircases
  {
    const spec = STRUCTURE_BY_ID.la_pescheria;
    if (spec.worldPolygon && pointInPolygon2D(wx, wz, spec.worldPolygon)) {
      const { lx, lz } = worldToSpecLocal(wx, wz, spec);
      // North descent behind Fontana dell'Amenano
      if (lz < -14.5) {
        const t = Math.max(0, Math.min(1, (lz - -21.0) / 6.5));
        return PAVE_Y * (1 - t) + 0.08 * t;
      }
      // East 12-step volcanic basalt flight (WAY 553105926) along Piazza Alonzo di Benedetto
      if (lx >= 8.5 && lx <= 12.5 && lz >= 0.0 && lz <= 11.0) {
        const t = Math.max(0, Math.min(1, (12.5 - lx) / 4.0));
        return PAVE_Y * (1 - t) + 0.08 * t;
      }
      return 0.08;
    }
  }
  // 5. Porta Uzeda passable road arch (keeps Via Etnea -> Via Dusmet flush with street)
  {
    const spec = STRUCTURE_BY_ID.porta_uzeda;
    const { lx, lz } = worldToSpecLocal(wx, wz, spec);
    if (Math.abs(lx) <= 3.2 && Math.abs(lz) <= spec.nativeD * 0.85) {
      return 0.045;
    }
  }
  // 6. Piazza Università open paving slab
  {
    const spec = STRUCTURE_BY_ID.piazza_universita_plaza;
    const { lx, lz } = worldToSpecLocal(wx, wz, spec);
    if (Math.abs(lx) <= spec.nativeW * 0.5 && Math.abs(lz) <= spec.nativeD * 0.5) {
      return PAVE_Y;
    }
  }
  // 7. Inner walkable courtyard of Palazzo del Seminario dei Chierici
  {
    const spec = STRUCTURE_BY_ID.palazzo_chierici;
    const { lx, lz } = worldToSpecLocal(wx, wz, spec);
    if (Math.abs(lx) <= 9.7 && Math.abs(lz) <= 17.5) {
      return PAVE_Y;
    }
  }
  // 8. Inner walkable courtyards of Palazzo degli Elefanti, Palazzo dell'Università, Palazzo San Giuliano
  for (const id of ['palazzo_elefanti', 'palazzo_universita', 'palazzo_san_giuliano'] as const) {
    const spec = STRUCTURE_BY_ID[id];
    const { lx, lz } = worldToSpecLocal(wx, wz, spec);
    if (Math.abs(lx) <= 9.5 && Math.abs(lz) <= spec.nativeD * 0.5 - 9.0) {
      return PAVE_Y;
    }
  }

  return null;
}

/** Local-space place/street label (kept for legacy compatibility). */
export function duomoEtneaLocationNameLocal(x: number, z: number): string | null {
  const fl = DUOMO_PLACEMENTS.floretta;
  if (x >= fl.minX && x <= fl.maxX && z >= fl.minZ && z <= fl.maxZ) {
    return 'Giardino della Cattedrale (La Floretta)';
  }
  const pu = DUOMO_PLACEMENTS.portaUzeda;
  if (Math.abs(x - pu.x) <= pu.archHalfW + 1.4 && z >= pu.z - pu.depth && z <= 14.25) {
    return 'Porta Uzeda';
  }
  const pe = DUOMO_PLACEMENTS.pescheria;
  if (x >= pe.minX && x <= pe.maxX && z > PLAZA.z1 + 0.4 && z <= pe.maxZ) {
    return 'La Pescheria di Catania';
  }
  if (x >= PLAZA.x0 && x <= PLAZA.x1 && z >= PLAZA.z0 && z <= PLAZA.z1 + 0.4) {
    return 'Piazza del Duomo';
  }
  if (
    x >= PIAZZA_UNIVERSITA.x0 - 4 &&
    x <= PIAZZA_UNIVERSITA.x1 + 4 &&
    z >= PIAZZA_UNIVERSITA.z0 &&
    z <= PIAZZA_UNIVERSITA.z1
  ) {
    return 'Piazza Università';
  }
  return null;
}

/**
 * World-space (1:1 Pure North) toponymy resolver for every standalone Duomo & Università structure.
 * Returns `null` outside standalone structures so real OSM street names take over cleanly.
 */
export function duomoEtneaLocationName(wx: number, wz: number): string | null {
  const ordered: readonly { id: string; label: string; pad?: number }[] = [
    { id: 'fontana_elefante', label: "Fontana dell'Elefante · Piazza del Duomo", pad: 2.0 },
    { id: 'fontana_amenano', label: "Fontana dell'Amenano · Piazza del Duomo", pad: 1.5 },
    { id: 'porta_uzeda', label: 'Porta Uzeda', pad: 2.0 },
    { id: 'giardino_floretta', label: 'Giardino della Cattedrale (La Floretta)' },
    { id: 'cattedrale_sant_agata', label: "Cattedrale di Sant'Agata · Piazza del Duomo" },
    { id: 'la_pescheria', label: 'La Pescheria di Catania' },
    { id: 'palazzo_san_demetrio', label: 'Palazzo San Demetrio · Via Garibaldi', pad: 1.0 },
    { id: 'palazzo_chierici', label: 'Palazzo del Seminario dei Chierici', pad: 1.0 },
    { id: 'palazzo_arcivescovile_sud', label: 'Palazzo Arcivescovile · Museo Diocesano' },
    { id: 'palazzo_duomo_ovest', label: 'Piazza del Duomo · Via Garibaldi', pad: 1.0 },
    { id: 'piazza_duomo_plaza', label: 'Piazza del Duomo', pad: 1.0 },
    { id: 'palazzo_elefanti', label: 'Palazzo degli Elefanti (Municipio)', pad: 1.0 },
    { id: 'palazzo_sammartino', label: "Palazzo Sant'Alfano · Via Etnea", pad: 1.0 },
    { id: 'badia_sant_agata', label: "Badia di Sant'Agata", pad: 1.0 },
    { id: 'palazzo_universita', label: "Palazzo dell'Università", pad: 1.0 },
    { id: 'palazzo_san_giuliano', label: 'Palazzo San Giuliano', pad: 1.0 },
    { id: 'piazza_universita_plaza', label: 'Piazza Università', pad: 1.5 },
    { id: 'basilica_collegiata', label: 'Basilica della Collegiata · Via Etnea', pad: 1.5 },
  ];

  for (const item of ordered) {
    const spec = STRUCTURE_BY_ID[item.id];
    if (spec.worldPolygon) {
      if (pointInPolygon2D(wx, wz, spec.worldPolygon)) {
        return item.label;
      }
      continue;
    }
    const { lx, lz } = worldToSpecLocal(wx, wz, spec);
    const pad = item.pad ?? 0;
    if (Math.abs(lx) <= spec.nativeW * 0.5 + pad && Math.abs(lz) <= spec.nativeD * 0.5 + pad) {
      return item.label;
    }
  }
  return null;
}
