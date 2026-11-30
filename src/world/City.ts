import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CONFIG } from '../config';
import { mulberry32, randRange, pick } from '../utils';
import {
  makeAsphaltTexture, makeCrosswalkTexture,
  makeSidewalkTexture, makeGrassTexture, makePlazaTexture,
  makeFacadeTexture, makeRoofTexture,
} from './Textures';
import type { CarType } from './CarFactory';
import {
  VILLA_BELLINI_NS_STREETS,
  VILLA_BELLINI_EW_STREETS,
  VILLA_BELLINI_BLOCKS,
  VILLA_BELLINI_LANDMARKS,
  buildVillaBelliniLandmark,
} from './sectors/villaBellini';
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

export interface AABB { minX: number; maxX: number; minZ: number; maxZ: number }
export interface CircleCollider { x: number; z: number; r: number }
export interface CarSpawn { x: number; z: number; heading: number; type: CarType }
export type CityBlockType = 'buildings' | 'park' | 'plaza' | 'monastery' | 'castle' | 'theatre' | 'docks' | 'historic-buildings';
/** 'lots' = continuous street frontage split into lots; 'courtyard' = palazzo around an inner courtyard;
 *  'church' = Chiesa di San Biagio; 'bare' = plaza slab only (decor placed by hand in buildCity) */
export type CityBlockStyle = 'lots' | 'courtyard' | 'church' | 'bare';
export interface CityBlock { x: number; z: number; w: number; d: number; type: CityBlockType; name: string; style?: CityBlockStyle }

export interface City {
  group: THREE.Group;
  colliders: AABB[];
  circles: CircleCollider[];
  parkedCars: CarSpawn[];
  roadCenters: number[];
  roadCentersNS: number[];
  roadCentersEW: number[];
  blocks: CityBlock[];
  onRoad: (x: number, z: number) => boolean;
  getGroundHeight: (x: number, z: number) => number;
  bounds: { xMin: number; xMax: number; zMin: number; zMax: number };
  landmarks: { name: string; x: number; z: number }[];
}

/* Catania — stylized reconstruction, faithful to the real Piazza del Duomo.
 * Origin (0,0) = centre of Piazza del Duomo. North = -z. East = +x.
 */

/* Streets exist only inside their span (default: whole map). The old fictional grid north of the square
 * (z -125..-30) was replaced by the real street plan of the Duomo → Piazza Università stretch of Via Etnea.
 * Scale of the satellite reference: 1 unit ≈ 2.5 m ≈ 4.9 px, world(x,z) → px(528 + 4.9x, 612 + 4.9z).
 * The real axis of Via Etnea is tilted ~10° from north; here everything stays axis-aligned (AABB colliders). */
type Span = [number, number];
const ETNEA_ZONE: Span = [-125, -30]; // z range rebuilt from the real map
const southOfEtnea: Span[] = [[-30, 1000]]; // the old fictional NS streets now exist only south of the Duomo's north edge

const NS_STREETS: { x: number; w: number; name: string; spans?: Span[] }[] = [
  { x: -37, w: 4.5, name: 'Via Plebiscito', spans: southOfEtnea },
  { x: -19, w: 4.5, name: 'Via Crociferi', spans: southOfEtnea },
  { x: 0, w: 9, name: 'Via Etnea' },
  { x: 19, w: 4.5, name: 'Via Maria Callas', spans: southOfEtnea },
  { x: 36, w: 4.5, name: 'Via Ventimiglia', spans: southOfEtnea },
  // — real streets of the Duomo → Piazza Università stretch —
  { x: -55, w: 4.5, name: 'Via San Giuseppe al Duomo', spans: [[-125, -30]] },
  { x: 36, w: 4.5, name: 'Via della Loggetta', spans: [[-88, -56]] },
  ...VILLA_BELLINI_NS_STREETS,
  ...TEATRO_MASSIMO_NS_STREETS,
  ...CASTELLO_URSINO_NS_STREETS,
  ...BENEDETTINI_NS_STREETS,
  ...PIAZZA_EUROPA_NS_STREETS,
];
const EW_STREETS: { z: number; w: number; name: string; xs?: Span[] }[] = [
  { z: 0, w: 5.5, name: 'Via Beato Cardinale G.B. Dusmet' },
  { z: 17, w: 5.5, name: 'Via Roma' },
  { z: 45, w: 4.5, name: 'Via Garibaldi' },
  { z: -129, w: 7, name: 'Via Sangiuliano (Quattro Canti)' },
  // — real streets of the Duomo → Piazza Università stretch —
  { z: -36, w: 5.5, name: 'Via Vittorio Emanuele II (nord del Duomo)', xs: [[0, 100]] },
  { z: -54, w: 4.5, name: 'Via Roccaforte / Via Santa Maria del Rosario', xs: [[-55, 100]] },
  { z: -90, w: 4.5, name: 'Via Collegiata', xs: [[-55, 0]] },
  // — Quattro Canti → Piazza Stesicoro (cross street position/name still to verify on the real map) —
  { z: -153, w: 4.5, name: 'Traversa (da verificare)' },
  { z: -199, w: 11, name: 'Corso Sicilia', xs: [[38, 100]] },
  ...VILLA_BELLINI_EW_STREETS,
  ...TEATRO_MASSIMO_EW_STREETS,
  ...CASTELLO_URSINO_EW_STREETS,
  ...BENEDETTINI_EW_STREETS,
  ...PIAZZA_EUROPA_EW_STREETS,
];

const PLAZA = { x0: -16.75, x1: 16.75, z0: -30, z1: -2.75 };
const PAVE_Y = 0.42; // top surface of the square's paving slab

/* Via Vittorio Emanuele II — the pedestrian E-W street crossing the square. */
const VE_STREET = { z: -25.6, w: 4.2 };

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
  t.anisotropy = 8;
  return t;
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

/** Stone material whose texture repeat matches a wall of a x b world units, so joints keep a constant size. */
const _stoneMatCache = new Map<string, THREE.MeshStandardMaterial>();
function stoneMat(kind: StoneKind, a: number, b: number): THREE.MeshStandardMaterial {
  const q = (v: number) => Math.max(1, Math.round(v * 2));
  const key = `${kind}|${q(a)}|${q(b)}`;
  const hit = _stoneMatCache.get(key);
  if (hit) return hit;
  const s = STONE[kind];
  const map = stoneTexture(kind).clone();
  map.needsUpdate = true;
  map.repeat.set(Math.max(0.25, q(a) / 2 / s.tw), Math.max(0.25, q(b) / 2 / s.th));
  const m = new THREE.MeshStandardMaterial({ map, roughness: s.rough, metalness: 0 });
  _stoneMatCache.set(key, m);
  return m;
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
  _pm = {
    limeSolid: std(0xdfd3b6, 0.8),
    lavaSolid: std(0x302f33, 0.95),
    granite: std(0x8e8f92, 0.55, 0.05),
    marble: std(0xf0ebe0, 0.42),
    marbleDS: std(0xf0ebe0, 0.42, 0, { side: THREE.DoubleSide }),
    gold: std(0xd9b24a, 0.35, 0.7, { emissive: 0x4a3a10, emissiveIntensity: 0.25 }),
    iron: std(0x1d1f22, 0.5, 0.45),
    glass: new THREE.MeshStandardMaterial({ map: windowTexture(), roughness: 0.25, metalness: 0.3 }),
    door: std(0x4f3926, 0.7),
    lead: std(0x7d8b84, 0.45, 0.35),
    terracotta: std(0xa5593a, 0.85),
    copper: std(0x5fa08a, 0.5, 0.4),
    water: new THREE.MeshStandardMaterial({ color: 0x63c6d8, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.88, emissive: 0x1c4a5a, emissiveIntensity: 0.55 }),
    sheet: new THREE.MeshStandardMaterial({ color: 0xbfeaf2, roughness: 0.1, transparent: true, opacity: 0.55, emissive: 0x2a6a7a, emissiveIntensity: 0.5, side: THREE.DoubleSide }),
    lampGlass: std(0xfff1cf, 0.35, 0, { emissive: 0xffd98a, emissiveIntensity: 1.5 }),
    red: std(0xb03a2e, 0.6),
  };
  return _pm;
}

/* ──────────────────────────────── mesh helpers ──────────────────────────────── */

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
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
  const mats = [
    stoneMat(kind, d, h), stoneMat(kind, d, h), // +x, -x
    stoneMat(kind, w, d), stoneMat(kind, w, d), // +y, -y
    stoneMat(kind, w, h), stoneMat(kind, w, h), // +z, -z
  ];
  const m = mesh(new THREE.BoxGeometry(w, h, d), mats, x, y + h / 2, z);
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
  im.castShadow = true; im.receiveShadow = true;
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
    const m = mesh(new THREE.PlaneGeometry(w, fh), new THREE.MeshStandardMaterial({ color, roughness: 0.8, side: THREE.DoubleSide }), fx + dx, fy, z);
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

/* ─────────────────────────────────────── elephant & fountain ─────────────────────────────────────── */

/** "u Liotru": black lava elephant, facing +x. ~3.9 m long, ~3 m tall (without trunk curl). */
function makeElephant(lava = true): THREE.Group {
  const g = new THREE.Group();
  const P = pm();
  const stone = new THREE.MeshStandardMaterial({ color: lava ? 0x2b2a2e : 0x8a8478, roughness: 0.97, metalness: 0.04, flatShading: true });
  const sph = (r: number, sx: number, sy: number, sz: number, x: number, y: number, z: number, mat: THREE.Material = stone, ry = 0) => {
    const m = mesh(new THREE.SphereGeometry(r, 14, 10), mat, x, y, z);
    m.scale.set(sx, sy, sz); m.rotation.y = ry; g.add(m); return m;
  };
  sph(1, 1.65, 1.12, 1.0, 0, 1.9, 0); // barrel
  sph(1, 1.0, 1.0, 0.95, -1.15, 2.0, 0); // rump
  for (const [lx, lz] of [[0.95, 0.62], [0.95, -0.62], [-1.05, 0.62], [-1.05, -0.62]]) {
    g.add(mesh(new THREE.CylinderGeometry(0.34, 0.4, 1.25, 10), stone, lx, 0.62, lz));
  }
  sph(0.9, 0.95, 1.05, 0.9, 1.7, 2.05, 0); // head
  for (const sz of [-1, 1]) sph(0.8, 0.16, 1.0, 0.9, 1.3, 2.1, sz * 1.0, stone, sz * 0.4); // ears
  for (const sz of [-1, 1]) sph(0.07, 1, 1, 1, 2.3, 2.3, sz * 0.6, P.marble); // limestone eyes
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.3, 1.75, 0), new THREE.Vector3(2.8, 1.25, 0),
    new THREE.Vector3(3.05, 0.7, 0), new THREE.Vector3(2.9, 0.3, 0),
  ]);
  for (let i = 0; i <= 9; i++) {
    const p = curve.getPoint(i / 9);
    sph(0.34 - 0.17 * (i / 9), 1, 1, 1, p.x, p.y, p.z);
  }
  for (const sz of [-1, 1]) { // tusks (limestone, added by Vaccarini)
    const t = mesh(new THREE.ConeGeometry(0.1, 0.8, 8), P.marble, 2.45, 1.55, sz * 0.45);
    t.rotation.z = -1.3; g.add(t);
  }
  const tail = mesh(new THREE.CylinderGeometry(0.04, 0.07, 1.1, 6), stone, -2.05, 1.5, 0); tail.rotation.z = 0.25; g.add(tail);
  return g;
}

