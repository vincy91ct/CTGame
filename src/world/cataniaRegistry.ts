/**
 * Single Source of Truth — Catania Standalone Structures & Monuments Registry (1:1 Real OSM).
 *
 * Every plaza monument, church, palazzo, fountain, triumphal arch, park, and stadium is
 * registered here as an INDEPENDENT georeferenced entity with:
 *   - Real WGS84 coordinates (lat, lon) & 1:1 Pure Geographic North world (x, z)
 *   - True OpenStreetMap azimuth (`yaw` in radians, Three.js rotation.y)
 *   - Native builder footprint (`nativeW`, `nativeD`) & real OSM target footprint (`targetW`, `targetD`)
 *   - Automatic scale-fit factors (`scaleX`, `scaleY`, `scaleZ`) so each structure aligns
 *     precisely to its real perimeter on the integrated Catania OSM map
 *   - Tight per-structure OBB mask (`obb`, `box`) replacing legacy monolithic island rectangles
 *   - Surgical road-mask policy (`'solid' | 'passable' | 'park'`) keeping real OSM streets continuous
 *
 * Kept strictly Three.js-free so it can be shared by 3D builders, spatial masks,
 * build-time OSM chunk scripts, night lighting, and unit tests.
 */

import { latLonToWorld, worldToLatLon } from './geoProjection';
import {
  createOrientedFrame,
  localToWorld,
  makeOBB,
  obbCorners,
  obbIntersectsOBB,
  obbToAABB,
  polygonsIntersect2D,
  worldToLocal,
  type OBBData,
  type OrientedAABB,
  type OrientedFrame,
} from './orientedFrame';
import {
  PIAZZA_ROMA_CENTER,
  PIAZZA_ROMA_POLYGON,
  VILLA_BELLINI_POLYGON,
  VILLA_BELLINI_WORLD_CENTER,
} from './sectors/villaBelliniLayout';
import {
  DEPOSITO_OFFICINE_POLYGON,
  DEPOSITO_ROTONDA_CENTER,
  DEPOSITO_ROTONDA_POLYGON,
  PIAZZA_EUROPA_EAST_POLYGON,
  PIAZZA_EUROPA_PARCO_OVEST_POLYGON,
  PIAZZA_SCIASCIA_POLYGON,
} from './lungomare/piazzaEuropaLayout';
import {
  LIDO_COCOA_POLYGON,
  LI_CUTI_WATERFRONT_MASK_POLYGON,
  MONUMENTO_CADUTI_POLYGON,
  OGNINA_WATERFRONT_POLYGON,
  PIAZZA_NETTUNO_POLYGON,
} from './lungomare/lungomareLayout';
import {
  HOTEL_EXCELSIOR_CENTER,
  HOTEL_EXCELSIOR_POLYGON,
  PALAZZO_GIUSTIZIA_CENTER,
  PALAZZO_GIUSTIZIA_POLYGON,
  PIAZZA_TRENTO_POLYGON,
  PIAZZA_VERGA_FORECOURT_POLYGON,
  PIAZZA_VERGA_SOUTH_POLYGON,
  TRENTO_CENTER,
  TRENTO_YAW_RAD,
  VERGA_CENTER,
  VERGA_YAW_RAD,
} from './sectors/trentoVergaLayout';
import {
  LE_CIMINIERE_POLYGON,
  METRO_GIOVANNI_XXIII_CENTER,
  METRO_GIOVANNI_XXIII_POLYGON,
  PIAZZA_GIOVANNI_XXIII_CENTER,
  PIAZZA_GIOVANNI_XXIII_POLYGON,
  STAZIONE_CENTRALE_POLYGON,
  STAZIONE_TERMINAL_SPEC,
} from './monuments/vialeAfricaLayout';
import {
  CAVOUR_ETNEA_YAW_RAD,
  CHIESA_SANT_AGATA_BORGO_CENTER,
  CHIESA_SANT_AGATA_BORGO_POLYGON,
  CHIESA_SANT_AGATA_BORGO_YAW,
  CHIESA_SS_SACRAMENTO_BORGO_CENTER,
  CHIESA_SS_SACRAMENTO_BORGO_POLYGON,
  CHIESA_SS_SACRAMENTO_BORGO_YAW,
  CHIOSCO_BORGO_CENTER,
  CHIOSCO_BORGO_POLYGON,
  PIAZZA_CAVOUR_CENTER,
  PIAZZA_CAVOUR_ETNEA_EAST_STRIP_POLYGON,
  PIAZZA_CAVOUR_GARDEN_POLYGON,
  PIAZZA_CAVOUR_SOUTH_PARKING_POLYGON,
} from './sectors/piazzaCavourLayout';
import {
  ESEDRA_PIAZZA_DANTE_POLYGON,
  MONASTERO_BENEDETTINI_POLYGON,
  PALAZZO_INGRASSIA_POLYGON,
  PIAZZA_DANTE_POLYGON,
  SAN_NICOLO_ARENA_POLYGON,
} from './benedettini/benedettiniLayout';
import {
  GIARDINETTO_NORD_POLYGON,
  GIARDINO_PROSERPINA_SOUTH_POLYGON,
  PASSEGGIATA_MARINA_POLYGON,
  PIAZZA_MARTIRI_CENTER,
  PIAZZA_MARTIRI_PERIMETER_PALAZZI,
  PIAZZA_MARTIRI_POLYGON,
} from './sectors/piazzaMartiriLayout';

export type StructureComplex =
  | 'duomo'
  | 'universita'
  | 'stesicoro'
  | 'pacini'
  | 'villa_bellini'
  | 'corso_italia'
  | 'stadio'
  | 'cibali'
  | 'centro_storico'
  | 'landmark';

/**
 * - `'solid'`: Solid building/arena interior — excludes OSM buildings inside tight OBB and
 *   clips only OSM road stubs cutting deep inside the solid core (perimeter streets stay 100% open).
 * - `'passable'`: Open plaza, triumphal arch, or focal fountain — excludes overlapping OSM buildings
 *   directly on its pad, NEVER blocks real OSM through-roads (e.g. Via Garibaldi through Porta Garibaldi,
 *   Via Etnea through Piazza Università & Porta Uzeda).
 * - `'park'`: Landscaped historic park (Villa Bellini / Giardino Pacini) — excludes OSM buildings and
 *   interior cross-cutting road stubs while keeping all perimeter avenues & Via Sant'Euplio open.
 */
export type RoadMaskMode = 'solid' | 'passable' | 'park';

export interface StandaloneStructureSpec {
  readonly id: string;
  readonly name: string;
  readonly complex: StructureComplex;
  readonly lat: number;
  readonly lon: number;
  readonly x: number;
  readonly z: number;
  /** Three.js rotation.y (CCW radians from Pure North / East local axes). */
  readonly yaw: number;
  /** Native unscaled X & Z dimensions of the 3D builder mesh (meters). */
  readonly nativeW: number;
  readonly nativeD: number;
  /** Real OpenStreetMap target X & Z footprint dimensions (meters). */
  readonly targetW: number;
  readonly targetD: number;
  /** Computed scale factors aligning native builder geometry to the real OSM footprint. */
  readonly scaleX: number;
  readonly scaleY: number;
  readonly scaleZ: number;
  /** Tight per-structure OBB half-extents (meters). */
  readonly halfW: number;
  readonly halfD: number;
  /** Oriented 2D mounting frame centered on (x, z) with rotation `yaw`. */
  readonly frame: OrientedFrame;
  /** Tight world-space OBB for OSM building exclusion & pairwise overlap audits. */
  readonly obb: OBBData;
  /** Broad-phase world AABB tightly enclosing `obb`. */
  readonly box: OrientedAABB;
  /** Optional exact world-space polygon (e.g. cruciform Cathedral) for 2D map parity & masking. */
  readonly worldPolygon?: readonly (readonly [number, number])[];
  /** Surgical road-masking behavior. */
  readonly roadMaskMode: RoadMaskMode;
  /** Optional inset factor (<1) for solid road masking so adjacent real streets are never clipped. */
  readonly roadMaskInset: number;
  /** True for ground-only plaza paving slabs (may underlie standalone focal fountains/monuments). */
  readonly isGroundSurface?: boolean;
  /** Optional legacy LandmarkZone ID when this structure is one of the 10 Iconic Landmarks. */
  readonly landmarkId?: string;
}

