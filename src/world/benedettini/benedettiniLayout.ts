import {
  STRUCTURE_BY_ID,
  specLocalToWorld,
  worldToSpecLocal,
} from '../cataniaRegistry';

/**
 * Pure Three.js-free spatial layout, ground elevation, walkable courtyard/garden map,
 * and toponymy for Piazza Dante Alighieri, Chiesa di San Nicolò l'Arena, and the
 * UNESCO Monastero dei Benedettini di San Nicolò l'Arena (UNICT DiSUM, Catania).
 *
 * Real-world orientation (calibrated to Google Maps & OSM Catania, North = -Z, East = +X):
 * - EAST (+X, lx = +22 .. +65): Piazza Dante Alighieri pedestrian semicircle & Stefano Ittar's
 *   three-palace semicircular Baroque Esedra (Emiciclo), flanked by Via Teatro Greco (SE)
 *   and Via Gesuiti / Via Antico Corso (NE).
 * - SOUTH-CENTER (lx = -30 .. +21, lz = -4 .. +24): Chiesa di San Nicolò l'Arena facing EAST
 *   into Piazza Dante with elevated Sagrato (y = 1.65), sweeping staircase, 8 iconic paired
 *   truncated columns on the unfinished facade, Latin-cross nave, transept & Ittar's 62m dome.
 * - NORTH-EAST (lx = -2 .. +21, lz = -44 .. -6): Monastero dei Benedettini East Baroque facade
 *   with open walkable entrance portal leading directly into Chiostro di Levante (Neogothic
 *   Marble Cafféhaus / Chiosco & Mediterranean palm/citrus courtyard).
 * - NORTH-WEST (lx = -38 .. -4, lz = -44 .. -10): Chiostro di Ponente (Chiostro dei Marmi,
 *   Carrara marble Tuscan colonnade & central quadrilobed marble fountain), connected directly
 *   by a wide vaulted walkthrough gallery from Chiostro di Levante.
 * - NORTH (lx = -40 .. +20, lz = -64 .. -45): Giardino dei Novizi (botanical garden, stone
 *   amphitheater steps, Giancarlo De Carlo's red-steel pedestrian bridge, pines & palms).
 * - WEST (lx = -63 .. -40, lz = -56 .. -10): Giardino Pensile (elevated roof garden at y = 2.65
 *   perched atop the dramatic jagged black 1669 Etna basalt lava-flow bank, reachable via
 *   walkable stone staircases from both Chiostro di Ponente and Giardino dei Novizi).
 */

export interface BenedettiniCameraPreset {
  id: string;
  name: string;
  shortName: string;
  category: 'Centro';
  pos: [number, number, number];
  target: [number, number, number];
  teleportPos: [number, number];
}

const BENEDETTINI_SPEC = STRUCTURE_BY_ID.benedettini;

export const BENEDETTINI_ORIGIN = {
  x: BENEDETTINI_SPEC.x,
  z: BENEDETTINI_SPEC.z,
  yaw: BENEDETTINI_SPEC.yaw,
  scaleX: BENEDETTINI_SPEC.scaleX,
  scaleY: BENEDETTINI_SPEC.scaleY,
  scaleZ: BENEDETTINI_SPEC.scaleZ,
  lat: BENEDETTINI_SPEC.lat,
  lon: BENEDETTINI_SPEC.lon,
} as const;

function benW(lx: number, lz: number): [number, number] {
  const p = specLocalToWorld(lx, lz, BENEDETTINI_SPEC);
  return [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10];
}

function benPos(lx: number, y: number, lz: number): [number, number, number] {
  const [x, z] = benW(lx, lz);
  return [x, y, z];
}

