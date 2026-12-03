import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { StreetlampAnchor } from '../graphics/CataniaNightLighting';
import { CONFIG } from '../config';
import { mulberry32, randRange, pick } from '../utils';
import {
  makeAsphaltTexture, makeAsphaltRoughnessMap, makeAsphaltNormalMap,
  makeCrosswalkTexture,
  makeSidewalkTexture, makeSidewalkRoughnessMap, makeSidewalkNormalMap,
  makeGrassTexture,
  makePlazaTexture, makePlazaRoughnessMap, makePlazaNormalMap,
  makeFacadeTexture, makeFacadeRoughnessMap, makeFacadeNormalMap, makeFacadeEmissiveMap,
  makeRoofTexture, makeRoofRoughnessMap, makeRoofNormalMap,
  makeFoliageAlphaTexture,
  makeLampPoolTexture,
} from './Textures';
import { applyFoliageWindShader, updateFoliageWind } from '../graphics/FoliageWind';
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
import {
  CATANIA_NORTH_LANDMARKS,
  buildCataniaNorthLandmarks,
} from './sectors/cataniaNorth';
import {
  SANGIULIANO_Z,
  sangiulianoClimbOffset,
  buildSalitaSangiuliano,
} from './sangiulianoSlope';
import {
  CATANIA_Z,
  CUSTOM_PAVED_DUOMO_BLOCKS,
  DUOMO_ETNEA_BLOCKS,
  DUOMO_ETNEA_EW_STREETS,
  DUOMO_ETNEA_LANDMARKS,
  DUOMO_ETNEA_NS_STREETS,
  ETNEA_CORRIDOR_FRAME,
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
  STESICORO_FRAME,
  STESICORO_LANDMARKS,
  STESICORO_Z,
  stesicoroGroundHeight,
  stesicoroLocalToWorld,
  stesicoroLocationName,
} from './stesicoroLayout';
import { getCataniaLandPolygon } from './cataniaCoastline';
import { buildPiazzaStesicoroStandalone } from './piazzaStesicoro';
import {
  CORSO_ANGLE_RAD,
  CORSO_FULL_CORRIDOR_POINTS,
  CORSO_ITALIA_LANDMARKS,
  CORSO_PLAZAS,
  corsoItaliaGroundHeight,
  corsoItaliaLocationName,
  corsoPoint,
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
  samplePolylineAtArcLength,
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
  buildCibaliModule,
  CIBALI_BOUNDS,
  CIBALI_LANDMARKS,
  CIBALI_PARKED_VEHICLES,
  CIBALI_POLYLINES,
  cibaliGroundHeight,
} from './cibali/index';
import {
  buildPlebiscitoModule,
  PLEBISCITO_BOUNDS,
  PLEBISCITO_LANDMARKS,
  PLEBISCITO_POLYLINES,
  plebiscitoGroundHeight,
} from './plebiscito/index';
import {
  buildPortoSudModule,
  PORTO_SUD_BOUNDS,
  PORTO_SUD_LANDMARKS,
  PORTO_SUD_POLYLINES,
  portoSudGroundHeight,
} from './portoSud/index';
import {
  buildOvestNesimaModule,
  OVEST_NESIMA_BOUNDS,
  OVEST_NESIMA_LANDMARKS,
  OVEST_NESIMA_POLYLINES,
  ovestNesimaGroundHeight,
} from './ovestNesima/index';
import {
  buildBorgoNordModule,
  BORGO_NORD_BOUNDS,
  BORGO_NORD_LANDMARKS,
  BORGO_NORD_POLYLINES,
  borgoNordGroundHeight,
} from './borgoNord/index';
import {
  buildEstPicanelloModule,
  EST_PICANELLO_BOUNDS,
  EST_PICANELLO_LANDMARKS,
  EST_PICANELLO_POLYLINES,
  estPicanelloGroundHeight,
} from './estPicanello/index';
import { getBasolatoLavicoMaterial } from './urban/cataniaMaterials';
import { buildCataniaSidewalksAndRoads } from './urban/cataniaSidewalksAndRoads';
import { buildCataniaProceduralBuildings } from './urban/cataniaProceduralBuildings';
import { buildCataniaStreetProps } from './urban/cataniaStreetProps';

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
  baseColliderCount: number;
  updateDynamic?: (dt: number, elapsed: number, dayFactor: number, focusX: number, focusZ: number, playerX: number, playerZ: number) => void;
}

/** Active runtime OSM streamer reference (null in headless Node unit tests). */
let _activeOsmStreamer: OsmCataniaStreamer | null = null;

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

