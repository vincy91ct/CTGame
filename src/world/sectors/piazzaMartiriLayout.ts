/**
 * Pure Three.js-free 1:1 Real Catania Piazza dei Martiri della Libertà
 * ("U Chianu 'a Statua"), Historic Perimeter Palazzi (Via Vittorio Emanuele II,
 * Via Gravina/Rabbordone & Via Dusmet), Giardinetto Nord, Passeggiata alla Marina
 * ("Il Passiatore"), Via VI Aprile (SS114), and Giardino della Fontana di Proserpina
 * spatial layout.
 *
 * Every polygon and spline is calibrated directly to Catania's real 1:1 OSM road network
 * so all SS114, Via Vittorio Emanuele II, Via Dusmet, Via Rabbordone, Via Terranova,
 * and Via VI Aprile carriageways remain 100% open and drivable with zero invisible walls.
 */

import { pointInPolygon2D, type Point2D } from '../orientedFrame';

export const PIAZZA_MARTIRI_BASE_Y = 0.24;
export const PIAZZA_MARTIRI_PLAZA_Y = 0.265;
export const PIAZZA_MARTIRI_TERRACE_Y = 0.285;
export const PIAZZA_MARTIRI_LAWN_Y = 0.295;
export const GIARDINETTO_NORD_Y = 0.22;
export const PASSEGGIATA_MARINA_Y = 0.24;
export const GIARDINO_PROSERPINA_Y = 0.22;

/** Geographic center & approximate bounding dimensions of the Piazza dei Martiri oval. */
export const PIAZZA_MARTIRI_CENTER = {
  x: 781.5,
  z: -175.0,
  /** Approximate NNE-SSW tilt (~26.7° East of North) matching Via VI Aprile */
  yaw: -0.466,
  width: 68.0,
  depth: 106.0,
} as const;

/**
 * Exact 23-vertex teardrop/oval island curb polygon strictly inset ~6.2–6.5 m inward
 * from the real OSM SS114 rotary centerlines (zero carriageway encroachment).
 */
export const PIAZZA_MARTIRI_POLYGON: readonly Point2D[] = [
  [818.8, -212.2],
  [815.8, -219.5],
  [809.8, -225.4],
  [802.8, -227.6],
  [795.2, -226.4],
  [786.8, -222.5],
  [778.0, -216.6],
  [769.6, -208.6],
  [760.6, -197.6],
  [755.5, -187.4],
  [751.2, -177.2],
  [749.2, -169.5],
  [747.8, -158.8],
  [748.0, -146.2],
  [749.2, -136.4],
  [751.6, -129.0],
  [755.8, -123.6],
  [760.8, -121.0],
  [766.2, -121.4],
  [771.4, -124.2],
  [776.2, -128.8],
  [795.8, -164.8],
  [814.8, -201.6],
];

/**
 * Central diagonal light-grey stone pedestrian plaza cutting across Piazza dei Martiri
 * from the Via Vittorio Emanuele II crossing (west) to Via VI Aprile (east).
 */
export const PIAZZA_MARTIRI_CENTRAL_PLAZA_POLYGON: readonly Point2D[] = [
  [751.2, -177.2],
  [768.5, -182.8],
  [789.0, -186.2],
  [804.6, -182.0],
  [795.8, -164.8],
  [774.2, -163.0],
  [754.2, -165.6],
  [749.2, -169.5],
];

/**
 * Northern green grass lawn enclosing the paved circular monument terrace and shade trees.
 */
export const PIAZZA_MARTIRI_NORTH_LAWN_POLYGON: readonly Point2D[] = [
  [816.2, -211.4],
  [813.4, -218.2],
  [808.2, -223.4],
  [802.2, -225.4],
  [795.4, -224.4],
  [787.4, -220.6],
  [779.2, -215.0],
  [771.0, -207.4],
  [762.4, -196.8],
  [757.4, -186.8],
  [754.2, -179.4],
  [768.5, -184.4],
  [789.0, -187.8],
  [805.8, -184.2],
  [812.8, -201.0],
];

/**
 * Southern teardrop green grass lawn tapering down toward Via Dusmet / SS114.
 */
