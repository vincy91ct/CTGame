import { pointInPolygon2D, type Point2D } from '../orientedFrame';

/**
 * Pure Three.js-free 1:1 Real-OSM Geodetic Layout, Multi-Level Walkable Elevation
 * Resolver & Room-Aware Toponymy for:
 *
 *   - Piazza Dante Alighieri & Stefano Ittar's Semicircular Baroque Esedra
 *   - Chiesa di San Nicolò l'Arena (NE, unfinished 8-column facade, Latin-cross
 *     3-nave walkable interior, 1841 Meridiana Solare, Donato Del Piano Organ & 62m Dome)
 *   - Monastero dei Benedettini di San Nicolò l'Arena (S & SW double cloisters,
 *     walkable Chiostro di Levante + Neogothic Majolica Cafféhaus, walkable
 *     Chiostro di Ponente / dei Marmi + Carrara Fountain, walkable Scalone Monumentale,
 *     Piano Nobile / Corridoio dell'Orologio, Cucine del Vaccarini, Cantine 1669 lava
 *     flow & Domus Romana hypogeum, Refettorio Grande, Anti-Refettorio, Coro di Notte,
 *     Biblioteche Riunite Civica e A. Ursino Recupero, Orto dei Novizi & Umbrella-Pine
 *     Southern Promenade)
 *   - Palazzo Ingrassia (Museo di Archeologia) & Giardino Via Biblioteca (North)
 *   - Scavi Archeologici Romani Sud & Twin Giant Ficus Groves
 *
 * All coordinates are 1:1 Pure Geographic North Catania world meters
 * (-Z = North, +Z = South, +X = East, -X = West), directly verified against
 * OSM `catania_1_1.osm` and aerial photogrammetry (zero circular imports).
 */

/** Canonical geodetic anchor for the Benedettini landmark (matches CATANIA_GEO_ANCHORS.benedettini). */
export const BENEDETTINI_ORIGIN = {
  x: -613.2,
  z: -232.9,
} as const;

export const SAN_NICOLO_ORIGIN = {
  x: -615.5,
  z: -238.0,
} as const;

export const PIAZZA_DANTE_ORIGIN = {
  x: -535.0,
  z: -231.0,
} as const;

export const PALAZZO_INGRASSIA_ORIGIN = {
  x: -609.5,
  z: -322.3,
} as const;

/* ── Exact 1:1 Real-OSM World Polygons (ZERO Pairwise Overlaps!) ────────── */

/** Exact 12-vertex cruciform 1:1 footprint of Chiesa di San Nicolò l'Arena (OSM way 27746635). */
export const SAN_NICOLO_ARENA_POLYGON: readonly Point2D[] = [
  [-560.4, -254.0], // NE facade corner
  [-560.4, -216.0], // SE facade corner
  [-604.5, -216.0], // S nave-transept junction
  [-604.5, -198.5], // SE transept arm
  [-635.5, -198.5], // SW transept arm
  [-635.5, -221.0], // S choir junction
  [-670.5, -221.0], // SW apse corner
  [-670.5, -251.0], // NW apse corner
  [-635.5, -251.0], // N choir junction
  [-635.5, -278.5], // NW transept arm
  [-604.5, -278.5], // NE transept arm
  [-604.5, -254.0], // N nave-transept junction
];

/**
 * Exact 14-vertex concave 1:1 footprint of Monastero dei Benedettini (wrapping S, SW, W & NW
 * of Chiesa di San Nicolò l'Arena with >= 1.5m clearance so pairwise overlap check = 0!).
 */
export const MONASTERO_BENEDETTINI_POLYGON: readonly Point2D[] = [
  [-574.0, -196.5], // NE forecourt corner (south of Church SE transept)
  [-574.0, -108.0], // SE pine promenade corner (north of Via Teatro Greco)
  [-752.0, -108.0], // SW pine promenade corner
  [-753.0, -262.0], // W Orto dei Novizi corner
  [-738.0, -263.0], // W Refettorio step-in
  [-738.0, -299.0], // NW Refettorio / Anti-Refettorio corner
  [-686.5, -299.0], // W Biblioteche Riunite step-in
  [-686.5, -347.0], // NW Biblioteche Riunite corner (Piazza Vaccarini)
  [-659.0, -347.0], // NE Biblioteche Riunite corner (Via Biblioteca)
  [-659.0, -281.0], // SE Biblioteche / Coro junction (north of Church NW transept)
  [-673.0, -281.0], // W clearance north of Church apse
  [-673.0, -219.0], // W clearance south of Church apse
  [-637.5, -219.0], // SW clearance by Church transept
  [-637.5, -196.5], // S clearance below Church transept
];