export const BENEDETTINI_METRICS = {
  /** Overall footprint matching LANDMARK_BY_ID.benedettini (halfW=68, halfD=66) */
  minLx: -66,
  maxLx: 66,
  minLz: -65,
  maxLz: 33,

  /** Base Piazza Dante pedestrian terrace elevation */
  piazzaY: 0.14,
  /** Elevated Sagrato in front of San Nicolò l'Arena & Monastery entry */
  sagratoY: 1.65,
  /** Inner monastery cloisters & Giardino dei Novizi level */
  cloisterY: 1.65,
  /** Elevated Giardino Pensile perched directly over the 1669 Etna lava bank */
  giardinoPensileY: 2.65,

  /** Piazza Dante Alighieri semicircle center & Esedra radius (local coords) */
  piazzaCenterLx: 38.5,
  piazzaCenterLz: 4.0,
  esedraInnerR: 20.5,
  esedraOuterR: 27.5,

  /** Sweeping monumental staircase from Piazza Dante (lx=28.5) up to Sagrato (lx=22.5) */
  stairsMinLx: 22.4,
  stairsMaxLx: 28.6,
  stairsMinLz: -35.0,
  stairsMaxLz: 23.0,

  /** Elevated Sagrato strip running along the Church facade & Monastery East facade */
  sagratoMinLx: 18.0,
  sagratoMaxLx: 22.4,
  sagratoMinLz: -44.0,
  sagratoMaxLz: 24.0,

  /** Chiesa di San Nicolò l'Arena footprint (facing East +X) */
  church: {
    minLx: -28.0,
    maxLx: 19.5,
    minLz: -4.5,
    maxLz: 22.5,
    facadeLx: 19.5,
    centerLz: 9.0,
    domeLx: -7.5,
    domeLz: 9.0,
  },

  /** Chiostro di Levante (East Cloister with Neogothic Marble Cafféhaus) */
  chiostroLevante: {
    minLx: -2.0,
    maxLx: 18.5,
    minLz: -43.5,
    maxLz: -10.5,
    cx: 8.2,
    cz: -27.0,
    innerHalfW: 7.4,
    innerHalfD: 12.2,
  },

  /** Chiostro di Ponente (Chiostro dei Marmi with Carrara marble columns & quadrilobed fountain) */
  chiostroPonente: {
    minLx: -38.5,
    maxLx: -5.5,
    minLz: -43.5,
    maxLz: -10.5,
    cx: -22.0,
    cz: -27.0,
    innerHalfW: 12.5,
    innerHalfD: 12.2,
  },

  /** Giardino dei Novizi (North botanical garden & De Carlo university bridge) */
  giardinoNovizi: {
    minLx: -40.5,
    maxLx: 19.5,
    minLz: -63.0,
    maxLz: -44.0,
    cx: -10.5,
    cz: -53.5,
  },

  /** Giardino Pensile (Elevated West roof garden on the jagged 1669 Etna lava-flow bank) */
  giardinoPensile: {
    minLx: -62.5,
    maxLx: -40.5,
    minLz: -56.0,
    maxLz: -11.0,
    cx: -51.5,
    cz: -33.5,
  },

  /** Walkable ramp staircase connecting Chiostro di Ponente (-38.5) up to Giardino Pensile (-42.5) */
  pensileStairsWest: {
    minLx: -43.0,
    maxLx: -38.5,
    minLz: -31.0,
    maxLz: -23.0,
  },

  /** Walkable ramp staircase connecting Giardino dei Novizi (-40.5) up to Giardino Pensile (-44.5) */
  pensileStairsNorth: {
    minLx: -44.5,
    maxLx: -39.5,
    minLz: -55.5,
    maxLz: -49.0,
  },
} as const;

/** Safe, obstacle-free ground-level fast-travel spawn in the middle of Piazza Dante facing San Nicolò l'Arena. */
export const BENEDETTINI_PIAZZA_TELEPORT: readonly [number, number] = benW(39.0, 8.0);

/** Fast-travel spawn right inside the walkable Chiostro di Levante looking at the Neogothic Cafféhaus & Chiostro dei Marmi. */
export const BENEDETTINI_CHIOSTRI_TELEPORT: readonly [number, number] = benW(12.5, -27.0);

/** Fast-travel spawn inside the walkable Giardino dei Novizi looking toward Giardino Pensile & the 1669 lava bank. */
export const BENEDETTINI_GIARDINI_TELEPORT: readonly [number, number] = benW(-16.0, -53.0);

