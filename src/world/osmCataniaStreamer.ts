import * as THREE from 'three';
import type { AABB } from './City';
import {
  makeAsphaltTexture,
  makeFacadeBumpMap,
  makeFacadeEmissiveMap,
  makeFacadeRoughnessMap,
  makeFacadeTexture,
  makeRoofBumpMap,
  makeRoofRoughnessMap,
  makeRoofTexture,
} from './Textures';
import {
  LANDMARK_ZONES,
  clipPolylineOutsideMasks,
  isPointInMonumentalRoadMask,
  isPolygonExcludedFromOSM,
} from './cataniaMasks';
import { isPointInExpandedVillaBellini } from './sectors/villaBelliniLayout';
import { isPointInSea } from './cataniaCoastline';
import { markCollidersDirty } from './colliderGrid';
import { pointInOBB, pointInPolygon2D, polygonToCollider } from './orientedFrame';
import { STRUCTURE_BY_ID } from './cataniaRegistry';
import {
  findNearestDistrictWithinRadius,
  isRealOsmStreetName,
  resolveNearestOsmStreet,
  type NamedRoadCandidate,
} from './osmStreetResolver';
import {
  getLightweightBasolatoLavicoMaterial,
  getLimestoneTrimMaterial,
} from './urban/cataniaMaterials';
import {
  BASOLATO_TILE_METERS,
  splitRoadPolylineForBasolato,
} from './urban/viaEtneaBasolato';
import type { WorkerChunkResponse, WorkerLod1Buffers } from './workers/osmChunkWorker';
import { mulberry32 } from '../utils';
import { mountStreamedParkGrassCarpet, type StreamedGrassSample } from './natureGlbLoader';

export interface OsmBuildingRecord {
  id: number;
  fp: [number, number][];
  h: number;
  s: number; // 0=storico, 1=moderno, 2=civico, 3=industriale
  p: number; // 0..7 palette index
  est?: number;
}

export interface OsmRoadRecord {
  c: string;
  w: number;
  pts: [number, number][];
  n?: string;
}

export interface OsmParkRecord {
  k: string;
  fp: [number, number][];
}

export interface OsmChunkData {
  cx: number;
  cz: number;
  b: OsmBuildingRecord[];
  r: OsmRoadRecord[];
  p: OsmParkRecord[];
}

export interface OsmManifestChunkEntry {
  cx: number;
  cz: number;
  file: string;
  buildings: number;
  roads: number;
  parks: number;
}

export interface OsmManifest {
  version: number;
  attribution: string;
  chunkSize: number;
  worldBounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  };
  stats: {
    chunks: number;
    buildings: number;
    roads: number;
    parks: number;
    districts: number;
  };
  chunks: OsmManifestChunkEntry[];
}

export interface CataniaDistrictEntry {
  name: string;
  place: string;
  lat: number;
  lon: number;
  x: number;
  z: number;
  r: number;
}

export interface OsmNetworkRoad {
  name: string;
  c: string;
  w: number;
  pts: [number, number][];
  minX?: number;
  maxX?: number;
  minZ?: number;
  maxZ?: number;
}

export interface StreamerTelemetry {
  ready: boolean;
  lod0Chunks: number;
  lod1Chunks: number;
  pendingFetches: number;
  pendingBuilds: number;
  activeOsmColliders: number;
  totalManifestBuildings: number;
  totalManifestChunks: number;
}

type ChunkLodState = 'none' | 'lod0' | 'lod1';

interface ManagedChunk {
  entry: OsmManifestChunkEntry;
  key: string;
  data: OsmChunkData | null;
  workerLod1: WorkerLod1Buffers | null;
  fetching: boolean;
  failed: boolean;
  lod: ChunkLodState;
  desiredLod: ChunkLodState;
  lod0Group: THREE.Group | null;
  lod1Mesh: THREE.Mesh | null;
  aabbs: AABB[];
}

// Staggered Y layers to guarantee ZERO Z-fighting across all OSM & Hero surfaces
const OSM_ROAD_Y = 0.04;
const OSM_PARK_Y = 0.10;
const OSM_BUILDING_BASE_Y = 0.0;

const DEFAULT_LOD0_RADIUS = 1; // Chebyshev <= 1 (~320-480 m detailed textured blocks at 1:1)
const DEFAULT_LOD1_RADIUS = 4; // Chebyshev 2..4 (~640-1280 m horizon blocks at 1:1)
const DEFAULT_UNLOAD_RADIUS = 5; // Chebyshev > 5 -> unload & dispose geometries
const MAX_CONCURRENT_FETCHES = 4;
const MAX_BUILDS_PER_FRAME = 1;

// Catania authentic Sicilian Baroque / 19th-century architectural color palettes per style bucket
const STYLE_HEX: readonly [string, string][] = [
  ['#d8c39e', '#e6d5b8'], // 0: Storico / Centro (light ochre & pale yellow Sicilian Baroque plaster)
  ['#d9b8a9', '#cfd2d4'], // 1: Moderno / Residenziale (antique rose & warm light gray plaster)
  ['#e6d5b8', '#f0ede6'], // 2: Civico / Monumentale (pale Syracuse limestone & warm cream)
  ['#9ea3a8', '#868b92'], // 3: Industriale / Porto (cool concrete & Etna basalt gray)
];

const LOD1_STYLE_COLORS: readonly THREE.Color[] = [
  new THREE.Color(0xd8c39e),
  new THREE.Color(0xd9b8a9),
  new THREE.Color(0xe6d5b8),
  new THREE.Color(0x8e939a),
];

interface GeoBuilderBuf {
  pos: number[];
  norm: number[];
  uv: number[];
  col?: number[];
}

function makeBuf(withColors = false): GeoBuilderBuf {
  return withColors ? { pos: [], norm: [], uv: [], col: [] } : { pos: [], norm: [], uv: [] };
}

function finalizeBuf(buf: GeoBuilderBuf): THREE.BufferGeometry | null {
  if (buf.pos.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.norm, 3));
  if (buf.uv.length > 0) {
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uv, 2));
  }
  if (buf.col && buf.col.length > 0) {
    geo.setAttribute('color', new THREE.Float32BufferAttribute(buf.col, 3));
  }
  geo.computeBoundingSphere();
  return geo;
}

function pushTri(
  buf: GeoBuilderBuf,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number,
  nx: number,
  ny: number,
  nz: number,
  au: number,
  av: number,
  bu: number,
  bv: number,
  cu: number,
  cv: number,
  col?: THREE.Color,
) {
  buf.pos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
  buf.norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  buf.uv.push(au, av, bu, bv, cu, cv);
  if (buf.col && col) {
    buf.col.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b);
  }
}

/** Ensure consistent positive signed area in XZ so outward wall normals always point out. */
function normalizeFootprintWinding(fp: [number, number][]): [number, number][] {
  let area2 = 0;
  for (let i = 0; i < fp.length; i++) {
    const a = fp[i];
    const b = fp[(i + 1) % fp.length];
    area2 += a[0] * b[1] - b[0] * a[1];
  }
  return area2 < 0 ? fp.slice().reverse() : fp;
}