/** Fontana dell'Elefante — basin, limestone pedestal, lava elephant, red-granite obelisk */
function makeElephantFountain(): THREE.Group {
  const g = new THREE.Group();
  const P = pm();
  const basin = makeBasin(3.9, 2.9, 0.6, 0.35);
  g.add(basin);
  const island = mesh(new THREE.CylinderGeometry(1, 1, 0.8, 32), P.limeSolid, 0, 0.4, 0); island.scale.set(2.5, 1, 1.9); g.add(island);
  sBox(g, 'limestone', 3.2, 0.3, 2.2, 0, 0.8, 0);
  sBox(g, 'limestone', 2.8, 1.0, 1.8, 0, 1.1, 0);
  pBox(g, P.limeSolid, 3.1, 0.2, 2.1, 0, 2.1, 0);
  for (const sz of [-1, 1]) { // river reliefs (Simeto & Amenano)
    pBox(g, P.lavaSolid, 1.9, 0.6, 0.06, 0, 1.3, sz * 0.92);
    const fig = mesh(new THREE.SphereGeometry(0.28, 10, 8), P.marble, -0.55, 1.6, sz * 0.97); fig.scale.set(1.8, 0.6, 0.4); g.add(fig);
    g.add(mesh(new THREE.SphereGeometry(0.11, 8, 6), P.marble, -0.1, 1.62, sz * 0.97));
    const fig2 = mesh(new THREE.SphereGeometry(0.28, 10, 8), P.marble, 0.55, 1.6, sz * 0.97); fig2.scale.set(1.8, 0.6, 0.4); g.add(fig2);
    g.add(mesh(new THREE.SphereGeometry(0.11, 8, 6), P.marble, 1.0, 1.62, sz * 0.97));
  }
  const ele = makeElephant(true);
  ele.position.set(-0.45, 2.3, 0);
  g.add(ele);
  const yb = 2.3 + 2.95; // top of the elephant's back
  pBox(g, P.marble, 1.9, 0.18, 1.5, -0.55, yb - 0.1, 0);
  for (const sz of [-1, 1]) pBox(g, P.marble, 1.6, 0.9, 0.07, -0.55, yb - 1.0, sz * 0.82);
  pBox(g, P.limeSolid, 0.8, 0.3, 0.8, -0.55, yb + 0.05, 0);
  const obMat = new THREE.MeshStandardMaterial({ map: obeliskTexture(), roughness: 0.6 });
  const ob = mesh(new THREE.CylinderGeometry(0.26, 0.36, 3.6, 4), obMat, -0.55, yb + 0.35 + 1.8, 0);
  ob.rotation.y = Math.PI / 4; g.add(ob);
  const tip = mesh(new THREE.ConeGeometry(0.26, 0.5, 4), new THREE.MeshStandardMaterial({ color: 0x9b4a3b, roughness: 0.6 }), -0.55, yb + 0.35 + 3.6 + 0.25, 0);
  tip.rotation.y = Math.PI / 4; g.add(tip);
  const topY = yb + 0.35 + 4.1;
  g.add(mesh(new THREE.SphereGeometry(0.3, 14, 10), P.gold, -0.55, topY + 0.28, 0)); // globe
  for (const sx of [-1, 1]) { // palm leaf & lilies
    const leaf = mesh(new THREE.ConeGeometry(0.07, 0.6, 5), P.gold, -0.55 + sx * 0.28, topY + 0.3, 0);
    leaf.rotation.z = -sx * 0.5; g.add(leaf);
  }
  pBox(g, P.gold, 0.5, 0.42, 0.05, -0.55, topY + 0.55, 0); // inscription plate (MSSHDEPQLA)
  pBox(g, P.gold, 0.07, 0.75, 0.07, -0.55, topY + 0.95, 0); // cross
  pBox(g, P.gold, 0.4, 0.07, 0.07, -0.55, topY + 1.35, 0);
  return g;
}

/* ───────────────────────────────── Duomo lamp & Pescheria stall ───────────────────────────────── */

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
    arm.rotation.z = az === 0 ? Math.PI / 2 : 0; arm.rotation.x = az === 0 ? 0 : Math.PI / 2; g.add(arm);
    g.add(mesh(new THREE.SphereGeometry(0.2, 12, 10), P.lampGlass, ax, 4.62, az));
  }
  g.add(mesh(new THREE.SphereGeometry(0.22, 12, 10), P.lampGlass, 0, 4.95, 0));
  return g;
}

/** La Pescheria — marble-topped fish stall, striped awning, crates and a silver catch */
function makeStall(variant = 0): THREE.Group {
  const g = new THREE.Group();
  const P = pm();
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a6547, roughness: 0.8 });
  pBox(g, P.lavaSolid, 2.2, 0.85, 0.95, 0, 0, 0); // base
  pBox(g, P.marble, 2.5, 0.1, 1.15, 0, 0.85, 0.05); // marble counter
  pBox(g, new THREE.MeshStandardMaterial({ color: 0xcfd6da, roughness: 0.3, metalness: 0.6 }), 2.1, 0.06, 0.8, 0, 0.95, 0.05); // steel tray
  pBox(g, new THREE.MeshStandardMaterial({ color: 0xf3f6f8, roughness: 0.9 }), 2.0, 0.08, 0.7, 0, 1.0, 0.05); // crushed ice
  const fishCols = [0xb9c8d2, 0x8aa6b8, 0xc98a7a, 0xa7b7c2];
  for (let i = 0; i < 7; i++) {
    const f = mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshStandardMaterial({ color: fishCols[(i + variant) % 4], roughness: 0.35, metalness: 0.3 }),
      -0.8 + i * 0.27, 1.12, 0.05 + ((i * 37 + variant * 11) % 5 - 2) * 0.08);
    f.scale.set(1.5, 0.45, 0.5); f.rotation.y = ((i * 53 + variant * 7) % 7 - 3) * 0.15; g.add(f);
  }
  for (const [cx, col] of [[-1.55, 0x2f6fb0], [1.55, 0xc98a2f]] as [number, number][]) { // crates
    pBox(g, new THREE.MeshStandardMaterial({ color: col, roughness: 0.7 }), 0.7, 0.4, 0.55, cx, 0, 0.1);
    for (let i = 0; i < 3; i++) {
      const f = mesh(new THREE.SphereGeometry(0.15, 8, 6), new THREE.MeshStandardMaterial({ color: fishCols[i], roughness: 0.35, metalness: 0.3 }), cx - 0.18 + i * 0.18, 0.46, 0.1);
      f.scale.set(1.4, 0.5, 0.6); g.add(f);
    }
  }
  const aw = awningMat(variant % 2 ? '#c8302b' : '#2a5fa8', '#f3efe4');
  const awning = mesh(new THREE.PlaneGeometry(3.0, 1.9), aw, 0, 2.45, 0.05);
  awning.rotation.x = -Math.PI / 2 + 0.28; g.add(awning);
  pBox(g, aw, 3.0, 0.3, 0.04, 0, 1.95, 0.98); // valance
  for (const [px, pz, ph] of [[-1.35, 0.75, 2.2], [1.35, 0.75, 2.2], [-1.35, -0.55, 2.5], [1.35, -0.55, 2.5]] as [number, number, number][]) {
    pCyl(g, wood, 0.05, 0.05, ph, px, 0, pz, 6);
  }
  pBox(g, new THREE.MeshStandardMaterial({ color: 0x23282c, roughness: 0.8 }), 0.9, 0.5, 0.05, 0, 1.3, -0.6); // price board
  return g;
}

/* ───────────────────────────── Cattedrale di Sant'Agata ─────────────────────────────
 * Local frame: origin = centre of the facade's front plane at paving level,
 * +z = toward the square, the church runs back along -z.
 * Placed at (17.2, y, -22.5) with rotation.y = -PI/2 (facade faces west). */
