import {
  STRUCTURE_BY_ID,
  specLocalToWorld,
  worldToSpecLocal,
  type StandaloneStructureSpec,
} from '../cataniaRegistry';
import {
  METRO_GIOVANNI_XXIII_CENTER,
  PROSERPINA_FOUNTAIN_CENTER,
  VIALE_AFRICA_TELEPORTS,
  vialeAfricaGroundHeight,
  vialeAfricaLocationName,
} from './vialeAfricaLayout';

/**
 * Pure Three.js-free 1:1 spatial layout, ground elevations, walkability predicates,
 * toponymy, and Director camera presets for the 4 high-detail Catania Monument Plazas:
 *  1. Castello Ursino & Piazza Federico di Svevia
 *  2. Teatro Massimo Bellini & Piazza Vincenzo Bellini
 *  3. Porta Garibaldi ("Il Fortino") & Piazza Palestro
 *  4. Stazione Centrale, Piazza Papa Giovanni XXIII (Fontana di Proserpina + Metro) & Le Ciminiere
 *
 * Every coordinate, azimuth (yaw), and footprint scale is derived directly from
 * `STRUCTURE_BY_ID` (1:1 real OSM Catania registry).
 */

export interface MonumentOrigin {
  x: number;
  z: number;
  yaw: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  spec: StandaloneStructureSpec;
}

export interface MonumentCameraPreset {
  id: string;
  name: string;
  shortName: string;
  category: 'Centro' | 'Lungomare' | 'Stadio & Nord' | 'Porto & Sud';
  pos: [number, number, number];
  target: [number, number, number];
  teleportPos: [number, number];
}

const URSINO_SPEC = STRUCTURE_BY_ID.castello_ursino;
const TEATRO_SPEC = STRUCTURE_BY_ID.teatro_massimo;
const PORTA_SPEC = STRUCTURE_BY_ID.porta_garibaldi;
const STAZIONE_SPEC = STRUCTURE_BY_ID.stazione_centrale;
const CIMINIERE_SPEC = STRUCTURE_BY_ID.le_ciminiere;

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function originFromSpec(spec: StandaloneStructureSpec): MonumentOrigin {
  return {
    x: spec.x,
    z: spec.z,
    yaw: spec.yaw,
    scaleX: spec.scaleX,
    scaleY: spec.scaleY,
    scaleZ: spec.scaleZ,
    spec,
  };
}

// Piazza Palestro sits directly west (-30m along local Via Garibaldi -X) of Porta Garibaldi
const PALESTRO_LOCAL_X = -30.0;
const PALESTRO_WORLD = specLocalToWorld(PALESTRO_LOCAL_X, 0, PORTA_SPEC);
const PALESTRO_X = round1(PALESTRO_WORLD.x);
const PALESTRO_Z = round1(PALESTRO_WORLD.z);

const PROSERPINA_LOCAL_X = 0;
const PROSERPINA_LOCAL_Z = -23.8;
const METRO_LOCAL_X = -32.9;
const METRO_LOCAL_Z = -23.3;

export const MONUMENT_ORIGINS = {
  castelloUrsino: originFromSpec(URSINO_SPEC),
  teatroMassimo: originFromSpec(TEATRO_SPEC),
  portaGaribaldi: originFromSpec(PORTA_SPEC),
  piazzaPalestro: {
    x: PALESTRO_X,
    z: PALESTRO_Z,
    yaw: PORTA_SPEC.yaw,
    scaleX: PORTA_SPEC.scaleX,
    scaleY: PORTA_SPEC.scaleY,
    scaleZ: PORTA_SPEC.scaleZ,
    spec: PORTA_SPEC,
  } as MonumentOrigin,
  stazioneCentrale: originFromSpec(STAZIONE_SPEC),
  leCiminiere: originFromSpec(CIMINIERE_SPEC),
} as const;