interface StructureInput {
  id: string;
  name: string;
  complex: StructureComplex;
  /** Authoritative 1:1 world (x, z) calibrated directly to real integrated OSM footprints. */
  x?: number;
  z?: number;
  /** Or real WGS84 (lat, lon) projected directly via latLonToWorld. */
  lat?: number;
  lon?: number;
  yaw: number;
  nativeW: number;
  nativeD: number;
  targetW: number;
  targetD: number;
  halfW?: number;
  halfD?: number;
  /** Optional local-space polygon (in scaled target meters) for non-rectangular silhouettes like a cruciform cathedral. */
  localPolygon?: readonly (readonly [number, number])[];
  /** Optional explicit 1:1 world-space polygon directly extracted from real OSM way nodes. */
  worldPolygon?: readonly (readonly [number, number])[];
  roadMaskMode: RoadMaskMode;
  roadMaskInset?: number;
  isGroundSurface?: boolean;
  landmarkId?: string;
  /** Optional uniform-scale lock when an architectural module should scale proportionally. */
  uniformScale?: boolean;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function defineStructure(input: StructureInput): StandaloneStructureSpec {
  let x: number;
  let z: number;
  let lat: number;
  let lon: number;

  if (input.lat != null && input.lon != null) {
    const p = latLonToWorld(input.lat, input.lon);
    x = round1(p.x);
    z = round1(p.z);
    lat = Math.round(input.lat * 1e6) / 1e6;
    lon = Math.round(input.lon * 1e6) / 1e6;
  } else {
    x = round1(input.x ?? 0);
    z = round1(input.z ?? 0);
    const geo = worldToLatLon(x, z);
    lat = Math.round(geo.lat * 1e6) / 1e6;
    lon = Math.round(geo.lon * 1e6) / 1e6;
  }

  const rawSX = input.nativeW > 0 ? input.targetW / input.nativeW : 1;
  const rawSZ = input.nativeD > 0 ? input.targetD / input.nativeD : 1;
  const scaleX = input.uniformScale ? (rawSX + rawSZ) * 0.5 : rawSX;
  const scaleZ = input.uniformScale ? (rawSX + rawSZ) * 0.5 : rawSZ;
  const scaleY = clamp((scaleX + scaleZ) * 0.5, 0.84, 1.18);

  const halfW = round1(input.halfW ?? input.targetW * 0.5);
  const halfD = round1(input.halfD ?? input.targetD * 0.5);
  const obb = makeOBB(x, z, halfW, halfD, input.yaw);
  const frame = createOrientedFrame(x, z, input.yaw, 0, 0);
  const worldPolygon =
    input.worldPolygon ??
    (input.localPolygon
      ? input.localPolygon.map(([lx, lz]) => {
          const w = localToWorld(lx, lz, frame);
          return [round1(w.x), round1(w.z)] as const;
        })
      : undefined);

  return {
    id: input.id,
    name: input.name,
    complex: input.complex,
    lat,
    lon,
    x,
    z,
    yaw: input.yaw,
    nativeW: input.nativeW,
    nativeD: input.nativeD,
    targetW: input.targetW,
    targetD: input.targetD,
    scaleX: Math.round(scaleX * 1000) / 1000,
    scaleY: Math.round(scaleY * 1000) / 1000,
    scaleZ: Math.round(scaleZ * 1000) / 1000,
    halfW,
    halfD,
    frame,
    obb,
    box: obbToAABB(obb),
    worldPolygon,
    roadMaskMode: input.roadMaskMode,
    roadMaskInset: input.roadMaskInset ?? (input.roadMaskMode === 'solid' ? 0.78 : 0.92),
    isGroundSurface: input.isGroundSurface,
    landmarkId: input.landmarkId,
  };
}

/** Real OpenStreetMap Via Etnea azimuth (+11.15° CCW from True North = +0.1946 rad). */
export const REAL_OSM_ETNEA_YAW = 0.1946;

/**
 * Complete catalog of EVERY disassembled & standalone Catania structure,
 * calibrated directly against `public/data/catania/roads_network.json` and
 * the real OpenStreetMap building footprints in `scripts/.osm2w-cache/catania_1_1.osm`.
 */
export const CATANIA_STANDALONE_STRUCTURES: readonly StandaloneStructureSpec[] = [
  // ═══════════════════════════════════════════════════════════════════════════
  // 1. PIAZZA DEL DUOMO — Exact 1:1 OSM Polygons & Native Proportions
  // ═══════════════════════════════════════════════════════════════════════════
  defineStructure({
    id: 'piazza_duomo_plaza',
    name: 'Piazza del Duomo',
    complex: 'duomo',
    // Bounded flush by Palazzo Zappalà (u <= -12.4), Cattedrale sagrato (u=59.5),
    // Via Vittorio Emanuele II (v=-62.5), and Seminario dei Chierici (v=-4.5).
    x: 17.1,
    z: -37.5,
    yaw: REAL_OSM_ETNEA_YAW,
    nativeW: 71.0,
    nativeD: 58.0,
    targetW: 71.0,
    targetD: 58.0,
    halfW: 35.5,
    halfD: 29.0,
    roadMaskMode: 'passable',
    isGroundSurface: true,
  }),
  defineStructure({
    id: 'fontana_elefante',
    name: "Fontana dell'Elefante (u Liotru)",
    complex: 'duomo',
    // Centered in open Piazza del Duomo (u=22.0, v=-33.5), 20.6 m west of Via Etnea spine (u=42.6)
    x: 15.1,
    z: -37.1,
    yaw: REAL_OSM_ETNEA_YAW,
    nativeW: 11.0,
    nativeD: 11.0,
    targetW: 11.0,
    targetD: 11.0,
    halfW: 6.2,
    halfD: 6.2,
    roadMaskMode: 'passable',
  }),
  defineStructure({
    id: 'fontana_amenano',
    name: "Fontana dell'Amenano",
    complex: 'duomo',
    // Centered between real OSM ramps WAY 696182243 (u=-10.4) & WAY 696182241 (u=-1.1) at Piazza Duomo SW edge (u=-5.8, v=-4.6)
    x: -6.6,
    z: -3.4,
    yaw: REAL_OSM_ETNEA_YAW,
    nativeW: 8.4,
    nativeD: 4.4,
    targetW: 8.4,
    targetD: 4.4,
    halfW: 4.2,
    halfD: 2.2,
    roadMaskMode: 'passable',
  }),
  defineStructure({
    id: 'cattedrale_sant_agata',
    name: "Cattedrale di Sant'Agata",
    complex: 'duomo',
    // Exact real OSM way[58102740]: yaw = +0.2233 rad (+12.8 deg), 102 m E-W nave x 68 m transept.
    x: 107.6,
    z: -34.8,
    yaw: 0.2233,
    nativeW: 102.0,
    nativeD: 68.0,
    targetW: 102.0,
    targetD: 68.0,
    halfW: 51.0,
    halfD: 34.0,
    // Exact 12-vertex cruciform silhouette calibrated directly to WAY 58102740
    localPolygon: [
      [-50.8, -17.9],
      [-0.5, -18.5],
      [-0.3, -39.0],
      [35.3, -36.9],
      [36.5, -21.5],
      [50.6, -10.5],
      [50.6, 10.5],
      [38.7, 29.0],
      [38.7, 32.1],
      [11.4, 31.0],
      [11.4, 24.5],
      [-49.8, 17.9],
    ],
    roadMaskMode: 'solid',
    roadMaskInset: 0.86,
  }),
  defineStructure({
    id: 'giardino_floretta',
    name: 'Giardino della Cattedrale (La Floretta)',
    complex: 'duomo',
    // Unified real Piazza del Duomo + Via Vittorio Emanuele II perimeter (uniting western & eastern lawns cleanly along Sagrato line)
    x: 67.7,
    z: -56.0,
    yaw: 0.2233,
    nativeW: 34.0,
    nativeD: 18.4,
    targetW: 34.0,
    targetD: 18.4,
    halfW: 17.0,
    halfD: 9.2,
    worldPolygon: [
      [81.1, -67.1],
      [74.6, -66.3],
      [61.4, -64.5],
      [50.45, -63.15],
      [54.6, -44.91],
      [63.1, -47.5],
      [82.5, -52.7],
      [84.9, -53.3],
    ],
    roadMaskMode: 'solid',
    roadMaskInset: 0.82,
  }),
  defineStructure({
    id: 'palazzo_duomo_ovest',
    name: 'Palazzo Zappalà · Piazza del Duomo Ovest',
    complex: 'duomo',
    // Exact real OSM way[74451614]: cx=-31.0, cz=-31.6, yaw=+14.0°, 21.4 m × 48.9 m (east facade at u=-12.4 m)
    x: -31.0,
    z: -31.6,
    yaw: 0.2443,
    nativeW: 21.4,
    nativeD: 48.9,
    targetW: 21.4,
    targetD: 48.9,
    halfW: 10.7,
    halfD: 24.45,
    roadMaskMode: 'solid',
    roadMaskInset: 0.84,
  }),
  defineStructure({
    id: 'palazzo_san_demetrio',
    name: 'Palazzo San Demetrio · Via Garibaldi / Amenano',
    complex: 'duomo',
    // Historic SW corner palazzo south of Via Garibaldi (v <= -5.0) & west of Amenano W ramp (u = -10.5..-9.2)
    x: -21.3,
    z: 8.3,
    yaw: REAL_OSM_ETNEA_YAW,
    nativeW: 20.0,
    nativeD: 16.0,
    targetW: 20.0,
    targetD: 16.0,
    halfW: 10.0,
    halfD: 8.0,
    roadMaskMode: 'solid',
    roadMaskInset: 0.82,
  }),
  defineStructure({
    id: 'palazzo_chierici',
    name: 'Palazzo del Seminario dei Chierici',
    complex: 'duomo',
    // Full 4-wing open-courtyard (cortile) block (u ∈ [2.0, 36.4], v ∈ [-5.0, 45.0]) extending south to Via Dusmet
    x: 22.7,
    z: 15.9,
    yaw: REAL_OSM_ETNEA_YAW,
    nativeW: 34.4,
    nativeD: 50.0,
    targetW: 34.4,
    targetD: 50.0,
    halfW: 17.2,
    halfD: 25.0,
    roadMaskMode: 'solid',
    roadMaskInset: 0.84,
  }),
  defineStructure({
    id: 'porta_uzeda',
    name: 'Porta Uzeda',
    complex: 'duomo',
    // Relocated south onto real OSM Porta Uzeda passage (WAY 74451611) along Via Dusmet (51.2,37.8)->(53.6,50.0)
    x: 52.4,
    z: 43.9,
    yaw: REAL_OSM_ETNEA_YAW,
    nativeW: 13.0,
    nativeD: 12.4,
    targetW: 13.0,
    targetD: 12.4,
    halfW: 6.2,
    halfD: 6.2,
    roadMaskMode: 'passable',
  }),
  defineStructure({
    id: 'palazzo_arcivescovile_sud',
    name: 'Palazzo Arcivescovile Sud · Museo Diocesano',
    complex: 'duomo',
    // Real OSM way[58102747] south of Cattedrale / east of Piazza Duomo -> Via Dusmet & Porta Uzeda
    x: 76.0,
    z: 19.0,
    yaw: REAL_OSM_ETNEA_YAW,
    nativeW: 52.0,
    nativeD: 48.0,
    targetW: 52.0,
    targetD: 48.0,
    halfW: 26.0,
    halfD: 24.0,
    worldPolygon: [
      [58.1, 36.4],
      [57.5, 32.9],
      [56.2, 25.9],
      [54.9, 18.8],
      [54.3, 15.3],
      [53.0, 8.3],
      [51.7, 1.2],
      [51.0, -3.2],
      [62.2, -5.8],
      [63.3, -4.1],
      [76.3, -6.6],
      [79.0, 16.5],
      [104.1, 1.1],
      [112.5, 14.1],
      [106.7, 17.8],
      [101.6, 20.9],
      [99.0, 22.6],
      [96.4, 24.0],
      [91.3, 27.2],
      [86.2, 30.2],
      [81.1, 33.4],
      [75.9, 36.6],
      [70.8, 39.6],
      [65.8, 42.9],
      [60.6, 45.9],
    ],
    roadMaskMode: 'solid',
    roadMaskInset: 0.84,
  }),
  defineStructure({
    id: 'la_pescheria',
    name: 'La Pescheria di Catania',
    complex: 'duomo',
    // L-shaped sunken market basin + 12-step Amenano staircase (WAY 553105926) + Piazza Alonzo di Benedetto
    // Centered at u=-11.5, v=19.5; steps round south of Palazzo San Demetrio (v >= 14.0) and stop cleanly north of Via Pardo (58102755)
    x: -7.6,
    z: 21.4,
    yaw: REAL_OSM_ETNEA_YAW,
    nativeW: 25.0,
    nativeD: 42.0,
    targetW: 25.0,
    targetD: 42.0,
    halfW: 12.5,
    halfD: 21.0,
    localPolygon: [
      [0.3, -21.0],
      [12.5, -21.0],
      [12.5, 21.0],
      [-12.5, 21.0],
      [-12.5, -5.5],
      [0.3, -5.5],
    ],
    roadMaskMode: 'passable',
  }),
  defineStructure({
    id: 'palazzo_elefanti',
    name: 'Palazzo degli Elefanti (Municipio)',
    complex: 'duomo',
    // Exact real OSM city block bounded by Via Merletta (u=-9.0), Via Etnea (u=35.0),
    // Via Vittorio Emanuele II (v=-72.0), and Via Roccaforte (v=-126.5) -> 44.0 m × 54.5 m native 1:1.
    x: -6.4,
    z: -99.9,
    yaw: REAL_OSM_ETNEA_YAW,
    nativeW: 44.0,
    nativeD: 54.5,
    targetW: 44.0,
    targetD: 54.5,
    halfW: 22.0,
    halfD: 27.25,
    roadMaskMode: 'solid',
    roadMaskInset: 0.86,
  }),
  defineStructure({
    id: 'palazzo_sammartino',
    name: "Palazzo Sant'Alfano · Sammartino",
    complex: 'duomo',
    // Exact real OSM way[58722211]: u ∈ [50.5, 65.5], v ∈ [-127.0, -69.1] -> 15.0 m × 58.0 m native 1:1
    x: 37.9,
    z: -107.4,
    yaw: REAL_OSM_ETNEA_YAW,
    nativeW: 15.0,
    nativeD: 58.0,
    targetW: 15.0,
    targetD: 58.0,
    halfW: 7.5,
    halfD: 29.0,
    roadMaskMode: 'solid',
    roadMaskInset: 0.82,
  }),
  defineStructure({
    id: 'badia_sant_agata',
    name: "Badia di Sant'Agata",
    complex: 'duomo',
    // Exact real OSM way[74454083]: cx=91.9, cz=-107.3, yaw=+8.0°, 26.5 m × 44.0 m native 1:1 (circular dome!)
    x: 91.9,
    z: -107.3,
    yaw: 0.1396,
    nativeW: 26.5,
    nativeD: 44.0,
    targetW: 26.5,
    targetD: 44.0,
    halfW: 13.25,
    halfD: 22.0,
    roadMaskMode: 'solid',
    roadMaskInset: 0.84,
  }),

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. PIAZZA UNIVERSITÀ & COLLEGIATA — Exact 1:1 Real OSM Blocks on Via Etnea
  // ═══════════════════════════════════════════════════════════════════════════
  defineStructure({
    id: 'piazza_universita_plaza',
    name: 'Piazza Università',
    complex: 'universita',
    // Exact real OSM curbs (HW/591027416/417, HW/1288375666): u ∈ [10.6, 74.6] (64.0 m wide!),
    // v ∈ [-188.0, -132.0] (56.0 m deep), centered squarely on real Via Etnea spine u=42.6 m!
    x: 10.9,
    z: -165.2,
    yaw: REAL_OSM_ETNEA_YAW,
    nativeW: 64.0,
    nativeD: 56.0,
    targetW: 64.0,
    targetD: 56.0,
    halfW: 32.0,
    halfD: 28.0,
    roadMaskMode: 'passable',
    isGroundSurface: true,
  }),
  defineStructure({
    id: 'palazzo_universita',
    name: "Palazzo dell'Università",
    complex: 'universita',
    // Exact real OSM block bounded by Via Bicocca (u=-40.5), Piazza Università (u=10.0),
    // Via Roccaforte (v=-135.5), and Via La Piana (v=-187.5) -> 50.5 m × 52.0 m native 1:1!
    x: -46.2,
    z: -155.5,
    yaw: REAL_OSM_ETNEA_YAW,
    nativeW: 50.5,
    nativeD: 52.0,
    targetW: 50.5,
    targetD: 52.0,
    halfW: 25.25,
    halfD: 26.0,
    roadMaskMode: 'solid',
    roadMaskInset: 0.86,
  }),
  defineStructure({
    id: 'palazzo_san_giuliano',
    name: 'Palazzo San Giuliano',
    complex: 'universita',
    // Exact real OSM block bounded by Piazza Università (u=75.5), Via della Loggetta (u=130.5),
    // Via Mons. Zito (v=-131.5), and Via Euplio Reina (v=-186.5) -> 55.0 m × 55.0 m native 1:1
    // (courtyard centered at u=103.0 matching real OSM inner gardens W/475659818/9 at u=102.8!).
    x: 70.3,
    z: -175.9,
    yaw: REAL_OSM_ETNEA_YAW,
    nativeW: 55.0,
    nativeD: 55.0,
    targetW: 55.0,
    targetD: 55.0,
    halfW: 27.5,
    halfD: 27.5,
    roadMaskMode: 'solid',
    roadMaskInset: 0.86,
  }),
  defineStructure({
    id: 'basilica_collegiata',
    name: 'Basilica della Collegiata',
    complex: 'universita',
    // Exact real OSM way[29333946]: cx=-51.0, cz=-228.1, yaw=+10.5°, 48.0 m × 20.9 m native 1:1 (no 3.03x stretch!)
    x: -51.0,
    z: -228.1,
    yaw: 0.1833,
    nativeW: 48.0,
    nativeD: 20.9,
    targetW: 48.0,
    targetD: 20.9,
    halfW: 24.0,
    halfD: 10.45,
    roadMaskMode: 'solid',
    roadMaskInset: 0.84,
  }),

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. PIAZZA STESICORO — Disassembled into standalone focal monuments (real OSM palazzi surround!)
  // ═══════════════════════════════════════════════════════════════════════════
  defineStructure({
    id: 'anfiteatro_romano',
    name: 'Anfiteatro Romano (Catania Vecchia)',
    complex: 'stesicoro',
    // Exact real OSM way[25380983]: cx=-142.2, cz=-582.5, yaw=+8.0°, 61.0 m × 25.4 m (rotated 90° natively to match!)
    x: -142.2,
    z: -582.5,
    yaw: 0.1396,
    nativeW: 46.0,
    nativeD: 25.0,
    targetW: 58.0,
    targetD: 25.4,
    halfW: 29.0,
    halfD: 12.7,
    roadMaskMode: 'solid',
    roadMaskInset: 0.88,
  }),
  defineStructure({
    id: 'monumento_bellini_stesicoro',
    name: 'Monumento a Vincenzo Bellini · Piazza Stesicoro',
    complex: 'stesicoro',
    x: -48.0,
    z: -594.0,
    yaw: REAL_OSM_ETNEA_YAW,
    nativeW: 32.0,
    nativeD: 40.0,
    targetW: 25.0,
    targetD: 30.0,
    halfW: 12.5,
    halfD: 15.0,
    roadMaskMode: 'passable',
  }),
  defineStructure({
    id: 'metro_stesicoro',
    name: 'Metro Stesicoro (FCE)',
    complex: 'stesicoro',
    x: -28.0,
    z: -579.0,
    yaw: REAL_OSM_ETNEA_YAW,
    nativeW: 5.0,
    nativeD: 9.0,
    targetW: 5.2,
    targetD: 9.0,
    halfW: 2.8,
    halfD: 4.8,
    roadMaskMode: 'passable',
  }),
  defineStructure({
    id: 'fera_o_luni',
    name: "Fera 'o Luni · Piazza Carlo Alberto",
    complex: 'stesicoro',
    x: 114.0,
    z: -764.0,
    yaw: 0.168,
    nativeW: 30.0,
    nativeD: 8.0,
    targetW: 28.0,
    targetD: 10.0,
    halfW: 14.0,
    halfD: 5.5,
    roadMaskMode: 'passable',
  }),

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. GIARDINO PACINI & PIAZZA PAOLO BORSELLINO (Exact 1:1 OSM Coastal Geometry)
  // ═══════════════════════════════════════════════════════════════════════════
  defineStructure({
    id: 'giardino_pacini',
    name: 'Giardino Pacini (Villa Pacini)',
    complex: 'pacini',
    // Exact real OSM way[5029615] polygon flush against Via Cardinale Dusmet & Archi della Marina
    x: 87.0,
    z: 86.5,
    yaw: 0.50,
    nativeW: 110.0,
    nativeD: 120.0,
    targetW: 110.0,
    targetD: 120.0,
    halfW: 55.0,
    halfD: 60.0,
    worldPolygon: [
      [69.9, 144.9],
      [61.8, 142.3],
      [53.6, 135.3],
      [46.4, 130.0],
      [44.9, 129.3],
      [43.4, 128.5],
      [39.4, 126.5],
      [24.2, 106.8],
      [20.6, 98.4],
      [19.5, 95.9],
      [42.5, 86.6],
      [38.6, 75.7],
      [54.0, 69.0],
      [60.6, 66.1],
      [63.6, 67.7],
      [120.9, 36.3],
      [131.8, 31.0],
      [148.4, 27.8],
      [152.8, 28.3],
      [154.4, 30.3],
      [154.0, 32.3],
      [152.7, 34.4],
      [147.3, 44.2],
      [140.7, 56.2],
      [139.2, 58.8],
      [135.4, 60.5],
      [136.1, 68.9],
      [128.8, 77.6],
      [106.4, 110.3],
      [102.8, 118.8],
      [103.0, 121.1],
      [103.0, 122.7],
      [104.3, 128.4],
      [107.6, 132.4],
      [108.8, 135.7],
      [107.5, 138.5],
      [104.2, 141.5],
      [97.5, 144.2],
      [91.0, 145.3],
    ],
    roadMaskMode: 'park',
    roadMaskInset: 0.92,
  }),
  defineStructure({
    id: 'piazza_borsellino',
    name: 'Piazza Paolo Borsellino (Piazza Alcalà)',
    complex: 'pacini',
    // Trapezoidal transit hub strictly bounded by Via Ionica (W), Archi (N), Rotatoria Porto (E), Via Alcalà (S)
    x: 144.0,
    z: 123.5,
    yaw: 0.50,
    nativeW: 48.0,
    nativeD: 82.0,
    targetW: 48.0,
    targetD: 82.0,
    halfW: 24.0,
    halfD: 41.0,
    worldPolygon: [
      [144.5, 72.5],
      [163.5, 74.5],
      [164.0, 124.0],
      [163.2, 162.0],
      [154.0, 174.5],
      [140.5, 152.5],
      [116.5, 124.5],
      [117.5, 117.5],
    ],
    roadMaskMode: 'passable',
    isGroundSurface: true,
  }),
  defineStructure({
    id: 'piazza_martiri',
    name: "Piazza dei Martiri della Libertà · Statua di Sant'Agata",
    complex: 'centro_storico',
    // Exact 23-vertex oval island strictly inset inside real OSM SS114 rotary ring
    x: PIAZZA_MARTIRI_CENTER.x,
    z: PIAZZA_MARTIRI_CENTER.z,
    yaw: PIAZZA_MARTIRI_CENTER.yaw,
    nativeW: PIAZZA_MARTIRI_CENTER.width,
    nativeD: PIAZZA_MARTIRI_CENTER.depth,
    targetW: PIAZZA_MARTIRI_CENTER.width,
    targetD: PIAZZA_MARTIRI_CENTER.depth,
    halfW: PIAZZA_MARTIRI_CENTER.width * 0.5,
    halfD: PIAZZA_MARTIRI_CENTER.depth * 0.5,
    worldPolygon: PIAZZA_MARTIRI_POLYGON,
    roadMaskMode: 'passable',
    isGroundSurface: true,
  }),
  defineStructure({
    id: 'giardinetto_nord_martiri',
    name: 'Giardinetto Nord · Piazza dei Martiri',
    complex: 'centro_storico',
    x: 753.0,
    z: -214.0,
    yaw: 0,
    nativeW: 38.0,
    nativeD: 29.0,
    targetW: 38.0,
    targetD: 29.0,
    halfW: 19.0,
    halfD: 14.5,
    worldPolygon: GIARDINETTO_NORD_POLYGON,
    roadMaskMode: 'passable',
    isGroundSurface: true,
  }),
  defineStructure({
    id: 'passeggiata_alla_marina',
    name: 'Passeggiata alla Marina',
    complex: 'centro_storico',
    x: 926.0,
    z: -270.0,
    yaw: -0.62,
    nativeW: 10.0,
    nativeD: 510.0,
    targetW: 10.0,
    targetD: 510.0,
    halfW: 5.0,
    halfD: 255.0,
    worldPolygon: PASSEGGIATA_MARINA_POLYGON,
    roadMaskMode: 'passable',
    isGroundSurface: true,
  }),
  defineStructure({
    id: 'giardino_proserpina_south',
    name: 'Giardino della Fontana di Proserpina · Via VI Aprile',
    complex: 'centro_storico',
    x: 1033.0,
    z: -471.0,
    yaw: -0.64,
    nativeW: 34.0,
    nativeD: 92.0,
    targetW: 34.0,
    targetD: 92.0,
    halfW: 17.0,
    halfD: 46.0,
    worldPolygon: GIARDINO_PROSERPINA_SOUTH_POLYGON,
    roadMaskMode: 'passable',
    isGroundSurface: true,
  }),
  ...PIAZZA_MARTIRI_PERIMETER_PALAZZI.map((pal) => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const [px, pz] of pal.polygon) {
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (pz < minZ) minZ = pz;
      if (pz > maxZ) maxZ = pz;
    }
    const w = maxX - minX;
    const d = maxZ - minZ;
    return defineStructure({
      id: pal.id,
      name: pal.name,
      complex: 'centro_storico',
      x: (minX + maxX) * 0.5,
      z: (minZ + maxZ) * 0.5,
      yaw: 0,
      nativeW: w,
      nativeD: d,
      targetW: w,
      targetD: d,
      halfW: w * 0.5,
      halfD: d * 0.5,
      worldPolygon: pal.polygon,
      roadMaskMode: 'solid',
      roadMaskInset: 0.92,
    });
  }),

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. VILLA BELLINI (Giardino Bellini) & PIAZZA ROMA
  // ═══════════════════════════════════════════════════════════════════════════
  defineStructure({
    id: 'villa_bellini',
    name: 'Giardino Bellini (Villa Bellini)',
    complex: 'villa_bellini',
    x: VILLA_BELLINI_WORLD_CENTER.x,
    z: VILLA_BELLINI_WORLD_CENTER.z,
    yaw: 0.195,
    nativeW: 210.0,
    nativeD: 430.0,
    targetW: 210.0,
    targetD: 430.0,
    halfW: 105.0,
    halfD: 215.0,
    worldPolygon: VILLA_BELLINI_POLYGON,
    roadMaskMode: 'park',
    roadMaskInset: 0.97,
  }),
  defineStructure({
    id: 'piazza_roma',
    name: 'Piazza Roma (Ingresso Nord Villa Bellini)',
    complex: 'villa_bellini',
    x: PIAZZA_ROMA_CENTER.x,
    z: PIAZZA_ROMA_CENTER.z,
    yaw: 0.195,
    nativeW: 108.0,
    nativeD: 56.0,
    targetW: 108.0,
    targetD: 56.0,
    halfW: 54.0,
    halfD: 28.0,
    worldPolygon: PIAZZA_ROMA_POLYGON,
    roadMaskMode: 'passable',
    isGroundSurface: true,
  }),

  // ═══════════════════════════════════════════════════════════════════════════
  // 5B. PIAZZA CAVOUR (IL BORGO) — Exact 1:1 OSM Garden, Kiosk & Two Historic Churches
  // ═══════════════════════════════════════════════════════════════════════════
  defineStructure({
    id: 'piazza_cavour_garden',
    name: 'Piazza Cavour · Fontana di Cerere (Il Borgo)',
    complex: 'villa_bellini',
    x: PIAZZA_CAVOUR_CENTER.x,
    z: PIAZZA_CAVOUR_CENTER.z,
    yaw: 0,
    nativeW: 60.0,
    nativeD: 100.0,
    targetW: 60.0,
    targetD: 100.0,
    halfW: 30.0,
    halfD: 50.0,
    worldPolygon: PIAZZA_CAVOUR_GARDEN_POLYGON,
    roadMaskMode: 'park',
    roadMaskInset: 0.94,
    isGroundSurface: true,
  }),
  defineStructure({
    id: 'piazza_cavour_south_parking',
    name: 'Piazza Cavour Sud · Piazzale Borgo',
    complex: 'villa_bellini',
    x: -332.5,
    z: -1636.5,
    yaw: 0,
    nativeW: 46.0,
    nativeD: 29.0,
    targetW: 46.0,
    targetD: 29.0,
    halfW: 23.0,
    halfD: 14.5,
    worldPolygon: PIAZZA_CAVOUR_SOUTH_PARKING_POLYGON,
    roadMaskMode: 'passable',
    isGroundSurface: true,
  }),
  defineStructure({
    id: 'piazza_cavour_etnea_strip',
    name: 'Via Etnea · Piazza Cavour',
    complex: 'villa_bellini',
    x: -278.5,
    z: -1715.0,
    yaw: CAVOUR_ETNEA_YAW_RAD,
    nativeW: 22.0,
    nativeD: 72.0,
    targetW: 22.0,
    targetD: 72.0,
    halfW: 11.0,
    halfD: 36.0,
    worldPolygon: PIAZZA_CAVOUR_ETNEA_EAST_STRIP_POLYGON,
    roadMaskMode: 'passable',
    isGroundSurface: true,
  }),
  defineStructure({
    id: 'chiosco_del_borgo',
    name: 'Chiosco Bar del Borgo · Piazza Cavour',
    complex: 'villa_bellini',
    x: CHIOSCO_BORGO_CENTER.x,
    z: CHIOSCO_BORGO_CENTER.z,
    yaw: CAVOUR_ETNEA_YAW_RAD,
    nativeW: 4.6,
    nativeD: 5.0,
    targetW: 4.6,
    targetD: 5.0,
    halfW: 2.3,
    halfD: 2.5,
    worldPolygon: CHIOSCO_BORGO_POLYGON,
    roadMaskMode: 'passable',
  }),
  defineStructure({
    id: 'chiesa_sant_agata_borgo',
    name: "Chiesa di Sant'Agata al Borgo · Piazza Cavour",
    complex: 'villa_bellini',
    x: CHIESA_SANT_AGATA_BORGO_CENTER.x,
    z: CHIESA_SANT_AGATA_BORGO_CENTER.z,
    yaw: CHIESA_SANT_AGATA_BORGO_YAW,
    nativeW: 20.4,
    nativeD: 43.5,
    targetW: 20.4,
    targetD: 43.5,
    halfW: 10.2,
    halfD: 21.75,
    worldPolygon: CHIESA_SANT_AGATA_BORGO_POLYGON,
    roadMaskMode: 'solid',
    roadMaskInset: 0.88,
  }),
  defineStructure({
    id: 'chiesa_ss_sacramento_borgo',
    name: 'Chiesa del Santissimo Sacramento al Borgo',
    complex: 'villa_bellini',
    x: CHIESA_SS_SACRAMENTO_BORGO_CENTER.x,
    z: CHIESA_SS_SACRAMENTO_BORGO_CENTER.z,
    yaw: CHIESA_SS_SACRAMENTO_BORGO_YAW,
    nativeW: 19.0,
    nativeD: 33.5,
    targetW: 19.0,
    targetD: 33.5,
    halfW: 9.5,
    halfD: 16.75,
    worldPolygon: CHIESA_SS_SACRAMENTO_BORGO_POLYGON,
    roadMaskMode: 'solid',
    roadMaskInset: 0.88,
  }),

  // ═══════════════════════════════════════════════════════════════════════════
  // 6. CORSO ITALIA FOCAL PLAZAS (tight focal pads; real OSM avenues & palazzi intact!)
  // ═══════════════════════════════════════════════════════════════════════════
  defineStructure({
    id: 'piazza_trento',
    name: 'Piazza Trento',
    complex: 'corso_italia',
    x: TRENTO_CENTER.x,
    z: TRENTO_CENTER.z,
    yaw: TRENTO_YAW_RAD,
    nativeW: 77.5,
    nativeD: 45.0,
    targetW: 77.5,
    targetD: 45.0,
    halfW: 38.75,
    halfD: 22.5,
    worldPolygon: PIAZZA_TRENTO_POLYGON,
    roadMaskMode: 'passable',
    isGroundSurface: true,
  }),
  defineStructure({
    id: 'piazza_verga',
    name: 'Piazza Giovanni Verga · Fontana dei Malavoglia',
    complex: 'corso_italia',
    x: VERGA_CENTER.x,
    z: VERGA_CENTER.z,
    yaw: VERGA_YAW_RAD,
    nativeW: 120.0,
    nativeD: 62.5,
    targetW: 120.0,
    targetD: 62.5,
    halfW: 60.0,
    halfD: 31.25,
    worldPolygon: PIAZZA_VERGA_SOUTH_POLYGON,
    roadMaskMode: 'passable',
    isGroundSurface: true,
  }),
  defineStructure({
    id: 'piazza_verga_forecourt',
    name: 'Piazza Giovanni Verga · Piazzale Tribunale',
    complex: 'corso_italia',
    x: 508.5,
    z: -1415.5,
    yaw: VERGA_YAW_RAD,
    nativeW: 105.0,
    nativeD: 28.0,
    targetW: 105.0,
    targetD: 28.0,
    halfW: 52.5,
    halfD: 14.0,
    worldPolygon: PIAZZA_VERGA_FORECOURT_POLYGON,
    roadMaskMode: 'passable',
    isGroundSurface: true,
  }),
  defineStructure({
    id: 'palazzo_giustizia',
    name: 'Palazzo di Giustizia · Tribunale di Catania',
    complex: 'corso_italia',
    x: PALAZZO_GIUSTIZIA_CENTER.x,
    z: PALAZZO_GIUSTIZIA_CENTER.z,
    yaw: VERGA_YAW_RAD,
    nativeW: 100.5,
    nativeD: 105.0,
    targetW: 100.5,
    targetD: 105.0,
    halfW: 50.25,
    halfD: 52.5,
    worldPolygon: PALAZZO_GIUSTIZIA_POLYGON,
    roadMaskMode: 'solid',
    roadMaskInset: 0.90,
  }),
  defineStructure({
    id: 'hotel_excelsior',
    name: 'Hotel Mercure Catania Excelsior',
    complex: 'corso_italia',
    x: HOTEL_EXCELSIOR_CENTER.x,
    z: HOTEL_EXCELSIOR_CENTER.z,
    yaw: VERGA_YAW_RAD,
    nativeW: 82.0,
    nativeD: 31.2,
    targetW: 82.0,
    targetD: 31.2,
    halfW: 41.0,
    halfD: 15.6,
    worldPolygon: HOTEL_EXCELSIOR_POLYGON,
    roadMaskMode: 'solid',
    roadMaskInset: 0.88,
  }),
  defineStructure({
    id: 'piazza_europa',
    name: 'Piazza Europa · Borghetto Europa',
    complex: 'corso_italia',
    x: 1730.0,
    z: -1692.0,
    yaw: 0,
    nativeW: 90.0,
    nativeD: 120.0,
    targetW: 90.0,
    targetD: 120.0,
    halfW: 45.0,
    halfD: 60.0,
    worldPolygon: PIAZZA_EUROPA_EAST_POLYGON,
    roadMaskMode: 'passable',
    isGroundSurface: true,
  }),
  defineStructure({
    id: 'piazza_europa_parco_ovest',
    name: 'Piazza Europa · Parco',
    complex: 'corso_italia',
    x: 1632.0,
    z: -1626.0,
    yaw: 0,
    nativeW: 54.0,
    nativeD: 82.0,
    targetW: 54.0,
    targetD: 82.0,
    halfW: 27.0,
    halfD: 41.0,
    worldPolygon: PIAZZA_EUROPA_PARCO_OVEST_POLYGON,
    roadMaskMode: 'park',
    roadMaskInset: 0.92,
  }),
  defineStructure({
    id: 'piazza_sciascia',
    name: 'Piazza Leonardo Sciascia · Bagnomaria',
    complex: 'corso_italia',
    x: 1806.0,
    z: -1734.0,
    yaw: 0,
    nativeW: 80.0,
    nativeD: 116.0,
    targetW: 80.0,
    targetD: 116.0,
    halfW: 40.0,
    halfD: 58.0,
    worldPolygon: PIAZZA_SCIASCIA_POLYGON,
    roadMaskMode: 'solid',
    roadMaskInset: 0.90,
    isGroundSurface: true,
  }),
  defineStructure({
    id: 'deposito_officine',
    name: 'Deposito Locomotive di Catania · Officine',
    complex: 'corso_italia',
    x: 1730.0,
    z: -1553.0,
    yaw: 0,
    nativeW: 102.0,
    nativeD: 88.0,
    targetW: 102.0,
    targetD: 88.0,
    halfW: 51.0,
    halfD: 44.0,
    worldPolygon: DEPOSITO_OFFICINE_POLYGON,
    roadMaskMode: 'solid',
    roadMaskInset: 0.92,
  }),
  defineStructure({
    id: 'deposito_rotonda',
    name: 'Deposito Locomotive di Catania · Rotonda',
    complex: 'corso_italia',
    x: DEPOSITO_ROTONDA_CENTER.x,
    z: DEPOSITO_ROTONDA_CENTER.z,
    yaw: 0,
    nativeW: 110.0,
    nativeD: 110.0,
    targetW: 110.0,
    targetD: 110.0,
    halfW: 55.0,
    halfD: 55.0,
    worldPolygon: DEPOSITO_ROTONDA_POLYGON,
    roadMaskMode: 'solid',
    roadMaskInset: 0.92,
  }),
  defineStructure({
    id: 'san_giovanni_li_cuti',
    name: 'Spiaggia Nera e Molo di San Giovanni Li Cuti',
    complex: 'corso_italia',
    x: 1965.0,
    z: -1940.0,
    yaw: 0,
    nativeW: 250.0,
    nativeD: 110.0,
    targetW: 250.0,
    targetD: 110.0,
    halfW: 125.0,
    halfD: 55.0,
    worldPolygon: LI_CUTI_WATERFRONT_MASK_POLYGON,
    roadMaskMode: 'passable',
  }),
  defineStructure({
    id: 'monumento_caduti',
    name: 'Monumento ai Caduti · Viale Ruggero di Lauria',
    complex: 'corso_italia',
    x: 2190.0,
    z: -2054.0,
    yaw: 0,
    nativeW: 96.0,
    nativeD: 62.0,
    targetW: 96.0,
    targetD: 62.0,
    halfW: 48.0,
    halfD: 31.0,
    worldPolygon: MONUMENTO_CADUTI_POLYGON,
    roadMaskMode: 'solid',
    roadMaskInset: 0.90,
  }),
  defineStructure({
    id: 'lido_cocoa_bikini',
    name: 'Lido Bikini · Cocoa Beach Catania',
    complex: 'corso_italia',
    x: 2302.0,
    z: -2064.0,
    yaw: 0,
    nativeW: 68.0,
    nativeD: 56.0,
    targetW: 68.0,
    targetD: 56.0,
    halfW: 34.0,
    halfD: 28.0,
    worldPolygon: LIDO_COCOA_POLYGON,
    roadMaskMode: 'passable',
  }),
  defineStructure({
    id: 'piazza_nettuno',
    name: 'Piazza Nettuno · Lungomare di Catania',
    complex: 'corso_italia',
    x: 2568.5,
    z: -2414.5,
    yaw: 0,
    nativeW: 54.0,
    nativeD: 116.0,
    targetW: 54.0,
    targetD: 116.0,
    halfW: 27.0,
    halfD: 58.0,
    worldPolygon: PIAZZA_NETTUNO_POLYGON,
    roadMaskMode: 'passable',
  }),

  // ═══════════════════════════════════════════════════════════════════════════
  // 7. ALL 10 ICONIC CATANIA LANDMARKS — Re-anchored in Pos, Yaw & Scale to Real OSM!
  // ═══════════════════════════════════════════════════════════════════════════
  defineStructure({
    id: 'castello_ursino',
    landmarkId: 'castello_ursino',
    name: 'Castello Ursino · Piazza Federico di Svevia',
    complex: 'landmark',
    x: -208.5,
    z: 356.1, // Real OSM Mura del Fossato / Piazza Federico di Svevia center!
    yaw: 0.161, // +9.2° matching real castle & moat walls
    nativeW: 58.0,
    nativeD: 58.0,
    targetW: 60.0,
    targetD: 58.0,
    halfW: 32.0,
    halfD: 31.0,
    roadMaskMode: 'solid',
    roadMaskInset: 0.72, // Ring road Piazza Federico di Svevia stays 100% open!
    uniformScale: true,
  }),
  defineStructure({
    id: 'benedettini',
    landmarkId: 'benedettini',
    name: 'Monastero dei Benedettini · San Nicolò l’Arena',
    complex: 'landmark',
    x: -663.5,
    z: -227.5, // Encloses 1:1 concave Monastero polygon (Chiostri, Novizi, Refettorio, Coro, Biblioteche, Pini)
    yaw: 0,
    nativeW: 180.0,
    nativeD: 240.0,
    targetW: 180.0,
    targetD: 240.0,
    halfW: 90.0,
    halfD: 120.0,
    worldPolygon: MONASTERO_BENEDETTINI_POLYGON,
    roadMaskMode: 'solid',
    roadMaskInset: 0.92,
  }),
  defineStructure({
    id: 'san_nicolo_arena',
    name: "Chiesa di San Nicolò l'Arena · Piazza Dante",
    complex: 'landmark',
    x: -615.5,
    z: -238.5, // Exact 1:1 OSM way[27746635] cruciform basilica (unfinished 8-column facade, 62m dome, Meridiana 1841)
    yaw: 0,
    nativeW: 110.4,
    nativeD: 80.2,
    targetW: 110.4,
    targetD: 80.2,
    halfW: 55.2,
    halfD: 40.1,
    worldPolygon: SAN_NICOLO_ARENA_POLYGON,
    roadMaskMode: 'solid',
    roadMaskInset: 0.90,
  }),
  defineStructure({
    id: 'piazza_dante_plaza',
    name: 'Piazza Dante Alighieri',
    complex: 'landmark',
    x: -540.8,
    z: -200.5, // Exact 1:1 pedestrian esplanade + twin Ficus groves + Scavi Romani Sud
    yaw: 0,
    nativeW: 64.0,
    nativeD: 190.0,
    targetW: 64.0,
    targetD: 190.0,
    halfW: 32.0,
    halfD: 95.0,
    worldPolygon: PIAZZA_DANTE_POLYGON,
    roadMaskMode: 'passable',
    isGroundSurface: true,
  }),
  defineStructure({
    id: 'esedra_piazza_dante',
    name: 'Esedra di Stefano Ittar · Piazza Dante',
    complex: 'landmark',
    x: -518.5,
    z: -234.8, // Curved 3-wing Baroque exedra flanking Piazza Dante East (Via Gesuiti & Via Comitini open)
    yaw: 0,
    nativeW: 42.4,
    nativeD: 112.0,
    targetW: 42.4,
    targetD: 112.0,
    halfW: 21.2,
    halfD: 56.0,
    worldPolygon: ESEDRA_PIAZZA_DANTE_POLYGON,
    roadMaskMode: 'passable',
  }),
  defineStructure({
    id: 'palazzo_ingrassia',
    name: 'Palazzo Ingrassia · Museo di Archeologia (UNICT)',
    complex: 'landmark',
    x: -609.5,
    z: -322.3, // Exact 1:1 OSM way[29423458] historic courtyard palace north of Via Biblioteca
    yaw: 0,
    nativeW: 70.8,
    nativeD: 36.6,
    targetW: 70.8,
    targetD: 36.6,
    halfW: 35.4,
    halfD: 18.3,
    worldPolygon: PALAZZO_INGRASSIA_POLYGON,
    roadMaskMode: 'solid',
    roadMaskInset: 0.86,
  }),
  defineStructure({
    id: 'teatro_romano',
    landmarkId: 'teatro_romano',
    name: 'Teatro Romano e Odeon di Catania',
    complex: 'landmark',
    x: -308.6,
    z: -81.9, // Real OSM Teatro Greco Romano way
    yaw: 0.134, // +7.7° matching Via Vittorio Emanuele II / Via Teatro Greco
    nativeW: 85.0,
    nativeD: 50.0,
    targetW: 85.0,
    targetD: 50.0,
    halfW: 43.0,
    halfD: 25.5,
    roadMaskMode: 'solid',
    roadMaskInset: 0.76,
  }),
  defineStructure({
    id: 'teatro_massimo',
    landmarkId: 'teatro_massimo',
    name: 'Teatro Massimo Bellini · Piazza Vincenzo Bellini',
    complex: 'landmark',
    x: 249.9,
    z: -223.9, // Real OSM Teatro Massimo Bellini way[28399127]!
    yaw: 0.255, // +14.6° aligned with real Piazza Vincenzo Bellini
    nativeW: 65.0,
    nativeD: 57.0,
    targetW: 72.0,
    targetD: 54.0,
    halfW: 36.5,
    halfD: 28.0,
    roadMaskMode: 'solid',
    roadMaskInset: 0.72,
    uniformScale: true,
  }),
  defineStructure({
    id: 'porta_garibaldi',
    landmarkId: 'porta_garibaldi',
    name: 'Porta Garibaldi (Ferdinandea) · Piazza Palestro',
    complex: 'landmark',
    x: -1162.8,
    z: 275.1, // Exact real OSM Porta Garibaldi way[65544231] right on Via Giuseppe Garibaldi!
    yaw: 0.24, // +13.75° aligned directly with real Via Giuseppe Garibaldi (-103.7°)!
    nativeW: 12.0,
    nativeD: 24.0,
    targetW: 12.3,
    targetD: 22.0,
    halfW: 10.0,
    halfD: 14.0,
    roadMaskMode: 'passable', // Via Garibaldi passes straight through the open central arch!
    uniformScale: true,
  }),
  defineStructure({
    id: 'stazione_centrale',
    landmarkId: 'stazione_centrale',
    name: 'Stazione Catania Centrale · Fabbricato & Pensiline 1:1',
    complex: 'landmark',
    x: STAZIONE_TERMINAL_SPEC.cx,
    z: STAZIONE_TERMINAL_SPEC.cz, // Exact real OSM Stazione di Catania Centrale way[70971004] + curved canopies!
    yaw: STAZIONE_TERMINAL_SPEC.yaw,
    nativeW: 280.0,
    nativeD: 110.0,
    targetW: 280.0,
    targetD: 110.0,
    halfW: 140.0,
    halfD: 55.0,
    worldPolygon: STAZIONE_CENTRALE_POLYGON,
    roadMaskMode: 'solid',
    roadMaskInset: 0.90,
  }),
  defineStructure({
    id: 'piazza_giovanni_xxiii',
    name: 'Piazza Papa Giovanni XXIII · Fontana del Ratto di Proserpina',
    complex: 'landmark',
    x: PIAZZA_GIOVANNI_XXIII_CENTER.x,
    z: PIAZZA_GIOVANNI_XXIII_CENTER.z,
    yaw: 0,
    nativeW: 98.0,
    nativeD: 100.0,
    targetW: 98.0,
    targetD: 100.0,
    halfW: 49.0,
    halfD: 50.0,
    worldPolygon: PIAZZA_GIOVANNI_XXIII_POLYGON,
    roadMaskMode: 'passable',
    isGroundSurface: true,
  }),
  defineStructure({
    id: 'metro_giovanni_xxiii',
    name: 'Metro Catania · Stazione Giovanni XXIII',
    complex: 'landmark',
    x: METRO_GIOVANNI_XXIII_CENTER.x,
    z: METRO_GIOVANNI_XXIII_CENTER.z,
    yaw: METRO_GIOVANNI_XXIII_CENTER.yaw,
    nativeW: 80.0,
    nativeD: 30.0,
    targetW: 80.0,
    targetD: 30.0,
    halfW: 40.0,
    halfD: 15.0,
    worldPolygon: METRO_GIOVANNI_XXIII_POLYGON,
    roadMaskMode: 'passable',
    isGroundSurface: true,
  }),
  defineStructure({
    id: 'le_ciminiere',
    landmarkId: 'le_ciminiere',
    name: 'Centro Culturale e Fieristico Le Ciminiere · Zō & Museo dello Sbarco',
    complex: 'landmark',
    x: 1348.0,
    z: -786.0, // True 1:1 ~255m x 175m real OSM complex east of Viale Africa!
    yaw: 0.593,
    nativeW: 255.0,
    nativeD: 175.0,
    targetW: 255.0,
    targetD: 175.0,
    halfW: 127.5,
    halfD: 87.5,
    worldPolygon: LE_CIMINIERE_POLYGON,
    roadMaskMode: 'solid',
    roadMaskInset: 0.92,
  }),
  defineStructure({
    id: 'porto_catania',
    landmarkId: 'porto_catania',
    name: 'Porto di Catania · Moli e Capitaneria',
    complex: 'landmark',
    lat: 37.49672,
    lon: 15.0955,
    yaw: 0.0,
    nativeW: 850.0,
    nativeD: 1080.0,
    targetW: 850.0,
    targetD: 1080.0,
    halfW: 425.0,
    halfD: 540.0,
    worldPolygon: [
      [352.0, 108.0],
      [560.0, 144.0],
      [985.0, 195.0],
      [1155.0, 540.0],
      [1065.0, 995.0],
      [910.0, 1255.0],
      [270.0, 1185.0],
      [295.0, 1020.0],
      [318.0, 820.0],
      [352.0, 620.0],
      [352.0, 260.0],
    ],
    roadMaskMode: 'passable',
  }),
  defineStructure({
    id: 'stadio_massimino',
    landmarkId: 'stadio_massimino',
    name: 'Stadio Angelo Massimino · Cibali',
    complex: 'landmark',
    x: -1371.7,
    z: -1513.3, // Exact real OSM pitch center way[566455243]!
    yaw: 2.2895, // +131.18°: local -Z = SW Piazza Spedini (Tribuna A), +Z = NE Via Cifali (Tribuna B), +X = NW Curva Nord, -X = SE Curva Sud
    nativeW: 244.0,
    nativeD: 176.0,
    targetW: 244.0,
    targetD: 176.0,
    halfW: 122.0,
    halfD: 88.0,
    localPolygon: [
      // Curva Nord (+X) semicircle + Tribuna B (+Z) + Curva Sud (-X) semicircle + Tribuna A (-Z) rationalist facade bulge
      [45.0, -76.0],
      [78.0, -68.6],
      [104.2, -47.3],
      [118.4, -19.5],
      [118.4, 19.5],
      [104.2, 47.3],
      [78.0, 68.6],
      [45.0, 76.0],
      [-45.0, 76.0],
      [-78.0, 68.6],
      [-104.2, 47.3],
      [-118.4, 19.5],
      [-118.4, -19.5],
      [-104.2, -47.3],
      [-78.0, -68.6],
      [-45.0, -76.0],
      [-36.0, -78.0],
      [-34.0, -86.5],
      [34.0, -86.5],
      [36.0, -78.0],
    ],
    roadMaskMode: 'solid',
    roadMaskInset: 0.90, // Keeps Via Cifali, Piazza Spedini, and Via Gaetano D'Emanuele 100% open!
    uniformScale: true,
  }),

  // ═══════════════════════════════════════════════════════════════════════════
  // 8. QUARTIERE CIBALI — MODULAR SPORTS, CIVIC, SCHOOL & CASERMA COMPLEXES
  // ═══════════════════════════════════════════════════════════════════════════
  defineStructure({
    id: 'piazza_spedini_forecourt',
    name: 'Piazza Vincenzo Spedini · Piazzale Stadio',
    complex: 'stadio',
    x: -1461.0,
    z: -1403.0,
    yaw: 0.27,
    nativeW: 48.0,
    nativeD: 112.0,
    targetW: 48.0,
    targetD: 112.0,
    worldPolygon: [
      [-1498.0, -1448.0],
      [-1456.0, -1464.0],
      [-1424.0, -1354.0],
      [-1465.0, -1344.0],
    ],
    roadMaskMode: 'passable',
    isGroundSurface: true,
  }),
  defineStructure({
    id: 'palaspedini_complesso',
    name: 'PalaSpedini (Prof. Luciano Abramo) & Campo Basket',
    complex: 'stadio',
    x: -1405.5,
    z: -1373.5,
    yaw: 0.255,
    nativeW: 45.0,
    nativeD: 85.0,
    targetW: 45.0,
    targetD: 85.0,
    halfW: 22.5,
    halfD: 42.5,
    roadMaskMode: 'solid',
    roadMaskInset: 0.78,
  }),
  defineStructure({
    id: 'campo_cibalino',
    name: 'Campo Sportivo Cibalino & Tribune',
    complex: 'stadio',
    x: -1322.5,
    z: -1359.5,
    yaw: 0.2793,
    nativeW: 81.0,
    nativeD: 87.0,
    targetW: 81.0,
    targetD: 87.0,
    halfW: 40.5,
    halfD: 43.5,
    roadMaskMode: 'solid',
    roadMaskInset: 0.80,
  }),
  defineStructure({
    id: 'cibalino_south_wing',
    name: 'Complesso Scolastico · Via Ferrante Aporti',
    complex: 'cibali',
    x: -1384.9,
    z: -1313.5,
    yaw: -1.2043,
    nativeW: 34.0,
    nativeD: 28.0,
    targetW: 34.0,
    targetD: 28.0,
    halfW: 17.0,
    halfD: 14.0,
    roadMaskMode: 'solid',
    roadMaskInset: 0.78,
  }),
  defineStructure({
    id: 'campi_nw_soccer',
    name: 'Campo di Allenamento NW · Via Cristaldi',
    complex: 'stadio',
    x: -1490.8,
    z: -1620.8,
    yaw: -0.4538,
    nativeW: 26.0,
    nativeD: 51.0,
    targetW: 26.0,
    targetD: 51.0,
    halfW: 13.0,
    halfD: 25.5,
    roadMaskMode: 'solid',
    roadMaskInset: 0.82,
  }),
  defineStructure({
    id: 'campi_nw_futsal',
    name: 'Campetto Calcio a 5 NW · Via Cantone',
    complex: 'stadio',
    x: -1530.8,
    z: -1579.8,
    yaw: 0.3316,
    nativeW: 22.0,
    nativeD: 42.0,
    targetW: 22.0,
    targetD: 42.0,
    halfW: 11.0,
    halfD: 21.0,
    roadMaskMode: 'solid',
    roadMaskInset: 0.82,
  }),
  defineStructure({
    id: 'polizia_municipale',
    name: 'Comando Polizia Municipale · Piazza Spedini',
    complex: 'cibali',
    x: -1498.5,
    z: -1382.5,
    yaw: -1.3614,
    nativeW: 66.0,
    nativeD: 26.4,
    targetW: 66.0,
    targetD: 26.4,
    halfW: 33.0,
    halfD: 13.2,
    roadMaskMode: 'solid',
    roadMaskInset: 0.80,
  }),
  defineStructure({
    id: 'scuola_corridoni',
    name: 'Istituto Comprensivo Filippo Corridoni',
    complex: 'cibali',
    x: -1534.0,
    z: -1346.5,
    yaw: 0.2094,
    nativeW: 33.0,
    nativeD: 16.0,
    targetW: 33.0,
    targetD: 16.0,
    halfW: 16.5,
    halfD: 8.0,
    roadMaskMode: 'solid',
    roadMaskInset: 0.80,
  }),
  defineStructure({
    id: 'scuola_de_roberto',
    name: 'Istituto Comprensivo Federico De Roberto · Via dell\'Atleta',
    complex: 'cibali',
    x: -1538.5,
    z: -1423.5,
    yaw: -1.3439,
    nativeW: 18.4,
    nativeD: 56.0,
    targetW: 18.4,
    targetD: 56.0,
    halfW: 9.2,
    halfD: 28.0,
    roadMaskMode: 'solid',
    roadMaskInset: 0.80,
  }),
  defineStructure({
    id: 'isolato_maratona',
    name: 'Isolato Via Maratona · Piazza Spedini Sud',
    complex: 'cibali',
    x: -1461.8,
    z: -1301.6,
    yaw: -1.3788,
    nativeW: 66.4,
    nativeD: 95.6,
    targetW: 66.4,
    targetD: 95.6,
    halfW: 33.2,
    halfD: 47.8,
    roadMaskMode: 'solid',
    roadMaskInset: 0.82,
  }),
  defineStructure({
    id: 'liceo_principe_umberto',
    name: 'Liceo Scientifico Principe Umberto di Savoia',
    complex: 'cibali',
    x: -1207.5,
    z: -1598.2,
    yaw: 0.7679,
    nativeW: 54.0,
    nativeD: 80.4,
    targetW: 54.0,
    targetD: 80.4,
    halfW: 27.0,
    halfD: 40.2,
    roadMaskMode: 'solid',
    roadMaskInset: 0.82,
  }),
  defineStructure({
    id: 'via_chisari_nord',
    name: 'Comparto Via Chisari Nord · Ambulatorio Delta',
    complex: 'cibali',
    x: -1286.6,
    z: -1696.2,
    yaw: 0.7156,
    nativeW: 79.6,
    nativeD: 55.0,
    targetW: 79.6,
    targetD: 55.0,
    halfW: 39.8,
    halfD: 27.5,
    roadMaskMode: 'solid',
    roadMaskInset: 0.80,
  }),
  defineStructure({
    id: 'via_chisari_terrace',
    name: 'Isolati Via Chisari · Largo Filippo Raciti',
    complex: 'cibali',
    x: -1244.0,
    z: -1657.0,
    yaw: 1.0996,
    nativeW: 80.0,
    nativeD: 27.0,
    targetW: 80.0,
    targetD: 27.0,
    halfW: 40.0,
    halfD: 13.5,
    roadMaskMode: 'solid',
    roadMaskInset: 0.80,
  }),
  defineStructure({
    id: 'scuola_superiore_catania',
    name: 'Scuola Superiore di Catania · Via Valdisavoia',
    complex: 'cibali',
    x: -1402.2,
    z: -1807.7,
    yaw: -0.0698,
    nativeW: 88.0,
    nativeD: 58.4,
    targetW: 88.0,
    targetD: 58.4,
    halfW: 44.0,
    halfD: 29.2,
    roadMaskMode: 'solid',
    roadMaskInset: 0.82,
  }),
  defineStructure({
    id: 'caserma_62_reggimento',
    name: 'Caserma Erminio Sommaruga · 62° Reggimento Fanteria Sicilia',
    complex: 'cibali',
    x: -1007.5,
    z: -1723.4,
    yaw: -1.4486,
    nativeW: 219.0,
    nativeD: 232.6,
    targetW: 219.0,
    targetD: 232.6,
    halfW: 109.5,
    halfD: 116.3,
    roadMaskMode: 'solid',
    roadMaskInset: 0.88,
  }),
  defineStructure({
    id: 'ognina',
    landmarkId: 'ognina',
    name: 'Porticciolo di Ognina · Lungomare',
    complex: 'landmark',
    x: 2420.0,
    z: -2995.0,
    yaw: 0,
    nativeW: 220.0,
    nativeD: 240.0,
    targetW: 220.0,
    targetD: 240.0,
    halfW: 110.0,
    halfD: 120.0,
    worldPolygon: OGNINA_WATERFRONT_POLYGON,
    roadMaskMode: 'passable',
  }),

  // ═══════════════════════════════════════════════════════════════════════════
  // 9. CENTRO STORICO MONUMENTALE (1:1 VIA CROCIFERI, VITTORIO EMANUELE II,
  //    VIA GARIBALDI / PIAZZA MAZZINI & PIAZZA TEATRO MASSIMO)
  // ═══════════════════════════════════════════════════════════════════════════
  defineStructure({
    id: 'arco_san_benedetto',
    name: 'Arco di San Benedetto · Via Crociferi',
    complex: 'centro_storico',
    x: -200.5,
    z: -138.0,
    yaw: -0.022,
    nativeW: 12.0,
    nativeD: 14.0,
    targetW: 12.0,
    targetD: 14.0,
    halfW: 6.0,
    halfD: 7.0,
    roadMaskMode: 'passable',
  }),
  defineStructure({
    id: 'chiesa_san_benedetto',
    name: 'Chiesa e Badia di San Benedetto · Via Crociferi',
    complex: 'centro_storico',
    x: -233.0,
    z: -172.0,
    yaw: -0.022,
    nativeW: 38.0,
    nativeD: 48.0,
    targetW: 38.0,
    targetD: 48.0,
    halfW: 19.0,
    halfD: 24.0,
    roadMaskMode: 'solid',
    roadMaskInset: 0.85,
  }),
  defineStructure({
    id: 'san_francesco_borgia',
    name: 'Chiesa di San Francesco Borgia e Collegio dei Gesuiti',
    complex: 'centro_storico',
    x: -234.0,
    z: -248.0,
    yaw: -0.022,
    nativeW: 42.0,
    nativeD: 74.0,
    targetW: 42.0,
    targetD: 74.0,
    halfW: 21.0,
    halfD: 37.0,
    roadMaskMode: 'solid',
    roadMaskInset: 0.85,
  }),
  defineStructure({
    id: 'chiesa_san_giuliano',
    name: 'Chiesa di San Giuliano · Via Crociferi',
    complex: 'centro_storico',
    x: -168.0,
    z: -238.0,
    yaw: -0.022,
    nativeW: 38.0,
    nativeD: 46.0,
    targetW: 38.0,
    targetD: 46.0,
    halfW: 19.0,
    halfD: 23.0,
    roadMaskMode: 'solid',
    roadMaskInset: 0.85,
  }),
  defineStructure({
    id: 'chiesa_san_camillo',
    name: 'Chiesa di San Camillo dei Mercedari · Via Crociferi',
    complex: 'centro_storico',
    x: -225.0,
    z: -356.0,
    yaw: -0.022,
    nativeW: 34.0,
    nativeD: 44.0,
    targetW: 34.0,
    targetD: 44.0,
    halfW: 17.0,
    halfD: 22.0,
    roadMaskMode: 'solid',
    roadMaskInset: 0.85,
  }),
  defineStructure({
    id: 'villa_cerami_crociferi',
    name: 'Villa Cerami · Portale Via Crociferi',
    complex: 'centro_storico',
    x: -194.5,
    z: -456.0,
    yaw: -0.022,
    nativeW: 46.0,
    nativeD: 42.0,
    targetW: 46.0,
    targetD: 42.0,
    halfW: 23.0,
    halfD: 21.0,
    roadMaskMode: 'passable',
  }),
  defineStructure({
    id: 'san_francesco_assisi',
    name: "Chiesa di San Francesco d'Assisi & Gravina Cruyllas",
    complex: 'centro_storico',
    x: -231.0,
    z: -98.0,
    yaw: 0.14,
    nativeW: 44.0,
    nativeD: 34.0,
    targetW: 44.0,
    targetD: 34.0,
    halfW: 22.0,
    halfD: 17.0,
    roadMaskMode: 'solid',
    roadMaskInset: 0.84,
  }),
  defineStructure({
    id: 'chiesa_san_placido',
    name: 'Chiesa di San Placido · Piazza San Placido',
    complex: 'centro_storico',
    x: 248.0,
    z: -56.0,
    yaw: 0.14,
    nativeW: 26.0,
    nativeD: 34.0,
    targetW: 26.0,
    targetD: 34.0,
    halfW: 13.0,
    halfD: 17.0,
    roadMaskMode: 'solid',
    roadMaskInset: 0.84,
  }),
  defineStructure({
    id: 'palazzo_platamone',
    name: 'Palazzo Platamone · Palazzo della Cultura',
    complex: 'centro_storico',
    x: 268.0,
    z: -88.0,
    yaw: 0.14,
    nativeW: 40.0,
    nativeD: 18.0,
    targetW: 40.0,
    targetD: 18.0,
    halfW: 20.0,
    halfD: 9.0,
    roadMaskMode: 'solid',
    roadMaskInset: 0.84,
  }),
  defineStructure({
    id: 'palazzo_biscari',
    name: 'Palazzo Biscari · Via Museo Biscari',
    complex: 'centro_storico',
    x: 198.0,
    z: -1.0,
    yaw: 0.14,
    nativeW: 76.0,
    nativeD: 42.0,
    targetW: 76.0,
    targetD: 42.0,
    halfW: 38.0,
    halfD: 21.0,
    roadMaskMode: 'solid',
    roadMaskInset: 0.86,
  }),
  defineStructure({
    id: 'palazzo_valle',
    name: 'Palazzo Valle · Via Vittorio Emanuele II',
    complex: 'centro_storico',
    x: 168.0,
    z: -116.0,
    yaw: 0.14,
    nativeW: 38.0,
    nativeD: 24.0,
    targetW: 38.0,
    targetD: 24.0,
    halfW: 19.0,
    halfD: 12.0,
    roadMaskMode: 'solid',
    roadMaskInset: 0.84,
  }),
  defineStructure({
    id: 'convitto_cutelli',
    name: 'Convitto Nazionale Mario Cutelli · Via Vittorio Emanuele II',
    complex: 'centro_storico',
    x: 454.0,
    z: -102.0,
    yaw: 0.14,
    nativeW: 42.0,
    nativeD: 42.0,
    targetW: 42.0,
    targetD: 42.0,
    halfW: 21.0,
    halfD: 21.0,
    roadMaskMode: 'solid',
    roadMaskInset: 0.85,
  }),
  defineStructure({
    id: 'piazza_mazzini',
    name: 'Piazza Mazzini · Colonnati Dorici',
    complex: 'centro_storico',
    x: -290.7,
    z: 62.8,
    yaw: 0.238,
    nativeW: 68.0,
    nativeD: 52.0,
    targetW: 68.0,
    targetD: 52.0,
    halfW: 34.0,
    halfD: 26.0,
    roadMaskMode: 'passable',
    isGroundSurface: true,
  }),
  defineStructure({
    id: 'bellini_palazzo_est',
    name: 'Palazzi Piazza Vincenzo Bellini Est',
    complex: 'centro_storico',
    x: 376.0,
    z: -248.0,
    yaw: 0.25,
    nativeW: 34.0,
    nativeD: 42.0,
    targetW: 34.0,
    targetD: 42.0,
    halfW: 17.0,
    halfD: 21.0,
    roadMaskMode: 'solid',
    roadMaskInset: 0.85,
  }),
  defineStructure({
    id: 'bellini_palazzo_sud',
    name: 'Palazzi Piazza Vincenzo Bellini Sud',
    complex: 'centro_storico',
    x: 338.0,
    z: -196.0,
    yaw: 0.25,
    nativeW: 42.0,
    nativeD: 24.0,
    targetW: 42.0,
    targetD: 24.0,
    halfW: 21.0,
    halfD: 12.0,
    roadMaskMode: 'solid',
    roadMaskInset: 0.85,
  }),
  defineStructure({
    id: 'bellini_palazzo_nord',
    name: 'Palazzi Piazza Vincenzo Bellini Nord',
    complex: 'centro_storico',
    x: 312.0,
    z: -298.0,
    yaw: 0.25,
    nativeW: 48.0,
    nativeD: 34.0,
    targetW: 48.0,
    targetD: 34.0,
    halfW: 24.0,
    halfD: 17.0,
    roadMaskMode: 'solid',
    roadMaskInset: 0.85,
  }),
] as const;

