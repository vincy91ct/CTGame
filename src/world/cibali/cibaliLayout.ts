import type { StreetPolyline } from '../streetPolylines';
import type { VehicleType } from '../../config';
import { STADIO_METRICS, STADIO_ORIGIN } from '../stadio/stadioLayout';

/**
 * Pure Three.js-free geospatial layout for Quartiere Cibali (Catania),
 * connecting Stadio Angelo Massimino seamlessly to the rest of Catania
 * following the real Google Maps road network:
 *
 * - Via Cifali (Piazza S.M. di Gesù / V.le Regina Margherita -> Stadio South -> Piazza Bonadies)
 * - Piazza Vincenzo Spedini · Via Susanna · Via Ingegnere (Stadio North -> Piazza Cavour / Il Borgo)
 * - Via Cibele (V.le Mario Rapisardi -> Stadio Curva Nord -> Metro Cibali FCE -> V.le Lorenzo Bolano)
 * - Via Susanna Nord (Stadio East -> Metro Milo / V.le Andrea Doria / Circonvallazione)
 * - Viale Lorenzo Bolano (Circonvallazione Ovest continuation along z = -1245)
 * - Viale Mario Rapisardi (Cibali Sud arterial from Via Lago di Nicito / Plebiscito)
 * - Via Luigi Negrelli · Via Giuseppe Fava (V.le Mario Rapisardi -> Stadio Via Cifali)
 * - Via Sabato Martelli Castaldi · Piazza Bonadies (West Cibali spine)
 * - Via Cibali Alta / Via Galermo (Metro Cibali crosstown link)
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

export const CIBALI_BOUNDS = {
  minX: -725,
  maxX: -195,
  minZ: -1258,
  maxZ: -468,
} as const;

/** Key neighborhood landmarks in Quartiere Cibali calibrated to real Google Maps positions. */
export const CIBALI_LANDMARKS = {
  metroCibali: {
    name: 'Stazione Metro Cibali (FCE) · Via Cibele',
    x: -468,
    z: -1104,
    w: 18,
    d: 14,
  },
  piazzaBonadies: {
    name: 'Piazza Bonadies · Cibali',
    x: -618,
    z: -956,
    w: 28,
    d: 26,
  },
  piazzaSpediniHub: {
    name: 'Piazza Vincenzo Spedini · Stadio Angelo Massimino',
    x: STADIO_ORIGIN.x,
    z: -926.5,
  },
  viaCifaliStadio: {
    name: 'Via Cifali · Stadio Angelo Massimino',
    x: STADIO_ORIGIN.x,
    z: -806.5,
  },
} as const;

/**
 * Complete Google Maps Cibali road network joining existing Catania roads at x = -195
 * (z = -1245 Circonvallazione, z = -1000 Piazza Cavour, z = -671 Viale Regina Margherita, z = -474 Viale Mario Rapisardi).
 * `customRender: true` tells City.ts that cibaliModule.ts renders high-craft asphalt, curbs, markings & crosswalks,
 * while City.ts still mounts all of them into `trafficRoutes` & minimap/onRoad/toponymy!
 */