/* ───────────────────────────── shared material cache ───────────────────────────── */

const _stdMatCache = new Map<string, THREE.MeshStandardMaterial>();
function cachedMat(
  key: string,
  create: () => THREE.MeshStandardMaterial
): THREE.MeshStandardMaterial {
  let m = _stdMatCache.get(key);
  if (!m) {
    m = create();
    _stdMatCache.set(key, m);
  }
  return m;
}

function solidMat(
  color: number,
  roughness = 0.85,
  metalness = 0,
  extra?: { flatShading?: boolean; side?: THREE.Side; emissive?: number; emissiveIntensity?: number }
): THREE.MeshStandardMaterial {
  const key = `solid|${color}|${roughness}|${metalness}|${extra?.flatShading ? 1 : 0}|${extra?.side ?? THREE.FrontSide}|${extra?.emissive ?? -1}|${extra?.emissiveIntensity ?? 0}`;
  return cachedMat(key, () => new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    ...(extra ?? {}),
  }));
}

/* ═══════════════════════════════════════════════════════════════════════════
 * REST OF CATANIA — generic props, other landmarks & city blocks
 * ═══════════════════════════════════════════════════════════════════════════ */

/* ═══════════════════════════ PIAZZA STESICORO ═══════════════════════════
 * Built via modular buildPiazzaStesicoroEnsemble() in ./piazzaStesicoro.ts
 * ════════════════════════════════════════════════════════════════════════ */

const _treeTrunkGeo = new THREE.CylinderGeometry(0.26, 0.36, 1.8, 7);
const _lampPoleGeo = new THREE.CylinderGeometry(0.11, 0.16, 4.6, 8);
const _lampHeadGeo = new THREE.SphereGeometry(0.27, 10, 8);
const _benchSeatGeo = new RoundedBoxGeometry(1.9, 0.16, 0.62, 2, 0.07);
const _benchBackGeo = new RoundedBoxGeometry(1.9, 0.5, 0.14, 2, 0.06);
const _benchLegGeo = new THREE.BoxGeometry(0.12, 0.55, 0.5);
const _potGeo = new RoundedBoxGeometry(1.7, 0.85, 1.7, 2, 0.16);
const _shrubGeo = new THREE.IcosahedronGeometry(0.78, 1);

const _treeCoreGeo = new THREE.IcosahedronGeometry(0.78, 1);
let _treeSprigClusterGeo: THREE.BufferGeometry | null = null;
function getTreeSprigClusterGeo(): THREE.BufferGeometry {
  if (_treeSprigClusterGeo) return _treeSprigClusterGeo;
  const specs = [
    { w: 1.7, h: 1.55, rx: 0.24, ry: 0 },
    { w: 1.7, h: 1.55, rx: -0.22, ry: Math.PI / 3 },
    { w: 1.7, h: 1.55, rx: 0.2, ry: -Math.PI / 3 },
    { w: 1.65, h: 1.65, rx: -1.1, ry: 0.35 },
  ];
  const parts: THREE.BufferGeometry[] = [];
  const rotM = new THREE.Matrix4();
  const rotE = new THREE.Euler();
  for (const s of specs) {
    const p = new THREE.PlaneGeometry(s.w, s.h);
    rotE.set(s.rx, s.ry, 0, 'YXZ');
    rotM.makeRotationFromEuler(rotE);
    p.applyMatrix4(rotM);
    parts.push(p);
  }
  _treeSprigClusterGeo = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  _treeSprigClusterGeo.computeBoundingSphere();
  return _treeSprigClusterGeo;
}

const _treeLeafTints = [0xeaf8de, 0xf4fce8, 0xd8efc4, 0xe2f5d2];
const _treeLeafMats = new Map<number, THREE.MeshStandardMaterial>();
let _treeCoreMat: THREE.MeshStandardMaterial | null = null;

function getTreeCoreMat(): THREE.MeshStandardMaterial {
  if (_treeCoreMat) return _treeCoreMat;
  _treeCoreMat = new THREE.MeshStandardMaterial({
    color: 0x2b5930,
    roughness: 0.92,
    metalness: 0,
  });
  applyFoliageWindShader(_treeCoreMat, 0.09, 1.5);
  return _treeCoreMat;
}

function getTreeLeafMat(tintHex: number): THREE.MeshStandardMaterial {
  let m = _treeLeafMats.get(tintHex);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      map: makeFoliageAlphaTexture(),
      color: tintHex,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.85,
      metalness: 0,
    });
    applyFoliageWindShader(m, 0.12, 1.5);
    _treeLeafMats.set(tintHex, m);
  }
  return m;
}

