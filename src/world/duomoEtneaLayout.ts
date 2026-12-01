/**
 * Pure geometry & coordinate layout for Piazza del Duomo, Cattedrale di Sant'Agata,
 * Giardino della Cattedrale ("La Floretta"), Via Vittorio Emanuele II,
 * Via Etnea and Piazza Università (Catania), plus calibrated ~1:2 master Z anchors
 * extending north from Piazza del Duomo to Il Borgo (Piazza Cavour) and Circonvallazione.
 *
 * Kept Three.js-free so it can be unit-tested in Node in milliseconds.
 * Scale: ~1:2 calibrated longitudinal urban scale (Duomo -> Borgo ≈ 970 m vs ~2 km real).
 * North = -z, East = +x.
 */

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
 * Master calibrated ~1:2 longitudinal Z anchors along Via Etnea (North = -z).
 * Real distances from Piazza del Duomo:
 * - Piazza Università: ~200 m -> ~99 m in-game (z = -129.5)
 * - Quattro Canti / Via Sangiuliano: ~500 m -> ~254 m in-game (z = -285.0)
 * - Piazza Stesicoro / Corso Sicilia: ~800 m -> ~394 m in-game (z = -425.0)
 * - Villa Bellini (Giardino Bellini): ~1,250 m -> ~595 m in-game (cz = -626.0)
 * - Piazza Roma (Ingresso Nord Villa Bellini): ~1,400 m -> ~662 m in-game (cz = -693.625)
 * - Piazza Cavour (Il Borgo): ~1,950 m -> ~969 m in-game (z = -1000.0)
 * - Circonvallazione / Tondo Gioeni: ~2,500 m -> ~1,214 m in-game (z = -1245.0)
 */
export const CATANIA_Z = {
  duomoCenter: -31.125,
  viaVittorioEmanuele: -63.0,
  viaRoccaforte: -100.5,
  piazzaUniversita: -129.5,
  viaCollegiata: -158.5,
  viaManzoni: -202.5,
  viaSantaBarbara: -244.5,
  quattroCanti: -285.0,
  viaPrefettura: -327.5,
  viaMinoriti: -378.0,
  piazzaStesicoro: -425.0,
  viaNeve: -474.0,
  viaTeocrito: -525.0,
  viaPaciniUmberto: -581.0,
  villaBelliniCenter: -626.0,
  vialeReginaMargherita: -671.0,
  piazzaRomaCenter: -693.625,
  viaUghetti: -716.0,
  viaAlbertoMario: -772.0,
  viaImbriani: -830.0,
  viaMonserrato: -892.0,
  viaIngegnere: -954.0,
  piazzaCavourBorgo: -1000.0,
  viaCibele: -1058.0,
  viaSantaSofia: -1124.0,
  viaFlemingSud: -1188.0,
  circonvallazione: -1245.0,
} as const;

/** Legacy compatibility constant kept for any helper referencing shift offsets. */
export const NORTH_SHIFT = -156;

/** Paving top surface of Piazza del Duomo, Piazza Università, and stone plazas. */
export const PAVE_Y = 0.42;

/** Half-width of Via Etnea carriageway between blocks (total width = 11 m, + block sidewalks = ~14.6 m). */
export const VIA_ETNEA_HALF_W = 5.5;

/** Scale factor applied to Cattedrale di Sant'Agata monument for true monumental presence. */
export const CATHEDRAL_SCALE = 1.24;

/**
 * Enlarged Piazza del Duomo open plaza (74 m E-W × 56.75 m N-S).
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
  z0: -155.5,
  z1: -103.5,
  cx: 0,
  cz: CATANIA_Z.piazzaUniversita, // -129.5
} as const;

/** Monument placements inside Piazza del Duomo & Via Etnea corridor. */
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
  viaDusmet: { minX: -100, maxX: 115, minZ: 14.25, maxZ: 21.75, centerZ: 18.0, w: 7.5 },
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
  palazzoUniversita: { x: -43.0, z: -129.5, w: 38.0, d: 52.0 },
  palazzoSanGiuliano: { x: 42.0, z: -129.5, w: 36.0, d: 52.0 },
  palazzoSammartino: { x: 19.25, z: -82.0, w: 27.5, d: 31.0 },
  palazzoGioeni: { x: -14.75, z: -171.5, w: 18.5, d: 20.0 },
  palazzoLaPiana: { x: 14.75, z: -180.5, w: 18.5, d: 38.0 },
  collegiataBlock: { x: -14.75, z: -190.5, w: 18.5, d: 18.0 },
} as const;

