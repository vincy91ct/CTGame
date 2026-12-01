import type { StreetPolyline } from '../streetPolylines';
import type { VehicleType } from '../../config';
import { STADIO_METRICS, STADIO_ORIGIN } from '../stadio/stadioLayout';
import { CATANIA_Z, etneaLocalToWorld } from '../duomoEtneaLayout';
import { latLonToWorld } from '../geoProjection';

/**
 * Pure Three.js-free 1:1 Pure Geographic North geospatial layout for Quartiere Cibali (Catania),
 * anchored directly around 1:1 `STADIO_ORIGIN` (~(-1355.8, -1526.9)) and stitched seamlessly
 * to Piazza Santa Maria di Gesù, Piazza Cavour / Il Borgo, Circonvallazione Ovest, and Nesima.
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

function etneaPt(lx: number, lz: number): [number, number] {
  const p = etneaLocalToWorld(lx, lz);
  return [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10];
}

function r1(v: number): number {
  return Math.round(v * 10) / 10;
}

// Authoritative 1:1 Stadio Angelo Massimino center & perimeter road coordinates
const SX = STADIO_ORIGIN.x; // ~ -1355.8
const SZ = STADIO_ORIGIN.z; // ~ -1526.9
const VIA_CIFALI_Z = r1(SZ + STADIO_METRICS.apronHalfD + 6.5); // south flank (~ -1466.4)
const PIAZZA_SPEDINI_Z = r1(SZ - STADIO_METRICS.apronHalfD - 6.5); // north flank (~ -1587.4)
const VIA_CIBELE_X = r1(SX - STADIO_METRICS.apronHalfW - 7.5); // west flank (~ -1436.3)
const VIA_SUSANNA_X = r1(SX + STADIO_METRICS.apronHalfW + 7.5); // east flank (~ -1275.3)

// True 1:1 connectors to adjacent districts (Plebiscito, Via Etnea, Borgo Nord, Ovest Nesima)
const PT_SM_GESU = geoPt(37.5119, 15.0795);
const PT_BORGO_W = etneaPt(-98.0, CATANIA_Z.piazzaCavourBorgo);
const PT_CIRCONVALLAZIONE_W = etneaPt(-98.0, CATANIA_Z.circonvallazione);
const PT_BOLANO_MID: [number, number] = [r1(SX - 80), r1(SZ - 560)];
const PT_BOLANO_W: [number, number] = [r1(SX - 340), r1(SZ - 560)];
const PT_CASTALDI_X = r1(SX - 255);
const PT_BONADIES_Z = r1(SZ - 92);
const PT_METRO_X = r1(VIA_CIBELE_X + 24);
const PT_METRO_Z = r1(SZ - 260);
const PT_RAPISARDI_E = geoPt(37.5082, 15.0762);
const PT_RAPISARDI_S: [number, number] = [r1(SX), r1(SZ + 245)];
const PT_RAPISARDI_W: [number, number] = [PT_CASTALDI_X, r1(SZ + 130)];
const PT_RAPISARDI_NESIMA: [number, number] = [r1(SX - 360), r1(SZ + 75)];

/** Key neighborhood landmarks in Quartiere Cibali calibrated to exact 1:1 positions around Stadio Massimino. */
export const CIBALI_LANDMARKS = {
  metroCibali: {
    name: 'Stazione Metro Cibali (FCE) · Via Cibele',
    x: r1(PT_METRO_X + 18),
    z: PT_METRO_Z,
    w: 18,
    d: 14,
  },
  piazzaBonadies: {
    name: 'Piazza Bonadies · Cibali',
    x: r1(PT_CASTALDI_X + 24),
    z: PT_BONADIES_Z,
    w: 28,
    d: 26,
  },
  piazzaSpediniHub: {
    name: 'Piazza Vincenzo Spedini · Stadio Angelo Massimino',
    x: SX,
    z: PIAZZA_SPEDINI_Z,
  },
  viaCifaliStadio: {
    name: 'Via Cifali · Stadio Angelo Massimino',
    x: SX,
    z: VIA_CIFALI_Z,
  },
} as const;