function makeTree(rng: () => number) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(_treeTrunkGeo, solidMat(0x8a6547, 0.85));
  trunk.position.y = 0.9; trunk.castShadow = true; trunk.receiveShadow = true; g.add(trunk);

  const core = new THREE.Mesh(_treeCoreGeo, getTreeCoreMat());
  core.position.set(0, 2.45, 0);
  core.scale.set(1.12, 0.95, 1.12);
  core.castShadow = true; core.receiveShadow = true;
  g.add(core);

  const sprigGeo = getTreeSprigClusterGeo();
  const leafMat = getTreeLeafMat(pick(rng, _treeLeafTints));
  const offsets: [number, number, number, number][] = [
    [0, 2.85, 0, 1.15],
    [0.52, 2.35, 0.35, 0.92],
    [-0.5, 2.45, -0.32, 0.9],
    [0.12, 3.38, -0.25, 0.85],
  ];
  for (const [ox, oy, oz, baseScale] of offsets) {
    const cluster = new THREE.Mesh(sprigGeo, leafMat);
    const sc = baseScale * (0.9 + rng() * 0.24);
    cluster.position.set(
      ox + (rng() - 0.5) * 0.25,
      oy + (rng() - 0.5) * 0.22,
      oz + (rng() - 0.5) * 0.25,
    );
    cluster.rotation.y = rng() * Math.PI * 2;
    cluster.scale.setScalar(sc);
    cluster.castShadow = true;
    cluster.receiveShadow = true;
    g.add(cluster);
  }
  return g;
}

function makeLamp() {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(_lampPoleGeo, solidMat(0x34383f, 0.5, 0.25));
  pole.position.y = 2.3; pole.castShadow = true; g.add(pole);
  const head = new THREE.Mesh(_lampHeadGeo, solidMat(0xffe3b0, 0.4, 0, { emissive: 0xffc978, emissiveIntensity: 1.6 }));
  head.position.y = 4.82; head.castShadow = false; g.add(head);
  return g;
}

function makeBench() {
  const g = new THREE.Group();
  const wood = solidMat(0xa9704a, 0.8);
  const seat = new THREE.Mesh(_benchSeatGeo, wood);
  seat.position.y = 0.55; seat.castShadow = true; seat.receiveShadow = true; g.add(seat);
  const back = new THREE.Mesh(_benchBackGeo, wood);
  back.position.set(0, 1.0, -0.27); back.castShadow = true; back.receiveShadow = true; g.add(back);
  const legMat = solidMat(0x3f444b, 0.5, 0.2);
  for (const sx of [-0.75, 0.75]) {
    const leg = new THREE.Mesh(_benchLegGeo, legMat);
    leg.position.set(sx, 0.28, 0); g.add(leg);
  }
  return g;
}

function makePlanter(rng: () => number) {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(_potGeo, solidMat(0xc4703f, 0.8));
  pot.position.y = 0.43; pot.castShadow = true; pot.receiveShadow = true; g.add(pot);
  const shrub = new THREE.Mesh(_shrubGeo, solidMat(pick(rng, [0x5aa25a, 0x4c9453, 0x6fb464]), 0.9));
  shrub.position.y = 1.15; shrub.castShadow = true; g.add(shrub);
  return g;
}

const _facadeMatCache = new Map<THREE.Texture, THREE.MeshStandardMaterial>();
const _roofMatCache = new Map<THREE.Texture, THREE.MeshStandardMaterial>();

