/**
 * Pure geometry, elevation, and toponymy layout for Piazza Stesicoro,
 * Anfiteatro Romano ("Catania Vecchia"), Monumento a Vincenzo Bellini,
 * McDonald's (ex Cinema Olympia), Metro Stesicoro (FCE), Fera 'o Luni,
 * historic west/north palazzi, and the beginning of Corso Sicilia.
 *
 * Authored in Via Etnea corridor local coordinates and projected to 1:1 Pure
 * Geographic North world space via `ETNEA_CORRIDOR_FRAME`.
 * Kept Three.js-free so it can be unit-tested in Node in milliseconds.
 */

import {
  CATANIA_Z,
  ETNEA_CORRIDOR_FRAME,
  PAVE_Y,
  VIA_ETNEA_HALF_W,
} from './duomoEtneaLayout';
import { CATANIA_GEO_ANCHORS, latLonToWorld } from './geoProjection';
import {
  createOrientedFrame,
  localToWorld,
  worldToLocal,
  type OrientedFrame,
} from './orientedFrame';

export const STESICORO_Z = CATANIA_Z.piazzaStesicoro; // -568.5 (local reference inside Piazza Stesicoro)

const STESICORO_REAL_WORLD = latLonToWorld(
  CATANIA_GEO_ANCHORS.stesicoro.lat,
  CATANIA_GEO_ANCHORS.stesicoro.lon,
);

/**
 * Dedicated world-space OrientedFrame for Piazza Stesicoro so local (0, STESICORO_Z) maps directly
 * onto real CATANIA_GEO_ANCHORS.stesicoro (-100.9, -586.3) with zero drift.
 */
export const STESICORO_FRAME: OrientedFrame = createOrientedFrame(
  STESICORO_REAL_WORLD.x,
  STESICORO_REAL_WORLD.z,
  ETNEA_CORRIDOR_FRAME.yaw,
  0,
  STESICORO_Z,
);

export function stesicoroLocalToWorld(lx: number, lz: number): { x: number; z: number } {
  return localToWorld(lx, lz, STESICORO_FRAME);
}

export function stesicoroWorldToLocal(wx: number, wz: number): { x: number; z: number } {
  const local = worldToLocal(wx, wz, STESICORO_FRAME);
  return { x: local.lx, z: local.lz };
}

