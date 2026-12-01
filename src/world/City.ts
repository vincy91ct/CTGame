import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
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
  PAVE_Y,
  PLAZA,
  VIA_ETNEA_HALF_W,
  duomoEtneaGroundHeight,
  duomoEtneaLocationName,
} from './duomoEtneaLayout';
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
  TEATRO_MASSIMO_NS_STREETS,
  TEATRO_MASSIMO_EW_STREETS,
  TEATRO_MASSIMO_BLOCKS,
  TEATRO_MASSIMO_LANDMARKS,
  buildTeatroMassimoLandmarks,
} from './sectors/teatroMassimoCivita';
import {
  CASTELLO_URSINO_NS_STREETS,
  CASTELLO_URSINO_EW_STREETS,
  CASTELLO_URSINO_BLOCKS,
  CASTELLO_URSINO_LANDMARKS,
} from './sectors/castelloUrsino';
import {
  BENEDETTINI_NS_STREETS,
  BENEDETTINI_EW_STREETS,
  BENEDETTINI_BLOCKS,
  BENEDETTINI_LANDMARKS,
} from './sectors/benedettiniCrociferi';
import {
  PIAZZA_EUROPA_NS_STREETS,
  PIAZZA_EUROPA_EW_STREETS,
  PIAZZA_EUROPA_BLOCKS,
  PIAZZA_EUROPA_LANDMARKS,
} from './sectors/piazzaEuropa';
import {
  CORSO_ANGLE_RAD,
  CORSO_FULL_CORRIDOR_POINTS,
  CORSO_ITALIA_LANDMARKS,
  CORSO_METRICS,
  CORSO_PLAZAS,
  corsoItaliaGroundHeight,
  corsoItaliaLocationName,
  corsoPoint,
  isPointOnCorsoItaliaRoad,
  rectIntersectsCorsoItaliaCorridor,
} from './corsoItaliaLayout';
import { buildCorsoItaliaCorridor } from './corsoItalia';
import { isGenericLotInLandmark, LANDMARK_ZONES } from './cataniaMasks';
import { buildCataniaLandmarks } from './cataniaLandmarks';
import { buildCataniaEtnaBackdrop } from './cataniaEtnaBackdrop';
import { OsmCataniaStreamer } from './osmCataniaStreamer';
import {
  buildCataniaLungomareEnsemble,
  lungomareGroundHeight,
  lungomareLocationName,
  LUNGOMARE_STATIONS,
} from './lungomare/index';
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

export interface AABB { minX: number; maxX: number; minZ: number; maxZ: number }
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
  streamer?: OsmCataniaStreamer;
  baseColliderCount: number;
  updateDynamic?: (dt: number, elapsed: number, dayFactor: number, focusX: number, focusZ: number, playerX: number, playerZ: number) => void;
}

/** Active runtime OSM streamer reference (null in headless Node unit tests). */
let _activeOsmStreamer: OsmCataniaStreamer | null = null;

/* Catania — calibrated ~1:2 reconstruction faithful to real Via Etnea proportions
 * from Piazza del Duomo (z = -31.125) to Il Borgo / Piazza Cavour (z = -1000) & Circonvallazione (-1245).
 * North = -z. East = +x.
 */
type Span = [number, number];
const southOfEtnea: Span[] = [[-2.75, 1000]];

const NS_STREETS: { x: number; w: number; name: string; spans?: Span[] }[] = [
  { x: -37, w: 4.5, name: 'Via San Calogero Est', spans: southOfEtnea },
  { x: -19, w: 4.5, name: 'Via Gisira', spans: [[21.75, 1000]] },
  { x: 0, w: VIA_ETNEA_HALF_W * 2, name: 'Via Etnea', spans: [[-1250, -59.5]] },
  { x: 0, w: VIA_ETNEA_HALF_W * 2, name: 'Via Porticello (Porto)', spans: [[21.75, 130]] },
  { x: 19, w: 4.5, name: 'Via Maria Callas', spans: [[68.5, 1000]] },
  { x: 36, w: 4.5, name: 'Via Ventimiglia', spans: [[68.5, 1000]] },
  ...DUOMO_ETNEA_NS_STREETS,
  ...VILLA_BELLINI_NS_STREETS,
  ...TEATRO_MASSIMO_NS_STREETS,
  ...CASTELLO_URSINO_NS_STREETS,
  ...BENEDETTINI_NS_STREETS,
  ...PIAZZA_EUROPA_NS_STREETS,
  ...CATANIA_NORTH_NS_STREETS,
];
const EW_STREETS: { z: number; w: number; name: string; xs?: Span[] }[] = [
  { z: 0, w: 5.5, name: 'Via Giuseppe Garibaldi', xs: [[-210, -36]] },
  { z: 0, w: 5.5, name: 'Via Cardinale Dusmet Est', xs: [[37.5, 465]] },
  { z: 17, w: 5.5, name: 'Via Garibaldi Sud / San Cristoforo', xs: [[-210, -100]] },
  { z: 18.0, w: 7.5, name: 'Via Cardinale Giuseppe Benedetto Dusmet', xs: [[-100, 115]] },
  { z: 17, w: 5.5, name: 'Via Cardinale Dusmet (Porto Est)', xs: [[115, 465]] },
  { z: 45, w: 4.5, name: 'Via Belfiore / Via San Calogero', xs: [[-210, 2.2], [36.2, 465]] },
  { z: SANGIULIANO_Z, w: 7, name: 'Via Sangiuliano (Quattro Canti)', xs: [[-162, 165]] },
  ...DUOMO_ETNEA_EW_STREETS,
  { z: CATANIA_Z.viaPrefettura, w: 6.0, name: 'Via Prefettura / Via Penninello', xs: [[-100, 100]] },
  { z: CATANIA_Z.viaMinoriti, w: 6.5, name: 'Via Minoriti / Via Coppola', xs: [[-100, 100]] },
  { z: STESICORO_Z, w: 11, name: 'Corso Sicilia', xs: [[38, 170]] },
  ...VILLA_BELLINI_EW_STREETS,
  ...TEATRO_MASSIMO_EW_STREETS,
  ...CASTELLO_URSINO_EW_STREETS,
  ...BENEDETTINI_EW_STREETS,
  ...PIAZZA_EUROPA_EW_STREETS,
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

/** square fortress — Castello Ursino */
function makeCastle() {
  const g = new THREE.Group();
  const stone = solidMat(0x9d8d72, 0.82);
  const dark = solidMat(0x7a6c56, 0.86);
  const capMat = solidMat(0x8a5a2b, 0.7);
  const winMat = solidMat(0x24303a, 0.3, 0.3);
  const body = new THREE.Mesh(new RoundedBoxGeometry(11.4, 6.6, 10.2, 2, 0.5), stone);
  body.position.y = 3.3; body.castShadow = true; body.receiveShadow = true; g.add(body);
  for (const [tx, tz] of [[-5.3, -4.6], [5.3, -4.6], [-5.3, 4.6], [5.3, 4.6]]) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.95, 7.6, 12), dark);
    tower.position.set(tx, 3.8, tz); tower.castShadow = true; tower.receiveShadow = true; g.add(tower);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.1, 2.2, 12), capMat);
    cap.position.set(tx, 8.55, tz); cap.castShadow = true; g.add(cap);
  }
  const roof = new THREE.Mesh(new RoundedBoxGeometry(12.2, 1.1, 11.0, 2, 0.4), dark);
  roof.position.y = 7.0; roof.castShadow = true; roof.receiveShadow = true; g.add(roof);
  for (const sx of [-2.9, 0, 2.9]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.0, 0.28), winMat);
    win.position.set(sx, 4.2, -5.14); g.add(win);
  }
  return g;
}

/** monastery — Benedettini monumental courtyard facade + dome + campanile */
function makeMonastery() {
  const g = new THREE.Group();
  const stone = solidMat(0xd6c7a8, 0.8);
  const trim = solidMat(0xe6dcc4, 0.78);
  const lava = solidMat(0x36353a, 0.92);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(24.4, 2.2, 12.2), lava);
  plinth.position.y = 1.1; plinth.castShadow = true; plinth.receiveShadow = true; g.add(plinth);
  const hall = new THREE.Mesh(new RoundedBoxGeometry(24.0, 9.6, 12.0, 2, 0.35), stone);
  hall.position.y = 4.8; hall.castShadow = true; hall.receiveShadow = true; g.add(hall);
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(24.8, 0.55, 12.8), trim);
  cornice.position.y = 9.75; cornice.castShadow = true; g.add(cornice);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(3.4, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), solidMat(0x6f9c8e, 0.4, 0.3));
  dome.position.set(0, 10.0, 0); dome.castShadow = true; g.add(dome);
  const crux = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.3, 6), solidMat(0xe8d9a0, 0.4, 0.5));
  crux.position.y = 13.8; g.add(crux);
  const campanile = new THREE.Mesh(new RoundedBoxGeometry(2.8, 13.5, 2.8, 2, 0.2), solidMat(0xb8a585, 0.8));
  campanile.position.set(9.2, 6.75, 3.2); campanile.castShadow = true; campanile.receiveShadow = true; g.add(campanile);
  const campanileCap = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.4, 4), solidMat(0x8a5a2b, 0.7));
  campanileCap.position.set(9.2, 14.7, 3.2); campanileCap.castShadow = true; g.add(campanileCap);
  const winMat = solidMat(0x283542, 0.35, 0.25);
  for (let i = 0; i < 7; i++) {
    const wx = -9.0 + i * 3.0;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.7, 3.0, 0.22), trim);
    frame.position.set(wx, 5.4, 6.02); g.add(frame);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.5, 0.28), winMat);
    pane.position.set(wx, 5.4, 6.06); g.add(pane);
  }
  return g;
}