function makeBuilding(rng: () => number, w: number, d: number, hgt: number, paletteIdx: number, historic = false) {
  const g = new THREE.Group();
  const pal = historic ? ['#c9a26e', '#b8905e', '#d3b385', '#c49360'] : ['#c9a26e', '#9fb6c6', '#e4c88a', '#a9bd8e', '#c49ab4', '#e0ab80', '#88b8a2', '#e8ddb0'];
  const baseCss = pal[paletteIdx % pal.length];

  const floors = Math.max(3, Math.round(hgt / 3.4));
  const cols = Math.max(2, Math.round(Math.max(w, d) / 3.4));
  const litRatio = historic ? 0.24 : 0.32;
  const facadeTex = makeFacadeTexture(baseCss, cols, floors, litRatio);
  let facadeMat = _facadeMatCache.get(facadeTex);
  if (!facadeMat) {
    facadeMat = new THREE.MeshStandardMaterial({
      map: facadeTex,
      roughnessMap: makeFacadeRoughnessMap(baseCss, cols, floors, litRatio),
      normalMap: makeFacadeNormalMap(baseCss, cols, floors, litRatio),
      normalScale: new THREE.Vector2(0.45, 0.45),
      emissiveMap: makeFacadeEmissiveMap(baseCss, cols, floors, litRatio),
      emissive: new THREE.Color(0xffd28a),
      emissiveIntensity: 0,
      roughness: 1.0,
      metalness: 0,
    });
    _facadeMatCache.set(facadeTex, facadeMat);
  }

  const body = new THREE.Mesh(new RoundedBoxGeometry(w, hgt, d, 2, 0.65), facadeMat);
  body.position.y = hgt / 2; body.castShadow = true; body.receiveShadow = true; g.add(body);

  const stoneTrim = solidMat(historic ? 0xe0c79e : 0xd6d0c3, 0.82);
  const floorCount = Math.max(2, Math.floor(hgt / 4));
  for (let floor = 1; floor < floorCount; floor++) {
    const y = (hgt / floorCount) * floor;
    const belt = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.12, d + 0.22), stoneTrim);
    belt.position.y = y; belt.receiveShadow = true; g.add(belt);
    if (floor % 2 === 1 && w > 7) {
      const bw = Math.min(2.4, w * 0.32);
      const balcony = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.18, 0.62), stoneTrim);
      balcony.position.set(0, y + 0.48, d / 2 + 0.18); balcony.castShadow = true; balcony.receiveShadow = true; g.add(balcony);
      for (const bx of [-0.75, 0, 0.75]) {
        const baluster = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.48, 6), stoneTrim);
        baluster.position.set(bx, y + 0.78, d / 2 + 0.39); g.add(baluster);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.1, 0.1), stoneTrim);
      rail.position.set(0, y + 1.02, d / 2 + 0.39); g.add(rail);
    }
  }

  const roofBase = historic ? '#8a6f4d' : '#8a7f74';
  const roofTex = makeRoofTexture(roofBase);
  let roofMat = _roofMatCache.get(roofTex);
  if (!roofMat) {
    roofMat = new THREE.MeshStandardMaterial({
      map: roofTex,
      roughnessMap: makeRoofRoughnessMap(roofBase),
      normalMap: makeRoofNormalMap(roofBase),
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 1.0,
    });
    _roofMatCache.set(roofTex, roofMat);
  }
  const roofLip = new THREE.Mesh(new RoundedBoxGeometry(w + 0.9, 0.55, d + 0.9, 2, 0.22), roofMat);
  roofLip.position.y = hgt + 0.26; roofLip.castShadow = true; roofLip.receiveShadow = true; g.add(roofLip);

  if (historic && rng() < 0.8) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.5, d + 0.5), solidMat(0xe6dcc0, 0.8));
    band.position.y = hgt - 1.1; band.receiveShadow = true; g.add(band);
    const chimMat = solidMat(0x8a6f4d, 0.85);
    for (let i = 0; i < 2; i++) {
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.6, 0.55), chimMat);
      chimney.position.set((rng() - 0.5) * (w - 2.5), hgt + 0.8, (rng() - 0.5) * (d - 2.5));
      chimney.castShadow = true; g.add(chimney);
    }
  }

  if (rng() < 0.45 && w > 8 && d > 8) {
    const sky = new THREE.Mesh(
      new RoundedBoxGeometry(2.2, 0.4, 1.3, 2, 0.1),
      solidMat(0x9fd3e8, 0.15, 0.32, { emissive: 0x2c4a5a, emissiveIntensity: 0.3 })
    );
    sky.position.set((rng() - 0.5) * (w - 4.5), hgt + 0.5, (rng() - 0.5) * (d - 4.5));
    g.add(sky);
  }

  return g;
}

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

function addSidewalk(group: THREE.Group, mat: THREE.Material, x: number, z: number, w: number, d: number) {
  const walk = new THREE.Mesh(new RoundedBoxGeometry(w, sidewalk, d, 2, 0.14), mat);
  walk.position.set(x, sidewalk / 2, z); walk.receiveShadow = true; walk.castShadow = false;
  group.add(walk);
}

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