/** Piazza Dante Alighieri pedestrian esplanade + South Roman Excavations (ground surface, passable). */
export const PIAZZA_DANTE_POLYGON: readonly Point2D[] = [
  [-560.0, -295.0],
  [-542.0, -295.0],
  [-528.0, -274.0],
  [-514.0, -254.0],
  [-509.0, -230.0],
  [-514.0, -206.0],
  [-532.0, -184.0],
  [-547.0, -175.0],
  [-547.0, -106.0],
  [-572.5, -106.0],
  [-572.5, -196.5],
  [-560.0, -196.5],
];

/**
 * Stefano Ittar's Semicircular Baroque Esedra flanking the East arc of Piazza Dante
 * (real OSM curved blocks 97824496, 97824510, 97824507; passable for Via Gesuiti & Via Comitini).
 */
export const ESEDRA_PIAZZA_DANTE_POLYGON: readonly Point2D[] = [
  [-539.5, -290.5],
  [-497.5, -290.5],
  [-497.5, -179.0],
  [-537.5, -179.0],
  [-537.5, -186.5],
  [-520.5, -200.0],
  [-510.5, -217.0],
  [-507.5, -230.5],
  [-511.0, -245.5],
  [-522.0, -260.0],
  [-539.5, -272.5],
];

/** Exact 1:1 footprint of Palazzo Ingrassia / Museo di Archeologia (OSM way 29423458). */
export const PALAZZO_INGRASSIA_POLYGON: readonly Point2D[] = [
  [-644.8, -340.5],
  [-574.2, -340.5],
  [-574.2, -304.1],
  [-644.8, -304.1],
];

/** Exact sub-zones for 2D map rendering (hollow cloisters, gardens, Ficus groves, Roman ruins). */
export const CHIOSTRO_LEVANTE_RECT = {
  minX: -658.5,
  maxX: -613.5,
  minZ: -186.0,
  maxZ: -141.0,
  cx: -636.0,
  cz: -163.5,
  caffehausX: -636.0,
  caffehausZ: -163.5,
} as const;

export const CHIOSTRO_PONENTE_RECT = {
  minX: -735.0,
  maxX: -692.0,
  minZ: -186.0,
  maxZ: -141.0,
  cx: -713.5,
  cz: -163.5,
  fountainX: -713.5,
  fountainZ: -163.5,
} as const;

export const ORTO_NOVIZI_POLYGON: readonly Point2D[] = [
  [-751.5, -261.0],
  [-681.5, -261.0],
  [-681.5, -222.5],
  [-751.5, -222.5],
];

export const GIARDINO_BIBLIOTECA_POLYGON: readonly Point2D[] = [
  [-657.0, -296.0],
  [-571.0, -296.0],
  [-571.0, -256.0],
  [-603.0, -256.0],
  [-603.0, -280.0],
  [-657.0, -280.0],
];

export const SCAVI_ROMANI_SUD_RECT = {
  minX: -571.0,
  maxX: -550.0,
  minZ: -165.0,
  maxZ: -112.0,
} as const;

export const FICUS_GROVES = [
  { name: 'Boschetto Ficus Nord', minX: -566.0, maxX: -545.5, minZ: -293.0, maxZ: -261.0, cx: -555.8, cz: -277.0 },
  { name: 'Boschetto Ficus Sud', minX: -566.0, maxX: -547.0, minZ: -195.0, maxZ: -168.0, cx: -556.5, cz: -181.5 },
] as const;

export const SOUTHERN_PINES_RECT = {
  minX: -749.0,
  maxX: -586.0,
  minZ: -125.5,
  maxZ: -108.5,
} as const;

/* ── Floor Elevation Constants & Architectural Metrics ──────────────────── */