/** Teatro Massimo */
function makeTheatre() {
  const g = new THREE.Group();
  const stone = solidMat(0xd9caae, 0.76);
  const body = new THREE.Mesh(new RoundedBoxGeometry(15.8, 7.4, 8.2, 2, 0.4), stone);
  body.position.y = 3.7; body.castShadow = true; body.receiveShadow = true; g.add(body);
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.45, 8.6), solidMat(0xc2b191, 0.8));
  cornice.position.set(0, 7.55, 0); cornice.castShadow = true; g.add(cornice);
  triPrism(g, solidMat(0xc2b191, 0.8), 10.6, 2.1, 1.2, 0, 7.75, 3.55);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.4, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), solidMat(0x5fa08a, 0.5, 0.35));
  dome.position.set(0, 7.75, -0.4); dome.castShadow = true; g.add(dome);
  const winMat = solidMat(0x2b2f3a, 0.3, 0.3);
  for (let i = 0; i < 7; i++) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.0, 0.26), winMat);
    win.position.set(-6.3 + i * 2.1, 3.3, 4.12); g.add(win);
  }
  const door = new THREE.Mesh(new RoundedBoxGeometry(2.1, 3.4, 0.5, 2, 0.12), solidMat(0x6f4630, 0.62, 0.25));
  door.position.set(0, 1.7, 4.2); door.castShadow = true; g.add(door);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.4, 6), solidMat(0x34383f, 0.5));
  pole.position.set(0, 10.7, 3.55); g.add(pole);
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 0.06), solidMat(0xb03a2e, 0.5, 0, { side: THREE.DoubleSide }));
  cloth.position.set(0.78, 11.5, 3.55); g.add(cloth);
  return g;
}

const _containerBoxGeo = new RoundedBoxGeometry(2.6, 1.6, 6.4, 2, 0.1);
const _containerRibGeo = new THREE.BoxGeometry(2.66, 1.56, 0.18);

/** port container stack */
function makeContainer(color: number) {
  const g = new THREE.Group();
  const box = new THREE.Mesh(_containerBoxGeo, solidMat(color, 0.6, 0.15));
  box.position.y = 0.8; box.castShadow = true; box.receiveShadow = true; g.add(box);
  const ribColor = new THREE.Color(color).multiplyScalar(0.82).getHex();
  const ribMat = solidMat(ribColor, 0.55, 0.2);
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(_containerRibGeo, ribMat);
    rib.position.set(0, 0.8, -2.6 + i * 1.75); g.add(rib);
  }
  return g;
}

/** port gantry crane */
function makeCrane() {
  const g = new THREE.Group();
  const steel = solidMat(0xcf7a2e, 0.5, 0.35);
  for (const dz of [-2.3, 2.3]) {
    for (const dx of [-2.4, 2.4]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 9.4, 0.8), steel);
      pillar.position.set(dx, 4.7, dz); pillar.castShadow = true; g.add(pillar);
    }
  }
  for (const dx of [-2.4, 2.4]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 5.4), steel);
    rail.position.set(dx, 9.5, 0); rail.castShadow = true; g.add(rail);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(7.6, 1.0, 0.9), steel);
  beam.position.set(0, 10.0, 0); beam.castShadow = true; g.add(beam);
  const cab = new THREE.Mesh(new RoundedBoxGeometry(1.9, 1.9, 1.6, 2, 0.16), solidMat(0xd8d3c8, 0.5));
  cab.position.set(2.4, 8.2, 0); cab.castShadow = true; g.add(cab);
  const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.6, 6), solidMat(0x34383f, 0.4));
  hook.position.set(0, 8.2, 0); g.add(hook);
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

  // ————— South of Piazza del Duomo (Via Garibaldi / La Pescheria → Porto) —————
  { x: -69.6, z: +8.5, w: 60.75, d: 11.5, type: 'buildings', name: 'Borgo San Mauro' },
  { x: -28, z: +8.5, w: 13.5, d: 11.5, type: 'plaza', style: 'bare', name: 'Palazzo San Demetrio (Angolo Via Garibaldi)' },
  { x: -10.6, z: +8.5, w: 12.25, d: 11.5, type: 'plaza', style: 'bare', name: 'La Pescheria (Piazza Alonzo di Benedetto)' },
  { x: +10.6, z: +8.5, w: 12.25, d: 11.5, type: 'plaza', style: 'bare', name: 'Palazzo dei Chierici (Ala Sud)' },
  { x: +27.6, z: +8.5, w: 12.5, d: 11.5, type: 'plaza', style: 'bare', name: 'Discesa di Porta Uzeda' },
  { x: +69.1, z: +8.5, w: 61.75, d: 11.5, type: 'buildings', name: 'Centro storico est' },

  { x: -69.6, z: +32.25, w: 60.75, d: 21, type: 'buildings', name: 'Borgo Roma Sud' },
  { x: -28, z: +32.25, w: 13.5, d: 21, type: 'historic-buildings', name: 'Via Crociferi Sud' },
  { x: -10.6, z: +32.25, w: 12.25, d: 21, type: 'castle', name: 'Castello Ursino' },
  { x: +10.6, z: +32.25, w: 12.25, d: 21, type: 'plaza', style: 'bare', name: 'Giardino Pacini' },
  { x: +27.6, z: +32.25, w: 12.5, d: 21, type: 'plaza', style: 'bare', name: 'Giardino Pacini (Archi della Marina)' },
  { x: +69.1, z: +32.25, w: 61.75, d: 21, type: 'buildings', name: 'Contrada' },

  { x: -69.6, z: +86.1, w: 60.75, d: 77.75, type: 'buildings', name: 'Civita sud' },
  { x: -28, z: +86.1, w: 13.5, d: 77.75, type: 'buildings', name: 'Villa Artigiana' },
  { x: -10.6, z: +86.1, w: 12.25, d: 77.75, type: 'docks', name: 'Porto di Catania Sud' },
  { x: +10.6, z: +57.875, w: 12.25, d: 21.25, type: 'plaza', style: 'bare', name: 'Piazza Alcalà (Piazza Paolo Borsellino)' },
  { x: +27.6, z: +57.875, w: 12.5, d: 21.25, type: 'plaza', style: 'bare', name: 'Piazza Alcalà Est' },
  { x: +10.6, z: +98.5, w: 12.25, d: 53.0, type: 'docks', name: 'Porto di Catania Est' },
  { x: +27.6, z: +98.5, w: 12.5, d: 53.0, type: 'docks', name: 'Porto Sud' },
  { x: +69.1, z: +86.1, w: 61.75, d: 77.75, type: 'docks', name: 'Porto di Catania' },

  // ————— Via Etnea: Quattro Canti (Via Sangiuliano, z = -285) → Piazza Stesicoro (z = -425) —————
  // Band QC-1: z ∈ [-324.5, -288.5], cz = -306.5, d = 36.0
  { x: -67, z: -306.5, w: 66, d: 36.0, type: 'buildings', name: 'Quattro Canti ovest' },
  { x: -19.75, z: -306.5, w: 28.5, d: 36.0, type: 'historic-buildings', style: 'lots', name: 'Quattro Canti nord-ovest' },
  { x: 19.75, z: -306.5, w: 28.5, d: 36.0, type: 'historic-buildings', style: 'lots', name: 'Quattro Canti nord-est' },
  { x: 67, z: -306.5, w: 66, d: 36.0, type: 'buildings', name: 'Quattro Canti est' },
  // Band QC-2: z ∈ [-374.75, -330.5], cz = -352.625, d = 44.25
  { x: -67, z: -352.625, w: 66, d: 44.25, type: 'buildings', name: 'Via Prefettura / Via Etnea Ovest' },
  { x: -19.75, z: -352.625, w: 28.5, d: 44.25, type: 'historic-buildings', style: 'lots', name: 'Via Etnea · Palazzo Minoriti Ovest' },
  { x: 19.75, z: -352.625, w: 28.5, d: 44.25, type: 'historic-buildings', style: 'lots', name: 'Via Etnea · Palazzo Minoriti Est' },
  { x: 67, z: -352.625, w: 66, d: 44.25, type: 'buildings', name: 'Via Minoriti / Via Etnea Est' },
  // Band QC-3: z ∈ [-402.0, -381.25], cz = -391.625, d = 20.75 (McDonald's / ex Cinema Olympia + approach to Stesicoro)
  { x: -67, z: -391.625, w: 66, d: 20.75, type: 'buildings', name: 'Via Etnea ovest (approccio Stesicoro)' },
  { x: -19.75, z: -391.625, w: 28.5, d: 20.75, type: 'historic-buildings', style: 'lots', name: 'Via Etnea tratto nord ovest' },
  { x: 19.75, z: -391.625, w: 28.5, d: 20.75, type: 'plaza', style: 'bare', name: "McDonald's · Piazza Stesicoro (ex Cinema Olympia)" },
  { x: 67, z: -391.625, w: 66, d: 20.75, type: 'buildings', name: 'Via Etnea est (approccio Stesicoro)' },
  // Piazza Stesicoro (z = -425.0, d = 46.0 -> [-448.0, -402.0]) — Catania Vecchia amphitheatre, Bellini monument, Metro FCE, Fera 'o Luni & Corso Sicilia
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
  // North side of Piazza Stesicoro (z = -459.5, d = 23.0 -> [-471.0, -448.0]) — Palazzo del Toscano & Via Etnea towards Villa Bellini
  { x: 21.75, z: STESICORO_Z - 34.5, w: 32.5, d: 23, type: 'historic-buildings', style: 'bare', name: 'Palazzo Paternò del Toscano' },
  { x: 69, z: STESICORO_Z - 34.5, w: 62, d: 23, type: 'historic-buildings', style: 'lots', name: 'Via Etnea nord est' },
  { x: -10.0, z: STESICORO_Z - 34.5, w: 9.0, d: 23, type: 'historic-buildings', style: 'lots', name: "Via Etnea / Via Sant'Euplio Sud" },
  { x: -47.75, z: STESICORO_Z - 34.5, w: 50.5, d: 23, type: 'historic-buildings', style: 'lots', name: "Via Pacini / Via Sant'Euplio" },
  { x: -89.5, z: STESICORO_Z - 34.5, w: 21.0, d: 23, type: 'buildings', name: 'Montevergine / Via Tomaselli Sud' },
  ...VILLA_BELLINI_BLOCKS,
  ...TEATRO_MASSIMO_BLOCKS,
  ...CASTELLO_URSINO_BLOCKS,
  ...BENEDETTINI_BLOCKS,
  ...PIAZZA_EUROPA_BLOCKS,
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