export const CIBALI_POLYLINES: readonly StreetPolyline[] = [
  {
    id: 'cibali_via_cifali',
    name: 'Via Cifali (Cibali · Stadio Massimino)',
    width: 8.6,
    roadClass: 'bus-corridor',
    customRender: true,
    points: [
      [-195, -671],
      [-265, -738],
      [-348, -806.5],
      [-425.5, -806.5],
      [-506, -810],
      [-578, -878],
      [-640, -942],
      [-705, -956],
    ],
  },
  {
    id: 'cibali_piazza_spedini_ingegnere',
    name: 'Piazza Vincenzo Spedini · Via Ingegnere',
    width: 8.2,
    roadClass: 'bus-corridor',
    customRender: true,
    points: [
      [-506, -926.5],
      [-425.5, -926.5],
      [-348, -926.5],
      [-276, -966],
      [-195, -1000],
    ],
  },
  {
    id: 'cibali_via_cibele',
    name: 'Via Cibele (Stadio · Metro Cibali)',
    width: 8.2,
    roadClass: 'bus-corridor',
    customRender: true,
    points: [
      [-520, -685],
      [-506, -810],
      [-506, -926.5],
      [-482, -1095],
      [-448, -1245],
    ],
  },
  {
    id: 'cibali_via_susanna',
    name: 'Via Susanna · Via Carmelo Abate',
    width: 7.6,
    roadClass: 'center',
    customRender: true,
    points: [
      [-348, -806.5],
      [-348, -926.5],
      [-318, -1065],
      [-258, -1168],
      [-195, -1245],
    ],
  },
  {
    id: 'cibali_viale_bolano',
    name: 'Viale Lorenzo Bolano (Circonvallazione Ovest)',
    width: 10.5,
    roadClass: 'peripheral',
    customRender: true,
    points: [
      [-195, -1245],
      [-448, -1245],
      [-640, -1245],
      [-715, -1245],
    ],
  },
  {
    id: 'cibali_viale_rapisardi',
    name: 'Viale Mario Rapisardi (Cibali Sud)',
    width: 9.6,
    roadClass: 'bus-corridor',
    customRender: true,
    points: [
      [-195, -474],
      [-312, -552],
      [-425, -626],
      [-520, -685],
      [-640, -762],
      [-715, -812],
    ],
  },
  {
    id: 'cibali_via_negrelli_fava',
    name: 'Via Luigi Negrelli · Via Giuseppe Fava',
    width: 7.2,
    roadClass: 'center',
    customRender: true,
    points: [
      [-425, -626],
      [-425.5, -806.5],
    ],
  },
  {
    id: 'cibali_via_castaldi',
    name: 'Via Sabato Martelli Castaldi · Piazza Bonadies',
    width: 8.0,
    roadClass: 'bus-corridor',
    customRender: true,
    points: [
      [-640, -762],
      [-640, -942],
      [-640, -1095],
      [-640, -1245],
    ],
  },
  {
    id: 'cibali_via_galermo_link',
    name: 'Via Cibali · Via Galermo (Metro Cibali)',
    width: 7.4,
    roadClass: 'center',
    customRender: true,
    points: [
      [-640, -1095],
      [-482, -1095],
      [-318, -1065],
    ],
  },
] as const;

/** Exclusion boxes registered in cataniaMasks.ts so OSM chunks never collide with bespoke Cibali streets/blocks. */
export const CIBALI_EXCLUSION_BOXES: readonly {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}[] = [
  { minX: -725, maxX: -200, minZ: -1260, maxZ: -468 },
] as const;

/** Point-to-segment squared distance helper (pure math). */
function distToSegSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  if (len2 < 1e-6) return (px - ax) * (px - ax) + (pz - az) * (pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2));
  const cx = ax + t * dx;
  const cz = az + t * dz;
  return (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
}

/** Returns true if world coordinate (x, z) sits on any Quartiere Cibali carriageway (+ optional margin). */
export function isPointOnCibaliRoad(x: number, z: number, margin = 0): boolean {
  if (
    x < CIBALI_BOUNDS.minX - margin - 8 ||
    x > CIBALI_BOUNDS.maxX + margin + 8 ||
    z < CIBALI_BOUNDS.minZ - margin - 8 ||
    z > CIBALI_BOUNDS.maxZ + margin + 8
  ) {
    return false;
  }
  for (let i = 0; i < CIBALI_POLYLINES.length; i++) {
    const poly = CIBALI_POLYLINES[i];
    const halfW = poly.width * 0.5 + margin;
    const halfW2 = halfW * halfW;
    const pts = poly.points;
    for (let j = 0; j < pts.length - 1; j++) {
      const d2 = distToSegSq(x, z, pts[j][0], pts[j][1], pts[j + 1][0], pts[j + 1][1]);
      if (d2 <= halfW2) return true;
    }
  }
  return false;
}

