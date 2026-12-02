import {
  STRUCTURE_BY_ID,
  specLocalToWorld,
  worldToSpecLocal,
  type StandaloneStructureSpec,
} from '../cataniaRegistry';
import { pointInPolygon2D } from '../orientedFrame';

/**
 * Pure Three.js-free spatial layout, coordinates, ground elevation, and toponymy
 * for Stadio Angelo Massimino (Quartiere Cibali, Catania).
 *
 * True 1:1 orientation & real-world geography (matched to Google Maps & OSM way[566455243]):
 * - Local -Z (SW): Piazza Vincenzo Spedini (historic 1937 rationalist main entrance, Tribuna A Coperta)
 * - Local +Z (NE): Via Cifali (Tribuna B "CATANIA" mosaic + exterior "50 Volti per il Cibali" mural)
 * - Local +X (NW): Curva Nord + 2023-2024 LED Maxischermo (toward Via Gaetano D'Emanuele / Campi NW)
 * - Local -X (SE): Curva Sud + Settore Ospiti (toward Campo Cibalino / PalaSpedini)
 */

export interface StadioCameraPreset {
  id: string;
  name: string;
  category: string;
  pos: [number, number, number];
  target: [number, number, number];
  teleportPos: [number, number];
}

const STADIO_SPEC = STRUCTURE_BY_ID.stadio_massimino;

export const STADIO_ORIGIN = {
  x: STADIO_SPEC.x,
  z: STADIO_SPEC.z,
  yaw: STADIO_SPEC.yaw,
  scaleX: STADIO_SPEC.scaleX,
  scaleY: STADIO_SPEC.scaleY,
  scaleZ: STADIO_SPEC.scaleZ,
  lat: STADIO_SPEC.lat,
  lon: STADIO_SPEC.lon,
} as const;

function stW(lx: number, lz: number): [number, number] {
  const p = specLocalToWorld(lx, lz, STADIO_SPEC);
  return [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10];
}

export const STADIO_METRICS = {
  /** Overall oval bowl + facade footprint (matches real OSM ~244m x 176m envelope) */
  apronHalfW: 121,
  apronHalfD: 87,
  /** True 1:1 OSM football pitch playing field dimensions (way[566455243] 104m x 61m) */
  pitchW: 104,
  pitchD: 61,
  /** Exact FIFA line padding ratios matching createPitchTexture (padX=42/1024, padY=28/512) */
  pitchPadXRatio: 42 / 1024,
  pitchPadZRatio: 28 / 512,
  /** True 400m stadion (capsule) geometry parameters: parallel straights + 180 deg semicircles */
  straightHalf: 45.0,
  trackInnerR: 36.5,
  trackOuterR: 48.5,
  bowlInnerR: 50.5,
  bowlOuterR: 73.5,
  bowlWallOuterR: 76.0,
  /** Outer semi-axes matching real OSM Curva & Tribuna extents */
  trackRx: 93.5, // straightHalf + trackOuterR
  trackRz: 48.5,
  bowlRx: 121.0, // straightHalf + bowlWallOuterR
  bowlRz: 76.0,
  /** SW Piazza Vincenzo Spedini entrance forecourt along local -Z */
  piazzaSpediniMinZ: -86.5,
  piazzaSpediniMaxZ: -76.0,
  /** NE Via Cifali mural promenade along local +Z */
  viaCifaliMinZ: 76.0,
  viaCifaliMaxZ: 81.5,
  /** 4 corner floodlight pylon local offsets hugging outer bowl corners */
  floodlightOffsets: [
    [-96.0, -58.0],
    [96.0, -58.0],
    [-96.0, 58.0],
    [96.0, 58.0],
  ] as readonly (readonly [number, number])[],
} as const;

export const STADIO_ENTRANCES = {
  /** Main walk-in Players' Tunnel from SW Piazza Vincenzo Spedini straight into the pitch */
  northTunnel: {
    halfW: 5.5,
    minZ: -86.0,
    maxZ: -38.0,
  },
  /** NE Via Cifali open service gate straight into the track & pitch */
  southGate: {
    halfW: 4.5,
    minZ: 38.0,
    maxZ: 81.5,
  },
} as const;