function makeCathedral(): THREE.Group {
  const g = new THREE.Group();
  const P = pm();
  const W = 11.0, Y0 = 0.7;
  const NAVE_W = 9.2, NAVE_TOP = 10.3;
  const zEnd = -12.8, zc = -8.0; // nave end / crossing centre

  /* — sagrato: raised forecourt with steps, marble balustrade and saints — */
  sBox(g, 'lava', W + 0.5, Y0, 1.5, 0, 0, -0.35);
  sBox(g, 'limestone', W + 1.8, Y0, 2.3, 0, 0, 1.15);
  for (let k = 0; k < 2; k++) sBox(g, 'limestone', 4.8 - k * 0.5, 0.45 - k * 0.22, 0.5, 0, 0, 2.55 + k * 0.5);
  const bz = 2.15;
  for (const [a, b] of [[-6.2, -2.5], [2.5, 6.2]]) balustradeRun(g, P.marble, a, bz, b, bz, Y0, 0.95);
  for (const sx of [-1, 1]) balustradeRun(g, P.marble, sx * 6.2, 0.35, sx * 6.2, bz, Y0, 0.95);
  for (const x of [-6.2, -2.5, 2.5, 6.2]) {
    pBox(g, P.limeSolid, 0.42, 1.25, 0.42, x, Y0, bz);
    pBox(g, P.limeSolid, 0.56, 0.12, 0.56, x, Y0 + 1.25, bz);
    const st = makeSaint(1.9, P.marble, x < 0 ? -1 : 1);
    st.position.set(x, Y0 + 1.37, bz); g.add(st);
  }

  /* — first order: six granite columns (spoils of the Roman theatre), central portal — */
  sBox(g, 'limestone', W, 5.6, 1.5, 0, Y0, -1.35); // wall: y 0.7..6.3, front face z = -0.6
  const cols: [number, number][] = [[-4.8, -0.25], [-3.2, -0.25], [-1.45, -0.45], [1.45, -0.45], [3.2, -0.25], [4.8, -0.25]];
  for (const [x, z] of cols) {
    pBox(g, P.limeSolid, 0.9, 0.8, 0.9, x, Y0, z);
    addColumn(g, x, Y0 + 0.8, z, 3.4, 0.34, P.granite, P.limeSolid); // top at y = 4.9
  }
  pBox(g, P.limeSolid, W + 0.3, 0.45, 1.5, 0, 4.95, -0.35); // architrave
  sBox(g, 'limestone', W + 0.1, 0.5, 1.3, 0, 5.4, -0.5); // frieze
  pBox(g, P.limeSolid, W + 0.8, 0.4, 2.1, 0, 5.9, -0.05); // cornice
  pBox(g, P.limeSolid, 2.2, 4.3, 0.3, 0, Y0, -0.62); // portal frame
  pBox(g, P.door, 1.6, 3.2, 0.2, 0, Y0, -0.5); // door leaf
  g.add(mesh(new THREE.CircleGeometry(0.8, 20, 0, Math.PI), P.door, 0, Y0 + 3.2, -0.39));
  for (const sx of [-1, 1]) { // St Peter & St Paul in their niches
    pBox(g, P.lavaSolid, 0.95, 2.7, 0.1, sx * 2.3, Y0 + 0.9, -0.56);
    pBox(g, P.limeSolid, 0.9, 1.0, 0.7, sx * 2.3, Y0, -0.3);
    const st = makeSaint(2.2, P.marble, sx === -1 ? -1 : 1);
    st.position.set(sx * 2.3, Y0 + 1.0, -0.3); g.add(st);
    addWindow(g, sx * 4.0, 2.3, -0.6, 0.95, 2.3, { ped: 'tri' }); // outer bays
  }

  /* — second order: four columns, central arched window, saints Euplius and Birillus — */
  const W2 = 8.6;
  sBox(g, 'limestone', W2, 4.0, 1.2, 0, 6.3, -1.5); // y 6.3..10.3, front face z = -0.9
  for (const x of [-3.1, -1.1, 1.1, 3.1]) {
    pBox(g, P.limeSolid, 0.7, 0.5, 0.7, x, 6.3, -0.55);
    addColumn(g, x, 6.8, -0.55, 2.6, 0.27, P.granite, P.limeSolid); // top at y = 9.4
  }
  pBox(g, P.limeSolid, W2 + 0.4, 0.35, 1.2, 0, 9.4, -0.6);
  sBox(g, 'limestone', W2 + 0.2, 0.4, 1.0, 0, 9.75, -0.7);
  pBox(g, P.limeSolid, W2 + 0.7, 0.35, 1.6, 0, 10.15, -0.25);
  addWindow(g, 0, 7.2, -0.9, 1.3, 2.0, { ped: 'seg', sill: false });
  for (const sx of [-1, 1]) {
    pBox(g, P.lavaSolid, 0.95, 2.3, 0.1, sx * 2.1, 7.0, -0.88);
    const st = makeSaint(1.8, P.marble, sx === -1 ? -1 : 1);
    st.position.set(sx * 2.1, 7.1, -0.7); g.add(st);
    addWindow(g, sx * 3.8, 7.5, -0.9, 0.6, 1.6, { ped: 'none' });
  }

  /* — attic, pediment, volutes and the St Agatha statue — */
  sBox(g, 'limestone', 4.6, 2.2, 1.0, 0, 10.5, -1.7); // y 10.5..12.7, front face z = -1.2
  for (const sx of [-1, 1]) pBox(g, P.limeSolid, 0.4, 2.2, 0.3, sx * 2.0, 10.5, -1.05);
  const rose = mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.12, 20), P.glass, 0, 11.6, -1.15);
  rose.rotation.x = Math.PI / 2;
  g.add(rose);
  g.add(mesh(new THREE.TorusGeometry(0.7, 0.09, 8, 24), P.limeSolid, 0, 11.6, -1.12));
  pBox(g, P.limeSolid, 5.2, 0.3, 1.3, 0, 12.7, -1.0);
  triPrism(g, P.limeSolid, 5.2, 1.3, 1.0, 0, 13.0, -1.0);
  pBox(g, P.limeSolid, 0.5, 0.6, 0.5, 0, 14.3, -1.0);
  const agata = makeSaint(2.0, P.marble, 1); agata.position.set(0, 14.9, -1.0); g.add(agata);
  for (const sx of [-1, 1]) {
    pBox(g, P.limeSolid, 0.45, 0.5, 0.45, sx * 2.3, 13.0, -1.0);
    const an = makeSaint(1.3, P.marble, sx === -1 ? -1 : 1); an.position.set(sx * 2.3, 13.5, -1.0); g.add(an);
    wedge(g, P.limeSolid, 2.0, 1.6, 1.0, sx * 2.3, 10.5, -1.7, sx === -1); // volutes linking attic and second order
    wedge(g, P.limeSolid, 1.2, 1.0, 1.2, sx * 4.3, 6.3, -1.5, sx === -1); // ... and second order to first
  }

  /* — nave, transept, roofs — */
  sBox(g, 'plaster', NAVE_W, NAVE_TOP - Y0, 10.7, 0, Y0, -7.45);
  sBox(g, 'lava', NAVE_W + 0.12, 2.2, 10.8, 0, Y0, -7.45);
  gableRoof(g, P.terracotta, NAVE_W + 0.7, 2.4, 10.9, 0, NAVE_TOP, -7.45);
  sBox(g, 'plaster', 12.8, NAVE_TOP - Y0, 4.8, 0, Y0, zc);
  sBox(g, 'lava', 12.92, 2.2, 4.92, 0, Y0, zc);
  gableRoof(g, P.terracotta, 5.4, 2.2, 12.9, 0, NAVE_TOP, zc, 'x');
  for (const sx of [-1, 1]) {
    const ry = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    for (const z of [-3.9, -11.6]) addWindow(onWall(g, sx * NAVE_W / 2, 0, z, ry), 0, 5.4, 0, 0.9, 2.6, { ped: 'seg' });
    const te = onWall(g, sx * 6.4, 0, zc, ry);
    for (const wx of [-1.2, 1.2]) addWindow(te, wx, 5.2, 0, 0.9, 2.8, { ped: 'tri' });
  }

  /* — lava-stone apses, the oldest (Norman) part of the cathedral — */
  const apse = (x: number, r: number, h: number) => {
    g.add(mesh(new THREE.CylinderGeometry(r, r + 0.1, h, 18, 1, false, Math.PI / 2, Math.PI), stoneMat('lava', r * 2, h), x, Y0 + h / 2, zEnd));
    g.add(mesh(new THREE.ConeGeometry(r + 0.15, 2.0, 18, 1, false, Math.PI / 2, Math.PI), P.terracotta, x, Y0 + h + 1.0, zEnd));
  };
  apse(0, 2.7, 9.0); apse(-3.4, 1.6, 6.6); apse(3.4, 1.6, 6.6);

  /* — octagonal drum, leaden dome with ribs, lantern and cross — */
  g.add(mesh(new THREE.CylinderGeometry(3.4, 3.5, 3.0, 8), stoneMat('plaster', 7, 3), 0, NAVE_TOP + 1.5, zc));
  for (let k = 0; k < 8; k++) {
    const a = (k + 0.5) * Math.PI / 4;
    addWindow(onWall(g, Math.sin(a) * 3.2, NAVE_TOP + 0.6, zc + Math.cos(a) * 3.2, a), 0, 0, 0, 0.8, 1.7, { ped: 'seg', sill: false });
  }
  pCyl(g, P.limeSolid, 3.85, 3.85, 0.3, 0, NAVE_TOP + 3.0, zc, 24);
  const ring: [number, number][] = [];
  for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2; ring.push([Math.sin(a) * 3.6, zc + Math.cos(a) * 3.6]); }
  addBalusters(g, ring, NAVE_TOP + 3.3, 0.8, P.marble);
  const rail = mesh(new THREE.TorusGeometry(3.6, 0.07, 6, 48), P.marble, 0, NAVE_TOP + 4.15, zc);
  rail.rotation.x = Math.PI / 2; g.add(rail);
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    const st = makeSaint(1.2, P.marble, 0); st.position.set(Math.sin(a) * 3.6, NAVE_TOP + 3.3, zc + Math.cos(a) * 3.6); g.add(st);
  }
  const dBase = NAVE_TOP + 3.3;
  const dome = mesh(new THREE.SphereGeometry(3.35, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), P.lead, 0, dBase, zc);
  dome.scale.y = 0.95; g.add(dome);
  for (let k = 0; k < 4; k++) {
    const rib = mesh(new THREE.TorusGeometry(3.38, 0.07, 6, 28, Math.PI), P.limeSolid, 0, dBase, zc);
    rib.rotation.y = k * Math.PI / 4; rib.scale.y = 0.95; g.add(rib);
  }
  const ly = dBase + 3.2;
  pCyl(g, P.limeSolid, 1.1, 1.3, 0.5, 0, ly - 0.2, zc, 12);
  pCyl(g, P.iron, 0.85, 0.85, 1.5, 0, ly + 0.3, zc, 12);
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; pCyl(g, P.limeSolid, 0.09, 0.09, 1.5, Math.sin(a) * 0.95, ly + 0.3, zc + Math.cos(a) * 0.95, 8); }
  pCyl(g, P.limeSolid, 1.15, 1.15, 0.3, 0, ly + 1.8, zc, 12);
  g.add(mesh(new THREE.SphereGeometry(0.95, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), P.lead, 0, ly + 2.1, zc));
  g.add(mesh(new THREE.SphereGeometry(0.2, 10, 8), P.gold, 0, ly + 3.15, zc));
  pBox(g, P.gold, 0.08, 0.9, 0.08, 0, ly + 3.3, zc);
  pBox(g, P.gold, 0.5, 0.08, 0.08, 0, ly + 3.85, zc);

  /* — Norman-style bell tower on the south side — */
  const tx = 7.6, tz = -4.6;
  sBox(g, 'lava', 2.8, 7.6, 2.8, tx, Y0, tz);
  sBox(g, 'limestone', 2.6, 2.4, 2.6, tx, Y0 + 7.6, tz);
  for (const [dx, dz, ry] of [[1.3, 0, Math.PI / 2], [-1.3, 0, -Math.PI / 2], [0, 1.3, 0], [0, -1.3, Math.PI]] as [number, number, number][]) {
    addWindow(onWall(g, tx + dx, Y0 + 7.6, tz + dz, ry), 0, 0.5, 0, 0.9, 1.5, { ped: 'seg', sill: false });
  }
  pBox(g, P.limeSolid, 3.0, 0.3, 3.0, tx, Y0 + 10.0, tz);
  const cap = mesh(new THREE.ConeGeometry(2.1, 3.0, 4), P.copper, tx, Y0 + 10.3 + 1.5, tz); cap.rotation.y = Math.PI / 4; g.add(cap);
  g.add(mesh(new THREE.SphereGeometry(0.16, 8, 6), P.gold, tx, Y0 + 13.5, tz));
  return g;
}

/* ───────────────────────────── Palazzo degli Elefanti ─────────────────────────────
 * The town hall (Palazzo Senatorio): black lava ground floor, limestone upper
 * floors, Vaccarini's portal with balcony and coat of arms.
 * Local frame: origin = centre of the facade's front plane, +z = toward the square. */
function makePalazzo(): THREE.Group {
  const g = new THREE.Group();
  const P = pm();
  const W = 12.0, DEP = 7.4, H1 = 4.2, H2 = 4.0, H3 = 3.2;
  const top = H1 + H2 + H3; // 11.4
  sBox(g, 'lava', W, H1, DEP, 0, 0, -DEP / 2);
  sBox(g, 'limestone', W, H2 + H3, DEP, 0, H1, -DEP / 2);
  pBox(g, P.limeSolid, W + 0.3, 0.3, 0.5, 0, H1 - 0.15, 0.1); // string courses
  pBox(g, P.limeSolid, W + 0.3, 0.25, 0.4, 0, H1 + H2 - 0.12, 0.08);
  for (const sx of [-1, 1]) { // alternating quoins
    for (let i = 0; i < 8; i++) {
      const long = i % 2 === 0;
      pBox(g, i < 4 ? P.limeSolid : P.lavaSolid, long ? 0.95 : 0.6, (H1 + H2) / 8 - 0.04, 0.22,
        sx * (W / 2 - (long ? 0.475 : 0.3)), i * (H1 + H2) / 8 + 0.02, 0.06);
    }
  }
  const bays = [-4.5, -2.4, 2.4, 4.5];
  for (const x of bays) {
    addWindow(g, x, 1.1, 0, 1.0, 2.2, { ped: 'none' });
    addWindow(g, x, H1 + 0.7, 0, 1.0, 2.5, { ped: Math.abs(x) < 3 ? 'tri' : 'seg', sill: false });
    addBalcony(g, x, H1 + 0.45, 0, 1.7, 0.6);
    addWindow(g, x, H1 + H2 + 0.5, 0, 0.8, 1.7, { ped: 'none' });
  }
  // — central portal: paired columns, entablature, balcony, Faith and Justice —
  for (const sx of [-1, 1]) addColumn(g, sx * 1.4, 0, 0.55, 3.5, 0.3, P.limeSolid, P.limeSolid);
  pBox(g, P.door, 1.8, 2.5, 0.18, 0, 0, 0.02);
  g.add(mesh(new THREE.CircleGeometry(0.9, 20, 0, Math.PI), P.door, 0, 2.5, 0.12));
  pBox(g, P.limeSolid, 3.9, 0.55, 1.4, 0, 3.5, 0.3);
  addBalcony(g, 0, 4.05, 0, 4.3, 1.4);
  for (const sx of [-1, 1]) {
    const st = makeSaint(1.7, P.marble, sx === -1 ? -1 : 1);
    st.position.set(sx * 1.9, 4.23, 1.05); g.add(st);
  }
  addWindow(g, 0, H1 + 0.95, 0, 1.5, 2.7, { ped: 'seg', sill: false });
  addCoatOfArms(g, 0, H1 + H2 + 0.9, 0.12, 1.5);
  // — cornice, balustraded roof, central attic with clock, flags and the lava elephants —
  pBox(g, P.limeSolid, W + 1.0, 0.55, 1.1, 0, top - 0.55, 0.35);
  balustradeRun(g, P.limeSolid, -W / 2 - 0.2, 0.55, W / 2 + 0.2, 0.55, top, 0.9);
  for (const sx of [-1, 1]) balustradeRun(g, P.limeSolid, sx * (W / 2 + 0.2), 0.55, sx * (W / 2 + 0.2), -1.6, top, 0.9);
  pBox(g, P.limeSolid, 4.6, 1.9, 0.9, 0, top, -0.1);
  triPrism(g, P.limeSolid, 4.9, 0.9, 0.9, 0, top + 1.9, -0.1);
  const clockFace = mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 24), P.marble, 0, top + 1.0, 0.38);
  clockFace.rotation.x = Math.PI / 2;
  g.add(clockFace);
  pBox(g, P.iron, 0.05, 0.42, 0.04, 0, top + 1.0, 0.45);
  const hand = pBox(g, P.iron, 0.34, 0.05, 0.04, 0.12, top + 1.0, 0.45); hand.rotation.z = 0.5;
  addFlag(g, -2.2, top + 1.9, -0.1, 'it', 3.4);
  addFlag(g, 0.4, top + 2.8, -0.1, 'eu', 2.6);
  for (const sx of [-1, 1]) {
    const el = makeElephant(true);
    el.scale.setScalar(0.42); el.rotation.y = -Math.PI / 2;
    el.position.set(sx * 3.6, top, -0.4); g.add(el);
  }
  return g;
}

/* ───────────────────────────── Palazzo dei Chierici (Seminario) ─────────────────────────────
 * Local frame: origin = centre of the building (x, z) at paving level, +z = facade.
 * Placed at (5.6, y, -5.75) with rotation.y = PI so the facade turns north to the square. */
