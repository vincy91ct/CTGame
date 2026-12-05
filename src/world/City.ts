import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { StreetlampAnchor } from '../graphics/CataniaNightLighting';
import { CONFIG } from '../config';
import {
  makeAsphaltTexture, makeAsphaltRoughnessMap, makeAsphaltNormalMap,
  makeLampPoolTexture,
} from './Textures';
import { updateFoliageWind } from '../graphics/FoliageWind';
import {
  beginCityNatureCollection,
  endCityNatureCollection,
} from './natureGlbLoader';
import { populateCataniaNatureDressing } from './natureCityDressing';
import {
  buildCataniaAerialAndAirport,
  FONTANAROSSA_APRON_CENTER,
} from './aerialAndAirport';
import type { CarType } from './CarFactory';
import {
  VILLA_BELLINI_LANDMARKS,
  buildVillaBelliniLandmark,
  isInViaSantEuplioRoadway,
  villaBelliniGroundHeight,
  villaBelliniLocationName,
  type StreetEW,
  type StreetNS,
} from './sectors/villaBellini';
import { buildGiardinoPaciniAndAlcalaEnsemble } from './sectors/giardinoPacini';
import {
  GIARDINO_PACINI_LANDMARKS,
  giardinoPaciniGroundHeight,
  giardinoPaciniLocationName,
} from './sectors/giardinoPaciniLayout';
import { buildPiazzaMartiriEnsemble } from './sectors/piazzaMartiri';
import { buildPiazzaMartiriPerimeterEnsemble } from './sectors/piazzaMartiriPerimeter';
import { buildPasseggiataMarinaEnsemble } from './sectors/passeggiataMarina';
import {
  PIAZZA_MARTIRI_LANDMARKS,
  piazzaMartiriGroundHeight,
  piazzaMartiriLocationName,
} from './sectors/piazzaMartiriLayout';
import { CATANIA_NORTH_LANDMARKS } from './sectors/cataniaNorth';
import {
  SANGIULIANO_Z,
  sangiulianoClimbOffset,
} from './sangiulianoSlope';
import {
  CATANIA_Z,
  DUOMO_ETNEA_BLOCKS,
  DUOMO_ETNEA_EW_STREETS,
  DUOMO_ETNEA_LANDMARKS,
  DUOMO_ETNEA_NS_STREETS,
  PLAZA,
  VIA_ETNEA_HALF_W,
  duomoEtneaGroundHeight,
  duomoEtneaLocationName,
  etneaLocalToWorld,
  etneaWorldToLocal,
} from './duomoEtneaLayout';
import {
  obbCorners,
  type OrientedAABB,
} from './orientedFrame';
import {
  STREET_POLYLINES,
  isPointOnPolylineRoad,
  type RoadClass,
  type StreetPolyline,
} from './streetPolylines';
import { buildDuomoAndUniversitaStandalone } from './duomoEtnea';
import {
  STESICORO_LANDMARKS,
  stesicoroGroundHeight,
  stesicoroLocationName,
} from './stesicoroLayout';
import { getCataniaLandPolygon } from './cataniaCoastline';
import { buildPiazzaStesicoroStandalone } from './piazzaStesicoro';
import {
  CORSO_FULL_CORRIDOR_POINTS,
  CORSO_ITALIA_LANDMARKS,
  corsoItaliaGroundHeight,
  corsoItaliaLocationName,
  isPointOnCorsoItaliaRoad,
} from './corsoItaliaLayout';
import { TRENTO_CENTER, VERGA_CENTER } from './sectors/trentoVergaLayout';
import { buildPiazzaCavour } from './sectors/piazzaCavour';
import {
  CHIESA_SANT_AGATA_BORGO_CENTER,
  CHIESA_SS_SACRAMENTO_BORGO_CENTER,
  CHIOSCO_BORGO_CENTER,
  FONTANA_CERERE_CENTER,
  piazzaCavourGroundHeight,
  piazzaCavourLocationName,
} from './sectors/piazzaCavourLayout';
import {
  STRUCTURE_BY_ID,
  CATANIA_STANDALONE_STRUCTURES,
} from './cataniaRegistry';
import { pointInOBB, pointInPolygon2D } from './orientedFrame';
import { LANDMARK_ZONES, STESICORO_WORLD_ANCHOR } from './cataniaMasks';
import { CATANIA_GEO_ANCHORS, latLonToWorld } from './geoProjection';
import { buildCataniaLandmarks } from './cataniaLandmarks';
import { buildCataniaEtnaBackdrop } from './cataniaEtnaBackdrop';
import { OsmCataniaStreamer } from './osmCataniaStreamer';
import {
  buildCataniaLungomareEnsemble,
  isPointOnLungomareRoad,
  lungomareGroundHeight,
  lungomareLocationName,
  piazzaEuropaLocationName,
  LUNGOMARE_ROAD_WORLD_POINTS,
  LUNGOMARE_STATIONS,
} from './lungomare/index';
import { buildCorsoItaliaCorridor } from './corsoItalia';
import {
  buildStadioMassiminoModule,
  buildCibaliDistrictModules,
  stadioGroundHeight,
  stadioLocationName,
  cibaliDistrictGroundHeight,
  cibaliDistrictLocationName,
} from './stadio/index';
import {
  buildBenedettiniModule,
  benedettiniGroundHeight,
  benedettiniLocationName,
} from './benedettini/index';
import {
  buildCataniaMonumentPlazas,
  monumentsGroundHeight,
  monumentsLocationName,
} from './monuments/index';
import {
  CIBALI_BOUNDS,
  CIBALI_LANDMARKS,
  CIBALI_POLYLINES,
  cibaliGroundHeight,
} from './cibali/index';
import {
  CATANIA_PARKED_VEHICLES,
  isForbiddenVehicleSpawnPoint,
} from './vehicleSpawns';
import {
  PLEBISCITO_BOUNDS,
  PLEBISCITO_LANDMARKS,
  PLEBISCITO_POLYLINES,
  plebiscitoGroundHeight,
  plebiscitoLocationName,
} from './plebiscito/index';
import {
  PORTO_SUD_BOUNDS,
  PORTO_SUD_LANDMARKS,
  PORTO_SUD_POLYLINES,
  buildPortoSudModule,
  laPlayaGroundHeight,
  laPlayaLocationName,
  portoCataniaGroundHeight,
  portoCataniaLocationName,
  portoSudGroundHeight,
  portoSudLocationName,
} from './portoSud/index';
import {
  OVEST_NESIMA_BOUNDS,
  OVEST_NESIMA_LANDMARKS,
  OVEST_NESIMA_POLYLINES,
  buildOvestNesimaModule,
  ovestNesimaGroundHeight,
  ovestNesimaLocationName,
} from './ovestNesima/index';
import {
  BORGO_NORD_BOUNDS,
  BORGO_NORD_LANDMARKS,
  BORGO_NORD_POLYLINES,
  borgoNordGroundHeight,
  borgoNordLocationName,
  buildBorgoNordModule,
} from './borgoNord/index';
import {
  EST_PICANELLO_BOUNDS,
  EST_PICANELLO_LANDMARKS,
  EST_PICANELLO_POLYLINES,
  buildEstPicanelloModule,
  estPicanelloGroundHeight,
  estPicanelloLocationName,
} from './estPicanello/index';
import {
  CENTRO_STORICO_TELEPORTS,
  buildCentroStoricoModule,
  centroStoricoGroundHeight,
  centroStoricoLocationName,
} from './centroStorico/index';

export type AABB = OrientedAABB;
export interface CircleCollider { x: number; z: number; r: number }
export interface CarSpawn { x: number; z: number; heading: number; type: CarType }
export type CityBlockType = 'buildings' | 'park' | 'plaza' | 'monastery' | 'castle' | 'theatre' | 'docks' | 'historic-buildings';
/** 'lots' = continuous street frontage split into lots; 'courtyard' = palazzo around an inner courtyard;
 *  'church' = Chiesa di San Biagio; 'bare' = plaza slab only (decor placed by hand in buildCity) */
export type CityBlockStyle = 'lots' | 'courtyard' | 'church' | 'bare';
export interface CityBlock { x: number; z: number; w: number; d: number; type: CityBlockType; name: string; style?: CityBlockStyle }