/** Fast direct BufferGeometry extrusion for a single building into wall & roof buffers. */
function appendBuildingGeometry(
  b: OsmBuildingRecord,
  wallBuf: GeoBuilderBuf,
  roofBuf: GeoBuilderBuf,
  col?: THREE.Color,
  roofCol?: THREE.Color,
) {
  const fp = normalizeFootprintWinding(b.fp);
  const n = fp.length;
  if (n < 3) return;

  const y0 = OSM_BUILDING_BASE_Y;
  const y1 = OSM_BUILDING_BASE_Y + b.h;

  // Walls: with positive shoelace area in (x, z) (clockwise looking down +Y),
  // edge (x0,z0)->(x1,z1) has outward horizontal normal (dz, 0, -dx) normalized!
  // Let's double-check on square (0,0)->(0,1)->(1,1)->(1,0):
  // area2 = (0*1-0) + (0*1-1*1) + (1*0-1*1) + (1*0-0) = -2 -> reversed to (1,0)->(1,1)->(0,1)->(0,0) (area2=+2).
  // Edge (1,0)->(1,1): dx=0, dz=+1 -> outward is (+1, 0, 0) = (dz, 0, -dx). Correct!
  // Front-face CCW from outside looking at +X: (x0,y0,z0) -> (x0,y1,z0) -> (x1,y1,z1) and (x0,y0,z0)->(x1,y1,z1)->(x1,y0,z1).
  let uCursor = 0;
  for (let i = 0; i < n; i++) {
    const p0 = fp[i];
    const p1 = fp[(i + 1) % n];
    const dx = p1[0] - p0[0];
    const dz = p1[1] - p0[1];
    const edgeLen = Math.hypot(dx, dz);
    if (edgeLen < 0.05) continue;

    const nx = dz / edgeLen;
    const nz = -dx / edgeLen;
    const u0 = uCursor / 11.0;
    const u1 = (uCursor + edgeLen) / 11.0;
    const v1 = b.h / 11.0;
    uCursor += edgeLen;

    // Triangle 1 & 2 (CCW when viewed from outside)
    pushTri(
      wallBuf,
      p0[0], y0, p0[1],
      p0[0], y1, p0[1],
      p1[0], y1, p1[1],
      nx, 0, nz,
      u0, 0, u0, v1, u1, v1,
      col,
    );
    pushTri(
      wallBuf,
      p0[0], y0, p0[1],
      p1[0], y1, p1[1],
      p1[0], y0, p1[1],
      nx, 0, nz,
      u0, 0, u1, v1, u1, 0,
      col,
    );
  }

  // Roof: fast-path zero-alloc triangulation for 3- and 4-vertex footprints (80%+ of OSM buildings);
  // fall back to ShapeUtils.triangulateShape only for concave/complex L-shapes & courtyards.
  const rCol = roofCol ?? col;
  const pushRoofTri = (a: [number, number], bPt: [number, number], c: [number, number]) => {
    const crossY = (bPt[0] - a[0]) * (c[1] - a[1]) - (bPt[1] - a[1]) * (c[0] - a[0]);
    if (crossY < 0) {
      pushTri(
        roofBuf,
        a[0], y1, a[1],
        bPt[0], y1, bPt[1],
        c[0], y1, c[1],
        0, 1, 0,
        a[0] / 14, a[1] / 14, bPt[0] / 14, bPt[1] / 14, c[0] / 14, c[1] / 14,
        rCol,
      );
    } else {
      pushTri(
        roofBuf,
        a[0], y1, a[1],
        c[0], y1, c[1],
        bPt[0], y1, bPt[1],
        0, 1, 0,
        a[0] / 14, a[1] / 14, c[0] / 14, c[1] / 14, bPt[0] / 14, bPt[1] / 14,
        rCol,
      );
    }
  };
  if (n === 3) {
    pushRoofTri(fp[0], fp[1], fp[2]);
  } else if (n === 4) {
    // Verify convexity before 2-triangle quad split
    const c0 = (fp[1][0] - fp[0][0]) * (fp[2][1] - fp[1][1]) - (fp[1][1] - fp[0][1]) * (fp[2][0] - fp[1][0]);
    const c1 = (fp[2][0] - fp[1][0]) * (fp[3][1] - fp[2][1]) - (fp[2][1] - fp[1][1]) * (fp[3][0] - fp[2][0]);
    const c2 = (fp[3][0] - fp[2][0]) * (fp[0][1] - fp[3][1]) - (fp[3][1] - fp[2][1]) * (fp[0][0] - fp[3][0]);
    const c3 = (fp[0][0] - fp[3][0]) * (fp[1][1] - fp[0][1]) - (fp[0][1] - fp[3][1]) * (fp[1][0] - fp[0][0]);
    if ((c0 >= 0 && c1 >= 0 && c2 >= 0 && c3 >= 0) || (c0 <= 0 && c1 <= 0 && c2 <= 0 && c3 <= 0)) {
      pushRoofTri(fp[0], fp[1], fp[2]);
      pushRoofTri(fp[0], fp[2], fp[3]);
    } else {
      const contour = fp.map(([x, z]) => new THREE.Vector2(x, z));
      const faces = THREE.ShapeUtils.triangulateShape(contour, []);
      for (let f = 0; f < faces.length; f++) {
        const [ia, ib, ic] = faces[f];
        pushRoofTri(fp[ia], fp[ib], fp[ic]);
      }
    }
  } else {
    const contour = fp.map(([x, z]) => new THREE.Vector2(x, z));
    const faces = THREE.ShapeUtils.triangulateShape(contour, []);
    for (let f = 0; f < faces.length; f++) {
      const [ia, ib, ic] = faces[f];
      pushRoofTri(fp[ia], fp[ib], fp[ic]);
    }
  }
}

/** Append a projecting Syracuse white limestone roof cornice collar around a historic OSM building. */
function appendCorniceTrim(b: OsmBuildingRecord, corniceBuf: GeoBuilderBuf) {
  const fp = normalizeFootprintWinding(b.fp);
  const n = fp.length;
  if (n < 3) return;
  const yBot = OSM_BUILDING_BASE_Y + Math.max(2.5, b.h - 0.42);
  const yTop = OSM_BUILDING_BASE_Y + b.h + 0.12;
  const out = 0.24;

  for (let i = 0; i < n; i++) {
    const p0 = fp[i];
    const p1 = fp[(i + 1) % n];
    const dx = p1[0] - p0[0];
    const dz = p1[1] - p0[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.2) continue;
    const nx = dz / len;
    const nz = -dx / len;
    const ax = p0[0] + nx * out;
    const az = p0[1] + nz * out;
    const bx = p1[0] + nx * out;
    const bz = p1[1] + nz * out;
    pushTri(corniceBuf, ax, yBot, az, ax, yTop, az, bx, yTop, bz, nx, 0, nz, 0, 0, 0, 1, 1, 1);
    pushTri(corniceBuf, ax, yBot, az, bx, yTop, bz, bx, yBot, bz, nx, 0, nz, 0, 0, 1, 1, 1, 0);
  }
}