/** Returns true if a rectangular building footprint is 100% clear of Cibali roads, Stadio apron, Metro & Piazza Bonadies. */
function isLotClearOfRoadsAndLandmarks(lot: CibaliBuildingLot): boolean {
  const hw = lot.w * 0.5 + 3.2;
  const hd = lot.d * 0.5 + 3.2;

  // Keep clear of Stadio Angelo Massimino apron
  const stMinX = STADIO_ORIGIN.x - STADIO_METRICS.apronHalfW - 4;
  const stMaxX = STADIO_ORIGIN.x + STADIO_METRICS.apronHalfW + 4;
  const stMinZ = STADIO_ORIGIN.z - STADIO_METRICS.apronHalfD - 4;
  const stMaxZ = STADIO_ORIGIN.z + STADIO_METRICS.apronHalfD + 4;
  if (
    lot.x + hw > stMinX &&
    lot.x - hw < stMaxX &&
    lot.z + hd > stMinZ &&
    lot.z - hd < stMaxZ
  ) {
    return false;
  }

  // Keep clear of Metro Cibali pavilion & Piazza Bonadies square
  const mc = CIBALI_LANDMARKS.metroCibali;
  if (Math.abs(lot.x - mc.x) < hw + mc.w * 0.5 + 3 && Math.abs(lot.z - mc.z) < hd + mc.d * 0.5 + 3) {
    return false;
  }
  const pb = CIBALI_LANDMARKS.piazzaBonadies;
  if (Math.abs(lot.x - pb.x) < hw + pb.w * 0.5 + 2 && Math.abs(lot.z - pb.z) < hd + pb.d * 0.5 + 2) {
    return false;
  }

  // Sample corners + edge midpoints + center against every Cibali street centerline
  const samples: [number, number][] = [
    [lot.x, lot.z],
    [lot.x - hw, lot.z - hd],
    [lot.x + hw, lot.z - hd],
    [lot.x - hw, lot.z + hd],
    [lot.x + hw, lot.z + hd],
    [lot.x, lot.z - hd],
    [lot.x, lot.z + hd],
    [lot.x - hw, lot.z],
    [lot.x + hw, lot.z],
  ];
  for (const [sx, sz] of samples) {
    if (isPointOnCibaliRoad(sx, sz, 2.2)) return false;
  }
  return true;
}