const LANDMARKS: City['landmarks'] = [
  ...DUOMO_ETNEA_LANDMARKS,
  { name: 'Monastero dei Benedettini', x: -130.0, z: -129.5 },
  { name: 'Castello Ursino', x: -10.6, z: 35.75 },
  { name: 'La Pescheria (Piazza Alonzo di Benedetto)', x: -10.6, z: 8.5 },
  { name: 'Porto di Catania', x: 85, z: 86 },
  { name: 'Quattro Canti', x: 0, z: SANGIULIANO_Z },
  ...STESICORO_LANDMARKS,
  ...CATANIA_NORTH_LANDMARKS,
];

function makeSkyline(group: THREE.Group) {
  // Mount Etna — iconic multi-layered snow-capped volcanic massif crowning the calibrated ~1.2 km Via Etnea vista
  const etnaGroup = new THREE.Group();
  const etnaZ = -1960;
  const etnaX = -12;
  const S = 1.38;

  const noFogMat = (color: number, roughness = 0.94, opacity = 1) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness,
      fog: false,
      ...(opacity < 1 ? { transparent: true, opacity } : {}),
    });

  // Broad lower basaltic shield & flanks
  const shield = new THREE.Mesh(new THREE.ConeGeometry(340 * S, 178 * S, 28), noFogMat(0x4c4a5d, 0.96));
  shield.position.set(etnaX, 78 * S, etnaZ);
  etnaGroup.add(shield);

  // Eastern ridge (Valle del Bove shoulder) & western flank
  const eastShoulder = new THREE.Mesh(new THREE.ConeGeometry(220 * S, 140 * S, 20), noFogMat(0x575468, 0.95));
  eastShoulder.position.set(etnaX + 185 * S, 58 * S, etnaZ + 55 * S);
  etnaGroup.add(eastShoulder);

  const westShoulder = new THREE.Mesh(new THREE.ConeGeometry(195 * S, 128 * S, 20), noFogMat(0x494758, 0.96));
  westShoulder.position.set(etnaX - 175 * S, 54 * S, etnaZ + 40 * S);
  etnaGroup.add(westShoulder);

  // Lateral volcanic cones (Monti Silvestri / Sapienza)
  const silvestriA = new THREE.Mesh(new THREE.ConeGeometry(72 * S, 64 * S, 14), noFogMat(0x5d5360, 0.95));
  silvestriA.position.set(etnaX + 86 * S, 62 * S, etnaZ + 175 * S);
  etnaGroup.add(silvestriA);

  const silvestriB = new THREE.Mesh(new THREE.ConeGeometry(54 * S, 48 * S, 14), noFogMat(0x665a67, 0.95));
  silvestriB.position.set(etnaX - 96 * S, 55 * S, etnaZ + 185 * S);
  etnaGroup.add(silvestriB);

  // Upper volcanic cone & sunlit snow-capped summit ("Etna Nevoso")
  const upperLava = new THREE.Mesh(new THREE.ConeGeometry(175 * S, 168 * S, 26), noFogMat(0x615d72, 0.92));
  upperLava.position.set(etnaX, 152 * S, etnaZ);
  etnaGroup.add(upperLava);

  const snowCap = new THREE.Mesh(new THREE.ConeGeometry(102 * S, 118 * S, 24), noFogMat(0xf1f5fa, 0.85));
  snowCap.position.set(etnaX, 204 * S, etnaZ);
  etnaGroup.add(snowCap);

  // Jagged snow tongues descending the upper gullies facing Catania
  for (let i = 0; i < 6; i++) {
    const ang = -0.75 + i * 0.3;
    const tongue = new THREE.Mesh(new THREE.ConeGeometry(26 * S, 74 * S, 8), noFogMat(0xe8eef6, 0.88));
    tongue.position.set(etnaX + Math.sin(ang) * 58 * S, 174 * S, etnaZ + Math.cos(ang) * 58 * S);
    etnaGroup.add(tongue);
  }

  // Summit caldera rim & subtle volcanic steam plume
  const craterRim = new THREE.Mesh(new THREE.CylinderGeometry(18 * S, 26 * S, 12 * S, 16), noFogMat(0x3f3c47, 0.95));
  craterRim.position.set(etnaX, 258 * S, etnaZ);
  etnaGroup.add(craterRim);

  const plumeMat = noFogMat(0xf4f7fc, 0.95, 0.42);
  for (let p = 0; p < 5; p++) {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry((16 + p * 7) * S, 1), plumeMat);
    puff.position.set(etnaX + p * 22 * S, (270 + p * 12) * S, etnaZ - p * 10 * S);
    puff.scale.set(1.4, 0.72, 1.0);
    etnaGroup.add(puff);
  }

  group.add(etnaGroup);
}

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
  return c.r > 0.65 && c.g > 0.45 && c.b < 0.75;
}

function collectStreetlampPoolPositions(
  roots: THREE.Object3D[],
  seenCells: Set<string>,
  out: { x: number; y: number; z: number }[],
) {
  const tmpPos = new THREE.Vector3();
  const tmpInst = new THREE.Matrix4();
  const tmpWorld = new THREE.Matrix4();

  const tryAdd = (wx: number, wy: number, wz: number) => {
    const gy = getGroundHeight(wx, wz, wy);
    const hAbove = wy - gy;
    if (hAbove < 2.2 || hAbove > 10.5) return;
    const cellKey = `${Math.round(wx / 2.2)},${Math.round(wz / 2.2)}`;
    if (seenCells.has(cellKey)) return;
    seenCells.add(cellKey);
    out.push({ x: wx, y: gy + 0.03, z: wz });
  };

  for (const root of roots) {
    root.updateMatrixWorld(true);
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      if (!mats.some(isWarmLampMat)) return;

      if (obj instanceof THREE.InstancedMesh) {
        for (let i = 0; i < obj.count; i++) {
          obj.getMatrixAt(i, tmpInst);
          tmpWorld.multiplyMatrices(obj.matrixWorld, tmpInst);
          tryAdd(tmpWorld.elements[12], tmpWorld.elements[13], tmpWorld.elements[14]);
        }
      } else {
        obj.getWorldPosition(tmpPos);
        tryAdd(tmpPos.x, tmpPos.y, tmpPos.z);
      }
    });
  }
}

const CITY_BOUNDS = { xMin: -235, xMax: 956, zMin: -1285, zMax: 130 };
const GRID_CELL = 32;
const GRID_COLS = Math.ceil((CITY_BOUNDS.xMax - CITY_BOUNDS.xMin) / GRID_CELL) + 1;
const GRID_ROWS = Math.ceil((CITY_BOUNDS.zMax - CITY_BOUNDS.zMin) / GRID_CELL) + 1;