/** Append a road ribbon polyline into a road buffer at height y with optional 1:1 metric UV tiling. */
function appendRoadRibbon(
  road: OsmRoadRecord,
  buf: GeoBuilderBuf,
  y: number,
  tileMeters = 10,
  centerU = false,
) {
  const pts = road.pts;
  if (pts.length < 2) return;
  const hw = Math.max(1.0, road.w * 0.5);
  const uL = centerU ? -hw / tileMeters : 0;
  const uR = centerU ? hw / tileMeters : (road.w / tileMeters);
  let dist = 0;

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.1) continue;

    const px = (-dz / len) * hw;
    const pz = (dx / len) * hw;
    const v0 = dist / tileMeters;
    const v1 = (dist + len) / tileMeters;
    dist += len;

    const axL = a[0] - px;
    const azL = a[1] - pz;
    const axR = a[0] + px;
    const azR = a[1] + pz;
    const bxL = b[0] - px;
    const bzL = b[1] - pz;
    const bxR = b[0] + px;
    const bzR = b[1] + pz;

    pushTri(buf, axL, y, azL, bxR, y, bzR, bxL, y, bzL, 0, 1, 0, uL, v0, uR, v1, uL, v1);
    pushTri(buf, axL, y, azL, axR, y, azR, bxR, y, bzR, 0, 1, 0, uL, v0, uR, v0, uR, v1);
  }
}

function appendParkPolygon(park: OsmParkRecord, buf: GeoBuilderBuf, y: number) {
  const fp = normalizeFootprintWinding(park.fp);
  if (fp.length < 3) return;
  const contour = fp.map(([x, z]) => new THREE.Vector2(x, z));
  const faces = THREE.ShapeUtils.triangulateShape(contour, []);
  for (let f = 0; f < faces.length; f++) {
    const [ia, ib, ic] = faces[f];
    const a = fp[ia];
    const b = fp[ib];
    const c = fp[ic];
    const crossY = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (crossY < 0) {
      pushTri(buf, a[0], y, a[1], b[0], y, b[1], c[0], y, c[1], 0, 1, 0, a[0] / 18, a[1] / 18, b[0] / 18, b[1] / 18, c[0] / 18, c[1] / 18);
    } else {
      pushTri(buf, a[0], y, a[1], c[0], y, c[1], b[0], y, b[1], 0, 1, 0, a[0] / 18, a[1] / 18, c[0] / 18, c[1] / 18, b[0] / 18, b[1] / 18);
    }
  }
}

function disposeGroupGeometries(group: THREE.Object3D) {
  group.userData.__disposed = true;
  group.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh) {
      obj.dispose();
    }
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry && !mesh.userData?.sharedGeometry) mesh.geometry.dispose();
    }
  });
}

/**
 * Spatial LOD chunk streaming engine for full-city OpenStreetMap Catania geometry.
 * Maintains 60 FPS via material-bucketed BufferGeometry merging, LOD0/LOD1 switching,
 * time-sliced builds (<=2 chunks/frame), geometry disposal on unload, and active-radius
 * AABB collider synchronization.
 */
export class OsmCataniaStreamer {
  readonly group = new THREE.Group();
  private manifest: OsmManifest | null = null;
  private districts: CataniaDistrictEntry[] = [];
  private networkRoads: OsmNetworkRoad[] = [];
  private networkRoadGrid = new Map<number, OsmNetworkRoad[]>();
  private networkStamp = 0;
  private networkStamps = new Uint32Array(0);
  private networkIndexMap = new WeakMap<OsmNetworkRoad, number>();
  private chunks = new Map<string, ManagedChunk>();
  private buildQueue: ManagedChunk[] = [];
  private activeFetches = 0;
  private isSoftwareGl: boolean;
  private lowPowerMode = false;

  // Global shared materials (NEVER disposed when individual chunks unload)
  private wallMaterials: THREE.MeshStandardMaterial[] = [];
  private roofMaterial: THREE.MeshStandardMaterial;
  private corniceMaterial: THREE.MeshStandardMaterial;
  private lod1Material: THREE.MeshStandardMaterial;
  private roadMaterial: THREE.MeshStandardMaterial;
  private historicRoadMaterial: THREE.MeshStandardMaterial;
  private cycleMaterial: THREE.MeshStandardMaterial;
  private parkMaterial: THREE.MeshStandardMaterial;

  // Tracking active collider sync so we only rebuild when player chunk or nearby chunks change
  private lastColliderChunkKey = '';
  private colliderDirty = false;
  private activeOsmColliderCount = 0;
  private lod0Count = 0;
  private lod1Count = 0;
  private lastFocusChunkKey = '';
  private chunksDirty = true;

  private lod0Radius = DEFAULT_LOD0_RADIUS;
  private lod1Radius = DEFAULT_LOD1_RADIUS;
  private unloadRadius = DEFAULT_UNLOAD_RADIUS;

  // Dedicated Web Worker for off-main-thread JSON parsing & LOD1 buffer generation
  private chunkWorker: Worker | null = null;
  private workerReqSeq = 1;
  private workerPending = new Map<number, ManagedChunk>();

  private onManifestReady?: (manifest: OsmManifest) => void;
  private disposed = false;
  private abortController: AbortController | null = typeof AbortController !== 'undefined' ? new AbortController() : null;

  private ownsRoadMaterial = true;

