import { CORSO_PLAZAS, corsoPoint } from '../corsoItaliaLayout';
import { CATANIA_GEO_ANCHORS, latLonToWorld } from '../geoProjection';
import {
  createOrientedFrame,
  localRectToOBB,
  localToWorld,
  obbToAABB,
  worldToLocal,
  type OBBData,
  type OrientedFrame,
} from '../orientedFrame';

export interface LungomareBox {
  id: string;
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  obb?: OBBData;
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

const EUROPA_CENTER = corsoPoint(CORSO_PLAZAS.europa.sCenter, 0);
const EUROPA_COAST_WORLD = corsoPoint(CORSO_PLAZAS.europa.sCenter + 46.0, 0);
const OGNINA_GEO_WORLD = latLonToWorld(
  CATANIA_GEO_ANCHORS.ognina.lat,
  CATANIA_GEO_ANCHORS.ognina.lon,
);

const COAST_DX = OGNINA_GEO_WORLD.x - EUROPA_COAST_WORLD.x;
const COAST_DZ = OGNINA_GEO_WORLD.z - EUROPA_COAST_WORLD.z;
const DIST_EUROPA_OGNINA = Math.hypot(COAST_DX, COAST_DZ); // ~1,452 m exact Google Maps distance

/**
 * Three.js Y-rotation aligning the local -Z coastal corridor onto Catania's true
 * NNE Ionian basalt coastline (Piazza Europa -> Porticciolo di Ognina, ~27.9° E of North).
 */
export const LUNGOMARE_YAW_RAD = -Math.atan2(COAST_DX, -COAST_DZ);

const LOCAL_ROAD_X = 944.0;
const LOCAL_EUROPA_Z = -546.0;
const LOCAL_OGNINA_Z = Math.round(LOCAL_EUROPA_Z - DIST_EUROPA_OGNINA); // ~ -1998

/**
 * Authoritative rigid 2D frame mounting the entire coastal Lungomare strip
 * (San Giovanni Li Cuti -> Viale Ruggero di Lauria -> Monumento ai Caduti ->
 * Piazza Nettuno -> Viale Artale Alagona -> Porticciolo di Ognina -> Scogliera Nord)
 * along Catania's exact 1:1 Google Maps Ionian shoreline.
 */
export const LUNGOMARE_FRAME: OrientedFrame = createOrientedFrame(
  EUROPA_COAST_WORLD.x,
  EUROPA_COAST_WORLD.z,
  LUNGOMARE_YAW_RAD,
  LOCAL_ROAD_X,
  LOCAL_EUROPA_Z,
);

export function lungomareLocalToWorld(lx: number, lz: number): { x: number; z: number } {
  return localToWorld(lx, lz, LUNGOMARE_FRAME);
}

export function lungomareWorldToLocal(wx: number, wz: number): { x: number; z: number } {
  const local = worldToLocal(wx, wz, LUNGOMARE_FRAME);
  return { x: local.lx, z: local.lz };
}

/**
 * Pure Three.js-free spatial layout for Piazza Europa and the complete 1:1
 * Lungomare di Catania. Local cross-section coordinates (`roadX = 944`, `coastX = 952`)
 * are preserved for modular coastal builders and transformed to exact 1:1 Pure North
 * world coordinates via `LUNGOMARE_FRAME`.
 */
export const LUNGOMARE_METRICS = {
  roadX: LOCAL_ROAD_X,
  roadWidth: 9.2,
  cycleLaneX: LOCAL_ROAD_X + 6.1,
  cycleLaneWidth: 2.3,
  promenadeX: LOCAL_ROAD_X + 9.15,
  promenadeWidth: 3.8,
  coastX: LOCAL_ROAD_X + 8.0, // 952.0
  seaMeanY: -1.18,
  /** Full continuous 1:1 coastal span along local Z (~2.3 km from Li Cuti to Scogliera Nord) */
  zSouthEnd: -120,
  zNorthEnd: LOCAL_OGNINA_Z - 420,
  roadY: 0.058,
  cycleY: 0.25,
  promenadeY: 0.28,
} as const;

export const LUNGOMARE_STATIONS = {
  sanGiovanniLiCuti: {
    name: 'Borgo Marinaro di San Giovanni Li Cuti',
    zCenter: -246, // ~300 m SSW of Piazza Europa (matches Google Maps)
    zMin: -302,
    zMax: -190,
    villageMinX: 904,
    villageMaxX: 938,
    beachX0: 951,
    beachX1: 974,
    beachY: -0.78,
    moloX0: 951,
    moloX1: 996,
    moloZ: -214,
    moloY: 0.62,
  },
  piazzaEuropa: {
    name: 'Piazza Europa · Borghetto Europa',
    centerX: EUROPA_CENTER.x,
    centerZ: EUROPA_CENTER.z,
    zMin: LOCAL_EUROPA_Z - 44,
    zMax: LOCAL_EUROPA_Z + 46,
    belvedereX: LOCAL_ROAD_X,
    belvedereZ: LOCAL_EUROPA_Z,
  },
  monumentoCaduti: {
    name: 'Monumento ai Caduti · Lungomare',
    zCenter: -765, // ~219 m NNE of Piazza Europa (matches Google Maps)
    zMin: -795,
    zMax: -735,
    plazaMinX: 906,
    plazaMaxX: 938,
    plazaY: 0.42,
  },
  piazzaNettuno: {
    name: 'Piazza Nettuno · Lungomare',
    zCenter: -1145, // ~599 m NNE of Piazza Europa (matches Google Maps)
    zMin: -1195,
    zMax: -1095,
    plazaMinX: 896,
    plazaMaxX: 938,
    belvedereX0: 951,
    belvedereX1: 969,
    plazaY: 0.36,
  },
  vialeArtaleAlagona: {
    name: 'Viale Artale Alagona (Lungomare Ognina)',
    zMin: LOCAL_OGNINA_Z + 85,
    zMax: -1195,
  },
  porticcioloOgnina: {
    name: 'Porticciolo di Ognina · Piazza Mancini Battaglia',
    zCenter: LOCAL_OGNINA_Z,
    zMin: LOCAL_OGNINA_Z - 86,
    zMax: LOCAL_OGNINA_Z + 80,
    plazaMinX: 894,
    plazaMaxX: 938,
    quayX0: 948,
    quayX1: 960,
    quayY: 0.56,
    harborOuterX: 1034,
    harborSouthZ: LOCAL_OGNINA_Z + 58,
    harborNorthZ: LOCAL_OGNINA_Z - 50,
    breakwaterY: 0.96,
    jettyY: -0.58,
    manciniZ: LOCAL_OGNINA_Z - 67,
  },
  scoglieraNord: {
    name: 'Scogliera Lavica di Catania · Via Messina',
    zMin: LUNGOMARE_METRICS.zNorthEnd,
    zMax: LOCAL_OGNINA_Z - 86,
  },
} as const;

export const LUNGOMARE_SOLARIUMS: readonly SolariumSpec[] = [
  {
    id: 'solarium_lauria',
    name: 'Solarium Lungomare (Viale Ruggero di Lauria)',
    zCenter: -955,
    lengthZ: 42,
    deckX0: 954.2,
    deckX1: 972.5,
    deckY: 0.52,
    umbrellaCount: 8,
  },
  {
    id: 'solarium_nautico',
    name: 'Solarium Nautico (Viale Artale Alagona)',
    zCenter: -1560,
    lengthZ: 46,
    deckX0: 954.2,
    deckX1: 974.5,
    deckY: 0.52,
    umbrellaCount: 10,
  },
] as const;

function makeWorldExclusionBox(
  id: string,
  name: string,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
): LungomareBox {
  const obb = localRectToOBB(minX, maxX, minZ, maxZ, LUNGOMARE_FRAME);
  const aabb = obbToAABB(obb);
  return { id, name, minX: aabb.minX, maxX: aabb.maxX, minZ: aabb.minZ, maxZ: aabb.maxZ, obb };
}

/**
 * World-space (1:1 Pure North) oriented exclusion boxes covering San Giovanni Li Cuti,
 * Monumento ai Caduti, Piazza Nettuno, and Santuario/Porticciolo di Ognina.
 */
export const LUNGOMARE_EXCLUSION_BOXES: readonly LungomareBox[] = [
  makeWorldExclusionBox(
    'li_cuti_village',
    LUNGOMARE_STATIONS.sanGiovanniLiCuti.name,
    LUNGOMARE_STATIONS.sanGiovanniLiCuti.villageMinX,
    LUNGOMARE_STATIONS.sanGiovanniLiCuti.villageMaxX + 4,
    LUNGOMARE_STATIONS.sanGiovanniLiCuti.zMin,
    LUNGOMARE_STATIONS.sanGiovanniLiCuti.zMax,
  ),
  makeWorldExclusionBox(
    'monumento_caduti',
    LUNGOMARE_STATIONS.monumentoCaduti.name,
    LUNGOMARE_STATIONS.monumentoCaduti.plazaMinX,
    LUNGOMARE_STATIONS.monumentoCaduti.plazaMaxX + 4,
    LUNGOMARE_STATIONS.monumentoCaduti.zMin,
    LUNGOMARE_STATIONS.monumentoCaduti.zMax,
  ),
  makeWorldExclusionBox(
    'piazza_nettuno',
    LUNGOMARE_STATIONS.piazzaNettuno.name,
    LUNGOMARE_STATIONS.piazzaNettuno.plazaMinX,
    LUNGOMARE_STATIONS.piazzaNettuno.plazaMaxX + 4,
    LUNGOMARE_STATIONS.piazzaNettuno.zMin,
    LUNGOMARE_STATIONS.piazzaNettuno.zMax,
  ),
  makeWorldExclusionBox(
    'ognina_waterfront',
    LUNGOMARE_STATIONS.porticcioloOgnina.name,
    LUNGOMARE_STATIONS.porticcioloOgnina.plazaMinX,
    LUNGOMARE_STATIONS.porticcioloOgnina.plazaMaxX + 4,
    LUNGOMARE_STATIONS.porticcioloOgnina.zMin,
    LUNGOMARE_STATIONS.porticcioloOgnina.zMax,
  ),
] as const;

function coastalPreset(
  id: string,
  name: string,
  localPos: [number, number, number],
  localTarget: [number, number, number],
): CoastalPresetCoord {
  const p = lungomareLocalToWorld(localPos[0], localPos[2]);
  const t = lungomareLocalToWorld(localTarget[0], localTarget[2]);
  return {
    id,
    name,
    category: 'Lungomare',
    pos: [Math.round(p.x * 10) / 10, localPos[1], Math.round(p.z * 10) / 10],
    target: [Math.round(t.x * 10) / 10, localTarget[1], Math.round(t.z * 10) / 10],
  };
}

/** World-space (1:1 Pure North) camera presets for CataniaDirector covering Piazza Europa & Lungomare. */
export const LUNGOMARE_CAMERA_PRESETS: readonly CoastalPresetCoord[] = [
  {
    id: 'piazza_europa',
    name: 'Piazza Europa & Borghetto Europa',
    category: 'Lungomare',
    pos: [Math.round(EUROPA_CENTER.x + 88), 32, Math.round(EUROPA_CENTER.z + 52)],
    target: [Math.round(EUROPA_CENTER.x + 8), 4, Math.round(EUROPA_CENTER.z - 8)],
  },
  coastalPreset(
    'san_giovanni_li_cuti',
    'San Giovanni Li Cuti (Spiaggia Nera)',
    [1012, 22, LUNGOMARE_STATIONS.sanGiovanniLiCuti.zCenter + 68],
    [946, 2, LUNGOMARE_STATIONS.sanGiovanniLiCuti.zCenter],
  ),
  coastalPreset(
    'piazza_nettuno_solarium',
    'Piazza Nettuno, Caduti & Solarium',
    [1014, 34, LUNGOMARE_STATIONS.piazzaNettuno.zCenter + 88],
    [936, 3, LUNGOMARE_STATIONS.piazzaNettuno.zCenter],
  ),
  coastalPreset(
    'ognina',
    'Porticciolo di Ognina & Scogliera',
    [1058, 36, LUNGOMARE_STATIONS.porticcioloOgnina.zCenter + 74],
    [962, 4, LUNGOMARE_STATIONS.porticcioloOgnina.zCenter - 10],
  ),
] as const;

/** World-space (1:1 Pure North) polyline points along the continuous Lungomare coastal road. */
export const LUNGOMARE_ROAD_WORLD_POINTS: [number, number][] = [
  LUNGOMARE_METRICS.zSouthEnd,
  LUNGOMARE_STATIONS.sanGiovanniLiCuti.zCenter,
  LOCAL_EUROPA_Z,
  LUNGOMARE_STATIONS.monumentoCaduti.zCenter,
  LUNGOMARE_STATIONS.piazzaNettuno.zCenter,
  -1560,
  LUNGOMARE_STATIONS.porticcioloOgnina.zCenter,
  LUNGOMARE_METRICS.zNorthEnd,
].map((lz) => {
  const p = lungomareLocalToWorld(LUNGOMARE_METRICS.roadX, lz);
  return [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10];
});

/** Local-space ground height resolver for the Lungomare coastal strip. */
export function lungomareGroundHeightLocal(x: number, z: number, sidewalkY = 0.24): number | null {
  if (z > LUNGOMARE_METRICS.zSouthEnd + 6 || z < LUNGOMARE_METRICS.zNorthEnd - 6) return null;
  if (x < 890 || x > 1052) return null;

  for (const sol of LUNGOMARE_SOLARIUMS) {
    if (
      x >= sol.deckX0 &&
      x <= sol.deckX1 &&
      Math.abs(z - sol.zCenter) <= sol.lengthZ * 0.5
    ) {
      return sol.deckY;
    }
  }

  const lc = LUNGOMARE_STATIONS.sanGiovanniLiCuti;
  if (z >= lc.zMin && z <= lc.zMax) {
    if (x >= lc.moloX0 && x <= lc.moloX1 && Math.abs(z - lc.moloZ) <= 5.5) {
      return lc.moloY;
    }
    if (x >= lc.beachX0 && x <= lc.beachX1 && z >= lc.zMin + 10 && z <= lc.moloZ - 5.5) {
      const t = Math.max(0, Math.min(1, (x - lc.beachX0) / (lc.beachX1 - lc.beachX0)));
      return -0.22 - t * 0.72;
    }
    if (x >= lc.villageMinX && x <= lc.villageMaxX) {
      return sidewalkY + 0.04;
    }
  }

  const mc = LUNGOMARE_STATIONS.monumentoCaduti;
  if (z >= mc.zMin && z <= mc.zMax && x >= mc.plazaMinX && x <= mc.plazaMaxX) {
    return mc.plazaY;
  }

  const pn = LUNGOMARE_STATIONS.piazzaNettuno;
  if (z >= pn.zMin && z <= pn.zMax) {
    if (x >= pn.plazaMinX && x <= pn.plazaMaxX) return pn.plazaY;
    if (x >= pn.belvedereX0 && x <= pn.belvedereX1 && Math.abs(z - pn.zCenter) <= 22) {
      return LUNGOMARE_METRICS.promenadeY + 0.06;
    }
  }

  const og = LUNGOMARE_STATIONS.porticcioloOgnina;
  if (z >= og.zMin && z <= og.zMax) {
    if (
      (x >= og.quayX1 && x <= og.harborOuterX && Math.abs(z - og.harborNorthZ) <= 6.2) ||
      (x >= og.harborOuterX - 12 && x <= og.harborOuterX + 2 && z >= og.harborNorthZ && z <= og.harborSouthZ) ||
      (x >= og.quayX1 + 26 && x <= og.harborOuterX && Math.abs(z - og.harborSouthZ) <= 6.0)
    ) {
      return og.breakwaterY;
    }
    if (
      x >= og.quayX1 &&
      x <= og.quayX1 + 36 &&
      (Math.abs(z - (og.zCenter - 16)) <= 2.2 || Math.abs(z - (og.zCenter + 16)) <= 2.2)
    ) {
      return og.jettyY;
    }
    if (x >= og.quayX0 && x <= og.quayX1) return og.quayY;
    if (x >= og.plazaMinX && x <= og.plazaMaxX) return sidewalkY + 0.08;
  }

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

/** World-space (1:1 Pure North) ground elevation across the angled Lungomare di Catania. */
export function lungomareGroundHeight(wx: number, wz: number, sidewalkY = 0.24): number | null {
  const { x, z } = lungomareWorldToLocal(wx, wz);
  return lungomareGroundHeightLocal(x, z, sidewalkY);
}

/** Local-space Italian toponymy resolver for the Lungomare di Catania. */
export function lungomareLocationNameLocal(x: number, z: number): string | null {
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
    if (z <= og.harborNorthZ) return 'Piazza Mancini Battaglia · Ognina';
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

/** World-space (1:1 Pure North) Italian toponymy resolver for the angled Lungomare di Catania. */
export function lungomareLocationName(wx: number, wz: number): string | null {
  const { x, z } = lungomareWorldToLocal(wx, wz);
  return lungomareLocationNameLocal(x, z);
}

/** True if world point (wx, wz) lies on the drivable Lungomare coastal carriageway. */
export function isPointOnLungomareRoad(wx: number, wz: number, extraMargin = 0): boolean {
  const { x, z } = lungomareWorldToLocal(wx, wz);
  return (
    z >= LUNGOMARE_METRICS.zNorthEnd - extraMargin &&
    z <= LUNGOMARE_METRICS.zSouthEnd + extraMargin &&
    Math.abs(x - LUNGOMARE_METRICS.roadX) <= LUNGOMARE_METRICS.roadWidth * 0.5 + extraMargin
  );
}