function withRepeatTex(tex: THREE.CanvasTexture, rx: number, ry: number): THREE.CanvasTexture {
  if (rx === 1 && ry === 1) return tex;
  const cloned = tex.clone();
  cloned.colorSpace = tex.colorSpace;
  cloned.wrapS = THREE.RepeatWrapping;
  cloned.wrapT = THREE.RepeatWrapping;
  cloned.repeat.set(rx, ry);
  cloned.needsUpdate = true;
  return cloned;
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

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || obj instanceof THREE.InstancedMesh) return;
    if (Array.isArray(obj.material)) return;
    const geo = obj.geometry;
    if (!geo || !geo.attributes.position || !geo.attributes.normal) return;
    const hasUv = !!geo.attributes.uv ? 1 : 0;
    const excludeGtao =
      obj.userData?.excludeFromGtao === true || obj.material.userData?.excludeFromGtao === true;
    const key = `${obj.material.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}|${hasUv}|${excludeGtao ? 1 : 0}`;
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

  for (const b of buckets.values()) {
    if (b.meshes.length < 2) continue;
    const geos: THREE.BufferGeometry[] = [];
    for (const m of b.meshes) {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const attr of Object.keys(g.attributes)) {
        if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') {
          g.deleteAttribute(attr);
        }
      }
      g.applyMatrix4(m.matrixWorld);
      geos.push(g);
    }
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    merged.computeBoundingSphere();

    for (const m of b.meshes) {
      m.parent?.remove(m);
      m.geometry.dispose();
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

/** Local-space ground height wrapper for 3D builders authored inside ETNEA_CORRIDOR_FRAME. */
function getEtneaLocalGroundHeight(lx: number, lz: number, currentY?: number): number {
  const w = etneaLocalToWorld(lx, lz);
  return getGroundHeight(w.x, w.z, currentY);
}

export function buildCity(isSoftwareGl = false): City {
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

  // Shared rain-reactive asphalt material reference (roads themselves come directly from 1:1 real Catania OSM chunks)
  const asphaltTex = makeAsphaltTexture();
  asphaltTex.repeat.set(1, 1);
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughnessMap: makeAsphaltRoughnessMap(),
    normalMap: makeAsphaltNormalMap(),
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.96,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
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
  buildPiazzaStesicoroStandalone(worldStaticGroup, colliders, circles);

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. EXPANDED REAL-PERIMETER VILLA / GIARDINO BELLINI & GIARDINO PACINI / PIAZZA ALCALÀ
  // ═══════════════════════════════════════════════════════════════════════════
  const villaLampMats: THREE.MeshStandardMaterial[] = [];
  buildVillaBelliniLandmark(worldStaticGroup, colliders, circles, villaLampMats, sidewalk, isSoftwareGl);
  buildGiardinoPaciniAndAlcalaEnsemble(group, colliders, circles);

  // Piazza Trento & Piazza Giovanni Verga plazas (Corso Italia roads & palazzi come from 1:1 OSM chunks)
  const corsoHandle = buildCorsoItaliaCorridor(worldStaticGroup, colliders, circles, sidewalk);

  // Piazza Cavour (Il Borgo) 1:1 — Fontana di Cerere, historic Chiosco, Jacaranda/Ficus/Palms & 2 Hero Churches
  const piazzaCavourHandle = buildPiazzaCavour();
  group.add(piazzaCavourHandle.group);
  colliders.push(...piazzaCavourHandle.colliders);
  circles.push(...piazzaCavourHandle.circleColliders);

  landmarks.push(
    ...LANDMARKS,
    ...GIARDINO_PACINI_LANDMARKS,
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
  collectStreetlampPoolPositions([worldStaticGroup], seenLampCells, lampPoolPositions);

  mergeStaticMeshes(worldStaticGroup);

  // Keep retired legacy references voided cleanly until fully pruned
  void buildSalitaSangiuliano;
  void CUSTOM_PAVED_DUOMO_BLOCKS;
  void ETNEA_CORRIDOR_FRAME;
  void PLAZA;
  void VIA_ETNEA_HALF_W;
  void makeSidewalkTexture;
  void makeSidewalkRoughnessMap;
  void makeSidewalkNormalMap;
  void makeGrassTexture;
  void makePlazaTexture;
  void makePlazaRoughnessMap;
  void makePlazaNormalMap;
  void makeCrosswalkTexture;
  void RoundedBoxGeometry;
  void getEtneaLocalGroundHeight;
  void addSidewalk;
  void makeBuilding;
  void makeTree;
  void makeBench;
  void makeLamp;
  void makePlanter;
  void mulberry32;
  void randRange;
  void pick;
  void withRepeatTex;
  void cachedMat;
  void getBasolatoLavicoMaterial;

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

  landmarks.push(
    { name: CIBALI_LANDMARKS.metroCibali.name, x: CIBALI_LANDMARKS.metroCibali.x, z: CIBALI_LANDMARKS.metroCibali.z },
    { name: CIBALI_LANDMARKS.piazzaBonadies.name, x: CIBALI_LANDMARKS.piazzaBonadies.x, z: CIBALI_LANDMARKS.piazzaBonadies.z },
    ...Object.values(PLEBISCITO_LANDMARKS),
    ...Object.values(PORTO_SUD_LANDMARKS),
    ...OVEST_NESIMA_LANDMARKS,
    ...BORGO_NORD_LANDMARKS,
    ...EST_PICANELLO_LANDMARKS,
  );

  for (const lz of LANDMARK_ZONES) {
    if (lz.id === 'ognina') continue;
    landmarks.push({ name: lz.name, x: lz.x, z: lz.z });
  }

  // Legacy duplicate district/corridor road & building overlays retired so real 1:1 OSM chunks
  // provide the single clean street & palazzo network outside our Monumental Islands.
  void buildCataniaNorthLandmarks;
  void buildCibaliModule;
  void buildPlebiscitoModule;
  void buildPortoSudModule;
  void buildOvestNesimaModule;
  void buildBorgoNordModule;
  void buildEstPicanelloModule;
  void buildCataniaSidewalksAndRoads;
  void buildCataniaProceduralBuildings;
  void buildCataniaStreetProps;

  // Collect streetlamp positions from modular landmark/district ensembles & build single InstancedMesh decals
  collectStreetlampPoolPositions(
    [
      lungomareHandle.group,
      landmarksHandle.group,
      stadioGroup,
      cibaliDistrictGroup,
      benedettiniGroup,
      monumentPlazasHandle.group,
      piazzaCavourHandle.group,
    ],
    seenLampCells,
    lampPoolPositions,
  );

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

  // Freeze static city module transforms (skip animated lungomare/landmarks/monuments/etna & streaming chunks)
  const animatedSet = new Set<THREE.Object3D>([
    lungomareHandle.group,
    landmarksHandle.group,
    monumentPlazasHandle.group,
    etnaHandle.group,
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
      -2600,
      CIBALI_BOUNDS.minX - 60,
      PLEBISCITO_BOUNDS.minX - 60,
      PORTO_SUD_BOUNDS.minX - 60,
      OVEST_NESIMA_BOUNDS.minX - 60,
      BORGO_NORD_BOUNDS.minX - 60,
      EST_PICANELLO_BOUNDS.minX - 60,
    ),
    xMax: Math.max(
      2600,
      PLEBISCITO_BOUNDS.maxX + 60,
      PORTO_SUD_BOUNDS.maxX + 60,
      OVEST_NESIMA_BOUNDS.maxX + 60,
      BORGO_NORD_BOUNDS.maxX + 60,
      EST_PICANELLO_BOUNDS.maxX + 60,
    ),
    zMin: Math.min(
      -3400,
      PLEBISCITO_BOUNDS.minZ - 60,
      PORTO_SUD_BOUNDS.minZ - 60,
      OVEST_NESIMA_BOUNDS.minZ - 60,
      BORGO_NORD_BOUNDS.minZ - 60,
      EST_PICANELLO_BOUNDS.minZ - 60,
    ),
    zMax: Math.max(
      1400,
      PLEBISCITO_BOUNDS.maxZ + 60,
      PORTO_SUD_BOUNDS.maxZ + 60,
      OVEST_NESIMA_BOUNDS.maxZ + 60,
      BORGO_NORD_BOUNDS.maxZ + 60,
      EST_PICANELLO_BOUNDS.maxZ + 60,
    ),
  };
  const baseColliderCount = colliders.length;
  const streamer = new OsmCataniaStreamer(isSoftwareGl, (manifest) => {
    runtimeBounds.xMin = Math.min(runtimeBounds.xMin, manifest.worldBounds.minX - 60);
    runtimeBounds.xMax = Math.max(runtimeBounds.xMax, manifest.worldBounds.maxX + 60);
    runtimeBounds.zMin = Math.min(runtimeBounds.zMin, manifest.worldBounds.minZ - 60);
    runtimeBounds.zMax = Math.max(runtimeBounds.zMax, manifest.worldBounds.maxZ + 60);
  });
  _activeOsmStreamer = streamer;
  group.add(streamer.group);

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
    lungomareHandle.update(dt, elapsed);
    landmarksHandle.update(dt, elapsed);
    monumentPlazasHandle.update(dt, elapsed);
    etnaHandle.update(dt, dayFactor);
    streamer.update(focusX, focusZ);
    streamer.syncActiveColliders(colliders, baseColliderCount, playerX, playerZ);
  };

  // —— Helper to transform Etnea-local and Lungomare-polyline parked cars cleanly into 1:1 world space ——
  const etneaCar = (lx: number, lz: number, localHeading: number, type: CarType): CarSpawn => {
    const w = etneaLocalToWorld(lx, lz);
    return { x: w.x, z: w.z, heading: localHeading + ETNEA_CORRIDOR_FRAME.yaw, type };
  };
  const coastCar = (arcS: number, lateral: number, reverseHeading: boolean, type: CarType): CarSpawn => {
    const p = samplePolylineAtArcLength(LUNGOMARE_ROAD_WORLD_POINTS, arcS);
    return {
      x: p.x + p.rightX * lateral,
      z: p.z + p.rightZ * lateral,
      heading: p.yaw + (reverseHeading ? Math.PI : 0),
      type,
    };
  };

  // —— parked vehicles (ZERO trucks in historic center; heavy freight trucks strictly at Zona Porto & Circonvallazione) ——
  const rawParkedCars: CarSpawn[] = [
    etneaCar(-46.0, 0.0, Math.PI / 2, 'taxi'),
    etneaCar(-45.0, 16.2, -Math.PI / 2, 'sedan'),
    etneaCar(-24.5, 15.8, Math.PI / 2, 'sedan'),
    etneaCar(10.5, 15.8, Math.PI / 2, 'taxi'),
    etneaCar(16.2, 15.8, Math.PI / 2, 'motorcycle'),
    etneaCar(31.8, 15.8, -Math.PI / 2, 'sports'),
    etneaCar(52.0, CATANIA_Z.viaVittorioEmanuele, Math.PI / 2, 'sports'),
    etneaCar(24.0, CATANIA_Z.viaVittorioEmanuele, Math.PI / 2, 'sedan'),
    etneaCar(56.0, 18.0, -Math.PI / 2, 'bus'),
    etneaCar(-30, 45, Math.PI / 2, 'van'),
    etneaCar(-16.5, 15.8, Math.PI / 2, 'scooter'),
    // Corso Sicilia AMTS bus at the bus stop & taxi along the south curb (realigned STESICORO_FRAME)
    { ...stesicoroLocalToWorld(54.0, STESICORO_Z - 3.6), heading: Math.PI / 2 - STESICORO_FRAME.yaw, type: 'bus' },
    { ...stesicoroLocalToWorld(74.0, STESICORO_Z + 3.4), heading: -Math.PI / 2 - STESICORO_FRAME.yaw, type: 'van' },
    { ...stesicoroLocalToWorld(64.5, STESICORO_Z + 3.6), heading: -Math.PI / 2 - STESICORO_FRAME.yaw, type: 'taxi' },
    { ...stesicoroLocalToWorld(44.0, STESICORO_Z + 3.5), heading: -Math.PI / 2 - STESICORO_FRAME.yaw, type: 'scooter' },
    // Zona Porto (1:1 Via Domenico Tempio / Piazza Alcalà south approach) freight trucks & port buses
    { x: 520, z: 540, heading: Math.PI / 2, type: 'bus' },
    { x: 640, z: 580, heading: -Math.PI / 2, type: 'truck' },
    { x: 760, z: 460, heading: Math.PI / 2, type: 'truck' },
    { x: 890, z: 220, heading: 0, type: 'truck' },
    { x: 80, z: 560, heading: Math.PI / 2, type: 'police' },
    // Viale XX Settembre -> Corso Italia -> Piazza Europa (1:1 world stations)
    { ...corsoPoint(180, 2.8), heading: Math.PI / 2 - CORSO_ANGLE_RAD, type: 'taxi' },
    { ...corsoPoint(420, -2.8), heading: -Math.PI / 2 - CORSO_ANGLE_RAD, type: 'sedan' },
    { ...corsoPoint(740, 3.6), heading: Math.PI / 2 - CORSO_ANGLE_RAD, type: 'bus' },
    { ...corsoPoint(1160, -3.6), heading: -Math.PI / 2 - CORSO_ANGLE_RAD, type: 'sports' },
    { ...corsoPoint(1480, 3.6), heading: Math.PI / 2 - CORSO_ANGLE_RAD, type: 'sedan' },
    { ...corsoPoint(CORSO_PLAZAS.europa.sCenter - 24, 7.5), heading: Math.PI / 2 - CORSO_ANGLE_RAD, type: 'bus' },
    { ...corsoPoint(CORSO_PLAZAS.europa.sCenter + 24, -7.5), heading: -Math.PI / 2 - CORSO_ANGLE_RAD, type: 'taxi' },
    { ...corsoPoint(520, 3.2), heading: Math.PI / 2 - CORSO_ANGLE_RAD, type: 'scooter' },
    { ...corsoPoint(1320, -3.2), heading: -Math.PI / 2 - CORSO_ANGLE_RAD, type: 'motorcycle' },
    // Complete 1:1 Lungomare di Catania parked coastal fleet
    coastCar(352, 3.3, false, 'scooter'),
    coastCar(360, 3.3, false, 'motorcycle'),
    coastCar(1210, 3.5, true, 'bus'),
    coastCar(1235, 3.3, false, 'scooter'),
    coastCar(1835, 3.3, false, 'sedan'),
    // Quartiere Cibali & Stadio Angelo Massimino parked fleet
    ...CIBALI_PARKED_VEHICLES,
  ];
  const parkedCars: CarSpawn[] = rawParkedCars.filter((car) => {
    // Never spawn a parked car inside any solid standalone monument/palazzo OBB
    for (let i = 0; i < CATANIA_STANDALONE_STRUCTURES.length; i++) {
      const s = CATANIA_STANDALONE_STRUCTURES[i];
      if (s.roadMaskMode === 'solid' && !s.isGroundSurface && pointInOBB(car.x, car.z, s.obb, 0.8)) {
        return false;
      }
    }
    return true;
  });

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

  // Via Etnea Alta (North of Piazza Stesicoro -> Villa Bellini -> Piazza Cavour -> Tondo Gioeni)
  // Lower Via Etnea & Piazza del Duomo remain strictly pedestrian-only!
  pushEtneaSegmentRoute(0, STESICORO_Z - 32, 0, CATANIA_Z.circonvallazione, VIA_ETNEA_HALF_W * 2, 'bus-corridor', 'Via Etnea Alta');
  pushEtneaSegmentRoute(-95, SANGIULIANO_Z, 95, SANGIULIANO_Z, 7.0, 'center', 'Via Sangiuliano (Quattro Canti)');
  pushEtneaSegmentRoute(42, STESICORO_Z, 100, STESICORO_Z, 11.0, 'bus-corridor', 'Corso Sicilia');
  pushEtneaSegmentRoute(-98, CATANIA_Z.vialeReginaMargherita, 0, CATANIA_Z.vialeReginaMargherita, 7.2, 'bus-corridor', 'Viale Regina Margherita');
  pushEtneaSegmentRoute(-98, CATANIA_Z.viaPaciniUmberto, 98, CATANIA_Z.viaPaciniUmberto, 8.5, 'bus-corridor', 'Via Umberto I');
  pushEtneaSegmentRoute(-98, CATANIA_Z.piazzaCavourBorgo, 98, CATANIA_Z.piazzaCavourBorgo, 8.5, 'bus-corridor', 'Piazza Cavour (Il Borgo)');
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
      ..._facadeMatCache.values(),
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
    baseColliderCount,
    updateDynamic,
  };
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

  // 1a. Real-aligned standalone structures (strict worldPolygon when present so bounding OBBs never bleed onto adjacent streets)
  let matchedGroundPlaza: string | null = null;
  for (let i = 0; i < CATANIA_STANDALONE_STRUCTURES.length; i++) {
    const s = CATANIA_STANDALONE_STRUCTURES[i];
    // Villa Bellini & Giardino Pacini are already resolved with exact polygons + dual-level Via Sant'Euplio above
    if (s.id === 'villa_bellini' || s.id === 'giardino_pacini') continue;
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
  const cibaliY = cibaliGroundHeight(x, z, sidewalk);
  if (cibaliY !== null) return cibaliY;
  const ciY = corsoItaliaGroundHeight(x, z, sidewalk);
  if (ciY !== null) return ciY;
  const plebY = plebiscitoGroundHeight(x, z, sidewalk);
  if (plebY !== null) return plebY;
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
    if (osmY !== 0.02) return osmY;
  }

  // Fallback for curved/angled polyline street roadways when streamer chunks are not yet loaded
  if (isPointOnPolylineRoad(x, z, 0.25)) {
    return 0.066;
  }

  void _heightGrid;
  void sangiulianoClimbOffset;
  return 0.02;
}