export const PIAZZA_MARTIRI_SOUTH_LAWN_POLYGON: readonly Point2D[] = [
  [750.8, -165.4],
  [774.2, -161.2],
  [792.8, -162.8],
  [774.6, -130.0],
  [770.4, -126.0],
  [765.8, -123.4],
  [761.2, -123.2],
  [757.0, -125.4],
  [753.4, -130.2],
  [751.2, -137.0],
  [750.0, -146.4],
  [749.8, -158.2],
];

/**
 * Paved circular terrace inside the northern lawn framing the Statua di Sant'Agata.
 */
export const PIAZZA_MARTIRI_MONUMENT_TERRACE = {
  x: 794.5,
  z: -203.5,
  radius: 10.6,
} as const;

/** Exact world position of the 1774 Statua di Sant'Agata su colonna romana. */
export const PIAZZA_MARTIRI_STATUE_POS: Point2D = [795.0, -204.0];

// =============================================================================
// 1B. HISTORIC PERIMETER PALAZZI & GIARDINETTO NORD (VIA VITTORIO EMANUELE II & VIA DUSMET)
// =============================================================================

export type MartiriPalazzoStyle =
  | 'dark_lava_baroque'
  | 'cream_ochre_corner'
  | 'oriental_neoclassical'
  | 'cafe_corner_modern'
  | 'dusmet_yellow'
  | 'dusmet_pink';

export interface MartiriPerimeterPalazzoSpec {
  id: string;
  name: string;
  style: MartiriPalazzoStyle;
  /** Exact world-space polygon (strictly outside active OSM carriageways). */
  polygon: readonly Point2D[];
  /** Total cornice height in meters. */
  height: number;
  /** Number of stories above ground floor. */
  upperFloors: number;
  /** Whether the palazzo carries a pitched Sicilian terracotta tile roof. */
  pitchedRoof: boolean;
  /** Optional street-facing commercial sign text. */
  signText?: string;
  /** World-space side where primary storefronts & main balcony rhythm face. */
  primaryFacing: 'east' | 'south' | 'southeast' | 'northeast';
}

/**
 * Six landmark 1:1 historic Catanese palazzi framing Piazza dei Martiri,
 * the Via Vittorio Emanuele II entrance, Via Gravina/Rabbordone, and the
 * Via Dusmet / Piazza San Francesco di Paola curve.
 */