export const STRUCTURE_BY_ID: Readonly<Record<string, StandaloneStructureSpec>> = Object.fromEntries(
  CATANIA_STANDALONE_STRUCTURES.map((s) => [s.id, s]),
);

export const STANDALONE_LANDMARK_SPECS: readonly StandaloneStructureSpec[] =
  CATANIA_STANDALONE_STRUCTURES.filter((s) => s.landmarkId != null);

export const STANDALONE_HERO_SPECS: readonly StandaloneStructureSpec[] =
  CATANIA_STANDALONE_STRUCTURES.filter((s) => s.landmarkId == null);

/**
 * Audit pairwise OBB overlaps among all standalone solid/building/park structures
 * (ground paving slabs such as Piazza del Duomo / Piazza Università are excluded from
 * colliding with focal fountains standing directly on top of them).
 */
export function verifyNoStandaloneOverlaps(): { a: string; b: string }[] {
  const solids = CATANIA_STANDALONE_STRUCTURES.filter((s) => !s.isGroundSurface);
  const overlaps: { a: string; b: string }[] = [];
  for (let i = 0; i < solids.length; i++) {
    for (let j = i + 1; j < solids.length; j++) {
      const sa = solids[i];
      const sb = solids[j];
      const hit =
        sa.worldPolygon || sb.worldPolygon
          ? polygonsIntersect2D(getStructureWorldPolygon(sa), getStructureWorldPolygon(sb))
          : obbIntersectsOBB(sa.obb, sb.obb, 0);
      if (hit) {
        overlaps.push({ a: sa.id, b: sb.id });
      }
    }
  }
  return overlaps;
}

