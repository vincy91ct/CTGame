import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { StreetlampAnchor } from '../graphics/CataniaNightLighting';
import { CONFIG } from '../config';
import { mulberry32, randRange, pick } from '../utils';
import {
  makeAsphaltTexture, makeAsphaltBumpMap, makeAsphaltRoughnessMap, makeAsphaltNormalMap,
  makeCrosswalkTexture,
  makeSidewalkTexture, makeSidewalkRoughnessMap, makeSidewalkNormalMap,
  makeGrassTexture,
  makePlazaTexture, makePlazaRoughnessMap, makePlazaNormalMap,
  makeFacadeTexture, makeFacadeRoughnessMap, makeFacadeNormalMap, makeFacadeEmissiveMap,
  makeRoofTexture, makeRoofRoughnessMap, makeRoofNormalMap, makeTerracottaRoofBumpMap,
  makeLavaStoneBumpMap, makeLavaStoneRoughnessMap, makeLavaStoneNormalMap,
  makeCathedralMarbleBumpMap,
  makeFoliageAlphaTexture,
  makeLampPoolTexture,
} from './Textures';
import { applyFoliageWindShader, updateFoliageWind } from '../graphics/FoliageWind';
import type { CarType } from './CarFactory';
import {
  VILLA_BELLINI_LAYOUT,
  VILLA_BELLINI_NS_STREETS,
  VILLA_BELLINI_EW_STREETS,
  VILLA_BELLINI_BLOCKS,
  VILLA_BELLINI_LANDMARKS,
  buildVillaBelliniLandmark,
  isInViaSantEuplioRoadway,
  villaBelliniGroundHeight,
  villaBelliniLocationName,
  type StreetEW,
  type StreetNS,
} from './sectors/villaBellini';
import {
  CATANIA_NORTH_NS_STREETS,
  CATANIA_NORTH_EW_STREETS,
  CATANIA_NORTH_BLOCKS,
  CATANIA_NORTH_LANDMARKS,
  buildCataniaNorthLandmarks,
} from './sectors/cataniaNorth';
import {
  SANGIULIANO_Z,
  SANGIULIANO_START_X,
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
  PAVE_Y,
  PLAZA,
  VIA_ETNEA_HALF_W,
  duomoEtneaGroundHeight,
  duomoEtneaLocationName,
  etneaLocalToWorld,
  etneaWorldToLocal,
} from './duomoEtneaLayout';
import {
  frameGroupPosition,
  transformLocalCollider,
  type OrientedAABB,
} from './orientedFrame';
import {
  STREET_POLYLINES,
  isPointOnPolylineRoad,
  polylineLocationName,
  rectIntersectsAnyPolyline,
  type RoadClass,
  type StreetPolyline,
} from './streetPolylines';
import { buildDuomoAndEtneaEnsemble } from './duomoEtnea';
import {
  STESICORO_LANDMARKS,
  STESICORO_LAYOUT,
  STESICORO_Z,
  stesicoroGroundHeight,
  stesicoroLocationName,
} from './stesicoroLayout';
import { buildPiazzaStesicoroEnsemble } from './piazzaStesicoro';
import {
  CORSO_ANGLE_RAD,
  CORSO_FULL_CORRIDOR_POINTS,
  CORSO_ITALIA_LANDMARKS,
  CORSO_PLAZAS,
  corsoItaliaGroundHeight,
  corsoItaliaLocationName,
  corsoPoint,
  isPointOnCorsoItaliaRoad,
  rectIntersectsCorsoItaliaCorridor,
} from './corsoItaliaLayout';
import { isGenericLotInLandmark, LANDMARK_ZONES } from './cataniaMasks';
import { buildCataniaLandmarks } from './cataniaLandmarks';
import { buildCataniaEtnaBackdrop } from './cataniaEtnaBackdrop';
import { PORTO_COASTLINE_Z } from './IonianSea';
import { OsmCataniaStreamer } from './osmCataniaStreamer';
import {
  buildCataniaLungomareEnsemble,
  isPointOnLungomareRoad,
  lungomareGroundHeight,
  lungomareLocalToWorld,
  lungomareLocationName,
  LUNGOMARE_FRAME,
  LUNGOMARE_METRICS,
  LUNGOMARE_ROAD_WORLD_POINTS,
  LUNGOMARE_STATIONS,
} from './lungomare/index';
import { buildCorsoItaliaCorridor } from './corsoItalia';
import {
  buildStadioMassiminoModule,
  stadioGroundHeight,
  stadioLocationName,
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
  cibaliLocationName,
} from './cibali/index';
import {
  buildPlebiscitoModule,
  PLEBISCITO_BOUNDS,
  PLEBISCITO_LANDMARKS,
  PLEBISCITO_POLYLINES,
  plebiscitoGroundHeight,
  plebiscitoLocationName,
} from './plebiscito/index';
import {
  buildPortoSudModule,
  PORTO_SUD_BOUNDS,
  PORTO_SUD_LANDMARKS,
  PORTO_SUD_POLYLINES,
  portoSudGroundHeight,
  portoSudLocationName,
} from './portoSud/index';
import {
  buildOvestNesimaModule,
  OVEST_NESIMA_BOUNDS,
  OVEST_NESIMA_LANDMARKS,
  OVEST_NESIMA_POLYLINES,
  ovestNesimaGroundHeight,
  ovestNesimaLocationName,
} from './ovestNesima/index';
import {
  buildBorgoNordModule,
  BORGO_NORD_BOUNDS,
  BORGO_NORD_LANDMARKS,
  BORGO_NORD_POLYLINES,
  borgoNordGroundHeight,
  borgoNordLocationName,
} from './borgoNord/index';
import {
  buildEstPicanelloModule,
  EST_PICANELLO_BOUNDS,
  EST_PICANELLO_LANDMARKS,
  EST_PICANELLO_POLYLINES,
  estPicanelloGroundHeight,
  estPicanelloLocationName,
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
  { x: 0, w: VIA_ETNEA_HALF_W * 2, name: 'Via Etnea', spans: [[CATANIA_Z.circonvallazione - 10, -59.5]] },
  { x: 0, w: VIA_ETNEA_HALF_W * 2, name: 'Via Porticello (Porto)', spans: [[21.75, 92]] },
  { x: 19, w: 4.5, name: 'Via Maria Callas', spans: [[68.5, 92]] },
  { x: 36, w: 4.5, name: 'Via Ventimiglia', spans: [[68.5, 92]] },
  ...DUOMO_ETNEA_NS_STREETS,
  ...VILLA_BELLINI_NS_STREETS,
  ...CATANIA_NORTH_NS_STREETS,
];
const EW_STREETS: { z: number; w: number; name: string; xs?: Span[] }[] = [
  { z: 0, w: 5.5, name: 'Via Giuseppe Garibaldi', xs: [[-100, -36]] },
  { z: 0, w: 5.5, name: 'Via Cardinale Dusmet Est', xs: [[37.5, 100]] },
  { z: 18.0, w: 7.5, name: 'Via Cardinale Giuseppe Benedetto Dusmet', xs: [[-100, 100]] },
  { z: 45, w: 4.5, name: 'Via Belfiore / Via San Calogero', xs: [[-100, 2.2], [36.2, 100]] },
  { z: SANGIULIANO_Z, w: 7, name: 'Via Sangiuliano (Quattro Canti)', xs: [[-100, 100]] },
  ...DUOMO_ETNEA_EW_STREETS,
  { z: CATANIA_Z.viaPrefettura, w: 6.0, name: 'Via Prefettura / Via Penninello', xs: [[-100, 100]] },
  { z: CATANIA_Z.viaMinoriti, w: 6.5, name: 'Via Minoriti / Via Coppola', xs: [[-100, 100]] },
  { z: STESICORO_Z, w: 11, name: 'Corso Sicilia', xs: [[38, 100]] },
  ...VILLA_BELLINI_EW_STREETS,
  ...CATANIA_NORTH_EW_STREETS,
];

const sidewalk = CONFIG.city.sidewalkThickness;

/* ═══════════════════════════════════════════════════════════════════════════
 * PIAZZA DEL DUOMO — procedural textures, materials & architectural helpers
 * ═══════════════════════════════════════════════════════════════════════════ */

function c8(v: number) { return Math.max(0, Math.min(255, Math.round(v))); }

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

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

/* ───────────────────────────── stone textures ───────────────────────────── */

type StoneKind = 'limestone' | 'lava' | 'plaster' | 'marble';
const STONE: Record<StoneKind, { base: number; vary: number; joint: string; cols: number; rows: number; tw: number; th: number; rough: number }> = {
  limestone: { base: 0xdccfb0, vary: 10, joint: 'rgba(110,96,70,0.45)', cols: 4, rows: 6, tw: 3.6, th: 3.0, rough: 0.82 },
  lava:      { base: 0x3b3a3d, vary: 12, joint: 'rgba(8,8,10,0.75)',    cols: 3, rows: 5, tw: 3.0, th: 2.4, rough: 0.97 },
  plaster:   { base: 0xcdb48a, vary: 7,  joint: 'rgba(120,96,64,0.18)', cols: 2, rows: 3, tw: 4.0, th: 3.0, rough: 0.9 },
  marble:    { base: 0xece6da, vary: 6,  joint: 'rgba(150,140,125,0.35)', cols: 3, rows: 4, tw: 3.0, th: 2.4, rough: 0.5 },
};

const _stoneTexCache = new Map<StoneKind, THREE.CanvasTexture>();
function stoneTexture(kind: StoneKind): THREE.CanvasTexture {
  const hit = _stoneTexCache.get(kind);
  if (hit) return hit;
  const s = STONE[kind];
  const rng = mulberry32(1000 + kind.length * 131 + s.cols * 17);
  const W = 256, H = 256;
  const br = (s.base >> 16) & 255, bgc = (s.base >> 8) & 255, bb = s.base & 255;
  const tex = canvasTexture(W, H, (ctx) => {
    ctx.fillStyle = `rgb(${br},${bgc},${bb})`; ctx.fillRect(0, 0, W, H);
    const bw = W / s.cols, bh = H / s.rows;
    for (let r = 0; r < s.rows; r++) {
      const off = (r % 2) * bw / 2;
      for (let c = -1; c <= s.cols; c++) {
        const d = (rng() - 0.5) * s.vary * 2;
        ctx.fillStyle = `rgb(${c8(br + d)},${c8(bgc + d)},${c8(bb + d)})`;
        ctx.fillRect(c * bw + off, r * bh, bw, bh);
      }
    }
    for (let i = 0; i < 700; i++) { // weathering speckle
      const d = (rng() - 0.5) * s.vary * 3.4;
      ctx.fillStyle = `rgba(${c8(br + d * 2)},${c8(bgc + d * 2)},${c8(bb + d * 2)},0.5)`;
      ctx.fillRect(rng() * W, rng() * H, 1 + rng() * 2.2, 1 + rng() * 2.2);
    }
    ctx.strokeStyle = s.joint; ctx.lineWidth = 2;
    for (let r = 0; r <= s.rows; r++) { ctx.beginPath(); ctx.moveTo(0, r * bh); ctx.lineTo(W, r * bh); ctx.stroke(); }
    for (let r = 0; r < s.rows; r++) {
      const off = (r % 2) * bw / 2;
      for (let c = -1; c <= s.cols; c++) {
        const x = c * bw + off;
        ctx.beginPath(); ctx.moveTo(x, r * bh); ctx.lineTo(x, (r + 1) * bh); ctx.stroke();
      }
    }
  });
  _stoneTexCache.set(kind, tex);
  return tex;
}

