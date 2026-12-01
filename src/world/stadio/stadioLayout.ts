import { LANDMARK_BY_ID } from '../cataniaMasks';

/**
 * Pure Three.js-free spatial layout, coordinates, ground elevation, and toponymy
 * for Stadio Angelo Massimino (Quartiere Cibali, Catania).
 *
 * Orientation & real-world geography (matched to Google Maps & Street View):
 * - North (-Z): Piazza Vincenzo Spedini (historic 1937 rationalist main entrance, Tribuna A Coperta)
 * - South (+Z): Via Cifali (Tribuna B + Curva Sud exterior wall with "50 Volti per il Cibali" mural)
 * - West (-X): Curva Nord + 2023-2024 LED Maxischermo + Campo Cibalino adjacent training pitch
 * - East (+X): Curva Sud + Settore Ospiti + Via Cibele / Via Cifali corner
 */

export interface StadioCameraPreset {
  id: string;
  name: string;
  category: string;
  pos: [number, number, number];
  target: [number, number, number];
  teleportPos: [number, number];
}

const STADIO_ZONE = LANDMARK_BY_ID.stadio_massimino;

export const STADIO_ORIGIN = {
  x: STADIO_ZONE.x,
  z: STADIO_ZONE.z,
  lat: STADIO_ZONE.lat,
  lon: STADIO_ZONE.lon,
} as const;

export const STADIO_METRICS = {
  /** Overall apron footprint (matches LANDMARK_BY_ID.stadio_massimino halfW=70, halfD=56) */
  apronHalfW: 68,
  apronHalfD: 55,
  /** Pitch playing field dimensions (~1.71 FIFA ratio, fits cleanly inside stadion track) */
  pitchW: 60,
  pitchD: 35,
  /** Exact FIFA line padding ratios matching createPitchTexture (padX=42/1024, padY=28/512) */
  pitchPadXRatio: 42 / 1024,
  pitchPadZRatio: 28 / 512,
  /** True stadion (capsule) geometry parameters: parallel straights + 180 deg semicircles */
  straightHalf: 21.5,
  trackInnerR: 20.4,
  trackOuterR: 25.8,
  bowlInnerR: 26.6,
  bowlOuterR: 39.8,
  bowlWallOuterR: 41.6,
  /** Legacy outer semi-axes preserved for external consumers */
  trackRx: 47.3, // straightHalf + trackOuterR
  trackRz: 25.8,
  bowlRx: 63.1, // straightHalf + bowlWallOuterR
  bowlRz: 41.6,
  /** Piazza Vincenzo Spedini entrance forecourt along North (-Z) */
  piazzaSpediniMinZ: -55,
  piazzaSpediniMaxZ: -41.6,
  /** Via Cifali mural frontage along South (+Z) */
  viaCifaliMinZ: 41.6,
  viaCifaliMaxZ: 54.5,
  /** Campo Cibalino adjacent training mini-pitch on NW apron */
  cibalinoCenterX: -54,
  cibalinoCenterZ: -46.5,
  cibalinoHalfW: 12.5,
  cibalinoHalfD: 7.2,
  /** Corner floodlight pylon local offsets (clear of curved bowl and Campo Cibalino) */
  floodlightOffsets: [
    [-53.5, -34.5],
    [53.5, -34.5],
    [-53.5, 34.5],
    [53.5, 34.5],
  ] as readonly (readonly [number, number])[],
} as const;

export const STADIO_ENTRANCES = {
  /** Main walk-in Players' Tunnel from Piazza Vincenzo Spedini (North) straight into the pitch */
  northTunnel: {
    halfW: 4.2,
    minZ: -45.5,
    maxZ: -20.5,
  },
  /** South Via Cifali open service gate straight into the track & pitch */
  southGate: {
    halfW: 3.6,
    minZ: 20.5,
    maxZ: 45.5,
  },
} as const;

/** Safe, obstacle-free ground-level fast-travel spawn in Piazza Vincenzo Spedini facing the open walk-in tunnel. */
export const STADIO_TELEPORT_POS: readonly [number, number] = [
  STADIO_ORIGIN.x,
  STADIO_ORIGIN.z - 49.0,
];