export interface AxialTrafficRoute {
  kind: 'axial';
  axis: 'x' | 'z';
  center: number;
  min: number;
  max: number;
  width: number;
  roadClass: RoadClass;
  name: string;
}

export interface PolylineTrafficRoute {
  kind: 'polyline';
  points: [number, number][];
  width: number;
  roadClass: RoadClass;
  name: string;
}

export type TrafficRoute = AxialTrafficRoute | PolylineTrafficRoute;

export interface City {
  group: THREE.Group;
  colliders: AABB[];
  circles: CircleCollider[];
  parkedCars: CarSpawn[];
  roadCenters: number[];
  roadCentersNS: number[];
  roadCentersEW: number[];
  streetsNS: StreetNS[];
  streetsEW: StreetEW[];
  streetPolylines: StreetPolyline[];
  trafficRoutes: TrafficRoute[];
  blocks: CityBlock[];
  onRoad: (x: number, z: number) => boolean;
  getGroundHeight: (x: number, z: number, currentY?: number) => number;
  bounds: { xMin: number; xMax: number; zMin: number; zMax: number };
  landmarks: { name: string; x: number; z: number }[];
  getLocationName: (x: number, z: number, currentY?: number) => string;
  asphaltMat: THREE.MeshStandardMaterial;
  lampMats: THREE.MeshStandardMaterial[];
  facadeMats: THREE.MeshStandardMaterial[];
  lampPoolMat?: THREE.MeshBasicMaterial;
  streetlampPositions: StreetlampAnchor[];
  streamer?: OsmCataniaStreamer;
  natureGroup?: THREE.Group;
  setDrawDistance?: (meters: number) => void;
  dispose?: () => void;
  baseColliderCount: number;
  updateDynamic?: (dt: number, elapsed: number, dayFactor: number, focusX: number, focusZ: number, playerX: number, playerZ: number) => void;
}

/** Active runtime OSM streamer reference (null in headless Node unit tests). */
let _activeOsmStreamer: OsmCataniaStreamer | null = null;

/** Release global active streamer reference when Game disposes. */
export function clearActiveOsmStreamer(streamer?: OsmCataniaStreamer): void {
  if (!streamer || _activeOsmStreamer === streamer) {
    _activeOsmStreamer = null;
  }
}

/* Catania — TRUE 1:1 Pure Geographic North reconstruction (1 world unit = 1 real meter).
 * The Via Etnea Hero Spine below is authored in Etnea-local coordinates (local -Z = up Via Etnea
 * from Piazza del Duomo at z = -31.125 to Circonvallazione / Tondo Gioeni at z = -2695) and
 * mounted into 1:1 Pure Geographic North world space via ETNEA_CORRIDOR_FRAME (~13.30° W of North).
 */
type Span = [number, number];
const southOfEtnea: Span[] = [[-2.75, 92]];

const NS_STREETS: { x: number; w: number; name: string; spans?: Span[] }[] = [
  { x: -37, w: 4.5, name: 'Via San Calogero Est', spans: southOfEtnea },
  { x: -19, w: 4.5, name: 'Via Gisira', spans: [[21.75, 92]] },
  { x: 0, w: VIA_ETNEA_HALF_W * 2, name: 'Via Etnea', spans: [[SANGIULIANO_Z - 12, -59.5]] },
  { x: 0, w: VIA_ETNEA_HALF_W * 2, name: 'Via Porticello (Porto)', spans: [[21.75, 92]] },
  { x: 19, w: 4.5, name: 'Via Maria Callas', spans: [[68.5, 92]] },
  { x: 36, w: 4.5, name: 'Via Ventimiglia', spans: [[68.5, 92]] },
  ...DUOMO_ETNEA_NS_STREETS,
];
const EW_STREETS: { z: number; w: number; name: string; xs?: Span[] }[] = [
  { z: 0, w: 5.5, name: 'Via Giuseppe Garibaldi', xs: [[-100, -36]] },
  { z: 0, w: 5.5, name: 'Via Cardinale Dusmet Est', xs: [[37.5, 100]] },
  { z: 18.0, w: 7.5, name: 'Via Cardinale Giuseppe Benedetto Dusmet', xs: [[-100, 100]] },
  { z: 45, w: 4.5, name: 'Via Belfiore / Via San Calogero', xs: [[-100, 2.2], [36.2, 100]] },
  { z: SANGIULIANO_Z, w: 7, name: 'Via Sangiuliano (Quattro Canti)', xs: [[-100, 100]] },
  ...DUOMO_ETNEA_EW_STREETS,
];

const sidewalk = CONFIG.city.sidewalkThickness;

export const BLOCKS: CityBlock[] = [
  ...DUOMO_ETNEA_BLOCKS,

  // ————— South of Piazza del Duomo (Via Garibaldi / La Pescheria / Discesa di Porta Uzeda) —————
  { x: -69.6, z: +8.5, w: 60.75, d: 11.5, type: 'buildings', name: 'Borgo San Mauro' },
  { x: -28, z: +8.5, w: 13.5, d: 11.5, type: 'plaza', style: 'bare', name: 'Palazzo San Demetrio (Angolo Via Garibaldi)' },
  { x: -10.6, z: +8.5, w: 12.25, d: 11.5, type: 'plaza', style: 'bare', name: 'La Pescheria (Piazza Alonzo di Benedetto)' },
  { x: +10.6, z: +8.5, w: 12.25, d: 11.5, type: 'plaza', style: 'bare', name: 'Palazzo dei Chierici (Ala Sud)' },
  { x: +27.6, z: +8.5, w: 12.5, d: 11.5, type: 'plaza', style: 'bare', name: 'Discesa di Porta Uzeda' },
  { x: +69.1, z: +8.5, w: 61.75, d: 11.5, type: 'buildings', name: 'Centro storico est' },
  // Real-aligned Giardino Pacini, Piazza Alcalà / Paolo Borsellino, Northern Via Etnea, Piazza Stesicoro,
  // expanded Villa Bellini, Borgo & Circonvallazione are handled by dedicated Monumental Islands + 1:1 OSM chunks.
];

const PLAZA_BLOCK: CityBlock = {
  x: (PLAZA.x0 + PLAZA.x1) / 2,
  z: (PLAZA.z0 + PLAZA.z1) / 2,
  w: PLAZA.x1 - PLAZA.x0,
  d: PLAZA.z1 - PLAZA.z0,
  type: 'plaza',
  name: 'Piazza del Duomo',
};

const _pescheriaW = etneaLocalToWorld(-10.6, 8.5);
const _quattroCantiW = etneaLocalToWorld(0, SANGIULIANO_Z);

const LANDMARKS: City['landmarks'] = [
  ...DUOMO_ETNEA_LANDMARKS,
  { name: 'La Pescheria (Piazza Alonzo di Benedetto)', x: Math.round(_pescheriaW.x * 10) / 10, z: Math.round(_pescheriaW.z * 10) / 10 },
  { name: 'Quattro Canti', x: Math.round(_quattroCantiW.x * 10) / 10, z: Math.round(_quattroCantiW.z * 10) / 10 },
  ...STESICORO_LANDMARKS,
  ...CATANIA_NORTH_LANDMARKS,
];

function effectiveBlockDims(b: CityBlock): { w: number; d: number } {
  if (
    (b.type === 'buildings' || b.type === 'historic-buildings' || b.type === 'park') &&
    b.style !== 'church' &&
    b.w > 10 &&
    b.d > 10
  ) {
    return { w: b.w - 1.8, d: b.d - 1.8 };
  }
  return { w: b.w, d: b.d };
}

