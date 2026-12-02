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
import { STRUCTURE_BY_ID, worldToSpecLocal } from './cataniaRegistry';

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

/** World-space (1:1 Pure North) landmarks for the 4 standalone Piazza Stesicoro monuments. */
export const STESICORO_LANDMARKS: { name: string; x: number; z: number }[] = [
  { name: 'Piazza Stesicoro', x: STESICORO_REAL_WORLD.x, z: STESICORO_REAL_WORLD.z },
  { name: 'Anfiteatro Romano (Catania Vecchia)', x: STRUCTURE_BY_ID.anfiteatro_romano.x, z: STRUCTURE_BY_ID.anfiteatro_romano.z },
  { name: 'Monumento a Vincenzo Bellini', x: STRUCTURE_BY_ID.monumento_bellini_stesicoro.x, z: STRUCTURE_BY_ID.monumento_bellini_stesicoro.z },
  { name: 'Metro Stesicoro (FCE)', x: STRUCTURE_BY_ID.metro_stesicoro.x, z: STRUCTURE_BY_ID.metro_stesicoro.z },
  { name: "Fera 'o Luni · Piazza Carlo Alberto", x: STRUCTURE_BY_ID.fera_o_luni.x, z: STRUCTURE_BY_ID.fera_o_luni.z },
];

/**
 * Local-space ground height resolver (kept for legacy unit tests).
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
        Math.max(1, Math.ceil(frac * belliniMonument.stepCount)),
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

/**
 * World-space (1:1 Pure North) ground height resolver for the 4 standalone Piazza Stesicoro monuments.
 * Returns `null` on real OSM Via Etnea & Corso Sicilia streets so real roads take over seamlessly.
 */
export function stesicoroGroundHeight(wx: number, wz: number, _sidewalk: number): number | null {
  const { plaza, anfiteatro, belliniMonument } = STESICORO_LAYOUT;

  // 1. Standalone Anfiteatro Romano (sunken pit + walkable stone staircase + perimeter promenade)
  //    Mounted with innerRotY = +PI/2 so its 46m axis runs East-West along real OSM way[25380983];
  //    invert +PI/2 back into native builder coordinates: nx = -wlZ, nz = wlX.
  {
    const spec = STRUCTURE_BY_ID.anfiteatro_romano;
    const { lx: wlX, lz: wlZ } = worldToSpecLocal(wx, wz, spec);
    const lx = -wlZ;
    const lz = wlX;
    const pitHalfW = (anfiteatro.maxX - anfiteatro.minX) * 0.5;
    const pitHalfD = (anfiteatro.maxZ - anfiteatro.minZ) * 0.5;
    if (Math.abs(lx) <= pitHalfW && Math.abs(lz) <= pitHalfD) {
      const stMinX = anfiteatro.stair.minX - anfiteatro.cx;
      const stMaxX = anfiteatro.stair.maxX - anfiteatro.cx;
      const stMinZ = anfiteatro.stair.minZ - anfiteatro.cz;
      const stMaxZ = anfiteatro.stair.maxZ - anfiteatro.cz;
      if (lx >= stMinX && lx <= stMaxX && lz >= stMinZ && lz <= stMaxZ) {
        const t = Math.max(0, Math.min(1, (stMaxX - lx) / (stMaxX - stMinX)));
        return plaza.deckY * (1 - t) + anfiteatro.floorY * t;
      }
      return anfiteatro.floorY;
    }
    if (Math.abs(lx) <= pitHalfW + 4.8 && Math.abs(lz) <= pitHalfD + 5.5) {
      return plaza.deckY;
    }
  }

  // 2. Standalone Monumento a Vincenzo Bellini & east salon deck
  {
    const spec = STRUCTURE_BY_ID.monumento_bellini_stesicoro;
    const { lx, lz } = worldToSpecLocal(wx, wz, spec);
    if (Math.abs(lx) <= spec.nativeW * 0.5 && Math.abs(lz) <= spec.nativeD * 0.5) {
      const cheb = Math.max(Math.abs(lx), Math.abs(lz));
      if (cheb <= belliniMonument.outerHalf) {
        if (cheb <= belliniMonument.pedHalf) {
          return plaza.deckY + belliniMonument.stepCount * belliniMonument.stepH;
        }
        const frac =
          (belliniMonument.outerHalf - cheb) /
          (belliniMonument.outerHalf - belliniMonument.pedHalf);
        const stepIdx = Math.min(
          belliniMonument.stepCount,
          Math.max(1, Math.ceil(frac * belliniMonument.stepCount)),
        );
        return plaza.deckY + stepIdx * belliniMonument.stepH;
      }
      return plaza.deckY;
    }
  }

  // 3. Standalone Metro Stesicoro (FCE)
  {
    const spec = STRUCTURE_BY_ID.metro_stesicoro;
    const { lx, lz } = worldToSpecLocal(wx, wz, spec);
    if (Math.abs(lx) <= spec.nativeW * 0.5 + 0.5 && Math.abs(lz) <= spec.nativeD * 0.5 + 0.5) {
      return plaza.deckY;
    }
  }

  // 4. Standalone Fera 'o Luni market stalls at Piazza Carlo Alberto
  {
    const spec = STRUCTURE_BY_ID.fera_o_luni;
    const { lx, lz } = worldToSpecLocal(wx, wz, spec);
    if (Math.abs(lx) <= spec.nativeW * 0.5 && Math.abs(lz) <= spec.nativeD * 0.5) {
      return plaza.deckY;
    }
  }

  return null;
}