const _sharedStoneMat = new Map<StoneKind, THREE.MeshStandardMaterial>();
function stoneMat(kind: StoneKind): THREE.MeshStandardMaterial {
  const hit = _sharedStoneMat.get(kind);
  if (hit) return hit;
  const s = STONE[kind];
  if (kind === 'lava') {
    const m = new THREE.MeshStandardMaterial({
      map: stoneTexture(kind),
      roughnessMap: makeLavaStoneRoughnessMap(),
      normalMap: makeLavaStoneNormalMap(),
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 1.0,
      metalness: 0,
    });
    _sharedStoneMat.set(kind, m);
    return m;
  }
  const bumpMap =
    kind === 'marble' || kind === 'limestone'
      ? makeCathedralMarbleBumpMap()
      : makeAsphaltBumpMap();
  const bumpScale = kind === 'marble' ? 0.035 : kind === 'limestone' ? 0.045 : 0.025;
  const m = new THREE.MeshStandardMaterial({
    map: stoneTexture(kind),
    bumpMap,
    bumpScale,
    roughness: s.rough,
    metalness: 0,
  });
  _sharedStoneMat.set(kind, m);
  return m;
}

function scaleStoneUv(geo: THREE.BufferGeometry, uScale: number, vScale: number) {
  const uv = geo.attributes.uv;
  if (!uv) return;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * uScale, uv.getY(i) * vScale);
  }
  uv.needsUpdate = true;
}

function scaleBoxStoneUv(geo: THREE.BoxGeometry, w: number, h: number, d: number, kind: StoneKind) {
  const s = STONE[kind];
  const uv = geo.attributes.uv;
  if (!uv) return;
  const rx = Math.max(0.25, d / s.tw), ry = Math.max(0.25, h / s.th);
  const wx = Math.max(0.25, w / s.tw), dz = Math.max(0.25, d / s.th);
  const wy = Math.max(0.25, h / s.th);
  // BoxGeometry vertex order: 0..7 (+/-x: d x h), 8..15 (+/-y: w x d), 16..23 (+/-z: w x h)
  for (let i = 0; i < 8; i++) uv.setXY(i, uv.getX(i) * rx, uv.getY(i) * ry);
  for (let i = 8; i < 16; i++) uv.setXY(i, uv.getX(i) * wx, uv.getY(i) * dz);
  for (let i = 16; i < 24; i++) uv.setXY(i, uv.getX(i) * wx, uv.getY(i) * wy);
  uv.needsUpdate = true;
}

/** Dark basalt slabs framed by white limestone bands — the real paving of Piazza Duomo. */
let _pavingTex: THREE.CanvasTexture | null = null;
function makeDuomoPavingTexture(): THREE.CanvasTexture {
  if (_pavingTex) return _pavingTex;
  const S = 1024, N = 8, sz = S / N;
  const rng = mulberry32(777);
  const tex = canvasTexture(S, S, (ctx) => {
    ctx.fillStyle = '#2a2a2e'; ctx.fillRect(0, 0, S, S);
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const band = (i === 0 || j === 0); // limestone band on two sides of every tile
        const v = band ? 205 + rng() * 22 : 46 + rng() * 20;
        ctx.fillStyle = band ? `rgb(${c8(v)},${c8(v - 6)},${c8(v - 24)})` : `rgb(${c8(v)},${c8(v)},${c8(v + 4)})`;
        ctx.fillRect(i * sz + 2, j * sz + 2, sz - 4, sz - 4);
        for (let k = 0; k < 40; k++) { // grain
          const g = band ? 150 + rng() * 80 : 20 + rng() * 70;
          ctx.fillStyle = `rgba(${c8(g)},${c8(g)},${c8(g)},0.35)`;
          ctx.fillRect(i * sz + rng() * sz, j * sz + rng() * sz, 1 + rng() * 2, 1 + rng() * 2);
        }
      }
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 3; // joints
    for (let i = 0; i <= N; i++) {
      ctx.beginPath(); ctx.moveTo(i * sz, 0); ctx.lineTo(i * sz, S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * sz); ctx.lineTo(S, i * sz); ctx.stroke();
    }
  });
  tex.repeat.set(5, 4);
  _pavingTex = tex;
  return tex;
}

/* ───────────────────────── window / railing / awning textures ───────────────────────── */

let _winTex: THREE.CanvasTexture | null = null;
function windowTexture(): THREE.CanvasTexture {
  if (_winTex) return _winTex;
  _winTex = canvasTexture(64, 128, (ctx, w, h) => {
    const gr = ctx.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#2c3a45'); gr.addColorStop(0.5, '#1d2832'); gr.addColorStop(1, '#31414d');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(190,215,230,0.16)'; // faint sky reflection
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w * 0.7, 0); ctx.lineTo(0, h * 0.5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#d9cdb0'; ctx.lineWidth = 4; // frame + mullions
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.stroke();
    for (const f of [0.34, 0.67]) { ctx.beginPath(); ctx.moveTo(0, h * f); ctx.lineTo(w, h * f); ctx.stroke(); }
  });
  _winTex.wrapS = _winTex.wrapT = THREE.ClampToEdgeWrapping;
  return _winTex;
}

let _railMat: THREE.MeshStandardMaterial | null = null;
/** Wrought-iron balcony railing (bars drawn on a transparent texture). */
function railingMat(): THREE.MeshStandardMaterial {
  if (_railMat) return _railMat;
  const tex = canvasTexture(128, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#16181b';
    ctx.fillRect(0, 2, w, 5); // top rail
    ctx.fillRect(0, h - 6, w, 5); // bottom rail
    for (let x = 4; x < w; x += 9) ctx.fillRect(x, 4, 3, h - 6);
    ctx.lineWidth = 3; ctx.strokeStyle = '#16181b';
    for (let x = 8; x < w; x += 36) { ctx.beginPath(); ctx.arc(x + 14, h / 2, 9, 0, Math.PI * 2); ctx.stroke(); }
  });
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  _railMat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.3 });
  return _railMat;
}

const _awningCache = new Map<string, THREE.MeshStandardMaterial>();
function awningMat(a: string, b: string): THREE.MeshStandardMaterial {
  const key = a + b;
  const hit = _awningCache.get(key);
  if (hit) return hit;
  const tex = canvasTexture(64, 16, (ctx, w, h) => {
    for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? b : a; ctx.fillRect(i * (w / 8), 0, w / 8, h); }
  });
  tex.repeat.set(2, 1);
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide });
  _awningCache.set(key, m);
  return m;
}

/** Red granite with hieroglyph-like marks, four columns = four faces of the obelisk. */
let _obeliskTex: THREE.CanvasTexture | null = null;
function obeliskTexture(): THREE.CanvasTexture {
  if (_obeliskTex) return _obeliskTex;
  const rng = mulberry32(31337);
  _obeliskTex = canvasTexture(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#9b4a3b'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      const g = rng();
      ctx.fillStyle = g < 0.5 ? 'rgba(60,20,15,0.35)' : 'rgba(200,120,100,0.25)';
      ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 1 + rng() * 2);
    }
    ctx.fillStyle = 'rgba(40,12,10,0.85)'; ctx.strokeStyle = 'rgba(40,12,10,0.85)'; ctx.lineWidth = 2;
    for (let col = 0; col < 4; col++) {
      const cx = col * 64 + 32;
      for (let row = 0; row < 15; row++) {
        const cy = 18 + row * 33;
        const t = Math.floor(rng() * 5);
        if (t === 0) { ctx.beginPath(); ctx.arc(cx, cy, 6 + rng() * 3, 0, Math.PI * 2); ctx.stroke(); ctx.fillRect(cx - 1, cy - 1, 3, 3); }
        else if (t === 1) { ctx.fillRect(cx - 9, cy - 3, 18, 6); ctx.fillRect(cx - 3, cy - 10, 6, 20); }
        else if (t === 2) { ctx.beginPath(); ctx.moveTo(cx - 10, cy + 8); ctx.lineTo(cx, cy - 10); ctx.lineTo(cx + 10, cy + 8); ctx.stroke(); }
        else if (t === 3) { ctx.beginPath(); ctx.ellipse(cx, cy, 11, 5, 0, 0, Math.PI * 2); ctx.stroke(); ctx.fillRect(cx - 2, cy - 2, 4, 4); }
        else { for (let k = 0; k < 3; k++) ctx.fillRect(cx - 9 + k * 7, cy - 9, 3, 18); }
      }
    }
  });
  _obeliskTex.wrapS = _obeliskTex.wrapT = THREE.ClampToEdgeWrapping;
  return _obeliskTex;
}

/* ──────────────────────────────── materials ──────────────────────────────── */

interface DuomoMats {
  limeSolid: THREE.MeshStandardMaterial;
  lavaSolid: THREE.MeshStandardMaterial;
  granite: THREE.MeshStandardMaterial;
  marble: THREE.MeshStandardMaterial;
  marbleDS: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  door: THREE.MeshStandardMaterial;
  lead: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  copper: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  sheet: THREE.MeshStandardMaterial;
  lampGlass: THREE.MeshStandardMaterial;
  red: THREE.MeshStandardMaterial;
}
let _pm: DuomoMats | null = null;
function pm(): DuomoMats {
  if (_pm) return _pm;
  const std = (color: number, rough = 0.8, metal = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
  const marbleBump = makeCathedralMarbleBumpMap();
  const lavaBump = makeLavaStoneBumpMap();
  const terracottaBump = makeTerracottaRoofBumpMap();
  _pm = {
    limeSolid: std(0xdfd3b6, 0.8, 0, { bumpMap: marbleBump, bumpScale: 0.04 }),
    lavaSolid: std(0x302f33, 0.95, 0, { bumpMap: lavaBump, bumpScale: 0.06 }),
    granite: std(0x8e8f92, 0.55, 0.05),
    marble: std(0xf0ebe0, 0.42, 0, { bumpMap: marbleBump, bumpScale: 0.03 }),
    marbleDS: std(0xf0ebe0, 0.42, 0, { side: THREE.DoubleSide, bumpMap: marbleBump, bumpScale: 0.03 }),
    gold: std(0xd9b24a, 0.35, 0.7, { emissive: 0x4a3a10, emissiveIntensity: 0.25 }),
    iron: std(0x1d1f22, 0.5, 0.45),
    glass: new THREE.MeshStandardMaterial({ map: windowTexture(), roughness: 0.25, metalness: 0.3 }),
    door: std(0x4f3926, 0.7),
    lead: std(0x7d8b84, 0.45, 0.35),
    terracotta: std(0xa5593a, 0.85, 0, { bumpMap: terracottaBump, bumpScale: 0.05 }),
    copper: std(0x5fa08a, 0.5, 0.4),
    water: new THREE.MeshStandardMaterial({ color: 0x63c6d8, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.88, emissive: 0x1c4a5a, emissiveIntensity: 0.55 }),
    sheet: new THREE.MeshStandardMaterial({ color: 0xbfeaf2, roughness: 0.1, transparent: true, opacity: 0.55, emissive: 0x2a6a7a, emissiveIntensity: 0.5, side: THREE.DoubleSide }),
    lampGlass: std(0xfff1cf, 0.35, 0, { emissive: 0xffd98a, emissiveIntensity: 1.5 }),
    red: std(0xb03a2e, 0.6),
  };
  _pm.glass.userData.excludeFromGtao = true;
  _pm.water.userData.excludeFromGtao = true;
  _pm.sheet.userData.excludeFromGtao = true;
  return _pm;
}

/* ──────────────────────────────── mesh helpers ──────────────────────────────── */

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  const mats = Array.isArray(mat) ? mat : [mat];
  if (mats.some((entry) => entry.userData?.excludeFromGtao === true)) {
    m.userData.excludeFromGtao = true;
  }
  return m;
}