export const CIBALI_POLYLINES: readonly StreetPolyline[] = [
  {
    id: 'cibali_via_cifali',
    name: 'Via Cifali (Cibali · Stadio Massimino)',
    width: 8.6,
    roadClass: 'bus-corridor',
    customRender: true,
    points: [
      PT_SM_GESU,
      [r1((PT_SM_GESU[0] + VIA_SUSANNA_X) * 0.5), r1((PT_SM_GESU[1] + VIA_CIFALI_Z) * 0.5)],
      [VIA_SUSANNA_X, VIA_CIFALI_Z],
      [SX, VIA_CIFALI_Z],
      [VIA_CIBELE_X, VIA_CIFALI_Z],
      [r1(SX - 175), r1(SZ - 25)],
      [PT_CASTALDI_X, PT_BONADIES_Z],
      [r1(PT_CASTALDI_X - 85), r1(PT_BONADIES_Z - 14)],
    ],
  },
  {
    id: 'cibali_piazza_spedini_ingegnere',
    name: 'Piazza Vincenzo Spedini · Via Ingegnere',
    width: 8.2,
    roadClass: 'bus-corridor',
    customRender: true,
    points: [
      [VIA_CIBELE_X, PIAZZA_SPEDINI_Z],
      [SX, PIAZZA_SPEDINI_Z],
      [VIA_SUSANNA_X, PIAZZA_SPEDINI_Z],
      [r1((VIA_SUSANNA_X + PT_BORGO_W[0]) * 0.5), r1((PIAZZA_SPEDINI_Z + PT_BORGO_W[1]) * 0.5)],
      PT_BORGO_W,
    ],
  },
  {
    id: 'cibali_via_cibele',
    name: 'Via Cibele (Stadio · Metro Cibali)',
    width: 8.2,
    roadClass: 'bus-corridor',
    customRender: true,
    points: [
      [r1(VIA_CIBELE_X - 18), r1(SZ + 185)],
      [VIA_CIBELE_X, VIA_CIFALI_Z],
      [VIA_CIBELE_X, PIAZZA_SPEDINI_Z],
      [PT_METRO_X, PT_METRO_Z],
      PT_BOLANO_MID,
    ],
  },
  {
    id: 'cibali_via_susanna',
    name: 'Via Susanna · Via Carmelo Abate',
    width: 7.6,
    roadClass: 'center',
    customRender: true,
    points: [
      [VIA_SUSANNA_X, VIA_CIFALI_Z],
      [VIA_SUSANNA_X, PIAZZA_SPEDINI_Z],
      [r1(VIA_SUSANNA_X + 40), r1(SZ - 255)],
      [r1((VIA_SUSANNA_X + PT_CIRCONVALLAZIONE_W[0]) * 0.5), r1((SZ - 320 + PT_CIRCONVALLAZIONE_W[1]) * 0.5)],
      PT_CIRCONVALLAZIONE_W,
    ],
  },
  {
    id: 'cibali_viale_bolano',
    name: 'Viale Lorenzo Bolano (Circonvallazione Ovest)',
    width: 10.5,
    roadClass: 'peripheral',
    customRender: true,
    points: [
      PT_CIRCONVALLAZIONE_W,
      [r1((PT_CIRCONVALLAZIONE_W[0] + PT_BOLANO_MID[0]) * 0.5), r1((PT_CIRCONVALLAZIONE_W[1] + PT_BOLANO_MID[1]) * 0.5)],
      PT_BOLANO_MID,
      [PT_CASTALDI_X, PT_BOLANO_MID[1]],
      PT_BOLANO_W,
    ],
  },
  {
    id: 'cibali_viale_rapisardi',
    name: 'Viale Mario Rapisardi (Cibali Sud)',
    width: 9.6,
    roadClass: 'bus-corridor',
    customRender: true,
    points: [
      PT_RAPISARDI_E,
      [r1((PT_RAPISARDI_E[0] + PT_RAPISARDI_S[0]) * 0.5), r1((PT_RAPISARDI_E[1] + PT_RAPISARDI_S[1]) * 0.5)],
      PT_RAPISARDI_S,
      [r1(VIA_CIBELE_X - 18), r1(SZ + 185)],
      PT_RAPISARDI_W,
      PT_RAPISARDI_NESIMA,
    ],
  },
  {
    id: 'cibali_via_negrelli_fava',
    name: 'Via Luigi Negrelli · Via Giuseppe Fava',
    width: 7.2,
    roadClass: 'center',
    customRender: true,
    points: [
      PT_RAPISARDI_S,
      [SX, VIA_CIFALI_Z],
    ],
  },
  {
    id: 'cibali_via_castaldi',
    name: 'Via Sabato Martelli Castaldi · Piazza Bonadies',
    width: 8.0,
    roadClass: 'bus-corridor',
    customRender: true,
    points: [
      PT_RAPISARDI_W,
      [PT_CASTALDI_X, PT_BONADIES_Z],
      [PT_CASTALDI_X, PT_METRO_Z],
      [PT_CASTALDI_X, PT_BOLANO_MID[1]],
    ],
  },
  {
    id: 'cibali_via_galermo_link',
    name: 'Via Cibali · Via Galermo (Metro Cibali)',
    width: 7.4,
    roadClass: 'center',
    customRender: true,
    points: [
      [PT_CASTALDI_X, PT_METRO_Z],
      [PT_METRO_X, PT_METRO_Z],
      [r1(VIA_SUSANNA_X + 40), r1(SZ - 255)],
    ],
  },
] as const;