/** Scenic camera & fast-travel presets for CataniaDirector (Mappa & Regia). */
export const BENEDETTINI_CAMERA_PRESETS: readonly BenedettiniCameraPreset[] = [
  {
    id: 'benedettini',
    name: "Piazza Dante · San Nicolò l'Arena & Benedettini",
    shortName: 'P. Dante',
    category: 'Centro',
    pos: benPos(56, 15.5, 26),
    target: benPos(4, 11.5, -6),
    teleportPos: [BENEDETTINI_PIAZZA_TELEPORT[0], BENEDETTINI_PIAZZA_TELEPORT[1]],
  },
  {
    id: 'benedettini_chiostri',
    name: 'Monastero dei Benedettini · Chiostri (Visitabili)',
    shortName: 'Chiostri',
    category: 'Centro',
    pos: benPos(14.5, 6.8, -19.5),
    target: benPos(-18.0, 5.0, -28.5),
    teleportPos: [BENEDETTINI_CHIOSTRI_TELEPORT[0], BENEDETTINI_CHIOSTRI_TELEPORT[1]],
  },
  {
    id: 'benedettini_giardini',
    name: 'Benedettini · Giardino dei Novizi & Giardino Pensile 1669',
    shortName: 'Giardini',
    category: 'Centro',
    pos: benPos(-4, 14.5, -68),
    target: benPos(-42, 4.5, -36),
    teleportPos: [BENEDETTINI_GIARDINI_TELEPORT[0], BENEDETTINI_GIARDINI_TELEPORT[1]],
  },
] as const;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function inBox(lx: number, lz: number, minLx: number, maxLx: number, minLz: number, maxLz: number): boolean {
  return lx >= minLx && lx <= maxLx && lz >= minLz && lz <= maxLz;
}

/**
 * Returns true if world coordinate (x, z) falls inside the Piazza Dante & Monastero dei Benedettini precinct.
 */
export function isInBenedettiniZone(x: number, z: number): boolean {
  const { lx, lz } = worldToSpecLocal(x, z, BENEDETTINI_SPEC);
  return inBox(
    lx,
    lz,
    BENEDETTINI_METRICS.minLx,
    BENEDETTINI_METRICS.maxLx,
    BENEDETTINI_METRICS.minLz,
    BENEDETTINI_METRICS.maxLz,
  );
}

/**
 * Exact walkable ground elevation (Y) across Piazza Dante, the sweeping Sagrato staircase,
 * the elevated Sagrato, both walkable Cloisters, Giardino dei Novizi, and the elevated
 * Giardino Pensile perched on the 1669 Etna lava bank.
 * Strictly returns `null` outside the Benedettini precinct.
 */
export function benedettiniGroundHeight(x: number, z: number, _sidewalk = 0.24): number | null {
  const { lx, lz } = worldToSpecLocal(x, z, BENEDETTINI_SPEC);
  const M = BENEDETTINI_METRICS;

  if (!inBox(lx, lz, M.minLx, M.maxLx, M.minLz, M.maxLz)) {
    return null;
  }

  // 1. Walkable staircase ramps up to the elevated Giardino Pensile (y = 1.65 -> 2.65)
  if (
    inBox(
      lx,
      lz,
      M.pensileStairsWest.minLx,
      M.pensileStairsWest.maxLx,
      M.pensileStairsWest.minLz,
      M.pensileStairsWest.maxLz,
    )
  ) {
    const t = clamp01((M.pensileStairsWest.maxLx - lx) / (M.pensileStairsWest.maxLx - M.pensileStairsWest.minLx));
    return M.cloisterY + t * (M.giardinoPensileY - M.cloisterY);
  }
  if (
    inBox(
      lx,
      lz,
      M.pensileStairsNorth.minLx,
      M.pensileStairsNorth.maxLx,
      M.pensileStairsNorth.minLz,
      M.pensileStairsNorth.maxLz,
    )
  ) {
    const t = clamp01((M.pensileStairsNorth.maxLx - lx) / (M.pensileStairsNorth.maxLx - M.pensileStairsNorth.minLx));
    return M.cloisterY + t * (M.giardinoPensileY - M.cloisterY);
  }

  // 2. Elevated Giardino Pensile perched atop the 1669 volcanic lava bank
  if (
    inBox(
      lx,
      lz,
      M.giardinoPensile.minLx,
      M.giardinoPensile.maxLx,
      M.giardinoPensile.minLz,
      M.giardinoPensile.maxLz,
    )
  ) {
    return M.giardinoPensileY;
  }

  // 3. Sweeping monumental staircase from Piazza Dante (0.14) up to Sagrato (1.65)
  if (inBox(lx, lz, M.stairsMinLx, M.stairsMaxLx, M.stairsMinLz, M.stairsMaxLz)) {
    const t = clamp01((M.stairsMaxLx - lx) / (M.stairsMaxLx - M.stairsMinLx));
    return M.piazzaY + t * (M.sagratoY - M.piazzaY);
  }

  // 4. Elevated Sagrato, Monastery Cloisters (Levante & Ponente), Church plinth, and Giardino dei Novizi
  if (
    inBox(lx, lz, M.sagratoMinLx, M.sagratoMaxLx, M.sagratoMinLz, M.sagratoMaxLz) ||
    inBox(lx, lz, M.chiostroLevante.minLx - 3.5, M.chiostroLevante.maxLx + 2.5, M.chiostroLevante.minLz - 1.5, M.chiostroLevante.maxLz + 2.5) ||
    inBox(lx, lz, M.chiostroPonente.minLx - 2.0, M.chiostroPonente.maxLx + 3.5, M.chiostroPonente.minLz - 1.5, M.chiostroPonente.maxLz + 2.5) ||
    inBox(lx, lz, M.giardinoNovizi.minLx, M.giardinoNovizi.maxLx + 1.5, M.giardinoNovizi.minLz, M.giardinoNovizi.maxLz + 1.0) ||
    inBox(lx, lz, M.church.minLx, M.church.maxLx + 2.5, M.church.minLz, M.church.maxLz)
  ) {
    return M.sagratoY;
  }

  // 5. Lower Piazza Dante pedestrian square & surrounding perimeter sidewalks/lanes
  return M.piazzaY;
}