/** plain box — x,z are the centre, y is the BOTTOM */
function pBox(g: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
  const m = mesh(new THREE.BoxGeometry(w, h, d), mat, x, y + h / 2, z);
  g.add(m); return m;
}

/** plain cylinder — y is the BOTTOM */
function pCyl(g: THREE.Object3D, mat: THREE.Material, rTop: number, rBot: number, h: number, x: number, y: number, z: number, seg = 16): THREE.Mesh {
  const m = mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat, x, y + h / 2, z);
  g.add(m); return m;
}

/** textured stone box (joint size stays constant on every face) — y is the BOTTOM */
function sBox(g: THREE.Object3D, kind: StoneKind, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  scaleBoxStoneUv(geo, w, h, d, kind);
  const m = mesh(geo, stoneMat(kind), x, y + h / 2, z);
  g.add(m); return m;
}

/** triangular prism (pediment) in the XY plane, extruded along z */
function triPrism(g: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  geo.translate(0, 0, -d / 2);
  const m = mesh(geo, mat, x, y, z);
  g.add(m); return m;
}

/** right-angled wedge (volute buttress): high at x=0, sloping down to x=L; mirror = left side */
function wedge(g: THREE.Object3D, mat: THREE.Material, L: number, h: number, d: number, x: number, y: number, z: number, mirror = false): THREE.Mesh {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.lineTo(L, 0); s.lineTo(0, h); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  geo.translate(0, 0, -d / 2);
  const m = mesh(geo, mat, x, y, z);
  if (mirror) m.scale.x = -1;
  g.add(m); return m;
}

/** pitched roof prism, ridge along z (or x) — y is the eave line */
function gableRoof(g: THREE.Object3D, mat: THREE.Material, w: number, h: number, len: number, x: number, y: number, z: number, along: 'x' | 'z' = 'z'): THREE.Mesh {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false });
  geo.translate(0, 0, -len / 2);
  const m = mesh(geo, mat, x, y, z);
  if (along === 'x') m.rotation.y = Math.PI / 2;
  g.add(m); return m;
}

/** a child group placed on a wall, so wall details can be authored facing +z */
function onWall(parent: THREE.Object3D, x: number, y: number, z: number, ry: number): THREE.Group {
  const w = new THREE.Group();
  w.position.set(x, y, z); w.rotation.y = ry;
  parent.add(w); return w;
}

/* ───────────────────────────── balustrades (instanced) ───────────────────────────── */

const _baluGeo = new THREE.CylinderGeometry(0.06, 0.09, 1, 8);
function addBalusters(g: THREE.Object3D, pts: [number, number][], y0: number, h: number, mat: THREE.Material, thick = 1) {
  const im = new THREE.InstancedMesh(_baluGeo, mat, pts.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  pts.forEach(([x, z], i) => {
    p.set(x, y0 + h / 2, z); s.set(thick, h, thick);
    m4.compose(p, q, s); im.setMatrixAt(i, m4);
  });
  im.instanceMatrix.needsUpdate = true;
  im.computeBoundingSphere();
  im.castShadow = false; im.receiveShadow = true;
  g.add(im);
}

/** straight balustrade run from (x1,z1) to (x2,z2): base rail + balusters + top rail */
function balustradeRun(g: THREE.Object3D, mat: THREE.Material, x1: number, z1: number, x2: number, z2: number, y0: number, h: number, spacing = 0.36) {
  const dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz);
  const n = Math.max(1, Math.round(L / spacing));
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) pts.push([x1 + dx * i / n, z1 + dz * i / n]);
  addBalusters(g, pts, y0 + 0.08, h - 0.2, mat);
  const ang = -Math.atan2(dz, dx);
  const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
  const top = mesh(new THREE.BoxGeometry(L + 0.14, 0.13, 0.24), mat, cx, y0 + h - 0.065, cz);
  top.rotation.y = ang; g.add(top);
  const bot = mesh(new THREE.BoxGeometry(L + 0.1, 0.1, 0.26), mat, cx, y0 + 0.05, cz);
  bot.rotation.y = ang; g.add(bot);
}

/* ───────────────────────────── sculpture & architecture props ───────────────────────────── */

/** simplified marble saint; raise = which hand lifts the palm (0 = hands down) */
function makeSaint(h: number, mat: THREE.Material, raise: -1 | 0 | 1 = 0): THREE.Group {
  const s = new THREE.Group();
  s.add(mesh(new THREE.CylinderGeometry(0.1 * h, 0.17 * h, 0.58 * h, 10), mat, 0, 0.29 * h, 0)); // robe
  s.add(mesh(new THREE.CylinderGeometry(0.1 * h, 0.12 * h, 0.2 * h, 10), mat, 0, 0.68 * h, 0));  // torso
  s.add(mesh(new THREE.SphereGeometry(0.065 * h, 10, 8), mat, 0, 0.84 * h, 0));                  // head
  const side = raise === -1 ? -1 : 1;
  const arm = mesh(new THREE.CylinderGeometry(0.025 * h, 0.03 * h, 0.3 * h, 6), mat, 0.12 * h * side, raise === 0 ? 0.58 * h : 0.76 * h, 0);
  arm.rotation.z = -(raise === 0 ? 0.08 : 0.9) * side;
  s.add(arm);
  if (raise !== 0) s.add(mesh(new THREE.ConeGeometry(0.03 * h, 0.2 * h, 5), mat, 0.22 * h * side, 0.93 * h, 0)); // palm / attribute
  return s;
}

/** column with base, shaft, flared capital and abacus; y is the bottom of the shaft */
function addColumn(g: THREE.Object3D, x: number, y: number, z: number, h: number, r: number, shaftMat: THREE.Material, capMat: THREE.Material) {
  pBox(g, capMat, r * 2.5, 0.16, r * 2.5, x, y, z); // base
  g.add(mesh(new THREE.CylinderGeometry(r * 0.86, r, h - 0.68, 16), shaftMat, x, y + 0.16 + (h - 0.68) / 2, z));
  g.add(mesh(new THREE.CylinderGeometry(r * 1.45, r * 0.9, 0.38, 14), capMat, x, y + h - 0.14 - 0.19, z)); // capital
  pBox(g, capMat, r * 3.1, 0.14, r * 3.1, x, y + h - 0.14, z); // abacus
}

/** framed window with the textured pane; y = bottom of the glass, z = wall face */
function addWindow(g: THREE.Object3D, x: number, y: number, z: number, w: number, h: number,
  o: { ped?: 'tri' | 'seg' | 'none'; sill?: boolean; frame?: THREE.Material } = {}) {
  const P = pm();
  const fm = o.frame ?? P.limeSolid;
  pBox(g, fm, w + 0.36, h + 0.34, 0.16, x, y - 0.17, z);
  pBox(g, P.glass, w, h, 0.1, x, y, z + 0.07);
  if (o.sill !== false) pBox(g, fm, w + 0.55, 0.15, 0.42, x, y - 0.32, z + 0.12);
  if (o.ped === 'tri') {
    triPrism(g, fm, w + 0.7, 0.5, 0.22, x, y + h + 0.17, z + 0.05);
  } else if (o.ped === 'seg') {
    const r = (w + 0.7) / 2;
    const s = new THREE.Shape();
    s.moveTo(-r, 0); s.lineTo(r, 0); s.absarc(0, 0, r, 0, Math.PI, false); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: false });
    geo.translate(0, 0, -0.11); geo.scale(1, 0.5, 1);
    g.add(mesh(geo, fm, x, y + h + 0.17, z + 0.05));
  }
}

/** small wrought-iron balcony: slab + railing on the front and both returns */
function addBalcony(g: THREE.Object3D, x: number, y: number, z: number, w: number, depth: number, rail = true) {
  const P = pm();
  pBox(g, P.limeSolid, w, 0.18, depth, x, y, z + depth / 2 - 0.05);
  if (rail) {
    const rm = railingMat();
    const front = mesh(new THREE.PlaneGeometry(w - 0.1, 0.9), rm, x, y + 0.18 + 0.45, z + depth - 0.08);
    g.add(front);
    for (const sx of [-1, 1]) {
      const side = mesh(new THREE.PlaneGeometry(depth - 0.1, 0.9), rm, x + sx * (w / 2 - 0.06), y + 0.18 + 0.45, z + depth / 2 - 0.05);
      side.rotation.y = Math.PI / 2; g.add(side);
    }
  }
  for (const sx of [-0.38, 0.38]) pBox(g, P.limeSolid, 0.2, 0.3, 0.4, x + sx * w, y - 0.3, z + 0.2);
}

/** city coat of arms: marble cartouche, red field, tiny elephant */
function addCoatOfArms(g: THREE.Object3D, x: number, y: number, z: number, scale = 1) {
  const P = pm();
  const mk = (sc: number, mat: THREE.Material, d: number) => {
    const s = new THREE.Shape();
    s.moveTo(-0.5 * sc, 0.55 * sc); s.lineTo(0.5 * sc, 0.55 * sc); s.lineTo(0.5 * sc, 0);
    s.quadraticCurveTo(0.5 * sc, -0.5 * sc, 0, -0.7 * sc);
    s.quadraticCurveTo(-0.5 * sc, -0.5 * sc, -0.5 * sc, 0); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    return mesh(geo, mat, 0, 0, 0);
  };
  const grp = new THREE.Group();
  grp.add(mk(1.25, P.marble, 0.14));
  const field = mk(0.95, P.red, 0.12); field.position.z = 0.08; grp.add(field);
  const ele = mesh(new THREE.SphereGeometry(0.2, 10, 8), P.marble, 0, 0.05, 0.22); ele.scale.set(1.3, 0.9, 0.5); grp.add(ele);
  grp.add(mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.3, 6), P.marble, 0.27, -0.05, 0.22));
  grp.position.set(x, y, z); grp.scale.setScalar(scale);
  g.add(grp);
}