function computeCibaliBounds() {
  let minX = STADIO_ORIGIN.x - STADIO_METRICS.apronHalfW - 40;
  let maxX = STADIO_ORIGIN.x + STADIO_METRICS.apronHalfW + 40;
  let minZ = STADIO_ORIGIN.z - STADIO_METRICS.apronHalfD - 40;
  let maxZ = STADIO_ORIGIN.z + STADIO_METRICS.apronHalfD + 40;
  for (const poly of CIBALI_POLYLINES) {
    const pad = poly.width * 0.5 + 12;
    for (const [x, z] of poly.points) {
      if (x - pad < minX) minX = x - pad;
      if (x + pad > maxX) maxX = x + pad;
      if (z - pad < minZ) minZ = z - pad;
      if (z + pad > maxZ) maxZ = z + pad;
    }
  }
  return {
    minX: Math.floor(minX),
    maxX: Math.ceil(maxX),
    minZ: Math.floor(minZ),
    maxZ: Math.ceil(maxZ),
  } as const;
}

export const CIBALI_BOUNDS = computeCibaliBounds();

/** Tight exclusion box around the curated Stadio + inner Cibali bespoke lots (never overlaps Via Etnea or Benedettini). */
export const CIBALI_EXCLUSION_BOXES: readonly {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}[] = [
  {
    minX: Math.floor(SX - 300),
    maxX: Math.ceil(SX + 220),
    minZ: Math.floor(SZ - 390),
    maxZ: Math.ceil(SZ + 275),
  },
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

  const mc = CIBALI_LANDMARKS.metroCibali;
  if (Math.abs(lot.x - mc.x) < hw + mc.w * 0.5 + 3 && Math.abs(lot.z - mc.z) < hd + mc.d * 0.5 + 3) {
    return false;
  }
  const pb = CIBALI_LANDMARKS.piazzaBonadies;
  if (Math.abs(lot.x - pb.x) < hw + pb.w * 0.5 + 2 && Math.abs(lot.z - pb.z) < hd + pb.d * 0.5 + 2) {
    return false;
  }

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

function lot(
  dx: number,
  dz: number,
  w: number,
  d: number,
  floors: number,
  paletteIndex: number,
  hasShops?: boolean,
  shopLabel?: string,
): CibaliBuildingLot {
  return {
    x: r1(SX + dx),
    z: r1(SZ + dz),
    w,
    d,
    floors,
    paletteIndex,
    hasShops,
    shopLabel,
  };
}

/** Curated residential & commercial Cibali blocks framing Via Cifali, Via Cibele, Piazza Spedini, Metro Cibali & Viale Rapisardi. */
const RAW_CIBALI_BUILDINGS: readonly CibaliBuildingLot[] = [
  // East of Stadio (along Via Susanna)
  lot(132, -12, 30, 28, 5, 0, true, 'BAR CIBALI'),
  lot(182, -10, 32, 30, 6, 1, true, 'PANIFICIO'),
  lot(132, 28, 28, 22, 4, 2, true, 'TABACCHI'),
  lot(182, 32, 30, 24, 5, 3),
  lot(132, -46, 26, 18, 5, 4, true, 'CAFFÈ SPEDINI'),
  lot(182, -56, 28, 24, 5, 0),

  // North of Stadio (between Piazza Spedini & Metro Cibali / Via Galermo)
  lot(162, -165, 32, 26, 6, 1, true, 'FARMACIA'),
  lot(166, -215, 30, 28, 6, 2),
  lot(142, -315, 30, 26, 7, 0, true, 'MARKET'),
  lot(76, -315, 34, 28, 7, 4),
  lot(22, -315, 32, 28, 6, 1),
  lot(26, -210, 32, 24, 5, 2, true, 'PIZZERIA'),
  lot(28, -148, 34, 28, 5, 0, true, 'TRATTORIA'),
  lot(-22, -148, 30, 26, 5, 3),
  lot(32, -100, 30, 22, 4, 1, true, 'STORE CATANIA'),
  lot(-20, -100, 28, 22, 5, 4),

  // North-West Cibali (between Via Cibele & Via Castaldi)
  lot(-165, -315, 34, 28, 6, 2),
  lot(-112, -315, 30, 28, 6, 0),
  lot(-165, -210, 34, 26, 5, 3, true, 'PASTICCERIA'),
  lot(-165, -158, 34, 28, 5, 4, true, 'BAR METRO'),
  lot(-115, -158, 26, 26, 5, 0),
  lot(-165, -110, 30, 24, 4, 2),
  lot(-120, -106, 26, 24, 5, 1),

  // West of Stadio (south of Via Cifali)
  lot(-165, 40, 28, 24, 5, 0, true, 'EDICOLA'),
  lot(-185, 90, 28, 24, 5, 3),
  lot(-138, 102, 26, 22, 4, 1),

  // South of Via Cifali (between Via Cifali & Viale Mario Rapisardi)
  lot(48, 112, 30, 24, 5, 0, true, 'BAR CIFALI'),
  lot(48, 162, 30, 26, 5, 2, true, 'PANINOTECA'),
  lot(48, 210, 28, 22, 6, 4),
  lot(-48, 112, 30, 24, 5, 1, true, 'MACELLERIA'),
  lot(-48, 162, 30, 26, 5, 3),
  lot(100, 148, 28, 24, 5, 0),
  lot(100, 200, 28, 26, 6, 1, true, 'FARMACIA'),
  lot(156, 200, 30, 26, 5, 4),
  lot(156, 248, 30, 26, 6, 0, true, 'CAFFÈ RAPISARDI'),

  // West of Via Castaldi
  lot(-292, -16, 26, 30, 5, 2),
  lot(-292, -168, 26, 30, 5, 3),
  lot(-292, -310, 28, 30, 6, 0),
  // Extra inner Cibali infill palazzi
  lot(-165, -46, 28, 24, 5, 3, true),
  lot(76, -158, 28, 24, 5, 4, true),
  lot(76, -210, 30, 26, 6, 0),
  lot(-20, -210, 26, 24, 5, 1),
  lot(-68, -315, 26, 26, 6, 4),
  lot(-204, -315, 28, 28, 5, 1),
  lot(-50, 212, 28, 24, 5, 0, true),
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
    pos: [r1(CIBALI_LANDMARKS.metroCibali.x - 58), 26, r1(CIBALI_LANDMARKS.metroCibali.z + 62)],
    target: [CIBALI_LANDMARKS.metroCibali.x, 5, CIBALI_LANDMARKS.metroCibali.z],
    teleportPos: [PT_METRO_X, PT_METRO_Z],
  },
  {
    id: 'cibali_piazza_bonadies',
    name: 'Piazza Bonadies · Via Cifali Ovest',
    shortName: 'P. Bonadies',
    category: 'Stadio & Nord',
    pos: [r1(CIBALI_LANDMARKS.piazzaBonadies.x - 44), 22, r1(CIBALI_LANDMARKS.piazzaBonadies.z + 38)],
    target: [CIBALI_LANDMARKS.piazzaBonadies.x, 4, CIBALI_LANDMARKS.piazzaBonadies.z],
    teleportPos: [r1(PT_CASTALDI_X + 8), PT_BONADIES_Z],
  },
] as const;