/** Center-circle pitch spawn so the user can also teleport directly onto the grass or walk in from Piazza Spedini. */
export const STADIO_PITCH_TELEPORT_POS: readonly [number, number] = [
  STADIO_ORIGIN.x,
  STADIO_ORIGIN.z,
];

/** Scenic camera presets for Stadio Angelo Massimino & Street View vantage points. */
export const STADIO_CAMERA_PRESETS: readonly StadioCameraPreset[] = [
  {
    id: 'stadio_massimino',
    name: 'Stadio Angelo Massimino (Cibali)',
    category: 'Stadio & Nord',
    pos: [STADIO_ORIGIN.x + 28, 48, STADIO_ORIGIN.z + 90],
    target: [STADIO_ORIGIN.x - 4, 6, STADIO_ORIGIN.z - 4],
    teleportPos: [STADIO_TELEPORT_POS[0], STADIO_TELEPORT_POS[1]],
  },
  {
    id: 'stadio_campo',
    name: 'Stadio Massimino · Campo di Gioco (Visitabile)',
    category: 'Stadio & Nord',
    pos: [STADIO_ORIGIN.x + 18, 6.2, STADIO_ORIGIN.z + 10],
    target: [STADIO_ORIGIN.x - 28, 7.5, STADIO_ORIGIN.z - 10],
    teleportPos: [STADIO_PITCH_TELEPORT_POS[0], STADIO_PITCH_TELEPORT_POS[1]],
  },
  {
    id: 'stadio_murales_cifali',
    name: 'Stadio Massimino · Murales 50 Volti & Via Cifali',
    category: 'Stadio & Nord',
    pos: [STADIO_ORIGIN.x - 40, 10.5, STADIO_ORIGIN.z + 64],
    target: [STADIO_ORIGIN.x + 4, 5.5, STADIO_ORIGIN.z + 42],
    teleportPos: [STADIO_ORIGIN.x, STADIO_ORIGIN.z + 49.0],
  },
  {
    id: 'stadio_piazza_spedini',
    name: 'Stadio Massimino · Ingresso 1937 Piazza Spedini',
    category: 'Stadio & Nord',
    pos: [STADIO_ORIGIN.x + 22, 11.0, STADIO_ORIGIN.z - 64],
    target: [STADIO_ORIGIN.x, 6.5, STADIO_ORIGIN.z - 41],
    teleportPos: [STADIO_TELEPORT_POS[0], STADIO_TELEPORT_POS[1]],
  },
] as const;

/** Exact signed-distance membership check for a stadium capsule (two straights + two semicircles). */
export function isPointInStadion(
  lx: number,
  lz: number,
  straightHalf: number,
  radius: number,
): boolean {
  const dx = Math.max(0, Math.abs(lx) - straightHalf);
  return dx * dx + lz * lz <= radius * radius;
}

/** Returns true if world coordinate (x, z) lies inside either walkable tunnel/gate into the stadium pitch. */
export function isPointInStadioEntrance(x: number, z: number): boolean {
  const lx = x - STADIO_ORIGIN.x;
  const lz = z - STADIO_ORIGIN.z;
  const n = STADIO_ENTRANCES.northTunnel;
  if (Math.abs(lx) <= n.halfW && lz >= n.minZ && lz <= n.maxZ) return true;
  const s = STADIO_ENTRANCES.southGate;
  if (Math.abs(lx) <= s.halfW && lz >= s.minZ && lz <= s.maxZ) return true;
  return false;
}

/**
 * Exact ground elevation (Y) within the Stadio Angelo Massimino complex.
 * Returns `null` outside the stadium apron so other modules & OSM ground remain untouched.
 */