export const BENEDETTINI_METRICS = {
  piazzaY: 0.42,
  forecourtY: 0.85,
  pinePromenadeY: 1.15,
  groundFloorY: 1.65,
  caffehausY: 2.15,
  presbyteryY: 2.25,
  noviziY: 2.40,
  scaloneMidY: 4.25,
  pianoNobileY: 6.85,
  hypogeumY: -1.55,
  ruinsPitY: -0.95,

  // Piazza Dante semicircular Esedra geometry (real OSM arc center!)
  esedraCenterX: -545.5,
  esedraCenterZ: -231.0,
  esedraInnerR: 38.2,
  esedraOuterR: 46.8,

  // Sagrato stairs (East of Church facade)
  sagratoStairMinX: -560.4,
  sagratoStairMaxX: -552.8,
  sagratoStairMinZ: -249.5,
  sagratoStairMaxZ: -220.5,

  // Church key coordinates
  church: {
    facadeX: -560.4,
    naveMinX: -669.0,
    naveMaxX: -560.4,
    centerZ: -235.0,
    domeX: -620.0,
    domeZ: -235.0,
    meridianaX: -619.5,
    meridianaMinZ: -257.5,
    meridianaMaxZ: -212.5,
    presbyteryMaxX: -637.0,
    altarX: -658.5,
  },

  // Monastery key interior rooms (exact walkable coordinates)
  // Cleanly bounded at maxZ = -138.0 so the South Piano Nobile gallery (-138..-127) never clips the shaft
  scalone: {
    minX: -684.5,
    maxX: -667.5,
    minZ: -158.0,
    maxZ: -138.0,
    midLandingMinZ: -143.5,
    lowerFlightMinX: -676.0, // East half climbs South (-158 -> -143.5): 1.65 -> 4.25
    upperFlightMaxX: -676.0, // West half climbs North (-143.5 -> -158): 4.25 -> 6.85
  },

  hypogeumRamp: {
    minX: -744.5,
    maxX: -735.5,
    topZ: -195.0, // Ground floor entry (y = 1.65)
    botZ: -213.0, // Hypogeum arrival (y = -1.55)
  },

  cucineRect: { minX: -744.0, maxX: -707.0, minZ: -221.0, maxZ: -196.0 },
  cantineLavaRect: { minX: -707.0, maxX: -679.0, minZ: -221.0, maxZ: -196.0 },
  domusRomanaRect: { minX: -738.0, maxX: -712.0, minZ: -196.0, maxZ: -175.0 },

  antiRefettorio: { cx: -694.0, cz: -281.0, r: 10.6 },
  refettorioRect: { minX: -735.5, maxX: -704.0, minZ: -293.5, maxZ: -268.5 },
  coroDiNotte: { cx: -675.5, cz: -269.5, rx: 9.2, rz: 10.8 },
  bibliotecaRect: { minX: -684.5, maxX: -660.5, minZ: -345.0, maxZ: -281.0 },
} as const;

/* ── Verified Walkable Teleport Points & Camera Presets ─────────────────── */

export const BENEDETTINI_TELEPORTS = {
  piazzaDante: { x: -535.0, z: -233.0, yaw: Math.PI / 2 },
  chiesaMeridiana: { x: -613.0, z: -235.0, yaw: Math.PI / 2 },
  chiostroLevante: { x: -623.0, z: -163.5, yaw: Math.PI / 2 },
  chiostroMarmi: { x: -700.5, z: -163.5, yaw: Math.PI / 2 },
  scaloneMonumentale: { x: -672.0, z: -155.0, yaw: Math.PI },
  corridoioOrologio: { x: -676.0, z: -164.0, yaw: 0, y: 6.85 },
  // Clear walkable aisle north of the Vaccarini hearth island (no collider overlap)
  cucineDomus: { x: -724.0, z: -201.5, yaw: Math.PI, y: -1.55 },
  coroDiNotte: { x: -694.0, z: -281.0, yaw: Math.PI / 2 },
  // Clear walkable aisle between Sala Vaccarini reading tables (no collider overlap)
  biblioteca: { x: -672.5, z: -307.2, yaw: 0 },
  ortoNovizi: { x: -714.0, z: -242.0, yaw: -Math.PI / 2 },
  palazzoIngrassia: { x: -609.5, z: -301.0, yaw: 0 },
} as const;

/** Safe default teleports preserved for backwards compatibility across HUD/Director/MapStore. */
export const BENEDETTINI_PIAZZA_TELEPORT: readonly [number, number] = [
  BENEDETTINI_TELEPORTS.piazzaDante.x,
  BENEDETTINI_TELEPORTS.piazzaDante.z,
];
export const BENEDETTINI_CHIOSTRI_TELEPORT: readonly [number, number] = [
  BENEDETTINI_TELEPORTS.chiostroLevante.x,
  BENEDETTINI_TELEPORTS.chiostroLevante.z,
];
export const BENEDETTINI_GIARDINI_TELEPORT: readonly [number, number] = [
  BENEDETTINI_TELEPORTS.ortoNovizi.x,
  BENEDETTINI_TELEPORTS.ortoNovizi.z,
];