/** Parked auto, moto, scooter & AMTS bus along Cibali streets, Piazza Spedini, Via Cifali & Metro Cibali. */
export const CIBALI_PARKED_VEHICLES: readonly CibaliParkedVehicle[] = [
  { x: r1(SX - 28), z: r1(PIAZZA_SPEDINI_Z + 2.8), heading: Math.PI / 2, type: 'bus' },
  { x: r1(SX + 22), z: r1(PIAZZA_SPEDINI_Z + 2.8), heading: -Math.PI / 2, type: 'scooter' },
  { x: r1(SX + 29), z: r1(PIAZZA_SPEDINI_Z + 2.8), heading: -Math.PI / 2, type: 'motorcycle' },
  { x: r1(SX + 48), z: r1(PIAZZA_SPEDINI_Z + 2.8), heading: Math.PI / 2, type: 'taxi' },
  { x: r1(SX - 29), z: r1(VIA_CIFALI_Z + 2.8), heading: Math.PI / 2, type: 'sedan' },
  { x: r1(SX + 22), z: r1(VIA_CIFALI_Z + 2.8), heading: -Math.PI / 2, type: 'scooter' },
  { x: r1(SX + 54), z: r1(VIA_CIFALI_Z + 2.8), heading: Math.PI / 2, type: 'van' },
  { x: r1(VIA_CIBELE_X + 3.0), z: r1(SZ), heading: 0, type: 'sedan' },
  { x: r1(PT_METRO_X - 3.0), z: r1(PT_METRO_Z + 24), heading: Math.PI, type: 'bus' },
  { x: r1(PT_METRO_X + 3.0), z: PT_METRO_Z, heading: 0, type: 'scooter' },
  { x: r1(PT_METRO_X + 3.0), z: r1(PT_METRO_Z - 6), heading: 0, type: 'motorcycle' },
  { x: r1(PT_CASTALDI_X + 3.2), z: PT_BONADIES_Z, heading: 0, type: 'taxi' },
  { x: r1(PT_CASTALDI_X + 3.2), z: r1(PT_BONADIES_Z - 8), heading: 0, type: 'scooter' },
  { x: r1(SX + 3.0), z: r1(SZ + 150), heading: Math.PI, type: 'sedan' },
  { x: r1(SX + 12), z: r1(SZ + 242), heading: 1.0, type: 'bus' },
] as const;

