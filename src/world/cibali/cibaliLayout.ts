import type { StreetPolyline } from '../streetPolylines';
import type { VehicleType } from '../../config';
import { STADIO_METRICS, STADIO_ORIGIN } from '../stadio/stadioLayout';
import { STRUCTURE_BY_ID } from '../cataniaRegistry';
import { latLonToWorld } from '../geoProjection';

/**
 * Pure Three.js-free 1:1 Pure Geographic North geospatial metadata for Quartiere Cibali (Catania).
 *
 * The legacy synthetic orthogonal `CIBALI_POLYLINES` street grid has been retired so 100% real
 * OpenStreetMap roads and 15 standalone modular complexes (Stadio Massimino, Campo Cibalino,
 * PalaSpedini, Campi NW, Piazza Spedini, Polizia Municipale, Scuole, Liceo Principe Umberto,
 * Via Chisari, Scuola Superiore di Catania, Caserma 62° Reggimento) provide exact 1:1 fidelity.
 */

export interface CibaliBuildingLot {
  x: number;
  z: number;
  w: number;
  d: number;
  floors: number;
  rotY?: number;
  paletteIndex: number;
  hasShops?: boolean;
  shopLabel?: string;
}

export interface CibaliCameraPreset {
  id: string;
  name: string;
  shortName: string;
  category: 'Stadio & Nord';
  pos: [number, number, number];
  target: [number, number, number];
  teleportPos: [number, number];
}

export interface CibaliParkedVehicle {
  x: number;
  z: number;
  heading: number;
  type: VehicleType;
}

export interface CibaliPedestrianLoop {
  waypoints: readonly (readonly [number, number])[];
  count: number;
}

function geoPt(lat: number, lon: number): [number, number] {
  const p = latLonToWorld(lat, lon);
  return [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10];
}

function r1(v: number): number {
  return Math.round(v * 10) / 10;
}

// Authoritative 1:1 Stadio Angelo Massimino center & real OSM Metro/Bonadies coordinates
const SX = STADIO_ORIGIN.x;
const SZ = STADIO_ORIGIN.z;
const METRO_CIBALI_PT = geoPt(37.51935, 15.0695);
const PIAZZA_BONADIES_PT = geoPt(37.5159, 15.06725);
const SPEDINI_SPEC = STRUCTURE_BY_ID.piazza_spedini_forecourt;
const CIFALI_SPEC = STRUCTURE_BY_ID.stadio_massimino;

/** Key neighborhood landmarks in Quartiere Cibali calibrated to exact 1:1 positions around Stadio Massimino. */
export const CIBALI_LANDMARKS = {
  metroCibali: {
    name: 'Stazione Metro Cibali (FCE) · Via Cibele',
    x: METRO_CIBALI_PT[0],
    z: METRO_CIBALI_PT[1],
    w: 18,
    d: 14,
  },
  piazzaBonadies: {
    name: 'Piazza Bonadies · Cibali',
    x: PIAZZA_BONADIES_PT[0],
    z: PIAZZA_BONADIES_PT[1],
    w: 28,
    d: 26,
  },
  piazzaSpediniHub: {
    name: 'Piazza Vincenzo Spedini · Stadio Angelo Massimino',
    x: SPEDINI_SPEC.x,
    z: SPEDINI_SPEC.z,
  },
  viaCifaliStadio: {
    name: 'Via Cifali · Stadio Angelo Massimino',
    x: r1(CIFALI_SPEC.x + 62),
    z: r1(CIFALI_SPEC.z - 54),
  },
} as const;

/** Retired synthetic Cibali street grid — real OSM roads carry all traffic & 2D map geometry. */
export const CIBALI_POLYLINES: readonly StreetPolyline[] = [];

export const CIBALI_BOUNDS = {
  minX: Math.floor(SX - 320),
  maxX: Math.ceil(SX + 520),
  minZ: Math.floor(SZ - 420),
  maxZ: Math.ceil(SZ + 310),
} as const;