/** Merge static single-material meshes in a root group by (material, castShadow, receiveShadow, hasUv, excludeGtao) to drastically reduce draw calls */
function mergeStaticMeshes(root: THREE.Group) {
  root.updateMatrixWorld(true);
  type Bucket = {
    mat: THREE.Material;
    castShadow: boolean;
    receiveShadow: boolean;
    excludeGtao: boolean;
    meshes: THREE.Mesh[];
  };
  const buckets = new Map<string, Bucket>();
  const geoRefCounts = new Map<THREE.BufferGeometry, number>();

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || obj instanceof THREE.InstancedMesh) return;
    if (obj.userData?.noMerge === true) return;
    const geo = obj.geometry;
    if (geo) {
      geoRefCounts.set(geo, (geoRefCounts.get(geo) ?? 0) + 1);
    }
    if (Array.isArray(obj.material)) return;
    if (!geo || !geo.attributes.position || !geo.attributes.normal) return;
    const hasUv = !!geo.attributes.uv ? 1 : 0;
    const hasColor = !!geo.attributes.color ? 1 : 0;
    const excludeGtao =
      obj.userData?.excludeFromGtao === true || obj.material.userData?.excludeFromGtao === true;
    const key = `${obj.material.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}|${hasUv}|${hasColor}|${excludeGtao ? 1 : 0}`;
    let b = buckets.get(key);
    if (!b) {
      b = {
        mat: obj.material,
        castShadow: obj.castShadow,
        receiveShadow: obj.receiveShadow,
        excludeGtao,
        meshes: [],
      };
      buckets.set(key, b);
    }
    b.meshes.push(obj);
  });

  // Compute inverse root world matrix so merged geometries stay in root-local coordinates
  const invRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const relMatrix = new THREE.Matrix4();

  for (const b of buckets.values()) {
    if (b.meshes.length < 2) continue;
    const geos: THREE.BufferGeometry[] = [];
    for (const m of b.meshes) {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const attr of Object.keys(g.attributes)) {
        if (attr !== 'position' && attr !== 'normal' && attr !== 'uv' && attr !== 'color') {
          g.deleteAttribute(attr);
        }
      }
      relMatrix.multiplyMatrices(invRoot, m.matrixWorld);
      g.applyMatrix4(relMatrix);
      geos.push(g);
    }
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    merged.computeBoundingSphere();

    for (const m of b.meshes) {
      m.parent?.remove(m);
      // Only dispose geometries unique to this single mesh (never dispose shared/module-cached geometries like UNIT_BOX)
      if ((geoRefCounts.get(m.geometry) ?? 0) <= 1) {
        m.geometry.dispose();
      }
    }
    const combined = new THREE.Mesh(merged, b.mat);
    combined.castShadow = b.castShadow;
    combined.receiveShadow = b.receiveShadow;
    if (b.excludeGtao) {
      combined.userData.excludeFromGtao = true;
    }
    root.add(combined);
  }
}

function isWarmLampMat(m: THREE.Material): m is THREE.MeshStandardMaterial {
  if (!(m instanceof THREE.MeshStandardMaterial) || m.emissiveIntensity < 1.1) return false;
  const c = m.emissive;
  return c.r > 0.65 && c.g > 0.48 && c.b < 0.92;
}

function collectStreetlampPoolPositions(
  roots: THREE.Object3D[],
  seenCells: Set<string>,
  out: StreetlampAnchor[],
) {
  const tmpPos = new THREE.Vector3();
  const tmpInst = new THREE.Matrix4();
  const tmpWorld = new THREE.Matrix4();

  const tryAdd = (wx: number, wy: number, wz: number, isModern: boolean) => {
    const gy = getGroundHeight(wx, wz, wy);
    const hAbove = wy - gy;
    if (hAbove < 2.2 || hAbove > 11.5) return;
    const cellKey = `${Math.round(wx / 2.2)},${Math.round(wz / 2.2)}`;
    if (seenCells.has(cellKey)) return;
    seenCells.add(cellKey);
    out.push({ x: wx, y: gy + 0.03, z: wz, lampY: wy, isModern });
  };

  for (const root of roots) {
    root.updateMatrixWorld(true);
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const warmMat = mats.find(isWarmLampMat);
      if (!warmMat) return;
      const isModern = warmMat.emissive.b > 0.56;

      if (obj instanceof THREE.InstancedMesh) {
        for (let i = 0; i < obj.count; i++) {
          obj.getMatrixAt(i, tmpInst);
          tmpWorld.multiplyMatrices(obj.matrixWorld, tmpInst);
          tryAdd(tmpWorld.elements[12], tmpWorld.elements[13], tmpWorld.elements[14], isModern);
        }
      } else {
        obj.getWorldPosition(tmpPos);
        tryAdd(tmpPos.x, tmpPos.y, tmpPos.z, isModern);
      }
    });
  }
}

const ETNEA_LOCAL_BOUNDS = { xMin: -104, xMax: 104, zMin: -2795, zMax: 96 };
const GRID_CELL = 32;
const GRID_COLS = Math.ceil((ETNEA_LOCAL_BOUNDS.xMax - ETNEA_LOCAL_BOUNDS.xMin) / GRID_CELL) + 1;
const GRID_ROWS = Math.ceil((ETNEA_LOCAL_BOUNDS.zMax - ETNEA_LOCAL_BOUNDS.zMin) / GRID_CELL) + 1;

function createBlockGrid(list: readonly CityBlock[]): CityBlock[][] {
  const cells: CityBlock[][] = Array.from({ length: GRID_COLS * GRID_ROWS }, () => []);
  for (const b of list) {
    const x0 = Math.max(0, Math.floor((b.x - b.w / 2 - ETNEA_LOCAL_BOUNDS.xMin) / GRID_CELL));
    const x1 = Math.min(GRID_COLS - 1, Math.floor((b.x + b.w / 2 - ETNEA_LOCAL_BOUNDS.xMin) / GRID_CELL));
    const z0 = Math.max(0, Math.floor((b.z - b.d / 2 - ETNEA_LOCAL_BOUNDS.zMin) / GRID_CELL));
    const z1 = Math.min(GRID_ROWS - 1, Math.floor((b.z + b.d / 2 - ETNEA_LOCAL_BOUNDS.zMin) / GRID_CELL));
    for (let gz = z0; gz <= z1; gz++) {
      for (let gx = x0; gx <= x1; gx++) {
        cells[gz * GRID_COLS + gx].push(b);
      }
    }
  }
  return cells;
}