export const PIAZZA_MARTIRI_PERIMETER_PALAZZI: readonly MartiriPerimeterPalazzoSpec[] = [
  {
    // Fills the missing OSM parcel immediately north of Via Vittorio Emanuele II
    // ("Suites&Rooms Piazza dei Martiri" — dark volcanic plaster + crisp Siracusa limestone frames)
    id: 'martiri_palazzo_nw_lava',
    name: 'Palazzo Nord-Ovest · Via Vittorio Emanuele II',
    style: 'dark_lava_baroque',
    polygon: [
      [693.5, -208.5],
      [722.2, -208.5],
      [722.2, -173.8],
      [693.5, -173.8],
    ],
    height: 15.8,
    upperFloors: 3,
    pitchedRoof: true,
    signText: 'SUITES & ROOMS · PIAZZA DEI MARTIRI',
    primaryFacing: 'east',
  },
  {
    // Replaces OSM 129117795 immediately south of Via Vittorio Emanuele II
    // ("Gelateria Pellegrino / Cassatella House" — warm cream/ochre Baroque corner)
    id: 'martiri_palazzo_sw_gelateria',
    name: 'Palazzo Sud-Ovest · Via Vittorio Emanuele II / Via Fama',
    style: 'cream_ochre_corner',
    polygon: [
      [696.8, -157.4],
      [729.6, -157.4],
      [730.4, -139.6],
      [696.8, -139.6],
    ],
    height: 14.6,
    upperFloors: 3,
    pitchedRoof: true,
    signText: 'GELATERIA PELLEGRINO · CASSATELLA',
    primaryFacing: 'east',
  },
  {
    // Fills the missing OSM corner parcel at Via Gravina / Via Rabbordone
    // ("B&B Oriental Palace" — grand 4-story cream-and-lava neoclassical facade)
    id: 'martiri_oriental_palace',
    name: 'Palazzo Orientale · Via Gravina / Via Rabbordone',
    style: 'oriental_neoclassical',
    polygon: [
      [736.5, -277.0],
      [772.0, -277.0],
      [772.0, -242.8],
      [736.5, -242.8],
    ],
    height: 17.6,
    upperFloors: 4,
    pitchedRoof: false,
    signText: 'ORIENTAL PALACE · CATANIA',
    primaryFacing: 'south',
  },
  {
    // Replaces OSM 60457976 at Via Terranova / Via Signore Ritrovato NE corner ("Caffè Costa")
    id: 'martiri_palazzo_ne_caffe',
    name: 'Palazzo Nord-Est · Via Signore Ritrovato / Via VI Aprile',
    style: 'cafe_corner_modern',
    polygon: [
      [788.4, -279.5],
      [812.5, -279.5],
      [812.5, -247.5],
      [788.4, -247.5],
    ],
    height: 18.4,
    upperFloors: 4,
    pitchedRoof: false,
    signText: 'CAFFÈ COSTA · PASTICCERIA',
    primaryFacing: 'south',
  },
  {
    // Replaces OSM 58782098 across the Via Dusmet intersection (4-story pale-yellow palazzo from Street View)
    id: 'dusmet_palazzo_giallo',
    name: 'Palazzo Neoclassico Giallo · Incrocio Via Dusmet',
    style: 'dusmet_yellow',
    polygon: [
      [727.6, -82.2],
      [756.2, -82.2],
      [756.5, -72.2],
      [743.8, -54.8],
      [727.6, -54.8],
    ],
    height: 16.4,
    upperFloors: 4,
    pitchedRoof: false,
    primaryFacing: 'southeast',
  },
  {
    // Replaces OSM 58935337 immediately north-west of the yellow palazzo (4-story pink/peach palazzo from Street View)
    id: 'dusmet_palazzo_rosa',
    name: 'Palazzo Storico Rosa · Via Dusmet / Piazza dei Martiri Sud',
    style: 'dusmet_pink',
    polygon: [
      [702.4, -107.6],
      [739.6, -107.6],
      [739.6, -86.2],
      [702.4, -86.2],
    ],
    height: 17.4,
    upperFloors: 4,
    pitchedRoof: false,
    primaryFacing: 'east',
  },
];

/**
 * Triangular landscaped pocket park ("Giardinetto Nord Piazza dei Martiri") nestled cleanly
 * between Via Rabbordone (west), the northern service road (north, z=-234.7), and the
 * SS114 rotary curve (southeast) — strictly inset clear of every carriageway.
 */
export const GIARDINETTO_NORD_POLYGON: readonly Point2D[] = [
  [735.5, -225.8],
  [773.0, -226.4],
  [765.5, -219.5],
  [756.8, -210.5],
  [748.2, -200.5],
  [736.2, -197.8],
];

// =============================================================================
// 2. PASSEGGIATA ALLA MARINA ("IL PASSIATORE") & VIA VI APRILE (SS114)
// =============================================================================

/**
 * Exact 1:1 centerline spline of the continuous pedestrian coastal promenade
 * "Passeggiata alla Marina", running from Via Dusmet / Piazza San Francesco di Paola
 * along Piazza dei Martiri East and Via VI Aprile straight into the south wing of
 * Stazione Catania Centrale.
 *
 * Strictly positioned between the eastern curb / parallel parking bays of SS114 / Via VI Aprile
 * (west) and the western volcanic-stone retaining wall of the coastal railway (east).
 */
export const PASSEGGIATA_MARINA_SPLINE: readonly Point2D[] = [
  [774.2, -55.5],
  [782.4, -85.0],
  [793.4, -120.5],
  [813.6, -162.0],
  [834.0, -204.0],
  [855.8, -245.5],
  [884.0, -286.0],
  [916.5, -327.0],
  [948.5, -366.0],
  [981.5, -403.5],
  [1014.0, -434.5],
  [1047.0, -461.5],
  [1078.5, -483.0],
];

/** Standard promenade deck half-width (meters from centerline -> 7.6 m full walkable width). */
export const PASSEGGIATA_HALF_WIDTH = 3.8;