function makeSeminario(): THREE.Group {
  const g = new THREE.Group();
  const P = pm();
  const W = 11.5, D = 5.5, zf = D / 2, top = 11.2;
  sBox(g, 'lava', W, 4.0, D, 0, 0, 0);
  sBox(g, 'limestone', W, top - 4.0, D, 0, 4.0, 0);
  pBox(g, P.limeSolid, W + 0.3, 0.3, 0.5, 0, 3.85, zf + 0.1);
  pBox(g, P.limeSolid, W + 0.3, 0.25, 0.4, 0, 7.9, zf + 0.08);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const long = i % 2 === 0;
      pBox(g, i < 4 ? P.limeSolid : P.lavaSolid, long ? 0.95 : 0.6, top / 8 - 0.04, 0.22,
        sx * (W / 2 - (long ? 0.475 : 0.3)), i * top / 8 + 0.02, zf + 0.05);
    }
  }
  for (const x of [-4.5, -2.5, 2.5, 4.5]) {
    addWindow(g, x, 1.1, zf, 1.0, 1.9, { ped: 'none' });
    addWindow(g, x, 4.9, zf, 1.1, 2.2, { ped: x > 0 ? 'seg' : 'tri', sill: false });
    addBalcony(g, x, 4.55, zf, 1.6, 0.6);
    addWindow(g, x, 8.5, zf, 0.9, 1.6, { ped: 'none' });
  }
  // arched portal, balcony, central window
  pBox(g, P.limeSolid, 3.2, 4.4, 0.3, 0, 0, zf + 0.05);
  pBox(g, P.door, 1.9, 2.9, 0.2, 0, 0, zf + 0.17);
  g.add(mesh(new THREE.CircleGeometry(0.95, 20, 0, Math.PI), P.door, 0, 2.9, zf + 0.28));
  pBox(g, P.lavaSolid, 0.5, 0.7, 0.3, 0, 3.8, zf + 0.22); // keystone
  addBalcony(g, 0, 4.4, zf, 3.4, 1.1);
  addWindow(g, 0, 5.3, zf, 1.4, 2.4, { ped: 'seg', sill: false });
  addWindow(g, 0, 8.5, zf, 0.9, 1.6, { ped: 'none' });
  // cornice and roof balustrade
  pBox(g, P.limeSolid, W + 0.9, 0.5, 1.0, 0, top - 0.5, zf + 0.25);
  balustradeRun(g, P.limeSolid, -W / 2 - 0.1, zf + 0.4, W / 2 + 0.1, zf + 0.4, top, 0.9);
  for (const sx of [-1, 1]) balustradeRun(g, P.limeSolid, sx * (W / 2 + 0.1), zf + 0.4, sx * (W / 2 + 0.1), -zf + 0.5, top, 0.9);
  // small cupola over the roof
  pCyl(g, P.limeSolid, 1.6, 1.7, 1.0, 0.8, top, -0.4, 14);
  const cup = mesh(new THREE.SphereGeometry(1.5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), P.copper, 0.8, top + 1.0, -0.4);
  cup.scale.y = 0.85; g.add(cup);
  g.add(mesh(new THREE.SphereGeometry(0.14, 8, 6), P.gold, 0.8, top + 2.35, -0.4));
  // clock tower with conical copper roof (east end, next to Porta Uzeda)
  const tx = -4.6, tzc = 1.5, tw = 2.4;
  sBox(g, 'limestone', tw, 3.8, tw, tx, top, tzc);
  pBox(g, P.limeSolid, tw + 0.4, 0.3, tw + 0.4, tx, top + 3.8, tzc);
  const face = mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.08, 28), P.marble, tx, top + 2.3, tzc + tw / 2 + 0.03);
  face.rotation.x = Math.PI / 2; g.add(face);
  g.add(mesh(new THREE.TorusGeometry(0.8, 0.07, 8, 28), P.gold, tx, top + 2.3, tzc + tw / 2 + 0.05));
  pBox(g, P.iron, 0.06, 0.55, 0.04, tx, top + 2.3, tzc + tw / 2 + 0.1);
  const mh = pBox(g, P.iron, 0.45, 0.06, 0.04, tx + 0.18, top + 2.3, tzc + tw / 2 + 0.1); mh.rotation.z = -0.6;
  for (const [dx, dz, ry] of [[tw / 2, 0, Math.PI / 2], [-tw / 2, 0, -Math.PI / 2]] as [number, number, number][]) {
    addWindow(onWall(g, tx + dx, top, tzc + dz, ry), 0, 1.0, 0, 0.7, 1.3, { ped: 'seg', sill: false });
  }
  const cone = mesh(new THREE.ConeGeometry(1.9, 3.0, 8), P.copper, tx, top + 4.1 + 1.5, tzc); g.add(cone);
  g.add(mesh(new THREE.SphereGeometry(0.15, 8, 6), P.gold, tx, top + 7.25, tzc));
  return g;
}

/* ───────────────────────────── Porta Uzeda ─────────────────────────────
 * Great round arch (1695) closing the south-east corner of the square and
 * leading to Via Dusmet; a balustraded terrace links the Chierici palace and
 * the Diocesan Museum above it. Passage runs along z, opening 3 m wide. */
function makePortaUzeda(): THREE.Group {
  const g = new THREE.Group();
  const P = pm();
  const R = 1.5, PW = 1.8, D = 2.6, spring = 3.7;
  for (const sx of [-1, 1]) {
    const px = sx * (R + PW / 2);
    sBox(g, 'lava', PW + 0.2, 0.9, D + 0.2, px, 0, 0);
    sBox(g, 'limestone', PW, 5.8 - 0.9, D, px, 0.9, 0);
    pBox(g, P.limeSolid, PW + 0.3, 0.25, D + 0.2, px, spring - 0.25, 0); // impost
    pBox(g, P.limeSolid, 0.3, 4.9, 0.18, sx * (R + PW - 0.35), 0.9, D / 2 + 0.08); // pilasters, both faces
    pBox(g, P.limeSolid, 0.3, 4.9, 0.18, sx * (R + PW - 0.35), 0.9, -D / 2 - 0.08);
  }
  const nV = 11;
  for (let i = 0; i < nV; i++) { // alternating lava / limestone voussoirs
    const phi = Math.PI * (i + 0.5) / nV;
    const key = i === 5;
    const rr = R + 0.3;
    const vs = mesh(new THREE.BoxGeometry(0.5 * (key ? 1.35 : 1), key ? 0.9 : 0.6, D + 0.1), i % 2 ? P.lavaSolid : P.limeSolid,
      Math.cos(phi) * rr, spring + Math.sin(phi) * rr, 0);
    vs.rotation.z = phi - Math.PI / 2; g.add(vs);
  }
  sBox(g, 'limestone', 3.0, 0.5, D, 0, 5.3, 0); // spandrel above the crown
  pBox(g, P.limeSolid, 7.0, 0.3, D + 0.5, 0, 5.8, 0); // architrave
  sBox(g, 'limestone', 6.8, 0.6, D + 0.1, 0, 6.1, 0); // frieze
  pBox(g, P.limeSolid, 7.4, 0.3, D + 0.7, 0, 6.7, 0); // cornice
  for (const sz of [-1, 1]) {
    const f = onWall(g, 0, 0, sz * (D / 2 + 0.05), sz > 0 ? 0 : Math.PI);
    addCoatOfArms(f, 0, 6.4, 0.06, 0.5);
    balustradeRun(g, P.limeSolid, -3.6, sz * (D / 2 + 0.25), 3.6, sz * (D / 2 + 0.25), 7.0, 0.95);
  }
  for (const sx of [-1, 1]) {
    balustradeRun(g, P.limeSolid, sx * 3.6, -D / 2 - 0.25, sx * 3.6, D / 2 + 0.25, 7.0, 0.95);
    for (const sz of [-1, 1]) {
      pBox(g, P.limeSolid, 0.34, 1.2, 0.34, sx * 3.6, 7.0, sz * (D / 2 + 0.25));
      g.add(mesh(new THREE.SphereGeometry(0.22, 10, 8), P.limeSolid, sx * 3.6, 8.4, sz * (D / 2 + 0.25)));
    }
  }
  return g;
}

/* ───────────────────────────── Fontana dell'Amenano ─────────────────────────────
 * Carrara-marble niche (Tito Angelini, 1867): the river as a youth with a
 * cornucopia, water falling in a thin veil ("acqua a linzolu") into a basin.
 * Local frame: back wall at z = 0, the fountain opens toward +z. */
function makeAmenano(): THREE.Group {
  const g = new THREE.Group();
  const P = pm();
  const w = 4.4, hs = 3.0;
  sBox(g, 'lava', w + 1.4, 0.5, 1.0, 0, 0, -0.1); // plinth
  for (const sx of [-1, 1]) sBox(g, 'lava', 1.6, 2.2, 0.7, sx * (w / 2 + 1.0), 0.5, -0.25); // lava wing walls
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, hs); s.absarc(0, hs, w / 2, 0, Math.PI, false); s.lineTo(-w / 2, 0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: false });
  geo.translate(0, 0, -0.6);
  g.add(mesh(geo, P.marble, 0, 0.5, 0)); // arched niche
  g.add(mesh(new THREE.TorusGeometry(w / 2 + 0.04, 0.1, 6, 28, Math.PI), P.marble, 0, 0.5 + hs, 0.03)); // arch moulding
  for (const sx of [-1, 1]) pBox(g, P.marble, 0.2, hs, 0.14, sx * (w / 2 + 0.04), 0.5, 0.0);
  // statue: the Amenano as a youth holding a cornucopia
  const rock = mesh(new THREE.IcosahedronGeometry(0.8, 0), P.lavaSolid, 0, 0.5 + 2.3, -0.25);
  rock.scale.set(1.2, 0.7, 0.7);
  g.add(rock);
  pBox(g, P.marble, 0.9, 0.8, 0.6, 0, 0.5 + 2.1, -0.3);
  const youth = makeSaint(1.6, P.marble, 1); youth.position.set(0, 0.5 + 2.9, -0.3); g.add(youth);
  const horn = mesh(new THREE.ConeGeometry(0.2, 0.75, 8), P.marble, 0.42, 0.5 + 3.95, -0.2); horn.rotation.z = -1.0; g.add(horn);
  // upper half-basin, curved veil of water, lower half-pool
  const ub = makeBasin(1.5, 1.5, 0.5, 0.18, true, 28); ub.position.set(0, 0.5 + 1.6, 0); g.add(ub);
  const veil = mesh(new THREE.CylinderGeometry(1.44, 1.44, 1.1, 28, 1, true, -Math.PI / 2, Math.PI), P.sheet, 0, 0.5 + 1.0, 0);
  veil.castShadow = false; g.add(veil);
  const lb = makeBasin(2.4, 2.4, 0.6, 0.22, true, 36); lb.position.set(0, 0.5, 0); g.add(lb);
  for (const sx of [-1, 1]) { // the two newts spouting into the pool
    const nt = mesh(new THREE.SphereGeometry(0.16, 8, 6), P.lavaSolid, sx * 0.9, 0.5 + 0.85, 1.35); nt.scale.set(0.7, 0.6, 1.6); g.add(nt);
  }
  return g;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * REST OF CATANIA — generic props, other landmarks & city blocks
 * ═══════════════════════════════════════════════════════════════════════════ */

/* ═══════════════════════════ PIAZZA STESICORO ═══════════════════════════ */

/** Chiesa di San Biagio (Sant'Agata alla Fornace) — neoclassical front, built facing +z (rotate in buildCity) */
function makeChurchSanBiagio(): THREE.Group {
  const g = new THREE.Group();
  const P = pm();
  sBox(g, 'limestone', 11, 10.5, 1, 0, 0, 0);               // facade
  sBox(g, 'limestone', 10, 8.6, 14.5, 0, 0, -7.75);          // nave
  gableRoof(g, P.terracotta, 10.6, 2.2, 14.8, 0, 8.6, -7.75, 'z');
  for (const x of [-3.9, -1.3, 1.3, 3.9]) addColumn(g, x, 0, 1.4, 6.2, 0.4, P.marble, P.limeSolid); // portico
  pBox(g, P.limeSolid, 10.4, 0.7, 2.3, 0, 6.2, 1.15);        // entablature
  triPrism(g, P.limeSolid, 10.4, 2.2, 0.8, 0, 6.9, 1.2);     // pediment
  pBox(g, P.door, 2.2, 3.8, 0.2, 0, 0, 0.6);                 // main door
  for (const x of [-3.6, 3.6]) pBox(g, P.glass, 1.2, 2.2, 0.15, x, 2.2, 0.55); // side windows
  g.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

/** Roman amphitheatre — stepped elliptical cavea around a sandy arena (local origin = centre, y = slab top) */
function makeAmphitheatre(): THREE.Group {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: 0xa9916b, roughness: 0.95 });
  const sand = new THREE.MeshStandardMaterial({ color: 0x8a7658, roughness: 1 });
  const ring = (ix: number, iz: number, ox: number, oz: number, h: number) => {
    const sh = new THREE.Shape(); sh.absellipse(0, 0, ox, oz, 0, Math.PI * 2, false, 0);
    const hole = new THREE.Path(); hole.absellipse(0, 0, ix, iz, 0, Math.PI * 2, true, 0); sh.holes.push(hole);
    const m = mesh(new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: 48 }), stone);
    m.rotation.x = -Math.PI / 2; g.add(m);
  };
  ring(7, 11, 9.5, 13.5, 0.9); ring(9.5, 13.5, 12, 16, 1.8); ring(12, 16, 14.5, 18.5, 2.7);
  const arena = mesh(new THREE.CircleGeometry(1, 48), sand); arena.scale.set(7, 11, 1);
  arena.rotation.x = -Math.PI / 2; arena.position.y = 0.04; g.add(arena);
  for (let i = 0; i < 20; i++) { // surviving arcade piers on the outer ellipse
    if (i % 5 === 3) continue;
    const a = (i / 20) * Math.PI * 2;
    pBox(g, stone, 0.9, 3.4 + (i % 3) * 0.4, 0.9, Math.cos(a) * 15.2, 0, Math.sin(a) * 19.2);
  }
  return g;
}