/** Raw curated residential & commercial Cibali blocks framing Via Cifali, Via Cibele, Piazza Spedini, Metro Cibali & Viale Mario Rapisardi. */
const RAW_CIBALI_BUILDINGS: readonly CibaliBuildingLot[] = [
  // East of Stadio (between Via Susanna x=-348 & Existing Catania x=-195)
  { x: -292, z: -878, w: 30, d: 28, floors: 5, paletteIndex: 0, hasShops: true, shopLabel: 'BAR CIBALI' },
  { x: -242, z: -876, w: 32, d: 30, floors: 6, paletteIndex: 1, hasShops: true, shopLabel: 'PANIFICIO' },
  { x: -296, z: -838, w: 28, d: 22, floors: 4, paletteIndex: 2, hasShops: true, shopLabel: 'TABACCHI' },
  { x: -244, z: -832, w: 30, d: 24, floors: 5, paletteIndex: 3 },
  { x: -296, z: -912, w: 26, d: 18, floors: 5, paletteIndex: 4, hasShops: true, shopLabel: 'CAFFÈ SPEDINI' },
  { x: -242, z: -926, w: 28, d: 24, floors: 5, paletteIndex: 0 },

  // North-East Cibali (between Via Ingegnere z=-980 & Circonvallazione z=-1245)
  { x: -252, z: -1042, w: 32, d: 26, floors: 6, paletteIndex: 1, hasShops: true, shopLabel: 'FARMACIA' },
  { x: -248, z: -1094, w: 30, d: 28, floors: 6, paletteIndex: 2 },
  { x: -240, z: -1152, w: 28, d: 24, floors: 5, paletteIndex: 3 },
  { x: -282, z: -1202, w: 30, d: 26, floors: 7, paletteIndex: 0, hasShops: true, shopLabel: 'MARKET' },
  { x: -346, z: -1198, w: 34, d: 28, floors: 7, paletteIndex: 4 },
  { x: -400, z: -1196, w: 32, d: 28, floors: 6, paletteIndex: 1 },
  { x: -396, z: -1146, w: 32, d: 24, floors: 5, paletteIndex: 2, hasShops: true, shopLabel: 'PIZZERIA' },
  { x: -398, z: -1012, w: 34, d: 28, floors: 5, paletteIndex: 0, hasShops: true, shopLabel: 'TRATTORIA' },
  { x: -446, z: -1012, w: 30, d: 26, floors: 5, paletteIndex: 3 },
  { x: -392, z: -966, w: 30, d: 22, floors: 4, paletteIndex: 1, hasShops: true, shopLabel: 'STORE CATANIA' },
  { x: -444, z: -966, w: 28, d: 22, floors: 5, paletteIndex: 4 },

  // North-West Cibali (between Via Cibele x=-506 & Via Castaldi x=-640, north of Piazza Spedini)
  { x: -574, z: -1196, w: 34, d: 28, floors: 6, paletteIndex: 2 },
  { x: -522, z: -1196, w: 30, d: 28, floors: 6, paletteIndex: 0 },
  { x: -574, z: -1144, w: 34, d: 26, floors: 5, paletteIndex: 3, hasShops: true, shopLabel: 'PASTICCERIA' },
  { x: -524, z: -1144, w: 28, d: 24, floors: 5, paletteIndex: 1 },
  { x: -574, z: -1042, w: 34, d: 28, floors: 5, paletteIndex: 4, hasShops: true, shopLabel: 'BAR METRO' },
  { x: -528, z: -1042, w: 26, d: 26, floors: 5, paletteIndex: 0 },
  { x: -576, z: -992, w: 30, d: 24, floors: 4, paletteIndex: 2 },
  { x: -536, z: -984, w: 26, d: 24, floors: 5, paletteIndex: 1 },

  // West of Stadio (between Via Cibele x=-506 & Via Castaldi x=-640, south of Via Cifali)
  { x: -566, z: -810, w: 28, d: 24, floors: 5, paletteIndex: 0, hasShops: true, shopLabel: 'EDICOLA' },
  { x: -586, z: -766, w: 28, d: 24, floors: 5, paletteIndex: 3 },
  { x: -544, z: -754, w: 26, d: 22, floors: 4, paletteIndex: 1 },

  // South of Via Cifali (between Via Cifali & Viale Mario Rapisardi — classic Cibali Sud blocks!)
  { x: -378, z: -758, w: 30, d: 24, floors: 5, paletteIndex: 0, hasShops: true, shopLabel: 'BAR CIFALI' },
  { x: -378, z: -708, w: 30, d: 26, floors: 5, paletteIndex: 2, hasShops: true, shopLabel: 'PANINOTECA' },
  { x: -378, z: -658, w: 28, d: 22, floors: 6, paletteIndex: 4 },
  { x: -468, z: -758, w: 30, d: 24, floors: 5, paletteIndex: 1, hasShops: true, shopLabel: 'MACELLERIA' },
  { x: -468, z: -708, w: 30, d: 26, floors: 5, paletteIndex: 3 },
  { x: -326, z: -718, w: 26, d: 22, floors: 5, paletteIndex: 0 },
  { x: -326, z: -664, w: 28, d: 26, floors: 6, paletteIndex: 1, hasShops: true, shopLabel: 'FARMACIA' },
  { x: -326, z: -612, w: 28, d: 24, floors: 6, paletteIndex: 2 },
  { x: -270, z: -662, w: 30, d: 26, floors: 5, paletteIndex: 4 },
  { x: -270, z: -608, w: 30, d: 26, floors: 6, paletteIndex: 0, hasShops: true, shopLabel: 'CAFFÈ RAPISARDI' },
  { x: -270, z: -556, w: 28, d: 22, floors: 5, paletteIndex: 3 },
  { x: -226, z: -608, w: 24, d: 28, floors: 6, paletteIndex: 1 },
  { x: -226, z: -554, w: 24, d: 24, floors: 5, paletteIndex: 2 },

  // South side of Viale Mario Rapisardi & West Cibali dense urban fabric
  { x: -366, z: -532, w: 32, d: 26, floors: 6, paletteIndex: 1, hasShops: true, shopLabel: 'SUPERMERCATO' },
  { x: -454, z: -578, w: 32, d: 26, floors: 6, paletteIndex: 0 },
  { x: -548, z: -632, w: 32, d: 26, floors: 5, paletteIndex: 4 },
  { x: -598, z: -682, w: 30, d: 26, floors: 5, paletteIndex: 2 },
  { x: -678, z: -876, w: 26, d: 30, floors: 5, paletteIndex: 2 },
  { x: -678, z: -1028, w: 26, d: 30, floors: 5, paletteIndex: 3 },
  { x: -678, z: -1168, w: 28, d: 30, floors: 6, paletteIndex: 0 },
  // Extra inner Cibali infill palazzi (road-cleared automatically by filter)
  { x: -574, z: -926, w: 28, d: 24, floors: 5, paletteIndex: 3, hasShops: true },
  { x: -596, z: -1042, w: 28, d: 26, floors: 5, paletteIndex: 1 },
  { x: -540, z: -862, w: 24, d: 24, floors: 4, paletteIndex: 2 },
  { x: -314, z: -1012, w: 28, d: 24, floors: 5, paletteIndex: 4, hasShops: true },
  { x: -348, z: -1138, w: 30, d: 26, floors: 6, paletteIndex: 0 },
  { x: -436, z: -1146, w: 26, d: 24, floors: 5, paletteIndex: 1 },
  { x: -292, z: -1146, w: 28, d: 24, floors: 6, paletteIndex: 3 },
  { x: -482, z: -1196, w: 26, d: 26, floors: 6, paletteIndex: 4 },
  { x: -610, z: -1196, w: 28, d: 28, floors: 5, paletteIndex: 1 },
  { x: -610, z: -1144, w: 28, d: 24, floors: 5, paletteIndex: 2 },
  { x: -480, z: -644, w: 28, d: 24, floors: 5, paletteIndex: 0, hasShops: true },
  { x: -222, z: -768, w: 24, d: 24, floors: 5, paletteIndex: 4 },
] as const;