function buildRibbonPolygon(spline: readonly Point2D[], halfWidth: number): Point2D[] {
  const left: Point2D[] = [];
  const right: Point2D[] = [];
  for (let i = 0; i < spline.length; i++) {
    const prev = spline[Math.max(0, i - 1)];
    const next = spline[Math.min(spline.length - 1, i + 1)];
    const tx = next[0] - prev[0];
    const tz = next[1] - prev[1];
    const len = Math.hypot(tx, tz) || 1;
    // Right-hand perpendicular (ESE toward railway) & left-hand (WNW toward Via VI Aprile)
    const nx = -tz / len;
    const nz = tx / len;
    left.push([+(spline[i][0] - nx * halfWidth).toFixed(2), +(spline[i][1] - nz * halfWidth).toFixed(2)]);
    right.push([+(spline[i][0] + nx * halfWidth).toFixed(2), +(spline[i][1] + nz * halfWidth).toFixed(2)]);
  }
  return [...left, ...right.reverse()];
}

/** Closed 1:1 walkable world polygon of Passeggiata alla Marina. */
export const PASSEGGIATA_MARINA_POLYGON: readonly Point2D[] = buildRibbonPolygon(
  PASSEGGIATA_MARINA_SPLINE,
  PASSEGGIATA_HALF_WIDTH,
);

/** Safe pedestrian spawn & fast-travel anchor standing on Passeggiata alla Marina overlooking Piazza dei Martiri. */
export const PASSEGGIATA_MARINA_SPAWN = {
  x: 824.0,
  z: -183.0,
} as const;

export interface ViaViAprileCrosswalkSpec {
  x: number;
  z: number;
  /** Rotation around Y in radians (stripe direction perpendicular to roadway). */
  yaw: number;
  span: number;
  width: number;
}

/** Crisp white zebra pedestrian crosswalks linking Via VI Aprile, Piazza dei Martiri & Passeggiata alla Marina. */
export const VIA_VI_APRILE_CROSSWALKS: readonly ViaViAprileCrosswalkSpec[] = [
  // Via Dusmet south crossing at start of Passeggiata alla Marina (visible in Street View image_eb33d458.png)
  { x: 767.0, z: -69.5, yaw: 0.25, span: 10.5, width: 3.4 },
  // Piazza dei Martiri NE / Via Signore Ritrovato junction
  { x: 834.8, z: -241.5, yaw: 0.62, span: 15.5, width: 3.6 },
  // Mid-Via VI Aprile crossing
  { x: 896.5, z: -328.5, yaw: 0.64, span: 16.0, width: 3.4 },
  // Via Tezzano / Via VI Aprile crossing
  { x: 954.0, z: -406.5, yaw: 0.64, span: 16.5, width: 3.6 },
  // Via Platamone / Giardino di Proserpina south entry
  { x: 991.5, z: -456.0, yaw: 0.64, span: 16.5, width: 3.6 },
  // Piazza Papa Giovanni XXIII / Stazione approach crossing
  { x: 1022.5, z: -498.5, yaw: 0.64, span: 16.0, width: 3.8 },
];

/**
 * Mature shade plane trees lining the western sidewalk of Via VI Aprile (SS114),
 * strictly clear of the southbound carriageway (`[1023.5,-509.8] -> [819.2,-242.6]`).
 */
export const VIA_VI_APRILE_WEST_TREES: readonly [number, number, number][] = [
  [843.5, -284.0, 1.06],
  [856.0, -301.0, 1.12],
  [869.5, -319.0, 1.05],
  [883.0, -337.0, 1.1],
  [902.0, -361.0, 1.08],
  [916.5, -379.5, 1.12],
  [930.5, -397.5, 1.04],
  [948.0, -420.5, 1.08],
  [964.5, -442.0, 1.12],
  [981.0, -464.5, 1.06],
  [998.0, -487.5, 1.08],
];

// =============================================================================
// 3. GIARDINO DELLA FONTANA DI PROSERPINA (BETWEEN VIA VI APRILE, PASSEGGIATA & STAZIONE)
// =============================================================================

/**
 * Main triangular green park ("Giardino della Fontana di Proserpina Sud") nestled cleanly
 * between Via VI Aprile (west), Passeggiata alla Marina (east), and the Stazione forecourt lane (north).
 * Strictly inset >= 4 m from every active OSM road centerline.
 */