/** Monumento a Vincenzo Bellini — stepped base, marble pedestal, bronze statue, four allegorical figures */
function makeBelliniMonument(): THREE.Group {
  const g = new THREE.Group();
  const P = pm();
  const bronze = new THREE.MeshStandardMaterial({ color: 0x4a4338, roughness: 0.5, metalness: 0.55 });
  pBox(g, P.limeSolid, 8, 0.35, 8, 0, 0, 0);
  pBox(g, P.limeSolid, 6.6, 0.35, 6.6, 0, 0.35, 0);
  pBox(g, P.limeSolid, 5.2, 0.4, 5.2, 0, 0.7, 0);
  sBox(g, 'marble', 3, 4.2, 3, 0, 1.1, 0);
  pBox(g, P.limeSolid, 3.5, 0.35, 3.5, 0, 5.3, 0);
  pCyl(g, bronze, 0.34, 0.5, 1.9, 0, 5.65, 0, 10);
  g.add(mesh(new THREE.SphereGeometry(0.3, 12, 10), bronze, 0, 7.8, 0));
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as [number, number][]) {
    const f = makeSaint(2.1, P.marble); f.position.set(sx * 2.95, 0.7, sz * 2.95); g.add(f);
  }
  return g;
}

function makeTree(rng: () => number) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.36, 1.8, 7), new THREE.MeshStandardMaterial({ color: 0x8a6547, roughness: 0.85 }));
  trunk.position.y = 0.9; trunk.castShadow = true; g.add(trunk);
  const greens = [0x4f9e5a, 0x67b96b, 0x3f8f4f, 0x7ec86e];
  for (let i = 0; i < 3; i++) {
    const r = 0.95 + rng() * 0.55;
    const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), new THREE.MeshStandardMaterial({ color: pick(rng, greens), roughness: 0.9 }));
    blob.position.set((rng() - 0.5) * 1.1, 2.0 + i * 0.75 + rng() * 0.35, (rng() - 0.5) * 1.1);
    blob.castShadow = true; g.add(blob);
  }
  return g;
}

function makeLamp() {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x34383f, roughness: 0.5, metalness: 0.25 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 4.6, 8), poleMat);
  pole.position.y = 2.3; pole.castShadow = true; g.add(pole);
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffe3b0, emissive: 0xffc978, emissiveIntensity: 1.6, roughness: 0.4 });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 10), headMat);
  head.position.y = 4.82; g.add(head);
  return g;
}

function makeBench() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0xa9704a, roughness: 0.8 });
  const seat = new THREE.Mesh(new RoundedBoxGeometry(1.9, 0.16, 0.62, 2, 0.07), wood);
  seat.position.y = 0.55; seat.castShadow = true; g.add(seat);
  const back = new THREE.Mesh(new RoundedBoxGeometry(1.9, 0.5, 0.14, 2, 0.06), wood);
  back.position.set(0, 1.0, -0.27); back.castShadow = true; g.add(back);
  const legMat = new THREE.MeshStandardMaterial({ color: 0x3f444b, roughness: 0.5, metalness: 0.2 });
  for (const sx of [-0.75, 0.75]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.5), legMat);
    leg.position.set(sx, 0.28, 0); g.add(leg);
  }
  return g;
}

function makePlanter(rng: () => number) {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new RoundedBoxGeometry(1.7, 0.85, 1.7, 2, 0.16), new THREE.MeshStandardMaterial({ color: 0xc4703f, roughness: 0.8 }));
  pot.position.y = 0.43; pot.castShadow = true; pot.receiveShadow = true; g.add(pot);
  const shrub = new THREE.Mesh(new THREE.IcosahedronGeometry(0.78, 1), new THREE.MeshStandardMaterial({ color: pick(rng, [0x5aa25a, 0x4c9453, 0x6fb464]), roughness: 0.9 }));
  shrub.position.y = 1.15; shrub.castShadow = true; g.add(shrub);
  return g;
}

/** square fortress — Castello Ursino */
function makeCastle() {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: 0x9d8d72, roughness: 0.82 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x7a6c56, roughness: 0.86 });
  const body = new THREE.Mesh(new RoundedBoxGeometry(11.4, 6.6, 10.2, 2, 0.5), stone);
  body.position.y = 3.3; body.castShadow = true; body.receiveShadow = true; g.add(body);
  for (const [tx, tz] of [[-5.3, -4.6], [5.3, -4.6], [-5.3, 4.6], [5.3, 4.6]]) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.95, 7.6, 12), dark);
    tower.position.set(tx, 3.8, tz); tower.castShadow = true; g.add(tower);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.1, 2.2, 12), new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.7 }));
    cap.position.set(tx, 9.0, tz); cap.castShadow = true; g.add(cap);
  }
  const roof = new THREE.Mesh(new RoundedBoxGeometry(12.2, 1.1, 11.0, 2, 0.4), dark);
  roof.position.y = 7.0; roof.castShadow = true; g.add(roof);
  for (const sx of [-2.9, 0, 2.9]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.0, 0.28), new THREE.MeshStandardMaterial({ color: 0x24303a, roughness: 0.3, metalness: 0.3 }));
    win.position.set(sx, 4.2, -5.14); g.add(win);
  }
  g.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

/** monastery — hall + dome + campanile */
function makeMonastery() {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: 0xcfc0a0, roughness: 0.8 });
  const hall = new THREE.Mesh(new RoundedBoxGeometry(16.5, 6.0, 7.8, 2, 0.4), stone);
  hall.position.y = 3.0; hall.castShadow = true; hall.receiveShadow = true; g.add(hall);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.6, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6f9c8e, roughness: 0.4, metalness: 0.3 }));
  dome.position.set(0, 6.0, 0); dome.castShadow = true; g.add(dome);
  const crux = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.1, 6), new THREE.MeshStandardMaterial({ color: 0xe8d9a0, roughness: 0.4, metalness: 0.5 }));
  crux.position.y = 8.8; g.add(crux);
  const campanile = new THREE.Mesh(new RoundedBoxGeometry(2.1, 8.6, 2.1, 2, 0.2), new THREE.MeshStandardMaterial({ color: 0xb09d7d, roughness: 0.8 }));
  campanile.position.set(6.6, 4.3, 2.3); campanile.castShadow = true; g.add(campanile);
  const campanileCap = new THREE.Mesh(new THREE.ConeGeometry(1.75, 1.7, 4), new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.7 }));
  campanileCap.position.set(6.6, 9.45, 2.3); campanileCap.castShadow = true; g.add(campanileCap);
  for (let i = 0; i < 6; i++) {
    const arch = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.6, 0.28), new THREE.MeshStandardMaterial({ color: 0x2b2f3a, roughness: 0.5 }));
    arch.position.set(-5.6 + i * 2.25, 2.4, 4.05); g.add(arch);
  }
  const court = new THREE.Mesh(new RoundedBoxGeometry(6.4, 0.4, 3.4, 2, 0.18), new THREE.MeshStandardMaterial({ color: 0xd9cdb0, roughness: 0.95 }));
  court.position.set(-2.2, 0.2, 6.3); court.receiveShadow = true; g.add(court);
  g.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; } });
  return g;
}

/** Teatro Massimo */
function makeTheatre() {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: 0xd9caae, roughness: 0.76 });
  const body = new THREE.Mesh(new RoundedBoxGeometry(15.8, 7.4, 8.2, 2, 0.4), stone);
  body.position.y = 3.7; body.castShadow = true; body.receiveShadow = true; g.add(body);
  const pediment = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 4.4, 2.4, 3), new THREE.MeshStandardMaterial({ color: 0xc2b191, roughness: 0.8 }));
  pediment.position.set(0, 8.6, 0.4); pediment.castShadow = true; g.add(pediment);
  for (let i = 0; i < 7; i++) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.0, 0.26), new THREE.MeshStandardMaterial({ color: 0x2b2f3a, roughness: 0.3, metalness: 0.3 }));
    win.position.set(-6.3 + i * 2.1, 3.3, 4.12); g.add(win);
  }
  const door = new THREE.Mesh(new RoundedBoxGeometry(2.1, 3.4, 0.5, 2, 0.12), new THREE.MeshStandardMaterial({ color: 0x6f4630, roughness: 0.62, metalness: 0.25 }));
  door.position.set(0, 1.7, 4.2); door.castShadow = true; g.add(door);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.6, 6), new THREE.MeshStandardMaterial({ color: 0x34383f, roughness: 0.5 }));
  pole.position.set(0, 10.6, 0.4); g.add(pole);
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 0.06), new THREE.MeshStandardMaterial({ color: 0xb03a2e, roughness: 0.5, side: THREE.DoubleSide }));
  cloth.position.set(0.78, 11.6, 0.4); g.add(cloth);
  g.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; } });
  return g;
}

/** port container stack */
function makeContainer(color: number) {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new RoundedBoxGeometry(2.6, 1.6, 6.4, 2, 0.1), new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.15 }));
  box.position.y = 0.8; box.castShadow = true; box.receiveShadow = true; g.add(box);
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(2.66, 1.56, 0.18), new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.82), roughness: 0.55, metalness: 0.2 }));
    rib.position.set(0, 0.8, -2.6 + i * 1.75); g.add(rib);
  }
  return g;
}

/** port gantry crane */
function makeCrane() {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xcf7a2e, roughness: 0.5, metalness: 0.35 });
  for (const dz of [-2.3, 2.3]) {
    for (const dx of [-2.4, 2.4]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 9.4, 0.8), steel);
      pillar.position.set(dx, 4.7, dz); pillar.castShadow = true; g.add(pillar);
    }
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(7.6, 1.0, 0.9), steel);
  beam.position.set(0, 9.7, 0); beam.castShadow = true; g.add(beam);
  const cab = new THREE.Mesh(new RoundedBoxGeometry(1.9, 1.9, 1.6, 2, 0.16), new THREE.MeshStandardMaterial({ color: 0xd8d3c8, roughness: 0.5 }));
  cab.position.set(2.4, 5.7, 0); cab.castShadow = true; g.add(cab);
  const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.6, 6), new THREE.MeshStandardMaterial({ color: 0x34383f, roughness: 0.4 }));
  hook.position.set(0, 7.9, 0); g.add(hook);
  g.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; } });
  return g;
}