/** Retired broad Cibali exclusion box; per-module standalone masks keep all real OSM roads & outer blocks open. */
export const CIBALI_EXCLUSION_BOXES: readonly {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}[] = [];

/** Always false now that real OSM streets render directly across Quartiere Cibali. */
export function isPointOnCibaliRoad(_x: number, _z: number, _margin = 0): boolean {
  return false;
}

/** Synthetic Cibali building grid retired in favor of modular 1:1 complexes + streamed OSM buildings. */
export const CIBALI_BUILDINGS: readonly CibaliBuildingLot[] = [];

const cibalinoSpec = STRUCTURE_BY_ID.campo_cibalino;
const palaSpec = STRUCTURE_BY_ID.palaspedini_complesso;
const poliziaSpec = STRUCTURE_BY_ID.polizia_municipale;
const liceoSpec = STRUCTURE_BY_ID.liceo_principe_umberto;
const casermaSpec = STRUCTURE_BY_ID.caserma_62_reggimento;

/** Camera & fast-travel presets for Quartiere Cibali & all surrounding Stadio complexes. */
export const CIBALI_CAMERA_PRESETS: readonly CibaliCameraPreset[] = [
  {
    id: 'cibali_metro',
    name: 'Quartiere Cibali · Metro Cibali & Via Cibele',
    shortName: 'Metro Cibali',
    category: 'Stadio & Nord',
    pos: [r1(METRO_CIBALI_PT[0] - 48), 24, r1(METRO_CIBALI_PT[1] + 54)],
    target: [METRO_CIBALI_PT[0], 5, METRO_CIBALI_PT[1]],
    teleportPos: [METRO_CIBALI_PT[0], METRO_CIBALI_PT[1]],
  },
  {
    id: 'cibali_piazza_bonadies',
    name: 'Piazza Bonadies · Via Cifali Ovest',
    shortName: 'P. Bonadies',
    category: 'Stadio & Nord',
    pos: [r1(PIAZZA_BONADIES_PT[0] - 44), 22, r1(PIAZZA_BONADIES_PT[1] + 38)],
    target: [PIAZZA_BONADIES_PT[0], 4, PIAZZA_BONADIES_PT[1]],
    teleportPos: [PIAZZA_BONADIES_PT[0], PIAZZA_BONADIES_PT[1]],
  },
  {
    id: 'cibali_campo_cibalino',
    name: 'Campo Sportivo Cibalino & PalaSpedini',
    shortName: 'Cibalino / Pala',
    category: 'Stadio & Nord',
    pos: [r1(palaSpec.x - 58), 44, r1(palaSpec.z + 72)],
    target: [cibalinoSpec.x, 4, cibalinoSpec.z],
    teleportPos: [r1((palaSpec.x + cibalinoSpec.x) * 0.5), r1((palaSpec.z + cibalinoSpec.z) * 0.5 - 48)],
  },
  {
    id: 'cibali_polizia_spedini',
    name: 'Piazza Spedini · Comando Polizia Municipale',
    shortName: 'Polizia Spedini',
    category: 'Stadio & Nord',
    pos: [r1(SPEDINI_SPEC.x - 36), 28, r1(SPEDINI_SPEC.z - 64)],
    target: [poliziaSpec.x, 6, poliziaSpec.z],
    teleportPos: [SPEDINI_SPEC.x, SPEDINI_SPEC.z],
  },
  {
    id: 'cibali_liceo_umberto',
    name: 'Liceo Scientifico Principe Umberto · Largo Raciti',
    shortName: 'Liceo Umberto',
    category: 'Stadio & Nord',
    pos: [r1(liceoSpec.x - 66), 36, r1(liceoSpec.z - 68)],
    target: [liceoSpec.x, 8, liceoSpec.z],
    teleportPos: [r1(liceoSpec.x - 38), r1(liceoSpec.z - 28)],
  },
  {
    id: 'cibali_caserma_62',
    name: 'Caserma 62° Reggimento Fanteria Sicilia',
    shortName: 'Caserma 62°',
    category: 'Stadio & Nord',
    pos: [r1(casermaSpec.x - 135), 74, r1(casermaSpec.z + 125)],
    target: [casermaSpec.x, 8, casermaSpec.z],
    teleportPos: [r1(casermaSpec.x - 42), r1(casermaSpec.z + 126)],
  },
] as const;

