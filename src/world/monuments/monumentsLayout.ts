import { LANDMARK_BY_ID } from '../cataniaMasks';

/**
 * Pure Three.js-free spatial layout, ground elevations, walkability predicates,
 * toponymy, and Director camera presets for the 4 high-detail Catania Monument Plazas:
 *  1. Castello Ursino & Piazza Federico di Svevia
 *  2. Teatro Massimo Bellini & Piazza Vincenzo Bellini
 *  3. Porta Garibaldi ("Il Fortino") & Piazza Palestro
 *  4. Stazione Centrale, Piazza Papa Giovanni XXIII (Fontana di Proserpina + Metro) & Le Ciminiere
 */

export interface MonumentOrigin {
  x: number;
  z: number;
  yaw: number;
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

const URSINO_LM = LANDMARK_BY_ID.castello_ursino;
const TEATRO_LM = LANDMARK_BY_ID.teatro_massimo;
const STAZIONE_LM = LANDMARK_BY_ID.stazione_centrale;
const CIMINIERE_LM = LANDMARK_BY_ID.le_ciminiere;

// Porta Garibaldi stands right on Via Giuseppe Garibaldi entering Piazza Palestro from the east
// Road segment PT_GARIBALDI_MID [-260.9, -81.6] -> PT_PALESTRO [-409.6, -73.1] has slope atan2(8.5, -148.7)
const PORTA_GARIBALDI_X = -393.0;
const PORTA_GARIBALDI_Z = -74.05;
const PORTA_GARIBALDI_YAW = 0.057; // slight tilt matching Via Garibaldi centerline

export const MONUMENT_ORIGINS = {
  castelloUrsino: { x: URSINO_LM.x, z: URSINO_LM.z, yaw: 0 } as MonumentOrigin,
  teatroMassimo: { x: TEATRO_LM.x, z: TEATRO_LM.z, yaw: 0 } as MonumentOrigin,
  portaGaribaldi: { x: PORTA_GARIBALDI_X, z: PORTA_GARIBALDI_Z, yaw: PORTA_GARIBALDI_YAW } as MonumentOrigin,
  piazzaPalestro: { x: -424.0, z: -74.0, yaw: 0 } as MonumentOrigin,
  stazioneCentrale: { x: STAZIONE_LM.x, z: STAZIONE_LM.z, yaw: 0 } as MonumentOrigin,
  leCiminiere: { x: CIMINIERE_LM.x, z: CIMINIERE_LM.z, yaw: 0 } as MonumentOrigin,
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
    palestroGardenCenterX: -434.0,
    palestroGardenCenterZ: -74.0,
  },
  stazione: {
    apronHalfW: 52.0,
    apronHalfD: 33.0,
    // Centerpiece Fontana del Ratto di Proserpina in Piazza Papa Giovanni XXIII (north of station facade)
    proserpinaWorldX: 548.9,
    proserpinaWorldZ: -242.5,
    proserpinaOuterR: 7.4,
    // Undulating Metro Catania Stazione Centrale wave canopies on west side of forecourt
    metroWorldX: 516.0,
    metroWorldZ: -242.0,
    plazaY: 0.16,
    platformY: 0.48,
  },
  ciminiere: {
    apronHalfW: 44.0,
    apronHalfD: 32.0,
    plazaY: 0.16,
  },
} as const;

/** Rotate world (x, z) into local coordinates of an origin with yaw. */
export function toMonumentLocal(x: number, z: number, origin: MonumentOrigin): { lx: number; lz: number } {
  const dx = x - origin.x;
  const dz = z - origin.z;
  if (Math.abs(origin.yaw) < 1e-6) return { lx: dx, lz: dz };
  const c = Math.cos(-origin.yaw);
  const s = Math.sin(-origin.yaw);
  return {
    lx: dx * c - dz * s,
    lz: dx * s + dz * c,
  };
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
  // Via Garibaldi passes along local X (East-West); the arch spans along local Z (North-South)
  return Math.abs(lx) <= m.archDepth * 0.75 && Math.abs(lz) <= m.archHalfWidth - 0.35;
}

/**
 * High-precision ground elevation resolver for all 4 Monument Plazas.
 * Returns `null` outside the 4 bespoke monument footprints so Hero Zones & roads stay intact.
 */