function makeBuilding(rng: () => number, w: number, d: number, hgt: number, paletteIdx: number, historic = false) {
  const g = new THREE.Group();
  const pal = historic ? ['#c9a26e', '#b8905e', '#d3b385', '#c49360'] : ['#c9a26e', '#9fb6c6', '#e4c88a', '#a9bd8e', '#c49ab4', '#e0ab80', '#88b8a2', '#e8ddb0'];
  const baseCss = pal[paletteIdx % pal.length];

  const floors = Math.max(3, Math.round(hgt / 3.4));
  const cols = Math.max(2, Math.round(Math.max(w, d) / 3.4));
  const facadeTex = makeFacadeTexture(baseCss, cols, floors, historic ? 0.24 : 0.32);
  const facadeMat = new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.86, metalness: 0 });

  const body = new THREE.Mesh(new RoundedBoxGeometry(w, hgt, d, 3, 0.7), facadeMat);
  body.position.y = hgt / 2; body.castShadow = true; body.receiveShadow = true; g.add(body);

  const stoneTrim = new THREE.MeshStandardMaterial({ color: historic ? 0xe0c79e : 0xd6d0c3, roughness: 0.82 });
  const floorCount = Math.max(2, Math.floor(hgt / 4));
  for (let floor = 1; floor < floorCount; floor++) {
    const y = (hgt / floorCount) * floor;
    const belt = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.12, d + 0.22), stoneTrim);
    belt.position.y = y; belt.castShadow = true; g.add(belt);
    if (floor % 2 === 1 && w > 7) {
      const balcony = new THREE.Mesh(new THREE.BoxGeometry(Math.min(2.4, w * 0.32), 0.18, 0.62), stoneTrim);
      balcony.position.set(0, y + 0.48, d / 2 + 0.18); balcony.castShadow = true; g.add(balcony);
      for (const bx of [-0.75, 0, 0.75]) {
        const baluster = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.48, 6), stoneTrim);
        baluster.position.set(bx, y + 0.78, d / 2 + 0.39); g.add(baluster);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(Math.min(2.4, w * 0.32), 0.1, 0.1), stoneTrim);
      rail.position.set(0, y + 1.02, d / 2 + 0.39); g.add(rail);
    }
  }

  const roofLip = new THREE.Mesh(
    new RoundedBoxGeometry(w + 0.9, 0.55, d + 0.9, 2, 0.22),
    new THREE.MeshStandardMaterial({ map: makeRoofTexture(historic ? '#8a6f4d' : '#8a7f74'), roughness: 0.9 })
  );
  roofLip.position.y = hgt + 0.26; roofLip.castShadow = true; roofLip.receiveShadow = true; g.add(roofLip);

  if (historic && rng() < 0.8) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.5, d + 0.5), new THREE.MeshStandardMaterial({ color: 0xe6dcc0, roughness: 0.8 }));
    band.position.y = hgt - 1.1; band.castShadow = true; g.add(band);
    for (let i = 0; i < 2; i++) {
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.6, 0.55), new THREE.MeshStandardMaterial({ color: 0x8a6f4d, roughness: 0.85 }));
      chimney.position.set((rng() - 0.5) * (w - 2.5), hgt + 0.8, (rng() - 0.5) * (d - 2.5));
      chimney.castShadow = true; g.add(chimney);
    }
  }

  if (rng() < 0.45 && w > 8 && d > 8) {
    const sky = new THREE.Mesh(
      new RoundedBoxGeometry(2.2, 0.4, 1.3, 2, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x9fd3e8, roughness: 0.15, metalness: 0.32, emissive: 0x2c4a5a, emissiveIntensity: 0.3 })
    );
    sky.position.set((rng() - 0.5) * (w - 4.5), hgt + 0.5, (rng() - 0.5) * (d - 4.5));
    sky.castShadow = true; g.add(sky);
  }

  g.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

const BLOCKS: CityBlock[] = [

  // ————— Via Etnea: Piazza del Duomo → Piazza Università (real street plan, see ETNEA_ZONE) —————
  // West of Via Etnea (x < -4.5)
  { x: -78.6, z: -77.5, w: 42.8, d: 95, type: 'buildings', name: 'Borgo Sanzio' },
  { x: -34.75, z: -40.85, w: 36, d: 21.7, type: 'historic-buildings', style: 'lots', name: 'Via Stadio Grassi' },
  { x: -10.6, z: -44.7, w: 12.25, d: 14, type: 'historic-buildings', style: 'lots', name: 'Palazzo degli Elefanti (retro)' },
  { x: -47.8, z: -68, w: 9.9, d: 23.5, type: 'historic-buildings', style: 'lots', name: 'Via San Giuseppe al Duomo' },
  { x: -30.1, z: -68.1, w: 25.6, d: 23.7, type: 'historic-buildings', style: 'courtyard', name: 'Palazzo dell\'Università' },
  { x: -30.1, z: -83.9, w: 25.6, d: 7.7, type: 'plaza', name: 'Piazzetta Sebastiano Addamo' },
  { x: -10.9, z: -72, w: 12.8, d: 31.5, type: 'plaza', name: 'Piazza Università' },
  { x: -34.775, z: -108.6, w: 35.95, d: 32.8, type: 'historic-buildings', style: 'lots', name: 'Basilica della Collegiata' },
  { x: -10.6, z: -108.6, w: 12.25, d: 32.8, type: 'historic-buildings', style: 'lots', name: 'Via Etnea Nord Ovest' },
  // East of Via Etnea (x > 4.5)
  { x: 52.25, z: -45.25, w: 95.5, d: 13, type: 'historic-buildings', style: 'lots', name: 'Badia di Sant\'Agata' },
  { x: 6.85, z: -72, w: 4.7, d: 31.5, type: 'plaza', name: 'Piazza Università (lato est)' },
  { x: 21.5, z: -72, w: 24.55, d: 31.5, type: 'historic-buildings', style: 'courtyard', name: 'Palazzo San Giuliano' },
  { x: 69.1, z: -72, w: 61.75, d: 31.5, type: 'buildings', name: 'Piazza Scammacca' },
  { x: 10.6, z: -106.4, w: 12.25, d: 37.2, type: 'historic-buildings', style: 'lots', name: 'Via Etnea Nord Est' },
  { x: 37.4, z: -106.4, w: 41.3, d: 37.2, type: 'historic-buildings', style: 'lots', name: 'Via Vasta' },
  { x: 69.5, z: -106.4, w: 21, d: 37.2, type: 'buildings', name: 'Piazza Ogninella' },
  { x: 90, z: -96, w: 16.4, d: 9, type: 'theatre', name: 'Teatro Massimo Bellini' },
  { x: 90, z: -113.25, w: 20, d: 23.5, type: 'buildings', name: 'Via Perrotta' },

  { x: -69.6, z: -16.35, w: 60.75, d: 27.3, type: 'buildings', name: 'Civita' },
  { x: -34, z: -10, w: 13.5, d: 24, type: 'monastery', name: 'Monastero dei Benedettini' },
  { x: +69.1, z: -18, w: 61.75, d: 30.55, type: 'buildings', name: 'Centro storico' },

  { x: -69.6, z: +8.5, w: 60.75, d: 11.5, type: 'buildings', name: 'Borgo San Mauro' },
  { x: -28, z: +8.5, w: 13.5, d: 11.5, type: 'historic-buildings', name: 'Piazza Crociferi' },
  { x: -10.6, z: +8.5, w: 12.25, d: 11.5, type: 'plaza', name: 'Piazza Vincenzo Bellini' },
  { x: +10.6, z: +8.5, w: 12.25, d: 11.5, type: 'historic-buildings', name: 'Via Vittorio Emanuele Sud' },
  { x: +27.6, z: +8.5, w: 12.5, d: 11.5, type: 'historic-buildings', name: 'Borgo dei Crociferi' },
  { x: +69.1, z: +8.5, w: 61.75, d: 11.5, type: 'buildings', name: 'Centro storico est' },

  { x: -69.6, z: +31.25, w: 60.75, d: 23, type: 'buildings', name: 'Borgo Roma Sud' },
  { x: -28, z: +31.25, w: 13.5, d: 23, type: 'historic-buildings', name: 'Via Crociferi Sud' },
  { x: -12, z: +20, w: 12.25, d: 23, type: 'castle', name: 'Castello Ursino' },
  { x: +10.6, z: +31.25, w: 12.25, d: 23, type: 'historic-buildings', name: 'Borgo dei Crociferi' },
  { x: +27.6, z: +31.25, w: 12.5, d: 23, type: 'historic-buildings', name: 'Contrada' },
  { x: +69.1, z: +31.25, w: 61.75, d: 23, type: 'buildings', name: 'Contrada' },

  { x: -69.6, z: +86.1, w: 60.75, d: 77.75, type: 'buildings', name: 'Civita sud' },
  { x: -28, z: +86.1, w: 13.5, d: 77.75, type: 'buildings', name: 'Villa Artigiana' },
  { x: -10.6, z: +86.1, w: 12.25, d: 77.75, type: 'docks', name: 'Porto di Catania Sud' },
  { x: +10.6, z: +86.1, w: 12.25, d: 77.75, type: 'docks', name: 'Porto di Catania Est' },
  { x: +27.6, z: +86.1, w: 12.5, d: 77.75, type: 'docks', name: 'Porto Sud' },
  { x: +69.1, z: +86.1, w: 61.75, d: 77.75, type: 'docks', name: 'Porto di Catania' },

  // ————— Via Etnea: Quattro Canti (Via Sangiuliano) → Piazza Stesicoro —————
  { x: -67, z: -141.6, w: 66, d: 18.25, type: 'buildings', name: 'Quattro Canti ovest' },
  { x: -19.25, z: -141.6, w: 29.5, d: 18.25, type: 'historic-buildings', style: 'lots', name: 'Quattro Canti nord-ovest' },
  { x: 19.25, z: -141.6, w: 29.5, d: 18.25, type: 'historic-buildings', style: 'lots', name: 'Quattro Canti nord-est' },
  { x: 67, z: -141.6, w: 66, d: 18.25, type: 'buildings', name: 'Quattro Canti est' },
  { x: -67, z: -165.6, w: 66, d: 20.75, type: 'buildings', name: 'Via Etnea ovest' },
  { x: -19.25, z: -165.6, w: 29.5, d: 20.75, type: 'historic-buildings', style: 'lots', name: 'Via Etnea tratto nord ovest' },
  { x: 19.25, z: -165.6, w: 29.5, d: 20.75, type: 'historic-buildings', style: 'lots', name: 'Via Etnea tratto nord est' },
  { x: 67, z: -165.6, w: 66, d: 20.75, type: 'buildings', name: 'Via Etnea est' },
  // Piazza Stesicoro — west half (Roman amphitheatre + San Biagio), east half (Bellini monument), Corso Sicilia opens to the east
  { x: -23.25, z: -199, w: 37.5, d: 46, type: 'plaza', style: 'bare', name: 'Anfiteatro romano' },
  { x: -52, z: -200, w: 20, d: 20, type: 'historic-buildings', style: 'church', name: 'Chiesa di San Biagio (Sant\'Agata alla Fornace)' },
  { x: -52, z: -216, w: 20, d: 12, type: 'historic-buildings', style: 'lots', name: 'Palazzo della Borsa' },
  { x: -52, z: -183, w: 20, d: 14, type: 'historic-buildings', style: 'lots', name: 'Palazzo Tezzano' },
  { x: -81, z: -199, w: 38, d: 46, type: 'buildings', name: 'Montevergine' },
  { x: 21.25, z: -199, w: 33.5, d: 46, type: 'plaza', style: 'bare', name: 'Piazza Stesicoro (Monumento a Bellini)' },
  { x: 69, z: -213.25, w: 62, d: 17.5, type: 'historic-buildings', style: 'lots', name: 'Corso Sicilia nord' },
  { x: 69, z: -184.75, w: 62, d: 17.5, type: 'historic-buildings', style: 'lots', name: 'Corso Sicilia sud' },
  // north side of the square — Etnea continues towards Villa Bellini
  { x: 21.25, z: -233.5, w: 33.5, d: 23, type: 'historic-buildings', style: 'lots', name: 'Palazzo Paternò del Toscano' },
  { x: 69, z: -233.5, w: 62, d: 23, type: 'historic-buildings', style: 'lots', name: 'Via Etnea nord est' },
  { x: -33.25, z: -233.5, w: 57.5, d: 23, type: 'historic-buildings', style: 'lots', name: 'Via Etnea nord ovest' },
  { x: -81, z: -233.5, w: 38, d: 23, type: 'buildings', name: 'Montevergine nord' },
  ...VILLA_BELLINI_BLOCKS,
  ...TEATRO_MASSIMO_BLOCKS,
  ...CASTELLO_URSINO_BLOCKS,
  ...BENEDETTINI_BLOCKS,
  ...PIAZZA_EUROPA_BLOCKS,
];

const PLAZA_BLOCK: CityBlock = { x: 0, z: (PLAZA.z0 + PLAZA.z1) / 2, w: PLAZA.x1 - PLAZA.x0, d: PLAZA.z1 - PLAZA.z0, type: 'plaza', name: 'Piazza del Duomo' };