export const STESICORO_LAYOUT = {
  centerZ: STESICORO_Z,
  /** Full Piazza Stesicoro open zone (west Anfiteatro deck + pedestrian Via Etnea + east Bellini plaza). */
  plaza: {
    minX: -42.0,
    maxX: 38.0,
    minZ: STESICORO_Z - 23.0, // -663.0
    maxZ: STESICORO_Z + 23.0, // -617.0
    deckY: PAVE_Y,            // 0.42
  },
  /** Sunken archaeological excavation of the Roman Amphitheatre ("Catania Vecchia"). */
  anfiteatro: {
    cx: -24.0,
    cz: STESICORO_Z,
    minX: -37.5,
    maxX: -10.5,
    minZ: STESICORO_Z - 17.5,
    maxZ: STESICORO_Z + 17.5,
    floorY: -2.2,
    /** Walkable stone staircase descending west from the east perimeter deck down into the arena. */
    stair: {
      minX: -18.5,
      maxX: -10.5,
      minZ: STESICORO_Z + 12.0,
      maxZ: STESICORO_Z + 16.0,
    },
  },
  /** Monumento a Vincenzo Bellini (Giulio Monteverde, 1882) on the east plaza. */
  belliniMonument: {
    x: 21.5,
    z: STESICORO_Z,
    outerHalf: 5.4,
    pedHalf: 2.35,
    stepCount: 7,
    stepH: 0.16,
  },
  /** McDonald's Piazza Stesicoro (ex Cinema Teatro Olympia) at the SE corner facing the square. */
  mcdonalds: {
    x: 19.75,
    z: STESICORO_Z + 33.4, // -606.6
    w: 28.5,
    d: 20.75,
    terraceMinX: 6.5,
    terraceMaxX: 31.5,
    terraceMinZ: STESICORO_Z + 20.2,
    terraceMaxZ: STESICORO_Z + 23.0,
  },
  /** Ingresso Metro Stesicoro (FCE) glass canopy & red "M" totem on the SE edge of the Bellini plaza. */
  metroStesicoro: {
    x: 32.8,
    z: STESICORO_Z + 13.5,
    w: 4.8,
    d: 8.6,
    totemX: 30.0,
    totemZ: STESICORO_Z + 18.2,
  },
  /** Fera 'o Luni market lane opening northeast toward Piazza Carlo Alberto. */
  feraOLuni: {
    minX: 38.0,
    maxX: 68.0,
    minZ: STESICORO_Z - 23.0,
    maxZ: STESICORO_Z - 15.5,
  },
  /** Beginning of Corso Sicilia (1950s rationalist porticoed boulevard + active traffic & AMTS bus stop). */
  corsoSicilia: {
    minX: 38.0,
    maxX: 100.0,
    porticoMaxX: 98.0,
    centerZ: STESICORO_Z,
    roadHalfW: 5.5,
    northBlockMinZ: STESICORO_Z - 15.5,
    northBlockMaxZ: STESICORO_Z - 5.5,
    southBlockMinZ: STESICORO_Z + 5.5,
    southBlockMaxZ: STESICORO_Z + 23.0,
    busStopX: 54.0,
    busStopZ: STESICORO_Z - 6.3,
  },
  /** Historic palaces and church framing the west and north edges of Piazza Stesicoro. */
  sanBiagio: { x: -52.0, z: STESICORO_Z - 1.0, w: 20.0, d: 20.0 },
  palazzoTezzano: { x: -52.0, z: STESICORO_Z + 16.0, w: 20.0, d: 14.0 },
  palazzoBorsa: { x: -52.0, z: STESICORO_Z - 17.0, w: 20.0, d: 12.0 },
  palazzoToscano: { x: 21.75, z: STESICORO_Z - 34.5, w: 32.5, d: 23.0 },
  /** Pedestrianized Via Etnea basalt promenade through Piazza Stesicoro. */
  viaEtneaPedestrian: {
    minX: -VIA_ETNEA_HALF_W,
    maxX: VIA_ETNEA_HALF_W,
    minZ: STESICORO_Z - 23.0,
    maxZ: STESICORO_Z + 23.0,
    rampLen: 2.5,
    deckY: 0.18,
  },
} as const;

const STESICORO_LANDMARKS_LOCAL: { name: string; x: number; z: number }[] = [
  { name: 'Piazza Stesicoro', x: 0, z: STESICORO_Z },
  { name: 'Anfiteatro Romano (Catania Vecchia)', x: STESICORO_LAYOUT.anfiteatro.cx, z: STESICORO_Z },
  { name: 'Monumento a Vincenzo Bellini', x: STESICORO_LAYOUT.belliniMonument.x, z: STESICORO_Z },
  { name: "McDonald's · Piazza Stesicoro", x: STESICORO_LAYOUT.mcdonalds.x, z: STESICORO_LAYOUT.mcdonalds.terraceMinZ },
  { name: 'Metro Stesicoro (FCE)', x: STESICORO_LAYOUT.metroStesicoro.x, z: STESICORO_LAYOUT.metroStesicoro.z },
  { name: "Fera 'o Luni · Piazza Carlo Alberto", x: 52.0, z: STESICORO_Z - 19.25 },
  { name: "Chiesa di San Biagio (Sant'Agata alla Fornace)", x: -52.0, z: STESICORO_Z - 1.0 },
  { name: 'Palazzo Tezzano', x: -52.0, z: STESICORO_Z + 16.0 },
  { name: 'Palazzo della Borsa', x: -52.0, z: STESICORO_Z - 17.0 },
  { name: 'Palazzo Paternò del Toscano', x: 21.75, z: STESICORO_Z - 34.5 },
  { name: 'Corso Sicilia', x: 69.0, z: STESICORO_Z },
];

/** World-space (1:1 Pure North) landmarks for Piazza Stesicoro & Corso Sicilia start. */
export const STESICORO_LANDMARKS: { name: string; x: number; z: number }[] =
  STESICORO_LANDMARKS_LOCAL.map((lm) => {
    const w = stesicoroLocalToWorld(lm.x, lm.z);
    return { name: lm.name, x: Math.round(w.x * 10) / 10, z: Math.round(w.z * 10) / 10 };
  });