export function monumentsGroundHeight(x: number, z: number, _sidewalk = 0.24): number | null {
  // 1. Castello Ursino & Piazza Federico di Svevia
  {
    const { lx, lz } = toMonumentLocal(x, z, MONUMENT_ORIGINS.castelloUrsino);
    const m = MONUMENT_METRICS.ursino;
    if (Math.abs(lx) <= m.plazaHalfW && Math.abs(lz) <= m.plazaHalfD) {
      // North stone drawbridge & portal threshold
      if (Math.abs(lx) <= m.bridgeHalfW && lz >= m.bridgeMinZ && lz <= m.bridgeMaxZ) {
        if (lz < -17.5) {
          const t = Math.max(0, Math.min(1, (-17.5 - lz) / (m.bridgeMinZ * -1 - 17.5)));
          return m.bridgeY * (1 - t) + m.plazaY * t;
        }
        return m.bridgeY;
      }
      // Walkable inner Swabian courtyard
      if (Math.abs(lx) <= m.courtyardHalf && Math.abs(lz) <= m.courtyardHalf) {
        return m.courtyardY;
      }
      // Keep base walls
      if (Math.abs(lx) <= m.keepHalf && Math.abs(lz) <= m.keepHalf) {
        return m.courtyardY;
      }
      // Sunken lava moat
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
      // Grand stepped carriage portico & entrance staircase on south facade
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
    // Keep the central arch & Via Garibaldi road strip strictly at road asphalt height (0.066)
    if (Math.abs(lx) <= 9.5 && Math.abs(lz) <= m.archHalfWidth) {
      return 0.066;
    }
    // Side stone plinth aprons immediately beside the triumphal arch piers
    if (Math.abs(lx) <= 5.5 && Math.abs(lz) > m.archHalfWidth && Math.abs(lz) <= m.wingSpan + 2.2) {
      return 0.22;
    }
    // Piazza Palestro landscaped side garden beds (North & South of Via Palermo, west of Via Plebiscito)
    const dxG = x - m.palestroGardenCenterX;
    const dzG = z - m.palestroGardenCenterZ;
    if (Math.abs(dxG) <= 16.0 && Math.abs(dzG) >= 6.4 && Math.abs(dzG) <= 18.5) {
      return 0.24;
    }
  }

  // 4A. Stazione Centrale & Piazza Papa Giovanni XXIII
  {
    const { lx, lz } = toMonumentLocal(x, z, MONUMENT_ORIGINS.stazioneCentrale);
    const m = MONUMENT_METRICS.stazione;
    if (Math.abs(lx) <= m.apronHalfW && Math.abs(lz) <= m.apronHalfD) {
      // Keep north-west Piazza Giovanni XXIII road ring cleanly drivable
      const dJunc = Math.hypot(x - 535.0, z - -250.0);
      if (dJunc <= 10.5) return null;

      // Fontana del Ratto di Proserpina basin rim
      const dPro = Math.hypot(x - m.proserpinaWorldX, z - m.proserpinaWorldZ);
      if (dPro <= m.proserpinaOuterR) {
        return 0.46;
      }
      // Rear railway platforms (south side of terminal)
      if (lz >= 4.0 && lz <= 25.0 && Math.abs(lx) <= 44.0) {
        return m.platformY;
      }
      // Station entrance steps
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

/**
 * Toponymy resolver for the 4 high-detail Monument Plazas.
 * Returns `null` outside the bespoke monument areas so other sectors remain untouched.
 */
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
    if (Math.hypot(x - -424.0, z - -74.0) <= 30.0) {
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

/**
 * Curated Director camera & safe teleport presets for all 4 Monument Plazas (5 views).
 */
export const MONUMENT_CAMERA_PRESETS: readonly MonumentCameraPreset[] = [
  {
    id: 'castello_ursino',
    name: 'Castello Ursino & P. Svevia',
    shortName: 'C. Ursino',
    category: 'Porto & Sud',
    pos: [URSINO_LM.x - 32, 22, URSINO_LM.z - 52],
    target: [URSINO_LM.x, 8.5, URSINO_LM.z],
    teleportPos: [URSINO_LM.x, URSINO_LM.z - 24.5],
  },
  {
    id: 'teatro_massimo',
    name: 'Teatro Massimo & P. Bellini',
    shortName: 'T. Massimo',
    category: 'Centro',
    pos: [TEATRO_LM.x + 30, 21, TEATRO_LM.z + 56],
    target: [TEATRO_LM.x, 11.5, TEATRO_LM.z + 2],
    teleportPos: [TEATRO_LM.x, TEATRO_LM.z + 25.5],
  },
  {
    id: 'porta_garibaldi',
    name: 'Porta Garibaldi & P. Palestro',
    shortName: 'Il Fortino',
    category: 'Centro',
    pos: [PORTA_GARIBALDI_X + 34, 13.5, PORTA_GARIBALDI_Z + 12],
    target: [PORTA_GARIBALDI_X - 4, 8.2, PORTA_GARIBALDI_Z],
    teleportPos: [PORTA_GARIBALDI_X + 14, PORTA_GARIBALDI_Z],
  },
  {
    id: 'stazione_centrale',
    name: 'Stazione Centrale & Proserpina',
    shortName: 'Stazione',
    category: 'Centro',
    pos: [STAZIONE_LM.x - 46, 22, STAZIONE_LM.z - 64],
    target: [STAZIONE_LM.x - 6, 6.5, STAZIONE_LM.z - 14],
    teleportPos: [STAZIONE_LM.x - 16, STAZIONE_LM.z - 28],
  },
  {
    id: 'le_ciminiere',
    name: 'Le Ciminiere · Viale Africa',
    shortName: 'Ciminiere',
    category: 'Lungomare',
    pos: [CIMINIERE_LM.x - 74, 27, CIMINIERE_LM.z + 44],
    target: [CIMINIERE_LM.x + 2, 14, CIMINIERE_LM.z - 4],
    teleportPos: [CIMINIERE_LM.x - 42, CIMINIERE_LM.z + 4],
  },
] as const;