export const DUOMO_ETNEA_NS_STREETS: StreetNS[] = [
  { x: -76.0, w: 5.0, name: 'Via San Giuseppe al Duomo', spans: [[-281.5, -2.75]] },
  { x: 35.5, w: 5.0, name: "Via della Loggetta / Via Sant'Agata", spans: [[-97.5, -66.5]] },
  { x: 62.5, w: 5.0, name: 'Via Antonino Longo / Piazza Scammacca', spans: [[-281.5, -103.5]] },
  { x: 96.5, w: 7.0, name: 'Via Ventimiglia / Via Raddusa', spans: [[-97.5, -2.75]] },
];

export const DUOMO_ETNEA_EW_STREETS: StreetEW[] = [
  { z: VE_STREET.z, w: VE_STREET.w, name: 'Via Vittorio Emanuele II (nord del Duomo)', xs: [[-100, 100]] },
  { z: CATANIA_Z.viaRoccaforte, w: 6.0, name: 'Via Roccaforte / Via Santa Maria del Rosario', xs: [[-100, 100]] },
  { z: CATANIA_Z.viaCollegiata, w: 6.0, name: 'Via Collegiata / Via Euplio Reina', xs: [[-73.5, 100]] },
  { z: CATANIA_Z.viaManzoni, w: 6.0, name: 'Via Alessandro Manzoni / Via San Michele', xs: [[-100, 100]] },
  { z: CATANIA_Z.viaSantaBarbara, w: 6.0, name: 'Via Santa Barbara / Via Biondi', xs: [[-100, 100]] },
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
  // Custom Sicilian Baroque Palazzo del Duomo Ovest (facing Cathedral) + Via Garibaldi south promenade (x ∈ [-73.5, -44.0])
  { x: -58.75, z: -31.125, w: 29.5, d: 56.75, type: 'plaza', style: 'bare', name: 'Palazzo del Duomo Ovest / Via Garibaldi' },
  // Enlarged Cathedral + Floretta garden slab east of Piazza Duomo (x ∈ [30.0, 93.0])
  { x: 61.5, z: -31.125, w: 63.0, d: 56.75, type: 'plaza', style: 'bare', name: 'Cattedrale e Giardino della Floretta' },

  // ——— Fascia Palazzo degli Elefanti & Badia di Sant'Agata (z: -97.5 .. -66.5, d = 31.0, cz = -82.0) ———
  { x: -89.25, z: -82.0, w: 21.5, d: 31.0, type: 'buildings', name: 'Borgo Sanzio Sud' },
  { x: -58.75, z: -82.0, w: 29.5, d: 31.0, type: 'historic-buildings', style: 'lots', name: 'Via Stadio Grassi' },
  // Palazzo degli Elefanti rendered as custom 4-wing courtyard hero palace (x ∈ [-44.0, -5.5] — 100% aligned with PLAZA.x0!)
  { x: -24.75, z: -82.0, w: 38.5, d: 31.0, type: 'plaza', style: 'bare', name: 'Palazzo degli Elefanti' },
  // East of Via Etnea: corner Palazzo Sammartino + Badia di Sant'Agata facing Via Vittorio Emanuele II
  { x: 19.25, z: -82.0, w: 27.5, d: 31.0, type: 'plaza', style: 'bare', name: 'Palazzo Sammartino (Via Etnea)' },
  { x: 56.5, z: -82.0, w: 37.0, d: 31.0, type: 'plaza', style: 'bare', name: "Badia di Sant'Agata" },
  { x: 84.0, z: -82.0, w: 18.0, d: 31.0, type: 'historic-buildings', style: 'lots', name: 'Palazzo Marletta / Centro Est' },

  // ——— Fascia Piazza Università (z: -155.5 .. -103.5, d = 52.0, cz = -129.5) ———
  { x: -89.25, z: -129.5, w: 21.5, d: 52.0, type: 'buildings', name: 'Borgo Sanzio' },
  { x: -67.75, z: -129.5, w: 11.5, d: 52.0, type: 'historic-buildings', style: 'lots', name: 'Via Crociferi Sud-Est' },
  // Palazzo dell'Università (custom Vaccarini facade + colonnaded courtyard, x ∈ [-62.0, -24.0])
  { x: -43.0, z: -129.5, w: 38.0, d: 52.0, type: 'plaza', style: 'bare', name: "Palazzo dell'Università" },
  // Single-surface custom paved Piazza Università (excluded from generic City.ts slab -> ZERO z-fighting!)
  { x: -14.75, z: -129.5, w: 18.5, d: 52.0, type: 'plaza', style: 'bare', name: 'Piazza Università' },
  { x: 14.75, z: -129.5, w: 18.5, d: 52.0, type: 'plaza', style: 'bare', name: 'Piazza Università (lato est)' },
  // Palazzo San Giuliano (custom polychrome Baroque courtyard palace, x ∈ [24.0, 60.0])
  { x: 42.0, z: -129.5, w: 36.0, d: 52.0, type: 'plaza', style: 'bare', name: 'Palazzo San Giuliano' },
  { x: 82.5, z: -129.5, w: 35.0, d: 52.0, type: 'buildings', name: 'Piazza Scammacca' },

  // ——— Fascia Collegiata & Teatro Massimo Bellini (z: -199.5 .. -161.5, d = 38.0, cz = -180.5) ———
  { x: -89.25, z: -180.5, w: 21.5, d: 38.0, type: 'buildings', name: 'Borgo Sanzio Nord' },
  { x: -48.75, z: -180.5, w: 49.5, d: 38.0, type: 'historic-buildings', style: 'lots', name: 'Basilica della Collegiata' },
  { x: -14.75, z: -180.5, w: 18.5, d: 38.0, type: 'plaza', style: 'bare', name: "Palazzo Gioeni d'Angiò / Via Etnea Nord Ovest" },
  { x: 14.75, z: -180.5, w: 18.5, d: 38.0, type: 'plaza', style: 'bare', name: 'Palazzo La Piana / Via Etnea Nord Est' },
  { x: 42.0, z: -180.5, w: 36.0, d: 38.0, type: 'historic-buildings', style: 'lots', name: 'Via Vasta' },
  { x: 72.5, z: -180.5, w: 15.0, d: 38.0, type: 'plaza', name: 'Piazza Ogninella' },
  { x: 90.0, z: -171.0, w: 16.4, d: 14.0, type: 'theatre', name: 'Teatro Massimo Bellini' },
  { x: 90.0, z: -189.5, w: 20.0, d: 20.0, type: 'buildings', name: 'Via Perrotta' },

  // ——— Fascia Intermedia Via Etnea 1: Collegiata -> Via Manzoni -> Via Santa Barbara (z: -241.5 .. -205.5, d = 36.0) ———
  { x: -89.25, z: -223.5, w: 21.5, d: 36.0, type: 'buildings', name: 'Via Crociferi Nord' },
  { x: -39.5, z: -223.5, w: 68.0, d: 36.0, type: 'historic-buildings', style: 'lots', name: 'Palazzi Via Etnea · Collegiata Nord Ovest' },
  { x: 32.75, z: -223.5, w: 54.5, d: 36.0, type: 'historic-buildings', style: 'lots', name: 'Palazzi Via Etnea · San Michele Est' },
  { x: 82.5, z: -223.5, w: 35.0, d: 36.0, type: 'buildings', name: 'Via Biondi / Piazza Manganelli' },

  // ——— Fascia Intermedia Via Etnea 2: Approccio Quattro Canti (z: -281.5 .. -247.5, d = 34.0) ———
  { x: -89.25, z: -264.5, w: 21.5, d: 34.0, type: 'buildings', name: 'Via Santa Barbara Ovest' },
  { x: -39.5, z: -264.5, w: 68.0, d: 34.0, type: 'historic-buildings', style: 'lots', name: 'Palazzi Via Etnea · Quattro Canti Sud-Ovest' },
  { x: 32.75, z: -264.5, w: 54.5, d: 34.0, type: 'historic-buildings', style: 'lots', name: 'Palazzi Via Etnea · Quattro Canti Sud-Est' },
  { x: 82.5, z: -264.5, w: 35.0, d: 34.0, type: 'buildings', name: 'Palazzo Manganelli / Via Antonino di Sangiuliano' },
];