/** Local-space dynamic Italian place/street resolver (kept for legacy unit tests). */
export function stesicoroLocationNameLocal(x: number, z: number): string | null {
  const { plaza, anfiteatro, belliniMonument, metroStesicoro, feraOLuni } = STESICORO_LAYOUT;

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
    x >= feraOLuni.minX &&
    x <= feraOLuni.maxX &&
    z >= feraOLuni.minZ &&
    z <= feraOLuni.maxZ
  ) {
    return "Fera 'o Luni · Piazza Carlo Alberto";
  }
  if (x >= plaza.minX && x <= plaza.maxX && z >= plaza.minZ && z <= plaza.maxZ) {
    return 'Piazza Stesicoro';
  }
  return null;
}

/** World-space (1:1 Pure North) dynamic Italian place/street resolver for standalone Stesicoro monuments. */
export function stesicoroLocationName(wx: number, wz: number): string | null {
  {
    const spec = STRUCTURE_BY_ID.anfiteatro_romano;
    const { lx, lz } = worldToSpecLocal(wx, wz, spec);
    if (Math.abs(lx) <= spec.nativeW * 0.5 + 3.0 && Math.abs(lz) <= spec.nativeD * 0.5 + 3.0) {
      return 'Anfiteatro Romano (Catania Vecchia)';
    }
  }
  {
    const spec = STRUCTURE_BY_ID.metro_stesicoro;
    const { lx, lz } = worldToSpecLocal(wx, wz, spec);
    if (Math.abs(lx) <= spec.nativeW * 0.5 + 2.0 && Math.abs(lz) <= spec.nativeD * 0.5 + 2.0) {
      return 'Metro Stesicoro (FCE)';
    }
  }
  {
    const spec = STRUCTURE_BY_ID.monumento_bellini_stesicoro;
    const { lx, lz } = worldToSpecLocal(wx, wz, spec);
    if (Math.hypot(lx, lz) <= 8.5) {
      return 'Monumento a Vincenzo Bellini · Piazza Stesicoro';
    }
    if (Math.abs(lx) <= spec.nativeW * 0.5 + 2.0 && Math.abs(lz) <= spec.nativeD * 0.5 + 2.0) {
      return 'Piazza Stesicoro';
    }
  }
  {
    const spec = STRUCTURE_BY_ID.fera_o_luni;
    const { lx, lz } = worldToSpecLocal(wx, wz, spec);
    if (Math.abs(lx) <= spec.nativeW * 0.5 + 2.0 && Math.abs(lz) <= spec.nativeD * 0.5 + 2.0) {
      return "Fera 'o Luni · Piazza Carlo Alberto";
    }
  }
  return null;
}