export function buildCity(isSoftwareGl = false): City {
  const natureCollector = beginCityNatureCollection(isSoftwareGl);
  try {
    const group = new THREE.Group();
    const worldStaticGroup = new THREE.Group();
    worldStaticGroup.name = 'catania-standalone-world-static';
    group.add(worldStaticGroup);

    const colliders: AABB[] = [];
    const circles: CircleCollider[] = [];
    const blocks: CityBlock[] = [...BLOCKS, PLAZA_BLOCK];
    const landmarks: City['landmarks'] = [];

  // Extended 1:1 Pure Geographic North urban landmass apron strictly hugging Catania's real coastline (`cataniaCoastline.ts`)
  {
    const landShape = new THREE.Shape();
    const coastPoly = getCataniaLandPolygon(-5400, 6);
    landShape.moveTo(coastPoly[0][0], -coastPoly[0][1]);
    for (let i = 1; i < coastPoly.length; i++) {
      landShape.lineTo(coastPoly[i][0], -coastPoly[i][1]);
    }
    landShape.closePath();

    // Exact world-space cutout for sunken Anfiteatro Romano archaeological pit (STRUCTURE_BY_ID.anfiteatro_romano)
    const anfiSpec = STRUCTURE_BY_ID.anfiteatro_romano;
    const corners = obbCorners(anfiSpec.obb);
    const pitHole = new THREE.Path();
    pitHole.moveTo(corners[0][0], -corners[0][1]);
    pitHole.lineTo(corners[1][0], -corners[1][1]);
    pitHole.lineTo(corners[2][0], -corners[2][1]);
    pitHole.lineTo(corners[3][0], -corners[3][1]);
    pitHole.closePath();
    landShape.holes.push(pitHole);

    const extGroundGeo = new THREE.ShapeGeometry(landShape);
    const extGroundMat = new THREE.MeshStandardMaterial({
      color: 0x4b4c47,
      roughness: 0.96,
      metalness: 0.02,
    });
    const extGround = new THREE.Mesh(extGroundGeo, extGroundMat);
    extGround.rotation.x = -Math.PI / 2;
    extGround.position.set(0, -0.04, 0);
    extGround.receiveShadow = true;
    group.add(extGround);
  }

  // Shared rain-reactive asphalt material directly wired into OsmCataniaStreamer roads
  const asphaltTex = makeAsphaltTexture();
  asphaltTex.wrapS = THREE.RepeatWrapping;
  asphaltTex.wrapT = THREE.RepeatWrapping;
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    ...(isSoftwareGl
      ? {}
      : {
          roughnessMap: makeAsphaltRoughnessMap(),
          normalMap: makeAsphaltNormalMap(),
          normalScale: new THREE.Vector2(0.55, 0.55),
        }),
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.03,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. STANDALONE PIAZZA DEL DUOMO, UNIVERSITÀ & COLLEGIATA (16 independent structures)
  //    Every church, fountain, palazzo, obelisk & arch is mounted directly in 1:1
  //    world space at its exact OSM position, azimuth (yaw) and footprint scale!
  // ═══════════════════════════════════════════════════════════════════════════
  buildDuomoAndUniversitaStandalone(worldStaticGroup, colliders, circles);

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. STANDALONE PIAZZA STESICORO (4 independent structures: Anfiteatro Romano,
  //    Monumento a Vincenzo Bellini, Metro Stesicoro, Fera 'o Luni)
  // ═══════════════════════════════════════════════════════════════════════════
  const stesicoroGroup = new THREE.Group();
  stesicoroGroup.name = 'catania-stesicoro-standalone';
  buildPiazzaStesicoroStandalone(stesicoroGroup, colliders, circles);
  group.add(stesicoroGroup);

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. EXPANDED REAL-PERIMETER VILLA / GIARDINO BELLINI & GIARDINO PACINI / PIAZZA ALCALÀ
  // ═══════════════════════════════════════════════════════════════════════════
  const villaLampMats: THREE.MeshStandardMaterial[] = [];
  const villaBelliniGroup = new THREE.Group();
  villaBelliniGroup.name = 'catania-villa-bellini-standalone';
  buildVillaBelliniLandmark(villaBelliniGroup, colliders, circles, villaLampMats, sidewalk, isSoftwareGl);
  group.add(villaBelliniGroup);

  const giardinoPaciniGroup = new THREE.Group();
  giardinoPaciniGroup.name = 'GiardinoPaciniPiazzaBorsellinoEnsemble';
  buildGiardinoPaciniAndAlcalaEnsemble(giardinoPaciniGroup, colliders, circles);
  group.add(giardinoPaciniGroup);

  const piazzaMartiriGroup = new THREE.Group();
  piazzaMartiriGroup.name = 'PiazzaDeiMartiriEnsemble';
  buildPiazzaMartiriEnsemble(piazzaMartiriGroup, colliders, circles);
  buildPiazzaMartiriPerimeterEnsemble(piazzaMartiriGroup, colliders, circles);
  group.add(piazzaMartiriGroup);

  const passeggiataGroup = new THREE.Group();
  passeggiataGroup.name = 'PasseggiataAllaMarinaContainer';
  buildPasseggiataMarinaEnsemble(passeggiataGroup, colliders, circles);
  group.add(passeggiataGroup);

  // Piazza Trento & Piazza Giovanni Verga plazas (Corso Italia roads & palazzi come from 1:1 OSM chunks)
  const corsoItaliaGroup = new THREE.Group();
  corsoItaliaGroup.name = 'catania-corso-italia-standalone';
  const corsoHandle = buildCorsoItaliaCorridor(corsoItaliaGroup, colliders, circles, sidewalk);
  group.add(corsoItaliaGroup);

  // Piazza Cavour (Il Borgo) 1:1 — Fontana di Cerere, historic Chiosco, Jacaranda/Ficus/Palms & 2 Hero Churches
  const piazzaCavourHandle = buildPiazzaCavour();
  group.add(piazzaCavourHandle.group);
  colliders.push(...piazzaCavourHandle.colliders);
  circles.push(...piazzaCavourHandle.circleColliders);

  landmarks.push(
    ...LANDMARKS,
    ...GIARDINO_PACINI_LANDMARKS,
    ...PIAZZA_MARTIRI_LANDMARKS,
    ...VILLA_BELLINI_LANDMARKS,
    ...CORSO_ITALIA_LANDMARKS,
    { name: 'Piazza Cavour · Fontana di Cerere (Il Borgo)', x: FONTANA_CERERE_CENTER.x, z: FONTANA_CERERE_CENTER.z },
    { name: 'Chiosco Bar del Borgo · Piazza Cavour', x: CHIOSCO_BORGO_CENTER.x, z: CHIOSCO_BORGO_CENTER.z },
    { name: "Chiesa di Sant'Agata al Borgo", x: CHIESA_SANT_AGATA_BORGO_CENTER.x, z: CHIESA_SANT_AGATA_BORGO_CENTER.z },
    { name: 'Chiesa del SS. Sacramento al Borgo', x: CHIESA_SS_SACRAMENTO_BORGO_CENTER.x, z: CHIESA_SS_SACRAMENTO_BORGO_CENTER.z },
  );

  // Collect streetlamp positions in world space BEFORE merging static meshes
  const seenLampCells = new Set<string>();
  const lampPoolPositions: StreetlampAnchor[] = [];
  group.updateMatrixWorld(true);
  collectStreetlampPoolPositions(
    [worldStaticGroup, stesicoroGroup, villaBelliniGroup, corsoItaliaGroup],
    seenLampCells,
    lampPoolPositions,
  );

  mergeStaticMeshes(worldStaticGroup);
  mergeStaticMeshes(stesicoroGroup);
  mergeStaticMeshes(villaBelliniGroup);
  mergeStaticMeshes(corsoItaliaGroup);

  // —— Modular Piazza Europa & Complete 1:1 Lungomare di Catania ——
  const lungomareHandle = buildCataniaLungomareEnsemble(colliders, circles, isSoftwareGl);
  group.add(lungomareHandle.group);
  for (const st of [
    LUNGOMARE_STATIONS.sanGiovanniLiCuti,
    LUNGOMARE_STATIONS.monumentoCaduti,
    LUNGOMARE_STATIONS.piazzaNettuno,
    LUNGOMARE_STATIONS.porticcioloOgnina,
  ]) {
    landmarks.push({ name: st.name, x: Math.round(st.x * 10) / 10, z: Math.round(st.z * 10) / 10 });
  }

  // —— Phase 3: Georeferenced Iconic Catania 3D Landmarks (1:1 Pure North) ——
  const landmarksHandle = buildCataniaLandmarks(colliders, circles, isSoftwareGl);
  group.add(landmarksHandle.group);

  // —— Dedicated Modular Stadio Angelo Massimino & Surrounding Cibali Modules (1:1) ——
  const stadioGroup = buildStadioMassiminoModule(colliders, circles, isSoftwareGl);
  group.add(stadioGroup);
  const cibaliDistrictGroup = buildCibaliDistrictModules(colliders, circles, isSoftwareGl);
  group.add(cibaliDistrictGroup);

  // —— Dedicated Modular Piazza Dante & Monastero dei Benedettini ——
  const benedettiniGroup = buildBenedettiniModule(colliders, circles, isSoftwareGl);
  mergeStaticMeshes(benedettiniGroup);
  group.add(benedettiniGroup);

  // —— Dedicated Modular 4 High-Detail Catania Monument Plazas (Ursino, Teatro Massimo, Porta Garibaldi, Stazione & Ciminiere) ——
  const monumentPlazasHandle = buildCataniaMonumentPlazas(colliders, circles, isSoftwareGl);
  group.add(monumentPlazasHandle.group);

  // —— 1:1 Centro Storico Monumentale (Via Crociferi, Via Vittorio Emanuele II, Via Garibaldi & Piazza Mazzini, Piazza Bellini) ——
  const centroStoricoGroup = buildCentroStoricoModule(colliders, circles, isSoftwareGl);
  group.add(centroStoricoGroup);

  // —— 1:1 La Playa, Faro Sciara Biscari & Coastal Dune Shore ——
  const portoSudGroup = buildPortoSudModule(colliders, circles, isSoftwareGl);
  group.add(portoSudGroup);

  // —— Periodic Flying Helicopter Patrol & Fontanarossa Airport Spaceship Apron ——
  const aerialHandle = buildCataniaAerialAndAirport(colliders, circles, isSoftwareGl);
  group.add(aerialHandle.group);

  // —— 1:1 Northern Catania & Circonvallazione (Pordenone, Doria, Tondo Gioeni, Cittadella CUS, Policlinico) ——
  const borgoNordGroup = buildBorgoNordModule(colliders, circles, isSoftwareGl);
  group.add(borgoNordGroup);

  // —— 1:1 Circonvallazione Est (Viale Ulisse) & Ovest (Usodimare / Bolano) ——
  const estPicanelloGroup = buildEstPicanelloModule(circles, isSoftwareGl);
  group.add(estPicanelloGroup);
  const ovestNesimaGroup = buildOvestNesimaModule(circles, isSoftwareGl);
  group.add(ovestNesimaGroup);

  landmarks.push(
    { name: CIBALI_LANDMARKS.metroCibali.name, x: CIBALI_LANDMARKS.metroCibali.x, z: CIBALI_LANDMARKS.metroCibali.z },
    { name: CIBALI_LANDMARKS.piazzaBonadies.name, x: CIBALI_LANDMARKS.piazzaBonadies.x, z: CIBALI_LANDMARKS.piazzaBonadies.z },
    { name: 'Via Crociferi · Patrimonio UNESCO', x: CENTRO_STORICO_TELEPORTS.viaCrociferi.x, z: CENTRO_STORICO_TELEPORTS.viaCrociferi.z },
    { name: 'Arco di San Benedetto · Via Crociferi', x: CENTRO_STORICO_TELEPORTS.arcoSanBenedetto.x, z: CENTRO_STORICO_TELEPORTS.arcoSanBenedetto.z },
    { name: 'Villa Cerami · Via Crociferi', x: CENTRO_STORICO_TELEPORTS.villaCerami.x, z: CENTRO_STORICO_TELEPORTS.villaCerami.z },
    { name: "Piazza San Francesco d'Assisi", x: CENTRO_STORICO_TELEPORTS.piazzaSanFrancescoAssisi.x, z: CENTRO_STORICO_TELEPORTS.piazzaSanFrancescoAssisi.z },
    { name: 'Piazza San Placido · Palazzo Platamone', x: CENTRO_STORICO_TELEPORTS.piazzaSanPlacido.x, z: CENTRO_STORICO_TELEPORTS.piazzaSanPlacido.z },
    { name: 'Palazzo Biscari', x: CENTRO_STORICO_TELEPORTS.palazzoBiscari.x, z: CENTRO_STORICO_TELEPORTS.palazzoBiscari.z },
    { name: 'Convitto Cutelli', x: CENTRO_STORICO_TELEPORTS.convittoCutelli.x, z: CENTRO_STORICO_TELEPORTS.convittoCutelli.z },
    { name: 'Piazza Mazzini · Via Garibaldi', x: CENTRO_STORICO_TELEPORTS.piazzaMazzini.x, z: CENTRO_STORICO_TELEPORTS.piazzaMazzini.z },
    { name: 'Piazza Vincenzo Bellini · Teatro Massimo', x: CENTRO_STORICO_TELEPORTS.piazzaBelliniEast.x, z: CENTRO_STORICO_TELEPORTS.piazzaBelliniEast.z },
    { name: 'Tondo Gioeni · Parco Gioeni Belvedere', x: -362.7, z: -2702.9 },
    { name: 'Cittadella Universitaria · CUS Catania', x: -1378.5, z: -2693.4 },
    { name: 'Policlinico Universitario · Elisoccorso', x: -1416.9, z: -2853.8 },
    ...Object.values(PLEBISCITO_LANDMARKS),
    ...Object.values(PORTO_SUD_LANDMARKS),
    {
      name: 'Piazzale Astronavi · Aeroporto Fontanarossa',
      x: FONTANAROSSA_APRON_CENTER.x,
      z: FONTANAROSSA_APRON_CENTER.z - 22,
    },
    ...OVEST_NESIMA_LANDMARKS,
    ...BORGO_NORD_LANDMARKS,
    ...EST_PICANELLO_LANDMARKS,
  );

  for (const lz of LANDMARK_ZONES) {
    if (lz.id === 'ognina') continue;
    landmarks.push({ name: lz.name, x: lz.x, z: lz.z });
  }

  // Collect streetlamp positions from modular landmark/district ensembles BEFORE static merging
  collectStreetlampPoolPositions(
    [
      lungomareHandle.group,
      landmarksHandle.group,
      stadioGroup,
      cibaliDistrictGroup,
      benedettiniGroup,
      monumentPlazasHandle.group,
      piazzaCavourHandle.group,
      giardinoPaciniGroup,
      piazzaMartiriGroup,
      passeggiataGroup,
      centroStoricoGroup,
      portoSudGroup,
      borgoNordGroup,
      estPicanelloGroup,
      ovestNesimaGroup,
    ],
    seenLampCells,
    lampPoolPositions,
  );

  // Merge static unmerged ensembles by material to eliminate thousands of redundant draw calls
  mergeStaticMeshes(giardinoPaciniGroup);
  mergeStaticMeshes(piazzaMartiriGroup);
  mergeStaticMeshes(passeggiataGroup);
  mergeStaticMeshes(piazzaCavourHandle.group);
  mergeStaticMeshes(cibaliDistrictGroup);
  mergeStaticMeshes(centroStoricoGroup);
  mergeStaticMeshes(portoSudGroup);
  mergeStaticMeshes(borgoNordGroup);
  mergeStaticMeshes(estPicanelloGroup);
  mergeStaticMeshes(ovestNesimaGroup);
  mergeStaticMeshes(stadioGroup);
  mergeStaticMeshes(landmarksHandle.group);
  for (let i = 0; i < monumentPlazasHandle.group.children.length; i++) {
    const ch = monumentPlazasHandle.group.children[i];
    if (ch instanceof THREE.Group) {
      mergeStaticMeshes(ch);
    }
  }

  let lampPoolMat: THREE.MeshBasicMaterial | undefined;
  if (lampPoolPositions.length > 0) {
    lampPoolMat = new THREE.MeshBasicMaterial({
      map: makeLampPoolTexture(),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const poolGeo = new THREE.PlaneGeometry(13.8, 13.8);
    poolGeo.rotateX(-Math.PI / 2);
    const poolInst = new THREE.InstancedMesh(poolGeo, lampPoolMat, lampPoolPositions.length);
    poolInst.name = 'streetlamp-ground-pools';
    poolInst.castShadow = false;
    poolInst.receiveShadow = false;
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < lampPoolPositions.length; i++) {
      const p = lampPoolPositions[i];
      m4.makeTranslation(p.x, p.y, p.z);
      poolInst.setMatrixAt(i, m4);
    }
    poolInst.instanceMatrix.needsUpdate = true;
    poolInst.computeBoundingSphere();
    group.add(poolInst);
  }

  // —— Phase 4: Realistic 3D Mount Etna topographic stratovolcano backdrop ——
  const etnaHandle = buildCataniaEtnaBackdrop(isSoftwareGl);
  group.add(etnaHandle.group);

  // Freeze static city module transforms (skip animated lungomare/landmarks/monuments/etna/aerial & streaming chunks)
  const animatedSet = new Set<THREE.Object3D>([
    lungomareHandle.group,
    landmarksHandle.group,
    monumentPlazasHandle.group,
    etnaHandle.group,
    aerialHandle.group,
  ]);
  for (let i = 0; i < group.children.length; i++) {
    const child = group.children[i];
    if (animatedSet.has(child)) continue;
    child.updateMatrixWorld(true);
    child.traverse((obj) => {
      obj.matrixAutoUpdate = false;
    });
  }

  // —— Phase 5: 60 FPS Spatial LOD Chunk Streamer for Full-City 1:1 Catania Buildings ——
  const runtimeBounds = {
    xMin: Math.min(
      -3250,
      CIBALI_BOUNDS.minX - 60,
      PLEBISCITO_BOUNDS.minX - 60,
      PORTO_SUD_BOUNDS.minX - 60,
      OVEST_NESIMA_BOUNDS.minX - 60,
      BORGO_NORD_BOUNDS.minX - 60,
      EST_PICANELLO_BOUNDS.minX - 60,
    ),
    xMax: Math.max(
      2950,
      PLEBISCITO_BOUNDS.maxX + 60,
      PORTO_SUD_BOUNDS.maxX + 60,
      OVEST_NESIMA_BOUNDS.maxX + 60,
      BORGO_NORD_BOUNDS.maxX + 60,
      EST_PICANELLO_BOUNDS.maxX + 60,
    ),
    zMin: Math.min(
      -4550,
      PLEBISCITO_BOUNDS.minZ - 60,
      PORTO_SUD_BOUNDS.minZ - 60,
      OVEST_NESIMA_BOUNDS.minZ - 60,
      BORGO_NORD_BOUNDS.minZ - 60,
      EST_PICANELLO_BOUNDS.minZ - 60,
    ),
    zMax: Math.max(
      3650,
      PLEBISCITO_BOUNDS.maxZ + 60,
      PORTO_SUD_BOUNDS.maxZ + 120,
      FONTANAROSSA_APRON_CENTER.z + 80,
      OVEST_NESIMA_BOUNDS.maxZ + 60,
      BORGO_NORD_BOUNDS.maxZ + 60,
      EST_PICANELLO_BOUNDS.maxZ + 60,
    ),
  };
  const baseColliderCount = colliders.length;
  const streamer = new OsmCataniaStreamer(
    isSoftwareGl,
    (manifest) => {
      runtimeBounds.xMin = Math.min(runtimeBounds.xMin, manifest.worldBounds.minX - 60);
      runtimeBounds.xMax = Math.max(runtimeBounds.xMax, manifest.worldBounds.maxX + 60);
      runtimeBounds.zMin = Math.min(runtimeBounds.zMin, manifest.worldBounds.minZ - 60);
      runtimeBounds.zMax = Math.max(runtimeBounds.zMax, manifest.worldBounds.maxZ + 60);
    },
    asphaltMat,
  );
  _activeOsmStreamer = streamer;
  group.add(streamer.group);

  let currentDrawDistance = 360;
  let lastSectorCullX = Number.NaN;
  let lastSectorCullZ = Number.NaN;
  let lastSectorCullDist = -1;

  // Precompute XZ bounding circles for peripheral/modular sectors (excludes Duomo worldStaticGroup, etna, aerial, extGround, streamer)
  const sectorBox = new THREE.Box3();
  const sectorCenter = new THREE.Vector3();
  const sectorSize = new THREE.Vector3();
  const cullableSectors: Array<{ group: THREE.Object3D; cx: number; cz: number; radius: number }> = [];
  const registerCullableSector = (sectorGroup: THREE.Object3D, depth = 0): void => {
    sectorGroup.updateMatrixWorld(true);
    sectorBox.setFromObject(sectorGroup);
    if (sectorBox.isEmpty()) return;
    sectorBox.getCenter(sectorCenter);
    sectorBox.getSize(sectorSize);
    const radius = Math.hypot(sectorSize.x, sectorSize.z) * 0.5;
    // Decompose city-spanning multi-module containers into tight per-module cullable circles
    if (depth < 2 && radius > 260 && sectorGroup.children.length > 1) {
      let hasChildBoxes = false;
      for (let i = 0; i < sectorGroup.children.length; i++) {
        const ch = sectorGroup.children[i];
        sectorBox.setFromObject(ch);
        if (!sectorBox.isEmpty()) {
          hasChildBoxes = true;
          break;
        }
      }
      if (hasChildBoxes) {
        for (let i = 0; i < sectorGroup.children.length; i++) {
          registerCullableSector(sectorGroup.children[i], depth + 1);
        }
        return;
      }
    }
    cullableSectors.push({
      group: sectorGroup,
      cx: sectorCenter.x,
      cz: sectorCenter.z,
      radius,
    });
  };
  for (const sectorGroup of [
    stesicoroGroup,
    villaBelliniGroup,
    corsoItaliaGroup,
    piazzaCavourHandle.group,
    giardinoPaciniGroup,
    piazzaMartiriGroup,
    passeggiataGroup,
    cibaliDistrictGroup,
    benedettiniGroup,
    centroStoricoGroup,
    portoSudGroup,
    borgoNordGroup,
    estPicanelloGroup,
    ovestNesimaGroup,
    stadioGroup,
    lungomareHandle.group,
    monumentPlazasHandle.group,
    landmarksHandle.group,
  ]) {
    registerCullableSector(sectorGroup);
  }

  const updateDynamic = (
    dt: number,
    elapsed: number,
    dayFactor: number,
    focusX: number,
    focusZ: number,
    playerX: number,
    playerZ: number,
  ) => {
    updateFoliageWind(elapsed);
    natureCollector.updateAdaptiveGrass(dt);
    natureCollector.updateVisibility(focusX, focusZ, currentDrawDistance);
    if (
      Number.isNaN(lastSectorCullX) ||
      Math.abs(currentDrawDistance - lastSectorCullDist) >= 1 ||
      (focusX - lastSectorCullX) * (focusX - lastSectorCullX) +
        (focusZ - lastSectorCullZ) * (focusZ - lastSectorCullZ) >=
        15 * 15
    ) {
      lastSectorCullX = focusX;
      lastSectorCullZ = focusZ;
      lastSectorCullDist = currentDrawDistance;
      const sectorMax = Math.max(currentDrawDistance + 110, 310);
      for (let i = 0; i < cullableSectors.length; i++) {
        const s = cullableSectors[i];
        s.group.visible = Math.hypot(s.cx - focusX, s.cz - focusZ) - s.radius <= sectorMax;
      }
    }
    if (lungomareHandle.group.visible) lungomareHandle.update(dt, elapsed);
    if (landmarksHandle.group.visible) landmarksHandle.update(dt, elapsed);
    monumentPlazasHandle.update(dt, elapsed);
    etnaHandle.update(dt, dayFactor);
    aerialHandle.update(dt, elapsed, dayFactor);
    streamer.update(focusX, focusZ);
    streamer.syncActiveColliders(colliders, baseColliderCount, playerX, playerZ);
  };

  // —— Curated 1:1 parked vehicles strictly in authentic Catania parking lots & busy road curbs ——
  // Excludes ALL parks, pedestrian squares, garden beds, raised islands, fountains & solid monuments.
  const parkedCars: CarSpawn[] = CATANIA_PARKED_VEHICLES
    .filter((car) => !isForbiddenVehicleSpawnPoint(car.x, car.z, 0.8))
    .map(({ x, z, heading, type }) => ({ x, z, heading, type }));

  const blockGrid = createBlockGrid(blocks);
  const onRoad = (x: number, z: number) => {
    if (isInViaSantEuplioRoadway(x, z)) return true;
    if (isPointOnCorsoItaliaRoad(x, z, 0.5)) return true;
    if (isPointOnLungomareRoad(x, z, 0.5)) return true;
    if (isPointOnPolylineRoad(x, z, 0.5)) return true;
    if (streamer.isPointOnNetworkRoad(x, z, 0.5)) return true;
    const et = etneaWorldToLocal(x, z);
    const gx = Math.floor((et.x - ETNEA_LOCAL_BOUNDS.xMin) / GRID_CELL);
    const gz = Math.floor((et.z - ETNEA_LOCAL_BOUNDS.zMin) / GRID_CELL);
    if (gx >= 0 && gx < GRID_COLS && gz >= 0 && gz < GRID_ROWS) {
      const cell = blockGrid[gz * GRID_COLS + gx];
      for (let i = 0; i < cell.length; i++) {
        const b = cell[i];
        const eff = effectiveBlockDims(b);
        if (et.x > b.x - eff.w / 2 && et.x < b.x + eff.w / 2 && et.z > b.z - eff.d / 2 && et.z < b.z + eff.d / 2) {
          return b.type === 'plaza' || b.type === 'docks';
        }
      }
      return true;
    }
    return true;
  };

  // Dedicated road mask for nature dressing: only rejects genuine roadways (never defaults to true
  // outside the legacy Duomo/Etnea block grid, which previously masked Villa Bellini and outer parks).
  const isActualDrivableRoad = (x: number, z: number) =>
    isInViaSantEuplioRoadway(x, z) ||
    isPointOnCorsoItaliaRoad(x, z, 0.5) ||
    isPointOnLungomareRoad(x, z, 0.5) ||
    isPointOnPolylineRoad(x, z, 0.5) ||
    streamer.isPointOnNetworkRoad(x, z, 0.5);

  // —— Rich GLB nature dressing across Catania's parks, plazas, gardens & coastal fringes ——
  populateCataniaNatureDressing(
    natureCollector,
    colliders,
    circles,
    isActualDrivableRoad,
    getGroundHeight,
    isSoftwareGl,
  );
  endCityNatureCollection();
  group.add(natureCollector.group);
  void natureCollector.flushAsync();

  const nsCenters = [...new Set(NS_STREETS.map(s => s.x))].sort((a, b) => a - b);
  const ewCenters = [...new Set(EW_STREETS.map(s => s.z))].sort((a, b) => a - b);
  const roadCenters = [...nsCenters, ...ewCenters];

  // —— Exact 1:1 Pure Geographic North World-Space Traffic Routes ——
  const trafficRoutes: TrafficRoute[] = [];
  const pushEtneaSegmentRoute = (
    lx1: number,
    lz1: number,
    lx2: number,
    lz2: number,
    width: number,
    roadClass: RoadClass,
    name: string,
  ) => {
    const a = etneaLocalToWorld(lx1, lz1);
    const b = etneaLocalToWorld(lx2, lz2);
    trafficRoutes.push({
      kind: 'polyline',
      points: [[a.x, a.z], [b.x, b.z]],
      width,
      roadClass,
      name,
    });
  };

  // Real 1:1 OSM arterial boulevards (strictly clear of Villa Bellini, Piazza Cavour garden, and pedestrian Piazza del Duomo / Via Etnea bassa!)
  trafficRoutes.push({
    kind: 'polyline',
    points: [
      [-192.1, -808.9],
      [-196.1, -862.7],
      [-200.1, -916.7],
      [-212.0, -976.5],
      [-298.0, -1213.6],
      [-288.0, -1662.0],
      [-298.5, -1752.0],
      [-335.2, -1935.1],
      [-412.2, -2329.6],
      [-467.8, -2614.2],
    ],
    width: 10.6,
    roadClass: 'bus-corridor',
    name: "Via Sant'Euplio · Via Etnea Alta",
  });
  trafficRoutes.push({
    kind: 'polyline',
    points: [
      [-0.8, -589.5],
      [50.0, -593.4],
      [141.3, -600.7],
      [244.8, -608.7],
      [336.2, -616.1],
    ],
    width: 11.0,
    roadClass: 'bus-corridor',
    name: 'Corso Sicilia',
  });
  trafficRoutes.push({
    kind: 'polyline',
    points: [
      [-420.0, -1188.0],
      [-298.0, -1213.6],
    ],
    width: 8.5,
    roadClass: 'bus-corridor',
    name: 'Viale Regina Margherita',
  });
  trafficRoutes.push({
    kind: 'polyline',
    points: [
      [-126.6, -979.3],
      [15.2, -1007.7],
      [213.6, -1047.4],
      [307.2, -1066.1],
    ],
    width: 9.0,
    roadClass: 'bus-corridor',
    name: 'Via Umberto I',
  });
  pushEtneaSegmentRoute(-95, SANGIULIANO_Z, 95, SANGIULIANO_Z, 7.0, 'center', 'Via Sangiuliano (Quattro Canti)');
  pushEtneaSegmentRoute(-98, CATANIA_Z.circonvallazione, 98, CATANIA_Z.circonvallazione, 13.5, 'peripheral', 'Viale Andrea Doria (Circonvallazione)');

  // Unified ~2.1 km express AMTS bus & car corridor from Piazza Roma -> Viale XX Settembre -> Corso Italia -> Piazza Europa
  trafficRoutes.push({
    kind: 'polyline',
    points: CORSO_FULL_CORRIDOR_POINTS,
    width: 10.6,
    roadClass: 'bus-corridor',
    name: 'Viale XX Settembre · Corso Italia',
  });
  // Complete 1:1 angled Lungomare di Catania coastal bus & car boulevard (Li Cuti -> Piazza Europa -> Nettuno -> Ognina)
  trafficRoutes.push({
    kind: 'polyline',
    points: LUNGOMARE_ROAD_WORLD_POINTS,
    width: 10.2,
    roadClass: 'bus-corridor',
    name: 'Lungomare di Catania (Viale Ruggero di Lauria · Artale Alagona)',
  });
  // Complete Quartiere Cibali & Full-City Catania Stradario live AI traffic routes
  for (const poly of [
    ...CIBALI_POLYLINES,
    ...PLEBISCITO_POLYLINES,
    ...PORTO_SUD_POLYLINES,
    ...OVEST_NESIMA_POLYLINES,
    ...BORGO_NORD_POLYLINES,
    ...EST_PICANELLO_POLYLINES,
  ]) {
    if (poly.roadClass === 'pedestrian') continue;
    trafficRoutes.push({
      kind: 'polyline',
      points: poly.points,
      width: poly.width,
      roadClass: poly.roadClass,
      name: poly.name,
    });
  }
  // Add remaining curved/angled Catania street polylines directly to live AI traffic network
  for (const poly of STREET_POLYLINES) {
    if (poly.roadClass === 'pedestrian' || poly.customRender) continue;
    trafficRoutes.push({
      kind: 'polyline',
      points: poly.points,
      width: poly.width,
      roadClass: poly.roadClass,
      name: poly.name,
    });
  }

  const lampMatSet = new Set<THREE.MeshStandardMaterial>([
    ...corsoHandle.lampMats,
    ...villaLampMats,
  ]);
  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (isWarmLampMat(m)) {
        lampMatSet.add(m);
      }
    }
  });
  const lampMats = Array.from(lampMatSet);
  const facadeMats = Array.from(
    new Set<THREE.MeshStandardMaterial>([
      ...corsoHandle.facadeMats,
      ...streamer.getWallMaterials(),
    ]),
  );

  return {
    group,
    colliders,
    circles,
    parkedCars,
    roadCenters,
    roadCentersNS: nsCenters,
    roadCentersEW: ewCenters,
    streetsNS: NS_STREETS,
    streetsEW: EW_STREETS,
    streetPolylines: STREET_POLYLINES,
    trafficRoutes,
    blocks,
    onRoad,
    getGroundHeight,
    bounds: runtimeBounds,
    landmarks,
    getLocationName,
    asphaltMat,
    lampMats,
    facadeMats,
    lampPoolMat,
    streetlampPositions: lampPoolPositions,
      streamer,
      natureGroup: natureCollector.group,
      setDrawDistance: (meters: number) => {
        currentDrawDistance = Math.max(180, Math.min(560, meters));
        streamer.setDrawDistance(currentDrawDistance);
      },
      dispose: () => {
        natureCollector.dispose();
        (aerialHandle as { dispose?: () => void })?.dispose?.();
        const disposedGeos = new Set<THREE.BufferGeometry>();
        group.traverse((obj) => {
          if (obj instanceof THREE.InstancedMesh) {
            obj.dispose();
          }
          const mesh = obj as THREE.Mesh;
          if (mesh.isMesh && mesh.geometry && !mesh.userData?.sharedGeometry && !disposedGeos.has(mesh.geometry)) {
            disposedGeos.add(mesh.geometry);
            mesh.geometry.dispose();
          }
        });
        asphaltMat.map?.dispose();
        asphaltMat.dispose();
        lampPoolMat?.dispose();
      },
      baseColliderCount,
      updateDynamic,
    };
  } finally {
    endCityNatureCollection();
  }
}