/** Road-cleared, stadium-cleared verified Cibali building lots. */
export const CIBALI_BUILDINGS: readonly CibaliBuildingLot[] = RAW_CIBALI_BUILDINGS.filter(
  isLotClearOfRoadsAndLandmarks,
);

/** Camera & fast-travel presets for Quartiere Cibali. */
export const CIBALI_CAMERA_PRESETS: readonly CibaliCameraPreset[] = [
  {
    id: 'cibali_metro',
    name: 'Quartiere Cibali · Metro Cibali & Via Cibele',
    shortName: 'Metro Cibali',
    category: 'Stadio & Nord',
    pos: [-526, 26, -1042],
    target: [-468, 5, -1104],
    teleportPos: [-494, -1095],
  },
  {
    id: 'cibali_piazza_bonadies',
    name: 'Piazza Bonadies · Via Cifali Ovest',
    shortName: 'P. Bonadies',
    category: 'Stadio & Nord',
    pos: [-662, 22, -918],
    target: [-618, 4, -956],
    teleportPos: [-632, -952],
  },
] as const;

/** Parked auto, moto, scooter & AMTS bus along Cibali streets, Piazza Spedini, Via Cifali & Metro Cibali. */
export const CIBALI_PARKED_VEHICLES: readonly CibaliParkedVehicle[] = [
  // Piazza Vincenzo Spedini & Stadio north side (bus AMTS 442/733, scooters, moto, cars)
  { x: -454, z: -923.8, heading: Math.PI / 2, type: 'bus' },
  { x: -404, z: -923.8, heading: -Math.PI / 2, type: 'scooter' },
  { x: -397, z: -923.8, heading: -Math.PI / 2, type: 'motorcycle' },
  { x: -378, z: -923.8, heading: Math.PI / 2, type: 'taxi' },
  // Via Cifali along the "50 Volti" mural wall
  { x: -455, z: -803.6, heading: Math.PI / 2, type: 'sedan' },
  { x: -404, z: -803.6, heading: -Math.PI / 2, type: 'scooter' },
  { x: -372, z: -803.6, heading: Math.PI / 2, type: 'van' },
  { x: -292, z: -764, heading: 0.72, type: 'scooter' },
  // Via Cibele & Stazione Metro Cibali (FCE)
  { x: -502.8, z: -870, heading: 0, type: 'sedan' },
  { x: -485.0, z: -1068, heading: Math.PI, type: 'bus' },
  { x: -479.5, z: -1104, heading: 0, type: 'scooter' },
  { x: -479.5, z: -1110, heading: 0, type: 'motorcycle' },
  // Piazza Bonadies & Viale Mario Rapisardi
  { x: -636.8, z: -956, heading: 0, type: 'taxi' },
  { x: -636.8, z: -964, heading: 0, type: 'scooter' },
  { x: -422.2, z: -708, heading: Math.PI, type: 'sedan' },
  { x: -418.0, z: -622, heading: 1.0, type: 'bus' },
  { x: -315.0, z: -556, heading: -2.1, type: 'sports' },
] as const;