/** flag on a pole; kind picks the colours */
function addFlag(g: THREE.Object3D, x: number, y: number, z: number, kind: 'it' | 'eu' | 'ct', poleH = 3.6) {
  const P = pm();
  pCyl(g, P.iron, 0.04, 0.05, poleH, x, y, z, 6);
  const fw = 1.4, fh = 0.95, fx = x + fw / 2 + 0.04, fy = y + poleH - fh / 2 - 0.1;
  const mk = (color: number, w: number, dx: number) => {
    const m = mesh(new THREE.PlaneGeometry(w, fh), solidMat(color, 0.8, 0, { side: THREE.DoubleSide }), fx + dx, fy, z);
    m.castShadow = false; g.add(m);
  };
  if (kind === 'it') { mk(0x1f8a4c, fw / 3, -fw / 3); mk(0xf2f2ee, fw / 3, 0); mk(0xc8302b, fw / 3, fw / 3); }
  else if (kind === 'eu') { mk(0x1b3fa0, fw, 0); mk(0xf0c828, 0.32, 0); }
  else { mk(0xb8302b, fw / 2, -fw / 4); mk(0xf2f2ee, fw / 2, fw / 4); }
}

/** elliptical / half basin with a real hollow: wall, floor, marble rim and water surface */
function makeBasin(rx: number, rz: number, h: number, rim: number, half = false, segs = 40): THREE.Group {
  const P = pm();
  const b = new THREE.Group();
  const ts = half ? -Math.PI / 2 : 0, tl = half ? Math.PI : Math.PI * 2;
  const wall = mesh(new THREE.CylinderGeometry(1, 1, h, segs, 1, true, ts, tl), P.marbleDS, 0, h / 2, 0);
  wall.scale.set(rx, 1, rz); b.add(wall);
  const fl = new THREE.CircleGeometry(1, segs, half ? Math.PI : 0, tl); fl.rotateX(-Math.PI / 2);
  const floor = mesh(fl, P.lavaSolid, 0, 0.1, 0); floor.scale.set(rx, 1, rz); b.add(floor);
  const k = 1 - rim / Math.min(rx, rz);
  const rg = new THREE.RingGeometry(k, 1, segs, 1, half ? Math.PI : 0, tl); rg.rotateX(-Math.PI / 2);
  const ring = mesh(rg, P.marbleDS, 0, h, 0); ring.scale.set(rx, 1, rz); b.add(ring);
  const wg = new THREE.CircleGeometry(k, segs, half ? Math.PI : 0, tl); wg.rotateX(-Math.PI / 2);
  const water = mesh(wg, P.water, 0, h - 0.1, 0); water.scale.set(rx, 1, rz); water.castShadow = false; b.add(water);
  return b;
}

/* ───────────────────────────────── Duomo lamp (reused at Stesicoro) ───────────────────────────────── */