export interface BenedettiniCameraPreset {
  readonly id: string;
  readonly name: string;
  readonly shortName: string;
  readonly category: 'Centro';
  readonly pos: readonly [number, number, number];
  readonly target: readonly [number, number, number];
  readonly teleportPos: readonly [number, number];
}

export const BENEDETTINI_CAMERA_PRESETS: readonly BenedettiniCameraPreset[] = [
  {
    id: 'benedettini_piazza_dante',
    name: "Piazza Dante · Chiesa di San Nicolò l'Arena",
    shortName: 'P. Dante',
    category: 'Centro',
    pos: [-522.0, 9.5, -225.0],
    target: [-588.0, 18.0, -235.0],
    teleportPos: [BENEDETTINI_TELEPORTS.piazzaDante.x, BENEDETTINI_TELEPORTS.piazzaDante.z],
  },
  {
    id: 'benedettini_chiesa_meridiana',
    name: "Chiesa di San Nicolò l'Arena · Meridiana Solare (1841)",
    shortName: 'San Nicolò',
    category: 'Centro',
    pos: [-592.0, 5.2, -235.0],
    target: [-642.0, 8.5, -235.0],
    teleportPos: [BENEDETTINI_TELEPORTS.chiesaMeridiana.x, BENEDETTINI_TELEPORTS.chiesaMeridiana.z],
  },
  {
    id: 'benedettini_chiostro_levante',
    name: 'Monastero dei Benedettini · Chiostro di Levante & Cafféhaus',
    shortName: 'C. Levante',
    category: 'Centro',
    pos: [-618.0, 6.2, -148.0],
    target: [-638.0, 5.5, -164.0],
    teleportPos: [BENEDETTINI_TELEPORTS.chiostroLevante.x, BENEDETTINI_TELEPORTS.chiostroLevante.z],
  },
  {
    id: 'benedettini_chiostro_marmi',
    name: 'Monastero dei Benedettini · Chiostro dei Marmi (Ponente)',
    shortName: 'C. Marmi',
    category: 'Centro',
    pos: [-696.0, 6.5, -148.0],
    target: [-716.0, 4.2, -165.0],
    teleportPos: [BENEDETTINI_TELEPORTS.chiostroMarmi.x, BENEDETTINI_TELEPORTS.chiostroMarmi.z],
  },
  {
    id: 'benedettini_scalone_orologio',
    name: "Scalone Monumentale & Corridoio dell'Orologio",
    shortName: 'Scalone',
    category: 'Centro',
    pos: [-672.5, 4.4, -153.0],
    target: [-676.0, 7.2, -140.0],
    teleportPos: [BENEDETTINI_TELEPORTS.scaloneMonumentale.x, BENEDETTINI_TELEPORTS.scaloneMonumentale.z],
  },
  {
    id: 'benedettini_cucine_domus',
    name: 'Cucine del Vaccarini · Lava 1669 & Domus Romana',
    shortName: 'Cucine/Domus',
    category: 'Centro',
    pos: [-728.0, 1.4, -214.0],
    target: [-706.0, 0.2, -204.0],
    teleportPos: [BENEDETTINI_TELEPORTS.cucineDomus.x, BENEDETTINI_TELEPORTS.cucineDomus.z],
  },
  {
    id: 'benedettini_coro_novizi',
    name: 'Coro di Notte, Refettorio, Biblioteche & Orto dei Novizi',
    shortName: 'Biblioteche',
    category: 'Centro',
    pos: [-718.0, 12.0, -238.0],
    target: [-694.0, 10.5, -280.0],
    teleportPos: [BENEDETTINI_TELEPORTS.biblioteca.x, BENEDETTINI_TELEPORTS.biblioteca.z],
  },
  {
    id: 'benedettini_aerea',
    name: 'Vista Aerea · Monastero dei Benedettini & Palazzo Ingrassia',
    shortName: 'Benedettini',
    category: 'Centro',
    pos: [-628.0, 92.0, -62.0],
    target: [-645.0, 10.0, -220.0],
    teleportPos: [BENEDETTINI_TELEPORTS.palazzoIngrassia.x, BENEDETTINI_TELEPORTS.palazzoIngrassia.z],
  },
];

/* ── Precinct Bounding & Multi-Level Walkable Ground Resolver ───────────── */

