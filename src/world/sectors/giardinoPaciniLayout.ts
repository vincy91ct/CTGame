/**
 * Pure Three.js-free 1:1 Real Catania Giardino Pacini ("Villa 'ê varagghi") &
 * Piazza Alcalà / Piazza Paolo Borsellino layout, oriented frame, walkable ground height,
 * 2D map footprints, and landmark anchors.
 *
 * Mounted directly on Catania's real 1:1 OSM urban parcel bounded by:
 *   - North: Via Beato Cardinale Giuseppe Benedetto Dusmet (facing Porta Uzeda & La Pescheria)
 *   - West:  Via Cristoforo Colombo
 *   - East:  Via Ionica / Archi della Marina / Porto viaduct approach
 *   - South: Via Alcalà
 *
 * Inside the precinct:
 *   - North half (lz ∈ [-64, +4]): Giardino Pacini with Archi della Marina viaduct, open-air
 *     Fiume Amenano canal + arched Ponticello, Busto di Giovanni Pacini central piazzetta,
 *     Chiosco Pacini, and lush Mediterranean ficus & palm groves.
 *   - South half (lz ∈ [+4, +64]): Piazza Alcalà / Piazza Paolo Borsellino directly bordering
 *     Giardino Pacini's monumental South Gate, featuring the circular Fontana di Piazza Alcalà,
 *     AMTS transit canopies, palm planters, and civic stele.
 */

import {
  createOrientedFrame,
  localToWorld,
  makeOBB,
  worldToLocal,
  type OBBData,
  type OrientedFrame,
} from '../orientedFrame';

/**
 * Authoritative rigid 2D frame aligned directly with real OSM Via Cristoforo Colombo (+Z)
 * and Via Alcalà (+X), anchored at world (88.7, 150.2), yaw = +0.58 rad (+33.23° CCW).
 */
export const GIARDINO_PACINI_FRAME: OrientedFrame = createOrientedFrame(
  88.7,
  150.2,
  0.58,
  0,
  0,
);

/** Convert Giardino Pacini / Piazza Alcalà local (lx, lz) into 1:1 Pure North world (x, z). */
export function paciniLocalToWorld(lx: number, lz: number): { x: number; z: number } {
  return localToWorld(lx, lz, GIARDINO_PACINI_FRAME);
}

/** Convert 1:1 Pure North world (wx, wz) into Giardino Pacini / Piazza Alcalà local (x, z). */
export function paciniWorldToLocal(wx: number, wz: number): { x: number; z: number } {
  const local = worldToLocal(wx, wz, GIARDINO_PACINI_FRAME);
  return { x: local.lx, z: local.lz };
}

/** Local geometry metrics (meters) for the unified Giardino Pacini + Piazza Paolo Borsellino precinct. */
export const GIARDINO_PACINI_LAYOUT = {
  /** Overall Monumental Island OBB half-extents (64 m × 132 m) */
  islandHalfW: 32.0,
  islandHalfD: 66.0,

  /** Giardino Pacini green park (north half, bordering Via Dusmet & Piazza Alcalà) */
  park: {
    minX: -30.0,
    maxX: 30.0,
    minZ: -64.0,
    maxZ: 4.0,
    baseY: 0.12,
    /** Open-air Fiume Amenano canal running N-S through the western grove */
    canalMinX: -16.4,
    canalMaxX: -12.4,
    canalMinZ: -61.5,
    canalMaxZ: 2.0,
    /** Arched pedestrian Ponticello sull'Amenano */
    bridgeMinX: -17.6,
    bridgeMaxX: -11.2,
    bridgeMinZ: -28.6,
    bridgeMaxZ: -23.4,
    bridgePeakDeltaY: 0.52,
    /** Central circular piazzetta & Busto di Giovanni Pacini */
    piazzettaX: 2.0,
    piazzettaZ: -26.0,
    piazzettaR: 10.2,
    bustX: 2.0,
    bustZ: -26.0,
    /** Monumental North Gate (toward Via Dusmet / Porta Uzeda) */
    northGateMinX: -4.6,
    northGateMaxX: 4.6,
    /** Monumental South Gate opening directly into Piazza Alcalà / Piazza Paolo Borsellino */
    southGateMinX: -6.5,
    southGateMaxX: 6.5,
    southEastGateMinX: 15.0,
    southEastGateMaxX: 24.0,
    /** West & East lateral entrances (Via Cristoforo Colombo & Via Ionica) */
    sideGateMinZ: -29.5,
    sideGateMaxZ: -22.5,
    /** Traditional Catanese Chiosco Pacini */
    chioscoX: 18.5,
    chioscoZ: -10.5,
    /** Carved stone Fontanella */
    fontanellaX: -6.5,
    fontanellaZ: -35.0,
  },

  /** 19th-century Archi della Marina viaduct spanning the northern park corridor */
  archiMarina: {
    z: -52.5,
    depth: 2.6,
    firstPierX: -27.0,
    pitch: 9.0,
    pierCount: 7, // 6 passable arches from x = -27 to +27
    pierW: 1.9,
    springH: 4.6,
  },

  /** Piazza Alcalà / Piazza Paolo Borsellino (south half, directly adjoining Giardino Pacini's south gate) */
  piazzaAlcala: {
    minX: -30.0,
    maxX: 30.0,
    minZ: 4.0,
    maxZ: 64.0,
    baseY: 0.08,
    /** Circular Fontana di Piazza Alcalà roundabout */
    fountainX: 2.5,
    fountainZ: 34.5,
    fountainR: 5.4,
    ringOuterR: 15.0,
    /** AMTS transit shelters along the west transit promenade */
    shelterX: -21.5,
    shelterZs: [18.5, 34.5, 50.5] as readonly number[],
    /** Carved civic plaque stele beside Giardino Pacini's South Gate */
    steleX: -10.2,
    steleZ: 7.0,
  },
} as const;