/** Lively pedestrian loops populating ALL of Cibali + fans walking right into Stadio Angelo Massimino! */
export const CIBALI_PEDESTRIAN_LOOPS: readonly CibaliPedestrianLoop[] = [
  // 1. Walk-in visitors strolling from Piazza Vincenzo Spedini through the Players' Tunnel onto the track & pitch!
  {
    waypoints: [
      [STADIO_ORIGIN.x - 10, STADIO_ORIGIN.z - 49.5],
      [STADIO_ORIGIN.x, STADIO_ORIGIN.z - 48.0],
      [STADIO_ORIGIN.x, STADIO_ORIGIN.z - 25.0],
      [STADIO_ORIGIN.x + 14, STADIO_ORIGIN.z - 22.0],
      [STADIO_ORIGIN.x + 14, STADIO_ORIGIN.z + 18.0],
      [STADIO_ORIGIN.x, STADIO_ORIGIN.z + 24.0],
      [STADIO_ORIGIN.x, STADIO_ORIGIN.z - 25.0],
      [STADIO_ORIGIN.x, STADIO_ORIGIN.z - 48.0],
    ],
    count: 6,
  },
  // 2. Piazza Vincenzo Spedini & Via Ingegnere promenade
  {
    waypoints: [
      [-486, -920.5],
      [-364, -920.5],
      [-282, -960],
      [-212, -994],
      [-282, -972],
      [-364, -932.5],
      [-486, -932.5],
    ],
    count: 7,
  },
  // 3. Via Cifali "50 Volti per il Cibali" mural sidewalk walk -> Piazza Santa Maria di Gesù
  {
    waypoints: [
      [-492, -812.5],
      [-356, -812.5],
      [-272, -746],
      [-208, -682],
      [-264, -732],
      [-352, -800.5],
      [-492, -800.5],
    ],
    count: 7,
  },
  // 4. Stazione Metro Cibali (FCE) & Via Cibele commuters
  {
    waypoints: [
      [-499, -942],
      [-476, -1086],
      [-476, -1122],
      [-454, -1232],
      [-442, -1232],
      [-488, -1104],
      [-512, -942],
    ],
    count: 7,
  },
  // 5. Piazza Bonadies & Via Sabato Martelli Castaldi neighborhood walkers
  {
    waypoints: [
      [-634, -840],
      [-634, -936],
      [-612, -948],
      [-612, -968],
      [-634, -972],
      [-634, -1085],
      [-646, -1085],
      [-646, -840],
    ],
    count: 6,
  },
  // 6. Viale Mario Rapisardi & Via Negrelli shoppers
  {
    waypoints: [
      [-212, -488],
      [-318, -562],
      [-420, -632],
      [-420, -796],
      [-431, -796],
      [-431, -632],
      [-520, -692],
      [-310, -546],
    ],
    count: 7,
  },
] as const;