export const DUOMO_ETNEA_LANDMARKS: { name: string; x: number; z: number }[] = [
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
  { name: 'Via Etnea', x: 0, z: -92.0 },
  { name: 'Via Roccaforte', x: 25.0, z: CATANIA_Z.viaRoccaforte },
  { name: 'Piazza Università', x: 0, z: PIAZZA_UNIVERSITA.cz },
  { name: "Palazzo dell'Università", x: -43.0, z: PIAZZA_UNIVERSITA.cz },
  { name: 'Palazzo San Giuliano', x: 42.0, z: PIAZZA_UNIVERSITA.cz },
  { name: 'Basilica della Collegiata', x: -14.75, z: -188.0 },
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

/** Pure ground height rule for the Duomo + Via Etnea + Piazza Università corridor (matches visual geometry). */
export function duomoEtneaGroundHeight(x: number, z: number, _sidewalk: number): number | null {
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
    // Enlarged Cathedral sagrato steps/forecourt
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
  // La Pescheria cobblestone fish-market basin behind Palazzo dei Chierici & Fontana dell'Amenano
  if (
    x >= DUOMO_PLACEMENTS.pescheria.minX &&
    x <= DUOMO_PLACEMENTS.pescheria.maxX &&
    z > 2.75 &&
    z <= DUOMO_PLACEMENTS.pescheria.maxZ
  ) {
    return 0.08;
  }
  // Via Cardinale Giuseppe Benedetto Dusmet basalt pedestrian boulevard (between Porta Uzeda and Giardino Pacini)
  const vd = DUOMO_PLACEMENTS.viaDusmet;
  if (x >= vd.minX && x <= vd.maxX && z > vd.minZ && z <= vd.maxZ) {
    return 0.045;
  }
  // Giardino Pacini (under & south of Archi della Marina down to Piazza Alcalà) & passable Amenano footbridge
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
  // Piazza Alcalà (Piazza Paolo Borsellino) south of Giardino Pacini
  const pa = DUOMO_PLACEMENTS.piazzaAlcala;
  if (x >= pa.minX && x <= pa.maxX && z > pa.minZ && z <= pa.maxZ) {
    return 0.06;
  }
  // Via Giuseppe Garibaldi historic entrance corridor west of Palazzo dell'Angolo Via Garibaldi
  if (x >= -73.5 && x < -20.5 && z > PLAZA.z1 && z <= 2.75) {
    return 0.045;
  }
  // Via Vittorio Emanuele II historic basalt strip
  if (Math.abs(z - VE_STREET.z) <= VE_STREET.w / 2 && x >= -100 && x <= 100) {
    return 0.045;
  }
  // Piazza Università continuous limestone & basalt slab across west, central Via Etnea & east wings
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
  if (Math.abs(z - CATANIA_Z.viaCollegiata) <= 3.0 && x >= -73.5 && x <= 100) return 0.035;
  if (Math.abs(z - CATANIA_Z.viaManzoni) <= 3.0 && x >= -100 && x <= 100) return 0.035;
  if (Math.abs(z - CATANIA_Z.viaSantaBarbara) <= 3.0 && x >= -100 && x <= 100) return 0.035;

  // Inner courtyards of Palazzo degli Elefanti, Palazzo dell'Università, Palazzo San Giuliano
  const pe = DUOMO_PLACEMENTS.palazzoElefanti;
  if (Math.abs(x - pe.x) <= 8.5 && Math.abs(z - pe.z) <= 5.5) return PAVE_Y;
  const pu = DUOMO_PLACEMENTS.palazzoUniversita;
  if (Math.abs(x - pu.x) <= 9.0 && Math.abs(z - pu.z) <= 13.0) return PAVE_Y;
  const ps = DUOMO_PLACEMENTS.palazzoSanGiuliano;
  if (Math.abs(x - ps.x) <= 8.5 && Math.abs(z - ps.z) <= 13.0) return PAVE_Y;

  return null;
}

/** Pure place/street label for the historic Duomo -> Pescheria -> Via Etnea -> Piazza Università corridor. */
export function duomoEtneaLocationName(x: number, z: number): string | null {
  // Giardino della Floretta inside Cathedral walls
  const fl = DUOMO_PLACEMENTS.floretta;
  if (x >= fl.minX && x <= fl.maxX && z >= fl.minZ && z <= fl.maxZ) {
    return 'Giardino della Cattedrale (La Floretta)';
  }
  // Porta Uzeda arch & basalt descent toward Via Cardinale Dusmet
  const pu = DUOMO_PLACEMENTS.portaUzeda;
  if (Math.abs(x - pu.x) <= pu.archHalfW + 1.4 && z >= pu.z - pu.depth && z <= 14.25) {
    return 'Porta Uzeda';
  }
  // Via Cardinale Giuseppe Benedetto Dusmet (runs directly between Porta Uzeda and Giardino Pacini / Archi della Marina)
  const vd = DUOMO_PLACEMENTS.viaDusmet;
  if (x >= vd.minX && x <= vd.maxX && z >= vd.minZ && z <= vd.maxZ) {
    return 'Via Cardinale Giuseppe Benedetto Dusmet';
  }
  // Archi della Marina railway viaduct arches spanning over Giardino Pacini & Via Porticello
  const am = DUOMO_PLACEMENTS.archiMarina;
  const amMinX = am.firstPierX - am.pierW / 2;
  const amMaxX = am.firstPierX + (am.pierCount - 1) * am.pitch + am.pierW / 2;
  if (x >= amMinX && x <= amMaxX && z >= am.z - am.depth * 0.75 && z <= am.z + am.depth * 0.75) {
    return x >= DUOMO_PLACEMENTS.giardinoPacini.minX
      ? 'Archi della Marina · Giardino Pacini'
      : 'Archi della Marina · Via Cardinale Dusmet';
  }
  // Giardino Pacini (under & south of Archi della Marina, extending to Piazza Alcalà)
  const gp = DUOMO_PLACEMENTS.giardinoPacini;
  if (x >= gp.minX && x <= gp.maxX && z > gp.minZ && z <= gp.maxZ) {
    return 'Giardino Pacini';
  }
  // Piazza Alcalà (Piazza Paolo Borsellino) immediately south of Giardino Pacini
  const pa = DUOMO_PLACEMENTS.piazzaAlcala;
  if (x >= pa.minX && x <= pa.maxX && z > pa.minZ && z <= pa.maxZ) {
    return 'Piazza Alcalà (Piazza Paolo Borsellino)';
  }
  // Historic passage between Palazzo dei Chierici south wing & La Pescheria
  if (x > DUOMO_PLACEMENTS.pescheria.maxX && x < 19.6 && z > PLAZA.z1 + 0.4 && z <= 14.25) {
    return 'Via Cardinale Giuseppe Benedetto Dusmet';
  }
  // La Pescheria (Amenano steps, Piazza Alonzo di Benedetto & Via Pardo)
  const pe = DUOMO_PLACEMENTS.pescheria;
  if (x >= pe.minX && x <= pe.maxX && z > PLAZA.z1 + 0.4 && z <= pe.maxZ) {
    return 'La Pescheria di Catania';
  }
  // Via Giuseppe Garibaldi historic entrance (west of Piazza Duomo & north of Palazzo San Demetrio)
  if (
    (x >= -73.5 && x < PLAZA.x0 && z >= -8.0 && z <= 2.75) ||
    (x >= PLAZA.x0 && x <= -20.5 && z > PLAZA.z1 - 0.4 && z <= 2.75)
  ) {
    return 'Via Giuseppe Garibaldi';
  }
  // Piazza del Duomo & immediate monument apron
  if (x >= PLAZA.x0 && x <= PLAZA.x1 && z >= PLAZA.z0 && z <= PLAZA.z1 + 0.4) {
    return 'Piazza del Duomo';
  }
  // Via Vittorio Emanuele II
  if (Math.abs(z - VE_STREET.z) <= VE_STREET.w / 2 + 1.5 && x >= -100 && x <= 100) {
    return 'Via Vittorio Emanuele II';
  }
  // Piazza Università
  if (
    x >= PIAZZA_UNIVERSITA.x0 - 4 &&
    x <= PIAZZA_UNIVERSITA.x1 + 4 &&
    z >= PIAZZA_UNIVERSITA.z0 &&
    z <= PIAZZA_UNIVERSITA.z1
  ) {
    return 'Piazza Università';
  }
  // Via Etnea axis (Duomo -> Collegiata -> Quattro Canti)
  if (Math.abs(x) <= VIA_ETNEA_HALF_W + 2.4 && z < PLAZA.z0 && z >= CATANIA_Z.quattroCanti + 3.5) {
    return 'Via Etnea';
  }
  return null;
}