/**
 * Rich Italian toponymy resolver for Piazza Dante Alighieri & every monument/garden of
 * Monastero dei Benedettini di San Nicolò l'Arena.
 * Strictly returns `null` outside the Benedettini precinct.
 */
export function benedettiniLocationName(x: number, z: number): string | null {
  const { lx, lz } = worldToSpecLocal(x, z, BENEDETTINI_SPEC);
  const M = BENEDETTINI_METRICS;

  if (!inBox(lx, lz, M.minLx, M.maxLx, M.minLz, M.maxLz)) {
    return null;
  }

  if (
    inBox(
      lx,
      lz,
      M.giardinoPensile.minLx,
      M.giardinoPensile.maxLx,
      M.giardinoPensile.minLz,
      M.giardinoPensile.maxLz,
    )
  ) {
    return 'Giardino Pensile · Colata Lavica 1669 (Benedettini)';
  }

  if (
    inBox(
      lx,
      lz,
      M.giardinoNovizi.minLx,
      M.giardinoNovizi.maxLx,
      M.giardinoNovizi.minLz,
      M.giardinoNovizi.maxLz,
    )
  ) {
    return 'Giardino dei Novizi · Monastero dei Benedettini';
  }

  if (
    inBox(
      lx,
      lz,
      M.chiostroPonente.minLx,
      M.chiostroPonente.maxLx,
      M.chiostroPonente.minLz,
      M.chiostroPonente.maxLz,
    )
  ) {
    return 'Chiostro di Ponente (dei Marmi) · Benedettini';
  }

  if (
    inBox(
      lx,
      lz,
      M.chiostroLevante.minLx,
      M.chiostroLevante.maxLx,
      M.chiostroLevante.minLz,
      M.chiostroLevante.maxLz,
    )
  ) {
    return 'Chiostro di Levante · Monastero dei Benedettini';
  }

  if (inBox(lx, lz, M.church.minLx, M.church.maxLx, M.church.minLz, M.church.maxLz)) {
    return "Chiesa di San Nicolò l'Arena";
  }

  if (inBox(lx, lz, M.sagratoMinLx, M.stairsMaxLx, M.stairsMinLz, M.stairsMaxLz)) {
    return "Sagrato di San Nicolò l'Arena · Piazza Dante";
  }

  // Semicircular Esedra on the East edge of Piazza Dante
  const dxE = lx - M.piazzaCenterLx;
  const dzE = lz - M.piazzaCenterLz;
  const rE = Math.hypot(dxE, dzE);
  if (dxE > 6 && rE >= M.esedraInnerR - 1.5 && rE <= M.esedraOuterR + 2.5) {
    return 'Esedra di Stefano Ittar · Piazza Dante';
  }

  if (lx >= 22) {
    return 'Piazza Dante Alighieri';
  }

  if (lz >= 22) {
    return 'Via dei Benedettini · Via Teatro Greco';
  }

  return 'Monastero dei Benedettini · Piazza Dante';
}