let _heightGrid: CityBlock[][] | null = null;

const REAL_CATANIA_SQUARES: readonly { name: string; x: number; z: number; r: number }[] = [
  { name: 'Quattro Canti · Via Etnea', x: -18.8, z: -315.6, r: 15.0 },
  { name: 'Piazza Stesicoro', x: STESICORO_WORLD_ANCHOR.x, z: STESICORO_WORLD_ANCHOR.z, r: 34.0 },
  { name: 'Piazza Trento', x: TRENTO_CENTER.x, z: TRENTO_CENTER.z, r: 32.0 },
  { name: 'Piazza Giovanni Verga', x: VERGA_CENTER.x, z: VERGA_CENTER.z, r: 42.0 },
  { name: 'Piazza Europa', ...latLonToWorld(37.51660, 15.10455), r: 40.0 },
  {
    name: 'Piazza Cavour (Il Borgo)',
    x: FONTANA_CERERE_CENTER.x,
    z: FONTANA_CERERE_CENTER.z,
    r: 48.0,
  },
  {
    name: 'Tondo Gioeni · Circonvallazione',
    ...latLonToWorld(CATANIA_GEO_ANCHORS.tondoGioeni.lat, CATANIA_GEO_ANCHORS.tondoGioeni.lon),
    r: 44.0,
  },
];