const LANDMARKS: City['landmarks'] = [
  { name: 'Piazza del Duomo', x: 0, z: -16.4 },
  { name: 'Cattedrale di Sant\'Agata', x: 17.2, z: -22.5 },
  { name: 'Palazzo degli Elefanti', x: -10.5, z: -30.1 },
  { name: 'Palazzo del Seminario dei Chierici', x: 5.6, z: -5.75 },
  { name: 'Fontana dell\'Elefante', x: -2.5, z: -18.9 },
  { name: 'Fontana dell\'Amenano', x: -3.6, z: -3.1 },
  { name: 'Porta Uzeda', x: 14.85, z: -2.75 },
  { name: 'La Pescheria', x: -12.4, z: -3.8 },
  { name: 'Via Vittorio Emanuele II', x: 0, z: -25.6 },
  { name: 'Monastero dei Benedettini', x: -34, z: -10 },
  { name: 'Castello Ursino', x: -12, z: 20 },
  { name: 'Via Etnea', x: 0, z: -45 },
  { name: 'Via Vittorio Emanuele II (nord del Duomo)', x: 30, z: -36 },
  { name: 'Badia di Sant\'Agata', x: 30, z: -45.25 },
  { name: 'Piazza Università', x: -10.9, z: -72 },
  { name: 'Palazzo dell\'Università', x: -30.1, z: -68.1 },
  { name: 'Palazzo San Giuliano', x: 21.5, z: -72 },
  { name: 'Basilica della Collegiata', x: -34.8, z: -108.6 },
  { name: 'Teatro Massimo Bellini', x: 90, z: -96 },
  { name: 'Piazza Vincenzo Bellini', x: -10.6, z: 8.5 },
  { name: 'Porto di Catania', x: 85, z: 86 },
  { name: 'Quattro Canti', x: 0, z: -129 },
  { name: 'Piazza Stesicoro', x: 0, z: -199 },
  { name: 'Anfiteatro romano', x: -23.25, z: -199 },
  { name: 'Monumento a Vincenzo Bellini', x: 21, z: -196 },
  { name: 'Chiesa di San Biagio (Sant\'Agata alla Fornace)', x: -52, z: -200 },
  { name: 'Corso Sicilia', x: 70, z: -199 },
  { name: 'Palazzo Paternò del Toscano', x: 21.25, z: -233.5 },
];

function makeSkyline(group: THREE.Group) {
  const silMat = new THREE.MeshStandardMaterial({ color: 0x8d9cae, roughness: 1 });
  for (let s = 0; s < 36; s++) {
    const a = (s / 36) * Math.PI * 2 + randRange(mulberry32(9000 + s), -0.08, 0.08);
    const rad = 245 + randRange(mulberry32(4000 + s), -14, 26);
    const w = randRange(mulberry32(7000 + s), 10, 24);
    const d = randRange(mulberry32(6000 + s), 10, 24);
    const h = randRange(mulberry32(5000 + s), 12, 42);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), silMat);
    m.position.set(Math.cos(a) * rad, h / 2 - 2, Math.sin(a) * rad);
    m.rotation.y = a + Math.PI / 2;
    group.add(m);
  }
  // Mount Etna — the iconic Catania mountain on the horizon (north)
  const etnaMat = new THREE.MeshStandardMaterial({ color: 0x7d6f8a, roughness: 0.95 });
  const etna = new THREE.Mesh(new THREE.ConeGeometry(72, 140, 22), etnaMat);
  etna.position.set(-20, 62, -560); group.add(etna);
  const etnaCloud = new THREE.Mesh(new THREE.ConeGeometry(42, 82, 16), new THREE.MeshStandardMaterial({ color: 0x9a8ca6, roughness: 1 }));
  etnaCloud.position.set(115, 34, -545); group.add(etnaCloud);
}