/** Monumental Island OBB for OSM building exclusion (zero overlap with Duomo or any Landmark). */
export const PACINI_ALCALA_ISLAND_OBB: OBBData = makeOBB(
  GIARDINO_PACINI_FRAME.originX,
  GIARDINO_PACINI_FRAME.originZ,
  GIARDINO_PACINI_LAYOUT.islandHalfW,
  GIARDINO_PACINI_LAYOUT.islandHalfD,
  GIARDINO_PACINI_FRAME.yaw,
);

/**
 * Road-mask OBBs for the pedestrian park interior & Piazza Alcalà fountain core,
 * keeping surrounding Via Dusmet, Via Cristoforo Colombo, Via Alcalà, and Via Ionica 100% intact.
 */
const PARK_CENTER_WORLD = paciniLocalToWorld(0, -30.0);
export const GIARDINO_PACINI_PARK_ROAD_MASK: OBBData = makeOBB(
  PARK_CENTER_WORLD.x,
  PARK_CENTER_WORLD.z,
  29.0,
  33.0,
  GIARDINO_PACINI_FRAME.yaw,
);

const ALCALA_CENTER_WORLD = paciniLocalToWorld(0, 34.0);
export const PIAZZA_ALCALA_CORE_ROAD_MASK: OBBData = makeOBB(
  ALCALA_CENTER_WORLD.x,
  ALCALA_CENTER_WORLD.z,
  28.0,
  28.0,
  GIARDINO_PACINI_FRAME.yaw,
);

/** World-space corner polygons for crisp 2D minimap & full-screen map rendering. */
export function getGiardinoPaciniMapGeometry(): {
  parkCorners: [number, number][];
  plazaCorners: [number, number][];
  canalLine: [[number, number], [number, number]];
  piazzettaCenter: [number, number];
  fountainCenter: [number, number];
  archiLine: [[number, number], [number, number]];
} {
  const pk = GIARDINO_PACINI_LAYOUT.park;
  const pa = GIARDINO_PACINI_LAYOUT.piazzaAlcala;
  const am = GIARDINO_PACINI_LAYOUT.archiMarina;
  const pt = (lx: number, lz: number): [number, number] => {
    const w = paciniLocalToWorld(lx, lz);
    return [w.x, w.z];
  };
  return {
    parkCorners: [
      pt(pk.minX, pk.minZ),
      pt(pk.maxX, pk.minZ),
      pt(pk.maxX, pk.maxZ),
      pt(pk.minX, pk.maxZ),
    ],
    plazaCorners: [
      pt(pa.minX, pa.minZ),
      pt(pa.maxX, pa.minZ),
      pt(pa.maxX, pa.maxZ),
      pt(pa.minX, pa.maxZ),
    ],
    canalLine: [
      pt((pk.canalMinX + pk.canalMaxX) * 0.5, pk.canalMinZ),
      pt((pk.canalMinX + pk.canalMaxX) * 0.5, pk.canalMaxZ),
    ],
    piazzettaCenter: pt(pk.piazzettaX, pk.piazzettaZ),
    fountainCenter: pt(pa.fountainX, pa.fountainZ),
    archiLine: [
      pt(am.firstPierX, am.z),
      pt(am.firstPierX + (am.pierCount - 1) * am.pitch, am.z),
    ],
  };
}

/** World-space landmarks exported for HUD, City.landmarks, and teleport catalog. */
export const GIARDINO_PACINI_LANDMARKS: readonly { name: string; x: number; z: number }[] = [
  {
    name: 'Giardino Pacini',
    ...paciniLocalToWorld(
      GIARDINO_PACINI_LAYOUT.park.piazzettaX,
      GIARDINO_PACINI_LAYOUT.park.piazzettaZ + 8.0,
    ),
  },
  {
    name: 'Archi della Marina · Giardino Pacini',
    ...paciniLocalToWorld(0, GIARDINO_PACINI_LAYOUT.archiMarina.z),
  },
  {
    name: 'Piazza Alcalà (Piazza Paolo Borsellino)',
    ...paciniLocalToWorld(
      GIARDINO_PACINI_LAYOUT.piazzaAlcala.fountainX,
      GIARDINO_PACINI_LAYOUT.piazzaAlcala.fountainZ - 14.0,
    ),
  },
].map((lm) => ({
  name: lm.name,
  x: Math.round(lm.x * 10) / 10,
  z: Math.round(lm.z * 10) / 10,
}));