/**
 * Pure resolver returning the current Catania square, monument, street, or neighborhood
 * for the player's (or vehicle's) 1:1 Pure North world position (x, z).
 */
export function getLocationName(x: number, z: number, currentY?: number): string {
  // 1. High-precision active 1:1 Hero Corridors & Monument Plazas
  const deName = duomoEtneaLocationName(x, z);
  if (deName) return deName;
  const martiriName = piazzaMartiriLocationName(x, z);
  if (martiriName) return martiriName;
  const gpName = giardinoPaciniLocationName(x, z);
  if (gpName) return gpName;
  const stName = stesicoroLocationName(x, z);
  if (stName) return stName;
  const vbName = villaBelliniLocationName(x, z, currentY);
  if (vbName) return vbName;
  const cavourName = piazzaCavourLocationName(x, z);
  if (cavourName) return cavourName;
  const stadioName = stadioLocationName(x, z);
  if (stadioName) return stadioName;
  const cibaliModName = cibaliDistrictLocationName(x, z);
  if (cibaliModName) return cibaliModName;
  const benedettiniName = benedettiniLocationName(x, z, currentY);
  if (benedettiniName) return benedettiniName;
  const monumentName = monumentsLocationName(x, z);
  if (monumentName) return monumentName;
  const peName = piazzaEuropaLocationName(x, z);
  if (peName) return peName;
  const ciName = corsoItaliaLocationName(x, z);
  if (ciName) return ciName;
  const centroName = centroStoricoLocationName(x, z);
  if (centroName) return centroName;
  const portoCataniaName = portoCataniaLocationName(x, z);
  if (portoCataniaName) return portoCataniaName;
  const playaName = laPlayaLocationName(x, z);
  if (playaName) return playaName;

  // 1a. Real-aligned standalone structures (strict worldPolygon when present so bounding OBBs never bleed onto adjacent streets)
  let matchedGroundPlaza: string | null = null;
  for (let i = 0; i < CATANIA_STANDALONE_STRUCTURES.length; i++) {
    const s = CATANIA_STANDALONE_STRUCTURES[i];
    // Villa Bellini, Giardino Pacini & Piazza dei Martiri are already resolved with exact polygons above
    if (s.id === 'villa_bellini' || s.id === 'giardino_pacini' || s.id === 'piazza_martiri') continue;
    const inside = s.worldPolygon
      ? pointInPolygon2D(x, z, s.worldPolygon)
      : pointInOBB(x, z, s.obb, 0.5);
    if (!inside) continue;
    if (!s.isGroundSurface) return s.name;
    if (!matchedGroundPlaza) matchedGroundPlaza = s.name;
  }
  if (matchedGroundPlaza) return matchedGroundPlaza;

  // 1b. Iconic real 1:1 Catania squares (Quattro Canti, Stesicoro, Trento, Verga, Europa, Cavour, Tondo Gioeni)
  for (let i = 0; i < REAL_CATANIA_SQUARES.length; i++) {
    const sq = REAL_CATANIA_SQUARES[i];
    const dx = x - sq.x;
    const dz = z - sq.z;
    if (dx * dx + dz * dz <= sq.r * sq.r) {
      return sq.name;
    }
  }

  // 2. Authoritative real 1:1 OSM Catania street name (3x3 loaded chunks + city-wide roads_network.json)
  if (_activeOsmStreamer) {
    const osmStreet = _activeOsmStreamer.getNearestStreetName(x, z, 22);
    if (osmStreet) return osmStreet;
  }

  // 3. Coastal Lungomare waterfront beaches, solariums & boardwalk (off paved OSM roads)
  const lmName = lungomareLocationName(x, z);
  if (lmName) return lmName;

  // 3b. District, Circonvallazione, Campus & Port toponymy resolvers
  const plebName = plebiscitoLocationName(x, z);
  if (plebName) return plebName;
  const borgoName = borgoNordLocationName(x, z);
  if (borgoName) return borgoName;
  const estName = estPicanelloLocationName(x, z);
  if (estName) return estName;
  const ovestName = ovestNesimaLocationName(x, z);
  if (ovestName) return ovestName;
  const portoSudName = portoSudLocationName(x, z);
  if (portoSudName) return portoSudName;

  // 4. Authoritative OSM district / neighborhood fallback (strictly within district radius)
  if (_activeOsmStreamer) {
    const osmDistrict = _activeOsmStreamer.getCataniaDistrictName(x, z);
    if (osmDistrict) return osmDistrict;
  }

  // 5. Tight nearby landmark fallback (<= 65m only — never attribute a monument hundreds of meters away)
  let best: string | null = null;
  let bestD2 = 65 * 65;
  for (let i = 0; i < LANDMARKS.length; i++) {
    const l = LANDMARKS[i];
    const d2 = (x - l.x) * (x - l.x) + (z - l.z) * (z - l.z);
    if (d2 < bestD2) {
      bestD2 = d2;
      best = l.name;
    }
  }
  return best ?? 'Catania';
}