/** Lively pedestrian loops populating Cibali + fans walking right into Stadio Angelo Massimino! */
export const CIBALI_PEDESTRIAN_LOOPS: readonly CibaliPedestrianLoop[] = [
  // 1. Walk-in visitors strolling from Piazza Vincenzo Spedini through the Players' Tunnel onto the track & pitch!
  {
    waypoints: [
      [SX - 10, SZ - 49.5],
      [SX, SZ - 48.0],
      [SX, SZ - 25.0],
      [SX + 14, SZ - 22.0],
      [SX + 14, SZ + 18.0],
      [SX, SZ + 24.0],
      [SX, SZ - 25.0],
      [SX, SZ - 48.0],
    ],
    count: 6,
  },
  // 2. Piazza Vincenzo Spedini promenade
  {
    waypoints: [
      [r1(SX - 60), r1(PIAZZA_SPEDINI_Z + 6)],
      [r1(SX + 62), r1(PIAZZA_SPEDINI_Z + 6)],
      [r1(SX + 62), r1(PIAZZA_SPEDINI_Z - 6)],
      [r1(SX - 60), r1(PIAZZA_SPEDINI_Z - 6)],
    ],
    count: 7,
  },
  // 3. Via Cifali "50 Volti per il Cibali" mural sidewalk walk
  {
    waypoints: [
      [r1(SX - 66), r1(VIA_CIFALI_Z - 6)],
      [r1(SX + 68), r1(VIA_CIFALI_Z - 6)],
      [r1(SX + 68), r1(VIA_CIFALI_Z + 6)],
      [r1(SX - 66), r1(VIA_CIFALI_Z + 6)],
    ],
    count: 7,
  },
  // 4. Stazione Metro Cibali (FCE) & Via Cibele commuters
  {
    waypoints: [
      [r1(VIA_CIBELE_X + 6), r1(PIAZZA_SPEDINI_Z - 16)],
      [r1(PT_METRO_X + 6), r1(PT_METRO_Z + 12)],
      [r1(PT_METRO_X + 6), r1(PT_METRO_Z - 24)],
      [r1(PT_METRO_X - 6), r1(PT_METRO_Z - 24)],
      [r1(VIA_CIBELE_X - 6), r1(PIAZZA_SPEDINI_Z - 16)],
    ],
    count: 7,
  },
  // 5. Piazza Bonadies & Via Sabato Martelli Castaldi neighborhood walkers
  {
    waypoints: [
      [r1(PT_CASTALDI_X + 6), r1(PT_BONADIES_Z + 60)],
      [r1(PT_CASTALDI_X + 6), r1(PT_BONADIES_Z + 12)],
      [r1(PT_CASTALDI_X + 32), r1(PT_BONADIES_Z + 8)],
      [r1(PT_CASTALDI_X + 32), r1(PT_BONADIES_Z - 12)],
      [r1(PT_CASTALDI_X + 6), r1(PT_BONADIES_Z - 16)],
      [r1(PT_CASTALDI_X - 6), r1(PT_BONADIES_Z + 60)],
    ],
    count: 6,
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
  return null;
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

  // Only label inner Cibali neighborhood inside the curated exclusion box
  const ex = CIBALI_EXCLUSION_BOXES[0];
  if (x >= ex.minX && x <= ex.maxX && z >= ex.minZ && z <= ex.maxZ) {
    return 'Quartiere Cibali · Catania';
  }
  return null;
}
