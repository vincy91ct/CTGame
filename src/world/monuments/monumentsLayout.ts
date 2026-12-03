import {
  STRUCTURE_BY_ID,
  specLocalToWorld,
  worldToSpecLocal,
  type StandaloneStructureSpec,
} from '../cataniaRegistry';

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
const PROSERPINA_WORLD = specLocalToWorld(PROSERPINA_LOCAL_X, PROSERPINA_LOCAL_Z, STAZIONE_SPEC);

const METRO_LOCAL_X = -32.9;
const METRO_LOCAL_Z = -23.3;
const METRO_WORLD = specLocalToWorld(METRO_LOCAL_X, METRO_LOCAL_Z, STAZIONE_SPEC);

const STAZIONE_JUNC_WORLD = specLocalToWorld(-13.9, -31.3, STAZIONE_SPEC);
const STAZIONE_JUNC_X = round1(STAZIONE_JUNC_WORLD.x);
const STAZIONE_JUNC_Z = round1(STAZIONE_JUNC_WORLD.z);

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
    apronHalfW: 52.0,
    apronHalfD: 33.0,
    // Centerpiece Fontana del Ratto di Proserpina in Piazza Papa Giovanni XXIII (north of station facade)
    proserpinaLocalX: PROSERPINA_LOCAL_X,
    proserpinaLocalZ: PROSERPINA_LOCAL_Z,
    proserpinaWorldX: round1(PROSERPINA_WORLD.x),
    proserpinaWorldZ: round1(PROSERPINA_WORLD.z),
    proserpinaOuterR: 7.4,
    // Undulating Metro Catania Stazione Centrale wave canopies on west side of forecourt
    metroLocalX: METRO_LOCAL_X,
    metroLocalZ: METRO_LOCAL_Z,
    metroWorldX: round1(METRO_WORLD.x),
    metroWorldZ: round1(METRO_WORLD.z),
    plazaY: 0.16,
    platformY: 0.48,
  },
  ciminiere: {
    apronHalfW: 44.0,
    apronHalfD: 32.0,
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

  // 4A. Stazione Centrale & Piazza Papa Giovanni XXIII
  {
    const { lx, lz } = toMonumentLocal(x, z, MONUMENT_ORIGINS.stazioneCentrale);
    const m = MONUMENT_METRICS.stazione;
    if (Math.abs(lx) <= m.apronHalfW && Math.abs(lz) <= m.apronHalfD) {
      const dJunc = Math.hypot(x - STAZIONE_JUNC_X, z - STAZIONE_JUNC_Z);
      if (dJunc <= 10.5) return null;

      const dPro = Math.hypot(x - m.proserpinaWorldX, z - m.proserpinaWorldZ);
      if (dPro <= m.proserpinaOuterR) {
        return 0.46;
      }
      if (lz >= 4.0 && lz <= 25.0 && Math.abs(lx) <= 44.0) {
        return m.platformY;
      }
      if (lz >= -18.5 && lz <= -14.5 && Math.abs(lx) <= 22.0) {
        const t = Math.max(0, Math.min(1, (lz - -18.5) / 4.0));
        return m.plazaY + (m.platformY - m.plazaY) * t;
      }
      return m.plazaY;
    }
  }

  // 4B. Le Ciminiere (Viale Africa)
  {
    const { lx, lz } = toMonumentLocal(x, z, MONUMENT_ORIGINS.leCiminiere);
    const m = MONUMENT_METRICS.ciminiere;
    if (Math.abs(lx) <= m.apronHalfW && Math.abs(lz) <= m.apronHalfD) {
      return m.plazaY;
    }
  }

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

  // 4A. Stazione Centrale, Fontana del Ratto di Proserpina & Metro Stazione Centrale
  {
    const m = MONUMENT_METRICS.stazione;
    if (Math.hypot(x - m.proserpinaWorldX, z - m.proserpinaWorldZ) <= m.proserpinaOuterR + 4.5) {
      return 'Fontana del Ratto di Proserpina · Piazza Papa Giovanni XXIII';
    }
    if (Math.hypot(x - m.metroWorldX, z - m.metroWorldZ) <= 13.5) {
      return 'Metro Catania · Stazione Centrale';
    }
    const { lx, lz } = toMonumentLocal(x, z, MONUMENT_ORIGINS.stazioneCentrale);
    if (Math.abs(lx) <= m.apronHalfW + 4 && Math.abs(lz) <= m.apronHalfD + 4) {
      return lz < -16 ? 'Piazza Papa Giovanni XXIII · Stazione Centrale' : 'Stazione Centrale di Catania';
    }
  }

  // 4B. Le Ciminiere
  {
    const { lx, lz } = toMonumentLocal(x, z, MONUMENT_ORIGINS.leCiminiere);
    const m = MONUMENT_METRICS.ciminiere;
    if (Math.abs(lx) <= m.apronHalfW + 4 && Math.abs(lz) <= m.apronHalfD + 4) {
      return 'Le Ciminiere · Viale Africa';
    }
  }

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
    pos: monPos(STAZIONE_SPEC, -46, 22, -64),
    target: monPos(STAZIONE_SPEC, -6, 6.5, -14),
    teleportPos: monPt(STAZIONE_SPEC, -16, -28),
  },
  {
    id: 'le_ciminiere',
    name: 'Le Ciminiere · Viale Africa',
    shortName: 'Ciminiere',
    category: 'Lungomare',
    pos: monPos(CIMINIERE_SPEC, -74, 27, 44),
    target: monPos(CIMINIERE_SPEC, 2, 14, -4),
    teleportPos: monPt(CIMINIERE_SPEC, -42, 4),
  },
] as const;