function addSidewalk(group: THREE.Group, tex: THREE.Texture, x: number, z: number, w: number, d: number) {
  const walk = new THREE.Mesh(new RoundedBoxGeometry(w, sidewalk, d, 2, 0.35), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  walk.position.set(x, sidewalk / 2, z); walk.receiveShadow = true; walk.castShadow = true;
  group.add(walk);
}

export function buildCity(): City {
  const group = new THREE.Group();
  const colliders: AABB[] = [];
  const circles: CircleCollider[] = [];
  const blocks: CityBlock[] = [];
  const landmarks: City['landmarks'] = [];

  const sidewalkTex = makeSidewalkTexture(); sidewalkTex.repeat.set(3, 3);
  const grassTex = makeGrassTexture(); grassTex.repeat.set(2, 2);
  const plazaTex = makePlazaTexture(); plazaTex.repeat.set(4, 4);

  // —— ground & asphalt ——
  const groundMat = new THREE.MeshStandardMaterial({ map: makeGrassTexture(), roughness: 0.95 });
  groundMat.map!.repeat.set(110, 110);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(620, 620), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.12; ground.receiveShadow = true;
  group.add(ground);

  const asphaltTex = makeAsphaltTexture(); asphaltTex.repeat.set(38, 38);
  const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(230, 400), new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.96 }));
  asphalt.rotation.x = -Math.PI / 2; asphalt.position.set(0, 0.02, -75); asphalt.receiveShadow = true;
  group.add(asphalt);

  // avenues — Via Etnea running north from the square to Ognina, Via Ognina
  const avenueMat = new THREE.MeshStandardMaterial({ color: 0x2f333a, roughness: 0.95 });
  const etneaStrip = new THREE.Mesh(new THREE.PlaneGeometry(9 + 2.5, 240), avenueMat);
  etneaStrip.rotation.x = -Math.PI / 2; etneaStrip.position.set(0, 0.045, -150); etneaStrip.receiveShadow = true; group.add(etneaStrip);
  for (const s of [{ z: -129, w: 7 }]) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(230, s.w + 2.5), avenueMat);
    strip.rotation.x = -Math.PI / 2; strip.position.set(0, 0.045, s.z); strip.receiveShadow = true; group.add(strip);
  }

  // Corso Sicilia — modern boulevard opening off the east side of Piazza Stesicoro
  const corso = new THREE.Mesh(new THREE.PlaneGeometry(62, 11 + 2.5), avenueMat);
  corso.rotation.x = -Math.PI / 2; corso.position.set(69, 0.045, -199); corso.receiveShadow = true; group.add(corso);

  // crosswalks at major intersections
  const crossMat = new THREE.MeshStandardMaterial({ map: makeCrosswalkTexture(), transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 });
  const inPlaza = (x: number, z: number) => x > PLAZA.x0 - 1 && x < PLAZA.x1 + 1 && z > PLAZA.z0 - 1 && z < PLAZA.z1 + 1;
  for (const n of NS_STREETS) {
    for (const e of EW_STREETS) {
      if (inPlaza(n.x, e.z)) continue;
      const inSpan = (v: number, sp?: Span[]) => !sp || sp.some(([a, b]) => v >= a && v <= b);
      if (!inSpan(e.z, n.spans) || !inSpan(n.x, e.xs)) continue;
      for (const dz of [-e.w / 2 - 2.1, e.w / 2 + 2.1]) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(n.w - 2.4, 3.4), crossMat);
        m.rotation.x = -Math.PI / 2;
        m.position.set(n.x, 0.095, e.z + dz);
        m.receiveShadow = true; group.add(m);
      }
    }
  }

  // —— blocks ——
  const coreY = sidewalk + 0.08;
  for (const b of BLOCKS) {
    const rng = mulberry32(Math.floor(Math.abs(b.x * 1001 + b.z * 771)) % 99991);
    if (b.type === 'plaza' || b.type === 'docks') {
      const slab = new THREE.Mesh(new RoundedBoxGeometry(b.w, 0.42, b.d, 2, 0.2), new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.92 }));
      slab.position.set(b.x, 0.21, b.z); slab.receiveShadow = true; group.add(slab);
    } else {
      addSidewalk(group, sidewalkTex, b.x, b.z, b.w, b.d);
    }
    const core = b.w - 5.5;

    if (b.style === 'lots') {
      // continuous street frontage: the block is split into lots lined up along its long side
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
        const lot = makeBuilding(rng, w, d, randRange(rng, 10.5, 16.5), Math.floor(rng() * 8), true);
        lot.position.set(px, coreY, pz); group.add(lot);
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
        wing.position.set(b.x + cx, coreY, b.z + cz); group.add(wing);
        colliders.push({ minX: b.x + cx - w / 2, maxX: b.x + cx + w / 2, minZ: b.z + cz - d / 2, maxZ: b.z + cz + d / 2 });
      }
      const yard = new THREE.Mesh(new THREE.PlaneGeometry(W - 2 * t, D - 2 * t), new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.92 }));
      yard.rotation.x = -Math.PI / 2; yard.position.set(b.x, coreY + 0.03, b.z); yard.receiveShadow = true; group.add(yard);
    } else if (b.style === 'church') {
      const church = makeChurchSanBiagio();
      church.position.set(b.x - 2.2, coreY, b.z); church.rotation.y = Math.PI / 2; // facade faces east, onto the amphitheatre
      group.add(church);
      colliders.push({ minX: b.x - 9.5, maxX: b.x + 9.8, minZ: b.z - 5.8, maxZ: b.z + 5.8 });
    } else if (b.type === 'buildings' || b.type === 'historic-buildings') {
      const historic = b.type === 'historic-buildings';
      const k = b.w > 25 || b.d > 50 ? (rng() < 0.55 ? 2 : 3) : 1;
      for (let i = 0; i < k; i++) {
        const alongZ = rng() < 0.5;
        const w = Math.min(b.w - 6, alongZ ? randRange(rng, 10, 14) : core);
        const d = Math.min(b.d - 6, alongZ ? core : randRange(rng, 10, 14));
        const hgt = historic ? randRange(rng, 8, 17) : randRange(rng, 12, 25);
        const paletteIdx = Math.floor(rng() * 8);
        const bMesh = makeBuilding(rng, w, d, hgt, paletteIdx, historic);
        const offX = (rng() - 0.5) * Math.max(0, b.w - w - 6) * 0.6;
        const offZ = (rng() - 0.5) * Math.max(0, b.d - d - 6) * 0.6;
        bMesh.position.set(b.x + offX, coreY, b.z + offZ);
        group.add(bMesh);
        colliders.push({ minX: b.x + offX - w / 2, maxX: b.x + offX + w / 2, minZ: b.z + offZ - d / 2, maxZ: b.z + offZ + d / 2 });
      }
    } else if (b.type === 'park') {
      const lawn = new THREE.Mesh(new THREE.PlaneGeometry(b.w - 5.5, b.d - 5.5), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95 }));
      lawn.rotation.x = -Math.PI / 2; lawn.position.set(b.x, coreY + 0.03, b.z); lawn.receiveShadow = true; group.add(lawn);
      const treeCount = b.w > 30 ? 7 : 4;
      for (let t = 0; t < treeCount; t++) {
        const tx = b.x + (rng() - 0.5) * (b.w - 7);
        const tz = b.z + (rng() - 0.5) * (b.d - 7);
        const tree = makeTree(rng);
        tree.position.set(tx, coreY, tz); tree.rotation.y = rng() * Math.PI * 2;
        group.add(tree); circles.push({ x: tx, z: tz, r: 0.6 });
      }
      for (let t = 0; t < Math.floor(b.w / 16) + 1; t++) {
        const bench = makeBench();
        bench.position.set(b.x + (rng() - 0.5) * (b.w - 9), coreY, b.z + (rng() - 0.5) * (b.d - 9));
        bench.rotation.y = rng() * Math.PI * 2;
        group.add(bench);
      }
    } else if (b.type === 'plaza' && b.style === 'bare') {
      // decor placed by hand below (Piazza Stesicoro)
    } else if (b.type === 'plaza') {
      const nLamps = Math.min(4, Math.floor(b.w / 9) + 1);
      for (let i = 0; i < nLamps; i++) {
        const lamp = makeLamp();
        lamp.position.set(b.x + (rng() - 0.5) * (b.w - 7), coreY, b.z + (rng() - 0.5) * (b.d - 7));
        group.add(lamp); circles.push({ x: lamp.position.x, z: lamp.position.z, r: 0.35 });
      }
      if (b.w > 11) {
        const planter = makePlanter(rng);
        planter.position.set(b.x + (rng() - 0.5) * (b.w - 5), coreY, b.z + (rng() - 0.5) * (b.d - 4));
        group.add(planter); circles.push({ x: planter.position.x, z: planter.position.z, r: 1.1 });
      }
      if (b.d > 8) {
        const bench = makeBench();
        bench.position.set(b.x + (rng() - 0.5) * (b.w - 7), coreY, b.z + (rng() - 0.5) * (b.d - 6));
        bench.rotation.y = rng() * Math.PI * 2;
        group.add(bench);
      }
    } else if (b.type === 'monastery') {
      const mon = makeMonastery();
      mon.position.set(b.x, coreY, b.z); mon.rotation.y = 0;
      group.add(mon);
      colliders.push({ minX: b.x - 9.5, maxX: b.x + 9.5, minZ: b.z - 5.6, maxZ: b.z + 6.4 });
    } else if (b.type === 'castle') {
      const castle = makeCastle();
      castle.position.set(b.x, coreY, b.z);
      group.add(castle);
      colliders.push({ minX: b.x - 6.3, maxX: b.x + 6.3, minZ: b.z - 5.6, maxZ: b.z + 5.6 });
    } else if (b.type === 'theatre') {
      const theatre = makeTheatre();
      theatre.position.set(b.x, coreY, b.z);
      group.add(theatre);
      colliders.push({ minX: b.x - b.w / 2 - 0.4, maxX: b.x + b.w / 2 + 0.4, minZ: b.z - b.d / 2 - 0.4, maxZ: b.z + b.d / 2 + 0.4 });
    } else if (b.type === 'docks') {
      const cols = [0xb6504a, 0x4a7bb6, 0x4a8a5a, 0xd9a05a, 0x777a80];
      const rows = Math.max(1, Math.floor(b.d / 14));
      for (let i = 0; i < rows; i++) {
        const container = makeContainer(cols[Math.floor(rng() * cols.length)]);
        container.position.set(b.x + (rng() - 0.5) * (b.w - 7), coreY, b.z - (b.d / 2 - 10) + i * (b.d - 18) / Math.max(1, rows - 1));
        container.rotation.y = rng() < 0.5 ? 0 : Math.PI / 2;
        group.add(container);
        colliders.push({ minX: container.position.x - 1.5, maxX: container.position.x + 1.5, minZ: container.position.z - 3.4, maxZ: container.position.z + 3.4 });
      }
      const crane = makeCrane();
      crane.position.set(b.x, coreY, b.z - (b.d / 2 - 8));
      crane.rotation.y = Math.PI / 2;
      group.add(crane);
      colliders.push({ minX: crane.position.x - 3.0, maxX: crane.position.x + 3.0, minZ: crane.position.z - 3.0, maxZ: crane.position.z + 3.0 });
    }

    blocks.push({ ...b });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PIAZZA DEL DUOMO — Vaccarini Baroque Ensemble
  // ═══════════════════════════════════════════════════════════════════════════
  const duomoPavingMat = new THREE.MeshStandardMaterial({ map: makeDuomoPavingTexture(), roughness: 0.88 });
  const paving = new THREE.Mesh(new RoundedBoxGeometry(PLAZA.x1 - PLAZA.x0, PAVE_Y, PLAZA.z1 - PLAZA.z0, 2, 0.2), duomoPavingMat);
  paving.position.set(0, PAVE_Y / 2, (PLAZA.z0 + PLAZA.z1) / 2); paving.receiveShadow = true; group.add(paving);

  // Limestone border courses framing the square
  const borderMat = new THREE.MeshStandardMaterial({ color: 0xdfd3b6, roughness: 0.85 });
  for (const [x, z, w, d] of [[0, -30, 33.5, 0.42], [0, -2.75, 33.5, 0.42], [-16.55, -16.4, 0.42, 27.2], [16.55, -16.4, 0.42, 27.2]] as [number, number, number, number][]) {
    const course = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), borderMat);
    course.position.set(x, PAVE_Y + 0.04, z); course.receiveShadow = true; group.add(course);
  }

  // Via Vittorio Emanuele II — pedestrian E-W axis stopping at the cathedral sagrato
  const veX0 = PLAZA.x0, veX1 = 14.2, veW = veX1 - veX0, veCX = (veX0 + veX1) / 2;
  const veStrip = new THREE.Mesh(new THREE.PlaneGeometry(veW, VE_STREET.w), new THREE.MeshStandardMaterial({ color: 0xcfc8b6, roughness: 0.9 }));
  veStrip.rotation.x = -Math.PI / 2; veStrip.position.set(veCX, PAVE_Y + 0.03, VE_STREET.z); veStrip.receiveShadow = true; group.add(veStrip);
  const veBorderMat = new THREE.MeshStandardMaterial({ color: 0x8f8672, roughness: 0.9 });
  for (const dz of [-VE_STREET.w / 2 - 0.12, VE_STREET.w / 2 + 0.12]) {
    const veEdge = new THREE.Mesh(new THREE.BoxGeometry(veW, 0.06, 0.22), veBorderMat);
    veEdge.position.set(veCX, PAVE_Y + 0.035, VE_STREET.z + dz); veEdge.receiveShadow = true; group.add(veEdge);
  }

  // Fontana dell'Elefante ("u Liotru") — centre of the square, facing the cathedral (+x)
  const elephantFountain = makeElephantFountain();
  elephantFountain.position.set(-2.5, PAVE_Y, -18.9);
  group.add(elephantFountain);
  circles.push({ x: -2.5, z: -18.9, r: 3.4 });

  // Fontana dell'Amenano — south edge between La Pescheria and Palazzo dei Chierici, opening north
  const amenano = makeAmenano();
  amenano.position.set(-3.6, PAVE_Y, -3.1);
  amenano.rotation.y = Math.PI;
  group.add(amenano);
  colliders.push({ minX: -7.4, maxX: 0.2, minZ: -5.5, maxZ: -2.7 });

  // Cattedrale di Sant'Agata — east side, facade facing west (-PI/2)
  const cathedral = makeCathedral();
  cathedral.position.set(17.2, PAVE_Y, -22.5);
  cathedral.rotation.y = -Math.PI / 2;
  group.add(cathedral);
  colliders.push({ minX: 14.6, maxX: 30.2, minZ: -29.0, maxZ: -16.0 });
  colliders.push({ minX: 20.3, maxX: 23.3, minZ: -16.2, maxZ: -13.4 }); // southern bell tower

  // Palazzo degli Elefanti — north side, facade flush with the north edge facing south
  const palazzo = makePalazzo();
  palazzo.position.set(-10.5, PAVE_Y, -30.1);
  palazzo.rotation.y = 0;
  group.add(palazzo);
  colliders.push({ minX: -16.5, maxX: -4.5, minZ: -37.5, maxZ: -29.7 });

  // Palazzo dei Chierici (Seminario) — south-east edge, flush with Porta Uzeda, facade facing north
  const seminario = makeSeminario();
  seminario.position.set(5.6, PAVE_Y, -5.75);
  seminario.rotation.y = Math.PI;
  group.add(seminario);
  colliders.push({ minX: -0.15, maxX: 11.35, minZ: -8.6, maxZ: -3.0 });

  // Porta Uzeda — south-east corner bridging to Via Dusmet (3 m arch opening passable along z)
  const gate = makePortaUzeda();
  gate.position.set(14.85, PAVE_Y, -2.75);
  group.add(gate);
  colliders.push({ minX: 11.4, maxX: 13.35, minZ: -4.1, maxZ: -1.4 }); // west pier
  colliders.push({ minX: 16.35, maxX: 18.3, minZ: -4.1, maxZ: -1.4 });  // east pier

  // La Pescheria — fish-market stalls in the south-west corner (no overlap with Amenano)
  const stallSpecs: [number, number, number][] = [
    [-14.2, -3.8, Math.PI],
    [-10.6, -3.8, Math.PI],
    [-15.2, -7.8, Math.PI / 2],
  ];
  stallSpecs.forEach(([sx, sz, rot], idx) => {
    const stall = makeStall(idx);
    stall.position.set(sx, PAVE_Y, sz);
    stall.rotation.y = rot;
    group.add(stall);
    if (rot === Math.PI) {
      colliders.push({ minX: sx - 1.5, maxX: sx + 1.5, minZ: sz - 1.0, maxZ: sz + 0.8 });
    } else {
      colliders.push({ minX: sx - 0.8, maxX: sx + 1.0, minZ: sz - 1.5, maxZ: sz + 1.5 });
    }
  });

  // Benches & historic 5-globe cast-iron lamp posts around Piazza del Duomo
  const plazaBenches = [[-9, -22.5, 0.3], [6, -22.5, -0.3], [-9.2, -8.8, 2.4], [12.5, -9.8, -1.5]] as [number, number, number][];
  for (const [bx, bz, rot] of plazaBenches) {
    const bench = makeBench(); bench.position.set(bx, PAVE_Y, bz); bench.rotation.y = rot; group.add(bench);
  }
  for (const [lx, lz] of [[-15.2, -29.2], [13.6, -29.2], [-15.2, -5.8], [13.2, -9.2]] as [number, number][]) {
    const lamp = makeDuomoLamp(); lamp.position.set(lx, PAVE_Y, lz); group.add(lamp);
    circles.push({ x: lx, z: lz, r: 0.4 });
  }
  // Piazza Stesicoro — Roman amphitheatre (west half), Bellini monument (east half), lamps & benches
  const amphi = makeAmphitheatre();
  amphi.position.set(-23.25, 0.42, -199); group.add(amphi);
  colliders.push({ minX: -38, maxX: -8.5, minZ: -218, maxZ: -180 });
  const bellini = makeBelliniMonument();
  bellini.position.set(21, 0.42, -196); group.add(bellini);
  circles.push({ x: 21, z: -196, r: 4.9 });
  for (const [lx, lz] of [[8, -180], [34, -180], [8, -218], [34, -218], [8, -199], [34, -208]] as [number, number][]) {
    const lamp = makeDuomoLamp(); lamp.position.set(lx, 0.42, lz); group.add(lamp);
    circles.push({ x: lx, z: lz, r: 0.4 });
  }
  for (const [bx, bz, rot] of [[21, -205, 0], [21, -187, Math.PI], [12, -196, Math.PI / 2], [30, -196, -Math.PI / 2]] as [number, number, number][]) {
    const bench = makeBench(); bench.position.set(bx, 0.42, bz); bench.rotation.y = rot; group.add(bench);
  }

  // Piazza Università — the two bronze lamp posts of the square
  for (const [lx, lz] of [[-11, -63], [-11, -78]] as [number, number][]) {
    const lamp = makeDuomoLamp(); lamp.position.set(lx, 0.42, lz); group.add(lamp);
    circles.push({ x: lx, z: lz, r: 0.4 });
  }
  blocks.push(PLAZA_BLOCK);
  landmarks.push(
    ...LANDMARKS,
    ...VILLA_BELLINI_LANDMARKS,
    ...TEATRO_MASSIMO_LANDMARKS,
    ...CASTELLO_URSINO_LANDMARKS,
    ...BENEDETTINI_LANDMARKS,
    ...PIAZZA_EUROPA_LANDMARKS,
  );
  buildVillaBelliniLandmark(group, circles, getGroundHeight(-28.625, -325));
  buildTeatroMassimoLandmarks(group, circles, getGroundHeight);

  // —— distant skyline + Etna ——
  makeSkyline(group);

  // —— parked cars ——
  const parkedCars: CarSpawn[] = [
    { x: -19.6, z: 5.5, heading: 0, type: 'taxi' },
    { x: 85, z: 86.1, heading: 0, type: 'police' },
    { x: -45, z: 17, heading: -Math.PI / 2, type: 'sedan' },
    { x: 48, z: -54, heading: Math.PI / 2, type: 'sports' },
    { x: 48, z: 98, heading: Math.PI / 2, type: 'bus' },
    { x: -30, z: 45, heading: Math.PI / 2, type: 'van' },
    { x: 19.6, z: -10, heading: 0, type: 'motorcycle' },
  ];

  const onRoad = (x: number, z: number) => {
    for (const b of blocks) {
      if (x > b.x - b.w / 2 && x < b.x + b.w / 2 && z > b.z - b.d / 2 && z < b.z + b.d / 2) {
        return b.type === 'plaza' || b.type === 'docks';
      }
    }
    return true;
  };

  const nsCenters = NS_STREETS.map(s => s.x);
  const ewCenters = EW_STREETS.map(s => s.z);
  const roadCenters = [...nsCenters, ...ewCenters];

  return {
    group,
    colliders,
    circles,
    parkedCars,
    roadCenters,
    roadCentersNS: nsCenters,
    roadCentersEW: ewCenters,
    blocks,
    onRoad,
    getGroundHeight,
    bounds: { xMin: -165, xMax: 465, zMin: -380, zMax: 124 },
    landmarks,
  };
}

/**
 * Returns the ground elevation (Y) at world coordinates (x, z).
 * - Piazza del Duomo paving slab: PAVE_Y (0.42)
 * - Sidewalk / raised block: sidewalk thickness
 * - Roads / docks / open ground: 0
 */
export function getGroundHeight(x: number, z: number): number {
  if (x >= PLAZA.x0 && x <= PLAZA.x1 && z >= PLAZA.z0 && z <= PLAZA.z1) {
    return PAVE_Y;
  }
  for (const b of BLOCKS) {
    if (
      b.type !== 'docks' &&
      x >= b.x - b.w / 2 && x <= b.x + b.w / 2 &&
      z >= b.z - b.d / 2 && z <= b.z + b.d / 2
    ) {
      return sidewalk;
    }
  }
  return 0;
}