/**
 * Local-space ground height resolver for Piazza Stesicoro, sunken Catania Vecchia excavation,
 * walkable archaeological staircase, 7-stepped Bellini Monument, Fera 'o Luni, and Corso Sicilia.
 */
export function stesicoroGroundHeightLocal(x: number, z: number, sidewalk: number): number | null {
  const { plaza, anfiteatro, belliniMonument, mcdonalds, feraOLuni, corsoSicilia, viaEtneaPedestrian } =
    STESICORO_LAYOUT;

  if (
    x >= anfiteatro.minX &&
    x <= anfiteatro.maxX &&
    z >= anfiteatro.minZ &&
    z <= anfiteatro.maxZ
  ) {
    const st = anfiteatro.stair;
    if (x >= st.minX && x <= st.maxX && z >= st.minZ && z <= st.maxZ) {
      const t = Math.max(0, Math.min(1, (st.maxX - x) / (st.maxX - st.minX)));
      return plaza.deckY * (1 - t) + anfiteatro.floorY * t;
    }
    return anfiteatro.floorY;
  }

  if (x >= viaEtneaPedestrian.minX && x <= viaEtneaPedestrian.maxX) {
    if (z >= viaEtneaPedestrian.minZ && z <= viaEtneaPedestrian.maxZ) {
      return viaEtneaPedestrian.deckY;
    }
    if (z > viaEtneaPedestrian.maxZ && z <= viaEtneaPedestrian.maxZ + viaEtneaPedestrian.rampLen) {
      const t = (z - viaEtneaPedestrian.maxZ) / viaEtneaPedestrian.rampLen;
      return viaEtneaPedestrian.deckY * (1 - t) + 0.045 * t;
    }
    if (z < viaEtneaPedestrian.minZ && z >= viaEtneaPedestrian.minZ - viaEtneaPedestrian.rampLen) {
      const t = (viaEtneaPedestrian.minZ - z) / viaEtneaPedestrian.rampLen;
      return viaEtneaPedestrian.deckY * (1 - t) + 0.045 * t;
    }
  }

  if (x >= plaza.minX && x <= plaza.maxX && z >= plaza.minZ && z <= plaza.maxZ) {
    const dx = Math.abs(x - belliniMonument.x);
    const dz = Math.abs(z - belliniMonument.z);
    const cheb = Math.max(dx, dz);
    if (cheb <= belliniMonument.outerHalf) {
      if (cheb <= belliniMonument.pedHalf) {
        return plaza.deckY + belliniMonument.stepCount * belliniMonument.stepH;
      }
      const frac =
        (belliniMonument.outerHalf - cheb) /
        (belliniMonument.outerHalf - belliniMonument.pedHalf);
      const stepIdx = Math.min(
        belliniMonument.stepCount,
        Math.max(1, Math.ceil(frac * belliniMonument.stepCount))
      );
      return plaza.deckY + stepIdx * belliniMonument.stepH;
    }
    return plaza.deckY;
  }

  if (
    x >= mcdonalds.x - mcdonalds.w / 2 &&
    x <= mcdonalds.x + mcdonalds.w / 2 &&
    z >= mcdonalds.z - mcdonalds.d / 2 &&
    z <= mcdonalds.z + mcdonalds.d / 2
  ) {
    return plaza.deckY;
  }

  if (
    x >= feraOLuni.minX &&
    x <= feraOLuni.maxX &&
    z >= feraOLuni.minZ &&
    z <= feraOLuni.maxZ
  ) {
    return plaza.deckY;
  }

  if (x >= corsoSicilia.minX && x <= corsoSicilia.maxX) {
    if (Math.abs(z - corsoSicilia.centerZ) <= corsoSicilia.roadHalfW) {
      return 0.045;
    }
    if (
      x <= corsoSicilia.porticoMaxX &&
      ((z >= corsoSicilia.northBlockMinZ && z < corsoSicilia.northBlockMaxZ) ||
        (z > corsoSicilia.southBlockMinZ && z <= corsoSicilia.southBlockMaxZ))
    ) {
      return sidewalk;
    }
  }

  return null;
}