/**
 * Exact ground elevation (Y) in Quartiere Cibali.
 * Returns `null` outside Cibali bounds so other zones remain untouched.
 */
export function cibaliGroundHeight(x: number, z: number, sidewalkY = 0.24): number | null {
  if (
    x < CIBALI_BOUNDS.minX ||
    x > CIBALI_BOUNDS.maxX ||
    z < CIBALI_BOUNDS.minZ ||
    z > CIBALI_BOUNDS.maxZ
  ) {
    return null;
  }
  if (isPointOnCibaliRoad(x, z, 0.25)) {
    return 0.066;
  }
  // Raised basalt sidewalks flanking every Cibali street & neighborhood plazas
  if (isPointOnCibaliRoad(x, z, 3.6)) {
    return sidewalkY;
  }
  const pb = CIBALI_LANDMARKS.piazzaBonadies;
  if (Math.abs(x - pb.x) <= pb.w * 0.5 && Math.abs(z - pb.z) <= pb.d * 0.5) {
    return sidewalkY;
  }
  const mc = CIBALI_LANDMARKS.metroCibali;
  if (Math.abs(x - mc.x) <= mc.w * 0.5 + 4 && Math.abs(z - mc.z) <= mc.d * 0.5 + 4) {
    return sidewalkY;
  }
  return 0.14;
}

/**
 * High-precision toponymy for Quartiere Cibali.
 * Called right after Stadio Angelo Massimino so stadium interior/plaza names stay specific.
 */
export function cibaliLocationName(x: number, z: number): string | null {
  if (
    x < CIBALI_BOUNDS.minX ||
    x > CIBALI_BOUNDS.maxX ||
    z < CIBALI_BOUNDS.minZ ||
    z > CIBALI_BOUNDS.maxZ
  ) {
    return null;
  }

  const mc = CIBALI_LANDMARKS.metroCibali;
  if (Math.abs(x - mc.x) <= mc.w * 0.5 + 9 && Math.abs(z - mc.z) <= mc.d * 0.5 + 9) {
    return mc.name;
  }
  const pb = CIBALI_LANDMARKS.piazzaBonadies;
  if (Math.abs(x - pb.x) <= pb.w * 0.5 + 6 && Math.abs(z - pb.z) <= pb.d * 0.5 + 6) {
    return pb.name;
  }

  for (let i = 0; i < CIBALI_POLYLINES.length; i++) {
    const poly = CIBALI_POLYLINES[i];
    const halfW = poly.width * 0.5 + 3.2;
    const halfW2 = halfW * halfW;
    const pts = poly.points;
    for (let j = 0; j < pts.length - 1; j++) {
      if (distToSegSq(x, z, pts[j][0], pts[j][1], pts[j + 1][0], pts[j + 1][1]) <= halfW2) {
        return poly.name;
      }
    }
  }

  return 'Quartiere Cibali · Catania';
}