/** Parked vehicles outside building/sports footprints (open street/plaza shoulders only). */
export const CIBALI_PARKED_VEHICLES: readonly CibaliParkedVehicle[] = [
  { x: r1(SPEDINI_SPEC.x - 4), z: r1(SPEDINI_SPEC.z - 18), heading: 0.27, type: 'bus' },
  { x: r1(SPEDINI_SPEC.x + 8), z: r1(SPEDINI_SPEC.z + 18), heading: 0.27, type: 'taxi' },
  { x: r1(METRO_CIBALI_PT[0] + 4), z: r1(METRO_CIBALI_PT[1] + 6), heading: 0, type: 'scooter' },
];

/** Lively pedestrian loops strolling Piazza Spedini promenade & Via Cifali. */
export const CIBALI_PEDESTRIAN_LOOPS: readonly CibaliPedestrianLoop[] = [
  {
    waypoints: [
      [r1(SPEDINI_SPEC.x - 12), r1(SPEDINI_SPEC.z - 42)],
      [r1(SPEDINI_SPEC.x + 12), r1(SPEDINI_SPEC.z + 42)],
      [r1(SPEDINI_SPEC.x - 2), r1(SPEDINI_SPEC.z + 42)],
      [r1(SPEDINI_SPEC.x - 18), r1(SPEDINI_SPEC.z - 42)],
    ],
    count: 6,
  },
  {
    waypoints: [
      [r1(SX + 28), r1(SZ - 88)],
      [r1(SX + 82), r1(SZ - 32)],
      [r1(SX + 90), r1(SZ - 26)],
      [r1(SX + 36), r1(SZ - 82)],
    ],
    count: 6,
  },
] as const;

/** Keep only Metro Cibali & Piazza Bonadies pads here; all 15 modular complexes + OSM roads resolve elsewhere. */
export function cibaliGroundHeight(x: number, z: number, sidewalkY = 0.24): number | null {
  if (
    x < CIBALI_BOUNDS.minX ||
    x > CIBALI_BOUNDS.maxX ||
    z < CIBALI_BOUNDS.minZ ||
    z > CIBALI_BOUNDS.maxZ
  ) {
    return null;
  }
  const pb = CIBALI_LANDMARKS.piazzaBonadies;
  if (Math.abs(x - pb.x) <= pb.w * 0.5 && Math.abs(z - pb.z) <= pb.d * 0.5) {
    return sidewalkY;
  }
  const mc = CIBALI_LANDMARKS.metroCibali;
  if (Math.abs(x - mc.x) <= mc.w * 0.5 + 4 && Math.abs(z - mc.z) <= mc.d * 0.5 + 4) {
    return sidewalkY;
  }
  return null;
}

/** High-precision Cibali fallback toponymy after Stadio, Cibali Modules, and real OSM streets. */
export function cibaliLocationName(x: number, z: number): string | null {
  const mc = CIBALI_LANDMARKS.metroCibali;
  if (Math.abs(x - mc.x) <= mc.w * 0.5 + 9 && Math.abs(z - mc.z) <= mc.d * 0.5 + 9) {
    return mc.name;
  }
  const pb = CIBALI_LANDMARKS.piazzaBonadies;
  if (Math.abs(x - pb.x) <= pb.w * 0.5 + 6 && Math.abs(z - pb.z) <= pb.d * 0.5 + 6) {
    return pb.name;
  }
  void STADIO_METRICS;
  return null;
}