export const GIARDINO_PROSERPINA_SOUTH_POLYGON: readonly Point2D[] = [
  [992.5, -433.5],
  [1018.0, -470.0],
  [1031.5, -486.0],
  [1049.5, -497.0],
  [1068.5, -503.0],
  [1073.5, -492.5],
  [1048.5, -472.0],
  [1016.5, -447.0],
];

/**
 * Paved stone viewing terrace directly encircling Fontana del Ratto di Proserpina (`x=1052, z=-488`)
 * inside the triangular Giardino di Proserpina park (keeping the Stazione AMTS bus lanes 100% open).
 */
export const GIARDINO_PROSERPINA_FOUNTAIN_POLYGON: readonly Point2D[] = [
  [1042.5, -488.0],
  [1045.2, -481.2],
  [1052.0, -478.5],
  [1058.8, -481.2],
  [1061.5, -488.0],
  [1058.8, -494.8],
  [1052.0, -497.5],
  [1045.2, -494.8],
];

/** Safe open stone pedestrian plaza spawn/teleport point facing the statue & Via Vittorio Emanuele II. */
export const PIAZZA_MARTIRI_SPAWN = {
  x: 775.5,
  z: -175.5,
} as const;

/** Landmarks exported to City.landmarks for HUD/navigation. */
export const PIAZZA_MARTIRI_LANDMARKS: readonly { name: string; x: number; z: number }[] = [
  { name: 'Piazza dei Martiri della Libertà', x: PIAZZA_MARTIRI_SPAWN.x, z: PIAZZA_MARTIRI_SPAWN.z },
  {
    name: "Statua di Sant'Agata · Piazza dei Martiri",
    x: PIAZZA_MARTIRI_STATUE_POS[0],
    z: PIAZZA_MARTIRI_STATUE_POS[1],
  },
  {
    name: 'Passeggiata alla Marina',
    x: PASSEGGIATA_MARINA_SPAWN.x,
    z: PASSEGGIATA_MARINA_SPAWN.z,
  },
];

/** World-space map geometry exported for crisp 2D Full Map and HUD Minimap rendering. */
export function getPiazzaMartiriMapGeometry(): {
  outerPolygon: [number, number][];
  northLawn: [number, number][];
  southLawn: [number, number][];
  centralPlaza: [number, number][];
  terraceCenter: [number, number];
  terraceRadius: number;
  statuePos: [number, number];
  giardinettoNord: [number, number][];
  passeggiataPolygon: [number, number][];
  passeggiataSpline: [number, number][];
  giardinoProserpinaSouth: [number, number][];
  giardinoProserpinaFountain: [number, number][];
  perimeterPalazzi: { id: string; polygon: [number, number][] }[];
} {
  return {
    outerPolygon: PIAZZA_MARTIRI_POLYGON.map(([x, z]) => [x, z]),
    northLawn: PIAZZA_MARTIRI_NORTH_LAWN_POLYGON.map(([x, z]) => [x, z]),
    southLawn: PIAZZA_MARTIRI_SOUTH_LAWN_POLYGON.map(([x, z]) => [x, z]),
    centralPlaza: PIAZZA_MARTIRI_CENTRAL_PLAZA_POLYGON.map(([x, z]) => [x, z]),
    terraceCenter: [PIAZZA_MARTIRI_MONUMENT_TERRACE.x, PIAZZA_MARTIRI_MONUMENT_TERRACE.z],
    terraceRadius: PIAZZA_MARTIRI_MONUMENT_TERRACE.radius,
    statuePos: [PIAZZA_MARTIRI_STATUE_POS[0], PIAZZA_MARTIRI_STATUE_POS[1]],
    giardinettoNord: GIARDINETTO_NORD_POLYGON.map(([x, z]) => [x, z]),
    passeggiataPolygon: PASSEGGIATA_MARINA_POLYGON.map(([x, z]) => [x, z]),
    passeggiataSpline: PASSEGGIATA_MARINA_SPLINE.map(([x, z]) => [x, z]),
    giardinoProserpinaSouth: GIARDINO_PROSERPINA_SOUTH_POLYGON.map(([x, z]) => [x, z]),
    giardinoProserpinaFountain: GIARDINO_PROSERPINA_FOUNTAIN_POLYGON.map(([x, z]) => [x, z]),
    perimeterPalazzi: PIAZZA_MARTIRI_PERIMETER_PALAZZI.map((p) => ({
      id: p.id,
      polygon: p.polygon.map(([x, z]) => [x, z]),
    })),
  };
}