/** cast-iron lamp post with four globes, as in the historic centre */
function makeDuomoLamp(): THREE.Group {
  const g = new THREE.Group();
  const P = pm();
  pCyl(g, P.iron, 0.3, 0.36, 0.55, 0, 0, 0, 10);
  pCyl(g, P.iron, 0.1, 0.17, 3.7, 0, 0.55, 0, 10);
  pCyl(g, P.iron, 0.2, 0.2, 0.14, 0, 2.2, 0, 10);
  pCyl(g, P.iron, 0.22, 0.12, 0.3, 0, 4.25, 0, 10);
  for (const [ax, az] of [[0.42, 0], [-0.42, 0], [0, 0.42], [0, -0.42]]) {
    const arm = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.46, 5), P.iron, ax / 2, 4.5, az / 2);
    arm.castShadow = false;
    arm.rotation.z = az === 0 ? Math.PI / 2 : 0; arm.rotation.x = az === 0 ? 0 : Math.PI / 2; g.add(arm);
    const globe = mesh(new THREE.SphereGeometry(0.2, 12, 10), P.lampGlass, ax, 4.62, az);
    globe.castShadow = false; g.add(globe);
  }
  const topGlobe = mesh(new THREE.SphereGeometry(0.22, 12, 10), P.lampGlass, 0, 4.95, 0);
  topGlobe.castShadow = false; g.add(topGlobe);
  return g;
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

  // ————— South of Piazza del Duomo (Via Garibaldi / La Pescheria → Giardino Pacini → Piazza Borsellino) —————
  { x: -69.6, z: +8.5, w: 60.75, d: 11.5, type: 'buildings', name: 'Borgo San Mauro' },
  { x: -28, z: +8.5, w: 13.5, d: 11.5, type: 'plaza', style: 'bare', name: 'Palazzo San Demetrio (Angolo Via Garibaldi)' },
  { x: -10.6, z: +8.5, w: 12.25, d: 11.5, type: 'plaza', style: 'bare', name: 'La Pescheria (Piazza Alonzo di Benedetto)' },
  { x: +10.6, z: +8.5, w: 12.25, d: 11.5, type: 'plaza', style: 'bare', name: 'Palazzo dei Chierici (Ala Sud)' },
  { x: +27.6, z: +8.5, w: 12.5, d: 11.5, type: 'plaza', style: 'bare', name: 'Discesa di Porta Uzeda' },
  { x: +69.1, z: +8.5, w: 61.75, d: 11.5, type: 'buildings', name: 'Centro storico est' },

  { x: -69.6, z: +32.25, w: 60.75, d: 21, type: 'buildings', name: 'Borgo Roma Sud' },
  { x: -28, z: +32.25, w: 13.5, d: 21, type: 'historic-buildings', name: 'Via Crociferi Sud' },
  { x: -10.6, z: +32.25, w: 12.25, d: 21, type: 'historic-buildings', style: 'lots', name: 'Via Gisira · San Cristoforo Nord' },
  { x: +10.6, z: +32.25, w: 12.25, d: 21, type: 'plaza', style: 'bare', name: 'Giardino Pacini' },
  { x: +27.6, z: +32.25, w: 12.5, d: 21, type: 'plaza', style: 'bare', name: 'Giardino Pacini (Archi della Marina)' },
  { x: +69.1, z: +32.25, w: 61.75, d: 21, type: 'buildings', name: 'Contrada' },

  { x: -69.6, z: +68.0, w: 60.75, d: 41.5, type: 'buildings', name: 'Civita sud' },
  { x: -28, z: +68.0, w: 13.5, d: 41.5, type: 'buildings', name: 'Via Gisira Sud' },
  { x: -10.6, z: +68.0, w: 12.25, d: 41.5, type: 'historic-buildings', style: 'lots', name: 'Via Porticello Ovest' },
  { x: +10.6, z: +57.875, w: 12.25, d: 21.25, type: 'plaza', style: 'bare', name: 'Piazza Alcalà (Piazza Paolo Borsellino)' },
  { x: +27.6, z: +57.875, w: 12.5, d: 21.25, type: 'plaza', style: 'bare', name: 'Piazza Alcalà Est' },
  { x: +69.1, z: +68.0, w: 61.75, d: 41.5, type: 'buildings', name: 'Via Dusmet · Marina' },

  // ————— Via Etnea 1:1: Quattro Canti (z = -338) → Piazza Stesicoro (z = -589) —————
  // Band QC-1: z ∈ [-437.0, -341.5], cz = -389.25, d = 95.5
  { x: -67, z: -389.25, w: 66, d: 95.5, type: 'buildings', name: 'Quattro Canti ovest' },
  { x: -19.75, z: -389.25, w: 28.5, d: 95.5, type: 'historic-buildings', style: 'lots', name: 'Quattro Canti nord-ovest' },
  { x: 19.75, z: -389.25, w: 28.5, d: 95.5, type: 'historic-buildings', style: 'lots', name: 'Quattro Canti nord-est' },
  { x: 67, z: -389.25, w: 66, d: 95.5, type: 'buildings', name: 'Quattro Canti est' },
  // Band QC-2: z ∈ [-538.75, -443.0], cz = -490.875, d = 95.75
  { x: -67, z: -490.875, w: 66, d: 95.75, type: 'buildings', name: 'Via Prefettura / Via Etnea Ovest' },
  { x: -19.75, z: -490.875, w: 28.5, d: 95.75, type: 'historic-buildings', style: 'lots', name: 'Via Etnea · Palazzo Minoriti Ovest' },
  { x: 19.75, z: -490.875, w: 28.5, d: 95.75, type: 'historic-buildings', style: 'lots', name: 'Via Etnea · Palazzo Minoriti Est' },
  { x: 67, z: -490.875, w: 66, d: 95.75, type: 'buildings', name: 'Via Minoriti / Via Etnea Est' },
  // Band QC-3: z ∈ [-566.0, -545.25], cz = -555.625, d = 20.75 (McDonald's / ex Cinema Olympia + approach to Stesicoro)
  { x: -67, z: -555.625, w: 66, d: 20.75, type: 'buildings', name: 'Via Etnea ovest (approccio Stesicoro)' },
  { x: -19.75, z: -555.625, w: 28.5, d: 20.75, type: 'historic-buildings', style: 'lots', name: 'Via Etnea tratto nord ovest' },
  { x: 19.75, z: -555.625, w: 28.5, d: 20.75, type: 'plaza', style: 'bare', name: "McDonald's · Piazza Stesicoro (ex Cinema Olympia)" },
  { x: 67, z: -555.625, w: 66, d: 20.75, type: 'buildings', name: 'Via Etnea est (approccio Stesicoro)' },
  // Piazza Stesicoro (z = -640.0, d = 46.0 -> [-663.0, -617.0]) — Catania Vecchia amphitheatre, Bellini monument, Metro FCE, Fera 'o Luni & Corso Sicilia
  { x: -23.75, z: STESICORO_Z, w: 36.5, d: 46, type: 'plaza', style: 'bare', name: 'Anfiteatro romano' },
  { x: -52, z: STESICORO_Z - 1, w: 20, d: 20, type: 'historic-buildings', style: 'bare', name: "Chiesa di San Biagio (Sant'Agata alla Fornace)" },
  { x: -52, z: STESICORO_Z - 17, w: 20, d: 12, type: 'historic-buildings', style: 'bare', name: 'Palazzo della Borsa' },
  { x: -52, z: STESICORO_Z + 16, w: 20, d: 14, type: 'historic-buildings', style: 'bare', name: 'Palazzo Tezzano' },
  { x: -81, z: STESICORO_Z, w: 38, d: 46, type: 'buildings', name: 'Montevergine' },
  { x: 21.75, z: STESICORO_Z, w: 32.5, d: 46, type: 'plaza', style: 'bare', name: 'Piazza Stesicoro (Monumento a Bellini)' },
  { x: 69, z: STESICORO_Z - 10.5, w: 62, d: 10.0, type: 'historic-buildings', style: 'bare', name: 'Corso Sicilia Nord (Portici)' },
  { x: 53, z: STESICORO_Z - 19.25, w: 30, d: 7.5, type: 'plaza', style: 'bare', name: "Fera 'o Luni · Piazza Carlo Alberto" },
  { x: 84, z: STESICORO_Z - 19.25, w: 32, d: 7.5, type: 'historic-buildings', style: 'lots', name: 'Piazza Carlo Alberto Est' },
  { x: 69, z: STESICORO_Z + 14.25, w: 62, d: 17.5, type: 'historic-buildings', style: 'bare', name: 'Corso Sicilia Sud (Portici)' },
  // North side of Piazza Stesicoro (z = -674.5, d = 23.0 -> [-686.0, -663.0]) — Palazzo del Toscano & Via Etnea towards Villa Bellini
  { x: 21.75, z: STESICORO_Z - 34.5, w: 32.5, d: 23, type: 'historic-buildings', style: 'bare', name: 'Palazzo Paternò del Toscano' },
  { x: 69, z: STESICORO_Z - 34.5, w: 62, d: 23, type: 'historic-buildings', style: 'lots', name: 'Via Etnea nord est' },
  { x: -10.0, z: STESICORO_Z - 34.5, w: 9.0, d: 23, type: 'historic-buildings', style: 'lots', name: "Via Etnea / Via Sant'Euplio Sud" },
  { x: -47.75, z: STESICORO_Z - 34.5, w: 50.5, d: 23, type: 'historic-buildings', style: 'lots', name: "Via Pacini / Via Sant'Euplio" },
  { x: -89.5, z: STESICORO_Z - 34.5, w: 21.0, d: 23, type: 'buildings', name: 'Montevergine / Via Tomaselli Sud' },
  ...VILLA_BELLINI_BLOCKS,
  ...CATANIA_NORTH_BLOCKS,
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
  group.add(worldStaticGroup);

  // Via Etnea Hero Spine mounted cleanly at its real Google Maps azimuth (~13.30° W of True North)
  const etneaGroup = new THREE.Group();
  etneaGroup.name = 'catania-etnea-corridor-frame';
  const etneaPos = frameGroupPosition(ETNEA_CORRIDOR_FRAME);
  etneaGroup.position.set(etneaPos.x, 0, etneaPos.z);
  etneaGroup.rotation.y = ETNEA_CORRIDOR_FRAME.yaw;
  const etneaStaticGroup = new THREE.Group();
  etneaGroup.add(etneaStaticGroup);
  group.add(etneaGroup);

  const colliders: AABB[] = [];
  const circles: CircleCollider[] = [];
  const etneaColliders: AABB[] = [];
  const etneaCircles: CircleCollider[] = [];
  const blocks: CityBlock[] = [];
  const landmarks: City['landmarks'] = [];

  const sidewalkTex = makeSidewalkTexture(); sidewalkTex.repeat.set(3, 3);
  const sidewalkRough = withRepeatTex(makeSidewalkRoughnessMap(), 3, 3);
  const sidewalkNorm = withRepeatTex(makeSidewalkNormalMap(), 3, 3);
  const grassTex = makeGrassTexture(); grassTex.repeat.set(2, 2);
  const plazaTex = makePlazaTexture(); plazaTex.repeat.set(4, 4);
  const plazaRough = withRepeatTex(makePlazaRoughnessMap(), 4, 4);
  const plazaNorm = withRepeatTex(makePlazaNormalMap(), 4, 4);

  const sidewalkMat = cachedMat('sidewalk_mat', () => new THREE.MeshStandardMaterial({
    map: sidewalkTex,
    roughnessMap: sidewalkRough,
    normalMap: sidewalkNorm,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 1.0,
  }));
  const plazaSlabMat = cachedMat('plaza_slab_mat', () => new THREE.MeshStandardMaterial({
    map: plazaTex,
    roughnessMap: plazaRough,
    normalMap: plazaNorm,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 1.0,
  }));
  const lawnMat = cachedMat('lawn_mat', () => new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95 }));

  // —— Etnea-local cutout plane helper for sunken Anfiteatro Romano ("Catania Vecchia") ——
  const makeEtneaCutoutPlaneGeo = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    tileX: number,
    tileZ: number
  ) => {
    const pit = STESICORO_LAYOUT.anfiteatro;
    const x0 = cx - w / 2;
    const x1 = cx + w / 2;
    const z0 = cz - d / 2;
    const z1 = cz + d / 2;
    const sh = new THREE.Shape();
    sh.moveTo(x0, -z1);
    sh.lineTo(x1, -z1);
    sh.lineTo(x1, -z0);
    sh.lineTo(x0, -z0);
    sh.closePath();

    const hole = new THREE.Path();
    hole.moveTo(pit.minX, -pit.maxZ);
    hole.lineTo(pit.minX, -pit.minZ);
    hole.lineTo(pit.maxX, -pit.minZ);
    hole.lineTo(pit.maxX, -pit.maxZ);
    hole.closePath();
    sh.holes.push(hole);

    const geo = new THREE.ShapeGeometry(sh);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) / tileX, uv.getY(i) / tileZ);
    }
    uv.needsUpdate = true;
    return geo;
  };

  // Extended 1:1 Pure Geographic North urban landmass apron (flush to angled Lungomare coastline & Porto quay)
  {
    const landShape = new THREE.Shape();
    const coastN = lungomareLocalToWorld(LUNGOMARE_METRICS.coastX - 2, LUNGOMARE_METRICS.zNorthEnd - 2200);
    const coastOgnina = lungomareLocalToWorld(LUNGOMARE_METRICS.coastX - 2, LUNGOMARE_STATIONS.porticcioloOgnina.zCenter);
    const coastEuropa = lungomareLocalToWorld(LUNGOMARE_METRICS.coastX - 2, -546);
    const coastLiCuti = lungomareLocalToWorld(LUNGOMARE_METRICS.coastX - 2, LUNGOMARE_METRICS.zSouthEnd);
    const coastPortoN = lungomareLocalToWorld(LUNGOMARE_METRICS.coastX - 2, 1100);

    const coastPoly: [number, number][] = [
      [-4400, 3400],
      [250, 3400],
      [250, PORTO_COASTLINE_Z],
      [1080, PORTO_COASTLINE_Z],
      [coastPortoN.x, coastPortoN.z],
      [coastLiCuti.x, coastLiCuti.z],
      [coastEuropa.x, coastEuropa.z],
      [coastOgnina.x, coastOgnina.z],
      [coastN.x, coastN.z],
      [-4400, -4800],
    ];
    landShape.moveTo(coastPoly[0][0], -coastPoly[0][1]);
    for (let i = 1; i < coastPoly.length; i++) {
      landShape.lineTo(coastPoly[i][0], -coastPoly[i][1]);
    }
    landShape.closePath();

    // World-space rotated Anfiteatro Romano archaeological pit cutout
    const pit = STESICORO_LAYOUT.anfiteatro;
    const p0 = etneaLocalToWorld(pit.minX, pit.maxZ);
    const p1 = etneaLocalToWorld(pit.minX, pit.minZ);
    const p2 = etneaLocalToWorld(pit.maxX, pit.minZ);
    const p3 = etneaLocalToWorld(pit.maxX, pit.maxZ);
    const pitHole = new THREE.Path();
    pitHole.moveTo(p0.x, -p0.z);
    pitHole.lineTo(p1.x, -p1.z);
    pitHole.lineTo(p2.x, -p2.z);
    pitHole.lineTo(p3.x, -p3.z);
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

  // Etnea-local asphalt strip covering the entire 1:1 Via Etnea Hero Corridor (x ∈ [-101, +101], z ∈ [-2706, +94])
  const asphaltTex = makeAsphaltTexture();
  asphaltTex.repeat.set(1, 1);
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughnessMap: makeAsphaltRoughnessMap(),
    normalMap: makeAsphaltNormalMap(),
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.96,
  });
  const etneaAsphalt = new THREE.Mesh(
    makeEtneaCutoutPlaneGeo(0, -1343, 202, 2874, 12.0, 12.0),
    asphaltMat,
  );
  etneaAsphalt.rotation.x = -Math.PI / 2;
  etneaAsphalt.position.set(0, 0.02, 0);
  etneaAsphalt.receiveShadow = true;
  etneaGroup.add(etneaAsphalt);

  // Etnea-local avenues — Authentic Basolato Lavico PBR on historic Via Etnea & Via Sangiuliano, urban asphalt on outer Circonvallazione
  const avenueMat = solidMat(0x2f333a, 0.95);
  const historicBasolatoMat = getBasolatoLavicoMaterial(false);
  const scalePlaneUv = (geo: THREE.PlaneGeometry, w: number, h: number, tile = 2.8) => {
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * h) / tile);
    }
    uv.needsUpdate = true;
    return geo;
  };
  const etneaLen = Math.abs(CATANIA_Z.circonvallazione - 10) - 59.5;
  const etneaW = VIA_ETNEA_HALF_W * 2 + 2.5;
  const etneaStrip = new THREE.Mesh(scalePlaneUv(new THREE.PlaneGeometry(etneaW, etneaLen), etneaW, etneaLen), historicBasolatoMat);
  etneaStrip.rotation.x = -Math.PI / 2;
  etneaStrip.position.set(0, 0.045, -(59.5 + etneaLen * 0.5));
  etneaStrip.receiveShadow = true;
  etneaStaticGroup.add(etneaStrip);

  const sangiulianoStrip = new THREE.Mesh(scalePlaneUv(new THREE.PlaneGeometry(106, 9.5), 106, 9.5), historicBasolatoMat);
  sangiulianoStrip.rotation.x = -Math.PI / 2;
  sangiulianoStrip.position.set(47, 0.045, SANGIULIANO_Z);
  sangiulianoStrip.receiveShadow = true;
  etneaStaticGroup.add(sangiulianoStrip);

  const circonvallazioneStrip = new THREE.Mesh(new THREE.PlaneGeometry(202, 13.5), avenueMat);
  circonvallazioneStrip.rotation.x = -Math.PI / 2;
  circonvallazioneStrip.position.set(0, 0.045, CATANIA_Z.circonvallazione);
  circonvallazioneStrip.receiveShadow = true;
  etneaStaticGroup.add(circonvallazioneStrip);

  // Corso Sicilia — modern rationalist boulevard opening east from Piazza Stesicoro (x ∈ [38, 100])
  const corsoSiciliaStrip = new THREE.Mesh(new THREE.PlaneGeometry(62, 11 + 2.5), avenueMat);
  corsoSiciliaStrip.rotation.x = -Math.PI / 2;
  corsoSiciliaStrip.position.set(69, 0.045, STESICORO_Z);
  corsoSiciliaStrip.receiveShadow = true;
  etneaStaticGroup.add(corsoSiciliaStrip);

  // Viale Regina Margherita west of Via Etnea (hands off smoothly into oblique Viale XX Settembre at x = 0)
  const reginaStrip = new THREE.Mesh(new THREE.PlaneGeometry(106, 7.2), avenueMat);
  reginaStrip.rotation.x = -Math.PI / 2;
  reginaStrip.position.set(-47, 0.045, CATANIA_Z.vialeReginaMargherita);
  reginaStrip.receiveShadow = true;
  etneaStaticGroup.add(reginaStrip);

  // Real curved & oblique Catania streets in 1:1 world space (Via Caronda, Via Plebiscito, Via Passo Gravina, Via Giuffrida, Porto SS114)
  const polyRoadMat = solidMat(0x2d323a, 0.94);
  const polyCurbMat = solidMat(0x88847c, 0.88);
  const polyDashMat = solidMat(0xdcd6c6, 0.85);
  for (const poly of STREET_POLYLINES) {
    if (poly.customRender) continue;
    const pts = poly.points;
    const roadW = poly.width;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, z1] = pts[i];
      const [x2, z2] = pts[i + 1];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const segLen = Math.hypot(dx, dz);
      if (segLen < 0.5) continue;
      const mx = (x1 + x2) * 0.5;
      const mz = (z1 + z2) * 0.5;
      const yaw = Math.atan2(dx, dz);

      const segMesh = new THREE.Mesh(new THREE.BoxGeometry(roadW, 0.06, segLen + 0.2), polyRoadMat);
      segMesh.position.set(mx, 0.036, mz);
      segMesh.rotation.y = yaw;
      segMesh.receiveShadow = true;
      worldStaticGroup.add(segMesh);

      for (const side of [-1, 1]) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, segLen + 0.1), polyCurbMat);
        const nx = (dz / segLen) * (roadW * 0.5 + 0.22) * side;
        const nz = (-dx / segLen) * (roadW * 0.5 + 0.22) * side;
        curb.position.set(mx + nx, 0.07, mz + nz);
        curb.rotation.y = yaw;
        curb.receiveShadow = true;
        worldStaticGroup.add(curb);
      }

      const dashStep = 12.0;
      const nDash = Math.floor(segLen / dashStep);
      for (let dIdx = 0; dIdx < nDash; dIdx++) {
        const t = (dIdx + 0.5) / nDash;
        const dash = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.014, 3.2), polyDashMat);
        dash.position.set(x1 + dx * t, 0.072, z1 + dz * t);
        dash.rotation.y = yaw;
        worldStaticGroup.add(dash);
      }
    }
    for (let i = 1; i < pts.length - 1; i++) {
      const [vx, vz] = pts[i];
      const joint = new THREE.Mesh(new THREE.CylinderGeometry(roadW * 0.5, roadW * 0.5, 0.06, 12), polyRoadMat);
      joint.position.set(vx, 0.036, vz);
      joint.receiveShadow = true;
      worldStaticGroup.add(joint);
    }
  }

  // Etnea-local crosswalks at major intersections
  const crossMat = cachedMat('crosswalk_mat', () => new THREE.MeshStandardMaterial({ map: makeCrosswalkTexture(), transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }));
  const inPlaza = (x: number, z: number) => x > PLAZA.x0 - 1 && x < PLAZA.x1 + 1 && z > PLAZA.z0 - 1 && z < PLAZA.z1 + 1;
  for (const n of NS_STREETS) {
    for (const e of EW_STREETS) {
      if (inPlaza(n.x, e.z) || e.z === 18.0) continue;
      const inSpan = (v: number, sp?: Span[]) => !sp || sp.some(([a, b]) => v >= a && v <= b);
      if (!inSpan(e.z, n.spans) || !inSpan(n.x, e.xs)) continue;
      for (const dz of [-e.w / 2 - 2.1, e.w / 2 + 2.1]) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(2.6, n.w - 1.4), 3.4), crossMat);
        m.rotation.x = -Math.PI / 2;
        m.position.set(n.x, 0.065, e.z + dz);
        m.receiveShadow = true; m.castShadow = false; etneaStaticGroup.add(m);
      }
    }
  }

  // —— Etnea Hero Spine blocks (authored in Etnea-local coordinates) ——
  const coreY = sidewalk;
  const lawnTop = sidewalk + 0.018;
  for (const b of BLOCKS) {
    const rng = mulberry32(Math.floor(Math.abs(b.x * 1001 + b.z * 771)) % 99991);
    const eff = effectiveBlockDims(b);
    const bWorld = etneaLocalToWorld(b.x, b.z);
    const isSunkenBasin =
      CUSTOM_PAVED_DUOMO_BLOCKS.has(b.name) ||
      b.name.startsWith('La Pescheria') ||
      b.name.startsWith('Giardino Pacini') ||
      b.name.startsWith('Palazzo dei Chierici (Ala Sud)') ||
      b.name.startsWith('Discesa di Porta Uzeda') ||
      b.name.startsWith('Piazza Alcalà') ||
      b.name === 'Anfiteatro romano' ||
      b.name === 'Giardino Bellini (Villa Bellini)' ||
      b.name === 'Piazza Roma (Ingresso Nord Villa Bellini)';
    const blockCrossedByPolyline =
      b.style !== 'bare' &&
      (rectIntersectsAnyPolyline(bWorld.x, bWorld.z, eff.w, eff.d, 0.4) ||
        rectIntersectsCorsoItaliaCorridor(bWorld.x, bWorld.z, eff.w, eff.d, 0.4));
    const climbLift = sangiulianoClimbOffset(b.x, b.z);
    const blkSidewalkY = coreY + climbLift;
    const isSlab = (b.type === 'plaza' || b.type === 'docks') && !isSunkenBasin;
    const propY = (isSlab ? PAVE_Y : coreY) + climbLift;
    if (isSlab && !blockCrossedByPolyline) {
      const slab = new THREE.Mesh(new RoundedBoxGeometry(eff.w, 0.42, eff.d, 2, 0.12), plazaSlabMat);
      slab.position.set(b.x, 0.21 + climbLift, b.z); slab.receiveShadow = true; etneaStaticGroup.add(slab);
    } else if (!isSunkenBasin && !blockCrossedByPolyline) {
      addSidewalk(etneaStaticGroup, sidewalkMat, b.x, b.z, eff.w, eff.d);
      if (climbLift > 0.05) {
        const raisedWalk = new THREE.Mesh(new THREE.BoxGeometry(eff.w, sidewalk + climbLift, eff.d), sidewalkMat);
        raisedWalk.position.set(b.x, (sidewalk + climbLift) * 0.5, b.z);
        raisedWalk.receiveShadow = true;
        etneaStaticGroup.add(raisedWalk);
      }
    }
    const core = b.w - 5.5;

    if (b.style === 'lots') {
      const inset = 1.8;
      const alongX = b.w >= b.d;
      const len = (alongX ? b.w : b.d) - 2 * inset;
      const dep = (alongX ? b.d : b.w) - 2 * inset;
      const n = Math.max(1, Math.round(len / 12.0));
      const raw = Array.from({ length: n }, () => 0.7 + rng() * 0.6);
      const sum = raw.reduce((a, v) => a + v, 0);
      let cur = -len / 2;
      for (let i = 0; i < n; i++) {
        const lotLen = (raw[i] / sum) * len;
        const c = cur + lotLen / 2; cur += lotLen;
        const w = alongX ? lotLen : dep;
        const d = alongX ? dep : lotLen;
        const px = b.x + (alongX ? c : 0), pz = b.z + (alongX ? 0 : c);
        const pwWorld = etneaLocalToWorld(px, pz);
        if (
          rectIntersectsAnyPolyline(pwWorld.x, pwWorld.z, w, d, 1.4) ||
          rectIntersectsCorsoItaliaCorridor(pwWorld.x, pwWorld.z, w, d, 1.2) ||
          isGenericLotInLandmark(pwWorld.x, pwWorld.z, w, d, 2.0)
        ) continue;
        const lotY = coreY + sangiulianoClimbOffset(px, pz);
        if (blockCrossedByPolyline) addSidewalk(etneaStaticGroup, sidewalkMat, px, pz, w + 1.4, d + 1.4);
        const lot = makeBuilding(rng, w, d, randRange(rng, 10.5, 16.5), Math.floor(rng() * 8), true);
        lot.position.set(px, lotY, pz); etneaStaticGroup.add(lot);
        etneaColliders.push({ minX: px - w / 2, maxX: px + w / 2, minZ: pz - d / 2, maxZ: pz + d / 2 });
      }
    } else if (b.style === 'courtyard') {
      const inset = 1.8, t = 6.2;
      const W = b.w - 2 * inset, D = b.d - 2 * inset;
      const hgt = randRange(rng, 12, 14.5), idx = Math.floor(rng() * 4);
      const wings: [number, number, number, number][] = [
        [0, -(D - t) / 2, W, t], [0, (D - t) / 2, W, t],
        [-(W - t) / 2, 0, t, D - 2 * t], [(W - t) / 2, 0, t, D - 2 * t],
      ];
      for (const [cx, cz, w, d] of wings) {
        const wing = makeBuilding(rng, w, d, hgt, idx, true);
        wing.position.set(b.x + cx, blkSidewalkY, b.z + cz); etneaStaticGroup.add(wing);
        etneaColliders.push({ minX: b.x + cx - w / 2, maxX: b.x + cx + w / 2, minZ: b.z + cz - d / 2, maxZ: b.z + cz + d / 2 });
      }
      const yard = new THREE.Mesh(new THREE.PlaneGeometry(W - 2 * t, D - 2 * t), plazaSlabMat);
      yard.rotation.x = -Math.PI / 2; yard.position.set(b.x, lawnTop + climbLift, b.z); yard.receiveShadow = true; etneaStaticGroup.add(yard);
    } else if (b.style === 'bare' && b.type !== 'park') {
      // Custom hero architecture placed by hand
    } else if (b.type === 'buildings' || b.type === 'historic-buildings') {
      const historic = b.type === 'historic-buildings' || b.z > -1350;
      const inset = 2.4;
      const availW = Math.max(8, b.w - inset * 2);
      const availD = Math.max(8, b.d - inset * 2);
      const colsN = availW >= 78 ? 4 : availW >= 46 ? 3 : availW >= 24 ? 2 : 1;
      const rowsN = availD >= 90 ? 4 : availD >= 58 ? 3 : availD >= 26 ? 2 : 1;
      const gap = 3.2;
      const cellW = (availW - gap * (colsN - 1)) / colsN;
      const cellD = (availD - gap * (rowsN - 1)) / rowsN;
      if (colsN * rowsN > 1) {
        for (let r = 0; r < rowsN; r++) {
          for (let c = 0; c < colsN; c++) {
            const bx = b.x - availW * 0.5 + c * (cellW + gap) + cellW * 0.5;
            const bz = b.z - availD * 0.5 + r * (cellD + gap) + cellD * 0.5;
            const pw = Math.max(7.5, Math.min(22, cellW - randRange(rng, 0.4, 1.8)));
            const pd = Math.max(7.5, Math.min(24, cellD - randRange(rng, 0.4, 1.8)));
            const bwWorld = etneaLocalToWorld(bx, bz);
            if (
              rectIntersectsAnyPolyline(bwWorld.x, bwWorld.z, pw, pd, 1.6) ||
              rectIntersectsCorsoItaliaCorridor(bwWorld.x, bwWorld.z, pw, pd, 1.4) ||
              isGenericLotInLandmark(bwWorld.x, bwWorld.z, pw, pd, 2.0)
            ) continue;
            const hgt = historic ? randRange(rng, 9.5, 16.5) : randRange(rng, 11.5, 22.0);
            const paletteIdx = Math.floor(rng() * 8);
            const bMesh = makeBuilding(rng, pw, pd, hgt, paletteIdx, historic);
            const by = coreY + sangiulianoClimbOffset(bx, bz);
            if (blockCrossedByPolyline) addSidewalk(etneaStaticGroup, sidewalkMat, bx, bz, pw + 1.6, pd + 1.6);
            bMesh.position.set(bx, by, bz);
            etneaStaticGroup.add(bMesh);
            etneaColliders.push({ minX: bx - pw / 2, maxX: bx + pw / 2, minZ: bz - pd / 2, maxZ: bz + pd / 2 });
          }
        }
      } else {
        const w = Math.max(7.5, Math.min(b.w - 4.8, core));
        const d = Math.max(7.5, Math.min(b.d - 4.8, availD));
        if (
          !rectIntersectsAnyPolyline(bWorld.x, bWorld.z, w, d, 1.6) &&
          !rectIntersectsCorsoItaliaCorridor(bWorld.x, bWorld.z, w, d, 1.4) &&
          !isGenericLotInLandmark(bWorld.x, bWorld.z, w, d, 2.0)
        ) {
          const hgt = historic ? randRange(rng, 9.5, 16.5) : randRange(rng, 12, 22);
          const paletteIdx = Math.floor(rng() * 8);
          const bMesh = makeBuilding(rng, w, d, hgt, paletteIdx, historic);
          if (blockCrossedByPolyline) addSidewalk(etneaStaticGroup, sidewalkMat, b.x, b.z, w + 1.6, d + 1.6);
          bMesh.position.set(b.x, coreY + sangiulianoClimbOffset(b.x, b.z), b.z);
          etneaStaticGroup.add(bMesh);
          etneaColliders.push({ minX: b.x - w / 2, maxX: b.x + w / 2, minZ: b.z - d / 2, maxZ: b.z + d / 2 });
        }
      }
    } else if (b.type === 'park') {
      if (b.name !== 'Giardino Bellini (Villa Bellini)') {
        const lawn = new THREE.Mesh(new THREE.PlaneGeometry(b.w - 5.5, b.d - 5.5), lawnMat);
        lawn.rotation.x = -Math.PI / 2; lawn.position.set(b.x, lawnTop, b.z); lawn.receiveShadow = true; etneaStaticGroup.add(lawn);
      }
      if (b.style !== 'bare') {
        const treeCount = b.w > 30 ? 7 : 4;
        for (let t = 0; t < treeCount; t++) {
          const tx = b.x + (rng() - 0.5) * (b.w - 7);
          const tz = b.z + (rng() - 0.5) * (b.d - 7);
          const tree = makeTree(rng);
          tree.position.set(tx, lawnTop, tz); tree.rotation.y = rng() * Math.PI * 2;
          etneaStaticGroup.add(tree); etneaCircles.push({ x: tx, z: tz, r: 0.6 });
        }
        for (let t = 0; t < Math.floor(b.w / 16) + 1; t++) {
          const bench = makeBench();
          bench.position.set(b.x + (rng() - 0.5) * (b.w - 9), lawnTop, b.z + (rng() - 0.5) * (b.d - 9));
          bench.rotation.y = rng() * Math.PI * 2;
          etneaStaticGroup.add(bench);
        }
      }
    } else if (b.type === 'plaza') {
      const nLamps = Math.min(4, Math.floor(b.w / 9) + 1);
      for (let i = 0; i < nLamps; i++) {
        const lamp = makeLamp();
        lamp.position.set(b.x + (rng() - 0.5) * (b.w - 7), propY, b.z + (rng() - 0.5) * (b.d - 7));
        etneaStaticGroup.add(lamp); etneaCircles.push({ x: lamp.position.x, z: lamp.position.z, r: 0.35 });
      }
      if (b.w > 11) {
        const planter = makePlanter(rng);
        planter.position.set(b.x + (rng() - 0.5) * (b.w - 5), propY, b.z + (rng() - 0.5) * (b.d - 4));
        etneaStaticGroup.add(planter); etneaCircles.push({ x: planter.position.x, z: planter.position.z, r: 1.1 });
      }
      if (b.d > 8) {
        const bench = makeBench();
        bench.position.set(b.x + (rng() - 0.5) * (b.w - 7), propY, b.z + (rng() - 0.5) * (b.d - 6));
        bench.rotation.y = rng() * Math.PI * 2;
        etneaStaticGroup.add(bench);
      }
    }

    blocks.push({ ...b });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PIAZZA DEL DUOMO, VIA ETNEA, STESICORO, VILLA BELLINI, SANGIULIANO, BORGO
  // (All built in Etnea-local coordinates inside ETNEA_CORRIDOR_FRAME)
  // ═══════════════════════════════════════════════════════════════════════════
  buildDuomoAndEtneaEnsemble(etneaStaticGroup, etneaColliders, etneaCircles);
  buildPiazzaStesicoroEnsemble(etneaStaticGroup, etneaColliders, etneaCircles);
  blocks.push(PLAZA_BLOCK);
  buildVillaBelliniLandmark(etneaStaticGroup, etneaColliders, etneaCircles, getEtneaLocalGroundHeight);
  buildSalitaSangiuliano(etneaStaticGroup, etneaColliders, etneaCircles, sidewalk);
  buildCataniaNorthLandmarks(etneaStaticGroup, etneaCircles, getEtneaLocalGroundHeight);

  // Transform all Etnea-local colliders & circles into exact 1:1 world-space OrientedAABBs / circles
  for (const box of etneaColliders) {
    colliders.push(transformLocalCollider(box, ETNEA_CORRIDOR_FRAME));
  }
  for (const c of etneaCircles) {
    const w = etneaLocalToWorld(c.x, c.z);
    circles.push({ x: w.x, z: w.z, r: c.r });
  }

  // Viale XX Settembre & Corso Italia (built directly in 1:1 world space)
  const corsoHandle = buildCorsoItaliaCorridor(worldStaticGroup, colliders, circles, sidewalk);

  landmarks.push(
    ...LANDMARKS,
    ...VILLA_BELLINI_LANDMARKS,
    ...CORSO_ITALIA_LANDMARKS,
  );

  // Collect streetlamp positions in world space BEFORE merging static meshes
  const seenLampCells = new Set<string>();
  const lampPoolPositions: StreetlampAnchor[] = [];
  group.updateMatrixWorld(true);
  collectStreetlampPoolPositions([etneaStaticGroup, worldStaticGroup], seenLampCells, lampPoolPositions);

  // Detach etneaStaticGroup briefly so mergeStaticMeshes bakes local matrices without double-rotating ETNEA_CORRIDOR_FRAME
  etneaGroup.remove(etneaStaticGroup);
  mergeStaticMeshes(etneaStaticGroup);
  etneaGroup.add(etneaStaticGroup);
  mergeStaticMeshes(worldStaticGroup);

  // —— Modular Piazza Europa & Complete 1:1 Lungomare di Catania ——
  const lungomareHandle = buildCataniaLungomareEnsemble(colliders, circles, isSoftwareGl);
  group.add(lungomareHandle.group);
  for (const st of [
    { name: LUNGOMARE_STATIONS.sanGiovanniLiCuti.name, lx: 944, lz: LUNGOMARE_STATIONS.sanGiovanniLiCuti.zCenter },
    { name: LUNGOMARE_STATIONS.monumentoCaduti.name, lx: 924, lz: LUNGOMARE_STATIONS.monumentoCaduti.zCenter },
    { name: LUNGOMARE_STATIONS.piazzaNettuno.name, lx: 922, lz: LUNGOMARE_STATIONS.piazzaNettuno.zCenter },
    { name: LUNGOMARE_STATIONS.porticcioloOgnina.name, lx: 956, lz: LUNGOMARE_STATIONS.porticcioloOgnina.zCenter },
  ]) {
    const w = lungomareLocalToWorld(st.lx, st.lz);
    landmarks.push({ name: st.name, x: Math.round(w.x * 10) / 10, z: Math.round(w.z * 10) / 10 });
  }

  // —— Phase 3: Georeferenced Iconic Catania 3D Landmarks (1:1 Pure North) ——
  const landmarksHandle = buildCataniaLandmarks(colliders, circles, isSoftwareGl);
  group.add(landmarksHandle.group);

  // —— Dedicated Modular Stadio Angelo Massimino (Cibali) ——
  const stadioGroup = buildStadioMassiminoModule(colliders, circles, isSoftwareGl);
  group.add(stadioGroup);

  // —— Dedicated Modular Piazza Dante & Monastero dei Benedettini ——
  const benedettiniGroup = buildBenedettiniModule(colliders, circles, isSoftwareGl);
  mergeStaticMeshes(benedettiniGroup);
  group.add(benedettiniGroup);

  // —— Dedicated Modular 4 High-Detail Catania Monument Plazas (Ursino, Teatro Massimo, Porta Garibaldi, Stazione & Ciminiere) ——
  const monumentPlazasHandle = buildCataniaMonumentPlazas(colliders, circles, isSoftwareGl);
  group.add(monumentPlazasHandle.group);

  // —— Modular Quartiere Cibali ——
  const cibaliGroup = buildCibaliModule(colliders, circles, isSoftwareGl);
  group.add(cibaliGroup);
  landmarks.push(
    { name: CIBALI_LANDMARKS.metroCibali.name, x: CIBALI_LANDMARKS.metroCibali.x, z: CIBALI_LANDMARKS.metroCibali.z },
    { name: CIBALI_LANDMARKS.piazzaBonadies.name, x: CIBALI_LANDMARKS.piazzaBonadies.x, z: CIBALI_LANDMARKS.piazzaBonadies.z },
  );

  // —— Modular Full-City Catania Stradario (1:1 Pure Geographic North) ——
  group.add(buildPlebiscitoModule(isSoftwareGl));
  group.add(buildPortoSudModule(isSoftwareGl));
  group.add(buildOvestNesimaModule(isSoftwareGl));
  group.add(buildBorgoNordModule(isSoftwareGl));
  group.add(buildEstPicanelloModule(isSoftwareGl));

  landmarks.push(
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

  // —— Modular Catania Urban Expansion (Basolato Roads/Sidewalks + Baroque Curtain Palazzi + Instanced Street Props & Trees) ——
  const urbanRoadsHandle = buildCataniaSidewalksAndRoads(isSoftwareGl);
  group.add(urbanRoadsHandle.group);

  const urbanBuildingsHandle = buildCataniaProceduralBuildings(colliders, isSoftwareGl);
  group.add(urbanBuildingsHandle.group);

  const urbanPropsHandle = buildCataniaStreetProps(circles, getGroundHeight, isSoftwareGl);
  group.add(urbanPropsHandle.group);

  // Collect streetlamp positions from modular landmark/district ensembles & build single InstancedMesh decals
  collectStreetlampPoolPositions(
    [
      lungomareHandle.group,
      landmarksHandle.group,
      stadioGroup,
      benedettiniGroup,
      monumentPlazasHandle.group,
      cibaliGroup,
      urbanPropsHandle.group,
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

  // —— Helper to transform Etnea-local and Lungomare-local parked cars cleanly into 1:1 world space ——
  const etneaCar = (lx: number, lz: number, localHeading: number, type: CarType): CarSpawn => {
    const w = etneaLocalToWorld(lx, lz);
    return { x: w.x, z: w.z, heading: localHeading + ETNEA_CORRIDOR_FRAME.yaw, type };
  };
  const coastCar = (lx: number, lz: number, localHeading: number, type: CarType): CarSpawn => {
    const w = lungomareLocalToWorld(lx, lz);
    return { x: w.x, z: w.z, heading: localHeading + LUNGOMARE_FRAME.yaw, type };
  };

  // —— parked vehicles (ZERO trucks in historic center; heavy freight trucks strictly at Zona Porto & Circonvallazione) ——
  const parkedCars: CarSpawn[] = [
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
    // Corso Sicilia AMTS bus at the bus stop & taxi along the south curb
    etneaCar(54.0, STESICORO_Z - 3.6, Math.PI / 2, 'bus'),
    etneaCar(84.0, STESICORO_Z + 3.4, -Math.PI / 2, 'van'),
    etneaCar(65.5, STESICORO_Z + 3.6, -Math.PI / 2, 'taxi'),
    etneaCar(42.0, STESICORO_Z + 3.5, -Math.PI / 2, 'scooter'),
    // Villa Bellini / Via Sant'Euplio underpass & Piazza Roma AMTS bus stop
    etneaCar(-16.6, CATANIA_Z.villaBelliniCenter + 40.0, Math.PI, 'taxi'),
    etneaCar(-21.5, CATANIA_Z.vialeReginaMargherita - 1.6, -Math.PI / 2, 'bus'),
    etneaCar(-45.5, CATANIA_Z.vialeReginaMargherita + 1.4, Math.PI / 2, 'sedan'),
    etneaCar(-28.0, CATANIA_Z.vialeReginaMargherita + 1.4, Math.PI / 2, 'scooter'),
    // Piazza Cavour (Il Borgo) AMTS bus & Circonvallazione peripheral freight truck
    etneaCar(-14.0, CATANIA_Z.piazzaCavourBorgo + 2.5, Math.PI / 2, 'bus'),
    etneaCar(55.0, CATANIA_Z.circonvallazione + 3.0, -Math.PI / 2, 'truck'),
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
    coastCar(941.0, LUNGOMARE_STATIONS.sanGiovanniLiCuti.zCenter + 8, 0, 'scooter'),
    coastCar(941.0, LUNGOMARE_STATIONS.sanGiovanniLiCuti.zCenter + 14, 0, 'motorcycle'),
    coastCar(941.0, LUNGOMARE_STATIONS.piazzaNettuno.zCenter - 10, Math.PI, 'bus'),
    coastCar(941.0, LUNGOMARE_STATIONS.piazzaNettuno.zCenter + 16, 0, 'scooter'),
    coastCar(941.5, LUNGOMARE_STATIONS.porticcioloOgnina.zCenter + 22, 0, 'sedan'),
    // Quartiere Cibali & Stadio Angelo Massimino parked fleet
    ...CIBALI_PARKED_VEHICLES,
  ];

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
    ...urbanPropsHandle.lampMats,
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
      ...urbanBuildingsHandle.facadeMats,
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
let _locGrid: CityBlock[][] | null = null;

function inStreetSpan(v: number, spans?: Span[]): boolean {
  if (!spans) return true;
  for (let i = 0; i < spans.length; i++) {
    if (v >= spans[i][0] && v <= spans[i][1]) return true;
  }
  return false;
}

/**
 * Pure resolver returning the current Catania square, monument, street, or neighborhood
 * for the player's (or vehicle's) 1:1 Pure North world position (x, z).
 */
export function getLocationName(x: number, z: number, currentY?: number): string {
  // 1. High-precision 1:1 Hero Corridors & Monument Plazas
  const deName = duomoEtneaLocationName(x, z);
  if (deName) return deName;
  const stName = stesicoroLocationName(x, z);
  if (stName) return stName;
  const vbName = villaBelliniLocationName(x, z, currentY);
  if (vbName) return vbName;
  const lmName = lungomareLocationName(x, z);
  if (lmName) return lmName;
  const stadioName = stadioLocationName(x, z);
  if (stadioName) return stadioName;
  const benedettiniName = benedettiniLocationName(x, z);
  if (benedettiniName) return benedettiniName;
  const monumentName = monumentsLocationName(x, z);
  if (monumentName) return monumentName;
  const cibaliName = cibaliLocationName(x, z);
  if (cibaliName) return cibaliName;
  const ciName = corsoItaliaLocationName(x, z);
  if (ciName) return ciName;
  const plebName = plebiscitoLocationName(x, z);
  if (plebName) return plebName;
  const portoName = portoSudLocationName(x, z);
  if (portoName) return portoName;
  const ovestName = ovestNesimaLocationName(x, z);
  if (ovestName) return ovestName;
  const borgoName = borgoNordLocationName(x, z);
  if (borgoName) return borgoName;
  const estName = estPicanelloLocationName(x, z);
  if (estName) return estName;

  // Etnea-local check for Salita di Via Antonino di Sangiuliano, local streets & blocks
  const et = etneaWorldToLocal(x, z);
  if (Math.abs(et.z - SANGIULIANO_Z) <= 5.5) {
    if (et.x < SANGIULIANO_START_X && et.x >= -100) return 'Salita di Via Antonino di Sangiuliano';
    if (et.x >= SANGIULIANO_START_X && et.x <= 100) return 'Via Sangiuliano (Quattro Canti)';
  }

  // 1b. Curved & oblique primary streets (world space)
  const polyName = polylineLocationName(x, z, 2.2);
  if (polyName) return polyName;

  // 2. Named Etnea-local North-South & East-West streets
  const margin = 2.0;
  for (let i = 0; i < NS_STREETS.length; i++) {
    const s = NS_STREETS[i];
    if (Math.abs(et.x - s.x) <= s.w / 2 + margin && inStreetSpan(et.z, s.spans)) {
      return s.name;
    }
  }
  for (let i = 0; i < EW_STREETS.length; i++) {
    const s = EW_STREETS[i];
    if (Math.abs(et.z - s.z) <= s.w / 2 + margin && inStreetSpan(et.x, s.xs)) {
      return s.name;
    }
  }

  // 3. Etnea-local sector blocks
  if (!_locGrid) _locGrid = createBlockGrid(BLOCKS);
  const gx = Math.floor((et.x - ETNEA_LOCAL_BOUNDS.xMin) / GRID_CELL);
  const gz = Math.floor((et.z - ETNEA_LOCAL_BOUNDS.zMin) / GRID_CELL);
  if (gx >= 0 && gx < GRID_COLS && gz >= 0 && gz < GRID_ROWS) {
    const cell = _locGrid[gz * GRID_COLS + gx];
    for (let i = 0; i < cell.length; i++) {
      const b = cell[i];
      if (
        et.x >= b.x - b.w / 2 - 1.0 && et.x <= b.x + b.w / 2 + 1.0 &&
        et.z >= b.z - b.d / 2 - 1.0 && et.z <= b.z + b.d / 2 + 1.0
      ) {
        return b.name;
      }
    }
  }

  // 3b. Full-city OSM Catania toponymy
  if (_activeOsmStreamer) {
    const osmName = _activeOsmStreamer.getCataniaDistrictName(x, z);
    if (osmName) return osmName;
  }

  // 4. Nearest landmark fallback
  let best = 'Catania';
  let bestD2 = Infinity;
  for (let i = 0; i < LANDMARKS.length; i++) {
    const l = LANDMARKS[i];
    const d2 = (x - l.x) * (x - l.x) + (z - l.z) * (z - l.z);
    if (d2 < bestD2) {
      bestD2 = d2;
      best = l.name;
    }
  }
  return best;
}

/**
 * Returns the exact visual ground elevation (Y) at 1:1 Pure North world coordinates (x, z).
 */
export function getGroundHeight(x: number, z: number, currentY?: number): number {
  const deY = duomoEtneaGroundHeight(x, z, sidewalk);
  if (deY !== null) return deY;
  const stY = stesicoroGroundHeight(x, z, sidewalk);
  if (stY !== null) return stY;
  const vbY = villaBelliniGroundHeight(x, z, sidewalk, currentY);
  if (vbY !== null) return vbY;
  const lmY = lungomareGroundHeight(x, z, sidewalk);
  if (lmY !== null) return lmY;
  const stadioY = stadioGroundHeight(x, z, sidewalk);
  if (stadioY !== null) return stadioY;
  const benedettiniY = benedettiniGroundHeight(x, z, sidewalk);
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

  const et = etneaWorldToLocal(x, z);
  const climb = sangiulianoClimbOffset(et.x, et.z);

  // Salita di Via Sangiuliano carriageway strip takes precedence over surrounding block gaps
  if (et.x < SANGIULIANO_START_X && et.x >= -100 && Math.abs(et.z - SANGIULIANO_Z) <= 3.7) {
    return 0.052 + climb;
  }

  // Curved/angled polyline street roadways sit cleanly at asphalt elevation (0.066)
  if (isPointOnPolylineRoad(x, z, 0.25)) {
    return 0.066 + climb;
  }

  // Etnea-local Hero Spine blocks
  if (!_heightGrid) _heightGrid = createBlockGrid(BLOCKS);
  const gx = Math.floor((et.x - ETNEA_LOCAL_BOUNDS.xMin) / GRID_CELL);
  const gz = Math.floor((et.z - ETNEA_LOCAL_BOUNDS.zMin) / GRID_CELL);
  if (gx >= 0 && gx < GRID_COLS && gz >= 0 && gz < GRID_ROWS) {
    const cell = _heightGrid[gz * GRID_COLS + gx];
    for (let i = 0; i < cell.length; i++) {
      const b = cell[i];
      const eff = effectiveBlockDims(b);
      if (
        et.x >= b.x - eff.w / 2 && et.x <= b.x + eff.w / 2 &&
        et.z >= b.z - eff.d / 2 && et.z <= b.z + eff.d / 2
      ) {
        if (b.type === 'plaza' || b.type === 'docks') return PAVE_Y + climb;
        if (b.type === 'park') {
          if (Math.abs(et.x - b.x) <= (b.w - 5.5) / 2 && Math.abs(et.z - b.z) <= (b.d - 5.5) / 2) {
            return sidewalk + 0.018 + climb;
          }
        } else if (b.style === 'courtyard') {
          if (Math.abs(et.x - b.x) <= (b.w - 16) / 2 && Math.abs(et.z - b.z) <= (b.d - 16) / 2) {
            return sidewalk + 0.018 + climb;
          }
        }
        return sidewalk + climb;
      }
    }
  }

  // Etnea-local avenue asphalt strips slightly above base asphalt
  if (Math.abs(et.x) <= 6.25 && et.z <= -59.5 && et.z >= CATANIA_Z.circonvallazione - 10) return 0.045;
  if (
    Math.abs(et.x - VILLA_BELLINI_LAYOUT.santEuplio.x) <= VILLA_BELLINI_LAYOUT.santEuplio.w * 0.5 &&
    et.z >= VILLA_BELLINI_LAYOUT.santEuplio.spanMinZ &&
    et.z <= VILLA_BELLINI_LAYOUT.santEuplio.spanMaxZ
  ) {
    return 0.045;
  }
  if (Math.abs(et.z - CATANIA_Z.vialeReginaMargherita) <= 3.6 && et.x >= -100 && et.x <= 6) return 0.045;
  if (Math.abs(et.z - SANGIULIANO_Z) <= 4.75 && Math.abs(et.x) <= 100) return 0.045 + climb;
  if (Math.abs(et.z - STESICORO_Z) <= 6.75 && et.x >= 38 && et.x <= 100) return 0.045;
  if (Math.abs(et.z - CATANIA_Z.circonvallazione) <= 6.75 && Math.abs(et.x) <= 100) return 0.045;

  // Outside Etnea Hero Spine: defer to OSM Catania road/ground height if active
  if (_activeOsmStreamer) {
    const osmY = _activeOsmStreamer.getOsmGroundHeight(x, z);
    if (osmY !== 0.02) return osmY;
  }
  return 0.02 + climb;
}