/** World-space (1:1 Pure North) ground height resolver for Piazza Stesicoro. */
export function stesicoroGroundHeight(wx: number, wz: number, sidewalk: number): number | null {
  const local = stesicoroWorldToLocal(wx, wz);
  return stesicoroGroundHeightLocal(local.x, local.z, sidewalk);
}

/** Local-space dynamic Italian place/street resolver for Piazza Stesicoro & Corso Sicilia. */
export function stesicoroLocationNameLocal(x: number, z: number): string | null {
  const {
    plaza,
    anfiteatro,
    belliniMonument,
    mcdonalds,
    metroStesicoro,
    feraOLuni,
    corsoSicilia,
    sanBiagio,
    palazzoTezzano,
    palazzoBorsa,
    palazzoToscano,
  } = STESICORO_LAYOUT;

  if (
    x >= anfiteatro.minX - 1.5 &&
    x <= anfiteatro.maxX + 1.5 &&
    z >= anfiteatro.minZ - 1.5 &&
    z <= anfiteatro.maxZ + 1.5
  ) {
    return 'Anfiteatro Romano (Catania Vecchia)';
  }

  if (Math.hypot(x - belliniMonument.x, z - belliniMonument.z) <= 8.2) {
    return 'Monumento a Vincenzo Bellini · Piazza Stesicoro';
  }

  if (
    x >= metroStesicoro.x - 4.2 &&
    x <= metroStesicoro.x + 4.2 &&
    z >= metroStesicoro.z - 5.2 &&
    z <= metroStesicoro.z + 6.2
  ) {
    return 'Metro Stesicoro (FCE)';
  }

  if (
    x >= mcdonalds.x - mcdonalds.w / 2 - 0.5 &&
    x <= mcdonalds.x + mcdonalds.w / 2 + 0.5 &&
    z >= mcdonalds.terraceMinZ - 1.2 &&
    z <= mcdonalds.z + mcdonalds.d / 2
  ) {
    return "McDonald's · Piazza Stesicoro";
  }

  if (
    x >= feraOLuni.minX &&
    x <= feraOLuni.maxX &&
    z >= feraOLuni.minZ &&
    z <= feraOLuni.maxZ
  ) {
    return "Fera 'o Luni · Piazza Carlo Alberto";
  }

  if (
    x >= corsoSicilia.minX &&
    x <= corsoSicilia.maxX &&
    z >= corsoSicilia.northBlockMinZ &&
    z <= corsoSicilia.southBlockMaxZ
  ) {
    return 'Corso Sicilia';
  }

  if (
    Math.abs(x - sanBiagio.x) <= sanBiagio.w / 2 + 1.2 &&
    Math.abs(z - sanBiagio.z) <= sanBiagio.d / 2
  ) {
    return "Chiesa di San Biagio (Sant'Agata alla Fornace)";
  }
  if (
    Math.abs(x - palazzoTezzano.x) <= palazzoTezzano.w / 2 + 1.2 &&
    Math.abs(z - palazzoTezzano.z) <= palazzoTezzano.d / 2
  ) {
    return 'Palazzo Tezzano · Piazza Stesicoro';
  }
  if (
    Math.abs(x - palazzoBorsa.x) <= palazzoBorsa.w / 2 + 1.2 &&
    Math.abs(z - palazzoBorsa.z) <= palazzoBorsa.d / 2
  ) {
    return 'Palazzo della Borsa · Piazza Stesicoro';
  }
  if (
    Math.abs(x - palazzoToscano.x) <= palazzoToscano.w / 2 &&
    z >= palazzoToscano.z - palazzoToscano.d / 2 &&
    z <= palazzoToscano.z + palazzoToscano.d / 2 + 1.8
  ) {
    return 'Palazzo Paternò del Toscano · Piazza Stesicoro';
  }

  if (x >= plaza.minX && x <= plaza.maxX && z >= plaza.minZ && z <= plaza.maxZ) {
    return 'Piazza Stesicoro';
  }

  return null;
}

/** World-space (1:1 Pure North) dynamic Italian place/street resolver for Piazza Stesicoro. */
export function stesicoroLocationName(wx: number, wz: number): string | null {
  const local = stesicoroWorldToLocal(wx, wz);
  return stesicoroLocationNameLocal(local.x, local.z);
}