/**
 * Pure world-space walkable ground height resolver inside Piazza dei Martiri della Libertà,
 * Giardinetto Nord, Passeggiata alla Marina, and Giardino della Fontana di Proserpina.
 * Returns `null` everywhere on active OSM roads so SS114 / Via VI Aprile / Via Dusmet
 * retain their exact flush asphalt elevation.
 */
export function piazzaMartiriGroundHeight(wx: number, wz: number): number | null {
  // 1. Piazza dei Martiri oval island
  if (pointInPolygon2D(wx, wz, PIAZZA_MARTIRI_POLYGON)) {
    const dStatue = Math.hypot(wx - PIAZZA_MARTIRI_STATUE_POS[0], wz - PIAZZA_MARTIRI_STATUE_POS[1]);
    if (dStatue <= 2.3) return PIAZZA_MARTIRI_TERRACE_Y + 0.44;
    if (dStatue <= 3.1) return PIAZZA_MARTIRI_TERRACE_Y + 0.22;

    const dTerrace = Math.hypot(
      wx - PIAZZA_MARTIRI_MONUMENT_TERRACE.x,
      wz - PIAZZA_MARTIRI_MONUMENT_TERRACE.z,
    );
    if (dTerrace <= PIAZZA_MARTIRI_MONUMENT_TERRACE.radius) {
      return PIAZZA_MARTIRI_TERRACE_Y;
    }

    if (pointInPolygon2D(wx, wz, PIAZZA_MARTIRI_CENTRAL_PLAZA_POLYGON)) {
      return PIAZZA_MARTIRI_PLAZA_Y;
    }

    if (
      pointInPolygon2D(wx, wz, PIAZZA_MARTIRI_NORTH_LAWN_POLYGON) ||
      pointInPolygon2D(wx, wz, PIAZZA_MARTIRI_SOUTH_LAWN_POLYGON)
    ) {
      return PIAZZA_MARTIRI_LAWN_Y;
    }

    return PIAZZA_MARTIRI_BASE_Y;
  }

  // 2. Giardinetto Nord Piazza dei Martiri
  if (pointInPolygon2D(wx, wz, GIARDINETTO_NORD_POLYGON)) {
    return GIARDINETTO_NORD_Y;
  }

  // 3. Continuous Passeggiata alla Marina pedestrian promenade
  if (pointInPolygon2D(wx, wz, PASSEGGIATA_MARINA_POLYGON)) {
    return PASSEGGIATA_MARINA_Y;
  }

  // 4. Giardino della Fontana di Proserpina (south triangular pine park)
  if (pointInPolygon2D(wx, wz, GIARDINO_PROSERPINA_SOUTH_POLYGON)) {
    return GIARDINO_PROSERPINA_Y;
  }

  return null;
}

/**
 * Pure world-space HUD place name resolver for Piazza dei Martiri, Giardinetto Nord,
 * Passeggiata alla Marina, and Giardino della Fontana di Proserpina.
 */
export function piazzaMartiriLocationName(wx: number, wz: number): string | null {
  if (pointInPolygon2D(wx, wz, PIAZZA_MARTIRI_POLYGON)) {
    const dStatue = Math.hypot(wx - PIAZZA_MARTIRI_STATUE_POS[0], wz - PIAZZA_MARTIRI_STATUE_POS[1]);
    if (dStatue <= 13.0) {
      return "Monumento a Sant'Agata · Piazza dei Martiri";
    }
    return 'Piazza dei Martiri della Libertà';
  }
  if (pointInPolygon2D(wx, wz, GIARDINETTO_NORD_POLYGON)) {
    return 'Giardinetto · Piazza dei Martiri della Libertà';
  }
  if (pointInPolygon2D(wx, wz, PASSEGGIATA_MARINA_POLYGON)) {
    return 'Passeggiata alla Marina';
  }
  if (pointInPolygon2D(wx, wz, GIARDINO_PROSERPINA_SOUTH_POLYGON)) {
    return 'Giardino della Fontana di Proserpina · Via VI Aprile';
  }
  return null;
}