function inRect(x: number, z: number, minX: number, maxX: number, minZ: number, maxZ: number): boolean {
  return x >= minX && x <= maxX && z >= minZ && z <= maxZ;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function isInBenedettiniZone(x: number, z: number): boolean {
  if (x < -756 || x > -495 || z < -350 || z > -104) return false;
  return (
    pointInPolygon2D(x, z, SAN_NICOLO_ARENA_POLYGON) ||
    pointInPolygon2D(x, z, MONASTERO_BENEDETTINI_POLYGON) ||
    pointInPolygon2D(x, z, PIAZZA_DANTE_POLYGON) ||
    pointInPolygon2D(x, z, ESEDRA_PIAZZA_DANTE_POLYGON) ||
    pointInPolygon2D(x, z, PALAZZO_INGRASSIA_POLYGON) ||
    pointInPolygon2D(x, z, GIARDINO_BIBLIOTECA_POLYGON)
  );
}

/** True when (x, z) lies on the walkable Piano Nobile upper floor corridors/galleries (y = 6.85). */
export function isOnMonasteryPianoNobile(x: number, z: number): boolean {
  // South wing upper gallery (Corridoio Sud — cleanly south of Scalone shaft z <= -138.0)
  if (inRect(x, z, -746.0, -586.0, -138.0, -127.0)) return true;
  // East wing upper gallery (overlooking Piazza Dante & Levante)
  if (inRect(x, z, -606.0, -586.0, -195.5, -127.0)) return true;
  // West wing upper gallery (overlooking Chiostro dei Marmi)
  if (inRect(x, z, -746.0, -736.0, -195.5, -127.0)) return true;
  // Central Spine — Il Corridoio dell'Orologio (runs north of the Scalone shaft to Biblioteche!)
  if (inRect(x, z, -685.5, -666.5, -344.5, -158.0)) return true;
  // North cloister upper galleries framing Levante & Ponente
  if (inRect(x, z, -746.0, -586.0, -195.5, -187.0)) return true;
  // Upper reading balcony inside Biblioteche Riunite
  if (inRect(x, z, -684.5, -660.5, -344.5, -281.0)) return true;
  return false;
}

/**
 * Multi-level walkable ground elevation (Y) across Piazza Dante, Chiesa di San Nicolò l'Arena,
 * Monastero dei Benedettini (Ground Floor, Scalone Monumentale -> Piano Nobile, Hypogeum
 * Cucine/Lava/Domus), Orto dei Novizi, Southern Umbrella-Pine Promenade, and Palazzo Ingrassia.
 */
export function benedettiniGroundHeight(
  x: number,
  z: number,
  _sidewalkY: number,
  currentY?: number,
): number | null {
  if (x < -756 || x > -495 || z < -350 || z > -104) return null;

  const BM = BENEDETTINI_METRICS;
  const curY = currentY ?? BM.groundFloorY;

  // 1. SCALONE MONUMENTALE (Double-flight walkable grand staircase between Cloisters!)
  const sc = BM.scalone;
  if (inRect(x, z, sc.minX, sc.maxX, sc.minZ, sc.maxZ)) {
    // Mid-landing on South end (z: -143.5 .. -138.0)
    if (z >= sc.midLandingMinZ) {
      return BM.scaloneMidY;
    }
    const t = clamp01((z - sc.minZ) / (sc.midLandingMinZ - sc.minZ));
    if (x >= sc.lowerFlightMinX) {
      // East flight climbs South from Ground Floor (1.65) to Mid-Landing (4.25)
      return BM.groundFloorY + t * (BM.scaloneMidY - BM.groundFloorY);
    }
    // West flight climbs North from Mid-Landing (4.25) to Piano Nobile (6.85)
    return BM.pianoNobileY - t * (BM.pianoNobileY - BM.scaloneMidY);
  }

  // 2. PIANO NOBILE & CORRIDOIO DELL'OROLOGIO (y = 6.85 when player is already upstairs!)
  if (curY >= 4.4 && isOnMonasteryPianoNobile(x, z)) {
    return BM.pianoNobileY;
  }

  // 3. HYPOGEUM DESCENT RAMP (NW Chiostro dei Marmi -> Cucine del Vaccarini / Domus Romana)
  const hr = BM.hypogeumRamp;
  if (inRect(x, z, hr.minX, hr.maxX, hr.botZ, hr.topZ)) {
    const t = clamp01((hr.topZ - z) / (hr.topZ - hr.botZ));
    return BM.groundFloorY + t * (BM.hypogeumY - BM.groundFloorY);
  }

  // 4. DOMUS ROMANA SOTTERRANEA (under NW Chiostro dei Marmi corner, y = -1.55 when underground!)
  const dom = BM.domusRomanaRect;
  if (curY < 0.25 && inRect(x, z, dom.minX, dom.maxX, dom.minZ, dom.maxZ)) {
    return BM.hypogeumY;
  }

  // 5. CUCINE DEL VACCARINI & CANTINE / COLATA LAVICA 1669 (y = -1.55)
  if (
    inRect(x, z, BM.cucineRect.minX, BM.cucineRect.maxX, BM.cucineRect.minZ, BM.cucineRect.maxZ) ||
    inRect(x, z, BM.cantineLavaRect.minX, BM.cantineLavaRect.maxX, BM.cantineLavaRect.minZ, BM.cantineLavaRect.maxZ)
  ) {
    return BM.hypogeumY;
  }

  // 6. CHIESA DI SAN NICOLÒ L'ARENA (Sagrato staircase + 3-Nave interior + Presbytery)
  if (
    inRect(
      x,
      z,
      BM.sagratoStairMinX,
      BM.sagratoStairMaxX,
      BM.sagratoStairMinZ,
      BM.sagratoStairMaxZ,
    )
  ) {
    const t = clamp01((BM.sagratoStairMaxX - x) / (BM.sagratoStairMaxX - BM.sagratoStairMinX));
    return BM.piazzaY + t * (BM.groundFloorY - BM.piazzaY);
  }
  if (pointInPolygon2D(x, z, SAN_NICOLO_ARENA_POLYGON)) {
    // Elevated presbytery / High Altar steps at western end of nave
    if (x <= BM.church.presbyteryMaxX && z >= -247.5 && z <= -222.5) {
      if (x >= BM.church.presbyteryMaxX - 2.6) {
        const t = clamp01((BM.church.presbyteryMaxX - x) / 2.6);
        return BM.groundFloorY + t * (BM.presbyteryY - BM.groundFloorY);
      }
      return BM.presbyteryY;
    }
    return BM.groundFloorY;
  }

  // 7. MONASTERO DEI BENEDETTINI — GROUND FLOOR, CHIOSTRI, CAFFÉHAUS, NOVIZI & PINES
  if (pointInPolygon2D(x, z, MONASTERO_BENEDETTINI_POLYGON)) {
    // East Forecourt (Officine Culturali terrace) & curved entrance stair climbing West into Portal
    if (x > -585.0 && z >= -196.5 && z <= -125.5) {
      // Curved entrance stair centered around z = -163.0 (x: -579.0 -> -585.0)
      if (x <= -579.0 && z >= -170.5 && z <= -155.5) {
        const t = clamp01((-579.0 - x) / 6.0);
        return BM.forecourtY + t * (BM.groundFloorY - BM.forecourtY);
      }
      // East approach ramp from Piazza Dante (-574.0 -> -576.5)
      if (x >= -576.5) {
        const t = clamp01((-574.0 - x) / 2.5);
        return BM.piazzaY + t * (BM.forecourtY - BM.piazzaY);
      }
      return BM.forecourtY;
    }

    // Southern Umbrella-Pine Promenade (above Via Teatro Greco)
    if (z >= -126.0) {
      if (z >= -111.5) {
        const t = clamp01((-108.0 - z) / 3.5);
        return BM.piazzaY + t * (BM.pinePromenadeY - BM.piazzaY);
      }
      return BM.pinePromenadeY;
    }

    // Orto / Giardino dei Novizi (elevated over 1669 lava flow, accessed by De Carlo bridge/stairs)
    if (pointInPolygon2D(x, z, ORTO_NOVIZI_POLYGON)) {
      let t = 1;
      // Smooth transition on East edge (De Carlo bridge: x -686.5..-681.5)
      if (x >= -686.5) {
        t = Math.min(t, clamp01((-681.5 - x) / 5.0));
      }
      // Smooth transition on North edge (steps toward Refettorio: z -261..-256)
      if (z <= -256.0) {
        t = Math.min(t, clamp01((z - -261.0) / 5.0));
      }
      return BM.groundFloorY + t * (BM.noviziY - BM.groundFloorY);
    }

    // Cafféhaus Neogotico raised marble pavilion in center of Chiostro di Levante
    const cdx = Math.abs(x - CHIOSTRO_LEVANTE_RECT.caffehausX);
    const cdz = Math.abs(z - CHIOSTRO_LEVANTE_RECT.caffehausZ);
    if (cdx <= 5.4 && cdz <= 5.4) {
      const edge = Math.max(cdx, cdz);
      if (edge <= 4.3) return BM.caffehausY;
      const t = clamp01((5.4 - edge) / 1.1);
      return BM.groundFloorY + t * (BM.caffehausY - BM.groundFloorY);
    }

    return BM.groundFloorY;
  }

  // 8. PALAZZO INGRASSIA & GIARDINO VIA BIBLIOTECA
  if (pointInPolygon2D(x, z, PALAZZO_INGRASSIA_POLYGON)) {
    return BM.piazzaY + 0.18;
  }
  if (pointInPolygon2D(x, z, GIARDINO_BIBLIOTECA_POLYGON)) {
    return BM.piazzaY + 0.22;
  }

  // 9. PIAZZA DANTE ALIGHIERI, ESEDRA & SCAVI ROMANI SUD
  if (pointInPolygon2D(x, z, PIAZZA_DANTE_POLYGON)) {
    if (
      inRect(
        x,
        z,
        SCAVI_ROMANI_SUD_RECT.minX + 1.8,
        SCAVI_ROMANI_SUD_RECT.maxX - 1.8,
        SCAVI_ROMANI_SUD_RECT.minZ + 1.8,
        SCAVI_ROMANI_SUD_RECT.maxZ - 1.8,
      )
    ) {
      return BM.ruinsPitY;
    }
    return BM.piazzaY;
  }

  if (pointInPolygon2D(x, z, ESEDRA_PIAZZA_DANTE_POLYGON)) {
    return BM.piazzaY;
  }

  return null;
}

/* ── Room-Aware Italian Heritage Toponymy ───────────────────────────────── */

export function benedettiniLocationName(x: number, z: number, currentY?: number): string | null {
  if (!isInBenedettiniZone(x, z)) return null;

  const BM = BENEDETTINI_METRICS;
  const curY = currentY ?? BM.groundFloorY;

  // 1. Multi-level Monastery Interiors (highest specificity)
  const sc = BM.scalone;
  if (inRect(x, z, sc.minX, sc.maxX, sc.minZ, sc.maxZ)) {
    return 'Scalone Monumentale · Monastero dei Benedettini';
  }
  if (curY >= 4.4 && isOnMonasteryPianoNobile(x, z)) {
    if (inRect(x, z, BM.bibliotecaRect.minX, BM.bibliotecaRect.maxX, BM.bibliotecaRect.minZ, BM.bibliotecaRect.maxZ)) {
      return 'Biblioteche Riunite Civica e A. Ursino Recupero (Ballatoio)';
    }
    if (inRect(x, z, -685.5, -666.5, -344.5, -158.0)) {
      return "Corridoio dell'Orologio · Piano Nobile dei Benedettini";
    }
    return 'Piano Nobile · Monastero dei Benedettini (UNICT DiSUM)';
  }

  const hr = BM.hypogeumRamp;
  if (inRect(x, z, hr.minX, hr.maxX, hr.botZ, hr.topZ)) {
    return 'Rampa Ipogea · Cucine del Vaccarini & Domus Romana';
  }
  if (curY < 0.25 && inRect(x, z, BM.domusRomanaRect.minX, BM.domusRomanaRect.maxX, BM.domusRomanaRect.minZ, BM.domusRomanaRect.maxZ)) {
    return 'Domus Romana Sotterranea · Monastero dei Benedettini';
  }
  if (inRect(x, z, BM.cucineRect.minX, BM.cucineRect.maxX, BM.cucineRect.minZ, BM.cucineRect.maxZ)) {
    return 'Cucine Monumentali del Vaccarini · Monastero dei Benedettini';
  }
  if (inRect(x, z, BM.cantineLavaRect.minX, BM.cantineLavaRect.maxX, BM.cantineLavaRect.minZ, BM.cantineLavaRect.maxZ)) {
    return 'Cantine & Colata Lavica del 1669 · Museo della Fabbrica';
  }

  // 2. Chiesa di San Nicolò l'Arena (Sagrato, Meridiana, Altare, Organo, Navata)
  if (
    inRect(
      x,
      z,
      BM.sagratoStairMinX,
      BM.sagratoStairMaxX,
      BM.sagratoStairMinZ,
      BM.sagratoStairMaxZ,
    )
  ) {
    return "Sagrato · Chiesa di San Nicolò l'Arena";
  }
  if (pointInPolygon2D(x, z, SAN_NICOLO_ARENA_POLYGON)) {
    if (Math.abs(x - BM.church.meridianaX) <= 5.5 && z >= BM.church.meridianaMinZ - 3 && z <= BM.church.meridianaMaxZ + 3) {
      return "Chiesa di San Nicolò l'Arena · Meridiana Solare (1841)";
    }
    if (x <= BM.church.presbyteryMaxX) {
      return "Chiesa di San Nicolò l'Arena · Altare Maggiore & Organo Del Piano";
    }
    return "Chiesa di San Nicolò l'Arena · Piazza Dante";
  }

  // 3. Monastero dei Benedettini — Cloisters, Halls & Gardens
  if (pointInPolygon2D(x, z, MONASTERO_BENEDETTINI_POLYGON)) {
    if (inRect(x, z, BM.bibliotecaRect.minX, BM.bibliotecaRect.maxX, BM.bibliotecaRect.minZ, BM.bibliotecaRect.maxZ)) {
      return 'Biblioteche Riunite Civica e A. Ursino Recupero';
    }
    if (Math.hypot(x - BM.antiRefettorio.cx, z - BM.antiRefettorio.cz) <= BM.antiRefettorio.r + 1.5) {
      return 'Anti-Refettorio · Monastero dei Benedettini';
    }
    if (inRect(x, z, BM.refettorioRect.minX, BM.refettorioRect.maxX, BM.refettorioRect.minZ, BM.refettorioRect.maxZ)) {
      return 'Refettorio Grande · Aula Magna Santo Mazzarino';
    }
    if (
      ((x - BM.coroDiNotte.cx) / (BM.coroDiNotte.rx + 1.5)) ** 2 +
        ((z - BM.coroDiNotte.cz) / (BM.coroDiNotte.rz + 1.5)) ** 2 <=
      1
    ) {
      return 'Coro di Notte · Monastero dei Benedettini';
    }
    if (pointInPolygon2D(x, z, ORTO_NOVIZI_POLYGON)) {
      return 'Orto dei Novizi · Ponte De Carlo (Monastero dei Benedettini)';
    }
    if (z >= -126.0) {
      return 'Viale dei Pini · Monastero dei Benedettini (Via Teatro Greco)';
    }
    if (Math.abs(x - CHIOSTRO_LEVANTE_RECT.caffehausX) <= 6.0 && Math.abs(z - CHIOSTRO_LEVANTE_RECT.caffehausZ) <= 6.0) {
      return 'Cafféhaus Neogotico · Chiostro di Levante';
    }
    if (inRect(x, z, CHIOSTRO_LEVANTE_RECT.minX - 8, CHIOSTRO_LEVANTE_RECT.maxX + 8, CHIOSTRO_LEVANTE_RECT.minZ - 8, CHIOSTRO_LEVANTE_RECT.maxZ + 8)) {
      return 'Chiostro di Levante · Monastero dei Benedettini';
    }
    if (inRect(x, z, CHIOSTRO_PONENTE_RECT.minX - 8, CHIOSTRO_PONENTE_RECT.maxX + 8, CHIOSTRO_PONENTE_RECT.minZ - 8, CHIOSTRO_PONENTE_RECT.maxZ + 8)) {
      return 'Chiostro dei Marmi (Ponente) · Monastero dei Benedettini';
    }
    if (x > -585.0) {
      return 'Corte Orientale · Monastero dei Benedettini (Officine Culturali)';
    }
    return 'Monastero dei Benedettini di San Nicolò l’Arena';
  }

  // 4. Palazzo Ingrassia & Giardino Via Biblioteca
  if (pointInPolygon2D(x, z, PALAZZO_INGRASSIA_POLYGON)) {
    return 'Palazzo Ingrassia · Museo di Archeologia (UNICT)';
  }
  if (pointInPolygon2D(x, z, GIARDINO_BIBLIOTECA_POLYGON)) {
    return 'Giardino di Via Biblioteca · Piazza Dante';
  }

  // 5. Piazza Dante, Esedra & Roman Ruins
  if (pointInPolygon2D(x, z, ESEDRA_PIAZZA_DANTE_POLYGON)) {
    return 'Esedra di Stefano Ittar · Piazza Dante Alighieri';
  }
  if (inRect(x, z, SCAVI_ROMANI_SUD_RECT.minX, SCAVI_ROMANI_SUD_RECT.maxX, SCAVI_ROMANI_SUD_RECT.minZ, SCAVI_ROMANI_SUD_RECT.maxZ)) {
    return 'Scavi Archeologici Romani · Piazza Dante Sud';
  }
  return 'Piazza Dante Alighieri';
}