  constructor(
    isSoftwareGl = false,
    onManifestReady?: (manifest: OsmManifest) => void,
    sharedRoadMaterial?: THREE.MeshStandardMaterial,
  ) {
    this.isSoftwareGl = isSoftwareGl;
    if (isSoftwareGl) {
      this.lod0Radius = 1;
      this.lod1Radius = 2;
      this.unloadRadius = 3;
    }
    this.onManifestReady = onManifestReady;
    this.group.name = 'osm-catania-streamer';
    this.initChunkWorker();

    // Initialize shared global material pool (~10 materials total)
    for (let s = 0; s < STYLE_HEX.length; s++) {
      for (let v = 0; v < 2; v++) {
        const hex = STYLE_HEX[s][v];
        const cols = s === 3 ? 2 : s === 0 ? 4 : 5;
        const rows = s === 3 ? 2 : 5;
        const lit = s === 3 ? 0.14 : 0.3;
        const tex = makeFacadeTexture(hex, cols, rows, lit);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        const emissiveTex = makeFacadeEmissiveMap(hex, cols, rows, lit);
        emissiveTex.wrapS = THREE.RepeatWrapping;
        emissiveTex.wrapT = THREE.RepeatWrapping;
        const roughnessMap = makeFacadeRoughnessMap(hex, cols, rows, lit);
        roughnessMap.wrapS = THREE.RepeatWrapping;
        roughnessMap.wrapT = THREE.RepeatWrapping;
        const bumpMap = makeFacadeBumpMap(hex, cols, rows, lit);
        bumpMap.wrapS = THREE.RepeatWrapping;
        bumpMap.wrapT = THREE.RepeatWrapping;
        this.wallMaterials.push(
          new THREE.MeshStandardMaterial({
            map: tex,
            roughnessMap,
            bumpMap,
            bumpScale: 0.04,
            emissiveMap: emissiveTex,
            emissive: new THREE.Color(0xffd28a),
            emissiveIntensity: 0,
            roughness: 1.0,
            metalness: s === 3 ? 0.1 : 0.04,
          }),
        );
      }
    }

    const roofTex = makeRoofTexture('#8c7f72');
    roofTex.wrapS = THREE.RepeatWrapping;
    roofTex.wrapT = THREE.RepeatWrapping;
    const roofRough = makeRoofRoughnessMap('#8c7f72');
    roofRough.wrapS = THREE.RepeatWrapping;
    roofRough.wrapT = THREE.RepeatWrapping;
    const roofBump = makeRoofBumpMap('#8c7f72');
    roofBump.wrapS = THREE.RepeatWrapping;
    roofBump.wrapT = THREE.RepeatWrapping;
    this.roofMaterial = new THREE.MeshStandardMaterial({
      map: roofTex,
      roughnessMap: roofRough,
      bumpMap: roofBump,
      bumpScale: 0.04,
      color: 0xa49688,
      roughness: 1.0,
      metalness: 0.03,
    });
    this.corniceMaterial = getLimestoneTrimMaterial();

    this.lod1Material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02,
    });

    if (sharedRoadMaterial) {
      this.roadMaterial = sharedRoadMaterial;
      this.ownsRoadMaterial = false;
    } else {
      const asphaltTex = makeAsphaltTexture();
      asphaltTex.wrapS = THREE.RepeatWrapping;
      asphaltTex.wrapT = THREE.RepeatWrapping;
      this.roadMaterial = new THREE.MeshStandardMaterial({
        map: asphaltTex,
        color: 0xffffff,
        roughness: 0.90,
        metalness: 0.03,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      this.ownsRoadMaterial = true;
    }
    this.historicRoadMaterial = getLightweightBasolatoLavicoMaterial(true);

    this.cycleMaterial = new THREE.MeshStandardMaterial({
      color: 0x9c493b,
      roughness: 0.88,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    this.parkMaterial = new THREE.MeshStandardMaterial({
      color: 0x3b6e3f,
      roughness: 0.94,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    void this.initAsync();
  }

  private async initAsync(): Promise<void> {
    try {
      const signal = this.abortController?.signal;
      const [manRes, distRes, netRes] = await Promise.all([
        fetch('./data/catania/manifest.json', { signal }),
        fetch('./data/catania/districts.json', { signal }).catch(() => null),
        fetch('./data/catania/roads_network.json', { signal }).catch(() => null),
      ]);
      if (this.disposed) return;
      const ct = manRes.headers.get('content-type') ?? '';
      if (!manRes.ok || !ct.includes('application/json')) {
        return;
      }
      const manifest = (await manRes.json()) as OsmManifest;
      if (this.disposed) return;
      this.manifest = manifest;

      for (const entry of manifest.chunks) {
        const key = `${entry.cx}_${entry.cz}`;
        this.chunks.set(key, {
          entry,
          key,
          data: null,
          workerLod1: null,
          fetching: false,
          failed: false,
          lod: 'none',
          desiredLod: 'none',
          lod0Group: null,
          lod1Mesh: null,
          aabbs: [],
        });
      }

      if (distRes && distRes.ok) {
        const dJson = (await distRes.json()) as { districts?: CataniaDistrictEntry[] };
        if (this.disposed) return;
        if (Array.isArray(dJson.districts)) {
          this.districts = dJson.districts;
        }
      }

      if (netRes && netRes.ok) {
        const nJson = (await netRes.json()) as { roads?: OsmNetworkRoad[] };
        if (this.disposed) return;
        if (Array.isArray(nJson.roads)) {
          this.indexNetworkRoads(nJson.roads);
        }
      }

      if (this.disposed) return;
      this.colliderDirty = true;
      this.onManifestReady?.(manifest);
    } catch (err) {
      if (this.disposed) return;
      console.warn('[OsmCataniaStreamer] Failed to load OSM Catania dataset:', err);
    }
  }

  private indexNetworkRoads(roads: OsmNetworkRoad[]): void {
    // Filter/clip any stray road segments against coastline & Monumental Road Masks so 2D maps match 3D 1:1
    const cleaned: OsmNetworkRoad[] = [];
    for (let i = 0; i < roads.length; i++) {
      const r = roads[i];
      const pieces = clipPolylineOutsideMasks(r.pts, (x, z) => isPointInSea(x, z));
      for (let p = 0; p < pieces.length; p++) {
        cleaned.push({
          ...r,
          pts: pieces[p],
        });
      }
    }
    this.networkRoads = cleaned;
    this.networkRoadGrid.clear();
    this.networkIndexMap = new WeakMap<OsmNetworkRoad, number>();
    this.networkStamps = new Uint32Array(cleaned.length);
    this.networkStamp = 0;
    const cell = 64;
    const inv = 1 / cell;
    for (let i = 0; i < cleaned.length; i++) {
      const r = cleaned[i];
      this.networkIndexMap.set(r, i);
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      const hw = r.w * 0.5 + 2;
      for (let j = 0; j < r.pts.length; j++) {
        const x = r.pts[j][0];
        const z = r.pts[j][1];
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
      r.minX = minX - hw;
      r.maxX = maxX + hw;
      r.minZ = minZ - hw;
      r.maxZ = maxZ + hw;
      const minCx = Math.floor(r.minX * inv);
      const maxCx = Math.floor(r.maxX * inv);
      const minCz = Math.floor(r.minZ * inv);
      const maxCz = Math.floor(r.maxZ * inv);
      for (let cx = minCx; cx <= maxCx; cx++) {
        for (let cz = minCz; cz <= maxCz; cz++) {
          const k = (cx + 4096) * 8192 + (cz + 4096);
          let arr = this.networkRoadGrid.get(k);
          if (!arr) {
            arr = [];
            this.networkRoadGrid.set(k, arr);
          }
          arr.push(r);
        }
      }
    }
  }

  forEachNetworkRoadInAABB(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    visitor: (road: OsmNetworkRoad) => void,
  ): void {
    if (this.networkRoads.length === 0) return;
    const inv = 1 / 64;
    const minCx = Math.floor(minX * inv);
    const maxCx = Math.floor(maxX * inv);
    const minCz = Math.floor(minZ * inv);
    const maxCz = Math.floor(maxZ * inv);
    this.networkStamp++;
    if (this.networkStamp >= 0xfffffff0) {
      this.networkStamps.fill(0);
      this.networkStamp = 1;
    }
    const s = this.networkStamp;
    const stamps = this.networkStamps;
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const arr = this.networkRoadGrid.get((cx + 4096) * 8192 + (cz + 4096));
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          const r = arr[i];
          const idx = this.networkIndexMap.get(r)!;
          if (stamps[idx] === s) continue;
          stamps[idx] = s;
          if (r.maxX! < minX || r.minX! > maxX || r.maxZ! < minZ || r.minZ! > maxZ) continue;
          visitor(r);
        }
      }
    }
  }

  isPointOnNetworkRoad(x: number, z: number, extraMargin = 0.5): boolean {
    if (this.networkRoads.length === 0) return false;
    const inv = 1 / 64;
    const cx = Math.floor(x * inv);
    const cz = Math.floor(z * inv);
    const arr = this.networkRoadGrid.get((cx + 4096) * 8192 + (cz + 4096));
    if (!arr) return false;
    for (let i = 0; i < arr.length; i++) {
      const r = arr[i];
      if (x < r.minX! - extraMargin || x > r.maxX! + extraMargin || z < r.minZ! - extraMargin || z > r.maxZ! + extraMargin) continue;
      const hw = r.w * 0.5 + extraMargin;
      const hw2 = hw * hw;
      const pts = r.pts;
      for (let j = 0; j < pts.length - 1; j++) {
        const a = pts[j];
        const b = pts[j + 1];
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        const l2 = dx * dx + dz * dz;
        if (l2 < 1e-4) continue;
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
        const ex = x - (a[0] + t * dx);
        const ez = z - (a[1] + t * dz);
        if (ex * ex + ez * ez <= hw2) return true;
      }
    }
    return false;
  }

  getManifest(): OsmManifest | null {
    return this.manifest;
  }

  getDistricts(): readonly CataniaDistrictEntry[] {
    return this.districts;
  }

  getWallMaterials(): THREE.MeshStandardMaterial[] {
    return this.wallMaterials;
  }

  getAllMaterials(): THREE.MeshStandardMaterial[] {
    return [
      ...this.wallMaterials,
      this.roofMaterial,
      this.corniceMaterial,
      this.lod1Material,
      this.roadMaterial,
      this.historicRoadMaterial,
      this.cycleMaterial,
      this.parkMaterial,
    ];
  }

  getTelemetry(): StreamerTelemetry {
    return {
      ready: this.manifest !== null,
      lod0Chunks: this.lod0Count,
      lod1Chunks: this.lod1Count,
      pendingFetches: this.activeFetches,
      pendingBuilds: this.buildQueue.length,
      activeOsmColliders: this.activeOsmColliderCount,
      totalManifestBuildings: this.manifest?.stats.buildings ?? 0,
      totalManifestChunks: this.manifest?.stats.chunks ?? 0,
    };
  }

  private initChunkWorker(): void {
    if (typeof Worker === 'undefined' || typeof window === 'undefined') return;
    try {
      const worker = new Worker(new URL('./workers/osmChunkWorker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = (ev: MessageEvent<WorkerChunkResponse>) => {
        if (this.disposed) return;
        const msg = ev.data;
        const ch = this.workerPending.get(msg.id);
        if (!ch) return;
        this.workerPending.delete(msg.id);
        ch.fetching = false;
        this.activeFetches = Math.max(0, this.activeFetches - 1);

        if (msg.ok && msg.data) {
          const data = msg.data as OsmChunkData;
          ch.data = data;
          ch.workerLod1 = msg.lod1 ?? null;
          ch.aabbs = this.computeChunkAABBs(data);
          this.colliderDirty = true;
          this.chunksDirty = true;
          if (ch.desiredLod !== 'none' && !this.buildQueue.includes(ch)) {
            this.buildQueue.push(ch);
          }
        } else {
          // Retry once via main-thread fetch fallback if worker relative fetch failed
          this.fetchChunkDirect(ch);
        }
      };
      worker.onerror = () => {
        // Gracefully disable worker on error and fall back to main-thread fetch for pending items
        const pending = [...this.workerPending.values()];
        this.workerPending.clear();
        try { worker.terminate(); } catch { /* ignore */ }
        this.chunkWorker = null;
        for (const ch of pending) {
          ch.fetching = false;
          this.activeFetches = Math.max(0, this.activeFetches - 1);
          this.fetchChunkDirect(ch);
        }
      };
      this.chunkWorker = worker;
    } catch {
      this.chunkWorker = null;
    }
  }

  /**
   * Toggle reduced park grass density for low-power / battery-saver mode.
   */
  setLowPowerMode(lowPower: boolean): void {
    if (this.lowPowerMode === lowPower) return;
    this.lowPowerMode = lowPower;
    for (const ch of this.chunks.values()) {
      if (!ch.lod0Group) continue;
      ch.lod0Group.traverse((obj) => {
        if (obj instanceof THREE.InstancedMesh && obj.name.startsWith('osm_park_grass_')) {
          const fullCount = (obj.userData.fullInstanceCount as number | undefined) ?? obj.count;
          if (obj.userData.fullInstanceCount === undefined) {
            obj.userData.fullInstanceCount = fullCount;
          }
          obj.count = lowPower ? Math.max(1, Math.floor(fullCount * 0.45)) : fullCount;
        }
      });
    }
    this.chunksDirty = true;
  }

  /**
   * Adjusts streaming LOD radii dynamically from the user's Graphics Draw Distance slider (180..560m).
   */
  setDrawDistance(meters: number): void {
    const clamped = Math.max(180, Math.min(560, meters));
    let nextLod0 = clamped >= 500 && !this.isSoftwareGl ? 2 : 1;
    let nextLod1 = clamped <= 240 ? 2 : clamped <= 340 ? 3 : clamped <= 460 ? 4 : 5;
    if (this.isSoftwareGl) {
      nextLod0 = 1;
      nextLod1 = Math.min(nextLod1, 2);
    }
    const nextUnload = nextLod1 + 1;
    if (
      nextLod0 !== this.lod0Radius ||
      nextLod1 !== this.lod1Radius ||
      nextUnload !== this.unloadRadius
    ) {
      this.lod0Radius = nextLod0;
      this.lod1Radius = nextLod1;
      this.unloadRadius = nextUnload;
      this.chunksDirty = true;
    }
  }

  /** Terminate the background OSM chunk worker and dispose active chunk geometries & private materials. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.abortController?.abort();
    this.abortController = null;
    if (this.chunkWorker) {
      try { this.chunkWorker.terminate(); } catch { /* ignore */ }
      this.chunkWorker = null;
    }
    this.workerPending.clear();
    this.buildQueue.length = 0;
    for (const ch of this.chunks.values()) {
      this.unloadChunkMeshes(ch);
    }
    for (const mat of this.wallMaterials) mat.dispose();
    this.roofMaterial.dispose();
    this.lod1Material.dispose();
    if (this.ownsRoadMaterial) {
      this.roadMaterial.map?.dispose();
      this.roadMaterial.dispose();
    }
    this.cycleMaterial.dispose();
    this.parkMaterial.dispose();
  }

  /**
   * Call once per frame with active focal position (camera or player XZ).
   * Schedules async chunk downloads (via Web Worker when available), time-slices LOD0/LOD1 builds,
   * and unloads far chunks beyond unloadRadius.
   */
  update(focusX: number, focusZ: number): void {
    if (this.disposed || !this.manifest) return;
    const cs = this.manifest.chunkSize;
    const fcx = Math.floor(focusX / cs);
    const fcz = Math.floor(focusZ / cs);
    const focusKey = `${fcx}_${fcz}`;

    if (focusKey !== this.lastFocusChunkKey || this.chunksDirty) {
      this.lastFocusChunkKey = focusKey;
      this.chunksDirty = false;

      const fetchCandidates: { chunk: ManagedChunk; dist: number }[] = [];

      for (const ch of this.chunks.values()) {
        const dist = Math.max(Math.abs(ch.entry.cx - fcx), Math.abs(ch.entry.cz - fcz));
        let desired: ChunkLodState = 'none';
        if (dist <= this.lod0Radius) desired = 'lod0';
        else if (dist <= this.lod1Radius) desired = 'lod1';

        ch.desiredLod = desired;

        // Unload chunks strictly beyond unloadRadius
        if (dist > this.unloadRadius && ch.lod !== 'none') {
          this.unloadChunkMeshes(ch);
          continue;
        }

        if (desired === 'none') {
          // Hysteresis zone (dist === unloadRadius): keep existing LOD until > unloadRadius
          continue;
        }

        if (!ch.data) {
          if (!ch.fetching && !ch.failed) {
            fetchCandidates.push({ chunk: ch, dist });
          }
          continue;
        }

        // Data ready: transition LOD if needed
        if (ch.lod !== desired) {
          if (!this.buildQueue.includes(ch)) {
            this.buildQueue.push(ch);
          }
        }
      }

      // Prioritize closest chunks for HTTP fetching
      if (fetchCandidates.length > 0 && this.activeFetches < MAX_CONCURRENT_FETCHES) {
        fetchCandidates.sort((a, b) => a.dist - b.dist);
        for (let i = 0; i < fetchCandidates.length && this.activeFetches < MAX_CONCURRENT_FETCHES; i++) {
          this.startFetchChunk(fetchCandidates[i].chunk);
        }
      }
      if (fetchCandidates.length > 0) {
        // More chunks still need fetching once active slots free up
        this.chunksDirty = true;
      }
    }

    // Time-sliced mesh construction (max 1 chunk per frame)
    if (this.buildQueue.length > 0) {
      // Prioritize LOD0 builds closest to focus
      this.buildQueue.sort((a, b) => {
        const da = Math.max(Math.abs(a.entry.cx - fcx), Math.abs(a.entry.cz - fcz));
        const db = Math.max(Math.abs(b.entry.cx - fcx), Math.abs(b.entry.cz - fcz));
        return da - db;
      });

      let built = 0;
      while (this.buildQueue.length > 0 && built < MAX_BUILDS_PER_FRAME) {
        const ch = this.buildQueue.shift()!;
        if (!ch.data || ch.desiredLod === 'none' || ch.lod === ch.desiredLod) continue;
        this.applyChunkLod(ch, ch.desiredLod);
        built++;
      }
    }
  }

  private startFetchChunk(ch: ManagedChunk): void {
    if (this.chunkWorker && typeof window !== 'undefined') {
      ch.fetching = true;
      this.activeFetches++;
      const id = this.workerReqSeq++;
      this.workerPending.set(id, ch);
      const url = new URL(`./data/catania/chunks/${ch.entry.file}`, window.location.href).href;
      this.chunkWorker.postMessage({ id, url });
      return;
    }
    this.fetchChunkDirect(ch);
  }

  private fetchChunkDirect(ch: ManagedChunk): void {
    if (this.disposed) return;
    ch.fetching = true;
    this.activeFetches++;
    fetch(`./data/catania/chunks/${ch.entry.file}`, { signal: this.abortController?.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data: OsmChunkData) => {
        if (this.disposed) return;
        ch.data = data;
        ch.aabbs = this.computeChunkAABBs(data);
        ch.fetching = false;
        this.activeFetches = Math.max(0, this.activeFetches - 1);
        this.colliderDirty = true;
        this.chunksDirty = true;
        if (ch.desiredLod !== 'none' && !this.buildQueue.includes(ch)) {
          this.buildQueue.push(ch);
        }
      })
      .catch(() => {
        if (this.disposed) return;
        ch.fetching = false;
        ch.failed = true;
        this.activeFetches = Math.max(0, this.activeFetches - 1);
        this.chunksDirty = true;
      });
  }

  private computeChunkAABBs(data: OsmChunkData): AABB[] {
    const out: AABB[] = [];
    for (let i = 0; i < data.b.length; i++) {
      const fp = data.b[i].fp;
      if (isPolygonExcludedFromOSM(fp, 3)) continue;
      const col = polygonToCollider(fp, 1.0);
      if (col) out.push(col);
    }
    return out;
  }

  private unloadChunkMeshes(ch: ManagedChunk): void {
    if (ch.lod === 'lod0') this.lod0Count = Math.max(0, this.lod0Count - 1);
    else if (ch.lod === 'lod1') this.lod1Count = Math.max(0, this.lod1Count - 1);

    if (ch.lod0Group) {
      this.group.remove(ch.lod0Group);
      disposeGroupGeometries(ch.lod0Group);
      ch.lod0Group = null;
    }
    if (ch.lod1Mesh) {
      this.group.remove(ch.lod1Mesh);
      ch.lod1Mesh.geometry.dispose();
      ch.lod1Mesh = null;
    }
    ch.lod = 'none';
  }

  private applyChunkLod(ch: ManagedChunk, target: 'lod0' | 'lod1'): void {
    const prev = ch.lod;
    if (prev === target) return;
    if (prev === 'lod0') this.lod0Count = Math.max(0, this.lod0Count - 1);
    else if (prev === 'lod1') this.lod1Count = Math.max(0, this.lod1Count - 1);

    if (target === 'lod0') {
      if (ch.lod1Mesh) {
        this.group.remove(ch.lod1Mesh);
        ch.lod1Mesh.geometry.dispose();
        ch.lod1Mesh = null;
      }
      if (!ch.lod0Group && ch.data) {
        ch.lod0Group = this.buildLod0Group(ch.data);
        this.group.add(ch.lod0Group);
      }
      ch.lod = 'lod0';
      this.lod0Count++;
    } else {
      if (ch.lod0Group) {
        this.group.remove(ch.lod0Group);
        disposeGroupGeometries(ch.lod0Group);
        ch.lod0Group = null;
      }
      if (!ch.lod1Mesh && ch.data) {
        ch.lod1Mesh = this.buildLod1Mesh(ch.data, ch.workerLod1);
        if (ch.lod1Mesh) this.group.add(ch.lod1Mesh);
      }
      ch.lod = 'lod1';
      this.lod1Count++;
    }
  }

  private buildLod0Group(data: OsmChunkData): THREE.Group {
    const g = new THREE.Group();
    g.name = `osm-lod0-${data.cx}_${data.cz}`;

    const wallBufs: GeoBuilderBuf[] = this.wallMaterials.map(() => makeBuf(false));
    const roofBuf = makeBuf(false);
    const corniceBuf = makeBuf(false);
    const roadBuf = makeBuf(false);
    const basolatoBuf = makeBuf(false);
    const cycleBuf = makeBuf(false);
    const parkBuf = makeBuf(false);

    const cs = this.manifest?.chunkSize ?? 320;
    const chunkDistFromDuomo = Math.hypot((data.cx + 0.5) * cs, (data.cz + 0.5) * cs);
    const isHistoricCenterChunk = chunkDistFromDuomo < 1450;

    for (let i = 0; i < data.b.length; i++) {
      const b = data.b[i];
      if (isPolygonExcludedFromOSM(b.fp, 3)) continue;
      const bucket = Math.min(3, Math.max(0, b.s)) * 2 + (b.p & 1);
      appendBuildingGeometry(b, wallBufs[bucket], roofBuf);
      if (b.s === 0 || b.s === 2 || isHistoricCenterChunk) {
        appendCorniceTrim(b, corniceBuf);
      }
    }

    for (let i = 0; i < wallBufs.length; i++) {
      const geo = finalizeBuf(wallBufs[i]);
      if (!geo) continue;
      const mesh = new THREE.Mesh(geo, this.wallMaterials[i]);
      mesh.castShadow = !this.isSoftwareGl;
      mesh.receiveShadow = true;
      g.add(mesh);
    }

    const roofGeo = finalizeBuf(roofBuf);
    if (roofGeo) {
      const roofMesh = new THREE.Mesh(roofGeo, this.roofMaterial);
      roofMesh.receiveShadow = true;
      g.add(roofMesh);
    }

    const corniceGeo = finalizeBuf(corniceBuf);
    if (corniceGeo) {
      const corniceMesh = new THREE.Mesh(corniceGeo, this.corniceMaterial);
      corniceMesh.receiveShadow = true;
      g.add(corniceMesh);
    }

    for (let i = 0; i < data.r.length; i++) {
      const rd = data.r[i];
      const pieces = clipPolylineOutsideMasks(rd.pts, isPointInMonumentalRoadMask);
      for (let p = 0; p < pieces.length; p++) {
        if (rd.c === 'cycleway') {
          appendRoadRibbon({ ...rd, pts: pieces[p] }, cycleBuf, OSM_ROAD_Y + 0.02, 10, false);
        } else {
          const { basolatoPieces, asphaltPieces } = splitRoadPolylineForBasolato(
            pieces[p],
            rd.n,
            rd.c,
          );
          for (let k = 0; k < basolatoPieces.length; k++) {
            appendRoadRibbon(
              { ...rd, pts: basolatoPieces[k] },
              basolatoBuf,
              OSM_ROAD_Y + 0.005,
              BASOLATO_TILE_METERS,
              true,
            );
          }
          for (let k = 0; k < asphaltPieces.length; k++) {
            appendRoadRibbon(
              { ...rd, pts: asphaltPieces[k] },
              roadBuf,
              OSM_ROAD_Y,
              8,
              false,
            );
          }
        }
      }
    }
    const basolatoGeo = finalizeBuf(basolatoBuf);
    if (basolatoGeo) {
      const basolatoMesh = new THREE.Mesh(basolatoGeo, this.historicRoadMaterial);
      basolatoMesh.name = `osm-lod0-basolato-${data.cx}_${data.cz}`;
      basolatoMesh.receiveShadow = true;
      g.add(basolatoMesh);
    }
    const roadGeo = finalizeBuf(roadBuf);
    if (roadGeo) {
      const roadMesh = new THREE.Mesh(roadGeo, this.roadMaterial);
      roadMesh.receiveShadow = true;
      g.add(roadMesh);
    }
    const cycleGeo = finalizeBuf(cycleBuf);
    if (cycleGeo) {
      const cycleMesh = new THREE.Mesh(cycleGeo, this.cycleMaterial);
      cycleMesh.receiveShadow = true;
      g.add(cycleMesh);
    }

    const osmParkGrassSamples: StreamedGrassSample[] = [];
    const lowPower = this.isSoftwareGl || this.lowPowerMode;
    const maxChunkGrass = lowPower ? 150 : 420;
    const osmGrassSpacing = lowPower ? 3.6 : 2.35;
    const chunkRng = mulberry32(((data.cx + 100) * 73856093) ^ ((data.cz + 100) * 19349663));
    const osmGrassTints = [0xffffff, 0xf2ffdc, 0xe8ffd0, 0xddf5c4] as const;

    for (let i = 0; i < data.p.length; i++) {
      const park = data.p[i];
      if (park.fp.length > 0) {
        let px = 0;
        let pz = 0;
        let minX = Infinity;
        let maxX = -Infinity;
        let minZ = Infinity;
        let maxZ = -Infinity;
        for (let k = 0; k < park.fp.length; k++) {
          const [vx, vz] = park.fp[k];
          px += vx;
          pz += vz;
          if (vx < minX) minX = vx;
          if (vx > maxX) maxX = vx;
          if (vz < minZ) minZ = vz;
          if (vz > maxZ) maxZ = vz;
        }
        px /= park.fp.length;
        pz /= park.fp.length;
        // Skip flat OSM park overlays inside our sculpted 3D Villa Bellini or Ionian Sea
        if (isPointInExpandedVillaBellini(px, pz, 6) || isPointInSea(px, pz)) continue;

        appendParkPolygon(park, parkBuf, OSM_PARK_Y);

        // Populate wind-swaying 3D low grass across streamed neighborhood parks & green areas
        // (skip polygons already covered by hero landmark modules with elevated slabs)
        if (
          osmParkGrassSamples.length < maxChunkGrass &&
          !isPolygonExcludedFromOSM(park.fp) &&
          maxX - minX >= 2.2 &&
          maxZ - minZ >= 2.2
        ) {
          const areaEst = (maxX - minX) * (maxZ - minZ);
          const spacing = areaEst > 4000 ? osmGrassSpacing * 1.45 : osmGrassSpacing;
          const jitter = spacing * 0.4;
          for (let gx = minX + spacing * 0.35; gx <= maxX - spacing * 0.2; gx += spacing) {
            for (let gz = minZ + spacing * 0.35; gz <= maxZ - spacing * 0.2; gz += spacing) {
              if (osmParkGrassSamples.length >= maxChunkGrass) break;
              const sx = gx + (chunkRng() - 0.5) * 2 * jitter;
              const sz = gz + (chunkRng() - 0.5) * 2 * jitter;
              if (!pointInPolygon2D(sx, sz, park.fp)) continue;
              if (this.isPointOnNetworkRoad(sx, sz, 0.5)) continue;
              const roll = chunkRng();
              const key: 'grass' | 'grass_wispy' | 'clover' =
                roll < 0.6 ? 'grass' : roll < 0.88 ? 'grass_wispy' : 'clover';
              osmParkGrassSamples.push({
                key,
                x: sx,
                y: OSM_PARK_Y,
                z: sz,
                yaw: chunkRng() * Math.PI * 2,
                scale: 1.05 + chunkRng() * 0.55,
                scaleY: 0.85 + chunkRng() * 0.32,
                tintHex: osmGrassTints[Math.floor(chunkRng() * osmGrassTints.length)],
              });
            }
            if (osmParkGrassSamples.length >= maxChunkGrass) break;
          }
        }
      } else {
        appendParkPolygon(park, parkBuf, OSM_PARK_Y);
      }
    }
    const parkGeo = finalizeBuf(parkBuf);
    if (parkGeo) {
      const parkMesh = new THREE.Mesh(parkGeo, this.parkMaterial);
      parkMesh.receiveShadow = true;
      g.add(parkMesh);
    }
    if (osmParkGrassSamples.length > 0) {
      mountStreamedParkGrassCarpet(g, osmParkGrassSamples);
    }

    g.updateMatrixWorld(true);
    g.traverse((obj) => { obj.matrixAutoUpdate = false; });
    return g;
  }

  private buildLod1Mesh(data: OsmChunkData, prebuilt?: WorkerLod1Buffers | null): THREE.Mesh | null {
    // Fast zero-CPU upload path for peripheral horizon chunks pre-extruded on the Web Worker
    const cs = this.manifest?.chunkSize ?? 320;
    const chunkDist = Math.hypot((data.cx + 0.5) * cs, (data.cz + 0.5) * cs);
    if (prebuilt && chunkDist > 1800 && prebuilt.positions.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(prebuilt.positions, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(prebuilt.normals, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(prebuilt.colors, 3));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, this.lod1Material);
      mesh.name = `osm-lod1-${data.cx}_${data.cz}`;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.updateMatrixWorld(true);
      mesh.matrixAutoUpdate = false;
      return mesh;
    }

    const buf = makeBuf(true);
    const roofCol = new THREE.Color(0x988b7e);
    const tint = new THREE.Color();

    for (let i = 0; i < data.b.length; i++) {
      const b = data.b[i];
      if (isPolygonExcludedFromOSM(b.fp, 3)) continue;
      const base = LOD1_STYLE_COLORS[Math.min(3, Math.max(0, b.s))];
      const shade = 0.88 + ((b.p & 7) / 7) * 0.22;
      tint.copy(base).multiplyScalar(shade);
      appendBuildingGeometry(b, buf, buf, tint, roofCol);
    }

    const geo = finalizeBuf(buf);
    if (!geo) return null;
    const mesh = new THREE.Mesh(geo, this.lod1Material);
    mesh.name = `osm-lod1-${data.cx}_${data.cz}`;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.updateMatrixWorld(true);
    mesh.matrixAutoUpdate = false;
    return mesh;
  }

  /**
   * Synchronize ONLY OSM building AABBs within Chebyshev chunk distance <= 1 of (playerX, playerZ)
   * into city.colliders after baseColliderCount, keeping per-frame collision O(local) instead of O(30,000).
   */
  syncActiveColliders(
    targetColliders: AABB[],
    baseColliderCount: number,
    playerX: number,
    playerZ: number,
  ): void {
    if (!this.manifest) return;
    const cs = this.manifest.chunkSize;
    const pcx = Math.floor(playerX / cs);
    const pcz = Math.floor(playerZ / cs);
    const key = `${pcx}_${pcz}`;

    if (key === this.lastColliderChunkKey && !this.colliderDirty) return;
    this.lastColliderChunkKey = key;
    this.colliderDirty = false;

    targetColliders.length = baseColliderCount;
    let added = 0;

    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const ch = this.chunks.get(`${pcx + dx}_${pcz + dz}`);
        if (!ch || ch.aabbs.length === 0) continue;
        for (let i = 0; i < ch.aabbs.length; i++) {
          targetColliders.push(ch.aabbs[i]);
          added++;
        }
      }
    }
    this.activeOsmColliderCount = added;
    markCollidersDirty(targetColliders);
  }

  /** Ground elevation fallback for OSM Catania outside Hero Zones (null if off loaded roads/parks). */
  getOsmGroundHeight(x: number, z: number): number | null {
    if (!this.manifest) return null;
    const cs = this.manifest.chunkSize;
    const ch = this.chunks.get(`${Math.floor(x / cs)}_${Math.floor(z / cs)}`);
    if (!ch || !ch.data) return null;

    // Quick proximity check to loaded OSM roads in this chunk
    for (let i = 0; i < ch.data.r.length; i++) {
      const rd = ch.data.r[i];
      const hw = rd.w * 0.55;
      for (let j = 0; j < rd.pts.length - 1; j++) {
        const a = rd.pts[j];
        const b = rd.pts[j + 1];
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        const l2 = dx * dx + dz * dz;
        if (l2 < 1e-4) continue;
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
        const px = a[0] + t * dx;
        const pz = a[1] + t * dz;
        if ((x - px) * (x - px) + (z - pz) * (z - pz) <= hw * hw) {
          return OSM_ROAD_Y;
        }
      }
    }
    // Check loaded OSM parks (rendered at OSM_PARK_Y = 0.10)
    if (ch.data.p && ch.data.p.length > 0) {
      for (let i = 0; i < ch.data.p.length; i++) {
        const fp = ch.data.p[i].fp;
        if (fp.length >= 3 && pointInPolygon2D(x, z, fp)) {
          return OSM_PARK_Y;
        }
      }
    }
    return null;
  }

  /**
   * Resolves the exact real 1:1 OSM street or square name at world (x, z),
   * searching BOTH the 3x3 loaded OSM chunks (all alleys & pedestrian streets)
   * AND the city-wide indexed `roads_network.json` (instant coverage everywhere).
   */
  getNearestStreetName(x: number, z: number, maxEdgeDist = 22): string | null {
    const candidates: NamedRoadCandidate[] = [];
    const pad = maxEdgeDist + 14;

    // 1. Loaded chunks in 3x3 neighborhood (covers minor/pedestrian historic streets & chunk borders)
    if (this.manifest) {
      const cs = this.manifest.chunkSize;
      const pcx = Math.floor(x / cs);
      const pcz = Math.floor(z / cs);
      for (let dcx = -1; dcx <= 1; dcx++) {
        for (let dcz = -1; dcz <= 1; dcz++) {
          const ch = this.chunks.get(`${pcx + dcx}_${pcz + dcz}`);
          if (!ch?.data) continue;
          const roads = ch.data.r;
          for (let i = 0; i < roads.length; i++) {
            const rd = roads[i];
            if (!isRealOsmStreetName(rd.n) || rd.pts.length < 2) continue;
            // Fast AABB reject per chunk road
            let minX = Infinity;
            let maxX = -Infinity;
            let minZ = Infinity;
            let maxZ = -Infinity;
            for (let j = 0; j < rd.pts.length; j++) {
              const px = rd.pts[j][0];
              const pz = rd.pts[j][1];
              if (px < minX) minX = px;
              if (px > maxX) maxX = px;
              if (pz < minZ) minZ = pz;
              if (pz > maxZ) maxZ = pz;
            }
            if (x < minX - pad || x > maxX + pad || z < minZ - pad || z > maxZ + pad) continue;
            candidates.push({ name: rd.n, c: rd.c, w: rd.w, pts: rd.pts });
          }
        }
      }
    }

    // 2. City-wide indexed OSM road network (instant coverage even before chunks finish loading)
    this.forEachNetworkRoadInAABB(x - pad, x + pad, z - pad, z + pad, (rd) => {
      if (!isRealOsmStreetName(rd.name) || rd.pts.length < 2) return;
      candidates.push({ name: rd.name, c: rd.c, w: rd.w, pts: rd.pts });
    });

    const match = resolveNearestOsmStreet(x, z, candidates, maxEdgeDist);
    return match ? match.name : null;
  }

  /** Dynamic toponymy fallback across all of Catania (exact landmarks, real OSM streets, and districts.json). */
  getCataniaDistrictName(x: number, z: number): string | null {
    // 1. Iconic Landmarks (strict polygon when available so bounding boxes never bleed onto adjacent streets)
    for (let i = 0; i < LANDMARK_ZONES.length; i++) {
      const lm = LANDMARK_ZONES[i];
      if (lm.id === 'villa_bellini' || lm.id === 'giardino_pacini') continue;
      const spec = STRUCTURE_BY_ID[lm.id];
      if (spec?.worldPolygon) {
        if (pointInPolygon2D(x, z, spec.worldPolygon)) return lm.name;
      } else if (lm.box.obb) {
        if (pointInOBB(x, z, lm.box.obb, 0)) return lm.name;
      } else if (x >= lm.box.minX && x <= lm.box.maxX && z >= lm.box.minZ && z <= lm.box.maxZ) {
        return lm.name;
      }
    }

    // 2. Real 1:1 OSM street name (chunks + city-wide network, no misleading distant quarter suffix)
    const streetName = this.getNearestStreetName(x, z, 22);
    if (streetName) return streetName;

    // 3. Catania neighborhood/quarter from districts.json ONLY if actually inside its geographic radius
    return findNearestDistrictWithinRadius(x, z, this.districts);
  }
}