/**
 * Pure Three.js-free transform from 1:1 Catania world (wx, wz) into a standalone
 * structure's native unscaled builder coordinates (lx, lz).
 */
export function worldToSpecLocal(
  wx: number,
  wz: number,
  spec: StandaloneStructureSpec,
): { lx: number; lz: number } {
  const { lx, lz } = worldToLocal(wx, wz, spec.frame);
  return {
    lx: lx / (spec.scaleX || 1),
    lz: lz / (spec.scaleZ || 1),
  };
}

/**
 * Pure Three.js-free transform from a standalone structure's native unscaled builder
 * coordinates (lx, lz) into 1:1 Catania world coordinates (x, z).
 */
export function specLocalToWorld(
  lx: number,
  lz: number,
  spec: StandaloneStructureSpec,
): { x: number; z: number } {
  return localToWorld(lx * spec.scaleX, lz * spec.scaleZ, spec.frame);
}

/**
 * Returns the authoritative 2D world-space polygon for a standalone structure
 * (exact non-rectangular silhouette when provided, e.g. cruciform Cathedral,
 * otherwise its tight oriented bounding box corners).
 */
export function getStructureWorldPolygon(
  spec: StandaloneStructureSpec,
): readonly (readonly [number, number])[] {
  return spec.worldPolygon ?? obbCorners(spec.obb);
}