export const MONUMENT_METRICS = {
  ursino: {
    plazaHalfW: 29.0,
    plazaHalfD: 29.0,
    moatHalf: 19.6,
    keepHalf: 13.4,
    courtyardHalf: 9.6,
    bridgeHalfW: 3.2,
    bridgeMinZ: -20.2,
    bridgeMaxZ: -9.4,
    plazaY: 0.16,
    moatY: -0.42,
    bridgeY: 0.36,
    courtyardY: 0.38,
  },
  teatro: {
    plazaHalfW: 32.5,
    plazaHalfD: 28.5,
    plazaY: 0.16,
    plinthY: 0.72,
    stepMinZ: 15.2,
    stepMaxZ: 20.4,
    stepHalfW: 15.6,
  },
  portaGaribaldi: {
    archHalfWidth: 4.8, // 9.6m wide open central triumphal arch for vehicles & pedestrians
    archClearHeight: 8.4,
    archDepth: 5.4,
    wingSpan: 11.4, // total half-width of the monument (left & right zebra wings)
    palestroLocalCenterX: PALESTRO_LOCAL_X,
    palestroGardenCenterX: PALESTRO_X,
    palestroGardenCenterZ: PALESTRO_Z,
  },
  stazione: {
    apronHalfW: 140.0,
    apronHalfD: 55.0,
    // Centerpiece Fontana del Ratto di Proserpina in Piazza Papa Giovanni XXIII (1:1 world coordinates)
    proserpinaLocalX: PROSERPINA_LOCAL_X,
    proserpinaLocalZ: PROSERPINA_LOCAL_Z,
    proserpinaWorldX: PROSERPINA_FOUNTAIN_CENTER.x,
    proserpinaWorldZ: PROSERPINA_FOUNTAIN_CENTER.z,
    proserpinaOuterR: PROSERPINA_FOUNTAIN_CENTER.outerRadius,
    // Undulating Metro Catania Giovanni XXIII wave canopy on north landscaped plaza (1:1 world coordinates)
    metroLocalX: METRO_LOCAL_X,
    metroLocalZ: METRO_LOCAL_Z,
    metroWorldX: METRO_GIOVANNI_XXIII_CENTER.x,
    metroWorldZ: METRO_GIOVANNI_XXIII_CENTER.z,
    plazaY: 0.16,
    platformY: 0.42,
  },
  ciminiere: {
    apronHalfW: 127.5,
    apronHalfD: 87.5,
    plazaY: 0.16,
  },
} as const;

/** Transform world (x, z) into native unscaled local coordinates of a monument spec (pos + yaw + scale). */
export function toMonumentLocal(x: number, z: number, origin: MonumentOrigin): { lx: number; lz: number } {
  return worldToSpecLocal(x, z, origin.spec);
}

/** True if (x, z) is inside the walkable inner Swabian courtyard or north stone bridge of Castello Ursino. */
export function isPointInUrsinoCourtyard(x: number, z: number): boolean {
  const { lx, lz } = toMonumentLocal(x, z, MONUMENT_ORIGINS.castelloUrsino);
  const m = MONUMENT_METRICS.ursino;
  const inCourt = Math.abs(lx) <= m.courtyardHalf && Math.abs(lz) <= m.courtyardHalf;
  const inBridge =
    Math.abs(lx) <= m.bridgeHalfW && lz >= m.bridgeMinZ && lz <= m.bridgeMaxZ;
  return inCourt || inBridge;
}

/** True if (x, z) passes cleanly inside the open central triumphal arch of Porta Garibaldi. */
export function isPointInPortaGaribaldiArch(x: number, z: number): boolean {
  const { lx, lz } = toMonumentLocal(x, z, MONUMENT_ORIGINS.portaGaribaldi);
  const m = MONUMENT_METRICS.portaGaribaldi;
  return Math.abs(lx) <= m.archDepth * 0.75 && Math.abs(lz) <= m.archHalfWidth - 0.35;
}

/**
 * High-precision ground elevation resolver for all 4 Monument Plazas.
 * Returns `null` outside the 4 bespoke monument footprints so Hero Corridors & roads stay intact.
 */