/** World-space spawn/teleport anchors (standing cleanly on open paved promenades). */
export const GIARDINO_PACINI_SPAWN = paciniLocalToWorld(2.0, -10.5);
export const PIAZZA_BORSELLINO_SPAWN = paciniLocalToWorld(2.5, 19.5);

/** Ambient pedestrian stroll loops inside Giardino Pacini & Piazza Paolo Borsellino. */
export const GIARDINO_PACINI_PEDESTRIAN_LOOPS: readonly (readonly { x: number; z: number }[])[] = [
  [
    paciniLocalToWorld(-22, -40),
    paciniLocalToWorld(-22, -26),
    paciniLocalToWorld(-6, -26),
    paciniLocalToWorld(14, -26),
    paciniLocalToWorld(16, -6),
    paciniLocalToWorld(2, 2),
    paciniLocalToWorld(-6, -12),
    paciniLocalToWorld(-6, -40),
  ],
  [
    paciniLocalToWorld(-14, 14),
    paciniLocalToWorld(18, 14),
    paciniLocalToWorld(20, 52),
    paciniLocalToWorld(-14, 52),
  ],
];

/** Local-space walkable ground height for Giardino Pacini & Piazza Alcalà / Paolo Borsellino. */
export function giardinoPaciniGroundHeightLocal(lx: number, lz: number): number | null {
  const pk = GIARDINO_PACINI_LAYOUT.park;
  const pa = GIARDINO_PACINI_LAYOUT.piazzaAlcala;

  // Giardino Pacini (north half)
  if (lx >= pk.minX && lx <= pk.maxX && lz >= pk.minZ && lz <= pk.maxZ) {
    // Arched pedestrian Ponticello sull'Amenano
    if (
      lx >= pk.bridgeMinX &&
      lx <= pk.bridgeMaxX &&
      lz >= pk.bridgeMinZ &&
      lz <= pk.bridgeMaxZ
    ) {
      const halfSpan = (pk.bridgeMaxX - pk.bridgeMinX) * 0.5;
      const cx = (pk.bridgeMinX + pk.bridgeMaxX) * 0.5;
      const u = Math.max(-1, Math.min(1, (lx - cx) / halfSpan));
      return pk.baseY + pk.bridgePeakDeltaY * (1 - u * u);
    }
    // Smooth threshold ramp down to Piazza Alcalà at South Gate (lz ∈ [1.5, 4.0])
    if (lz > 1.5) {
      const t = Math.max(0, Math.min(1, (lz - 1.5) / (pk.maxZ - 1.5)));
      return pk.baseY * (1 - t) + pa.baseY * t;
    }
    return pk.baseY;
  }

  // Piazza Alcalà / Piazza Paolo Borsellino (south half)
  if (lx >= pa.minX && lx <= pa.maxX && lz > pa.minZ && lz <= pa.maxZ) {
    return pa.baseY;
  }

  return null;
}

/** World-space walkable ground height resolver for Giardino Pacini & Piazza Paolo Borsellino. */
export function giardinoPaciniGroundHeight(wx: number, wz: number): number | null {
  const local = paciniWorldToLocal(wx, wz);
  return giardinoPaciniGroundHeightLocal(local.x, local.z);
}

/** World-space place label for HUD street banner inside Giardino Pacini & Piazza Paolo Borsellino. */
export function giardinoPaciniLocationName(wx: number, wz: number): string | null {
  const { x: lx, z: lz } = paciniWorldToLocal(wx, wz);
  const pk = GIARDINO_PACINI_LAYOUT.park;
  const pa = GIARDINO_PACINI_LAYOUT.piazzaAlcala;
  const am = GIARDINO_PACINI_LAYOUT.archiMarina;

  if (
    lx >= am.firstPierX - am.pierW &&
    lx <= am.firstPierX + (am.pierCount - 1) * am.pitch + am.pierW &&
    Math.abs(lz - am.z) <= am.depth * 1.1
  ) {
    return 'Archi della Marina · Giardino Pacini';
  }
  if (lx >= pk.minX && lx <= pk.maxX && lz >= pk.minZ && lz <= pk.maxZ) {
    return 'Giardino Pacini';
  }
  if (lx >= pa.minX && lx <= pa.maxX && lz > pa.minZ && lz <= pa.maxZ) {
    return 'Piazza Alcalà · Piazza Paolo Borsellino';
  }
  return null;
}