function createBlockGrid(list: readonly CityBlock[]): CityBlock[][] {
  const cells: CityBlock[][] = Array.from({ length: GRID_COLS * GRID_ROWS }, () => []);
  for (const b of list) {
    const x0 = Math.max(0, Math.floor((b.x - b.w / 2 - CITY_BOUNDS.xMin) / GRID_CELL));
    const x1 = Math.min(GRID_COLS - 1, Math.floor((b.x + b.w / 2 - CITY_BOUNDS.xMin) / GRID_CELL));
    const z0 = Math.max(0, Math.floor((b.z - b.d / 2 - CITY_BOUNDS.zMin) / GRID_CELL));
    const z1 = Math.min(GRID_ROWS - 1, Math.floor((b.z + b.d / 2 - CITY_BOUNDS.zMin) / GRID_CELL));
    for (let gz = z0; gz <= z1; gz++) {
      for (let gx = x0; gx <= x1; gx++) {
        cells[gz * GRID_COLS + gx].push(b);
      }
    }
  }
  return cells;
}

export function buildCity(isSoftwareGl = false): City {
  const group = new THREE.Group();
  const staticGroup = new THREE.Group();
  group.add(staticGroup);

  const colliders: AABB[] = [];
  const circles: CircleCollider[] = [];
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

  // —— ground & asphalt with clean archaeological cutout for sunken Anfiteatro Romano ("Catania Vecchia") ——
  const makeCutoutPlaneGeo = (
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
    // Shape lies in XY; after rotation.x = -PI/2, worldZ = -shapeY (so shapeY = -worldZ)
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

  const groundTex = makeGrassTexture().clone();
  groundTex.needsUpdate = true;
  groundTex.repeat.set(1, 1);
  const groundMat = new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.95 });
  // Extend land mass cleanly up to the Ionian coastline east (x = 952) and Porto breakwater south (z = 126)
  const ground = new THREE.Mesh(makeCutoutPlaneGeo(266, -839.5, 1372, 1931, 1372 / 190, 1931 / 245), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.12, 0); ground.receiveShadow = true;
  group.add(ground);

  // Extended urban landmass apron under all OSM Catania neighborhoods (respecting Ionian Sea & Porto basin)
  {
    const landShape = new THREE.Shape();
    const coastPoly: [number, number][] = [
      [-2600, 2100],
      [115, 2100],
      [115, 125],
      [950, 125],
      [950, -1520],
      [1220, -2100],
      [1520, -2900],
      [-2600, -2900],
    ];
    landShape.moveTo(coastPoly[0][0], -coastPoly[0][1]);
    for (let i = 1; i < coastPoly.length; i++) {
      landShape.lineTo(coastPoly[i][0], -coastPoly[i][1]);
    }
    landShape.closePath();
    const pit = STESICORO_LAYOUT.anfiteatro;
    const pitHole = new THREE.Path();
    pitHole.moveTo(pit.minX, -pit.maxZ);
    pitHole.lineTo(pit.minX, -pit.minZ);
    pitHole.lineTo(pit.maxX, -pit.minZ);
    pitHole.lineTo(pit.maxX, -pit.maxZ);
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
    extGround.position.set(0, -0.18, 0);
    extGround.receiveShadow = true;
    group.add(extGround);
  }

  const asphaltTex = makeAsphaltTexture();
  asphaltTex.repeat.set(1, 1);
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughnessMap: makeAsphaltRoughnessMap(),
    normalMap: makeAsphaltNormalMap(),
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.96,
  });
  const asphalt = new THREE.Mesh(
    makeCutoutPlaneGeo(355, -597.0, 1190, 1446, 1190 / 185, 1446 / 190),
    asphaltMat
  );
  asphalt.rotation.x = -Math.PI / 2; asphalt.position.set(0, 0.02, 0); asphalt.receiveShadow = true;
  group.add(asphalt);

  // avenues — Via Etnea running north from Piazza Duomo (-59.5) -> Borgo (-1000) -> Circonvallazione (-1245), Via Sangiuliano, Corso Sicilia
  const avenueMat = solidMat(0x2f333a, 0.95);
  const etneaStrip = new THREE.Mesh(new THREE.PlaneGeometry(VIA_ETNEA_HALF_W * 2 + 2.5, 1190.5), avenueMat);
  etneaStrip.rotation.x = -Math.PI / 2; etneaStrip.position.set(0, 0.045, -654.75); etneaStrip.receiveShadow = true; staticGroup.add(etneaStrip);
  for (const s of [{ z: SANGIULIANO_Z, w: 7 }]) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(170, s.w + 2.5), avenueMat);
    strip.rotation.x = -Math.PI / 2; strip.position.set(80, 0.045, s.z); strip.receiveShadow = true; staticGroup.add(strip);
  }
  const circonvallazioneStrip = new THREE.Mesh(new THREE.PlaneGeometry(1152, 13.5), avenueMat);
  circonvallazioneStrip.rotation.x = -Math.PI / 2; circonvallazioneStrip.position.set(369.5, 0.045, CATANIA_Z.circonvallazione); circonvallazioneStrip.receiveShadow = true; staticGroup.add(circonvallazioneStrip);

  // Corso Sicilia — modern rationalist boulevard opening east from Piazza Stesicoro toward Via Ventimiglia
  const corso = new THREE.Mesh(new THREE.PlaneGeometry(132, 11 + 2.5), avenueMat);
  corso.rotation.x = -Math.PI / 2; corso.position.set(104, 0.045, STESICORO_Z); corso.receiveShadow = true; staticGroup.add(corso);

  // Viale Regina Margherita west of Via Etnea (hands off smoothly into oblique Viale XX Settembre at x = 0)
  const reginaStrip = new THREE.Mesh(new THREE.PlaneGeometry(106, 7.2), avenueMat);
  reginaStrip.rotation.x = -Math.PI / 2; reginaStrip.position.set(-47, 0.045, CATANIA_Z.vialeReginaMargherita); reginaStrip.receiveShadow = true; staticGroup.add(reginaStrip);

  // Real curved & oblique Catania streets (Via Caronda, Via Plebiscito, Via Passo Gravina, Via Giuffrida, Porto SS114)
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
      staticGroup.add(segMesh);

      // subtle lava-stone sidewalk curb edges along curved avenues
      for (const side of [-1, 1]) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, segLen + 0.1), polyCurbMat);
        const nx = (dz / segLen) * (roadW * 0.5 + 0.22) * side;
        const nz = (-dx / segLen) * (roadW * 0.5 + 0.22) * side;
        curb.position.set(mx + nx, 0.07, mz + nz);
        curb.rotation.y = yaw;
        curb.receiveShadow = true;
        staticGroup.add(curb);
      }

      // subtle center dashed lane marking
      const dashStep = 10.0;
      const nDash = Math.floor(segLen / dashStep);
      for (let dIdx = 0; dIdx < nDash; dIdx++) {
        const t = (dIdx + 0.5) / nDash;
        const dash = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.014, 3.2), polyDashMat);
        dash.position.set(x1 + dx * t, 0.072, z1 + dz * t);
        dash.rotation.y = yaw;
        staticGroup.add(dash);
      }
    }
    // Smooth circular asphalt joint at every interior bend so curved corners have zero wedge gaps
    for (let i = 1; i < pts.length - 1; i++) {
      const [vx, vz] = pts[i];
      const joint = new THREE.Mesh(new THREE.CylinderGeometry(roadW * 0.5, roadW * 0.5, 0.06, 12), polyRoadMat);
      joint.position.set(vx, 0.036, vz);
      joint.receiveShadow = true;
      staticGroup.add(joint);
    }
  }

  // crosswalks at major intersections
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
        m.receiveShadow = true; m.castShadow = false; staticGroup.add(m);
      }
    }
  }

  // —— blocks ——
  const coreY = sidewalk;
  const lawnTop = sidewalk + 0.018;
  for (const b of BLOCKS) {
    const rng = mulberry32(Math.floor(Math.abs(b.x * 1001 + b.z * 771)) % 99991);
    const eff = effectiveBlockDims(b);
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
      (rectIntersectsAnyPolyline(b.x, b.z, eff.w, eff.d, 0.4) ||
        rectIntersectsCorsoItaliaCorridor(b.x, b.z, eff.w, eff.d, 0.4));
    const climbLift = sangiulianoClimbOffset(b.x, b.z);
    const blkSidewalkY = coreY + climbLift;
    const isSlab = (b.type === 'plaza' || b.type === 'docks') && !isSunkenBasin;
    const propY = (isSlab ? PAVE_Y : coreY) + climbLift;
    if (isSlab && !blockCrossedByPolyline) {
      const slab = new THREE.Mesh(new RoundedBoxGeometry(eff.w, 0.42, eff.d, 2, 0.12), plazaSlabMat);
      slab.position.set(b.x, 0.21 + climbLift, b.z); slab.receiveShadow = true; staticGroup.add(slab);
    } else if (!isSunkenBasin && !blockCrossedByPolyline) {
      addSidewalk(staticGroup, sidewalkMat, b.x, b.z, eff.w, eff.d);
      if (climbLift > 0.05) {
        const raisedWalk = new THREE.Mesh(new THREE.BoxGeometry(eff.w, sidewalk + climbLift, eff.d), sidewalkMat);
        raisedWalk.position.set(b.x, (sidewalk + climbLift) * 0.5, b.z);
        raisedWalk.receiveShadow = true;
        staticGroup.add(raisedWalk);
      }
    }
    const core = b.w - 5.5;

    if (b.style === 'lots') {
      // continuous street frontage: the block is split into Sicilian palazzo lots lined up along its long side
      const inset = 1.8;
      const alongX = b.w >= b.d;
      const len = (alongX ? b.w : b.d) - 2 * inset;
      const dep = (alongX ? b.d : b.w) - 2 * inset;
      const n = Math.max(1, Math.round(len / 11.5));
      const raw = Array.from({ length: n }, () => 0.7 + rng() * 0.6);
      const sum = raw.reduce((a, v) => a + v, 0);
      let cur = -len / 2;
      for (let i = 0; i < n; i++) {
        const lotLen = (raw[i] / sum) * len;
        const c = cur + lotLen / 2; cur += lotLen;
        const w = alongX ? lotLen : dep;
        const d = alongX ? dep : lotLen;
        const px = b.x + (alongX ? c : 0), pz = b.z + (alongX ? 0 : c);
        if (
          rectIntersectsAnyPolyline(px, pz, w, d, 1.4) ||
          rectIntersectsCorsoItaliaCorridor(px, pz, w, d, 1.2) ||
          isGenericLotInLandmark(px, pz, w, d, 2.0)
        ) continue;
        const lotY = coreY + sangiulianoClimbOffset(px, pz);
        if (blockCrossedByPolyline) addSidewalk(staticGroup, sidewalkMat, px, pz, w + 1.4, d + 1.4);
        const lot = makeBuilding(rng, w, d, randRange(rng, 10.5, 16.5), Math.floor(rng() * 8), true);
        lot.position.set(px, lotY, pz); staticGroup.add(lot);
        colliders.push({ minX: px - w / 2, maxX: px + w / 2, minZ: pz - d / 2, maxZ: pz + d / 2 });
      }
    } else if (b.style === 'courtyard') {
      // palazzo around an inner courtyard (Palazzo dell'Università, Palazzo San Giuliano)
      const inset = 1.8, t = 6.2;
      const W = b.w - 2 * inset, D = b.d - 2 * inset;
      const hgt = randRange(rng, 12, 14.5), idx = Math.floor(rng() * 4);
      const wings: [number, number, number, number][] = [
        [0, -(D - t) / 2, W, t], [0, (D - t) / 2, W, t],
        [-(W - t) / 2, 0, t, D - 2 * t], [(W - t) / 2, 0, t, D - 2 * t],
      ];
      for (const [cx, cz, w, d] of wings) {
        const wing = makeBuilding(rng, w, d, hgt, idx, true);
        wing.position.set(b.x + cx, blkSidewalkY, b.z + cz); staticGroup.add(wing);
        colliders.push({ minX: b.x + cx - w / 2, maxX: b.x + cx + w / 2, minZ: b.z + cz - d / 2, maxZ: b.z + cz + d / 2 });
      }
      const yard = new THREE.Mesh(new THREE.PlaneGeometry(W - 2 * t, D - 2 * t), plazaSlabMat);
      yard.rotation.x = -Math.PI / 2; yard.position.set(b.x, lawnTop + climbLift, b.z); yard.receiveShadow = true; staticGroup.add(yard);
    } else if (b.style === 'bare' && b.type !== 'park') {
      // Custom hero architecture placed by hand (Piazza Stesicoro palazzi, Corso Sicilia portici, Piazza del Duomo, etc.)
    } else if (b.type === 'buildings' || b.type === 'historic-buildings') {
      const historic = b.type === 'historic-buildings' || b.z > -670;
      const inset = 2.4;
      const availW = Math.max(8, b.w - inset * 2);
      const availD = Math.max(8, b.d - inset * 2);
      // Subdivide occupied urban blocks into tidy grids of generic Sicilian palazzi; skip any cell touching a curved street polyline or Corso Italia corridor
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
            if (
              rectIntersectsAnyPolyline(bx, bz, pw, pd, 1.6) ||
              rectIntersectsCorsoItaliaCorridor(bx, bz, pw, pd, 1.4) ||
              isGenericLotInLandmark(bx, bz, pw, pd, 2.0)
            ) continue;
            const hgt = historic ? randRange(rng, 9.5, 16.5) : randRange(rng, 11.5, 22.0);
            const paletteIdx = Math.floor(rng() * 8);
            const bMesh = makeBuilding(rng, pw, pd, hgt, paletteIdx, historic);
            const by = coreY + sangiulianoClimbOffset(bx, bz);
            if (blockCrossedByPolyline) addSidewalk(staticGroup, sidewalkMat, bx, bz, pw + 1.6, pd + 1.6);
            bMesh.position.set(bx, by, bz);
            staticGroup.add(bMesh);
            colliders.push({ minX: bx - pw / 2, maxX: bx + pw / 2, minZ: bz - pd / 2, maxZ: bz + pd / 2 });
          }
        }
      } else {
        const w = Math.max(7.5, Math.min(b.w - 4.8, core));
        const d = Math.max(7.5, Math.min(b.d - 4.8, availD));
        if (
          !rectIntersectsAnyPolyline(b.x, b.z, w, d, 1.6) &&
          !rectIntersectsCorsoItaliaCorridor(b.x, b.z, w, d, 1.4) &&
          !isGenericLotInLandmark(b.x, b.z, w, d, 2.0)
        ) {
          const hgt = historic ? randRange(rng, 9.5, 16.5) : randRange(rng, 12, 22);
          const paletteIdx = Math.floor(rng() * 8);
          const bMesh = makeBuilding(rng, w, d, hgt, paletteIdx, historic);
          if (blockCrossedByPolyline) addSidewalk(staticGroup, sidewalkMat, b.x, b.z, w + 1.6, d + 1.6);
          bMesh.position.set(b.x, coreY + sangiulianoClimbOffset(b.x, b.z), b.z);
          staticGroup.add(bMesh);
          colliders.push({ minX: b.x - w / 2, maxX: b.x + w / 2, minZ: b.z - d / 2, maxZ: b.z + d / 2 });
        }
      }
    } else if (b.type === 'park') {
      if (b.name !== 'Giardino Bellini (Villa Bellini)') {
        const lawn = new THREE.Mesh(new THREE.PlaneGeometry(b.w - 5.5, b.d - 5.5), lawnMat);
        lawn.rotation.x = -Math.PI / 2; lawn.position.set(b.x, lawnTop, b.z); lawn.receiveShadow = true; staticGroup.add(lawn);
      }
      if (b.style !== 'bare') {
        const treeCount = b.w > 30 ? 7 : 4;
        for (let t = 0; t < treeCount; t++) {
          const tx = b.x + (rng() - 0.5) * (b.w - 7);
          const tz = b.z + (rng() - 0.5) * (b.d - 7);
          const tree = makeTree(rng);
          tree.position.set(tx, lawnTop, tz); tree.rotation.y = rng() * Math.PI * 2;
          staticGroup.add(tree); circles.push({ x: tx, z: tz, r: 0.6 });
        }
        for (let t = 0; t < Math.floor(b.w / 16) + 1; t++) {
          const bench = makeBench();
          bench.position.set(b.x + (rng() - 0.5) * (b.w - 9), lawnTop, b.z + (rng() - 0.5) * (b.d - 9));
          bench.rotation.y = rng() * Math.PI * 2;
          staticGroup.add(bench);
        }
      }
    } else if (b.type === 'plaza') {
      const nLamps = Math.min(4, Math.floor(b.w / 9) + 1);
      for (let i = 0; i < nLamps; i++) {
        const lamp = makeLamp();
        lamp.position.set(b.x + (rng() - 0.5) * (b.w - 7), propY, b.z + (rng() - 0.5) * (b.d - 7));
        staticGroup.add(lamp); circles.push({ x: lamp.position.x, z: lamp.position.z, r: 0.35 });
      }
      if (b.w > 11) {
        const planter = makePlanter(rng);
        planter.position.set(b.x + (rng() - 0.5) * (b.w - 5), propY, b.z + (rng() - 0.5) * (b.d - 4));
        staticGroup.add(planter); circles.push({ x: planter.position.x, z: planter.position.z, r: 1.1 });
      }
      if (b.d > 8) {
        const bench = makeBench();
        bench.position.set(b.x + (rng() - 0.5) * (b.w - 7), propY, b.z + (rng() - 0.5) * (b.d - 6));
        bench.rotation.y = rng() * Math.PI * 2;
        staticGroup.add(bench);
      }
    } else if (b.type === 'monastery') {
      const mon = makeMonastery();
      mon.position.set(b.x, coreY, b.z); mon.rotation.y = Math.PI / 2;
      staticGroup.add(mon);
      colliders.push({ minX: b.x - 5.6, maxX: b.x + 6.4, minZ: b.z - 9.5, maxZ: b.z + 9.5 });
    } else if (b.type === 'castle') {
      const castle = makeCastle();
      const cz = b.z + 4.5;
      castle.position.set(b.x, coreY, cz);
      staticGroup.add(castle);
      colliders.push({ minX: b.x - 6.3, maxX: b.x + 6.3, minZ: cz - 5.6, maxZ: cz + 5.6 });
    } else if (b.type === 'theatre') {
      const theatre = makeTheatre();
      theatre.position.set(b.x, coreY, b.z);
      staticGroup.add(theatre);
      colliders.push({ minX: b.x - b.w / 2 - 0.4, maxX: b.x + b.w / 2 + 0.4, minZ: b.z - b.d / 2 - 0.4, maxZ: b.z + b.d / 2 + 0.4 });
    } else if (b.type === 'docks') {
      const cols = [0xb6504a, 0x4a7bb6, 0x4a8a5a, 0xd9a05a, 0x777a80];
      const rows = Math.max(1, Math.floor(b.d / 14));
      for (let i = 0; i < rows; i++) {
        const container = makeContainer(cols[Math.floor(rng() * cols.length)]);
        container.position.set(b.x + (rng() - 0.5) * (b.w - 7), propY, b.z - (b.d / 2 - 10) + i * (b.d - 18) / Math.max(1, rows - 1));
        container.rotation.y = rng() < 0.5 ? 0 : Math.PI / 2;
        staticGroup.add(container);
        colliders.push({ minX: container.position.x - 1.5, maxX: container.position.x + 1.5, minZ: container.position.z - 3.4, maxZ: container.position.z + 3.4 });
      }
      const crane = makeCrane();
      crane.position.set(b.x, propY, b.z - (b.d / 2 - 8));
      crane.rotation.y = Math.PI / 2;
      staticGroup.add(crane);
      colliders.push({ minX: crane.position.x - 3.0, maxX: crane.position.x + 3.0, minZ: crane.position.z - 3.0, maxZ: crane.position.z + 3.0 });
    }

    blocks.push({ ...b });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PIAZZA DEL DUOMO, CATTEDRALE & FLORETTA, VIA ETNEA -> PIAZZA UNIVERSITÀ
  // ═══════════════════════════════════════════════════════════════════════════
  buildDuomoAndEtneaEnsemble(staticGroup, colliders, circles);

  // ═══════════════════════════════════════════════════════════════════════════
  // PIAZZA STESICORO — CATANIA VECCHIA, BELLINI, MCDONALD'S, METRO, CORSO SICILIA
  // ═══════════════════════════════════════════════════════════════════════════
  buildPiazzaStesicoroEnsemble(staticGroup, colliders, circles);
  blocks.push(PLAZA_BLOCK);
  landmarks.push(
    ...LANDMARKS,
    ...VILLA_BELLINI_LANDMARKS,
    ...TEATRO_MASSIMO_LANDMARKS,
    ...CASTELLO_URSINO_LANDMARKS,
    ...BENEDETTINI_LANDMARKS,
    ...PIAZZA_EUROPA_LANDMARKS,
    ...CORSO_ITALIA_LANDMARKS,
  );
  buildVillaBelliniLandmark(staticGroup, colliders, circles, getGroundHeight);
  const corsoHandle = buildCorsoItaliaCorridor(staticGroup, colliders, circles, sidewalk);
  buildSalitaSangiuliano(staticGroup, colliders, circles, sidewalk);
  buildCataniaNorthLandmarks(staticGroup, circles, getGroundHeight);
  buildTeatroMassimoLandmarks(staticGroup, circles, getGroundHeight);

  // Collect streetlamp positions before merging static meshes into batched draw calls
  const seenLampCells = new Set<string>();
  const lampPoolPositions: { x: number; y: number; z: number }[] = [];
  collectStreetlampPoolPositions([staticGroup], seenLampCells, lampPoolPositions);

  // Merge thousands of static architectural/street meshes into ~40-60 batched draw calls
  mergeStaticMeshes(staticGroup);

  // —— Modular Piazza Europa & Complete Lungomare di Catania ——
  const lungomareHandle = buildCataniaLungomareEnsemble(colliders, circles, isSoftwareGl);
  group.add(lungomareHandle.group);
  landmarks.push(
    { name: LUNGOMARE_STATIONS.sanGiovanniLiCuti.name, x: 944, z: LUNGOMARE_STATIONS.sanGiovanniLiCuti.zCenter },
    { name: LUNGOMARE_STATIONS.monumentoCaduti.name, x: 924, z: LUNGOMARE_STATIONS.monumentoCaduti.zCenter },
    { name: LUNGOMARE_STATIONS.piazzaNettuno.name, x: 922, z: LUNGOMARE_STATIONS.piazzaNettuno.zCenter },
    { name: LUNGOMARE_STATIONS.porticcioloOgnina.name, x: 956, z: LUNGOMARE_STATIONS.porticcioloOgnina.zCenter },
  );

  // —— Phase 3: Georeferenced Iconic Catania 3D Landmarks ——
  const landmarksHandle = buildCataniaLandmarks(colliders, circles, isSoftwareGl);
  group.add(landmarksHandle.group);

  // —— Dedicated Modular Stadio Angelo Massimino (Cibali) ——
  const stadioGroup = buildStadioMassiminoModule(colliders, circles, isSoftwareGl);
  group.add(stadioGroup);

  // —— Dedicated Modular Piazza Dante & Monastero dei Benedettini (San Nicolò l'Arena + Cloisters + Gardens) ——
  const benedettiniGroup = buildBenedettiniModule(colliders, circles, isSoftwareGl);
  group.add(benedettiniGroup);

  // —— Dedicated Modular 4 High-Detail Catania Monument Plazas (Ursino, Teatro Massimo, Porta Garibaldi, Stazione & Ciminiere) ——
  const monumentPlazasHandle = buildCataniaMonumentPlazas(colliders, circles, isSoftwareGl);
  group.add(monumentPlazasHandle.group);

  // —— Modular Quartiere Cibali (Complete Google Maps road network, Metro Cibali, Piazza Bonadies & blocks) ——
  const cibaliGroup = buildCibaliModule(colliders, circles, isSoftwareGl);
  group.add(cibaliGroup);
  landmarks.push(
    { name: CIBALI_LANDMARKS.metroCibali.name, x: CIBALI_LANDMARKS.metroCibali.x, z: CIBALI_LANDMARKS.metroCibali.z },
    { name: CIBALI_LANDMARKS.piazzaBonadies.name, x: CIBALI_LANDMARKS.piazzaBonadies.x, z: CIBALI_LANDMARKS.piazzaBonadies.z },
  );

  // —— Modular Full-City Catania Stradario (Via Plebiscito, Porto Sud, Ovest/Nesima, Borgo Nord, Est/Picanello) ——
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

  // Collect streetlamp positions from modular landmark/district ensembles & build single InstancedMesh decals
  collectStreetlampPoolPositions(
    [lungomareHandle.group, landmarksHandle.group, stadioGroup, benedettiniGroup, monumentPlazasHandle.group, cibaliGroup],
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
    const poolGeo = new THREE.PlaneGeometry(9.2, 9.2);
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

  // —— Phase 5: 60 FPS Spatial LOD Chunk Streamer for Full-City OSM Catania ——
  const runtimeBounds = {
    xMin: Math.min(
      CITY_BOUNDS.xMin,
      CIBALI_BOUNDS.minX - 20,
      PLEBISCITO_BOUNDS.minX - 40,
      PORTO_SUD_BOUNDS.minX - 40,
      OVEST_NESIMA_BOUNDS.minX - 40,
      BORGO_NORD_BOUNDS.minX - 40,
      EST_PICANELLO_BOUNDS.minX - 40,
    ),
    xMax: Math.max(
      CITY_BOUNDS.xMax,
      PLEBISCITO_BOUNDS.maxX + 40,
      PORTO_SUD_BOUNDS.maxX + 40,
      OVEST_NESIMA_BOUNDS.maxX + 40,
      BORGO_NORD_BOUNDS.maxX + 40,
      EST_PICANELLO_BOUNDS.maxX + 40,
    ),
    zMin: Math.min(
      CITY_BOUNDS.zMin,
      PLEBISCITO_BOUNDS.minZ - 40,
      PORTO_SUD_BOUNDS.minZ - 40,
      OVEST_NESIMA_BOUNDS.minZ - 40,
      BORGO_NORD_BOUNDS.minZ - 40,
      EST_PICANELLO_BOUNDS.minZ - 40,
    ),
    zMax: Math.max(
      CITY_BOUNDS.zMax,
      PLEBISCITO_BOUNDS.maxZ + 40,
      PORTO_SUD_BOUNDS.maxZ + 40,
      OVEST_NESIMA_BOUNDS.maxZ + 40,
      BORGO_NORD_BOUNDS.maxZ + 40,
      EST_PICANELLO_BOUNDS.maxZ + 40,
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

  // —— parked vehicles (ZERO trucks in historic center; heavy freight trucks strictly at Zona Porto & Circonvallazione) ——
  const parkedCars: CarSpawn[] = [
    { x: -46.0, z: 0.0, heading: Math.PI / 2, type: 'taxi' },
    { x: 85, z: 86.1, heading: 0, type: 'police' },
    { x: -45.0, z: 16.2, heading: -Math.PI / 2, type: 'sedan' },
    { x: -24.5, z: 15.8, heading: Math.PI / 2, type: 'sedan' },
    { x: 10.5, z: 15.8, heading: Math.PI / 2, type: 'taxi' },
    { x: 16.2, z: 15.8, heading: Math.PI / 2, type: 'motorcycle' },
    { x: 31.8, z: 15.8, heading: -Math.PI / 2, type: 'sports' },
    { x: 52.0, z: CATANIA_Z.viaVittorioEmanuele, heading: Math.PI / 2, type: 'sports' },
    { x: 24.0, z: CATANIA_Z.viaVittorioEmanuele, heading: Math.PI / 2, type: 'sedan' },
    // Zona Porto & SS114 Porto freight trucks & port shuttle buses
    { x: 48.0, z: 98.0, heading: Math.PI / 2, type: 'bus' },
    { x: 68.0, z: 98.0, heading: -Math.PI / 2, type: 'truck' },
    { x: 130.0, z: 62.0, heading: Math.PI / 2, type: 'truck' },
    { x: 360.0, z: -90.0, heading: 0, type: 'truck' },
    { x: -75.0, z: 98.0, heading: Math.PI / 2, type: 'truck' },
    // Circonvallazione peripheral freight truck
    { x: 120.0, z: CATANIA_Z.circonvallazione + 3.0, heading: -Math.PI / 2, type: 'truck' },
    { x: 56.0, z: 18.0, heading: -Math.PI / 2, type: 'bus' },
    { x: -30, z: 45, heading: Math.PI / 2, type: 'van' },
    // Corso Sicilia AMTS bus at the bus stop & taxi along the south curb (no heavy trucks in center)
    { x: 54.0, z: STESICORO_Z - 3.6, heading: Math.PI / 2, type: 'bus' },
    { x: 84.0, z: STESICORO_Z + 3.4, heading: -Math.PI / 2, type: 'van' },
    { x: 65.5, z: STESICORO_Z + 3.6, heading: -Math.PI / 2, type: 'taxi' },
    // Villa Bellini / Via Sant'Euplio underpass & Piazza Roma AMTS bus stop
    { x: -16.6, z: CATANIA_Z.villaBelliniCenter + 40.0, heading: Math.PI, type: 'taxi' },
    { x: -21.5, z: CATANIA_Z.vialeReginaMargherita - 1.6, heading: -Math.PI / 2, type: 'bus' },
    { x: -45.5, z: CATANIA_Z.vialeReginaMargherita + 1.4, heading: Math.PI / 2, type: 'sedan' },
    // Piazza Cavour (Il Borgo) AMTS bus
    { x: -14.0, z: CATANIA_Z.piazzaCavourBorgo + 2.5, heading: Math.PI / 2, type: 'bus' },
    // Viale XX Settembre -> Corso Italia -> Piazza Europa (AMTS buses, taxis & sedans; zero trucks)
    { ...corsoPoint(62, 2.8), heading: Math.PI / 2 - CORSO_ANGLE_RAD, type: 'taxi' },
    { ...corsoPoint(145, -2.8), heading: -Math.PI / 2 - CORSO_ANGLE_RAD, type: 'sedan' },
    { ...corsoPoint(315, 3.6), heading: Math.PI / 2 - CORSO_ANGLE_RAD, type: 'bus' },
    { ...corsoPoint(468, -3.6), heading: -Math.PI / 2 - CORSO_ANGLE_RAD, type: 'sports' },
    { ...corsoPoint(625, 3.6), heading: Math.PI / 2 - CORSO_ANGLE_RAD, type: 'sedan' },
    { ...corsoPoint(CORSO_PLAZAS.europa.sCenter - 8, 7.5), heading: Math.PI / 2 - CORSO_ANGLE_RAD, type: 'bus' },
    { ...corsoPoint(CORSO_PLAZAS.europa.sCenter + 8, -7.5), heading: -Math.PI / 2 - CORSO_ANGLE_RAD, type: 'taxi' },
    // Urban scooters & motorcycles across Centro, Corso Italia & Lungomare
    { x: -16.5, z: 15.8, heading: Math.PI / 2, type: 'scooter' },
    { x: 42.0, z: STESICORO_Z + 3.5, heading: -Math.PI / 2, type: 'scooter' },
    { x: -28.0, z: CATANIA_Z.vialeReginaMargherita + 1.4, heading: Math.PI / 2, type: 'scooter' },
    { ...corsoPoint(210, 3.2), heading: Math.PI / 2 - CORSO_ANGLE_RAD, type: 'scooter' },
    { ...corsoPoint(540, -3.2), heading: -Math.PI / 2 - CORSO_ANGLE_RAD, type: 'motorcycle' },
    { x: 941.0, z: LUNGOMARE_STATIONS.sanGiovanniLiCuti.zCenter + 8, heading: 0, type: 'scooter' },
    { x: 941.0, z: LUNGOMARE_STATIONS.sanGiovanniLiCuti.zCenter + 14, heading: 0, type: 'motorcycle' },
    { x: 941.0, z: LUNGOMARE_STATIONS.piazzaNettuno.zCenter - 10, heading: Math.PI, type: 'bus' },
    { x: 941.0, z: LUNGOMARE_STATIONS.piazzaNettuno.zCenter + 16, heading: 0, type: 'scooter' },
    { x: 941.5, z: LUNGOMARE_STATIONS.porticcioloOgnina.zCenter + 22, heading: 0, type: 'sedan' },
    // Quartiere Cibali & Stadio Angelo Massimino parked fleet (auto, moto, scooter, AMTS bus)
    ...CIBALI_PARKED_VEHICLES,
  ];

  const blockGrid = createBlockGrid(blocks);
  const onRoad = (x: number, z: number) => {
    if (isInViaSantEuplioRoadway(x, z)) return true;
    if (isPointOnCorsoItaliaRoad(x, z, 0.5)) return true;
    if (isPointOnPolylineRoad(x, z, 0.5)) return true;
    const gx = Math.floor((x - CITY_BOUNDS.xMin) / GRID_CELL);
    const gz = Math.floor((z - CITY_BOUNDS.zMin) / GRID_CELL);
    if (gx >= 0 && gx < GRID_COLS && gz >= 0 && gz < GRID_ROWS) {
      const cell = blockGrid[gz * GRID_COLS + gx];
      for (let i = 0; i < cell.length; i++) {
        const b = cell[i];
        const eff = effectiveBlockDims(b);
        if (x > b.x - eff.w / 2 && x < b.x + eff.w / 2 && z > b.z - eff.d / 2 && z < b.z + eff.d / 2) {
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

  const classifyAxialNS = (x: number, minZ: number, maxZ: number, name: string): RoadClass => {
    if (x === 0 && minZ >= 18) return 'port';
    if (x === 360 && maxZ > -285) return 'port';
    if (x === -195 || x === CORSO_METRICS.lungomareX || (x === 360 && maxZ <= -560)) return 'peripheral';
    if (
      x === 290 ||
      x === 360 ||
      x === 404.0 ||
      x === 524.8 ||
      x === 648.6 ||
      x === 767.5 ||
      name.includes('Vittorio Veneto') ||
      name.includes('Viale Africa') ||
      name.includes('Viale della Libertà') ||
      name.includes('De Gasperi') ||
      name.includes('Lungomare')
    ) {
      return 'bus-corridor';
    }
    return 'center';
  };

  const classifyAxialEW = (z: number, minX: number, maxX: number, name: string): RoadClass => {
    if (z === CATANIA_Z.circonvallazione || z === CATANIA_Z.viaSantaSofia) return 'peripheral';
    if (z >= 15 && maxX >= 100) return 'port';
    if (z === CATANIA_Z.viaVittorioEmanuele && minX >= 150) return 'port';
    if (
      z === STESICORO_Z ||
      z === CATANIA_Z.viaPaciniUmberto ||
      z === CATANIA_Z.villaBelliniCenter ||
      z === CATANIA_Z.vialeReginaMargherita ||
      z === CATANIA_Z.piazzaCavourBorgo ||
      name.includes('Corso') ||
      name.includes('Viale') ||
      name.includes('Via Umberto')
    ) {
      return 'bus-corridor';
    }
    return 'center';
  };

  const trafficRoutes: TrafficRoute[] = [];
  for (const s of NS_STREETS) {
    const spans = s.spans ?? [[CITY_BOUNDS.zMin, CITY_BOUNDS.zMax] as Span];
    for (const [a, b] of spans) {
      const min = Math.max(CITY_BOUNDS.zMin, a);
      const max = Math.min(CITY_BOUNDS.zMax, b);
      // Keep ALL of lower Via Etnea (Piazza del Duomo -> Piazza Università -> Quattro Canti -> Piazza Stesicoro)
      // strictly pedestrian-only for regular traffic (emergency 118 & police exempt).
      if (s.x === 0 && min < 0) {
        const northMax = STESICORO_Z - 28;
        if (northMax - min >= 90) {
          trafficRoutes.push({ kind: 'axial', axis: 'z', center: s.x, min, max: northMax, width: s.w, roadClass: 'bus-corridor', name: s.name });
        }
        continue;
      }
      if (max - min >= 90) {
        trafficRoutes.push({
          kind: 'axial',
          axis: 'z',
          center: s.x,
          min,
          max,
          width: s.w,
          roadClass: classifyAxialNS(s.x, min, max, s.name),
          name: s.name,
        });
      }
    }
  }
  for (const s of EW_STREETS) {
    // Keep Via Cardinale Giuseppe Benedetto Dusmet (behind Duomo / Giardino Pacini) pedestrian
    if (s.z === 18.0) continue;
    // Keep Via Vittorio Emanuele II pedestrian right across the Piazza del Duomo north edge (z = -63)
    if (Math.abs(s.z + 63.0) < 2.5) continue;
    const spans = s.xs ?? [[CITY_BOUNDS.xMin, CITY_BOUNDS.xMax] as Span];
    for (const [a, b] of spans) {
      const min = Math.max(CITY_BOUNDS.xMin, a);
      const max = Math.min(CITY_BOUNDS.xMax, b);
      if (max - min >= 90) {
        trafficRoutes.push({
          kind: 'axial',
          axis: 'x',
          center: s.z,
          min,
          max,
          width: s.w,
          roadClass: classifyAxialEW(s.z, min, max, s.name),
          name: s.name,
        });
      }
    }
  }
  // Unified ~900 m express AMTS bus & car corridor from Piazza Roma -> Viale XX Settembre -> Corso Italia -> Piazza Europa
  trafficRoutes.push({
    kind: 'polyline',
    points: CORSO_FULL_CORRIDOR_POINTS,
    width: 10.6,
    roadClass: 'bus-corridor',
    name: 'Viale XX Settembre · Corso Italia',
  });
  // Complete Lungomare di Catania coastal bus & car boulevard (San Giovanni Li Cuti -> Piazza Europa -> Piazza Nettuno -> Ognina)
  trafficRoutes.push({
    kind: 'polyline',
    points: [
      [944, -365],
      [944, -640],
      [944, -920],
      [944, -1235],
    ],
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

  const lampMatSet = new Set<THREE.MeshStandardMaterial>(corsoHandle.lampMats);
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
 * for the player's (or vehicle's) world position (x, z).
 */
export function getLocationName(x: number, z: number, currentY?: number): string {
  // 1. High-precision Duomo -> Pescheria -> Via Etnea -> Piazza Università, Stesicoro & Villa Bellini corridors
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

  // Salita di Via Antonino di Sangiuliano (climb west of Via Etnea) vs Quattro Canti east
  if (Math.abs(z - SANGIULIANO_Z) <= 5.5) {
    if (x < SANGIULIANO_START_X && x >= -162) return 'Salita di Via Antonino di Sangiuliano';
    if (x >= SANGIULIANO_START_X && x <= 115) return 'Via Sangiuliano (Quattro Canti)';
  }

  // 1b. Curved & oblique primary streets (Via Caronda, Via Plebiscito, Via Passo Gravina, Via Giuffrida, Porto SS114)
  const polyName = polylineLocationName(x, z, 2.2);
  if (polyName) return polyName;

  // 2. Named North-South & East-West streets (roadway + immediate sidewalk margin)
  const margin = 2.0;
  for (let i = 0; i < NS_STREETS.length; i++) {
    const s = NS_STREETS[i];
    if (Math.abs(x - s.x) <= s.w / 2 + margin && inStreetSpan(z, s.spans)) {
      return s.name;
    }
  }
  for (let i = 0; i < EW_STREETS.length; i++) {
    const s = EW_STREETS[i];
    if (Math.abs(z - s.z) <= s.w / 2 + margin && inStreetSpan(x, s.xs)) {
      return s.name;
    }
  }

  // 3. Sector blocks (Villa Bellini, Piazza Stesicoro, Piazza Cavour, Tondo Gioeni, Piazza Europa, etc.)
  if (!_locGrid) _locGrid = createBlockGrid(BLOCKS);
  const gx = Math.floor((x - CITY_BOUNDS.xMin) / GRID_CELL);
  const gz = Math.floor((z - CITY_BOUNDS.zMin) / GRID_CELL);
  if (gx >= 0 && gx < GRID_COLS && gz >= 0 && gz < GRID_ROWS) {
    const cell = _locGrid[gz * GRID_COLS + gx];
    for (let i = 0; i < cell.length; i++) {
      const b = cell[i];
      if (
        x >= b.x - b.w / 2 - 1.0 && x <= b.x + b.w / 2 + 1.0 &&
        z >= b.z - b.d / 2 - 1.0 && z <= b.z + b.d / 2 + 1.0
      ) {
        return b.name;
      }
    }
  }

  // 3b. Full-city OSM Catania toponymy & Phase 3 Landmarks (strictly after Hero Zones)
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
 * Returns the exact visual ground elevation (Y) at world coordinates (x, z).
 * Incorporates Piazza del Duomo, Piazza Stesicoro, terraced Giardino Bellini,
 * curved/oblique streets, and the 3D western climb of Salita di Via Antonino di Sangiuliano.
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

  const climb = sangiulianoClimbOffset(x, z);

  // Salita di Via Sangiuliano carriageway strip takes precedence over surrounding block gaps
  if (x < SANGIULIANO_START_X && x >= -162 && Math.abs(z - SANGIULIANO_Z) <= 3.7) {
    return 0.052 + climb;
  }

  // Curved/angled polyline street roadways sit cleanly at asphalt elevation (0.066)
  if (isPointOnPolylineRoad(x, z, 0.25)) {
    return 0.066 + climb;
  }

  if (!_heightGrid) _heightGrid = createBlockGrid(BLOCKS);
  const gx = Math.floor((x - CITY_BOUNDS.xMin) / GRID_CELL);
  const gz = Math.floor((z - CITY_BOUNDS.zMin) / GRID_CELL);
  if (gx >= 0 && gx < GRID_COLS && gz >= 0 && gz < GRID_ROWS) {
    const cell = _heightGrid[gz * GRID_COLS + gx];
    for (let i = 0; i < cell.length; i++) {
      const b = cell[i];
      const eff = effectiveBlockDims(b);
      if (
        x >= b.x - eff.w / 2 && x <= b.x + eff.w / 2 &&
        z >= b.z - eff.d / 2 && z <= b.z + eff.d / 2
      ) {
        if (b.type === 'plaza' || b.type === 'docks') return PAVE_Y + climb;
        if (b.type === 'park') {
          if (Math.abs(x - b.x) <= (b.w - 5.5) / 2 && Math.abs(z - b.z) <= (b.d - 5.5) / 2) {
            return sidewalk + 0.018 + climb;
          }
        } else if (b.style === 'courtyard') {
          if (Math.abs(x - b.x) <= (b.w - 16) / 2 && Math.abs(z - b.z) <= (b.d - 16) / 2) {
            return sidewalk + 0.018 + climb;
          }
        }
        return sidewalk + climb;
      }
    }
  }
  // Avenue asphalt strips slightly above base asphalt
  if (Math.abs(x) <= 6.25 && z <= -59.5 && z >= -1250) return 0.045;
  if (
    Math.abs(x - VILLA_BELLINI_LAYOUT.santEuplio.x) <= VILLA_BELLINI_LAYOUT.santEuplio.w * 0.5 &&
    z >= VILLA_BELLINI_LAYOUT.santEuplio.spanMinZ &&
    z <= VILLA_BELLINI_LAYOUT.santEuplio.spanMaxZ
  ) {
    return 0.045;
  }
  if (Math.abs(z - CATANIA_Z.vialeReginaMargherita) <= 3.6 && x >= -100 && x <= 6) return 0.045;
  if (Math.abs(z - SANGIULIANO_Z) <= 4.75 && Math.abs(x) <= 162) return 0.045 + climb;
  if (Math.abs(z - STESICORO_Z) <= 6.75 && x >= 38 && x <= 170) return 0.045;
  if (Math.abs(z - CATANIA_Z.circonvallazione) <= 6.75 && x >= -205 && x <= CORSO_METRICS.lungomareX + 4) return 0.045;

  // Outside Hero City core: defer to OSM Catania road/ground height if active
  if (
    _activeOsmStreamer &&
    (x < CITY_BOUNDS.xMin || x > CITY_BOUNDS.xMax || z < CITY_BOUNDS.zMin || z > CITY_BOUNDS.zMax)
  ) {
    return _activeOsmStreamer.getOsmGroundHeight(x, z);
  }
  return 0.02 + climb;
}