export function monumentsGroundHeight(x: number, z: number, _sidewalk = 0.24): number | null {
  // 1. Castello Ursino & Piazza Federico di Svevia
  {
    const { lx, lz } = toMonumentLocal(x, z, MONUMENT_ORIGINS.castelloUrsino);
    const m = MONUMENT_METRICS.ursino;
    if (Math.abs(lx) <= m.plazaHalfW && Math.abs(lz) <= m.plazaHalfD) {
      if (Math.abs(lx) <= m.bridgeHalfW && lz >= m.bridgeMinZ && lz <= m.bridgeMaxZ) {
        if (lz < -17.5) {
          const t = Math.max(0, Math.min(1, (-17.5 - lz) / (m.bridgeMinZ * -1 - 17.5)));
          return m.bridgeY * (1 - t) + m.plazaY * t;
        }
        return m.bridgeY;
      }
      if (Math.abs(lx) <= m.courtyardHalf && Math.abs(lz) <= m.courtyardHalf) {
        return m.courtyardY;
      }
      if (Math.abs(lx) <= m.keepHalf && Math.abs(lz) <= m.keepHalf) {
        return m.courtyardY;
      }
      if (Math.abs(lx) <= m.moatHalf && Math.abs(lz) <= m.moatHalf) {
        return m.moatY;
      }
      return m.plazaY;
    }
  }

  // 2. Teatro Massimo Bellini & Piazza Vincenzo Bellini
  {
    const { lx, lz } = toMonumentLocal(x, z, MONUMENT_ORIGINS.teatroMassimo);
    const m = MONUMENT_METRICS.teatro;
    if (Math.abs(lx) <= m.plazaHalfW && Math.abs(lz) <= m.plazaHalfD) {
      if (Math.abs(lx) <= m.stepHalfW && lz >= m.stepMinZ && lz <= m.stepMaxZ) {
        const t = Math.max(0, Math.min(1, (m.stepMaxZ - lz) / (m.stepMaxZ - m.stepMinZ)));
        return m.plazaY + (m.plinthY - m.plazaY) * t;
      }
      if (Math.abs(lx) <= 18.5 && lz >= -19.5 && lz <= m.stepMinZ) {
        return m.plinthY;
      }
      return m.plazaY;
    }
  }

  // 3. Porta Garibaldi ("Il Fortino") & Piazza Palestro
  {
    const { lx, lz } = toMonumentLocal(x, z, MONUMENT_ORIGINS.portaGaribaldi);
    const m = MONUMENT_METRICS.portaGaribaldi;
    if (Math.abs(lx) <= 9.5 && Math.abs(lz) <= m.archHalfWidth) {
      return 0.066;
    }
    if (Math.abs(lx) <= 5.5 && Math.abs(lz) > m.archHalfWidth && Math.abs(lz) <= m.wingSpan + 2.2) {
      return 0.22;
    }
    if (
      Math.abs(lx - m.palestroLocalCenterX) <= 16.0 &&
      Math.abs(lz) >= 6.4 &&
      Math.abs(lz) <= 18.5
    ) {
      return 0.24;
    }
  }

  // 4. Eastern Coastal Corridor: Stazione Centrale, Piazza Papa Giovanni XXIII, Metro, Le Ciminiere & Viale Africa (1:1)
  const vialeAfricaY = vialeAfricaGroundHeight(x, z);
  if (vialeAfricaY !== null) return vialeAfricaY;

  return null;
}