/** Safe, obstacle-free ground-level fast-travel spawn in Piazza Vincenzo Spedini facing the 1937 tunnel. */
export const STADIO_TELEPORT_POS: readonly [number, number] = stW(0, -84.0);

/** Center-circle pitch spawn inside Stadio Angelo Massimino. */
export const STADIO_PITCH_TELEPORT_POS: readonly [number, number] = stW(0, 0);

const STADIO_CIFALI_TELEPORT_POS = stW(0, 80.2);

function stPos(lx: number, y: number, lz: number): [number, number, number] {
  const [x, z] = stW(lx, lz);
  return [x, y, z];
}

/** Scenic camera presets for Stadio Angelo Massimino & Street View vantage points. */
export const STADIO_CAMERA_PRESETS: readonly StadioCameraPreset[] = [
  {
    id: 'stadio_massimino',
    name: 'Stadio Angelo Massimino (Cibali)',
    category: 'Stadio & Nord',
    pos: stPos(-42, 72, -135),
    target: stPos(0, 8, 0),
    teleportPos: [STADIO_TELEPORT_POS[0], STADIO_TELEPORT_POS[1]],
  },
  {
    id: 'stadio_campo',
    name: 'Stadio Massimino · Campo di Gioco (Visitabile)',
    category: 'Stadio & Nord',
    pos: stPos(32, 9.5, -18),
    target: stPos(-36, 9.0, 14),
    teleportPos: [STADIO_PITCH_TELEPORT_POS[0], STADIO_PITCH_TELEPORT_POS[1]],
  },
  {
    id: 'stadio_murales_cifali',
    name: 'Stadio Massimino · Murales 50 Volti & Via Cifali',
    category: 'Stadio & Nord',
    pos: stPos(-48, 12.5, 98),
    target: stPos(0, 6.0, 77),
    teleportPos: [STADIO_CIFALI_TELEPORT_POS[0], STADIO_CIFALI_TELEPORT_POS[1]],
  },
  {
    id: 'stadio_piazza_spedini',
    name: 'Stadio Massimino · Ingresso 1937 Piazza Spedini',
    category: 'Stadio & Nord',
    pos: stPos(28, 13.5, -108),
    target: stPos(0, 8.0, -78),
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
  const { lx, lz } = worldToSpecLocal(x, z, STADIO_SPEC);
  const n = STADIO_ENTRANCES.northTunnel;
  if (Math.abs(lx) <= n.halfW && lz >= n.minZ && lz <= n.maxZ) return true;
  const s = STADIO_ENTRANCES.southGate;
  if (Math.abs(lx) <= s.halfW && lz >= s.minZ && lz <= s.maxZ) return true;
  return false;
}

/**
 * Exact ground elevation (Y) within the Stadio Angelo Massimino complex.
 * Returns `null` outside the stadium oval & forecourt so surrounding streets stay untouched.
 */
export function stadioGroundHeight(x: number, z: number, sidewalkY = 0.24): number | null {
  const { lx, lz } = worldToSpecLocal(x, z, STADIO_SPEC);
  const inBowl = isPointInStadion(lx, lz, STADIO_METRICS.straightHalf, STADIO_METRICS.bowlWallOuterR + 1.5);
  const inForecourt = Math.abs(lx) <= 44 && lz >= STADIO_METRICS.piazzaSpediniMinZ && lz <= STADIO_METRICS.piazzaSpediniMaxZ;
  const inCifaliWalk = Math.abs(lx) <= 50 && lz >= STADIO_METRICS.viaCifaliMinZ && lz <= STADIO_METRICS.viaCifaliMaxZ;
  if (!inBowl && !inForecourt && !inCifaliWalk) {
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

  // Sky-blue Mondo athletics running track capsule
  if (isPointInStadion(lx, lz, STADIO_METRICS.straightHalf, STADIO_METRICS.trackOuterR)) {
    return 0.30;
  }

  // Walkable Rossazzurri entrance tunnels
  if (isPointInStadioEntrance(x, z)) {
    return 0.28;
  }

  return sidewalkY;
}

/**
 * High-precision Stadio Angelo Massimino interior/exterior toponymy resolver.
 * Returns `null` outside the stadium bowl and immediate forecourts.
 */
export function stadioLocationName(x: number, z: number): string | null {
  const { lx, lz } = worldToSpecLocal(x, z, STADIO_SPEC);
  const inBowl = isPointInStadion(lx, lz, STADIO_METRICS.straightHalf, STADIO_METRICS.bowlWallOuterR + 2.5);
  const inForecourt = Math.abs(lx) <= 46 && lz >= STADIO_METRICS.piazzaSpediniMinZ - 1 && lz <= STADIO_METRICS.piazzaSpediniMaxZ;
  const inCifaliWalk = Math.abs(lx) <= 52 && lz >= STADIO_METRICS.viaCifaliMinZ && lz <= STADIO_METRICS.viaCifaliMaxZ + 1;
  if (!inBowl && !inForecourt && !inCifaliWalk) {
    return null;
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

  if (lx > STADIO_METRICS.straightHalf) return 'Stadio Angelo Massimino · Curva Nord';
  if (lx < -STADIO_METRICS.straightHalf) {
    return lz > 18
      ? 'Stadio Angelo Massimino · Curva Sud / Settore Ospiti'
      : 'Stadio Angelo Massimino · Curva Sud';
  }
  if (lz < 0) return 'Stadio Angelo Massimino · Tribuna A (Coperta)';
  return 'Stadio Angelo Massimino · Tribuna B';
}

const DISTRICT_GROUND_SPECS: readonly StandaloneStructureSpec[] = [
  STRUCTURE_BY_ID.palaspedini_complesso,
  STRUCTURE_BY_ID.campo_cibalino,
  STRUCTURE_BY_ID.cibalino_south_wing,
  STRUCTURE_BY_ID.campi_nw_soccer,
  STRUCTURE_BY_ID.campi_nw_futsal,
  STRUCTURE_BY_ID.polizia_municipale,
  STRUCTURE_BY_ID.scuola_corridoni,
  STRUCTURE_BY_ID.scuola_de_roberto,
  STRUCTURE_BY_ID.isolato_maratona,
  STRUCTURE_BY_ID.liceo_principe_umberto,
  STRUCTURE_BY_ID.via_chisari_nord,
  STRUCTURE_BY_ID.via_chisari_terrace,
  STRUCTURE_BY_ID.scuola_superiore_catania,
  STRUCTURE_BY_ID.caserma_62_reggimento,
];

function isInSpecLocal(x: number, z: number, spec: StandaloneStructureSpec, margin = 0): boolean {
  const { lx, lz } = worldToSpecLocal(x, z, spec);
  return Math.abs(lx) <= spec.halfW + margin && Math.abs(lz) <= spec.halfD + margin;
}

/**
 * Ground elevation (Y) across all 15 Stadio/Cibali surrounding modular complexes.
 * Returns `null` outside those modules so real OSM streets stay cleanly at street grade.
 */
export function cibaliDistrictGroundHeight(
  x: number,
  z: number,
  sidewalkY = 0.24,
): number | null {
  const spedini = STRUCTURE_BY_ID.piazza_spedini_forecourt;
  if (spedini.worldPolygon && pointInPolygon2D(x, z, spedini.worldPolygon)) {
    return 0.22;
  }

  for (let i = 0; i < DISTRICT_GROUND_SPECS.length; i++) {
    const spec = DISTRICT_GROUND_SPECS[i];
    if (isInSpecLocal(x, z, spec, 0)) {
      if (
        spec.id === 'campo_cibalino' ||
        spec.id === 'campi_nw_soccer' ||
        spec.id === 'campi_nw_futsal'
      ) {
        return 0.28;
      }
      return Math.max(0.22, sidewalkY);
    }
  }
  return null;
}

/**
 * Toponymy resolver for all 15 modular complexes surrounding Stadio Angelo Massimino.
 */
export function cibaliDistrictLocationName(x: number, z: number): string | null {
  for (let i = 0; i < DISTRICT_GROUND_SPECS.length; i++) {
    const spec = DISTRICT_GROUND_SPECS[i];
    if (isInSpecLocal(x, z, spec, 1.0)) {
      return spec.name;
    }
  }
  const spedini = STRUCTURE_BY_ID.piazza_spedini_forecourt;
  if (spedini.worldPolygon && pointInPolygon2D(x, z, spedini.worldPolygon)) {
    return spedini.name;
  }
  return null;
}