/**
 * Returns the exact visual ground elevation (Y) at 1:1 Pure North world coordinates (x, z).
 */
export function getGroundHeight(x: number, z: number, currentY?: number): number {
  const deY = duomoEtneaGroundHeight(x, z, sidewalk);
  if (deY !== null) return deY;
  const martiriY = piazzaMartiriGroundHeight(x, z);
  if (martiriY !== null) return martiriY;
  const gpY = giardinoPaciniGroundHeight(x, z);
  if (gpY !== null) return gpY;
  const stY = stesicoroGroundHeight(x, z, sidewalk);
  if (stY !== null) return stY;
  const vbY = villaBelliniGroundHeight(x, z, sidewalk, currentY);
  if (vbY !== null) return vbY;
  const cavourY = piazzaCavourGroundHeight(x, z, sidewalk);
  if (cavourY !== null) return cavourY;
  const lmY = lungomareGroundHeight(x, z, sidewalk, currentY);
  if (lmY !== null) return lmY;
  const stadioY = stadioGroundHeight(x, z, sidewalk);
  if (stadioY !== null) return stadioY;
  const cibaliModY = cibaliDistrictGroundHeight(x, z, sidewalk);
  if (cibaliModY !== null) return cibaliModY;
  const benedettiniY = benedettiniGroundHeight(x, z, sidewalk, currentY);
  if (benedettiniY !== null) return benedettiniY;
  const monumentY = monumentsGroundHeight(x, z, sidewalk);
  if (monumentY !== null) return monumentY;
  const centroY = centroStoricoGroundHeight(x, z, sidewalk);
  if (centroY !== null) return centroY;
  const cibaliY = cibaliGroundHeight(x, z, sidewalk);
  if (cibaliY !== null) return cibaliY;
  const ciY = corsoItaliaGroundHeight(x, z, sidewalk);
  if (ciY !== null) return ciY;
  const plebY = plebiscitoGroundHeight(x, z, sidewalk);
  if (plebY !== null) return plebY;
  const portoCatY = portoCataniaGroundHeight(x, z);
  if (portoCatY !== null) return portoCatY;
  const playaY = laPlayaGroundHeight(x, z);
  if (playaY !== null) return playaY;
  const portoY = portoSudGroundHeight(x, z, sidewalk);
  if (portoY !== null) return portoY;
  const ovestY = ovestNesimaGroundHeight(x, z, sidewalk);
  if (ovestY !== null) return ovestY;
  const borgoY = borgoNordGroundHeight(x, z, sidewalk);
  if (borgoY !== null) return borgoY;
  const estY = estPicanelloGroundHeight(x, z, sidewalk);
  if (estY !== null) return estY;

  // Outside standalone monuments & plazas: defer directly to real 1:1 OSM Catania road/ground height!
  if (_activeOsmStreamer) {
    const osmY = _activeOsmStreamer.getOsmGroundHeight(x, z);
    if (osmY !== null) return osmY;
  }

  // Fallback for curved/angled polyline street roadways when streamer chunks are not yet loaded
  if (isPointOnPolylineRoad(x, z, 0.25)) {
    return 0.066;
  }

  void _heightGrid;
  void sangiulianoClimbOffset;
  return 0.02;
}