export function stadioGroundHeight(x: number, z: number, sidewalkY = 0.24): number | null {
  const lx = x - STADIO_ORIGIN.x;
  const lz = z - STADIO_ORIGIN.z;
  if (Math.abs(lx) > STADIO_METRICS.apronHalfW + 2 || Math.abs(lz) > STADIO_METRICS.apronHalfD + 2) {
    return null;
  }

  // Football pitch center
  if (Math.abs(lx) <= STADIO_METRICS.pitchW * 0.5 && Math.abs(lz) <= STADIO_METRICS.pitchD * 0.5) {
    return 0.36;
  }

  // Infield grass apron inside athletics track
  if (isPointInStadion(lx, lz, STADIO_METRICS.straightHalf, STADIO_METRICS.trackInnerR)) {
    return 0.33;
  }

  // Athletics running track capsule
  if (isPointInStadion(lx, lz, STADIO_METRICS.straightHalf, STADIO_METRICS.trackOuterR)) {
    return 0.30;
  }

  // Walkable Rossazzurri entrance tunnels (North Piazza Spedini & South Via Cifali -> smooth ramp to track)
  if (isPointInStadioEntrance(x, z)) {
    return 0.28;
  }

  // Campo Cibalino adjacent artificial turf
  if (
    Math.abs(lx - STADIO_METRICS.cibalinoCenterX) <= STADIO_METRICS.cibalinoHalfW &&
    Math.abs(lz - STADIO_METRICS.cibalinoCenterZ) <= STADIO_METRICS.cibalinoHalfD
  ) {
    return 0.28;
  }

  // Piazza Vincenzo Spedini paved forecourt & Via Cifali promenade
  return sidewalkY;
}

/**
 * High-precision Cibali & Stadio Angelo Massimino toponymy resolver.
 * Returns `null` outside the stadium complex.
 */
export function stadioLocationName(x: number, z: number): string | null {
  const lx = x - STADIO_ORIGIN.x;
  const lz = z - STADIO_ORIGIN.z;
  if (Math.abs(lx) > STADIO_METRICS.apronHalfW + 4 || Math.abs(lz) > STADIO_METRICS.apronHalfD + 4) {
    return null;
  }

  if (
    Math.abs(lx - STADIO_METRICS.cibalinoCenterX) <= STADIO_METRICS.cibalinoHalfW + 1.5 &&
    Math.abs(lz - STADIO_METRICS.cibalinoCenterZ) <= STADIO_METRICS.cibalinoHalfD + 1.5
  ) {
    return 'Campo Cibalino · Stadio Angelo Massimino';
  }

  if (isPointInStadioEntrance(x, z)) {
    return lz < 0
      ? 'Tunnel Ingresso Campo · Stadio Angelo Massimino'
      : 'Varco Via Cifali · Stadio Angelo Massimino';
  }

  if (lz <= STADIO_METRICS.piazzaSpediniMaxZ) {
    return 'Piazza Vincenzo Spedini · Stadio Angelo Massimino';
  }

  if (lz >= STADIO_METRICS.viaCifaliMinZ) {
    return 'Via Cifali · Murales "50 Volti per il Cibali"';
  }

  if (Math.abs(lx) <= STADIO_METRICS.pitchW * 0.5 && Math.abs(lz) <= STADIO_METRICS.pitchD * 0.5) {
    return 'Stadio Angelo Massimino · Campo di Gioco';
  }

  if (
    isPointInStadion(lx, lz, STADIO_METRICS.straightHalf, STADIO_METRICS.trackOuterR) &&
    !isPointInStadion(lx, lz, STADIO_METRICS.straightHalf, STADIO_METRICS.trackInnerR)
  ) {
    return 'Stadio Angelo Massimino · Pista di Atletica';
  }

  if (lx < -STADIO_METRICS.straightHalf) return 'Stadio Angelo Massimino · Curva Nord';
  if (lx > STADIO_METRICS.straightHalf) {
    return lz > 12
      ? 'Stadio Angelo Massimino · Curva Sud / Settore Ospiti'
      : 'Stadio Angelo Massimino · Curva Sud';
  }
  if (lz < 0) return 'Stadio Angelo Massimino · Tribuna A (Coperta)';
  return 'Stadio Angelo Massimino · Tribuna B';
}