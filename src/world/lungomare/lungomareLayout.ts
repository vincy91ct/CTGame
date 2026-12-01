import { CORSO_METRICS, CORSO_PLAZAS, corsoPoint } from '../corsoItaliaLayout';

export interface LungomareBox {
  id: string;
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface SolariumSpec {
  id: string;
  name: string;
  zCenter: number;
  lengthZ: number;
  deckX0: number;
  deckX1: number;
  deckY: number;
  umbrellaCount: number;
}

export interface CoastalPresetCoord {
  id: string;
  name: string;
  category: string;
  pos: [number, number, number];
  target: [number, number, number];
}

/**
 * Pure Three.js-free spatial layout for Piazza Europa and the complete
 * Lungomare di Catania (San Giovanni Li Cuti -> Piazza Europa / Borghetto Europa ->
 * Monumento ai Caduti -> Viale Ruggero di Lauria -> Piazza Nettuno ->
 * Viale Artale Alagona -> Porticciolo di Ognina / Piazza Mancini Battaglia -> Scogliera Nord).
 *
 * Calibrated seamlessly to the Ionian Sea coastline (`CORSO_METRICS.coastlineX = 952`)
 * and Corso Italia (`CORSO_PLAZAS.europa`), with zero dependency on Three.js so it can
 * be unit-tested directly in Node.
 */
export const LUNGOMARE_METRICS = {
  roadX: CORSO_METRICS.lungomareX, // 944.0
  roadWidth: 9.2,
  cycleLaneX: CORSO_METRICS.lungomareX + 6.1, // 950.1
  cycleLaneWidth: 2.3,
  promenadeX: CORSO_METRICS.lungomareX + 9.15, // 953.15
  promenadeWidth: 3.8,
  coastX: CORSO_METRICS.coastlineX, // 952.0
  seaMeanY: -1.18,
  /** Full continuous north-south span of the coastal avenue & promenade */
  zSouthEnd: -290,
  zNorthEnd: -1485,
  roadY: 0.058,
  cycleY: 0.25,
  promenadeY: 0.28,
} as const;

const EUROPA_CENTER = corsoPoint(CORSO_PLAZAS.europa.sCenter, 0);

export const LUNGOMARE_STATIONS = {
  sanGiovanniLiCuti: {
    name: 'Borgo Marinaro di San Giovanni Li Cuti',
    zCenter: -424,
    zMin: -474,
    zMax: -372,
    villageMinX: 904,
    villageMaxX: 938,
    beachX0: 951,
    beachX1: 974,
    beachY: -0.78,
    moloX0: 951,
    moloX1: 996,
    moloZ: -392,
    moloY: 0.62,
  },
  piazzaEuropa: {
    name: 'Piazza Europa · Borghetto Europa',
    centerX: EUROPA_CENTER.x,
    centerZ: EUROPA_CENTER.z, // ~-546.02
    zMin: -590,
    zMax: -500,
    belvedereX: 944,
    belvedereZ: -546,
  },
  monumentoCaduti: {
    name: 'Monumento ai Caduti · Lungomare',
    zCenter: -666,
    zMin: -694,
    zMax: -638,
    plazaMinX: 906,
    plazaMaxX: 938,
    plazaY: 0.42,
  },
  piazzaNettuno: {
    name: 'Piazza Nettuno · Lungomare',
    zCenter: -864,
    zMin: -912,
    zMax: -818,
    plazaMinX: 896,
    plazaMaxX: 938,
    belvedereX0: 951,
    belvedereX1: 969,
    plazaY: 0.36,
  },
  vialeArtaleAlagona: {
    name: 'Viale Artale Alagona (Lungomare Ognina)',
    zMin: -1098,
    zMax: -912,
  },
  porticcioloOgnina: {
    name: 'Porticciolo di Ognina · Piazza Mancini Battaglia',
    zCenter: -1178,
    zMin: -1264,
    zMax: -1098,
    plazaMinX: 894,
    plazaMaxX: 938,
    quayX0: 948,
    quayX1: 960,
    quayY: 0.56,
    harborOuterX: 1034,
    harborSouthZ: -1120,
    harborNorthZ: -1228,
    breakwaterY: 0.96,
    jettyY: -0.58,
    manciniZ: -1245,
  },
  scoglieraNord: {
    name: 'Scogliera Lavica di Catania · Via Messina',
    zMin: -1485,
    zMax: -1264,
  },
} as const;

export const LUNGOMARE_SOLARIUMS: readonly SolariumSpec[] = [
  {
    id: 'solarium_lauria',
    name: 'Solarium Lungomare (Viale Ruggero di Lauria)',
    zCenter: -748,
    lengthZ: 38,
    deckX0: 954.2,
    deckX1: 972.5,
    deckY: 0.52,
    umbrellaCount: 8,
  },
  {
    id: 'solarium_nautico',
    name: 'Solarium Nautico (Viale Artale Alagona)',
    zCenter: -1006,
    lengthZ: 44,
    deckX0: 954.2,
    deckX1: 974.5,
    deckY: 0.52,
    umbrellaCount: 10,
  },
] as const;

/**
 * Western coastal footprints cleared of generic procedural blocks in City.ts
 * so San Giovanni Li Cuti, Monumento ai Caduti, Piazza Nettuno, and Santuario di Ognina
 * never clip with generic City blocks.
 */
export const LUNGOMARE_EXCLUSION_BOXES: readonly LungomareBox[] = [
  {
    id: 'li_cuti_village',
    name: LUNGOMARE_STATIONS.sanGiovanniLiCuti.name,
    minX: LUNGOMARE_STATIONS.sanGiovanniLiCuti.villageMinX,
    maxX: LUNGOMARE_STATIONS.sanGiovanniLiCuti.villageMaxX + 4,
    minZ: LUNGOMARE_STATIONS.sanGiovanniLiCuti.zMin,
    maxZ: LUNGOMARE_STATIONS.sanGiovanniLiCuti.zMax,
  },
  {
    id: 'monumento_caduti',
    name: LUNGOMARE_STATIONS.monumentoCaduti.name,
    minX: LUNGOMARE_STATIONS.monumentoCaduti.plazaMinX,
    maxX: LUNGOMARE_STATIONS.monumentoCaduti.plazaMaxX + 4,
    minZ: LUNGOMARE_STATIONS.monumentoCaduti.zMin,
    maxZ: LUNGOMARE_STATIONS.monumentoCaduti.zMax,
  },
  {
    id: 'piazza_nettuno',
    name: LUNGOMARE_STATIONS.piazzaNettuno.name,
    minX: LUNGOMARE_STATIONS.piazzaNettuno.plazaMinX,
    maxX: LUNGOMARE_STATIONS.piazzaNettuno.plazaMaxX + 4,
    minZ: LUNGOMARE_STATIONS.piazzaNettuno.zMin,
    maxZ: LUNGOMARE_STATIONS.piazzaNettuno.zMax,
  },
  {
    id: 'ognina_waterfront',
    name: LUNGOMARE_STATIONS.porticcioloOgnina.name,
    minX: LUNGOMARE_STATIONS.porticcioloOgnina.plazaMinX,
    maxX: LUNGOMARE_STATIONS.porticcioloOgnina.plazaMaxX + 4,
    minZ: LUNGOMARE_STATIONS.porticcioloOgnina.zMin,
    maxZ: LUNGOMARE_STATIONS.porticcioloOgnina.zMax,
  },
] as const;

/** Camera presets for CataniaDirector covering Piazza Europa and the complete Lungomare. */
export const LUNGOMARE_CAMERA_PRESETS: readonly CoastalPresetCoord[] = [
  {
    id: 'piazza_europa',
    name: 'Piazza Europa & Borghetto Europa',
    category: 'Lungomare',
    pos: [EUROPA_CENTER.x + 88, 32, EUROPA_CENTER.z + 52],
    target: [EUROPA_CENTER.x + 8, 4, EUROPA_CENTER.z - 8],
  },
  {
    id: 'san_giovanni_li_cuti',
    name: 'San Giovanni Li Cuti (Spiaggia Nera)',
    category: 'Lungomare',
    pos: [1012, 22, -356],
    target: [946, 2, -424],
  },
  {
    id: 'piazza_nettuno_solarium',
    name: 'Piazza Nettuno, Caduti & Solarium',
    category: 'Lungomare',
    pos: [1014, 34, -775],
    target: [936, 3, -862],
  },
  {
    id: 'ognina',
    name: 'Porticciolo di Ognina & Scogliera',
    category: 'Lungomare',
    pos: [1058, 36, -1104],
    target: [962, 4, -1188],
  },
] as const;

/**
 * Exact visual ground elevation (Y) across the modular Lungomare, coastal plazas,
 * San Giovanni Li Cuti volcanic beach/molo, Solarium wooden decks, and Ognina harbor.
 * Returns `null` outside the coastal corridor so Hero Zones & City blocks remain untouched.
 */
export function lungomareGroundHeight(x: number, z: number, sidewalkY = 0.24): number | null {
  if (z > LUNGOMARE_METRICS.zSouthEnd + 6 || z < LUNGOMARE_METRICS.zNorthEnd - 6) return null;
  if (x < 890 || x > 1052) return null;

  // 1. Solarium wooden decks projecting over the black volcanic sea cliff
  for (const sol of LUNGOMARE_SOLARIUMS) {
    if (
      x >= sol.deckX0 &&
      x <= sol.deckX1 &&
      Math.abs(z - sol.zCenter) <= sol.lengthZ * 0.5
    ) {
      return sol.deckY;
    }
  }

  // 2. San Giovanni Li Cuti cove: molo, black volcanic beach, fishermen piazzetta
  const lc = LUNGOMARE_STATIONS.sanGiovanniLiCuti;
  if (z >= lc.zMin && z <= lc.zMax) {
    if (x >= lc.moloX0 && x <= lc.moloX1 && Math.abs(z - lc.moloZ) <= 5.5) {
      return lc.moloY;
    }
    if (x >= lc.beachX0 && x <= lc.beachX1 && z >= lc.zMin + 10 && z <= lc.moloZ - 5.5) {
      // Smooth volcanic black sand slope descending toward the Ionian water
      const t = Math.max(0, Math.min(1, (x - lc.beachX0) / (lc.beachX1 - lc.beachX0)));
      return -0.22 - t * 0.72;
    }
    if (x >= lc.villageMinX && x <= lc.villageMaxX) {
      return sidewalkY + 0.04;
    }
  }

  // 3. Monumento ai Caduti coastal memorial plaza
  const mc = LUNGOMARE_STATIONS.monumentoCaduti;
  if (z >= mc.zMin && z <= mc.zMax && x >= mc.plazaMinX && x <= mc.plazaMaxX) {
    return mc.plazaY;
  }

  // 4. Piazza Nettuno park & semicircular seaside belvedere
  const pn = LUNGOMARE_STATIONS.piazzaNettuno;
  if (z >= pn.zMin && z <= pn.zMax) {
    if (x >= pn.plazaMinX && x <= pn.plazaMaxX) return pn.plazaY;
    if (x >= pn.belvedereX0 && x <= pn.belvedereX1 && Math.abs(z - pn.zCenter) <= 22) {
      return LUNGOMARE_METRICS.promenadeY + 0.06;
    }
  }

  // 5. Porticciolo di Ognina & Piazza Mancini Battaglia
  const og = LUNGOMARE_STATIONS.porticcioloOgnina;
  if (z >= og.zMin && z <= og.zMax) {
    // Breakwater piers (north arm, east arm, south arm)
    if (
      (x >= og.quayX1 && x <= og.harborOuterX && Math.abs(z - og.harborNorthZ) <= 6.2) ||
      (x >= og.harborOuterX - 12 && x <= og.harborOuterX + 2 && z >= og.harborNorthZ && z <= og.harborSouthZ) ||
      (x >= og.quayX1 + 26 && x <= og.harborOuterX && Math.abs(z - og.harborSouthZ) <= 6.0)
    ) {
      return og.breakwaterY;
    }
    // Floating wooden marina jetties
    if (
      x >= og.quayX1 &&
      x <= og.quayX1 + 36 &&
      (Math.abs(z - (og.zCenter - 16)) <= 2.2 || Math.abs(z - (og.zCenter + 16)) <= 2.2)
    ) {
      return og.jettyY;
    }
    // Stone quay
    if (x >= og.quayX0 && x <= og.quayX1) return og.quayY;
    // Piazza Mancini Battaglia / Santuario waterfront apron
    if (x >= og.plazaMinX && x <= og.plazaMaxX) return sidewalkY + 0.08;
  }

  // 6. Continuous Viale Ruggero di Lauria / Viale Artale Alagona carriageway, bike lane & promenade
  // (Skip Piazza Europa interior which is handled by corsoItaliaGroundHeight)
  const inEuropa =
    z >= LUNGOMARE_STATIONS.piazzaEuropa.zMin &&
    z <= LUNGOMARE_STATIONS.piazzaEuropa.zMax &&
    x < LUNGOMARE_METRICS.roadX - LUNGOMARE_METRICS.roadWidth * 0.5;
  if (!inEuropa) {
    if (Math.abs(x - LUNGOMARE_METRICS.roadX) <= LUNGOMARE_METRICS.roadWidth * 0.5) {
      return LUNGOMARE_METRICS.roadY;
    }
    if (Math.abs(x - LUNGOMARE_METRICS.cycleLaneX) <= LUNGOMARE_METRICS.cycleLaneWidth * 0.5) {
      return LUNGOMARE_METRICS.cycleY;
    }
    if (Math.abs(x - LUNGOMARE_METRICS.promenadeX) <= LUNGOMARE_METRICS.promenadeWidth * 0.5) {
      return LUNGOMARE_METRICS.promenadeY;
    }
  }

  return null;
}

/**
 * Pure Italian toponymy resolver for Piazza Europa & the complete Lungomare di Catania.
 * Returns `null` outside the coastal corridor.
 */
export function lungomareLocationName(x: number, z: number): string | null {
  if (z > LUNGOMARE_METRICS.zSouthEnd + 4 || z < LUNGOMARE_METRICS.zNorthEnd - 4) return null;
  if (x < 890 || x > 1055) return null;

  for (const sol of LUNGOMARE_SOLARIUMS) {
    if (
      x >= sol.deckX0 - 1 &&
      x <= sol.deckX1 + 2 &&
      Math.abs(z - sol.zCenter) <= sol.lengthZ * 0.5 + 2
    ) {
      return sol.name;
    }
  }

  const lc = LUNGOMARE_STATIONS.sanGiovanniLiCuti;
  if (z >= lc.zMin && z <= lc.zMax && x >= lc.villageMinX) {
    return x >= lc.beachX0 ? 'Spiaggia Nera e Molo di San Giovanni Li Cuti' : lc.name;
  }

  const eu = LUNGOMARE_STATIONS.piazzaEuropa;
  if (z >= eu.zMin && z <= eu.zMax && x >= 850) {
    if (x >= 936) return 'Belvedere Leonardo Sciascia · Piazza Europa';
    return eu.name;
  }

  const mc = LUNGOMARE_STATIONS.monumentoCaduti;
  if (z >= mc.zMin && z <= mc.zMax && x >= mc.plazaMinX) {
    return mc.name;
  }

  const pn = LUNGOMARE_STATIONS.piazzaNettuno;
  if (z >= pn.zMin && z <= pn.zMax && x >= pn.plazaMinX) {
    return pn.name;
  }

  const og = LUNGOMARE_STATIONS.porticcioloOgnina;
  if (z >= og.zMin && z <= og.zMax && x >= og.plazaMinX) {
    if (z <= -1228) return 'Piazza Mancini Battaglia · Ognina';
    if (x >= og.quayX0) return 'Porticciolo di Ognina';
    return 'Santuario di Santa Maria di Ognina';
  }

  const sc = LUNGOMARE_STATIONS.scoglieraNord;
  if (z >= sc.zMin && z < sc.zMax && x >= 926) {
    return sc.name;
  }

  if (x >= 934 && x <= 962) {
    if (z < LUNGOMARE_STATIONS.piazzaNettuno.zMin) {
      return LUNGOMARE_STATIONS.vialeArtaleAlagona.name;
    }
    return 'Viale Ruggero di Lauria (Lungomare di Catania)';
  }

  return null;
}