/** Toponymy resolver for the 4 high-detail 1:1 Monument Plazas. */
export function monumentsLocationName(x: number, z: number): string | null {
  // 1. Castello Ursino
  {
    const { lx, lz } = toMonumentLocal(x, z, MONUMENT_ORIGINS.castelloUrsino);
    const m = MONUMENT_METRICS.ursino;
    if (Math.abs(lx) <= m.courtyardHalf && Math.abs(lz) <= m.courtyardHalf) {
      return 'Castello Ursino · Corte Interna';
    }
    if (Math.abs(lx) <= m.bridgeHalfW && lz >= m.bridgeMinZ && lz <= m.bridgeMaxZ) {
      return 'Castello Ursino · Ponte Nord';
    }
    if (Math.abs(lx) <= m.plazaHalfW + 3 && Math.abs(lz) <= m.plazaHalfD + 3) {
      return 'Piazza Federico di Svevia · Castello Ursino';
    }
  }

  // 2. Teatro Massimo Bellini
  {
    const { lx, lz } = toMonumentLocal(x, z, MONUMENT_ORIGINS.teatroMassimo);
    const m = MONUMENT_METRICS.teatro;
    if (Math.abs(lx) <= 18 && lz >= -19 && lz <= 20) {
      return 'Teatro Massimo Bellini';
    }
    if (Math.abs(lx) <= m.plazaHalfW + 3 && Math.abs(lz) <= m.plazaHalfD + 3) {
      return 'Piazza Vincenzo Bellini · Teatro Massimo';
    }
  }

  // 3. Porta Garibaldi ("Il Fortino") & Piazza Palestro
  {
    const { lx, lz } = toMonumentLocal(x, z, MONUMENT_ORIGINS.portaGaribaldi);
    if (Math.abs(lx) <= 9.5 && Math.abs(lz) <= 14.5) {
      return 'Porta Garibaldi (Il Fortino)';
    }
    if (Math.hypot(x - PALESTRO_X, z - PALESTRO_Z) <= 30.0) {
      return 'Piazza Palestro · Il Fortino';
    }
  }

  // 4. Eastern Coastal Corridor (Stazione Centrale, Proserpina, Metro Giovanni XXIII, Le Ciminiere, Zō, Sbarco, Viale Africa)
  const vialeAfricaName = vialeAfricaLocationName(x, z);
  if (vialeAfricaName) return vialeAfricaName;

  return null;
}

function monPt(spec: StandaloneStructureSpec, lx: number, lz: number): [number, number] {
  const p = specLocalToWorld(lx, lz, spec);
  return [round1(p.x), round1(p.z)];
}

function monPos(spec: StandaloneStructureSpec, lx: number, y: number, lz: number): [number, number, number] {
  const [x, z] = monPt(spec, lx, lz);
  return [x, y, z];
}

/** Curated Director camera & safe teleport presets for all 4 Monument Plazas (5 views). */
export const MONUMENT_CAMERA_PRESETS: readonly MonumentCameraPreset[] = [
  {
    id: 'castello_ursino',
    name: 'Castello Ursino & P. Svevia',
    shortName: 'C. Ursino',
    category: 'Porto & Sud',
    pos: monPos(URSINO_SPEC, -32, 22, -52),
    target: monPos(URSINO_SPEC, 0, 8.5, 0),
    teleportPos: monPt(URSINO_SPEC, 0, -24.5),
  },
  {
    id: 'teatro_massimo',
    name: 'Teatro Massimo & P. Bellini',
    shortName: 'T. Massimo',
    category: 'Centro',
    pos: monPos(TEATRO_SPEC, 30, 21, 56),
    target: monPos(TEATRO_SPEC, 0, 11.5, 2),
    teleportPos: monPt(TEATRO_SPEC, 0, 25.5),
  },
  {
    id: 'porta_garibaldi',
    name: 'Porta Garibaldi & P. Palestro',
    shortName: 'Il Fortino',
    category: 'Centro',
    pos: monPos(PORTA_SPEC, 34, 13.5, 12),
    target: monPos(PORTA_SPEC, -4, 8.2, 0),
    teleportPos: monPt(PORTA_SPEC, 14, 0),
  },
  {
    id: 'stazione_centrale',
    name: 'Stazione Centrale & Proserpina',
    shortName: 'Stazione',
    category: 'Centro',
    pos: [1045.0, 28.0, -598.0],
    target: [1142.0, 8.5, -514.0],
    teleportPos: [VIALE_AFRICA_TELEPORTS.stazioneCentrale.x, VIALE_AFRICA_TELEPORTS.stazioneCentrale.z],
  },
  {
    id: 'le_ciminiere',
    name: 'Le Ciminiere · Viale Africa',
    shortName: 'Ciminiere',
    category: 'Lungomare',
    pos: [1202.0, 42.0, -792.0],
    target: [1372.0, 16.0, -808.0],
    teleportPos: [VIALE_AFRICA_TELEPORTS.leCiminiere.x, VIALE_AFRICA_TELEPORTS.leCiminiere.z],
  },
] as const;
