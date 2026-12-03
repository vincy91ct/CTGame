import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mulberry32 } from '../utils';
import type { AABB, CircleCollider } from './City';
import { STRUCTURE_BY_ID, specLocalToWorld, type StandaloneStructureSpec } from './cataniaRegistry';
import { worldToLocal } from './orientedFrame';
import { mountStandaloneStructure } from './standaloneMount';
import {
  makeCathedralMarbleTexture,
  makeCathedralPortalTexture,
  makeGrassTexture,
  makeLavaStoneTexture,
  makeTerracottaRoofTexture,
} from './Textures';
import {
  CATHEDRAL_SCALE,
  DUOMO_PLACEMENTS,
  PAVE_Y,
  PIAZZA_UNIVERSITA,
  PLAZA,
  VE_STREET,
  VIA_ETNEA_HALF_W,
  type LayoutAABB,
  type LayoutCircle,
} from './duomoEtneaLayout';
import {
  buildDuomoPavingBands,
  makeDuomoCandelabraLamp,
  makeFontanaElefanteHero,
} from './duomo/fontanaElefante';
import {
  buildViaGaribaldiCornerEnsemble,
  makeAmenanoFountainHero,
  makePalazzoAngoloGaribaldiHero,
  makePalazzoChiericiCourtyardHero,
  makePalazzoChiericiHero,
} from './duomo/amenanoGaribaldi';

/* ═══════════════════════════════════════════════════════════════════════════
 * Shared Canvas Textures & Cached PBR Materials (Zero 404, 100% Procedural)
 * ═══════════════════════════════════════════════════════════════════════════ */

function c8(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function makeCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const _matCache = new Map<string, THREE.MeshStandardMaterial>();
function cachedMat(key: string, create: () => THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  let m = _matCache.get(key);
  if (!m) {
    m = create();
    _matCache.set(key, m);
  }
  return m;
}

function solidMat(
  color: number,
  roughness = 0.85,
  metalness = 0,
  extra?: { flatShading?: boolean; side?: THREE.Side; emissive?: number; emissiveIntensity?: number }
): THREE.MeshStandardMaterial {
  const key = `de_solid|${color}|${roughness}|${metalness}|${extra?.flatShading ? 1 : 0}|${extra?.side ?? THREE.FrontSide}|${extra?.emissive ?? -1}|${extra?.emissiveIntensity ?? 0}`;
  return cachedMat(key, () => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...(extra ?? {}) }));
}

interface DuomoMats {
  lime: THREE.MeshStandardMaterial;
  limeTex: THREE.MeshStandardMaterial;
  lava: THREE.MeshStandardMaterial;
  lavaTex: THREE.MeshStandardMaterial;
  marble: THREE.MeshStandardMaterial;
  marbleDS: THREE.MeshStandardMaterial;
  granite: THREE.MeshStandardMaterial;
  plasterWarm: THREE.MeshStandardMaterial;
  plasterOchre: THREE.MeshStandardMaterial;
  plasterRose: THREE.MeshStandardMaterial;
  plasterTerra: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  bronze: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  shopGlass: THREE.MeshStandardMaterial;
  door: THREE.MeshStandardMaterial;
  cathedralPortal: THREE.MeshStandardMaterial;
  lead: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  copper: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  sheet: THREE.MeshStandardMaterial;
  lampGlass: THREE.MeshStandardMaterial;
  red: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  gravel: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  orangeFruit: THREE.MeshStandardMaterial;
}

let _mats: DuomoMats | null = null;
function mats(): DuomoMats {
  if (_mats) return _mats;

  const limeTexMap = makeCathedralMarbleTexture();
  limeTexMap.repeat.set(3, 2);
  const lavaTexMap = makeLavaStoneTexture();
  lavaTexMap.repeat.set(3, 2);
  const portalMap = makeCathedralPortalTexture();
  const terraMap = makeTerracottaRoofTexture();
  terraMap.repeat.set(4, 3);
  const grassMap = makeGrassTexture();
  grassMap.repeat.set(5, 3);

  const winTex = makeCanvasTex(64, 128, (ctx, w, h) => {
    const gr = ctx.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#2c3a45');
    gr.addColorStop(0.5, '#1d2832');
    gr.addColorStop(1, '#31414d');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(195,220,235,0.18)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.72, 0);
    ctx.lineTo(0, h * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#d9cdb0';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.stroke();
    for (const f of [0.34, 0.67]) {
      ctx.beginPath();
      ctx.moveTo(0, h * f);
      ctx.lineTo(w, h * f);
      ctx.stroke();
    }
  });
  winTex.wrapS = winTex.wrapT = THREE.ClampToEdgeWrapping;

  const shopTex = makeCanvasTex(128, 128, (ctx, w, h) => {
    const gr = ctx.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#27313d');
    gr.addColorStop(0.55, '#3b4a58');
    gr.addColorStop(1, '#f4ca7e');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,225,155,0.42)';
    ctx.fillRect(10, h * 0.55, w - 20, h * 0.4);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.6, 0);
    ctx.lineTo(0, h * 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2a2c30';
    ctx.lineWidth = 5;
    ctx.strokeRect(2, 2, w - 4, h - 4);
  });
  shopTex.wrapS = shopTex.wrapT = THREE.ClampToEdgeWrapping;

  _mats = {
    lime: solidMat(0xe2d5b8, 0.8),
    limeTex: new THREE.MeshStandardMaterial({ color: 0xffffff, map: limeTexMap, roughness: 0.78 }),
    lava: solidMat(0x333237, 0.95),
    lavaTex: new THREE.MeshStandardMaterial({ color: 0xffffff, map: lavaTexMap, roughness: 0.92 }),
    marble: solidMat(0xf0ebe0, 0.42),
    marbleDS: solidMat(0xf0ebe0, 0.42, 0, { side: THREE.DoubleSide }),
    granite: solidMat(0x8b8c90, 0.52, 0.06),
    plasterWarm: solidMat(0xd5be94, 0.88),
    plasterOchre: solidMat(0xd19f63, 0.88),
    plasterRose: solidMat(0xc88874, 0.88),
    plasterTerra: solidMat(0xbf7d58, 0.88),
    gold: solidMat(0xd9b24a, 0.32, 0.72, { emissive: 0x4a3a10, emissiveIntensity: 0.22 }),
    bronze: solidMat(0x3a3228, 0.45, 0.62),
    iron: solidMat(0x1b1d21, 0.48, 0.46),
    glass: new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.25, metalness: 0.3 }),
    shopGlass: new THREE.MeshStandardMaterial({ map: shopTex, roughness: 0.22, metalness: 0.25, emissive: 0x3b2810, emissiveIntensity: 0.25 }),
    door: solidMat(0x4f3926, 0.7),
    cathedralPortal: new THREE.MeshStandardMaterial({ color: 0xffffff, map: portalMap, roughness: 0.68 }),
    lead: solidMat(0x7c8a84, 0.44, 0.35),
    terracotta: new THREE.MeshStandardMaterial({ color: 0xffffff, map: terraMap, roughness: 0.84 }),
    copper: solidMat(0x5fa08a, 0.48, 0.38),
    water: new THREE.MeshStandardMaterial({
      color: 0x63c6d8,
      roughness: 0.12,
      metalness: 0.1,
      transparent: true,
      opacity: 0.88,
      emissive: 0x1c4a5a,
      emissiveIntensity: 0.5,
    }),
    sheet: new THREE.MeshStandardMaterial({
      color: 0xbfeaf2,
      roughness: 0.1,
      transparent: true,
      opacity: 0.56,
      emissive: 0x2a6a7a,
      emissiveIntensity: 0.5,
      side: THREE.DoubleSide,
    }),
    lampGlass: solidMat(0xfff1cf, 0.32, 0, { emissive: 0xffd98a, emissiveIntensity: 1.45 }),
    red: solidMat(0xb03a2e, 0.6),
    grass: new THREE.MeshStandardMaterial({ color: 0xffffff, map: grassMap, roughness: 0.94 }),
    gravel: solidMat(0xd5ccb6, 0.96),
    bark: solidMat(0x634935, 0.9),
    orangeFruit: solidMat(0xe87b1e, 0.65),
  };
  return _mats;
}

let _railMat: THREE.MeshStandardMaterial | null = null;
function railingMat(): THREE.MeshStandardMaterial {
  if (_railMat) return _railMat;
  const tex = makeCanvasTex(128, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#17191d';
    ctx.fillRect(0, 2, w, 5);
    ctx.fillRect(0, h - 6, w, 5);
    for (let x = 4; x < w; x += 9) ctx.fillRect(x, 4, 3, h - 6);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#17191d';
    for (let x = 8; x < w; x += 36) {
      ctx.beginPath();
      ctx.arc(x + 14, h / 2, 9, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  _railMat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.5,
    metalness: 0.32,
  });
  return _railMat;
}

let _gardenFenceMat: THREE.MeshStandardMaterial | null = null;
function gardenFenceMat(): THREE.MeshStandardMaterial {
  if (_gardenFenceMat) return _gardenFenceMat;
  const tex = makeCanvasTex(256, 160, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#16191e';
    ctx.strokeStyle = '#16191e';
    // Traverse orizzontali principali (superiore, mediana del fregio, inferiore)
    ctx.fillRect(0, 22, w, 6);
    ctx.fillRect(0, 50, w, 5);
    ctx.fillRect(0, h - 10, w, 7);
    // Barre verticali in ferro battuto + punte di lancia forgiate
    for (let x = 8; x < w; x += 16) {
      ctx.fillRect(x, 20, 4, h - 24);
      // Punta di lancia superiore (alternata alta/bassa come nella cancellata del Duomo)
      const tall = Math.round(x / 16) % 2 === 0;
      const tipY = tall ? 2 : 9;
      ctx.beginPath();
      ctx.moveTo(x + 2, tipY);
      ctx.lineTo(x + 6.5, 19);
      ctx.lineTo(x + 2, 23);
      ctx.lineTo(x - 2.5, 19);
      ctx.closePath();
      ctx.fill();
      // Collare dorato/bronzo alla base della punta
      ctx.fillStyle = '#b9963e';
      ctx.fillRect(x - 1, 18, 6, 3);
      ctx.fillStyle = '#16191e';
    }
    // Fregio superiore con anelli e volute barocche
    ctx.lineWidth = 3.2;
    for (let x = 16; x < w; x += 32) {
      ctx.beginPath();
      ctx.arc(x + 2, 36, 10, 0, Math.PI * 2);
      ctx.stroke();
      // Voluta inferiore centrale
      ctx.beginPath();
      ctx.arc(x + 2, h * 0.64, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + 2, h * 0.64, 5, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  _gardenFenceMat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.44,
    metalness: 0.52,
  });
  return _gardenFenceMat;
}

const _awningCache = new Map<string, THREE.MeshStandardMaterial>();
function awningMat(a: string, b: string): THREE.MeshStandardMaterial {
  const key = a + b;
  const hit = _awningCache.get(key);
  if (hit) return hit;
  const tex = makeCanvasTex(64, 16, (ctx, w, h) => {
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? b : a;
      ctx.fillRect(i * (w / 8), 0, w / 8, h);
    }
  }, 2, 1);
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide });
  _awningCache.set(key, m);
  return m;
}

let _duomoPavingTex: THREE.CanvasTexture | null = null;
function makeDuomoPavingTexture(): THREE.CanvasTexture {
  if (_duomoPavingTex) return _duomoPavingTex;
  const S = 1024;
  const N = 8;
  const sz = S / N;
  const rng = mulberry32(777);
  _duomoPavingTex = makeCanvasTex(
    S,
    S,
    (ctx) => {
      // Warm sunlit Sicilian limestone mortar base (matches real Piazza del Duomo paving!)
      ctx.fillStyle = '#8b8780';
      ctx.fillRect(0, 0, S, S);
      for (let j = 0; j < N; j++) {
        for (let i = 0; i < N; i++) {
          const isLavaBand = i === 0 || j === 0;
          const v = isLavaBand ? 86 + rng() * 14 : 166 + rng() * 20;
          ctx.fillStyle = isLavaBand
            ? `rgb(${c8(v)},${c8(v + 2)},${c8(v + 6)})`
            : `rgb(${c8(v + 5)},${c8(v + 1)},${c8(v - 7)})`;
          ctx.fillRect(i * sz + 2, j * sz + 2, sz - 4, sz - 4);
          // Subtle inner stone variation & weathered surface speckle
          for (let k = 0; k < 48; k++) {
            const g = isLavaBand ? 66 + rng() * 38 : 138 + rng() * 52;
            ctx.fillStyle = `rgba(${c8(g + 3)},${c8(g)},${c8(g - 6)},0.22)`;
            ctx.fillRect(i * sz + rng() * sz, j * sz + rng() * sz, 1 + rng() * 2.5, 1 + rng() * 2.5);
          }
        }
      }
      // Subtle warm ashlar flagstone joints
      ctx.strokeStyle = 'rgba(72,68,62,0.28)';
      ctx.lineWidth = 2.2;
      for (let i = 0; i <= N; i++) {
        ctx.beginPath();
        ctx.moveTo(i * sz, 0);
        ctx.lineTo(i * sz, S);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * sz);
        ctx.lineTo(S, i * sz);
        ctx.stroke();
      }
    },
    7,
    6
  );
  return _duomoPavingTex;
}

let _cataniaLavaStuccoMat: THREE.MeshStandardMaterial | null = null;
function getCataniaLavaStuccoMat(): THREE.MeshStandardMaterial {
  if (_cataniaLavaStuccoMat) return _cataniaLavaStuccoMat;
  const rng = mulberry32(9904);
  const tex = makeCanvasTex(256, 256, (ctx, w, h) => {
    // Authentic weathered medium charcoal-taupe Etna lava plaster (never harsh flat black!)
    ctx.fillStyle = '#5c5b60';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 42; i++) {
      const gx = rng() * w;
      const gy = rng() * h;
      const gr = 14 + rng() * 34;
      const grad = ctx.createRadialGradient(gx, gy, 1, gx, gy, gr);
      grad.addColorStop(0, rng() > 0.5 ? 'rgba(110,108,112,0.18)' : 'rgba(66,64,70,0.18)');
      grad.addColorStop(1, 'rgba(92,91,96,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
    }
    for (let i = 0; i < 1400; i++) {
      const v = 72 + rng() * 44;
      ctx.fillStyle = `rgba(${c8(v)},${c8(v - 1)},${c8(v + 3)},0.22)`;
      ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 1 + rng() * 2);
    }
  }, 3, 2);
  _cataniaLavaStuccoMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex,
    roughness: 0.88,
  });
  return _cataniaLavaStuccoMat;
}

let _uniPavingTex: THREE.CanvasTexture | null = null;
function makeUniversitaPavingTexture(): THREE.CanvasTexture {
  if (_uniPavingTex) return _uniPavingTex;
  const S = 1024;
  const rng = mulberry32(888);
  _uniPavingTex = makeCanvasTex(
    S,
    S,
    (ctx) => {
      // Basalt grid
      ctx.fillStyle = '#2d2e34';
      ctx.fillRect(0, 0, S, S);
      const tile = 64;
      for (let y = 0; y < S; y += tile) {
        for (let x = 0; x < S; x += tile) {
          const v = 45 + rng() * 20;
          ctx.fillStyle = `rgb(${c8(v)},${c8(v)},${c8(v + 5)})`;
          ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
        }
      }
      // Signature white limestone ribs across Piazza Università
      ctx.fillStyle = '#dbd0b4';
      for (let i = 0; i <= S; i += 256) {
        ctx.fillRect(i - 10, 0, 20, S);
        ctx.fillRect(0, i - 10, S, 20);
      }
      // Subtle diagonal limestone stripes inside quadrants
      ctx.strokeStyle = 'rgba(220,210,182,0.5)';
      ctx.lineWidth = 10;
      ctx.strokeRect(64, 64, S - 128, S - 128);
    },
    3,
    3
  );
  return _uniPavingTex;
}

let _obeliskTex: THREE.CanvasTexture | null = null;
function obeliskTexture(): THREE.CanvasTexture {
  if (_obeliskTex) return _obeliskTex;
  const rng = mulberry32(31337);
  _obeliskTex = makeCanvasTex(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#9b4a3b';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      const g = rng();
      ctx.fillStyle = g < 0.5 ? 'rgba(60,20,15,0.35)' : 'rgba(200,120,100,0.25)';
      ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 1 + rng() * 2);
    }
    ctx.fillStyle = 'rgba(40,12,10,0.85)';
    ctx.strokeStyle = 'rgba(40,12,10,0.85)';
    ctx.lineWidth = 2;
    for (let col = 0; col < 4; col++) {
      const cx = col * 64 + 32;
      for (let row = 0; row < 15; row++) {
        const cy = 18 + row * 33;
        const t = Math.floor(rng() * 5);
        if (t === 0) {
          ctx.beginPath();
          ctx.arc(cx, cy, 6 + rng() * 3, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillRect(cx - 1, cy - 1, 3, 3);
        } else if (t === 1) {
          ctx.fillRect(cx - 9, cy - 3, 18, 6);
          ctx.fillRect(cx - 3, cy - 10, 6, 20);
        } else if (t === 2) {
          ctx.beginPath();
          ctx.moveTo(cx - 10, cy + 8);
          ctx.lineTo(cx, cy - 10);
          ctx.lineTo(cx + 10, cy + 8);
          ctx.stroke();
        } else if (t === 3) {
          ctx.beginPath();
          ctx.ellipse(cx, cy, 11, 5, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillRect(cx - 2, cy - 2, 4, 4);
        } else {
          for (let k = 0; k < 3; k++) ctx.fillRect(cx - 9 + k * 7, cy - 9, 3, 18);
        }
      }
    }
  });
  _obeliskTex.wrapS = _obeliskTex.wrapT = THREE.ClampToEdgeWrapping;
  return _obeliskTex;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * Geometry Helpers
 * ═══════════════════════════════════════════════════════════════════════════ */

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function pBox(g: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
  const m = mesh(new THREE.BoxGeometry(w, h, d), mat, x, y + h / 2, z);
  g.add(m);
  return m;
}

function pCyl(g: THREE.Object3D, mat: THREE.Material, rTop: number, rBot: number, h: number, x: number, y: number, z: number, seg = 16): THREE.Mesh {
  const m = mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat, x, y + h / 2, z);
  g.add(m);
  return m;
}

function triPrism(g: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(0, h);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  geo.translate(0, 0, -d / 2);
  const m = mesh(geo, mat, x, y, z);
  g.add(m);
  return m;
}

function wedge(g: THREE.Object3D, mat: THREE.Material, L: number, h: number, d: number, x: number, y: number, z: number, mirror = false): THREE.Mesh {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(L, 0);
  s.lineTo(0, h);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  geo.translate(0, 0, -d / 2);
  const m = mesh(geo, mat, x, y, z);
  if (mirror) m.scale.x = -1;
  g.add(m);
  return m;
}

function gableRoof(g: THREE.Object3D, mat: THREE.Material, w: number, h: number, len: number, x: number, y: number, z: number, along: 'x' | 'z' = 'z'): THREE.Mesh {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(0, h);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false });
  geo.translate(0, 0, -len / 2);
  const m = mesh(geo, mat, x, y, z);
  if (along === 'x') m.rotation.y = Math.PI / 2;
  g.add(m);
  return m;
}

function onWall(parent: THREE.Object3D, x: number, y: number, z: number, ry: number): THREE.Group {
  const w = new THREE.Group();
  w.position.set(x, y, z);
  w.rotation.y = ry;
  parent.add(w);
  return w;
}

const _baluGeo = new THREE.CylinderGeometry(0.06, 0.09, 1, 8);
function addBalusters(g: THREE.Object3D, pts: [number, number][], y0: number, h: number, mat: THREE.Material, thick = 1) {
  const im = new THREE.InstancedMesh(_baluGeo, mat, pts.length);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  pts.forEach(([x, z], i) => {
    p.set(x, y0 + h / 2, z);
    s.set(thick, h, thick);
    m4.compose(p, q, s);
    im.setMatrixAt(i, m4);
  });
  im.instanceMatrix.needsUpdate = true;
  im.computeBoundingSphere();
  im.castShadow = false;
  im.receiveShadow = true;
  g.add(im);
}

function balustradeRun(
  g: THREE.Object3D,
  mat: THREE.Material,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  y0: number,
  h: number,
  spacing = 0.42
) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const L = Math.hypot(dx, dz);
  const n = Math.max(1, Math.round(L / spacing));
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) pts.push([x1 + (dx * i) / n, z1 + (dz * i) / n]);
  addBalusters(g, pts, y0 + 0.08, h - 0.2, mat);
  const ang = -Math.atan2(dz, dx);
  const cx = (x1 + x2) / 2;
  const cz = (z1 + z2) / 2;
  const top = mesh(new THREE.BoxGeometry(L + 0.14, 0.14, 0.26), mat, cx, y0 + h - 0.07, cz);
  top.rotation.y = ang;
  g.add(top);
  const bot = mesh(new THREE.BoxGeometry(L + 0.1, 0.11, 0.28), mat, cx, y0 + 0.055, cz);
  bot.rotation.y = ang;
  g.add(bot);
}

function makeSaint(h: number, mat: THREE.Material, raise: -1 | 0 | 1 = 0): THREE.Group {
  const s = new THREE.Group();
  const M = mats();
  // Basamento sagomato della statua
  pBox(s, mat, 0.36 * h, 0.06 * h, 0.36 * h, 0, 0, 0);
  // Veste drappeggiata inferiore e pieghe del mantello
  const robe = mesh(new THREE.CylinderGeometry(0.105 * h, 0.175 * h, 0.54 * h, 12), mat, 0, 0.33 * h, 0);
  robe.scale.set(1.06, 1.0, 0.88);
  s.add(robe);
  const cloak = mesh(new THREE.CylinderGeometry(0.115 * h, 0.155 * h, 0.38 * h, 10), mat, -0.02 * h, 0.42 * h, -0.015 * h);
  cloak.rotation.z = 0.08;
  s.add(cloak);
  // Busto in contrapposto e spalle drappeggiate
  const torso = mesh(new THREE.CylinderGeometry(0.115 * h, 0.105 * h, 0.22 * h, 10), mat, 0, 0.69 * h, 0.01 * h);
  torso.scale.set(1.12, 1.0, 0.78);
  s.add(torso);
  // Testa scolpita rivolta verso +Z + leggera aureola dorata
  const head = mesh(new THREE.SphereGeometry(0.066 * h, 12, 10), mat, 0, 0.855 * h, 0.015 * h);
  head.scale.set(0.92, 1.08, 0.96);
  s.add(head);
  const halo = mesh(new THREE.TorusGeometry(0.088 * h, 0.009 * h, 6, 16), M.gold, 0, 0.875 * h, -0.03 * h);
  halo.castShadow = false;
  s.add(halo);
  // Braccio benedicente / palma del martirio + braccio opposto al petto
  const side = raise === -1 ? -1 : 1;
  const arm = mesh(
    new THREE.CylinderGeometry(0.024 * h, 0.032 * h, 0.3 * h, 7),
    mat,
    0.125 * h * side,
    raise === 0 ? 0.6 * h : 0.76 * h,
    0.035 * h
  );
  arm.rotation.z = -(raise === 0 ? 0.12 : 0.88) * side;
  arm.rotation.x = 0.22;
  s.add(arm);
  const offArm = mesh(
    new THREE.CylinderGeometry(0.022 * h, 0.028 * h, 0.24 * h, 7),
    mat,
    -0.11 * h * side,
    0.62 * h,
    0.045 * h
  );
  offArm.rotation.z = 0.38 * side;
  offArm.rotation.x = 0.25;
  s.add(offArm);
  if (raise !== 0) {
    // Palma del martirio / pastorale dorato
    const palm = mesh(new THREE.CylinderGeometry(0.008 * h, 0.012 * h, 0.42 * h, 6), M.gold, 0.21 * h * side, 0.84 * h, 0.06 * h);
    palm.rotation.z = -0.22 * side;
    palm.castShadow = false;
    s.add(palm);
  }
  return s;
}

function makeBaroqueUrn(scale = 1, mat?: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  const m = mat ?? M.marble;
  const profile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.22, 0.10),
    new THREE.Vector2(0.11, 0.22),
    new THREE.Vector2(0.26, 0.42),
    new THREE.Vector2(0.28, 0.58),
    new THREE.Vector2(0.18, 0.72),
    new THREE.Vector2(0.25, 0.80),
    new THREE.Vector2(0.14, 0.86),
    new THREE.Vector2(0.05, 1.04),
    new THREE.Vector2(0.0, 1.12),
  ];
  const body = mesh(new THREE.LatheGeometry(profile, 14), m, 0, 0, 0);
  body.scale.setScalar(scale);
  g.add(body);
  return g;
}

function addColumn(
  g: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  h: number,
  r: number,
  shaftMat: THREE.Material,
  capMat: THREE.Material
) {
  // Base attica (plinto + doppio toro)
  pBox(g, capMat, r * 2.65, 0.22, r * 2.65, x, y, z);
  const torusBot = mesh(new THREE.TorusGeometry(r * 1.05, r * 0.18, 8, 18), capMat, x, y + 0.27, z);
  torusBot.rotation.x = Math.PI / 2;
  g.add(torusBot);
  const torusTop = mesh(new THREE.TorusGeometry(r * 0.96, r * 0.13, 8, 18), capMat, x, y + 0.42, z);
  torusTop.rotation.x = Math.PI / 2;
  g.add(torusTop);
  // Fusto con rastremazione classica
  const shaftH = Math.max(0.4, h - 1.14);
  g.add(mesh(new THREE.CylinderGeometry(r * 0.84, r, shaftH, 18), shaftMat, x, y + 0.46 + shaftH / 2, z));
  // Astragalo + Capitello corinzio con foglie d'acanto e abaco sagomato
  const neckY = y + 0.46 + shaftH;
  const astragal = mesh(new THREE.TorusGeometry(r * 0.86, r * 0.08, 6, 16), capMat, x, neckY, z);
  astragal.rotation.x = Math.PI / 2;
  g.add(astragal);
  g.add(mesh(new THREE.CylinderGeometry(r * 1.42, r * 0.86, 0.48, 14), capMat, x, neckY + 0.24, z));
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    const vol = mesh(new THREE.SphereGeometry(r * 0.28, 8, 6), capMat, x + Math.cos(a) * r * 1.22, neckY + 0.42, z + Math.sin(a) * r * 1.22);
    vol.castShadow = false;
    g.add(vol);
  }
  pBox(g, capMat, r * 3.15, 0.18, r * 3.15, x, y + h - 0.18, z);
}

function addWindow(
  g: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  o: { ped?: 'tri' | 'seg' | 'none'; sill?: boolean; frame?: THREE.Material } = {}
) {
  const M = mats();
  const fm = o.frame ?? M.lime;
  // Cornice modanata in pietra calcarea e paraste laterali
  pBox(g, fm, w + 0.44, h + 0.40, 0.18, x, y - 0.19, z);
  pBox(g, M.glass, w, h, 0.12, x, y, z + 0.08);
  for (const sx of [-1, 1]) {
    pBox(g, fm, 0.14, h + 0.28, 0.22, x + sx * (w / 2 + 0.15), y - 0.12, z + 0.04).castShadow = false;
  }
  // Architrave superiore aggettante
  pBox(g, fm, w + 0.72, 0.18, 0.30, x, y + h + 0.16, z + 0.08).castShadow = false;

  if (o.sill !== false) {
    pBox(g, fm, w + 0.66, 0.16, 0.45, x, y - 0.34, z + 0.13);
    // Mensoline scolpite sotto il davanzale
    for (const sx of [-1, 1]) {
      pBox(g, fm, 0.18, 0.28, 0.32, x + sx * (w * 0.38), y - 0.62, z + 0.10).castShadow = false;
    }
  }
  if (o.ped === 'tri') {
    triPrism(g, fm, w + 0.86, 0.62, 0.28, x, y + h + 0.32, z + 0.08);
    // Cartiglio/chiave al vertice
    pBox(g, fm, 0.22, 0.24, 0.16, x, y + h + 0.22, z + 0.22).castShadow = false;
  } else if (o.ped === 'seg') {
    const r = (w + 0.82) / 2;
    const s = new THREE.Shape();
    s.moveTo(-r, 0);
    s.lineTo(r, 0);
    s.absarc(0, 0, r, 0, Math.PI, false);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.28, bevelEnabled: false });
    geo.translate(0, 0, -0.14);
    geo.scale(1, 0.50, 1);
    g.add(mesh(geo, fm, x, y + h + 0.32, z + 0.08));
    // Medaglione barocco centrale in rilievo
    const boss = mesh(new THREE.SphereGeometry(0.15, 10, 8), M.marble, x, y + h + 0.52, z + 0.22);
    boss.scale.set(0.95, 1.2, 0.5);
    boss.castShadow = false;
    g.add(boss);
  } else {
    // Chiave di volta centrale sobria
    pBox(g, fm, 0.24, 0.28, 0.16, x, y + h + 0.10, z + 0.16).castShadow = false;
  }
}

function addBalcony(g: THREE.Object3D, x: number, y: number, z: number, w: number, depth: number, rail = true) {
  const M = mats();
  // Soletta modanata con gocciolatoio
  pBox(g, M.lime, w, 0.20, depth, x, y, z + depth / 2 - 0.06);
  pBox(g, M.lime, w + 0.12, 0.07, depth + 0.08, x, y + 0.14, z + depth / 2 - 0.04).castShadow = false;
  if (rail) {
    const rm = railingMat();
    const front = mesh(new THREE.PlaneGeometry(w - 0.10, 0.98), rm, x, y + 0.20 + 0.49, z + depth - 0.08);
    g.add(front);
    for (const sx of [-1, 1]) {
      const side = mesh(new THREE.PlaneGeometry(depth - 0.10, 0.98), rm, x + sx * (w / 2 - 0.05), y + 0.20 + 0.49, z + depth / 2 - 0.06);
      side.rotation.y = Math.PI / 2;
      g.add(side);
      // Montanti angolari con pomolo in ferro battuto
      pCyl(g, M.iron, 0.03, 0.035, 1.04, x + sx * (w / 2 - 0.05), y + 0.20, z + depth - 0.08, 6).castShadow = false;
      const knob = mesh(new THREE.SphereGeometry(0.055, 8, 6), M.iron, x + sx * (w / 2 - 0.05), y + 1.28, z + depth - 0.08);
      knob.castShadow = false;
      g.add(knob);
    }
  }
  // Mensole barocche catanesi a voluta proporzionate alla larghezza del balcone
  const nCorbels = Math.max(2, Math.round(w / 0.85));
  for (let i = 0; i < nCorbels; i++) {
    const f = nCorbels === 1 ? 0 : i / (nCorbels - 1) - 0.5;
    const cx = x + f * (w - 0.44);
    pBox(g, M.lime, 0.22, 0.48, depth * 0.78, cx, y - 0.48, z + depth * 0.34).castShadow = false;
    const scroll = mesh(new THREE.SphereGeometry(0.14, 8, 6), M.lime, cx, y - 0.22, z + depth * 0.66);
    scroll.scale.set(0.85, 1.35, 0.9);
    scroll.castShadow = false;
    g.add(scroll);
  }
}

function addCoatOfArms(g: THREE.Object3D, x: number, y: number, z: number, scale = 1) {
  const M = mats();
  const mk = (sc: number, mat: THREE.Material, d: number) => {
    const s = new THREE.Shape();
    s.moveTo(-0.5 * sc, 0.55 * sc);
    s.lineTo(0.5 * sc, 0.55 * sc);
    s.lineTo(0.5 * sc, 0);
    s.quadraticCurveTo(0.5 * sc, -0.5 * sc, 0, -0.7 * sc);
    s.quadraticCurveTo(-0.5 * sc, -0.5 * sc, -0.5 * sc, 0);
    s.closePath();
    return mesh(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), mat, 0, 0, 0);
  };
  const grp = new THREE.Group();
  grp.add(mk(1.25, M.marble, 0.14));
  const field = mk(0.95, M.red, 0.12);
  field.position.z = 0.08;
  grp.add(field);
  const ele = mesh(new THREE.SphereGeometry(0.2, 10, 8), M.marble, 0, 0.05, 0.22);
  ele.scale.set(1.3, 0.9, 0.5);
  grp.add(ele);
  grp.add(mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.3, 6), M.marble, 0.27, -0.05, 0.22));
  grp.position.set(x, y, z);
  grp.scale.setScalar(scale);
  g.add(grp);
}

function addFlag(g: THREE.Object3D, x: number, y: number, z: number, kind: 'it' | 'eu' | 'ct', poleH = 4.2) {
  const M = mats();
  pCyl(g, M.iron, 0.05, 0.06, poleH, x, y, z, 6);
  const fw = 1.7;
  const fh = 1.1;
  const fx = x + fw / 2 + 0.05;
  const fy = y + poleH - fh / 2 - 0.12;
  const mk = (color: number, w: number, dx: number) => {
    const m = mesh(new THREE.PlaneGeometry(w, fh), solidMat(color, 0.8, 0, { side: THREE.DoubleSide }), fx + dx, fy, z);
    m.castShadow = false;
    g.add(m);
  };
  if (kind === 'it') {
    mk(0x1f8a4c, fw / 3, -fw / 3);
    mk(0xf2f2ee, fw / 3, 0);
    mk(0xc8302b, fw / 3, fw / 3);
  } else if (kind === 'eu') {
    mk(0x1b3fa0, fw, 0);
    mk(0xf0c828, 0.36, 0);
  } else {
    mk(0xb8302b, fw / 2, -fw / 4);
    mk(0xf2f2ee, fw / 2, fw / 4);
  }
}

function makeBasin(rx: number, rz: number, h: number, rim: number, half = false, segs = 40): THREE.Group {
  const M = mats();
  const b = new THREE.Group();
  const ts = half ? -Math.PI / 2 : 0;
  const tl = half ? Math.PI : Math.PI * 2;
  const wall = mesh(new THREE.CylinderGeometry(1, 1, h, segs, 1, true, ts, tl), M.marbleDS, 0, h / 2, 0);
  wall.scale.set(rx, 1, rz);
  b.add(wall);
  const fl = new THREE.CircleGeometry(1, segs, half ? Math.PI : 0, tl);
  fl.rotateX(-Math.PI / 2);
  const floor = mesh(fl, M.lava, 0, 0.1, 0);
  floor.scale.set(rx, 1, rz);
  b.add(floor);
  const k = 1 - rim / Math.min(rx, rz);
  const rg = new THREE.RingGeometry(k, 1, segs, 1, half ? Math.PI : 0, tl);
  rg.rotateX(-Math.PI / 2);
  const ring = mesh(rg, M.marbleDS, 0, h, 0);
  ring.scale.set(rx, 1, rz);
  b.add(ring);
  const wg = new THREE.CircleGeometry(k, segs, half ? Math.PI : 0, tl);
  wg.rotateX(-Math.PI / 2);
  const water = mesh(wg, M.water, 0, h - 0.1, 0);
  water.scale.set(rx, 1, rz);
  water.castShadow = false;
  b.add(water);
  return b;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * Fontana dell'Elefante ("u Liotru") — 1:1 Scaled Centerpiece
 * ═══════════════════════════════════════════════════════════════════════════ */

function makeElephant(lava = true): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  const stone = solidMat(lava ? 0x2b2a2e : 0x8a8478, 0.88, 0.06);
  const sph = (r: number, sx: number, sy: number, sz: number, x: number, y: number, z: number, mat: THREE.Material = stone, ry = 0) => {
    const m = mesh(new THREE.SphereGeometry(r, 20, 14), mat, x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.y = ry;
    g.add(m);
    return m;
  };
  sph(1, 1.65, 1.12, 1.0, 0, 1.9, 0);
  sph(1, 1.0, 1.0, 0.95, -1.15, 2.0, 0);
  for (const [lx, lz] of [[0.95, 0.62], [0.95, -0.62], [-1.05, 0.62], [-1.05, -0.62]]) {
    g.add(mesh(new THREE.CylinderGeometry(0.34, 0.4, 1.25, 14), stone, lx, 0.62, lz));
  }
  sph(0.9, 0.95, 1.05, 0.9, 1.7, 2.05, 0);
  for (const sz of [-1, 1]) sph(0.8, 0.16, 1.0, 0.9, 1.3, 2.1, sz * 1.0, stone, sz * 0.4);
  for (const sz of [-1, 1]) sph(0.07, 1, 1, 1, 2.3, 2.3, sz * 0.6, M.marble);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.3, 1.75, 0),
    new THREE.Vector3(2.8, 1.25, 0),
    new THREE.Vector3(3.05, 0.7, 0),
    new THREE.Vector3(2.9, 0.3, 0),
  ]);
  for (let i = 0; i <= 9; i++) {
    const p = curve.getPoint(i / 9);
    sph(0.34 - 0.17 * (i / 9), 1, 1, 1, p.x, p.y, p.z);
  }
  for (const sz of [-1, 1]) {
    const t = mesh(new THREE.ConeGeometry(0.1, 0.8, 10), M.marble, 2.45, 1.55, sz * 0.45);
    t.rotation.z = -1.3;
    g.add(t);
  }
  const tail = mesh(new THREE.CylinderGeometry(0.04, 0.07, 1.1, 8), stone, -2.05, 1.5, 0);
  tail.rotation.z = 0.25;
  g.add(tail);
  return g;
}

function makeElephantFountainHero(): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  // Scaled ~1.4x so "u Liotru" stands ~11.8 m tall in Piazza del Duomo
  const basin = makeBasin(5.4, 4.1, 0.72, 0.45);
  g.add(basin);
  const island = mesh(new THREE.CylinderGeometry(1, 1, 1.0, 32), M.lime, 0, 0.5, 0);
  island.scale.set(3.4, 1, 2.5);
  g.add(island);
  pBox(g, M.limeTex, 4.3, 0.38, 3.0, 0, 1.0, 0);
  pBox(g, M.limeTex, 3.7, 1.35, 2.4, 0, 1.38, 0);
  pBox(g, M.lime, 4.1, 0.26, 2.8, 0, 2.73, 0);
  for (const sz of [-1, 1]) {
    pBox(g, M.lava, 2.55, 0.82, 0.1, 0, 1.62, sz * 1.24);
    pBox(g, M.marble, 2.32, 0.62, 0.06, 0, 1.72, sz * 1.28);
    pBox(g, M.lava, 1.9, 0.38, 0.04, 0, 1.84, sz * 1.31);
    for (const px of [-1.15, 0, 1.15]) {
      pBox(g, M.marble, 0.14, 0.88, 0.12, px, 1.60, sz * 1.28);
    }
  }
  const ele = makeElephant(true);
  ele.scale.setScalar(1.25);
  ele.position.set(-0.55, 2.98, 0);
  g.add(ele);
  const yb = 2.98 + 2.95 * 1.25; // ~6.67
  pBox(g, M.marble, 2.35, 0.22, 1.85, -0.68, yb - 0.12, 0);
  for (const sz of [-1, 1]) pBox(g, M.marble, 1.95, 1.1, 0.09, -0.68, yb - 1.25, sz * 1.0);
  pBox(g, M.lime, 1.05, 0.36, 1.05, -0.68, yb + 0.06, 0);
  const obMat = cachedMat('de_obelisk', () => new THREE.MeshStandardMaterial({ map: obeliskTexture(), roughness: 0.58 }));
  const ob = mesh(new THREE.CylinderGeometry(0.32, 0.44, 4.3, 4), obMat, -0.68, yb + 0.42 + 2.15, 0);
  ob.rotation.y = Math.PI / 4;
  g.add(ob);
  const tip = mesh(new THREE.ConeGeometry(0.32, 0.62, 4), solidMat(0x9b4a3b, 0.6), -0.68, yb + 0.42 + 4.3 + 0.31, 0);
  tip.rotation.y = Math.PI / 4;
  g.add(tip);
  const topY = yb + 0.42 + 4.92;
  g.add(mesh(new THREE.SphereGeometry(0.36, 14, 10), M.gold, -0.68, topY + 0.34, 0));
  for (const sx of [-1, 1]) {
    const leaf = mesh(new THREE.ConeGeometry(0.08, 0.72, 5), M.gold, -0.68 + sx * 0.34, topY + 0.36, 0);
    leaf.rotation.z = -sx * 0.5;
    g.add(leaf);
  }
  pBox(g, M.gold, 0.58, 0.48, 0.06, -0.68, topY + 0.66, 0);
  pBox(g, M.gold, 0.08, 0.88, 0.08, -0.68, topY + 1.12, 0);
  pBox(g, M.gold, 0.46, 0.08, 0.08, -0.68, topY + 1.58, 0);
  return g;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * Cattedrale di Sant'Agata — 1:1 Monumental Scale
 * Local frame: origin = centre of facade base at Piazza level.
 * +z = toward Piazza del Duomo, church runs back along -z.
 * Placed at (27.6, PAVE_Y, -26.2), rotation.y = -Math.PI/2 (facade faces -x).
 * ═══════════════════════════════════════════════════════════════════════════ */

/** Voluta barocca a ricciolo (S-scroll) con urna sommitale per gli ordini della facciata del Vaccarini. */
function addBaroqueVolute(
  g: THREE.Object3D,
  mat: THREE.Material,
  spanW: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mirror = false
) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(spanW, 0);
  s.lineTo(spanW, h * 0.24);
  s.bezierCurveTo(spanW * 0.68, h * 0.16, spanW * 0.42, h * 0.88, 0, h);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2 });
  geo.translate(0, 0, -d / 2);
  const m = mesh(geo, mat, x, y, z);
  if (mirror) m.scale.x = -1;
  g.add(m);
  // Riccioli cilindrici inferiore e superiore + urna fiammeggiante esterna
  const dir = mirror ? -1 : 1;
  const botCurl = mesh(new THREE.CylinderGeometry(0.32, 0.32, d + 0.16, 12), mat, x + dir * (spanW - 0.28), y + 0.36, z);
  botCurl.rotation.x = Math.PI / 2;
  g.add(botCurl);
  const topCurl = mesh(new THREE.CylinderGeometry(0.26, 0.26, d + 0.16, 12), mat, x + dir * 0.26, y + h - 0.28, z);
  topCurl.rotation.x = Math.PI / 2;
  g.add(topCurl);
  const urn = makeBaroqueUrn(0.95, mats().marble);
  urn.position.set(x + dir * (spanW - 0.28), y + 0.64, z);
  g.add(urn);
}

/** Nicchia barocca incassata a conchiglia con piedistallo modanato e statua in marmo di Carrara. */
function addSaintNiche(
  g: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  saintH: number,
  raise: -1 | 0 | 1
) {
  const M = mats();
  // Cornice in pietra calcarea e sfondo concavo scuro
  pBox(g, M.lime, w + 0.36, h + 0.35, 0.20, x, y, z - 0.04);
  pBox(g, M.lava, w, h - w * 0.4, 0.16, x, y + 0.12, z + 0.03);
  const shell = mesh(new THREE.CircleGeometry(w * 0.5, 16, 0, Math.PI), M.lava, x, y + h - w * 0.32, z + 0.12);
  shell.castShadow = false;
  g.add(shell);
  const archRim = mesh(new THREE.TorusGeometry(w * 0.5 + 0.10, 0.10, 6, 16, Math.PI), M.lime, x, y + h - w * 0.32, z + 0.10);
  g.add(archRim);
  // Piedistallo sporgente con cornicetta
  pBox(g, M.lime, w * 0.92, 0.26, 0.72, x, y - 0.02, z + 0.22);
  pBox(g, M.lime, w * 0.72, 0.38, 0.52, x, y - 0.40, z + 0.16);
  const st = makeSaint(saintH, M.marble, raise);
  st.position.set(x, y + 0.24, z + 0.26);
  g.add(st);
}

/**
 * Segmento del muro perimetrale storico del Duomo di Catania (Sagrato + Giardino "La Floretta"):
 *  - 'garden': basamento lavico + muro pieno calcareo con specchiature + cornicione + cancellata in ferro battuto
 *              + pilastri monumentali con statue dei Santi (rivolte verso l'esterno) o urne barocche.
 *  - 'sagrato': parapetto calcareo con specchiature su base lavica (lascia piena vista della facciata)
 *               + cancellata in ferro battuto + pilastri con statue dei Santi.
 *  - 'rear': muro perimetrale pieno in pietra lavica e calcare con cancellata e urne sui pilastri.
 */
function addWallFenceSegment(
  g: THREE.Object3D,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  baseY: number,
  withStatues = false,
  mode: 'garden' | 'sagrato' | 'rear' = 'garden',
  outwardYaw?: number,
  skipStartPier = false,
  skipEndPier = false
) {
  const M = mats();
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  if (len < 0.25) return;
  const ang = -Math.atan2(dz, dx);
  const cx = (x1 + x2) / 2;
  const cz = (z1 + z2) / 2;

  const lavaH = mode === 'sagrato' ? 0.28 : mode === 'garden' ? 0.54 : 0.62;
  const stoneH = mode === 'sagrato' ? 0.82 : mode === 'rear' ? 1.52 : 1.28;
  const copingH = 0.20;
  const wallTopH = lavaH + stoneH + copingH; // sagrato: 1.30m sopra Y0 (=2.02m da Piazza); garden: 2.02m allineato al sagrato!
  const fenceH = mode === 'rear' ? 1.38 : 1.24;
  const pierH = wallTopH + fenceH + 0.08;
  const wallThick = mode === 'sagrato' ? 0.48 : 0.54;

  // 1. Basamento in pietra lavica dell'Etna
  const baseBand = mesh(new THREE.BoxGeometry(len + 0.04, lavaH, wallThick + 0.12), M.lavaTex, cx, baseY + lavaH / 2, cz);
  baseBand.rotation.y = ang;
  g.add(baseBand);

  // 2. Corpo murario pieno in pietra calcarea bianca di Siracusa
  const wallCore = mesh(new THREE.BoxGeometry(len, stoneH, wallThick), M.limeTex, cx, baseY + lavaH + stoneH / 2, cz);
  wallCore.rotation.y = ang;
  g.add(wallCore);

  // 3. Cornicione modanato di coronamento (doppio gradino aggettante)
  const copingUnder = mesh(new THREE.BoxGeometry(len + 0.08, 0.08, wallThick + 0.10), M.lime, cx, baseY + lavaH + stoneH + 0.04, cz);
  copingUnder.rotation.y = ang;
  g.add(copingUnder);
  const copingTop = mesh(new THREE.BoxGeometry(len + 0.14, 0.12, wallThick + 0.20), M.lime, cx, baseY + lavaH + stoneH + 0.14, cz);
  copingTop.rotation.y = ang;
  g.add(copingTop);

  // 4. Cancellata barocca in ferro battuto + corrimano e traversa 3D
  const fMat = gardenFenceMat().clone();
  fMat.map = gardenFenceMat().map!.clone();
  fMat.map.repeat.set(Math.max(1, Math.round(len / 2.2)), 1);
  fMat.map.needsUpdate = true;
  const fence = mesh(new THREE.PlaneGeometry(len, fenceH), fMat, cx, baseY + wallTopH + fenceH / 2, cz);
  fence.rotation.y = ang;
  fence.castShadow = false;
  g.add(fence);
  for (const ry of [0.06, fenceH - 0.16]) {
    const bar = mesh(new THREE.BoxGeometry(len, 0.05, 0.06), M.iron, cx, baseY + wallTopH + ry, cz);
    bar.rotation.y = ang;
    bar.castShadow = false;
    g.add(bar);
  }

  // 5. Pilastri monumentali + specchiature barocche incassate tra ogni campata
  const targetSpan = mode === 'sagrato' ? 4.4 : 4.8;
  const spans = Math.max(1, Math.round(len / targetSpan));
  const segLen = len / spans;
  const statueYaw = outwardYaw ?? ang;

  // Specchiature incorniciate sulle due facce del muro pieno in ogni campata
  if (segLen > 1.35) {
    const panelW = segLen - 0.98;
    const panelH = stoneH - 0.30;
    if (panelW > 0.45 && panelH > 0.35) {
      for (let i = 0; i < spans; i++) {
        const f = (i + 0.5) / spans;
        const sx = x1 + dx * f;
        const sz = z1 + dz * f;
        // Cornice sporgente + specchiatura incassata tono su tono
        const frame = mesh(
          new THREE.BoxGeometry(panelW, panelH, wallThick + 0.06),
          M.lime,
          sx,
          baseY + lavaH + stoneH / 2,
          sz
        );
        frame.rotation.y = ang;
        frame.castShadow = false;
        g.add(frame);
        const inset = mesh(
          new THREE.BoxGeometry(panelW - 0.24, panelH - 0.22, wallThick + 0.08),
          M.plasterWarm,
          sx,
          baseY + lavaH + stoneH / 2,
          sz
        );
        inset.rotation.y = ang;
        inset.castShadow = false;
        g.add(inset);
      }
    }
  }

  const pierW = mode === 'sagrato' ? 0.72 : 0.78;
  for (let i = 0; i <= spans; i++) {
    if (i === 0 && skipStartPier) continue;
    if (i === spans && skipEndPier) continue;
    const px = x1 + (dx * i) / spans;
    const pz = z1 + (dz * i) / spans;
    // Zoccolo lavico + fusto calcareo con specchiatura + capitello modanato
    pBox(g, M.lavaTex, pierW + 0.14, lavaH + 0.12, pierW + 0.14, px, baseY, pz);
    pBox(g, M.limeTex, pierW, pierH - lavaH - 0.12, pierW, px, baseY + lavaH + 0.12, pz);
    pBox(g, M.lime, pierW + 0.12, 0.14, pierW + 0.12, px, baseY + wallTopH - 0.12, pz).castShadow = false;
    pBox(g, M.lime, pierW + 0.24, 0.22, pierW + 0.24, px, baseY + pierH, pz);
    // Coronamento: Statue dei Santi sui pilastri principali, urne barocche sui restanti
    if (withStatues && (mode === 'sagrato' ? i % 2 === 0 || i === spans : i % 2 === 0)) {
      pBox(g, M.lime, pierW * 0.76, 0.24, pierW * 0.76, px, baseY + pierH + 0.22, pz);
      const st = makeSaint(mode === 'sagrato' ? 2.35 : 2.05, M.marble, i % 4 === 0 ? 1 : -1);
      st.position.set(px, baseY + pierH + 0.46, pz);
      st.rotation.y = statueYaw;
      g.add(st);
    } else {
      const urn = makeBaroqueUrn(mode === 'sagrato' ? 0.78 : 0.85, M.marble);
      urn.position.set(px, baseY + pierH + 0.22, pz);
      g.add(urn);
    }
  }
}

/** Cancello monumentale del Giardino della Cattedrale ("La Floretta") in asse col muro del sagrato su Piazza del Duomo. */
function addFlorettaGate(
  g: THREE.Object3D,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  baseY: number,
  outwardYaw: number,
  skipEndPier = false
) {
  const M = mats();
  const dx = x2 - x1;
  const dz = z2 - z1;
  const span = Math.hypot(dx, dz);
  if (span < 1.2) return;
  const ang = -Math.atan2(dz, dx);
  const cx = (x1 + x2) / 2;
  const cz = (z1 + z2) / 2;
  const pierH = 3.34; // allineato in quota ai pilastri del sagrato della Cattedrale

  // Pilastri monumentali con statue dei Santi in linea col sagrato (il pilastro sud può già essere fornito dal sagrato)
  const gatePiers: [number, number, -1 | 1][] = [[x1, z1, 1]];
  if (!skipEndPier) gatePiers.push([x2, z2, -1]);
  for (const [px, pz, raise] of gatePiers) {
    pBox(g, M.lavaTex, 0.96, 0.64, 0.96, px, baseY, pz);
    pBox(g, M.limeTex, 0.82, pierH - 0.64, 0.82, px, baseY + 0.64, pz);
    pBox(g, M.lime, 0.94, 0.14, 0.94, px, baseY + 1.90, pz).castShadow = false;
    pBox(g, M.lime, 1.06, 0.22, 1.06, px, baseY + pierH, pz);
    pBox(g, M.lime, 0.68, 0.24, 0.68, px, baseY + pierH + 0.22, pz);
    const st = makeSaint(2.35, M.marble, raise);
    st.position.set(px, baseY + pierH + 0.46, pz);
    st.rotation.y = outwardYaw;
    g.add(st);
  }

  // Fastigio ad arco barocco in ferro battuto + croce dorata sopra il cancello
  const archGrp = new THREE.Group();
  archGrp.position.set(cx, baseY + pierH - 0.05, cz);
  archGrp.rotation.y = ang;
  const archR = Math.max(0.9, span * 0.44);
  archGrp.add(mesh(new THREE.TorusGeometry(archR, 0.052, 6, 24, Math.PI), M.iron, 0, 0, 0));
  archGrp.add(mesh(new THREE.TorusGeometry(archR - 0.20, 0.030, 6, 20, Math.PI), M.iron, 0, 0, 0));
  pBox(archGrp, M.gold, 0.07, 0.56, 0.07, 0, archR + 0.02, 0).castShadow = false;
  pBox(archGrp, M.gold, 0.38, 0.07, 0.07, 0, archR + 0.36, 0).castShadow = false;
  g.add(archGrp);

  // Ante in ferro battuto semiaperte verso il corridoio interno lungo il fianco della Cattedrale
  const nx = Math.sin(outwardYaw);
  const nz = Math.cos(outwardYaw);
  const leafW = Math.min(1.65, span * 0.42);
  const leafMat = gardenFenceMat();
  for (const [hx, hz, sign] of [[x1, z1, 1], [x2, z2, -1]] as [number, number, number][]) {
    const ux = (dx / span) * sign;
    const uz = (dz / span) * sign;
    const leafCenterX = hx + ux * (leafW * 0.42) - nx * (leafW * 0.36);
    const leafCenterZ = hz + uz * (leafW * 0.42) - nz * (leafW * 0.36);
    const leaf = mesh(new THREE.PlaneGeometry(leafW, 2.55), leafMat, leafCenterX, baseY + 1.38, leafCenterZ);
    leaf.rotation.y = ang + sign * 0.68;
    leaf.castShadow = false;
    g.add(leaf);
  }
}

function makeCathedralMonument(realScale = false): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  // Real OSM way[58102740]: 32 m Baroque facade (34 m sagrato), 102 m total E-W length (+5.5 to -96.5),
  // 64 m cruciform transept at zc=-74.0, true circular octagonal dome & square 52 m bell tower.
  const W = realScale ? 32.0 : 21.0;
  const Y0 = 0.72; // raised sagrato
  const NAVE_W = realScale ? 15.6 : 11.4;
  const AISLE_W = realScale ? 28.0 : 18.2;
  const NAVE_TOP = realScale ? 21.5 : 18.2;
  const AISLE_TOP = realScale ? 13.0 : 11.2;
  const zEnd = realScale ? -91.0 : -42.5;
  const zc = realScale ? -74.0 : -32.0; // transept crossing
  const sagHalf = W * 0.5 + 1.2;

  /* — Sagrato: platea marmorea, scalinata con spalle, muro calcareo + cancellata e statue dei Santi — */
  pBox(g, M.lavaTex, W + 1.4, Y0, 2.4, 0, 0, -0.6);
  pBox(g, M.limeTex, W + 3.0, Y0, 4.4, 0, 0, 2.2);
  // Scalinata centrale in marmo bianco + muretti laterali (spalle)
  const stepBaseW = realScale ? 11.2 : 8.6;
  for (let k = 0; k < 3; k++) {
    pBox(g, M.marble, stepBaseW - k * 0.65, Y0 * (1 - (k + 1) * 0.25), 0.72, 0, 0, 4.55 + k * 0.72);
  }
  const bz = 3.95;
  const stepGap = realScale ? 5.8 : 4.4;
  for (const sx of [-1, 1]) {
    pBox(g, M.limeTex, 0.52, Y0 + 0.14, 2.2, sx * (stepGap - 0.15), 0, 5.25);
    pBox(g, M.lime, 0.62, 0.10, 2.3, sx * (stepGap - 0.15), Y0 + 0.14, 5.25);
  }

  // Muro perimetrale reale del sagrato (zoccolo lavico + muro calcareo a specchiature + cancellata barocca + statue)
  // Fronte Piazza del Duomo (local +Z, statue rivolte verso +Z -> outwardYaw = 0)
  addWallFenceSegment(g, -sagHalf, bz, -stepGap, bz, Y0, true, 'sagrato', 0, false, true);
  addWallFenceSegment(g, stepGap, bz, sagHalf, bz, Y0, true, 'sagrato', 0, true, false);
  // Risvolto Sud verso Palazzo Arcivescovile; a Nord (-sagHalf) prosegue in asse diritto tramite il cancello della Floretta!
  if (!realScale) {
    addWallFenceSegment(g, -sagHalf, 0.2, -sagHalf, bz, Y0, false, 'sagrato', -Math.PI / 2, false, true);
  }
  addWallFenceSegment(g, sagHalf, 0.2, sagHalf, bz, Y0, false, 'sagrato', Math.PI / 2, false, true);

  // Pilastri monumentali all'ingresso della scalinata centrale + ante del cancello in ferro battuto aperte
  for (const sx of [-1, 1]) {
    const gx = sx * stepGap;
    pBox(g, M.lavaTex, 1.06, 0.42, 1.06, gx, Y0, bz);
    pBox(g, M.limeTex, 0.90, 2.32, 0.90, gx, Y0 + 0.42, bz);
    pBox(g, M.lime, 1.12, 0.22, 1.12, gx, Y0 + 2.74, bz);
    const st = makeSaint(2.65, M.marble, sx === -1 ? -1 : 1);
    st.position.set(gx, Y0 + 2.96, bz);
    st.rotation.y = 0;
    g.add(st);
    // Anta aperta verso l'interno del sagrato
    const leaf = mesh(new THREE.PlaneGeometry(2.15, 2.35), gardenFenceMat(), gx - sx * 0.55, Y0 + 1.26, bz - 0.85);
    leaf.rotation.y = sx * 1.15;
    leaf.castShadow = false;
    g.add(leaf);
  }

  /* — Order 1: 6 colonne romane in granito grigio, portale del Vaccarini, nicchie a conchiglia — */
  const h1 = realScale ? 11.2 : 9.6;
  pBox(g, M.limeTex, W, h1, 2.6, 0, Y0, -1.8); // front face z = -0.5
  const s1 = W / 21.0;
  const cols1: [number, number][] = [
    [-9.1 * s1, -0.1],
    [-6.0 * s1, -0.1],
    [-2.75 * s1, -0.35],
    [2.75 * s1, -0.35],
    [6.0 * s1, -0.1],
    [9.1 * s1, -0.1],
  ];
  for (const [x, z] of cols1) {
    // Alto dado con zoccolo lavico e specchiatura calcarea
    pBox(g, M.lavaTex, 1.62, 0.32, 1.62, x, Y0, z);
    pBox(g, M.limeTex, 1.48, 0.96, 1.48, x, Y0 + 0.32, z);
    pBox(g, M.lime, 1.66, 0.16, 1.66, x, Y0 + 1.28, z);
    addColumn(g, x, Y0 + 1.44, z, h1 - 2.68, realScale ? 0.58 : 0.50, M.granite, M.lime);
    // Lesena binata di sfondo dietro ogni colonna
    pBox(g, M.lime, 0.95, h1 - 1.3, 0.24, x, Y0, -0.52).castShadow = false;
  }
  const ent1 = Y0 + h1 - 1.25;
  pBox(g, M.lime, W + 0.6, 0.66, 2.2, 0, ent1, -0.2);
  pBox(g, M.limeTex, W + 0.35, 0.86, 1.9, 0, ent1 + 0.66, -0.4);
  pBox(g, M.lime, W + 1.55, 0.58, 2.85, 0, ent1 + 1.52, 0.18);
  // Dentelli sotto il cornicione del 1° ordine
  for (let dx = -W * 0.48; dx <= W * 0.48; dx += 1.25) {
    pBox(g, M.lime, 0.24, 0.26, 0.36, dx, ent1 + 1.26, 0.62).castShadow = false;
  }

  // Portale centrale monumentale di Sant'Agata (colonnine binate, lunetta dorata, timpano spezzato + stemma)
  pBox(g, M.lime, 5.1, 7.6, 0.56, 0, Y0, -0.44);
  pBox(g, M.cathedralPortal, 3.25, 5.65, 0.28, 0, Y0, -0.28);
  g.add(mesh(new THREE.CircleGeometry(1.62, 24, 0, Math.PI), M.door, 0, Y0 + 5.65, -0.14));
  g.add(mesh(new THREE.TorusGeometry(1.66, 0.14, 8, 24, Math.PI), M.marble, 0, Y0 + 5.65, -0.14));
  for (const sx of [-1, 1]) {
    addColumn(g, sx * 2.1, Y0 + 0.35, -0.02, 6.8, 0.24, M.marble, M.lime);
  }
  pBox(g, M.lime, 5.6, 0.46, 0.82, 0, Y0 + 7.25, -0.12);
  // Timpano spezzato barocco sopra il portale con stemma borbonico/civico centrale
  for (const sx of [-1, 1]) {
    const halfPed = mesh(new THREE.BoxGeometry(1.85, 0.32, 0.58), M.lime, sx * 1.55, Y0 + 8.05, -0.05);
    halfPed.rotation.z = -sx * 0.36;
    g.add(halfPed);
  }
  addCoatOfArms(g, 0, Y0 + 8.35, 0.14, 1.15);

  for (const sx of [-1, 1]) {
    addSaintNiche(g, sx * 4.4 * s1, Y0 + 1.55, -0.44, 1.85, 4.45, 3.25, sx === -1 ? -1 : 1);
    addWindow(g, sx * 7.55 * s1, Y0 + 2.8, -0.48, 1.65, 4.0, { ped: 'tri' });
  }

  /* — Order 2: 4 colonne granitiche, finestrone centrale con balaustra, nicchie e volute barocche a S — */
  const y2 = ent1 + 2.1;
  const W2 = W * 0.74;
  const h2 = realScale ? 7.8 : 6.8;
  pBox(g, M.limeTex, W2, h2, 2.2, 0, y2, -2.0);
  for (const x of [-5.5 * s1, -2.0 * s1, 2.0 * s1, 5.5 * s1]) {
    pBox(g, M.limeTex, 1.18, 0.92, 1.18, x, y2, -0.65);
    addColumn(g, x, y2 + 0.92, -0.65, h2 - 2.32, realScale ? 0.46 : 0.40, M.granite, M.lime);
  }
  const ent2 = y2 + h2 - 1.4;
  pBox(g, M.lime, W2 + 0.6, 0.55, 1.9, 0, ent2, -0.75);
  pBox(g, M.limeTex, W2 + 0.3, 0.65, 1.6, 0, ent2 + 0.55, -0.9);
  pBox(g, M.lime, W2 + 1.35, 0.55, 2.35, 0, ent2 + 1.2, -0.35);
  // Finestrone del coro con balaustra marmorea sporgente
  addWindow(g, 0, y2 + 1.55, -0.98, 2.55, 3.85, { ped: 'seg', sill: false });
  balustradeRun(g, M.marble, -1.65, -0.58, 1.65, -0.58, y2 + 0.35, 1.05, 0.36);
  for (const sx of [-1, 1]) {
    addSaintNiche(g, sx * 3.75 * s1, y2 + 1.1, -0.98, 1.72, 4.05, 2.75, sx === -1 ? -1 : 1);
    addWindow(g, sx * 6.8 * s1, y2 + 1.8, -1.0, 1.25, 3.0, { ped: 'none' });
  }

  /* — Order 3: Attico, Rosone con raggiera, Timpano, Volute a S e Sant'Agata tra S. Pietro e S. Paolo — */
  const y3 = ent2 + 1.75;
  const W3 = realScale ? 11.4 : 8.2;
  const h3 = realScale ? 4.2 : 3.6;
  pBox(g, M.limeTex, W3, h3, 1.8, 0, y3, -2.4);
  for (const sx of [-1, 1]) {
    pBox(g, M.lime, 0.76, h3, 0.54, sx * (W3 * 0.44), y3, -1.4);
  }
  const roseY = y3 + h3 * 0.5;
  const rose = mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.18, 24), M.glass, 0, roseY, -1.5);
  rose.rotation.x = Math.PI / 2;
  g.add(rose);
  g.add(mesh(new THREE.TorusGeometry(1.40, 0.16, 8, 28), M.lime, 0, roseY, -1.46));
  // Raggiera scolpita del rosone
  for (let k = 0; k < 4; k++) {
    const spoke = mesh(new THREE.BoxGeometry(2.45, 0.11, 0.12), M.lime, 0, roseY, -1.39);
    spoke.rotation.z = (k * Math.PI) / 4;
    spoke.castShadow = false;
    g.add(spoke);
  }
  pBox(g, M.lime, W3 + 1.3, 0.48, 1.95, 0, y3 + h3, -1.35);
  triPrism(g, M.lime, W3 + 1.3, 2.55, 1.65, 0, y3 + h3 + 0.48, -1.35);
  // Statua sommitale di Sant'Agata (con palma)
  pBox(g, M.lime, 1.0, 0.98, 1.0, 0, y3 + h3 + 3.03, -1.35);
  const agata = makeSaint(3.45, M.marble, 1);
  agata.position.set(0, y3 + h3 + 4.01, -1.35);
  g.add(agata);
  for (const sx of [-1, 1]) {
    pBox(g, M.lime, 0.80, 0.85, 0.80, sx * (W3 * 0.5), y3 + h3 + 0.48, -1.35);
    const an = makeSaint(2.25, M.marble, sx === -1 ? -1 : 1);
    an.position.set(sx * (W3 * 0.5), y3 + h3 + 1.33, -1.35);
    g.add(an);
    // Volute barocche scolpite a S con urne fiammeggianti (sostituiscono i vecchi prismi piatti!)
    addBaroqueVolute(g, M.limeTex, (W2 - W3) * 0.5, 3.3, 1.45, sx * (W3 * 0.5), y3, -2.25, sx === -1);
    addBaroqueVolute(g, M.limeTex, (W - W2) * 0.5, 2.8, 1.75, sx * (W2 * 0.5), y2, -1.9, sx === -1);
  }

  /* — Navata, Navate Laterali, Transetto, Paraste e Portale Settentrionale sul Giardino — */
  const naveLen = realScale ? 86.0 : 38.0;
  const naveCZ = realScale ? -46.0 : -21.8;
  pBox(g, M.plasterWarm, AISLE_W, AISLE_TOP - Y0, naveLen, 0, Y0, naveCZ);
  pBox(g, M.lavaTex, AISLE_W + 0.25, 3.6, naveLen + 0.25, 0, Y0, naveCZ);
  pBox(g, M.lime, AISLE_W + 0.55, 0.36, naveLen + 0.5, 0, AISLE_TOP - 0.36, naveCZ);
  for (const sx of [-1, 1]) {
    wedge(g, M.terracotta, (AISLE_W - NAVE_W) / 2 + 0.6, 2.2, naveLen + 0.4, sx * (NAVE_W / 2 - 0.1), AISLE_TOP, naveCZ, sx === -1);
  }
  pBox(g, M.plasterWarm, NAVE_W, NAVE_TOP - Y0, naveLen, 0, Y0, naveCZ);
  pBox(g, M.lime, NAVE_W + 0.55, 0.42, naveLen + 0.5, 0, NAVE_TOP - 0.42, naveCZ);
  gableRoof(g, M.terracotta, NAVE_W + 1.2, 3.8, naveLen + 0.6, 0, NAVE_TOP, naveCZ);

  // Transetto cruciforme
  const tranW = realScale ? 64.0 : 28.0;
  const tranD = realScale ? 21.0 : 10.5;
  pBox(g, M.plasterWarm, tranW, NAVE_TOP - Y0, tranD, 0, Y0, zc);
  pBox(g, M.lavaTex, tranW + 0.25, 3.6, tranD + 0.25, 0, Y0, zc);
  pBox(g, M.lime, tranW + 0.55, 0.42, tranD + 0.55, 0, NAVE_TOP - 0.42, zc);
  gableRoof(g, M.terracotta, tranD + 1.2, 3.8, tranW + 0.6, 0, NAVE_TOP, zc, 'x');

  const bayZs = realScale ? [-10, -20, -30, -40, -50, -60] : [-8.0, -15.5, -23.0];
  for (const sx of [-1, 1]) {
    const ry = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    for (const wz of bayZs) {
      addWindow(onWall(g, sx * (NAVE_W / 2), 0, wz, ry), 0, NAVE_TOP - 5.2, 0, 1.5, 3.5, { ped: 'seg' });
      addWindow(onWall(g, sx * (AISLE_W / 2), 0, wz, ry), 0, 5.8, 0, 1.4, 3.4, { ped: 'tri' });
      // Paraste strutturali in pietra calcarea tra le campate
      pBox(g, M.lime, 0.34, AISLE_TOP - Y0 - 0.36, 0.68, sx * (AISLE_W / 2 + 0.08), Y0, wz + 5.0).castShadow = false;
      pBox(g, M.lime, 0.34, NAVE_TOP - AISLE_TOP, 0.62, sx * (NAVE_W / 2 + 0.08), AISLE_TOP, wz + 5.0).castShadow = false;
    }
    const te = onWall(g, sx * (tranW / 2), 0, zc, ry);
    for (const wx of realScale ? [-5.5, 0, 5.5] : [-2.4, 2.4]) {
      addWindow(te, wx, 10.2, 0, 1.55, 4.6, { ped: 'tri' });
    }
  }

  // Portale barocco settentrionale (fianco nord -X affacciato sul Giardino della Floretta!)
  {
    const northPortalZ = realScale ? -25.0 : -15.5;
    const np = onWall(g, -(AISLE_W / 2), Y0, northPortalZ, -Math.PI / 2);
    pBox(np, M.limeTex, 4.2, 6.2, 0.42, 0, 0, 0.08);
    pBox(np, M.cathedralPortal, 2.4, 4.4, 0.22, 0, 0, 0.20);
    for (const sx of [-1, 1]) addColumn(np, sx * 1.55, 0.25, 0.42, 4.8, 0.22, M.marble, M.lime);
    pBox(np, M.lime, 4.6, 0.38, 0.72, 0, 5.15, 0.22);
    triPrism(np, M.lime, 4.4, 1.35, 0.56, 0, 5.53, 0.22);
    addCoatOfArms(np, 0, 6.2, 0.55, 0.78);
  }

  /* — 3 Absidi Normanne in pietra lavica (1094) con arcate cieche e monofore — */
  const apse = (x: number, r: number, h: number, nArches: number) => {
    const cg = new THREE.CylinderGeometry(r, r + 0.2, h, 22, 1, false, Math.PI / 2, Math.PI);
    g.add(mesh(cg, M.lavaTex, x, Y0 + h / 2, zEnd));
    // Cornice calcarea sommitale
    g.add(mesh(new THREE.CylinderGeometry(r + 0.28, r + 0.28, 0.45, 22, 1, false, Math.PI / 2, Math.PI), M.lime, x, Y0 + h - 0.22, zEnd));
    g.add(mesh(new THREE.ConeGeometry(r + 0.35, 3.5, 22, 1, false, Math.PI / 2, Math.PI), M.terracotta, x, Y0 + h + 1.75, zEnd));
    // Arcate cieche normanne e strette monofore
    for (let i = 0; i < nArches; i++) {
      const a = Math.PI * 0.5 + ((i + 0.5) / nArches) * Math.PI;
      const ax = x + Math.sin(a) * (r + 0.14);
      const az = zEnd + Math.cos(a) * (r + 0.14);
      const pier = mesh(new THREE.BoxGeometry(0.32, h - 1.2, 0.30), M.lava, ax, Y0 + (h - 1.2) / 2, az);
      pier.rotation.y = a;
      g.add(pier);
      // Stretta monofora incassata
      const slit = mesh(new THREE.BoxGeometry(0.42, 2.35, 0.18), M.glass, x + Math.sin(a) * (r + 0.06), Y0 + h * 0.56, zEnd + Math.cos(a) * (r + 0.06));
      slit.rotation.y = a;
      slit.castShadow = false;
      g.add(slit);
    }
  };
  apse(0, realScale ? 6.2 : 4.5, realScale ? 18.0 : 14.8, 5);
  apse(realScale ? -9.5 : -6.2, realScale ? 3.8 : 2.8, realScale ? 13.5 : 10.8, 3);
  apse(realScale ? 9.5 : 6.2, realScale ? 3.8 : 2.8, realScale ? 13.5 : 10.8, 3);

  /* — Tamburo Ottagonale, Cupola a Costoloni, Lanterna e Croce — */
  const drumR = realScale ? 7.4 : 5.2;
  const drumH = realScale ? 6.8 : 5.4;
  g.add(mesh(new THREE.CylinderGeometry(drumR, drumR + 0.25, drumH, 8), M.plasterWarm, 0, NAVE_TOP + drumH / 2, zc));
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) * Math.PI) / 4;
    addWindow(onWall(g, Math.sin(a) * (drumR - 0.3), NAVE_TOP + 1.3, zc + Math.cos(a) * (drumR - 0.3), a), 0, 0, 0, 1.45, 3.2, { ped: 'seg', sill: false });
    // Paraste angolari del tamburo
    const ca = (k * Math.PI) / 4;
    const pil = mesh(new THREE.BoxGeometry(0.55, drumH, 0.55), M.limeTex, Math.sin(ca) * (drumR + 0.06), NAVE_TOP + drumH / 2, zc + Math.cos(ca) * (drumR + 0.06));
    pil.rotation.y = ca;
    g.add(pil);
  }
  pCyl(g, M.lime, drumR + 0.72, drumR + 0.72, 0.52, 0, NAVE_TOP + drumH, zc, 24);
  const ringR = drumR + 0.35;
  const ring: [number, number][] = [];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    ring.push([Math.sin(a) * ringR, zc + Math.cos(a) * ringR]);
  }
  addBalusters(g, ring, NAVE_TOP + drumH + 0.5, 1.1, M.marble);
  const rail = mesh(new THREE.TorusGeometry(ringR, 0.11, 6, 48), M.marble, 0, NAVE_TOP + drumH + 1.65, zc);
  rail.rotation.x = Math.PI / 2;
  g.add(rail);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const st = makeSaint(1.85, M.marble, 0);
    st.position.set(Math.sin(a) * ringR, NAVE_TOP + drumH + 0.5, zc + Math.cos(a) * ringR);
    st.rotation.y = a;
    g.add(st);
  }
  const dBase = NAVE_TOP + drumH + 0.5;
  const domeR = drumR - 0.15;
  const dome = mesh(new THREE.SphereGeometry(domeR, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.lead, 0, dBase, zc);
  dome.scale.y = 0.98;
  g.add(dome);
  for (let k = 0; k < 4; k++) {
    const rib = mesh(new THREE.TorusGeometry(domeR + 0.09, 0.13, 6, 28, Math.PI), M.lime, 0, dBase, zc);
    rib.rotation.y = (k * Math.PI) / 4;
    rib.scale.y = 0.98;
    g.add(rib);
  }
  const ly = dBase + domeR * 0.96;
  pCyl(g, M.lime, 2.05, 2.35, 0.8, 0, ly - 0.3, zc, 12);
  pCyl(g, M.glass, 1.48, 1.48, 2.6, 0, ly + 0.5, zc, 12);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    pCyl(g, M.lime, 0.16, 0.16, 2.6, Math.sin(a) * 1.72, ly + 0.5, zc + Math.cos(a) * 1.72, 8);
  }
  pCyl(g, M.lime, 2.15, 2.15, 0.5, 0, ly + 3.1, zc, 12);
  g.add(mesh(new THREE.SphereGeometry(1.65, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.lead, 0, ly + 3.6, zc));
  g.add(mesh(new THREE.SphereGeometry(0.32, 10, 8), M.gold, 0, ly + 5.4, zc));
  pBox(g, M.gold, 0.14, 1.6, 0.14, 0, ly + 5.6, zc);
  pBox(g, M.gold, 0.9, 0.14, 0.14, 0, ly + 6.5, zc);

  /* — Campanile Sud (Carmelo Sciuto-Patti, 1869 — con campane, orologi, bugnato e cuspide ramata) — */
  const tx = realScale ? 17.0 : 13.0;
  const tz = realScale ? -58.0 : -15.5;
  const tw = realScale ? 6.2 : 4.8;
  const th1 = realScale ? 16.5 : 13.5;
  const th2 = realScale ? 10.5 : 8.8;
  const th3 = realScale ? 6.8 : 5.5;
  pBox(g, M.lavaTex, tw, th1, tw, tx, Y0, tz);
  pBox(g, M.lime, tw + 0.35, 0.45, tw + 0.35, tx, Y0 + th1 - 0.22, tz);
  pBox(g, M.limeTex, tw - 0.5, th2, tw - 0.5, tx, Y0 + th1, tz);
  pBox(g, M.lime, tw + 0.25, 0.58, tw + 0.25, tx, Y0 + th1 + th2, tz);
  pBox(g, M.limeTex, tw - 1.2, th3, tw - 1.2, tx, Y0 + th1 + th2 + 0.55, tz);
  // Bugnato d'angolo e campana in bronzo visibile nella cella campanaria
  const hw2 = (tw - 0.5) * 0.5;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      pBox(g, M.lime, 0.42, th2, 0.42, tx + sx * (hw2 - 0.08), Y0 + th1, tz + sz * (hw2 - 0.08)).castShadow = false;
    }
  }
  const mainBell = mesh(new THREE.ConeGeometry(0.95, 1.45, 14), M.bronze, tx, Y0 + th1 + 3.4, tz);
  g.add(mainBell);
  for (const [dx, dz, ry] of [
    [hw2, 0, Math.PI / 2],
    [-hw2, 0, -Math.PI / 2],
    [0, hw2, 0],
    [0, -hw2, Math.PI],
  ] as [number, number, number][]) {
    const face2 = onWall(g, tx + dx, Y0 + th1 + 1.8, tz + dz, ry);
    addWindow(face2, 0, 0.6, 0, 1.85, 4.1, { ped: 'seg', sill: false });
    // Balconcino in pietra sulla cella campanaria
    balustradeRun(face2, M.marble, -1.1, 0.25, 1.1, 0.25, 0.2, 0.72, 0.35);
  }
  // 3° ordine con quadranti d'orologio illuminati su tutti e 4 i lati
  const hw3 = (tw - 1.2) * 0.5;
  for (const [dx, dz, ry] of [
    [hw3, 0, Math.PI / 2],
    [-hw3, 0, -Math.PI / 2],
    [0, hw3, 0],
    [0, -hw3, Math.PI],
  ] as [number, number, number][]) {
    const face3 = onWall(g, tx + dx, Y0 + th1 + th2 + 0.6, tz + dz, ry);
    addWindow(face3, 0, 0.5, 0, 1.45, 2.7, { ped: 'tri', sill: false });
    const clockY = th3 - 1.55;
    const dial = mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.10, 20), M.lampGlass, 0, clockY, 0.08);
    dial.rotation.x = Math.PI / 2;
    dial.castShadow = false;
    face3.add(dial);
    face3.add(mesh(new THREE.TorusGeometry(0.92, 0.08, 6, 20), M.gold, 0, clockY, 0.12));
    pBox(face3, M.iron, 0.07, 0.55, 0.04, 0, clockY, 0.16).castShadow = false;
    const hHand = pBox(face3, M.iron, 0.44, 0.07, 0.04, 0.16, clockY, 0.16);
    hHand.rotation.z = 0.55;
    hHand.castShadow = false;
  }
  const spireBase = Y0 + th1 + th2 + 0.55 + th3;
  pBox(g, M.lime, tw - 0.5, 0.55, tw - 0.5, tx, spireBase, tz);
  // Pinnacoli angolari alla base della cuspide
  const pinOff = (tw - 0.8) * 0.5;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const urn = makeBaroqueUrn(0.9, M.marble);
      urn.position.set(tx + sx * pinOff, spireBase + 0.55, tz + sz * pinOff);
      g.add(urn);
    }
  }
  const spireH = realScale ? 13.5 : 10.8;
  const cap = mesh(new THREE.ConeGeometry(tw * 0.66, spireH, 8), M.copper, tx, spireBase + 0.55 + spireH * 0.5, tz);
  cap.rotation.y = Math.PI / 8;
  g.add(cap);
  const tipY = spireBase + 0.55 + spireH;
  g.add(mesh(new THREE.SphereGeometry(0.34, 10, 8), M.gold, tx, tipY + 0.25, tz));
  pBox(g, M.gold, 0.12, 1.35, 0.12, tx, tipY + 0.45, tz);
  pBox(g, M.gold, 0.74, 0.12, 0.12, tx, tipY + 1.18, tz);

  /* — Terme Achilliane (Ingresso archeologico sul fianco SW del sagrato) — */
  if (realScale) {
    const ax = sagHalf - 2.3;
    const az = -1.8;
    pBox(g, M.lavaTex, 4.6, 0.48, 7.2, ax, 0.02, az);
    pBox(g, M.lava, 3.4, 0.12, 5.8, ax, 0.4, az);
    balustradeRun(g, M.marble, ax - 2.1, az - 3.4, ax + 2.1, az - 3.4, 0.48, 0.96);
    balustradeRun(g, M.marble, ax + 2.1, az - 3.4, ax + 2.1, az + 3.4, 0.48, 0.96);
    balustradeRun(g, M.marble, ax - 2.1, az + 3.4, ax + 2.1, az + 3.4, 0.48, 0.96);
    for (let s = 0; s < 5; s++) {
      pBox(g, M.lavaTex, 2.6, 0.1, 0.55, ax - 0.1, 0.42 - s * 0.08, az - 1.8 + s * 0.55);
    }
    pBox(g, M.limeTex, 2.8, 1.8, 0.5, ax, 0.48, az - 2.8);
    pBox(g, M.lime, 3.1, 0.24, 0.7, ax, 2.28, az - 2.8);
  }

  return g;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * Giardino della Cattedrale ("La Floretta") — Muro di Cinta Storico,
 * Cancellata Barocca con Statue dei Santi, Cancello Monumentale & Alberature
 * ═══════════════════════════════════════════════════════════════════════════ */

function makeGardenTree(rng: () => number, kind: 'ficus' | 'cypress' | 'citrus'): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  if (kind === 'cypress') {
    pCyl(g, M.bark, 0.22, 0.34, 3.2, 0, 0, 0, 8);
    const leaf = solidMat(0x284e2b, 0.92);
    for (let i = 0; i < 4; i++) {
      const h = 3.6 - i * 0.55;
      const r = 1.25 - i * 0.24;
      const cone = mesh(new THREE.ConeGeometry(r, h, 9), leaf, 0, 2.8 + i * 1.9 + h / 2, 0);
      g.add(cone);
    }
    return g;
  }
  if (kind === 'citrus') {
    pCyl(g, M.bark, 0.16, 0.24, 1.7, 0, 0, 0, 7);
    const leaf = solidMat(0x3b7a35, 0.88);
    const crown = mesh(new THREE.IcosahedronGeometry(1.55, 1), leaf, 0, 2.6, 0);
    crown.scale.set(1.15, 0.9, 1.15);
    g.add(crown);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + rng() * 0.4;
      const or = mesh(new THREE.SphereGeometry(0.12, 6, 5), M.orangeFruit, Math.cos(a) * 1.32, 2.3 + (i % 3) * 0.38, Math.sin(a) * 1.32);
      or.castShadow = false;
      g.add(or);
    }
    return g;
  }
  // Ficus / Magnolia mediterranea con tronco diramato
  pCyl(g, M.bark, 0.36, 0.58, 3.6, 0, 0, 0, 9);
  for (const [bx, bz, tilt] of [[-0.55, 0.35, 0.38], [0.55, -0.35, -0.35]] as [number, number, number][]) {
    const limb = mesh(new THREE.CylinderGeometry(0.16, 0.26, 2.0, 7), M.bark, bx, 4.1, bz);
    limb.rotation.z = tilt;
    g.add(limb);
  }
  const greens = [0x3d7d3a, 0x4b8f44, 0x2e6b32, 0x589f4e];
  const branches: [number, number, number, number][] = [
    [0, 5.8, 0, 2.8],
    [-1.7, 5.1, 0.95, 2.2],
    [1.7, 5.2, -0.85, 2.3],
    [0.95, 5.0, 1.6, 2.05],
    [-1.1, 5.3, -1.5, 2.15],
    [0, 7.2, 0.2, 2.0],
  ];
  branches.forEach(([bx, by, bz, br], idx) => {
    const canopy = mesh(new THREE.IcosahedronGeometry(br * (0.92 + rng() * 0.18), 1), solidMat(greens[idx % greens.length], 0.9), bx, by, bz);
    canopy.scale.set(1.18, 0.78, 1.15);
    g.add(canopy);
  });
  return g;
}

/** Monumento "Fortes in Fide" (piedistallo ottagonale in lava/calcare, stele e statua) nel Giardino della Floretta. */
function makeFortesInFideMonument(): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  pCyl(g, M.lavaTex, 1.65, 1.82, 0.28, 0, 0, 0, 8);
  pCyl(g, M.lime, 1.38, 1.48, 0.24, 0, 0.28, 0, 8);
  pBox(g, M.limeTex, 1.45, 2.05, 1.45, 0, 0.52, 0);
  pBox(g, M.lime, 1.68, 0.22, 1.68, 0, 2.57, 0);
  const plaque = makeSignPlaqueMat('FORTES IN FIDE', '#2b2824', '#f2e4c2');
  pBox(g, plaque, 0.98, 0.42, 0.06, -0.74, 1.45, 0).rotation.y = -Math.PI / 2;
  const faith = makeSaint(2.55, M.marble, 1);
  faith.position.set(0, 2.79, 0);
  faith.rotation.y = -Math.PI / 2;
  g.add(faith);
  return g;
}

function makeCathedralFlorettaGarden(customBounds?: { minX: number; maxX: number; minZ: number; maxZ: number; gateZ: number }): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  const F = customBounds ?? DUOMO_PLACEMENTS.floretta;
  const baseY = PAVE_Y;
  const rng = mulberry32(4242);

  const gw = F.maxX - F.minX - 1.4;
  const gd = F.maxZ - F.minZ - 1.2;
  const gcx = (F.minX + F.maxX) / 2;
  const gcz = (F.minZ + F.maxZ) / 2;

  const bed = mesh(new THREE.BoxGeometry(gw, 0.16, gd), M.grass, gcx, baseY + 0.08, gcz);
  bed.castShadow = false;
  g.add(bed);

  // Viale inghiaiato + cordoli d'aiuola in pietra calcarea e lavica
  pBox(g, M.gravel, gw - 1.6, 0.04, 3.2, gcx, baseY + 0.16, F.gateZ);
  pBox(g, M.lime, gw - 4.0, 0.24, 0.28, gcx + 0.5, baseY + 0.16, F.gateZ - 3.3);
  pBox(g, M.lime, gw - 4.0, 0.24, 0.28, gcx + 0.5, baseY + 0.16, F.gateZ + 3.3);

  // 1) Fronte Ovest su Piazza del Duomo (muro pieno + cancellata + statue rivolte a Ovest = -PI/2)
  addWallFenceSegment(g, F.minX, F.minZ, F.minX, F.gateZ - 1.85, baseY, true, 'garden', -Math.PI / 2, false, true);
  addWallFenceSegment(g, F.minX, F.gateZ + 1.85, F.minX, F.maxZ, baseY, true, 'garden', -Math.PI / 2, true, false);
  addFlorettaGate(g, F.minX, F.gateZ - 1.85, F.minX, F.gateZ + 1.85, baseY, -Math.PI / 2);

  // 2) Lungo muro Nord su Via Vittorio Emanuele II (statue rivolte a Nord = Math.PI)
  addWallFenceSegment(g, F.minX, F.minZ, F.maxX, F.minZ, baseY, true, 'garden', Math.PI, true, false);

  // 3) Chiusura Est verso Via Sant'Agata
  addWallFenceSegment(g, F.maxX, F.minZ, F.maxX, F.maxZ, baseY, false, 'rear', Math.PI / 2, true, false);

  // Monumento "Fortes in Fide" + panchine storiche
  const statX = F.minX + Math.min(10.0, gw * 0.28);
  const mon = makeFortesInFideMonument();
  mon.position.set(statX, baseY + 0.16, F.gateZ);
  g.add(mon);

  // Alberature mediterranee
  const northRowZ = F.minZ + 2.8;
  const southRowZ = F.maxZ - 2.6;
  const spanX = Math.max(12, F.maxX - F.minX - 8.5);
  const nNorth = Math.max(3, Math.round(spanX / 9.5));
  for (let i = 0; i <= nNorth; i++) {
    const tx = F.minX + 4.2 + (i / nNorth) * spanX;
    const kind: 'ficus' | 'cypress' = i === nNorth ? 'cypress' : 'ficus';
    const tr = makeGardenTree(rng, kind);
    tr.position.set(tx, baseY + 0.16, northRowZ + ((i % 2) - 0.5) * 0.4);
    tr.rotation.y = rng() * Math.PI * 2;
    g.add(tr);
  }
  const nSouth = Math.max(2, Math.round(spanX / 11.5));
  for (let i = 0; i <= nSouth; i++) {
    const tx = F.minX + 5.0 + (i / nSouth) * (spanX - 1.5);
    const tr = makeGardenTree(rng, 'citrus');
    tr.position.set(tx, baseY + 0.16, southRowZ);
    tr.rotation.y = rng() * Math.PI * 2;
    g.add(tr);
  }

  return g;
}

/** Tall Italian umbrella pine (Pinus pinea) matching Piazza del Duomo / La Floretta aerial canopy. */
function makeUmbrellaPine(rng: () => number): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  const trunkH = 7.4 + rng() * 1.4;
  pCyl(g, M.bark, 0.28, 0.44, trunkH, 0, 0, 0, 9);
  const pineLeaf = solidMat(0x2d5e31, 0.9);
  const pineHighlight = solidMat(0x3a723d, 0.88);
  for (const [bx, by, bz, r, h] of [
    [0, trunkH + 0.9, 0, 3.2, 1.9],
    [-1.45, trunkH + 0.5, 0.95, 2.2, 1.5],
    [1.55, trunkH + 0.6, -0.75, 2.3, 1.5],
    [0.3, trunkH + 1.45, 1.15, 1.95, 1.4],
  ] as [number, number, number, number, number][]) {
    const cap = mesh(new THREE.SphereGeometry(r, 12, 8), bx === 0 ? pineLeaf : pineHighlight, bx, by, bz);
    cap.scale.set(1.16, h / (r * 2), 1.16);
    g.add(cap);
  }
  return g;
}

/** Standalone exact-polygon builder for La Floretta (WAY 58102763) + Muro storico del Duomo + Fortes in Fide. */
function makeCathedralFlorettaGardenPolygon(spec: StandaloneStructureSpec): {
  group: THREE.Group;
  localBoxes: LayoutAABB[];
  localCircles: LayoutCircle[];
} {
  const g = new THREE.Group();
  const M = mats();
  const baseY = PAVE_Y;
  const rng = mulberry32(4242);
  const poly = spec.worldPolygon ?? [];
  const localPts: [number, number][] = poly.map(([wx, wz]) => {
    const lp = worldToLocal(wx, wz, spec.frame);
    return [lp.lx / spec.scaleX, lp.lz / spec.scaleZ];
  });

  // Exact extruded grass lawn matching WAY 58102763
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let sumX = 0;
  let sumZ = 0;
  if (localPts.length >= 3) {
    const shape = new THREE.Shape();
    localPts.forEach(([x, z], idx) => {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
      sumX += x;
      sumZ += z;
      if (idx === 0) shape.moveTo(x, -z);
      else shape.lineTo(x, -z);
    });
    shape.closePath();
    const bedGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: false });
    bedGeo.rotateX(-Math.PI / 2);
    const bed = new THREE.Mesh(bedGeo, M.grass);
    bed.position.y = baseY;
    bed.receiveShadow = true;
    g.add(bed);
  }
  const polyCX = localPts.length ? sumX / localPts.length : 0;
  const polyCZ = localPts.length ? sumZ / localPts.length : 0;

  // Viale inghiaiato interno verso il monumento "Fortes in Fide"
  pBox(g, M.gravel, 2.4, 0.04, 10.6, -6.4, baseY + 0.16, 2.2);
  pBox(g, M.lime, 0.24, 0.22, 9.6, -7.75, baseY + 0.16, 2.2).castShadow = false;
  pBox(g, M.lime, 0.24, 0.22, 9.6, -5.05, baseY + 0.16, 2.2).castShadow = false;

  // Muro perimetrale monumentale unificato in asse perfetto col sagrato della Cattedrale:
  // - Lato Ovest (Piazza del Duomo): rettilineo continuo allineato al muro del sagrato fino all'angolo di Via V. Emanuele II
  // - Cancello della Floretta: esattamente in asse tra l'angolo SW del giardino e l'estremità NW del sagrato
  // - Lato Nord (Via Vittorio Emanuele II): muro continuo con cancellata + statue rivolte a Nord
  // - Lato Sud (corridoio lungo la navata della Cattedrale): solo cordolo basso d'aiuola, NESSUN falso muro!
  const localBoxes: LayoutAABB[] = [];
  const pushEdgeCollider = (ax: number, az: number, bx: number, bz: number) => {
    localBoxes.push({
      minX: Math.min(ax, bx) - 0.34,
      maxX: Math.max(ax, bx) + 0.34,
      minZ: Math.min(az, bz) - 0.34,
      maxZ: Math.max(az, bz) + 0.34,
    });
  };

  let gateJoinPt: [number, number] | null = null;
  let westOutwardYaw = -Math.PI / 2;

  for (let i = 0; i < localPts.length; i++) {
    const a = localPts[i];
    const b = localPts[(i + 1) % localPts.length];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.25) continue;
    const mx = (a[0] + b[0]) * 0.5;
    const mz = (a[1] + b[1]) * 0.5;

    // Normale uscente dal centroide del giardino per orientare correttamente le statue verso l'esterno
    let nx = -dz / len;
    let nz = dx / len;
    if (nx * (mx - polyCX) + nz * (mz - polyCZ) < 0) {
      nx = -nx;
      nz = -nz;
    }
    const outwardYaw = Math.atan2(nx, nz);

    // Lato Sud adiacente al corridoio lungo la navata della Cattedrale: cordolo basso in pietra calcarea
    const isSouthChurchEdge = nz > 0.65 && mz > polyCZ + 1.2;
    if (isSouthChurchEdge) {
      const ang = -Math.atan2(dz, dx);
      const curb = mesh(new THREE.BoxGeometry(len, 0.34, 0.36), M.lime, mx, baseY + 0.17, mz);
      curb.rotation.y = ang;
      curb.castShadow = false;
      g.add(curb);
      continue;
    }

    // Lato Ovest su Piazza del Duomo: rettilineo continuo fino al pilastro del cancello in asse col sagrato
    const isWestPiazzaEdge = nx < -0.65 && mx < polyCX - 2.0;
    if (isWestPiazzaEdge) {
      westOutwardYaw = outwardYaw;
      gateJoinPt = a[1] > b[1] ? [a[0], a[1]] : [b[0], b[1]];
      const northCornerPt: [number, number] = a[1] < b[1] ? [a[0], a[1]] : [b[0], b[1]];
      addWallFenceSegment(
        g,
        northCornerPt[0],
        northCornerPt[1],
        gateJoinPt[0],
        gateJoinPt[1],
        baseY,
        true,
        'garden',
        outwardYaw,
        false,
        true
      );
      pushEdgeCollider(northCornerPt[0], northCornerPt[1], gateJoinPt[0], gateJoinPt[1]);
      continue;
    }

    // Lato Nord su Via Vittorio Emanuele II (muro monumentale con statue) vs chiusura Est
    const isNorthStreetEdge = nz < -0.50;
    addWallFenceSegment(
      g,
      a[0],
      a[1],
      b[0],
      b[1],
      baseY,
      isNorthStreetEdge,
      isNorthStreetEdge ? 'garden' : 'rear',
      outwardYaw
    );
    pushEdgeCollider(a[0], a[1], b[0], b[1]);
  }

  // Cancello della Floretta esattamente in asse tra l'angolo SW del giardino e l'estremità NW del sagrato Cattedrale
  if (gateJoinPt) {
    const catSpec = STRUCTURE_BY_ID.cattedrale_sant_agata;
    const sagNWWorld = specLocalToWorld(-45.5 - 3.95, -(32.0 * 0.5 + 1.2), catSpec);
    const sagNWLocal = worldToLocal(sagNWWorld.x, sagNWWorld.z, spec.frame);
    const sx = sagNWLocal.lx / spec.scaleX;
    const sz = sagNWLocal.lz / spec.scaleZ;
    addFlorettaGate(g, gateJoinPt[0], gateJoinPt[1], sx, sz, baseY, westOutwardYaw, true);
  }

  // Monumento "Fortes in Fide" al centro dell'aiuola occidentale
  const fx = -6.4;
  const fz = -0.5;
  const mon = makeFortesInFideMonument();
  mon.position.set(fx, baseY + 0.16, fz);
  g.add(mon);

  // Pini domestici (Pinus pinea) + agrumi/oleandri mediterranei dentro il perimetro unificato
  const pineSpots: [number, number][] = [
    [-11.2, 2.8],
    [-2.4, -4.2],
    [5.8, -3.2],
    [11.4, 1.8],
  ];
  const localCircles: LayoutCircle[] = [{ x: fx, z: fz, r: 1.5 }];
  for (const [px, pz] of pineSpots) {
    const pine = makeUmbrellaPine(rng);
    pine.position.set(px, baseY + 0.16, pz);
    pine.rotation.y = rng() * Math.PI * 2;
    g.add(pine);
    localCircles.push({ x: px, z: pz, r: 0.65 });
  }
  for (const [cx, cz] of [
    [-11.8, -5.8],
    [-7.4, -6.2],
    [1.8, 3.6],
    [9.4, 3.4],
  ] as [number, number][]) {
    const citrus = makeGardenTree(rng, 'citrus');
    citrus.position.set(cx, baseY + 0.16, cz);
    g.add(citrus);
  }

  return { group: g, localBoxes, localCircles };
}

/* ═══════════════════════════════════════════════════════════════════════════
 * Palazzo del Duomo Ovest (West Facade Opposite Cathedral / Piazza Duomo)
 * Polychrome Sicilian Baroque: volcanic basalt bays, continuous cream
 * limestone pilasters, ground arches, Baroque pediments (south 5 bays),
 * burgundy awnings (north 4 bays), square attic windows & café parasols.
 * ═══════════════════════════════════════════════════════════════════════════ */

function makeSignPlaqueMat(text: string, bg: string, fg: string): THREE.MeshStandardMaterial {
  return cachedMat(`de_sign|${text}|${bg}|${fg}`, () => {
    const tex = makeCanvasTex(256, 64, (ctx, w, h) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#d9cdb0';
      ctx.lineWidth = 4;
      ctx.strokeRect(3, 3, w - 6, h - 6);
      ctx.fillStyle = fg;
      ctx.font = 'bold 28px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, w / 2, h / 2 + 1);
    });
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 });
  });
}

function addRoundArchBay(
  face: THREE.Group,
  x: number,
  hSpring: number,
  openW: number,
  matFrame: THREE.Material,
  matGlass: THREE.Material,
  signMat?: THREE.MeshStandardMaterial
) {
  const half = openW / 2;
  // Side jamb piers
  for (const sx of [-1, 1]) {
    pBox(face, matFrame, 0.34, hSpring, 0.24, x + sx * (half + 0.17), 0, 0.08);
  }
  // Curved arch surround (ExtrudeGeometry ring)
  const shape = new THREE.Shape();
  shape.absarc(0, 0, half + 0.34, 0, Math.PI, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, half, 0, Math.PI, false);
  shape.holes.push(hole);
  const archGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.24, bevelEnabled: false, curveSegments: 16 });
  archGeo.translate(0, 0, -0.04);
  face.add(mesh(archGeo, matFrame, x, hSpring, 0.04));
  // Keystone
  pBox(face, matFrame, 0.36, 0.56, 0.32, x, hSpring + half + 0.04, 0.1);
  // Dark glazed portal / shopfront recess
  pBox(face, matGlass, openW + 0.04, hSpring + 0.04, 0.12, x, 0, 0.05);
  const fan = mesh(new THREE.CircleGeometry(half + 0.02, 18, 0, Math.PI), matGlass, x, hSpring, 0.11);
  fan.castShadow = false;
  face.add(fan);
  // Optional transom fascia sign ("FARMACIA" / Café)
  if (signMat) {
    pBox(face, signMat, openW - 0.3, 0.46, 0.08, x, hSpring + 0.08, 0.16);
  }
}

function addCafeUmbrella(
  g: THREE.Group,
  x: number,
  z: number,
  size: number,
  canopyMat: THREE.Material,
  withTables = true
) {
  const M = mats();
  const hPole = 2.65;
  pCyl(g, M.iron, 0.055, 0.075, hPole, x, 0, z, 8);
  // Wide square hip canopy (4-sided pyramid)
  const halfDiag = (size * Math.SQRT2) / 2;
  const roof = mesh(new THREE.ConeGeometry(halfDiag, 0.72, 4), canopyMat, x, hPole + 0.36, z);
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);
  // Valance skirt around canopy eaves
  for (const [vx, vz, vw, vd] of [
    [x, z + size / 2, size, 0.04],
    [x, z - size / 2, size, 0.04],
    [x + size / 2, z, 0.04, size],
    [x - size / 2, z, 0.04, size],
  ] as [number, number, number, number][]) {
    const skirt = pBox(g, canopyMat, vw, 0.2, vd, vx, hPole - 0.14, vz);
    skirt.castShadow = false;
  }
  if (withTables) {
    const chairMat = solidMat(0x4c443b, 0.78);
    for (const [tx, tz] of [
      [-1.0, -0.9],
      [1.0, -0.9],
      [-1.0, 0.9],
      [1.0, 0.9],
    ] as [number, number][]) {
      pCyl(g, M.iron, 0.04, 0.04, 0.72, x + tx, 0, z + tz, 6).castShadow = false;
      pCyl(g, M.marble, 0.42, 0.42, 0.05, x + tx, 0.72, z + tz, 12).castShadow = false;
      for (const sx of [-0.55, 0.55]) {
        pBox(g, chairMat, 0.34, 0.44, 0.34, x + tx + sx, 0, z + tz).castShadow = false;
        pBox(g, chairMat, 0.05, 0.42, 0.34, x + tx + sx + (sx > 0 ? 0.14 : -0.14), 0.44, z + tz).castShadow = false;
      }
    }
  }
}

function makePalazzoDuomoOvest(customW?: number, customD?: number): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  const W = customW ?? DUOMO_PLACEMENTS.palazzoDuomoOvest.w;
  const D = customD ?? DUOMO_PLACEMENTS.palazzoDuomoOvest.d;
  const H1 = 4.9;
  const H2 = 4.5;
  const H3 = 4.6;
  const H4 = 2.6;
  const top = H1 + H2 + H3 + H4; // 16.6 m

  const volcanicPanelMat = getCataniaLavaStuccoMat();
  const darkArchGlassMat = cachedMat('de_arch_portal_glass', () => {
    const t = makeCanvasTex(128, 128, (ctx, w, h) => {
      const gr = ctx.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#141920');
      gr.addColorStop(0.55, '#1d242e');
      gr.addColorStop(1, '#2a2b2e');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(210,225,240,0.08)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.55, 0);
      ctx.lineTo(0, h * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#14171c';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.stroke();
    });
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.25, metalness: 0.25 });
  });
  const maroonAwningMat = solidMat(0x6e1d26, 0.78, 0, { side: THREE.DoubleSide });
  const beigeCanopyMat = solidMat(0xa89b82, 0.84, 0, { side: THREE.DoubleSide });
  const taupeCanopyMat = solidMat(0x6c614e, 0.84, 0, { side: THREE.DoubleSide });
  const shrubMat = solidMat(0x3b6a34, 0.88);
  const shrubLightMat = solidMat(0x528044, 0.86);
  const terracottaPotMat = solidMat(0xad5b3c, 0.82);
  const windbreakBaseMat = solidMat(0xd6ccb8, 0.75);
  const windbreakGlassMat = new THREE.MeshStandardMaterial({
    color: 0xdcebf2,
    roughness: 0.14,
    metalness: 0.12,
    transparent: true,
    opacity: 0.34,
  });
  const farmaciaSign = makeSignPlaqueMat('FARMACIA', '#f4f1ea', '#1c3b57');
  const barSign = makeSignPlaqueMat('CAFFÈ DEL DUOMO', '#24211e', '#ece0c4');

  // Core volcanic grey masonry volume + subtle stone water-table plinth
  pBox(g, volcanicPanelMat, W, top, D, 0, 0, 0);
  pBox(g, M.limeTex, W + 0.08, 0.22, D + 0.08, 0, 0, 0);
  // Horizontal limestone belt courses & projecting roof cornice
  pBox(g, M.lime, W + 0.45, 0.34, D + 0.45, 0, H1 - 0.16, 0);
  pBox(g, M.lime, W + 0.42, 0.28, D + 0.42, 0, H1 + H2 - 0.14, 0);
  pBox(g, M.lime, W + 0.42, 0.28, D + 0.42, 0, H1 + H2 + H3 - 0.14, 0);
  pBox(g, M.lime, W + 1.0, 0.62, D + 1.0, 0, top - 0.55, 0);

  // Hipped terracotta roof + subtle rooftop chimneys matching historic skyline
  pBox(g, M.terracotta, W - 0.6, 0.45, D - 0.6, 0, top + 0.06, 0);
  gableRoof(g, M.terracotta, W - 1.2, 2.2, D - 3.6, 0, top + 0.45, 0, 'z');
  for (const [cx, cz] of [[-W * 0.25, -14], [W * 0.22, -6], [-W * 0.18, 8], [W * 0.24, 15]] as [number, number][]) {
    pBox(g, M.plasterWarm, 0.85, 1.4, 0.85, cx, top + 1.1, cz).castShadow = false;
  }

  // ——— East Facade facing Piazza del Duomo (+x): dynamically spans D ———
  const ef = onWall(g, W / 2, 0, 0, Math.PI / 2);
  const nEBays = Math.max(7, Math.round((D - 2.0) / 4.4));
  const eStep = (D - 3.6) / nEBays;
  const eStart = -(D - 3.6) / 2;
  const eBays: number[] = [];
  for (let i = 0; i < nEBays; i++) eBays.push(eStart + (i + 0.5) * eStep);
  for (let i = 0; i <= nEBays; i++) {
    const px = eStart + i * eStep;
    pBox(ef, M.limeTex, 0.92, top - 0.55, 0.26, px, 0, 0.06);
    pBox(ef, M.lime, 1.08, 0.34, 0.32, px, top - 0.95, 0.08);
  }

  eBays.forEach((bx, idx) => {
    const isNorthWing = idx >= Math.floor(nEBays * 0.55);
    const sign = idx === Math.floor(nEBays * 0.7) || idx === Math.floor(nEBays * 0.8) ? farmaciaSign : idx === 2 || idx === 4 ? barSign : undefined;
    addRoundArchBay(ef, bx, 2.85, 2.45, M.limeTex, darkArchGlassMat, sign);

    addWindow(ef, bx, H1 + 0.88, 0, 1.4, 2.95, { ped: 'none', sill: false, frame: M.limeTex });
    addBalcony(ef, bx, H1 + 0.58, 0, 2.25, 0.72);

    addWindow(ef, bx, H1 + H2 + 0.85, 0, 1.42, 3.05, {
      ped: isNorthWing ? 'none' : idx % 2 === 1 ? 'tri' : 'seg',
      sill: false,
      frame: M.limeTex,
    });
    if (!isNorthWing) {
      for (const sx of [-1, 1]) {
        pBox(ef, M.lime, 0.22, 3.45, 0.24, bx + sx * 1.02, H1 + H2 + 0.75, 0.06);
      }
    } else {
      const aw = mesh(
        new THREE.CylinderGeometry(0.86, 0.92, 1.56, 12, 1, false, -Math.PI / 2, Math.PI),
        maroonAwningMat,
        bx,
        H1 + H2 + 3.25,
        0.16
      );
      aw.rotation.z = Math.PI / 2;
      aw.scale.set(0.75, 1.0, 0.95);
      aw.castShadow = false;
      ef.add(aw);
    }
    addBalcony(ef, bx, H1 + H2 + 0.56, 0, 2.25, 0.72);
    addWindow(ef, bx, H1 + H2 + H3 + 0.68, 0, 1.15, 1.15, { ped: 'none', sill: true, frame: M.limeTex });
  });

  // ——— South Elevation (Via Garibaldi, +z) & North Elevation (Via Vitt. Emanuele, -z) ———
  const dressSideElevation = (face: THREE.Group, _isSouth: boolean) => {
    const nS = Math.max(4, Math.round((W - 2.0) / 4.0));
    const sStep = (W - 2.2) / nS;
    const sStart = -(W - 2.2) / 2;
    for (let i = 0; i <= nS; i++) {
      pBox(face, M.limeTex, 0.86, top - 0.55, 0.24, sStart + i * sStep, 0, 0.05);
    }
    for (let idx = 0; idx < nS; idx++) {
      const bx = sStart + (idx + 0.5) * sStep;
      addRoundArchBay(face, bx, 2.8, Math.min(2.35, sStep * 0.58), M.limeTex, darkArchGlassMat);
      addWindow(face, bx, H1 + 0.88, 0, 1.32, 2.9, { ped: 'none', sill: false, frame: M.limeTex });
      addBalcony(face, bx, H1 + 0.58, 0, 2.1, 0.68);
      addWindow(face, bx, H1 + H2 + 0.85, 0, 1.32, 2.95, {
        ped: idx % 2 === 0 ? 'seg' : 'tri',
        sill: false,
        frame: M.limeTex,
      });
      addBalcony(face, bx, H1 + H2 + 0.56, 0, 2.1, 0.68);
      addWindow(face, bx, H1 + H2 + H3 + 0.68, 0, 1.1, 1.1, { ped: 'none', sill: true, frame: M.limeTex });
    }
  };
  dressSideElevation(onWall(g, 0, 0, D / 2, 0), true);
  dressSideElevation(onWall(g, 0, 0, -D / 2, Math.PI), false);

  // West rear elevation (Via San Giuseppe al Duomo)
  const wf = onWall(g, -W / 2, 0, 0, -Math.PI / 2);
  for (const bx of eBays) {
    addWindow(wf, bx, 1.4, 0, 1.25, 2.6, { ped: 'none', frame: M.limeTex });
    addWindow(wf, bx, H1 + 0.9, 0, 1.3, 2.8, { ped: 'none', sill: false, frame: M.limeTex });
    addBalcony(wf, bx, H1 + 0.6, 0, 2.0, 0.6);
    addWindow(wf, bx, H1 + H2 + 0.85, 0, 1.3, 2.8, { ped: 'none', sill: false, frame: M.limeTex });
    addWindow(wf, bx, H1 + H2 + H3 + 0.68, 0, 1.05, 1.05, { ped: 'none', frame: M.limeTex });
  }

  // ——— Outdoor Café Terraces, Terracotta Pots & Wide Taupe Parasols (Caffè del Duomo) ———
  const txBase = W / 2 + 2.4;
  // South corner terrace: warm sunlit beige/sand wide parasols
  addCafeUmbrella(g, txBase, 17.5, 4.8, beigeCanopyMat, true);
  addCafeUmbrella(g, txBase, 12.7, 4.6, beigeCanopyMat, true);

  // Adjacent central Caffè del Duomo terrace: signature warm taupe-olive square parasols (matching real photo!)
  addCafeUmbrella(g, txBase, 7.6, 4.6, taupeCanopyMat, true);
  addCafeUmbrella(g, txBase, 2.8, 4.6, taupeCanopyMat, true);
  addCafeUmbrella(g, txBase, -2.0, 4.6, taupeCanopyMat, true);

  // Low glass & cream windbreak panels behind terracotta planters along the central dehors edge
  for (const wz of [-3.4, -0.6, 2.2, 5.0, 7.8, 10.6, 13.4, 16.2, 19.0]) {
    pBox(g, windbreakBaseMat, 0.08, 0.62, 2.55, W / 2 + 4.45, 0, wz).castShadow = false;
    pBox(g, windbreakGlassMat, 0.04, 0.68, 2.48, W / 2 + 4.45, 0.62, wz).castShadow = false;
    pBox(g, M.iron, 0.07, 1.32, 0.07, W / 2 + 4.45, 0, wz - 1.32).castShadow = false;
  }

  // Authentic row of Sicilian terracotta clay pots with lush Mediterranean olive & boxwood shrubs!
  const addTerracottaPot = (px: number, pz: number, seed: number) => {
    pCyl(g, terracottaPotMat, 0.30, 0.22, 0.44, px, 0, pz, 12).castShadow = false;
    pCyl(g, terracottaPotMat, 0.34, 0.32, 0.07, px, 0.42, pz, 12).castShadow = false;
    const bush1 = mesh(new THREE.IcosahedronGeometry(0.32, 1), shrubMat, px, 0.72, pz);
    bush1.scale.set(1.0, 1.18, 1.0);
    bush1.castShadow = false;
    g.add(bush1);
    const bush2 = mesh(
      new THREE.IcosahedronGeometry(0.24, 1),
      shrubLightMat,
      px + ((seed % 2) ? 0.1 : -0.1),
      0.92,
      pz + ((seed % 3) - 1) * 0.08
    );
    bush2.castShadow = false;
    g.add(bush2);
  };
  let potIdx = 0;
  for (let pz = -4.2; pz <= 20.0; pz += 1.25) {
    addTerracottaPot(W / 2 + 4.86, pz, potIdx++);
  }
  for (const px of [W / 2 + 1.4, W / 2 + 2.55, W / 2 + 3.7]) {
    addTerracottaPot(px, 20.1, potIdx++);
  }

  // North end bar terrace near Via Vittorio Emanuele II corner
  addCafeUmbrella(g, W / 2 + 1.8, -16.8, 3.4, taupeCanopyMat, false);
  addCafeUmbrella(g, W / 2 + 1.8, -20.0, 3.0, taupeCanopyMat, false);

  return g;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * Palazzo degli Elefanti (Town Hall — 4-Wing Courtyard Palace)
 * South facade faces Piazza Duomo / Via Vittorio Emanuele II;
 * East facade flanks the start of Via Etnea.
 * ═══════════════════════════════════════════════════════════════════════════ */

function makePalazzoDegliElefanti(customW?: number, customD?: number): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  const W = customW ?? DUOMO_PLACEMENTS.palazzoElefanti.w;
  const D = customD ?? DUOMO_PLACEMENTS.palazzoElefanti.d;
  const T = 9.0; // wing thickness -> grand Baroque inner courtyard
  const H1 = 5.4;
  const H2 = 5.0;
  const H3 = 4.0;
  const top = H1 + H2 + H3; // 14.4 m

  // Cortile interno pavimentato in pietra lavica + colonnato perimetrale
  const yard = mesh(new THREE.BoxGeometry(W - T * 2 + 1.0, 0.1, D - T * 2 + 1.0), M.lavaTex, 0, 0.05, 0);
  yard.castShadow = false;
  g.add(yard);
  const cHalfX = Math.max(3.5, W * 0.5 - T - 1.0);
  const cHalfZ = Math.max(4.0, D * 0.5 - T - 1.2);
  for (let i = -2; i <= 2; i++) {
    const cz = (i / 2) * (cHalfZ - 1.2);
    addColumn(g, -cHalfX, 0.05, cz, 4.6, 0.30, M.marble, M.lime);
    addColumn(g, cHalfX, 0.05, cz, 4.6, 0.30, M.marble, M.lime);
  }

  // Build the 4 wings cleanly
  const wings: [number, number, number, number][] = [
    [0, (D - T) / 2, W, T],                  // South wing (facing Piazza Duomo)
    [0, -(D - T) / 2, W, T],                 // North wing (facing Via Roccaforte)
    [(W - T) / 2, 0, T, D - 2 * T],          // East wing (flanking Via Etnea)
    [-(W - T) / 2, 0, T, D - 2 * T],         // West wing (flanking Via Merletta)
  ];
  for (const [wx, wz, ww, wd] of wings) {
    pBox(g, M.lavaTex, ww, H1, wd, wx, 0, wz);
    pBox(g, M.limeTex, ww, H2 + H3, wd, wx, H1, wz);
    pBox(g, M.lime, ww + 0.5, 0.35, wd + 0.5, wx, H1 - 0.18, wz);
    pBox(g, M.lime, ww + 0.45, 0.3, wd + 0.45, wx, H1 + H2 - 0.15, wz);
    pBox(g, M.lime, ww + 0.96, 0.62, wd + 0.96, wx, top - 0.6, wz);
  }

  // Bugnato d'angolo bicolore (calcare e pietra lavica)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let i = 0; i < 10; i++) {
        const long = i % 2 === 0;
        pBox(
          g,
          i < 4 ? M.lime : M.lava,
          long ? 1.2 : 0.78,
          (H1 + H2) / 10 - 0.05,
          0.3,
          sx * (W / 2 - (long ? 0.6 : 0.39)),
          (i * (H1 + H2)) / 10 + 0.02,
          sz * (D / 2 + 0.04)
        );
      }
    }
  }

  // South Facade (local +z, facing Piazza del Duomo / Via Vittorio Emanuele II)
  const sf = onWall(g, 0, 0, D / 2, 0);
  // Modiglioni scolpiti sotto il cornicione principale
  for (let mx = -W * 0.46; mx <= W * 0.46; mx += 1.35) {
    pBox(sf, M.lime, 0.22, 0.30, 0.36, mx, top - 0.90, 0.28).castShadow = false;
  }
  const sHalfSpan = W / 2 - 2.6;
  const sPerSide = Math.max(4, Math.round((sHalfSpan - 4.8) / 3.9) + 1);
  for (const side of [-1, 1]) {
    for (let i = 0; i < sPerSide; i++) {
      const x = side * (4.8 + (i / Math.max(1, sPerSide - 1)) * (sHalfSpan - 4.8));
      addWindow(sf, x, 1.4, 0, 1.35, 2.8, { ped: 'none' });
      addWindow(sf, x, H1 + 0.95, 0, 1.4, 3.1, { ped: Math.abs(x) < 11 ? 'tri' : 'seg', sill: false });
      addBalcony(sf, x, H1 + 0.65, 0, 2.3, 0.75);
      addWindow(sf, x, H1 + H2 + 0.75, 0, 1.15, 2.2, { ped: 'none' });
    }
  }
  // Portale centrale del Vaccarini con colonne binate, balcone d'onore, Fede/Giustizia e Stemma
  for (const sx of [-1, 1]) {
    addColumn(sf, sx * 2.05, 0, 0.72, 4.6, 0.36, M.marble, M.lime);
    addColumn(sf, sx * 2.65, 0, 0.45, 4.6, 0.34, M.marble, M.lime);
  }
  pBox(sf, M.door, 2.9, 3.6, 0.25, 0, 0, 0.04);
  sf.add(mesh(new THREE.CircleGeometry(1.45, 22, 0, Math.PI), M.door, 0, 3.6, 0.16));
  sf.add(mesh(new THREE.TorusGeometry(1.48, 0.12, 6, 22, Math.PI), M.lime, 0, 3.6, 0.18));
  pBox(sf, M.lime, 6.2, 0.7, 1.85, 0, 4.6, 0.45);
  addBalcony(sf, 0, 5.3, 0, 6.6, 1.85);
  for (const sx of [-1, 1]) {
    const st = makeSaint(2.25, M.marble, sx === -1 ? -1 : 1);
    st.position.set(sx * 2.85, 5.5, 1.42);
    sf.add(st);
  }
  addWindow(sf, 0, H1 + 1.3, 0, 2.05, 3.45, { ped: 'seg', sill: false });
  addCoatOfArms(sf, 0, H1 + H2 + 1.35, 0.18, 1.9);

  // Balaustra di coronamento, attico dell'orologio con volute laterali, bandiere e coppia di elefanti lavici
  balustradeRun(sf, M.lime, -W / 2 - 0.1, 0.5, W / 2 + 0.1, 0.5, top, 1.05);
  pBox(sf, M.limeTex, 6.6, 2.65, 1.25, 0, top, -0.2);
  triPrism(sf, M.lime, 7.3, 1.3, 1.25, 0, top + 2.65, -0.2);
  for (const sx of [-1, 1]) {
    addBaroqueVolute(sf, M.lime, 1.75, 2.15, 0.65, sx * 3.3, top, -0.2, sx === -1);
  }
  const clockFace = mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.12, 24), M.lampGlass, 0, top + 1.35, 0.44);
  clockFace.rotation.x = Math.PI / 2;
  clockFace.castShadow = false;
  sf.add(clockFace);
  sf.add(mesh(new THREE.TorusGeometry(0.92, 0.08, 6, 24), M.gold, 0, top + 1.35, 0.49));
  pBox(sf, M.iron, 0.07, 0.56, 0.05, 0, top + 1.35, 0.52).castShadow = false;
  const hand = pBox(sf, M.iron, 0.46, 0.07, 0.05, 0.16, top + 1.35, 0.52);
  hand.rotation.z = 0.55;
  hand.castShadow = false;
  addFlag(sf, -3.1, top + 2.65, -0.2, 'it', 4.4);
  addFlag(sf, 0.5, top + 3.9, -0.2, 'eu', 3.4);
  addFlag(sf, 2.9, top + 2.65, -0.2, 'ct', 4.0);
  for (const sx of [-1, 1]) {
    const el = makeElephant(true);
    el.scale.setScalar(0.55);
    el.rotation.y = -Math.PI / 2;
    el.position.set(sx * 5.6, top, -0.35);
    sf.add(el);
  }

  // East Facade (Via Etnea) & West Facade (Via Merletta)
  const bayHalfSpan = D / 2 - 4.0;
  const bayCount = Math.max(6, Math.round((bayHalfSpan * 2) / 4.4) + 1);
  for (const side of [1, -1]) {
    const face = onWall(g, side * (W / 2), 0, 0, side > 0 ? Math.PI / 2 : -Math.PI / 2);
    for (let i = 0; i < bayCount; i++) {
      const zBay = -bayHalfSpan + (i / (bayCount - 1)) * (bayHalfSpan * 2);
      addWindow(face, zBay, 1.4, 0, 1.35, 2.8, { ped: 'none' });
      addWindow(face, zBay, H1 + 0.95, 0, 1.35, 3.0, { ped: Math.abs(zBay) < 8 ? 'tri' : 'seg', sill: false });
      addBalcony(face, zBay, H1 + 0.65, 0, 2.2, 0.72);
      addWindow(face, zBay, H1 + H2 + 0.75, 0, 1.1, 2.1, { ped: 'none' });
    }
    balustradeRun(face, M.lime, -D / 2 - 0.1, 0.5, D / 2 + 0.1, 0.5, top, 1.05);
  }

  return g;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * Badia di Sant'Agata (Vaccarini Baroque Church + Tall Octagonal Dome)
 * Faces South onto Via Vittorio Emanuele II opposite Cathedral Floretta
 * ═══════════════════════════════════════════════════════════════════════════ */

function makeBadiaSantAgata(customW?: number, customD?: number): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  const W = customW ?? 28.0;
  const D = customD ?? 24.0;
  const domeZ = D * 0.5 - 11.0;

  pBox(g, M.lavaTex, W, 4.8, D, 0, 0, 0);
  pBox(g, M.plasterWarm, W, 11.8, D, 0, 4.8, 0);
  pBox(g, M.lime, W + 0.45, 0.34, D + 0.45, 0, 4.8, 0);
  pBox(g, M.lime, W + 0.76, 0.58, D + 0.76, 0, 16.6, 0);

  const nSideBays = Math.max(4, Math.round((D - 6.0) / 5.2));
  for (const sx of [-1, 1]) {
    const face = onWall(g, sx * (W / 2), 0, 0, sx > 0 ? Math.PI / 2 : -Math.PI / 2);
    for (let i = 0; i < nSideBays; i++) {
      const bz = -(D * 0.5 - 4.0) + (i / Math.max(1, nSideBays - 1)) * (D - 8.0);
      addWindow(face, bz, 2.0, 0, 1.25, 2.6, { ped: 'none' });
      addWindow(face, bz, 8.8, 0, 1.3, 3.0, { ped: i % 2 === 0 ? 'seg' : 'tri', sill: false });
      addBalcony(face, bz, 8.4, 0, 2.1, 0.68);
    }
  }

  // Facciata barocca del Vaccarini affacciata su Via Vittorio Emanuele II (+Z)
  const sf = onWall(g, 0, 0, D / 2, 0);
  pCyl(sf, M.limeTex, 4.6, 4.7, 17.2, 0, 0, -1.6, 22);
  for (const sx of [-1, 1]) {
    addColumn(sf, sx * 2.4, 0.4, 2.5, 6.4, 0.42, M.marble, M.lime);
    addColumn(sf, sx * 4.5, 0.4, 1.8, 6.4, 0.38, M.marble, M.lime);
    addWindow(sf, sx * 7.6, 2.2, 0, 1.35, 3.0, { ped: 'tri' });
    addWindow(sf, sx * 7.6, 8.8, 0, 1.35, 3.2, { ped: 'seg', sill: false });
    addBalcony(sf, sx * 7.6, 8.4, 0, 2.2, 0.75);
    addWindow(sf, sx * (W * 0.5 - 2.2), 2.2, 0, 1.25, 2.8, { ped: 'none' });
    addWindow(sf, sx * (W * 0.5 - 2.2), 8.8, 0, 1.25, 3.0, { ped: 'none' });
    // Volute laterali e urne marmoree in sommità
    addBaroqueVolute(sf, M.lime, 2.35, 2.2, 0.72, sx * 4.6, 17.2, 0.9, sx === -1);
    const urn = makeBaroqueUrn(0.95, M.marble);
    urn.position.set(sx * (W * 0.46), 18.2, 0.25);
    sf.add(urn);
  }
  pBox(sf, M.cathedralPortal, 2.6, 4.6, 0.3, 0, 0, 2.9);
  addCoatOfArms(sf, 0, 5.55, 3.12, 0.95);
  addBalcony(sf, 0, 7.0, 2.8, 4.8, 1.2);
  addWindow(sf, 0, 8.8, 2.9, 1.8, 3.4, { ped: 'seg', sill: false });
  pBox(sf, M.lime, 9.6, 0.55, 2.2, 0, 17.2, 1.0);
  triPrism(sf, M.lime, 9.0, 2.4, 1.4, 0, 17.75, 1.0);
  const topSaint = makeSaint(2.15, M.marble, 1);
  topSaint.position.set(0, 20.15, 1.0);
  sf.add(topSaint);
  balustradeRun(sf, M.lime, -W / 2, 0.25, W / 2, 0.25, 17.15, 1.05);

  // Celebre cupola ottagonale con paraste angolari, costoloni e lanterna coronata da croce dorata
  const drumH = 6.5;
  g.add(mesh(new THREE.CylinderGeometry(6.1, 6.4, drumH, 8), M.limeTex, 0, 17.15 + drumH / 2, domeZ));
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) * Math.PI) / 4;
    addWindow(onWall(g, Math.sin(a) * 5.8, 17.8, domeZ + Math.cos(a) * 5.8, a), 0, 0, 0, 1.5, 3.4, { ped: 'seg', sill: false });
    const ca = (k * Math.PI) / 4;
    const pil = mesh(new THREE.BoxGeometry(0.48, drumH, 0.48), M.lime, Math.sin(ca) * 6.25, 17.15 + drumH / 2, domeZ + Math.cos(ca) * 6.25);
    pil.rotation.y = ca;
    g.add(pil);
  }
  pCyl(g, M.lime, 6.75, 6.75, 0.52, 0, 17.15 + drumH, domeZ, 16);
  const dBase = 17.15 + drumH + 0.52;
  const dome = mesh(new THREE.SphereGeometry(5.9, 26, 14, 0, Math.PI * 2, 0, Math.PI / 2), M.lead, 0, dBase, domeZ);
  dome.scale.y = 1.08;
  g.add(dome);
  for (let k = 0; k < 4; k++) {
    const rib = mesh(new THREE.TorusGeometry(5.98, 0.12, 6, 24, Math.PI), M.lime, 0, dBase, domeZ);
    rib.rotation.y = (k * Math.PI) / 4;
    rib.scale.y = 1.08;
    g.add(rib);
  }
  pCyl(g, M.lime, 1.38, 1.58, 2.6, 0, dBase + 6.0, domeZ, 8);
  g.add(mesh(new THREE.ConeGeometry(1.48, 2.2, 8), M.lead, 0, dBase + 9.7, domeZ));
  g.add(mesh(new THREE.SphereGeometry(0.24, 8, 6), M.gold, 0, dBase + 10.9, domeZ));
  pBox(g, M.gold, 0.10, 1.15, 0.10, 0, dBase + 11.1, domeZ);
  pBox(g, M.gold, 0.62, 0.10, 0.10, 0, dBase + 11.78, domeZ);

  return g;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * Palazzo dei Chierici (Seminario), Wide Porta Uzeda & Fontana dell'Amenano
 * ═══════════════════════════════════════════════════════════════════════════ */

function addBugnatoPilaster(
  face: THREE.Group,
  x: number,
  y0: number,
  h: number,
  w = 0.88
) {
  const M = mats();
  pBox(face, M.lava, w * 0.92, h, 0.12, x, y0, 0.04);
  const rows = Math.max(4, Math.round(h / 0.44));
  const step = h / rows;
  for (let i = 0; i < rows; i++) {
    const wide = i % 2 === 0;
    const bw = wide ? w * 1.12 : w * 0.94;
    pBox(face, M.limeTex, bw, step - 0.06, 0.16, x, y0 + i * step + 0.03, 0.09);
  }
  pBox(face, M.lime, w * 1.24, 0.28, 0.26, x, y0 + h - 0.28, 0.11);
}

function makePalazzoSeminario(customW?: number, customD?: number): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  const W = customW ?? DUOMO_PLACEMENTS.palazzoChierici.w;
  const D = customD ?? DUOMO_PLACEMENTS.palazzoChierici.d;
  const H1 = 5.1;
  const H2 = 5.2;
  const H3 = 4.9;
  const top = H1 + H2 + H3; // 15.2 m

  const volcanicPlaster = getCataniaLavaStuccoMat();
  const beigeCanopy = solidMat(0xbfb297, 0.86, 0, { side: THREE.DoubleSide });
  const darkArchGlass = solidMat(0x1b2129, 0.35, 0.25);

  // Core volcanic grey volume + white limestone plinth, belt courses & projecting modillion cornice
  pBox(g, volcanicPlaster, W, top, D, 0, 0, 0);
  pBox(g, M.limeTex, W + 0.16, 0.48, D + 0.16, 0, 0, 0);
  pBox(g, M.lime, W + 0.46, 0.34, D + 0.46, 0, H1 - 0.16, 0);
  pBox(g, M.lime, W + 0.42, 0.3, D + 0.42, 0, H1 + H2 - 0.14, 0);
  pBox(g, M.lime, W + 1.05, 0.62, D + 1.05, 0, top - 0.56, 0);
  // Warm terracotta hipped roof
  pBox(g, M.terracotta, W - 0.5, 0.4, D - 0.5, 0, top + 0.04, 0);
  gableRoof(g, M.terracotta, D - 0.8, 2.2, W - 2.2, 0, top + 0.4, 0, 'x');

  // ——— North Piazza Facade (local +z, rotated Math.PI -> faces Piazza del Duomo) ———
  const nf = onWall(g, 0, 0, D / 2, 0);
  const nPerSide = Math.max(2, Math.round((W * 0.5 - 3.6) / 3.9));
  const bayHalfW = W * 0.5 - 1.9;
  const sideBays: number[] = [];
  const pilasters: number[] = [-W * 0.5 + 0.6, W * 0.5 - 0.6, -2.1, 2.1];
  for (const side of [-1, 1]) {
    for (let i = 0; i < nPerSide; i++) {
      const bx = side * (4.1 + (i / Math.max(1, nPerSide - 1)) * Math.max(0.1, bayHalfW - 4.1));
      sideBays.push(bx);
      if (i < nPerSide - 1) {
        const nextBx = side * (4.1 + ((i + 1) / Math.max(1, nPerSide - 1)) * Math.max(0.1, bayHalfW - 4.1));
        pilasters.push((bx + nextBx) * 0.5);
      }
    }
  }
  for (const px of pilasters) {
    addBugnatoPilaster(nf, px, 0, top - 0.56, 0.84);
  }

  for (const x of sideBays) {
    pBox(nf, M.limeTex, 2.15, 3.65, 0.22, x, 0, 0.06);
    pBox(nf, darkArchGlass, 1.65, 3.2, 0.14, x, 0.15, 0.12);
    pBox(nf, M.lime, 2.45, 0.26, 0.32, x, 3.62, 0.1);
    addWindow(nf, x, H1 + 0.86, 0, 1.42, 2.95, { ped: 'seg', sill: false, frame: M.limeTex });
    for (const sx of [-1, 1]) {
      pBox(nf, M.lime, 0.22, 3.35, 0.22, x + sx * 0.98, H1 + 0.78, 0.06);
    }
    addBalcony(nf, x, H1 + 0.56, 0, 2.3, 0.74);
    addWindow(nf, x, H1 + H2 + 0.95, 0, 1.38, 2.85, { ped: 'tri', sill: true, frame: M.limeTex });
  }

  // Central Ceremonial Portal & Baroque Balcony (x = 0)
  addRoundArchBay(nf, 0, 2.8, 2.45, M.limeTex, M.door);
  for (const sx of [-1, 1]) {
    pBox(nf, M.lime, 0.42, 4.4, 0.34, sx * 1.65, 0, 0.16);
  }
  pBox(nf, M.lime, 4.1, 0.38, 0.48, 0, 4.35, 0.16);
  addBalcony(nf, 0, H1 + 0.56, 0, 4.1, 1.25);
  addWindow(nf, 0, H1 + 0.96, 0, 1.65, 3.15, { ped: 'seg', sill: false, frame: M.limeTex });
  addCoatOfArms(nf, 0, H1 + 4.5, 0.16, 0.95);
  addFlag(nf, -1.6, H1 + 1.25, 0.88, 'it', 2.4);
  addFlag(nf, 1.6, H1 + 1.25, 0.88, 'eu', 2.4);
  addWindow(nf, 0, H1 + H2 + 0.95, 0, 1.42, 2.85, { ped: 'seg', sill: true, frame: M.limeTex });

  // Café Umbrellas on the east half of Palazzo dei Chierici
  for (const ux of [-W * 0.38, -W * 0.24, -W * 0.1]) {
    addCafeUmbrella(g, ux, D / 2 + 1.85, 2.95, beigeCanopy, true);
  }

  // ——— West & East Side Elevations (dynamically spaced across D) ———
  const nSide = Math.max(2, Math.round((D - 2.0) / 4.2));
  const dStep = (D - 2.0) / nSide;
  const dStart = -(D - 2.0) / 2;
  for (const side of [1, -1]) {
    const face = onWall(g, side * (W / 2), 0, 0, side > 0 ? Math.PI / 2 : -Math.PI / 2);
    for (let i = 0; i <= nSide; i++) addBugnatoPilaster(face, dStart + i * dStep, 0, top - 0.56, 0.78);
    for (let i = 0; i < nSide; i++) {
      const x = dStart + (i + 0.5) * dStep;
      addWindow(face, x, 1.2, 0, 1.25, 2.5, { ped: 'none', frame: M.limeTex });
      addWindow(face, x, H1 + 0.88, 0, 1.35, 2.85, { ped: 'seg', sill: false, frame: M.limeTex });
      addBalcony(face, x, H1 + 0.58, 0, 2.0, 0.65);
      addWindow(face, x, H1 + H2 + 0.95, 0, 1.3, 2.7, { ped: 'tri', sill: true, frame: M.limeTex });
    }
  }

  // ——— South Rear Elevation (facing Carlo V Bastion Arches / Via Dusmet) ———
  const sf = onWall(g, 0, 0, -D / 2, Math.PI);
  for (const px of pilasters) addBugnatoPilaster(sf, px, 0, top - 0.56, 0.8);
  for (const x of [0, ...sideBays]) {
    addRoundArchBay(sf, x, 2.8, 2.4, M.limeTex, darkArchGlass);
    addWindow(sf, x, H1 + 0.9, 0, 1.35, 2.85, { ped: 'none', sill: false, frame: M.limeTex });
    addBalcony(sf, x, H1 + 0.6, 0, 2.1, 0.65);
    addWindow(sf, x, H1 + H2 + 0.95, 0, 1.35, 2.7, { ped: 'none', sill: true, frame: M.limeTex });
  }

  return g;
}

function makeWidePortaUzeda(customArchHalfW?: number, customPierW?: number, customDepth?: number): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  const R = customArchHalfW ?? DUOMO_PLACEMENTS.portaUzeda.archHalfW;
  const PW = customPierW ?? DUOMO_PLACEMENTS.portaUzeda.pierW;
  const D = customDepth ?? DUOMO_PLACEMENTS.portaUzeda.depth;
  const fullW = (R + PW) * 2;
  const spring = 4.5;
  const volcanicPlaster = getCataniaLavaStuccoMat();
  const H_TOP = 14.8;
  const uzedaPlaque = makeSignPlaqueMat('PORTA UZEDA · 1696', '#f2ece0', '#2a2622');

  for (const sx of [-1, 1]) {
    const px = sx * (R + PW / 2);
    pBox(g, volcanicPlaster, PW, 7.8, D, px, 0, 0);
    pBox(g, M.limeTex, PW + 0.14, 0.5, D + 0.14, px, 0, 0);
    pBox(g, M.lime, PW + 0.28, 0.3, D + 0.28, px, spring - 0.24, 0);
    for (const sz of [-1, 1]) {
      const f = onWall(g, 0, 0, sz * (D / 2), sz > 0 ? 0 : Math.PI);
      addBugnatoPilaster(f, sx * (R + 0.65), 0, H_TOP - 0.55, 0.85);
      addBugnatoPilaster(f, sx * (R + PW - 0.55), 0, H_TOP - 0.55, 0.85);
      // Lanterna murale storica sui pilastri dell'arco
      const lx = sx * (R + 0.65);
      pBox(f, M.iron, 0.08, 0.08, 0.45, lx, 3.85, 0.22).castShadow = false;
      const globe = mesh(new THREE.SphereGeometry(0.18, 10, 8), M.lampGlass, lx, 3.65, 0.42);
      globe.castShadow = false;
      f.add(globe);
    }
  }

  // Conci radiali bicolore calcare/lava + costoloni interni della volta a botte
  const nV = 15;
  for (let i = 0; i < nV; i++) {
    const phi = (Math.PI * (i + 0.5)) / nV;
    const key = i === 7;
    const rr = R + 0.44;
    const vs = mesh(
      new THREE.BoxGeometry(0.62 * (key ? 1.38 : 1), key ? 1.22 : 0.78, D + 0.20),
      i % 2 ? M.lava : M.limeTex,
      Math.cos(phi) * rr,
      spring + Math.sin(phi) * rr,
      0
    );
    vs.rotation.z = phi - Math.PI / 2;
    g.add(vs);
  }
  if (D > 6.5) {
    for (const rz of [-D * 0.28, 0, D * 0.28]) {
      for (let i = 1; i < nV - 1; i += 2) {
        const phi = (Math.PI * (i + 0.5)) / nV;
        const rr = R + 0.12;
        const rib = mesh(new THREE.BoxGeometry(0.36, 0.28, 0.62), M.lime, Math.cos(phi) * rr, spring + Math.sin(phi) * rr, rz);
        rib.rotation.z = phi - Math.PI / 2;
        g.add(rib);
      }
    }
  }

  // Sovrappassaggio superiore
  pBox(g, volcanicPlaster, fullW, H_TOP - 7.6, D, 0, 7.6, 0);
  pBox(g, M.lime, fullW + 0.45, 0.34, D + 0.45, 0, 7.45, 0);
  pBox(g, M.lime, fullW + 0.45, 0.3, D + 0.45, 0, 11.4, 0);
  pBox(g, M.lime, fullW + 0.96, 0.58, D + 0.96, 0, H_TOP - 0.55, 0);

  for (const sz of [-1, 1]) {
    const f = onWall(g, 0, 0, sz * (D / 2), sz > 0 ? 0 : Math.PI);
    pBox(f, uzedaPlaque, 2.75, 0.52, 0.08, 0, 11.15, 0.18).castShadow = false;
    addBalcony(f, 0, 7.82, 0, 3.1, 0.95);
    addWindow(f, 0, 8.15, 0, 1.5, 2.7, { ped: 'seg', sill: false, frame: M.limeTex });
    addWindow(f, 0, 11.95, 0, 1.25, 2.1, { ped: 'none', sill: true, frame: M.limeTex });
    balustradeRun(f, M.lime, -fullW / 2 + 0.25, 0.35, -2.1, 0.35, H_TOP, 1.05);
    balustradeRun(f, M.lime, 2.1, 0.35, fullW / 2 - 0.25, 0.35, H_TOP, 1.05);

    pBox(f, M.limeTex, 3.8, 2.1, 0.48, 0, H_TOP, 0.14);
    const crestShape = new THREE.Shape();
    crestShape.moveTo(-1.9, 0);
    crestShape.lineTo(1.9, 0);
    crestShape.absarc(0, 0, 1.9, 0, Math.PI, false);
    crestShape.closePath();
    const crestGeo = new THREE.ExtrudeGeometry(crestShape, { depth: 0.48, bevelEnabled: false, curveSegments: 20 });
    crestGeo.translate(0, 0, -0.24);
    f.add(mesh(crestGeo, M.limeTex, 0, H_TOP + 2.1, 0.14));
    pBox(f, M.lime, 4.15, 0.24, 0.62, 0, H_TOP + 2.0, 0.14);
    addCoatOfArms(f, 0, H_TOP + 1.55, 0.40, 1.12);
    for (const sx of [-1, 1]) {
      pBox(f, M.lime, 0.58, 1.15, 0.58, sx * 2.15, H_TOP, 0.2);
      const urn = makeBaroqueUrn(0.75, M.marble);
      urn.position.set(sx * 2.15, H_TOP + 1.15, 0.2);
      f.add(urn);
    }
  }

  return g;
}

/**
 * Palazzo Arcivescovile Sud / Museo Diocesano (`WAY 58102747`) extruded directly
 * to its real 25-vertex OSM courtyard-U footprint along Via Dusmet & Porta Uzeda.
 */
function makePalazzoArcivescovileSudHero(spec: StandaloneStructureSpec): {
  group: THREE.Group;
  localBoxes: LayoutAABB[];
} {
  const g = new THREE.Group();
  const M = mats();
  const H = 15.2;
  const poly = spec.worldPolygon ?? [];
  const localPts: [number, number][] = poly.map(([wx, wz]) => {
    const lp = worldToLocal(wx, wz, spec.frame);
    return [lp.lx / spec.scaleX, lp.lz / spec.scaleZ];
  });

  if (localPts.length >= 3) {
    const makePolyGeo = (h: number, inset = 1.0) => {
      const sh = new THREE.Shape();
      localPts.forEach(([x, z], idx) => {
        const sx = x * inset;
        const sz = z * inset;
        if (idx === 0) sh.moveTo(sx, -sz);
        else sh.lineTo(sx, -sz);
      });
      sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2);
      return geo;
    };

    const body = new THREE.Mesh(makePolyGeo(H - 0.5, 1.0), M.plasterWarm);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Dark volcanic plinth band, mid stringcourse, cornice & warm terracotta roof cap
    const plinth = new THREE.Mesh(makePolyGeo(1.1, 1.01), M.lavaTex);
    plinth.receiveShadow = true;
    g.add(plinth);

    const midBand = new THREE.Mesh(makePolyGeo(0.32, 1.015), M.lime);
    midBand.position.y = 5.1;
    g.add(midBand);

    const topBand = new THREE.Mesh(makePolyGeo(0.3, 1.015), M.lime);
    topBand.position.y = 10.3;
    g.add(topBand);

    const cornice = new THREE.Mesh(makePolyGeo(0.55, 1.03), M.lime);
    cornice.position.y = H - 0.55;
    g.add(cornice);

    const roof = new THREE.Mesh(makePolyGeo(0.75, 0.985), M.terracotta);
    roof.position.y = H;
    roof.castShadow = true;
    roof.receiveShadow = true;
    g.add(roof);
  }

  // Detail major perimeter elevations with Catania Baroque windows, balconies & pilasters
  for (let i = 0; i < localPts.length; i++) {
    const a = localPts[i];
    const b = localPts[(i + 1) % localPts.length];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 4.5) continue;
    const mx = (a[0] + b[0]) * 0.5;
    const mz = (a[1] + b[1]) * 0.5;
    // Outward normal angle for clockwise/CCW perimeter edge
    const rotY = Math.atan2(dx, dz) - Math.PI / 2;
    const face = onWall(g, mx, 0, mz, rotY);
    const bays = Math.max(1, Math.floor((len - 1.5) / 4.2));
    const step = (len - 1.2) / bays;
    for (let k = 0; k < bays; k++) {
      const bx = -(len - 1.2) * 0.5 + (k + 0.5) * step;
      addWindow(face, bx, 1.25, 0, 1.28, 2.4, { ped: 'none', frame: M.limeTex });
      addWindow(face, bx, 6.0, 0, 1.35, 2.75, { ped: 'seg', sill: false, frame: M.limeTex });
      addBalcony(face, bx, 5.7, 0, 2.0, 0.65);
      addWindow(face, bx, 11.2, 0, 1.25, 2.5, { ped: 'tri', sill: true, frame: M.limeTex });
    }
  }

  // Tight structural colliders matching the West wing (facing Porta Uzeda/Piazza) & South-East wing (facing Via Dusmet)
  const localBoxes: LayoutAABB[] = [
    { minX: -23.0, maxX: -14.5, minZ: -25.0, maxZ: 21.0 },
    { minX: -15.5, maxX: 0.5, minZ: -25.0, maxZ: -5.0 },
    { minX: -16.0, maxX: 35.0, minZ: 1.0, maxZ: 22.0 },
  ];

  return { group: g, localBoxes };
}

/**
 * Standalone L-shaped 1:1 La Pescheria di Catania ensemble:
 *   - Exact L-shaped cobblestone Piazza Alonzo di Benedetto & Amenano throat
 *   - North 12-step Amenano staircase + Fontana dei Sette Canali
 *   - East 12-step basalt staircase (WAY 553105926) along Palazzo dei Chierici
 *   - Sunken fish stalls & hanging multicolored market umbrella canopy
 */
function buildLaPescheriaStandalone(spec: StandaloneStructureSpec): {
  group: THREE.Group;
  localBoxes: LayoutAABB[];
  localCircles: LayoutCircle[];
} {
  const g = new THREE.Group();
  const M = mats();
  const cobbleMat = cachedMat(
    'de_pescheria_cobbles',
    () => new THREE.MeshStandardMaterial({ color: 0xffffff, map: makeDuomoPavingTexture(), roughness: 0.92 }),
  );

  // Exact L-shaped cobblestone slab matching spec.worldPolygon / localPolygon
  const poly = spec.worldPolygon ?? [];
  const localPts: [number, number][] = poly.map(([wx, wz]) => {
    const lp = worldToLocal(wx, wz, spec.frame);
    return [lp.lx / spec.scaleX, lp.lz / spec.scaleZ];
  });
  if (localPts.length >= 3) {
    const sh = new THREE.Shape();
    localPts.forEach(([x, z], idx) => {
      if (idx === 0) sh.moveTo(x, -z);
      else sh.lineTo(x, -z);
    });
    sh.closePath();
    const floorGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: false });
    floorGeo.rotateX(-Math.PI / 2);
    const floor = new THREE.Mesh(floorGeo, cobbleMat);
    floor.position.y = -0.08;
    floor.receiveShadow = true;
    g.add(floor);
  }

  // 1. North 12-step volcanic basalt staircases descending behind Fontana dell'Amenano (lz = -21.0 .. -14.5)
  const buildNorthSteps = (x0: number, x1: number) => {
    const sw = x1 - x0;
    const cx = (x0 + x1) * 0.5;
    const steps = 12;
    const flightD = 6.5;
    for (let i = 0; i < steps; i++) {
      const f = i / steps;
      const topY = PAVE_Y * (1 - f) + 0.08 * f;
      const sz = -21.0 + (i + 0.5) * (flightD / steps);
      const step = mesh(new THREE.BoxGeometry(sw, topY, flightD / steps + 0.06), M.lavaTex, cx, topY * 0.5, sz);
      step.castShadow = false;
      g.add(step);
    }
  };
  buildNorthSteps(0.6, 3.2);
  buildNorthSteps(9.8, 12.2);

  // Historic Fontana dei Sette Canali wall & 7 stone water spouts centered in the Amenano throat
  const archWall = new THREE.Group();
  archWall.position.set(6.5, 0.08, -19.2);
  pBox(archWall, M.lavaTex, 6.4, PAVE_Y + 0.45, 0.72, 0, 0, 0);
  pBox(archWall, M.lime, 6.6, 0.16, 0.82, 0, PAVE_Y + 0.45, 0);
  for (let i = -3; i <= 3; i++) {
    pBox(archWall, M.lime, 0.2, 0.35, 0.28, i * 0.82, 0.72, 0.35);
    pBox(archWall, M.water, 0.08, 0.72, 0.08, i * 0.82, 0.12, 0.48);
  }
  pBox(archWall, M.marble, 5.8, 0.32, 0.82, 0, 0, 0.55);
  g.add(archWall);

  // 2. East 12-step volcanic basalt staircase (WAY 553105926) along Piazza Alonzo di Benedetto (lx: 12.5 -> 8.5, lz: 0.0 .. 11.0)
  {
    const steps = 12;
    const flightW = 4.0;
    const runLen = 11.0;
    for (let i = 0; i < steps; i++) {
      const f = i / steps;
      const topY = PAVE_Y * (1 - f) + 0.08 * f;
      const sx = 12.5 - (i + 0.5) * (flightW / steps);
      const step = mesh(
        new THREE.BoxGeometry(flightW / steps + 0.06, topY, runLen),
        M.lavaTex,
        sx,
        topY * 0.5,
        5.5,
      );
      step.castShadow = false;
      g.add(step);
    }
    // Wrought-iron stair handrails
    for (const hz of [0.2, 10.8]) {
      pBox(g, M.iron, 4.1, 0.06, 0.06, 10.5, PAVE_Y + 0.72, hz).castShadow = false;
      pCyl(g, M.iron, 0.035, 0.035, 0.9, 8.6, 0.08, hz, 6).castShadow = false;
      pCyl(g, M.iron, 0.035, 0.035, 0.9, 12.3, PAVE_Y, hz, 6).castShadow = false;
    }
  }

  // 3. Fish Market Stalls framing Piazza Alonzo di Benedetto leaving central promenade wide open
  const localBoxes: LayoutAABB[] = [];
  const localCircles: LayoutCircle[] = [];
  const stalls: [number, number, number][] = [
    [-9.5, -1.5, Math.PI / 2],
    [-9.5, 4.2, Math.PI / 2],
    [-9.5, 10.0, Math.PI / 2],
    [-9.5, 15.6, Math.PI / 2],
    [5.8, -1.5, -Math.PI / 2],
    [5.8, 14.5, -Math.PI / 2],
  ];
  stalls.forEach(([sx, sz, rot], idx) => {
    const st = makeFishStall(idx);
    st.position.set(sx, 0.08, sz);
    st.rotation.y = rot;
    g.add(st);
    localBoxes.push({ minX: sx - 1.0, maxX: sx + 1.0, minZ: sz - 1.6, maxZ: sz + 1.6 });
  });

  // 4. Iconic Colorful Hanging Umbrellas Canopy over Piazza Alonzo di Benedetto
  const umbCols = [0xd63b2f, 0xe8a828, 0x2d7ab8, 0x3a9455, 0xd96236, 0xc74278, 0x7b42b8];
  const umbGeo = new THREE.ConeGeometry(0.68, 0.32, 8);
  const stemGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.42, 5);
  for (let row = 0; row < 5; row++) {
    const wz = -2.0 + row * 4.4;
    const wire = mesh(new THREE.CylinderGeometry(0.018, 0.018, 16.5, 4), M.iron, -1.5, 4.3, wz);
    wire.rotation.z = Math.PI / 2;
    wire.castShadow = false;
    g.add(wire);
    for (let col = 0; col < 6; col++) {
      const ux = -7.2 + col * 2.2 + (row % 2) * 0.4;
      const uz = wz + ((col % 2) - 0.5) * 0.48;
      const uy = 4.06 + ((col + row) % 3) * 0.14;
      const um = new THREE.Mesh(
        umbGeo,
        solidMat(umbCols[(row * 5 + col) % umbCols.length], 0.72, 0, { side: THREE.DoubleSide }),
      );
      um.position.set(ux, uy, uz);
      um.rotation.z = ((col % 3) - 1) * 0.16;
      um.castShadow = false;
      g.add(um);
      const stem = new THREE.Mesh(stemGeo, M.bark);
      stem.position.set(ux, uy - 0.2, uz);
      stem.rotation.z = um.rotation.z;
      stem.castShadow = false;
      g.add(stem);
    }
  }

  // Market lanterns
  for (const [lx, lz, ly] of [
    [1.6, -18.5, PAVE_Y],
    [11.2, -18.5, PAVE_Y],
    [-10.8, 18.5, 0.08],
    [7.2, 18.5, 0.08],
  ] as [number, number, number][]) {
    const lamp = makeDuomoLamp();
    lamp.position.set(lx, ly, lz);
    lamp.scale.setScalar(0.84);
    g.add(lamp);
    localCircles.push({ x: lx, z: lz, r: 0.38 });
  }

  return { group: g, localBoxes, localCircles };
}

function makeAmenanoFountain(): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  const w = 5.4;
  const hs = 3.5;

  // Lava-stone podium & flanking piers
  pBox(g, M.lavaTex, w + 2.0, 0.65, 1.5, 0, 0, 0.15);
  for (const sx of [-1, 1]) {
    pBox(g, M.lavaTex, 1.85, 2.55, 0.88, sx * (w / 2 + 1.2), 0.65, -0.2);
    pBox(g, M.lime, 2.0, 0.22, 1.0, sx * (w / 2 + 1.2), 3.2, -0.2);
  }

  // Sculpted marble & lava arch backdrop (recessed behind z = 0 so statue & bowls sit cleanly in front)
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, hs);
  s.absarc(0, hs, w / 2, 0, Math.PI, false);
  s.lineTo(-w / 2, 0);
  const marbleGeo = new THREE.ExtrudeGeometry(s, { depth: 0.42, bevelEnabled: false });
  marbleGeo.translate(0, 0, -0.42);
  g.add(mesh(marbleGeo, M.marble, 0, 0.65, 0));

  // Rear dark volcanic stone retaining shell so Piazza-to-Pescheria rear view shows historic masonry
  const rearS = new THREE.Shape();
  rearS.moveTo(-w / 2 - 0.12, 0);
  rearS.lineTo(w / 2 + 0.12, 0);
  rearS.lineTo(w / 2 + 0.12, hs);
  rearS.absarc(0, hs, w / 2 + 0.12, 0, Math.PI, false);
  rearS.lineTo(-w / 2 - 0.12, 0);
  const rearGeo = new THREE.ExtrudeGeometry(rearS, { depth: 0.34, bevelEnabled: false });
  rearGeo.translate(0, 0, -0.78);
  g.add(mesh(rearGeo, M.lavaTex, 0, 0.65, 0));

  // Marble arch moulding + flanking marble jambs + pediment keystone
  g.add(mesh(new THREE.TorusGeometry(w / 2 + 0.06, 0.14, 6, 28, Math.PI), M.marble, 0, 0.65 + hs, 0.04));
  for (const sx of [-1, 1]) pBox(g, M.marble, 0.28, hs, 0.22, sx * (w / 2 + 0.06), 0.65, 0.04);

  // Volcanic rock & pedestal + Marble Youth of the Amenano holding the cornucopia (in front at z > 0)
  const rock = mesh(new THREE.IcosahedronGeometry(0.88, 0), M.lava, 0, 0.65 + 2.4, 0.35);
  rock.scale.set(1.25, 0.68, 0.72);
  g.add(rock);
  pBox(g, M.marble, 1.1, 0.9, 0.72, 0, 0.65 + 2.35, 0.32);
  const youth = makeSaint(2.15, M.marble, 1);
  youth.position.set(0, 0.65 + 3.3, 0.36);
  g.add(youth);
  const horn = mesh(new THREE.ConeGeometry(0.24, 0.92, 8), M.marble, 0.54, 0.65 + 4.65, 0.48);
  horn.rotation.z = -1.0;
  g.add(horn);

  // Upper overflowing basin ("acqua a lenzuolo") + continuous translucent waterfall veil + wide lower pool
  const ub = makeBasin(1.9, 1.9, 0.58, 0.24, true, 28);
  ub.position.set(0, 0.65 + 1.85, 0.72);
  g.add(ub);
  const veil = mesh(new THREE.CylinderGeometry(1.86, 1.86, 1.32, 28, 1, true, -Math.PI * 0.55, Math.PI * 1.1), M.sheet, 0, 0.65 + 1.12, 0.72);
  veil.castShadow = false;
  g.add(veil);
  const lb = makeBasin(3.1, 2.75, 0.72, 0.28, true, 36);
  lb.position.set(0, 0.65, 0.85);
  g.add(lb);

  // Flanking Carrara marble Piazza balustrades framing the Pescheria descent
  balustradeRun(g, M.marble, -w / 2 - 1.9, -0.1, -w / 2 - 0.1, -0.1, 0, 1.08);
  balustradeRun(g, M.marble, w / 2 + 0.1, -0.1, w / 2 + 1.9, -0.1, 0, 1.08);
  return g;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * Palazzo San Demetrio / Angolo Via Garibaldi & La Pescheria di Catania
 * ═══════════════════════════════════════════════════════════════════════════ */

function makePalazzoAngoloGaribaldi(): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  const W = DUOMO_PLACEMENTS.palazzoAngoloGaribaldi.w; // 13.5
  const D = DUOMO_PLACEMENTS.palazzoAngoloGaribaldi.d; // 11.5
  const H1 = 4.6;
  const H2 = 4.1;
  const H3 = 4.1;
  const H4 = 3.5;
  const top = H1 + H2 + H3 + H4; // 16.3 m

  const darkStoneWall = solidMat(0x564e4a, 0.9);
  const darkPortal = solidMat(0x1b1e24, 0.4, 0.2);

  // Chamfered 2D footprint so the NE corner (+x, -z) angles cleanly toward Piazza Duomo & Fontana dell'Amenano!
  const ch = 2.6;
  const shape = new THREE.Shape();
  shape.moveTo(-W / 2, -D / 2);
  shape.lineTo(W / 2 - ch, -D / 2);
  shape.lineTo(W / 2, -D / 2 + ch);
  shape.lineTo(W / 2, D / 2);
  shape.lineTo(-W / 2, D / 2);
  shape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: top, bevelEnabled: false });
  bodyGeo.rotateX(Math.PI / 2);
  bodyGeo.translate(0, top, 0);
  g.add(mesh(bodyGeo, darkStoneWall, 0, 0, 0));

  // Cream limestone belt courses & projecting cornice following chamfered profile
  for (const [cy, bh, pad] of [
    [0, 0.4, 0.12],
    [H1 - 0.15, 0.3, 0.22],
    [H1 + H2 - 0.14, 0.28, 0.22],
    [H1 + H2 + H3 - 0.14, 0.28, 0.22],
    [top - 0.55, 0.55, 0.45],
  ] as [number, number, number][]) {
    const band = new THREE.ExtrudeGeometry(shape, { depth: bh, bevelEnabled: true, bevelSize: pad, bevelThickness: 0.04, bevelSegments: 1 });
    band.rotateX(Math.PI / 2);
    band.translate(0, cy + bh, 0);
    g.add(mesh(band, M.limeTex, 0, 0, 0));
  }

  // Rooftop terracotta hip & rooftop terrace balustrade (matches photo!)
  pBox(g, M.terracotta, W - 2.2, 1.35, D - 2.2, -0.4, top, 0.4);
  balustradeRun(g, M.lime, -W / 2 + 0.3, -D / 2 - 0.2, W / 2 - ch, -D / 2 - 0.2, top, 0.95);
  balustradeRun(g, M.lime, W / 2 + 0.2, -D / 2 + ch, W / 2 + 0.2, D / 2 - 0.3, top, 0.95);

  // North elevation (facing Via Giuseppe Garibaldi / Piazza Duomo)
  const nf = onWall(g, 0, 0, -D / 2, Math.PI);
  for (const bx of [-4.2, -0.6, 2.8]) {
    addRoundArchBay(nf, -bx, 2.75, 2.0, M.limeTex, darkPortal);
    addWindow(nf, -bx, H1 + 0.78, 0, 1.28, 2.65, { ped: 'seg', sill: false, frame: M.limeTex });
    addBalcony(nf, -bx, H1 + 0.52, 0, 2.05, 0.7);
    addWindow(nf, -bx, H1 + H2 + 0.78, 0, 1.28, 2.65, { ped: 'tri', sill: false, frame: M.limeTex });
    addBalcony(nf, -bx, H1 + H2 + 0.52, 0, 1.95, 0.65);
    addWindow(nf, -bx, H1 + H2 + H3 + 0.75, 0, 1.15, 2.1, { ped: 'none', sill: true, frame: M.limeTex });
  }
  for (const px of [-6.35, -2.5, 1.2, 4.6]) addBugnatoPilaster(nf, -px, 0, top - 0.55, 0.68);

  // East elevation (facing Fontana dell'Amenano & Pescheria steps)
  const ef = onWall(g, W / 2, 0, 0, Math.PI / 2);
  for (const bz of [-2.4, 1.4, 4.4]) {
    addRoundArchBay(ef, -bz, 2.75, 1.9, M.limeTex, darkPortal);
    addWindow(ef, -bz, H1 + 0.78, 0, 1.25, 2.65, { ped: 'seg', sill: false, frame: M.limeTex });
    addBalcony(ef, -bz, H1 + 0.52, 0, 1.95, 0.68);
    addWindow(ef, -bz, H1 + H2 + 0.78, 0, 1.25, 2.65, { ped: 'tri', sill: false, frame: M.limeTex });
    addBalcony(ef, -bz, H1 + H2 + 0.52, 0, 1.9, 0.62);
    addWindow(ef, -bz, H1 + H2 + H3 + 0.75, 0, 1.12, 2.05, { ped: 'none', sill: true, frame: M.limeTex });
  }

  // Chamfered NE Baroque corner wall (facing straight onto Piazza del Duomo / Fontana dell'Amenano!)
  const cf = onWall(g, W / 2 - ch / 2, 0, -D / 2 + ch / 2, (3 * Math.PI) / 4);
  addRoundArchBay(cf, 0, 2.75, 1.75, M.limeTex, darkPortal);
  addWindow(cf, 0, H1 + 0.78, 0, 1.22, 2.65, { ped: 'seg', sill: false, frame: M.limeTex });
  addBalcony(cf, 0, H1 + 0.52, 0, 2.65, 0.78);
  addWindow(cf, 0, H1 + H2 + 0.78, 0, 1.22, 2.65, { ped: 'tri', sill: false, frame: M.limeTex });
  addBalcony(cf, 0, H1 + H2 + 0.52, 0, 2.45, 0.72);
  addWindow(cf, 0, H1 + H2 + H3 + 0.75, 0, 1.15, 2.05, { ped: 'none', sill: true, frame: M.limeTex });

  // West elevation (continuing down Via Garibaldi)
  const wf = onWall(g, -W / 2, 0, 0, -Math.PI / 2);
  for (const bz of [-3.2, 0.4, 3.6]) {
    addWindow(wf, bz, 1.2, 0, 1.25, 2.4, { ped: 'none', frame: M.limeTex });
    addWindow(wf, bz, H1 + 0.78, 0, 1.22, 2.6, { ped: 'none', sill: false, frame: M.limeTex });
    addBalcony(wf, bz, H1 + 0.52, 0, 1.9, 0.62);
    addWindow(wf, bz, H1 + H2 + 0.78, 0, 1.22, 2.6, { ped: 'none', sill: true, frame: M.limeTex });
    addWindow(wf, bz, H1 + H2 + H3 + 0.75, 0, 1.1, 2.0, { ped: 'none', sill: true, frame: M.limeTex });
  }

  return g;
}

function buildLaPescheriaEnsemble(
  staticGroup: THREE.Group,
  colliders: LayoutAABB[],
  circles: LayoutCircle[]
) {
  const M = mats();
  const cobbleMat = cachedMat(
    'de_pescheria_cobbles',
    () => new THREE.MeshStandardMaterial({ color: 0xffffff, map: makeDuomoPavingTexture(), roughness: 0.92 })
  );

  // Via Giuseppe Garibaldi basalt entrance corridor is built in buildViaGaribaldiCornerEnsemble()

  // Sunken lava-stone cobblestone lane & Piazza Alonzo di Benedetto behind Amenano & Chierici (ends at x = +2.2 where Giardino Pacini begins)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(23.0, 0.16, 17.2), cobbleMat);
  floor.position.set(-9.3, 0.0, 5.75);
  floor.receiveShadow = true;
  staticGroup.add(floor);

  // Monumental basalt-lava stairs descending behind Fontana dell'Amenano (z = -2.75 .. +2.75)
  const buildStairFlight = (x0: number, x1: number) => {
    const sw = x1 - x0;
    const cx = (x0 + x1) / 2;
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      const f = i / steps;
      const topY = PAVE_Y * (1 - f) + 0.08 * f;
      const sz = -2.75 + (i + 0.5) * (5.5 / steps);
      const step = mesh(new THREE.BoxGeometry(sw, topY, 5.5 / steps + 0.08), M.lavaTex, cx, topY / 2, sz);
      step.castShadow = false;
      staticGroup.add(step);
    }
  };
  buildStairFlight(-20.8, -13.0);
  buildStairFlight(-4.8, -3.2);

  // Historic Carlo V / Fontana dei Sette Canali stone wall & 7 water spouts behind Chierici / Amenano
  const archWall = new THREE.Group();
  archWall.position.set(-8.8, 0.08, -2.55);
  pBox(archWall, M.lavaTex, 8.2, PAVE_Y + 0.45, 0.72, 0, 0, 0);
  pBox(archWall, M.lime, 8.4, 0.16, 0.82, 0, PAVE_Y + 0.45, 0);
  for (let i = -3; i <= 3; i++) {
    pBox(archWall, M.lime, 0.22, 0.35, 0.3, i * 0.95, 0.72, 0.35);
    pBox(archWall, M.water, 0.08, 0.72, 0.08, i * 0.95, 0.12, 0.5);
  }
  pBox(archWall, M.marble, 7.2, 0.32, 0.85, 0, 0, 0.58);
  staticGroup.add(archWall);

  // Colorful Fish-Market Stalls arranged cleanly around a wide central pedestrian market aisle (x: -14.5 .. -7.0 open)
  const stalls: [number, number, number][] = [
    [-17.8, 4.4, Math.PI / 2],
    [-17.8, 8.8, Math.PI / 2],
    [-17.8, 12.6, Math.PI / 2],
    [-3.8, 4.4, -Math.PI / 2],
    [-3.8, 8.8, -Math.PI / 2],
    [-3.8, 12.6, -Math.PI / 2],
  ];
  stalls.forEach(([sx, sz, rot], idx) => {
    const st = makeFishStall(idx);
    st.position.set(sx, 0.08, sz);
    st.rotation.y = rot;
    staticGroup.add(st);
    colliders.push({ minX: sx - 1.0, maxX: sx + 1.0, minZ: sz - 1.6, maxZ: sz + 1.6 });
  });

  // Iconic dense colorful hanging umbrellas canopy suspended over La Pescheria lane!
  const umbCols = [0xd63b2f, 0xe8a828, 0x2d7ab8, 0x3a9455, 0xd96236, 0xc74278, 0x7b42b8];
  const umbGeo = new THREE.ConeGeometry(0.64, 0.3, 8);
  const wireMat = M.iron;
  const stemGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.42, 5);
  for (let row = 0; row < 4; row++) {
    const wz = 3.4 + row * 3.1;
    const wire = mesh(new THREE.CylinderGeometry(0.018, 0.018, 13.8, 4), wireMat, -10.8, 4.25, wz);
    wire.rotation.z = Math.PI / 2;
    wire.castShadow = false;
    staticGroup.add(wire);
    for (let col = 0; col < 6; col++) {
      const ux = -15.3 + col * 1.8 + (row % 2) * 0.4;
      const uz = wz + ((col % 2) - 0.5) * 0.42;
      const uy = 4.02 + ((col + row) % 3) * 0.14;
      const um = new THREE.Mesh(umbGeo, solidMat(umbCols[(row * 5 + col) % umbCols.length], 0.72, 0, { side: THREE.DoubleSide }));
      um.position.set(ux, uy, uz);
      um.rotation.z = ((col % 3) - 1) * 0.16;
      um.castShadow = false;
      staticGroup.add(um);
      const stem = new THREE.Mesh(stemGeo, M.bark);
      stem.position.set(ux, uy - 0.2, uz);
      stem.rotation.z = um.rotation.z;
      stem.castShadow = false;
      staticGroup.add(stem);
    }
  }

  // Market lanterns along the stairs & lane
  for (const [lx, lz] of [
    [-20.2, -2.2],
    [-3.0, -2.2],
    [-15.5, 13.5],
    [-6.0, 13.5],
  ] as [number, number][]) {
    const lamp = makeDuomoLamp();
    lamp.position.set(lx, lz < 0 ? PAVE_Y : 0.08, lz);
    lamp.scale.setScalar(0.84);
    staticGroup.add(lamp);
    circles.push({ x: lx, z: lz, r: 0.38 });
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
 * Giardino Pacini (Villa Pacini / "Villa 'ê varagghi"),
 * Via Cardinale Giuseppe Benedetto Dusmet & Archi della Marina Viaduct
 * ═══════════════════════════════════════════════════════════════════════════ */

function makeBrickMat(): THREE.MeshStandardMaterial {
  return cachedMat('de_archi_brick', () => {
    const rng = mulberry32(1869);
    const tex = makeCanvasTex(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#c5b89e'; // warm lime mortar
        ctx.fillRect(0, 0, w, h);
        const rows = 12;
        const cols = 6;
        const bh = h / rows;
        const bw = w / cols;
        for (let r = 0; r < rows; r++) {
          const off = (r % 2) * (bw * 0.5);
          for (let c = -1; c <= cols; c++) {
            const v = (rng() - 0.5) * 28;
            ctx.fillStyle = `rgb(${c8(152 + v)},${c8(74 + v * 0.65)},${c8(54 + v * 0.5)})`;
            ctx.fillRect(c * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
            ctx.fillStyle = `rgba(38,24,18,${(0.06 + rng() * 0.1).toFixed(2)})`;
            ctx.fillRect(c * bw + off + 2, r * bh + bh - 5, bw - 4, 3);
          }
        }
      },
      1,
      1
    );
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88 });
  });
}

function makeCanalWaterMat(): THREE.MeshStandardMaterial {
  return cachedMat('de_amenano_canal_water', () => {
    const tex = makeCanvasTex(
      128,
      256,
      (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, w, 0);
        g.addColorStop(0, '#1f6e7e');
        g.addColorStop(0.5, '#3da8bc');
        g.addColorStop(1, '#1f6e7e');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(220,248,255,0.34)';
        ctx.lineWidth = 3;
        for (let y = 12; y < h; y += 22) {
          ctx.beginPath();
          ctx.moveTo(18, y);
          ctx.quadraticCurveTo(w * 0.5, y + 6, w - 18, y);
          ctx.stroke();
        }
      },
      1,
      4
    );
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.14,
      metalness: 0.12,
      emissive: 0x174857,
      emissiveIntensity: 0.35,
    });
  });
}

function makePalmTree(rng: () => number, height = 6.4): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = solidMat(0x74583f, 0.92);
  const ringMat = solidMat(0x5b4430, 0.94);
  const frondMat = solidMat(0x3f843a, 0.82, 0, { side: THREE.DoubleSide });
  const frondLight = solidMat(0x529b45, 0.82, 0, { side: THREE.DoubleSide });
  const segs = 7;
  const segH = height / segs;
  for (let i = 0; i < segs; i++) {
    const r0 = 0.34 - i * 0.022;
    const r1 = 0.31 - i * 0.022;
    pCyl(g, i % 2 === 0 ? trunkMat : ringMat, r1, r0, segH + 0.04, 0, i * segH, 0, 9);
  }
  // Crown heart
  pCyl(g, ringMat, 0.32, 0.24, 0.45, 0, height - 0.15, 0, 8);
  const frondCount = 11;
  for (let i = 0; i < frondCount; i++) {
    const a = (i / frondCount) * Math.PI * 2 + rng() * 0.22;
    const tier = i % 2 === 0 ? 0 : 1;
    const frondGroup = new THREE.Group();
    frondGroup.position.set(0, height + 0.18 + tier * 0.18, 0);
    frondGroup.rotation.y = a;
    const fMat = tier === 0 ? frondMat : frondLight;
    // Inner arching stalk + blade
    const inner = mesh(new THREE.BoxGeometry(0.46, 0.06, 1.55), fMat, 0, 0.26, 0.72);
    inner.rotation.x = -0.34 + tier * 0.14;
    frondGroup.add(inner);
    // Outer drooping palm tip
    const outer = mesh(new THREE.BoxGeometry(0.36, 0.05, 1.35), fMat, 0, 0.18, 1.98);
    outer.rotation.x = 0.42 - tier * 0.12;
    frondGroup.add(outer);
    g.add(frondGroup);
  }
  return g;
}

function makeParkBench(): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  const woodMat = solidMat(0x7c5334, 0.84);
  // 3 cast-iron leg frames
  for (const lx of [-0.78, 0, 0.78]) {
    pBox(g, M.iron, 0.07, 0.44, 0.48, lx, 0, 0);
    pBox(g, M.iron, 0.06, 0.5, 0.06, lx, 0.42, -0.22);
    if (lx !== 0) {
      pBox(g, M.iron, 0.06, 0.22, 0.44, lx, 0.44, 0.0);
    }
  }
  // Slatted wooden seat
  for (const sz of [-0.14, 0.0, 0.14]) {
    pBox(g, woodMat, 1.82, 0.045, 0.11, 0, 0.43, sz);
  }
  // Slatted tilted backrest
  for (let i = 0; i < 3; i++) {
    const slat = mesh(new THREE.BoxGeometry(1.82, 0.095, 0.04), woodMat, 0, 0.62 + i * 0.12, -0.21 - i * 0.02);
    slat.rotation.x = -0.18;
    g.add(slat);
  }
  return g;
}

function makePaciniBustMonument(): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  // Two-tier stepped Etna volcanic lava plinth
  pBox(g, M.lavaTex, 1.72, 0.24, 1.72, 0, 0, 0);
  pBox(g, M.lavaTex, 1.36, 0.24, 1.36, 0, 0.24, 0);
  // Molded Sicilian limestone pedestal shaft & cornice cap
  pBox(g, M.lime, 1.04, 0.16, 1.04, 0, 0.48, 0);
  pBox(g, M.limeTex, 0.82, 1.34, 0.82, 0, 0.64, 0);
  pBox(g, M.lime, 1.02, 0.16, 1.02, 0, 1.98, 0);
  // Inscribed dedication plaque facing Via Dusmet (+z)
  const plaque = makeSignPlaqueMat('G. PACINI', '#2c2926', '#ebdcb8');
  pBox(g, plaque, 0.64, 0.28, 0.04, 0, 1.22, 0.42);
  // Sculpted white Carrara marble portrait bust of composer Giovanni Pacini (by Giovanni Duprè)
  pCyl(g, M.marble, 0.26, 0.34, 0.16, 0, 2.14, 0, 14);
  const torso = mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.42, 14), M.marble, 0, 2.5, 0);
  torso.scale.set(1.22, 1.0, 0.72);
  g.add(torso);
  pCyl(g, M.marble, 0.11, 0.13, 0.16, 0, 2.68, 0, 10);
  const head = mesh(new THREE.SphereGeometry(0.21, 14, 12), M.marble, 0, 2.97, 0.02);
  head.scale.set(0.92, 1.12, 0.98);
  g.add(head);
  // Wavy romantic hair crest
  const hair = mesh(new THREE.SphereGeometry(0.215, 12, 10), M.marble, 0, 3.04, -0.04);
  hair.scale.set(0.98, 0.88, 1.0);
  g.add(hair);
  return g;
}

function makeCataneseFountain(): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  // Octagonal lava step & water catch trough
  pCyl(g, M.lavaTex, 0.72, 0.78, 0.16, 0, 0, 0, 8);
  pBox(g, M.lavaTex, 0.64, 0.34, 0.52, 0, 0.16, 0.28);
  pBox(g, M.water, 0.48, 0.05, 0.36, 0, 0.46, 0.28).castShadow = false;
  // Sculpted volcanic lava drinking-fountain column + limestone finial
  pBox(g, M.lavaTex, 0.44, 1.24, 0.44, 0, 0.16, -0.14);
  pBox(g, M.lime, 0.56, 0.12, 0.56, 0, 1.4, -0.14);
  pCyl(g, M.lime, 0.16, 0.22, 0.18, 0, 1.52, -0.14, 10);
  g.add(mesh(new THREE.SphereGeometry(0.14, 10, 8), M.lime, 0, 1.78, -0.14));
  // Curved cast-iron lion spout & shimmering falling water jet
  const spout = mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.28, 8), M.iron, 0, 1.04, 0.18);
  spout.rotation.x = Math.PI / 2 + 0.18;
  g.add(spout);
  const jet = mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.54, 6), M.sheet, 0, 0.74, 0.29);
  jet.castShadow = false;
  g.add(jet);
  return g;
}

function makeCataneseKiosk(): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  const R = 1.65;
  const stripedRoof = awningMat('#b83128', '#f3ead5');
  const darkWood = solidMat(0x4a3323, 0.82);

  // Octagonal volcanic plinth & paneled kiosk counter (1.06 m high)
  pCyl(g, M.lavaTex, R + 0.14, R + 0.2, 0.2, 0, 0, 0, 8);
  pCyl(g, M.limeTex, R, R + 0.04, 0.88, 0, 0.2, 0, 8);
  // Cream Carrara marble serving countertop overhang
  pCyl(g, M.marble, R + 0.26, R + 0.2, 0.12, 0, 1.08, 0, 8);
  // Central back display island + glowing citrus syrup bottles (mandarino, limone, tamarindo, orzata!)
  pCyl(g, darkWood, 0.62, 0.62, 1.65, 0, 1.2, 0, 8);
  const syrupCols = [0xe89b1e, 0xd83228, 0x3ea648, 0xf2d146, 0x7a421e, 0xeb6e24];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bx = Math.cos(a) * 0.85;
    const bz = Math.sin(a) * 0.85;
    pCyl(g, solidMat(syrupCols[i], 0.24, 0.08), 0.075, 0.085, 0.34, bx, 1.2, bz, 8);
  }
  // 8 slender wrought-iron pavilion columns around perimeter
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4;
    pCyl(g, M.iron, 0.045, 0.05, 1.9, Math.cos(a) * (R - 0.06), 1.2, Math.sin(a) * (R - 0.06), 6);
  }
  // Festive striped octagonal pavilion cornice & pagoda roof + brass finial
  pCyl(g, M.iron, R + 0.32, R + 0.32, 0.22, 0, 3.05, 0, 8);
  const roof = mesh(new THREE.ConeGeometry(R + 0.65, 1.25, 8), stripedRoof, 0, 3.27 + 0.625, 0);
  roof.rotation.y = Math.PI / 8;
  g.add(roof);
  pCyl(g, M.gold, 0.06, 0.14, 0.42, 0, 4.46, 0, 8);
  g.add(mesh(new THREE.SphereGeometry(0.11, 8, 6), M.gold, 0, 4.94, 0));

  // Signboard facing Via Cardinale Dusmet (+z) & Porta Uzeda (-x)
  const sign = makeSignPlaqueMat('CHIOSCO PACINI', '#1e3528', '#f5e6c0');
  pBox(g, sign, 1.75, 0.36, 0.06, 0, 3.04, R + 0.34);
  const signW = mesh(new THREE.BoxGeometry(0.06, 0.36, 1.75), sign, -(R + 0.34), 3.22, 0);
  g.add(signW);

  // 4 wrought-iron bar stools around the front counter
  for (const ang of [0.35, 1.15, 2.0, 2.8]) {
    const sx = Math.cos(ang) * (R + 0.58);
    const sz = Math.sin(ang) * (R + 0.58);
    pCyl(g, M.iron, 0.04, 0.14, 0.68, sx, 0, sz, 6);
    pCyl(g, M.red, 0.18, 0.18, 0.07, sx, 0.68, sz, 10);
  }
  // 2 small Mediterranean café bistro tables beside the chiosco
  for (const [tx, tz] of [[-2.35, 1.4], [2.35, 1.35]] as [number, number][]) {
    pCyl(g, M.iron, 0.05, 0.22, 0.74, tx, 0, tz, 8);
    pCyl(g, M.marble, 0.42, 0.42, 0.05, tx, 0.74, tz, 12);
    for (const cx of [-0.56, 0.56]) {
      pBox(g, M.iron, 0.32, 0.44, 0.32, tx + cx, 0, tz);
    }
  }
  return g;
}

function addGiardinoFenceRun(
  g: THREE.Object3D,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  baseY: number,
  colliders?: LayoutAABB[]
) {
  const M = mats();
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  if (len < 0.2) return;
  const ang = -Math.atan2(dz, dx);
  const cx = (x1 + x2) / 2;
  const cz = (z1 + z2) / 2;

  // Low Etna lava plinth + cream limestone coping
  const plinth = mesh(new THREE.BoxGeometry(len, 0.56, 0.42), M.lavaTex, cx, baseY + 0.28, cz);
  plinth.rotation.y = ang;
  g.add(plinth);
  const coping = mesh(new THREE.BoxGeometry(len + 0.08, 0.12, 0.5), M.lime, cx, baseY + 0.62, cz);
  coping.rotation.y = ang;
  g.add(coping);

  // Airy wrought-iron spear fence above coping (total height ~2.05 m)
  const fMat = gardenFenceMat().clone();
  fMat.map = gardenFenceMat().map!.clone();
  fMat.map.repeat.set(Math.max(1, Math.round(len / 2.0)), 1);
  fMat.map.needsUpdate = true;
  const fence = mesh(new THREE.PlaneGeometry(len, 1.38), fMat, cx, baseY + 0.68 + 0.69, cz);
  fence.rotation.y = ang;
  fence.castShadow = false;
  g.add(fence);

  const spans = Math.max(1, Math.round(len / 3.8));
  for (let i = 0; i <= spans; i++) {
    const px = x1 + (dx * i) / spans;
    const pz = z1 + (dz * i) / spans;
    pBox(g, M.limeTex, 0.5, 2.08, 0.5, px, baseY, pz);
    pBox(g, M.lime, 0.62, 0.14, 0.62, px, baseY + 2.08, pz);
    g.add(mesh(new THREE.SphereGeometry(0.16, 8, 6), M.lime, px, baseY + 2.34, pz));
  }

  if (colliders) {
    const pad = 0.28;
    colliders.push({
      minX: Math.min(x1, x2) - pad,
      maxX: Math.max(x1, x2) + pad,
      minZ: Math.min(z1, z2) - pad,
      maxZ: Math.max(z1, z2) + pad,
    });
  }
}

function addFlowerAiuola(
  g: THREE.Object3D,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  baseY: number,
  rng: () => number
) {
  const M = mats();
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  // Limestone curb border & lush lawn bed
  pBox(g, M.lime, w, 0.22, d, cx, baseY, cz).castShadow = false;
  pBox(g, M.grass, w - 0.36, 0.24, d - 0.36, cx, baseY, cz).castShadow = false;
  // Low Mediterranean shrubs & colorful Sicilian flowers along perimeter
  const bushMat = solidMat(0x2f6a30, 0.92);
  const flowerCols = [0xc92c6d, 0xf08c28, 0xf2e3c6, 0xd43b42];
  const count = Math.max(4, Math.round((w + d) * 1.15));
  for (let i = 0; i < count; i++) {
    const fx = x0 + 0.45 + rng() * Math.max(0.2, w - 0.9);
    const fz = z0 + 0.45 + rng() * Math.max(0.2, d - 0.9);
    const r = 0.24 + rng() * 0.16;
    const bush = mesh(new THREE.IcosahedronGeometry(r, 1), bushMat, fx, baseY + 0.34, fz);
    bush.scale.set(1.15, 0.82, 1.15);
    bush.castShadow = false;
    g.add(bush);
    const bloom = mesh(
      new THREE.SphereGeometry(0.11 + rng() * 0.05, 6, 5),
      solidMat(flowerCols[i % flowerCols.length], 0.72),
      fx + (rng() - 0.5) * 0.18,
      baseY + 0.52,
      fz + (rng() - 0.5) * 0.18
    );
    bloom.castShadow = false;
    g.add(bloom);
  }
}

function buildPortaUzedaDescentAndSouthWings(
  staticGroup: THREE.Group,
  colliders: LayoutAABB[],
  circles: LayoutCircle[]
) {
  const M = mats();
  const cobbleMat = cachedMat(
    'de_pescheria_cobbles',
    () => new THREE.MeshStandardMaterial({ color: 0xffffff, map: makeDuomoPavingTexture(), roughness: 0.92 })
  );
  const g = new THREE.Group();

  // 1. Cobblestone ground under Palazzo dei Chierici south wing & Arcivescovado wing (x: 2.2 .. 36.2, z: -2.75 .. 14.25)
  const westPad = new THREE.Mesh(new THREE.BoxGeometry(17.4, 0.16, 17.0), cobbleMat);
  westPad.position.set(10.9, 0.0, 5.75);
  westPad.receiveShadow = true;
  g.add(westPad);
  const eastPad = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.16, 17.0), cobbleMat);
  eastPad.position.set(31.2, 0.0, 5.75);
  eastPad.receiveShadow = true;
  g.add(eastPad);

  // 2. Wide open sloped basalt Discesa di Porta Uzeda (x: 19.6 .. 26.2, descending cleanly to Via Cardinale Dusmet!)
  const rampW = 6.6;
  const rampCX = 22.9;
  const rampSteps = 12;
  for (let i = 0; i < rampSteps; i++) {
    const f0 = i / rampSteps;
    const f1 = (i + 1) / rampSteps;
    const fm = (f0 + f1) / 2;
    const topY = PAVE_Y * (1 - fm) + 0.045 * fm;
    const zStart = -2.75 + f0 * (8.0 - -2.75);
    const segD = (8.0 - -2.75) / rampSteps + 0.08;
    const seg = mesh(new THREE.BoxGeometry(rampW, topY, segD), M.lavaTex, rampCX, topY / 2, zStart + segD / 2 - 0.04);
    seg.castShadow = false;
    g.add(seg);
  }
  const lowerApron = new THREE.Mesh(new THREE.BoxGeometry(rampW, 0.09, 6.25), M.lavaTex);
  lowerApron.position.set(rampCX, 0.0, 11.125);
  lowerApron.receiveShadow = true;
  lowerApron.castShadow = false;
  g.add(lowerApron);
  for (const cx of [19.72, 26.08]) {
    pBox(g, M.lime, 0.24, 0.16, 11.5, cx, 0.06, 8.5).castShadow = false;
  }

  // 3. Historic South Wing of Palazzo dei Chierici / Mura di Carlo V (flush against Palazzo dei Chierici & Porta Uzeda west pier)
  const chiericiSouth = makeViaEtneaPalazzoBlock(13.0, 15.0, 707, M.plasterWarm, false);
  chiericiSouth.position.set(11.1, 0.08, 4.5);
  g.add(chiericiSouth);
  colliders.push({ minX: 4.6, maxX: 17.6, minZ: -3.0, maxZ: 12.0 });

  // 4. Historic South Wing of Palazzo Arcivescovile / Seminario (flush against Porta Uzeda east pier & Diocesan wing)
  const arcivSouth = makeViaEtneaPalazzoBlock(8.8, 15.0, 719, M.plasterOchre, false);
  arcivSouth.position.set(31.6, 0.08, 4.5);
  g.add(arcivSouth);
  colliders.push({ minX: 27.2, maxX: 36.0, minZ: -3.0, maxZ: 12.0 });

  // 5. Streetlamps framing Discesa di Porta Uzeda
  for (const [lx, lz] of [[19.2, 6.0], [26.6, 6.0], [19.2, 13.4], [26.6, 13.4]] as [number, number][]) {
    const lamp = makeDuomoLamp();
    lamp.position.set(lx, 0.08, lz);
    lamp.scale.setScalar(0.88);
    g.add(lamp);
    circles.push({ x: lx, z: lz, r: 0.36 });
  }

  staticGroup.add(g);
}

function buildGiardinoPaciniEnsemble(
  staticGroup: THREE.Group,
  colliders: LayoutAABB[],
  circles: LayoutCircle[]
) {
  const M = mats();
  const gp = DUOMO_PLACEMENTS.giardinoPacini;
  const baseY = 0.1;
  const rng = mulberry32(1879);
  const g = new THREE.Group();

  // 1. Warm compacted gravel grounds under & south of Archi della Marina (x: 2.2 .. 36.2, z: 21.75 .. 45.2)
  // Split cleanly around the open-air Fiume Amenano channel (x: 7.6 .. 10.6) so water never z-fights with gravel
  const addGravelPatch = (x0: number, x1: number, z0: number, z1: number) => {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.08, z1 - z0), M.gravel);
    slab.position.set((x0 + x1) / 2, baseY - 0.04, (z0 + z1) / 2);
    slab.receiveShadow = true;
    slab.castShadow = false;
    g.add(slab);
  };
  addGravelPatch(gp.minX, gp.canalMinX, gp.minZ, gp.maxZ);
  addGravelPatch(gp.canalMaxX, gp.maxX, gp.minZ, gp.maxZ);

  // 2. Open-Air Fiume Amenano (x: 7.6 .. 10.6, z: 22.1 .. 44.7 — flows directly UNDERNEATH the Archi della Marina viaduct!)
  const canalCX = (gp.canalMinX + gp.canalMaxX) / 2; // 9.1 (dead-center under arch x=5.0..15.4!)
  const canalW = gp.canalMaxX - gp.canalMinX;        // 3.0
  const canalZ0 = gp.minZ + 0.35;                    // 22.1
  const canalZ1 = gp.maxZ - 0.45;                    // 44.75
  const canalLen = canalZ1 - canalZ0;
  const canalCZ = (canalZ0 + canalZ1) / 2;

  const canalBed = new THREE.Mesh(new THREE.BoxGeometry(canalW + 0.2, 0.025, canalLen), solidMat(0x24262b, 0.94));
  canalBed.position.set(canalCX, 0.036, canalCZ);
  canalBed.receiveShadow = true;
  canalBed.castShadow = false;
  g.add(canalBed);

  const canalWater = new THREE.Mesh(new THREE.PlaneGeometry(canalW - 0.14, canalLen - 0.2), makeCanalWaterMat());
  canalWater.rotation.x = -Math.PI / 2;
  canalWater.position.set(canalCX, 0.072, canalCZ);
  canalWater.receiveShadow = true;
  g.add(canalWater);

  // Vaulted lava-stone tunnel mouths where Amenano emerges from under Via Dusmet (z=22.1) and exits toward Porto/Alcalà (z=44.75)
  const tunnelShape = new THREE.Shape();
  tunnelShape.moveTo(-1.95, 0);
  tunnelShape.lineTo(1.95, 0);
  tunnelShape.lineTo(1.95, 1.55);
  tunnelShape.lineTo(-1.95, 1.55);
  tunnelShape.closePath();
  const archHole = new THREE.Path();
  archHole.moveTo(-1.28, 0);
  archHole.lineTo(1.28, 0);
  archHole.absarc(0, 0.15, 1.28, 0, Math.PI, false);
  archHole.closePath();
  tunnelShape.holes.push(archHole);
  const tunnelGeo = new THREE.ExtrudeGeometry(tunnelShape, { depth: 0.72, bevelEnabled: false, curveSegments: 16 });
  tunnelGeo.translate(0, 0, -0.36);

  g.add(mesh(tunnelGeo, M.lavaTex, canalCX, 0.04, canalZ0));
  pBox(g, solidMat(0x11161c, 0.96), 2.4, 1.25, 0.18, canalCX, 0.05, canalZ0 - 0.22).castShadow = false;
  const foam = mesh(new THREE.PlaneGeometry(2.2, 1.2), M.sheet, canalCX, 0.085, canalZ0 + 0.85);
  foam.rotation.x = -Math.PI / 2;
  foam.castShadow = false;
  g.add(foam);

  g.add(mesh(tunnelGeo, M.lavaTex, canalCX, 0.04, canalZ1));
  for (let bx = -0.96; bx <= 0.98; bx += 0.32) {
    pCyl(g, M.iron, 0.03, 0.03, 1.18, canalCX + bx, 0.06, canalZ1, 6);
  }

  // Cut-lava embankment walls & limestone coping flanking the Amenano canal north & south of the footbridge
  for (const [z0, z1] of [[canalZ0 + 0.36, gp.bridgeMinZ], [gp.bridgeMaxZ, canalZ1 - 0.36]] as [number, number][]) {
    const segL = z1 - z0;
    const segCZ = (z0 + z1) / 2;
    for (const ex of [gp.canalMinX - 0.16, gp.canalMaxX + 0.16]) {
      pBox(g, M.lavaTex, 0.34, 0.32, segL, ex, 0.04, segCZ);
      pBox(g, M.lime, 0.42, 0.09, segL + 0.04, ex, 0.36, segCZ);
    }
  }
  colliders.push({ minX: gp.canalMinX - 0.25, maxX: gp.canalMaxX + 0.25, minZ: canalZ0, maxZ: gp.bridgeMinZ - 0.05 });
  colliders.push({ minX: gp.canalMinX - 0.25, maxX: gp.canalMaxX + 0.25, minZ: gp.bridgeMaxZ + 0.05, maxZ: canalZ1 });

  // 3. Passable Arched Pedestrian Footbridge ("Ponticello sull'Amenano", x: 7.0 .. 11.2, z: 32.2 .. 35.8)
  const brCX = (gp.bridgeMinX + gp.bridgeMaxX) / 2; // 9.1
  const brCZ = (gp.bridgeMinZ + gp.bridgeMaxZ) / 2; // 34.0
  const brHalfW = (gp.bridgeMaxX - gp.bridgeMinX) / 2; // 2.1
  const brD = gp.bridgeMaxZ - gp.bridgeMinZ; // 3.6
  const deckSegs = 12;
  const segW = (brHalfW * 2) / deckSegs;
  for (let i = 0; i < deckSegs; i++) {
    const sx = gp.bridgeMinX + (i + 0.5) * segW;
    const u = (sx - brCX) / brHalfW;
    const deckY = 0.1 + 0.38 * (1 - u * u);
    const slope = (-0.76 * u) / brHalfW;
    const plank = mesh(new THREE.BoxGeometry(segW + 0.08, 0.16, brD - 0.16), M.lavaTex, sx, deckY - 0.08, brCZ);
    plank.rotation.z = Math.atan(slope);
    g.add(plank);
  }
  const archShape = new THREE.Shape();
  archShape.moveTo(-brHalfW, 0);
  archShape.lineTo(-brHalfW, 0.14);
  for (let i = 0; i <= 16; i++) {
    const u = -1 + (2 * i) / 16;
    archShape.lineTo(u * brHalfW, 0.1 + 0.38 * (1 - u * u));
  }
  archShape.lineTo(brHalfW, 0);
  archShape.lineTo(1.52, 0);
  archShape.absarc(0, -0.58, 1.64, 0.38, Math.PI - 0.38, false);
  archShape.lineTo(-brHalfW, 0);
  const archGeo = new THREE.ExtrudeGeometry(archShape, { depth: 0.24, bevelEnabled: false });
  archGeo.translate(0, 0, -0.12);
  for (const rz of [gp.bridgeMinZ + 0.12, gp.bridgeMaxZ - 0.12]) {
    g.add(mesh(archGeo, M.limeTex, brCX, 0.04, rz));
    for (let i = 0; i <= 8; i++) {
      const u = -1 + (2 * i) / 8;
      const px = brCX + u * (brHalfW - 0.15);
      const py = 0.1 + 0.38 * (1 - u * u);
      pCyl(g, M.iron, 0.025, 0.025, 0.94, px, py, rz, 6);
    }
    for (let i = 0; i < 8; i++) {
      const u0 = -1 + (2 * i) / 8;
      const u1 = -1 + (2 * (i + 1)) / 8;
      const x0 = brCX + u0 * (brHalfW - 0.15);
      const x1 = brCX + u1 * (brHalfW - 0.15);
      const y0 = 0.1 + 0.38 * (1 - u0 * u0) + 0.94;
      const y1 = 0.1 + 0.38 * (1 - u1 * u1) + 0.94;
      const len = Math.hypot(x1 - x0, y1 - y0);
      const bar = mesh(new THREE.BoxGeometry(len + 0.03, 0.055, 0.07), M.iron, (x0 + x1) / 2, (y0 + y1) / 2, rz);
      bar.rotation.z = Math.atan2(y1 - y0, x1 - x0);
      g.add(bar);
    }
    for (const ex of [gp.bridgeMinX + 0.12, gp.bridgeMaxX - 0.12]) {
      pBox(g, M.limeTex, 0.32, 1.05, 0.32, ex, baseY, rz);
      g.add(mesh(new THREE.SphereGeometry(0.14, 8, 6), M.lime, ex, baseY + 1.18, rz));
    }
  }
  colliders.push({ minX: gp.bridgeMinX, maxX: gp.bridgeMaxX, minZ: gp.bridgeMinZ - 0.06, maxZ: gp.bridgeMinZ + 0.24 });
  colliders.push({ minX: gp.bridgeMinX, maxX: gp.bridgeMaxX, minZ: gp.bridgeMaxZ - 0.24, maxZ: gp.bridgeMaxZ + 0.06 });

  // 4. Iconic Circular Central Piazzetta (mirrors Google Maps ring!) & White Marble Busto di Giovanni Pacini (20.6, 34.0)
  const ringOuter = mesh(new THREE.CylinderGeometry(4.5, 4.5, 0.03, 36), M.lime, gp.bustX, baseY + 0.015, gp.bustZ);
  ringOuter.castShadow = false;
  g.add(ringOuter);
  const ringMid = mesh(new THREE.CylinderGeometry(4.05, 4.05, 0.033, 36), M.lavaTex, gp.bustX, baseY + 0.017, gp.bustZ);
  ringMid.castShadow = false;
  g.add(ringMid);
  const ringCenter = mesh(new THREE.CylinderGeometry(1.85, 1.85, 0.038, 28), M.lime, gp.bustX, baseY + 0.019, gp.bustZ);
  ringCenter.castShadow = false;
  g.add(ringCenter);
  const bust = makePaciniBustMonument();
  bust.position.set(gp.bustX, baseY + 0.038, gp.bustZ);
  bust.rotation.y = Math.PI; // Faces north toward the monumental Via Dusmet / Archi della Marina entrance!
  g.add(bust);
  circles.push({ x: gp.bustX, z: gp.bustZ, r: 1.05 });

  // 5. Traditional Catanese Drinking Fountain ("Fontanella") at (15.2, 30.8)
  const fontanella = makeCataneseFountain();
  fontanella.position.set(gp.fontanellaX, baseY, gp.fontanellaZ);
  g.add(fontanella);
  circles.push({ x: gp.fontanellaX, z: gp.fontanellaZ, r: 0.65 });

  // 6. Traditional Catanese Kiosk ("Chiosco Pacini") in the sunny southeast quadrant (30.4, 38.6)
  const chiosco = makeCataneseKiosk();
  chiosco.position.set(gp.chioscoX, baseY, gp.chioscoZ);
  g.add(chiosco);
  circles.push({ x: gp.chioscoX, z: gp.chioscoZ, r: 2.0 });

  // 7. Manicured Raised Flowerbeds ("Aiuole") & Ancient Spreading Mediterranean Trees
  // All tall trees sit cleanly at z >= 29.0 so ZERO foliage ever clips the Archi della Marina viaduct at z = 25.2!
  addFlowerAiuola(g, 3.0, 6.8, 27.6, 31.4, baseY, rng);   // West bank north of bridge
  addFlowerAiuola(g, 3.0, 6.8, 36.8, 43.8, baseY, rng);   // West bank south of bridge
  addFlowerAiuola(g, 11.8, 17.6, 27.6, 29.6, baseY, rng); // North-west flowerbed south of arches
  addFlowerAiuola(g, 24.4, 34.8, 27.6, 32.0, baseY, rng); // North-east palm & ficus grove south of arches
  addFlowerAiuola(g, 11.8, 17.6, 37.8, 43.8, baseY, rng); // South-west lush grove
  // Low ornamental rose/flower border strips directly flanking the north entrance under the sunlit Via Dusmet edge (z: 22.4..23.5)
  addFlowerAiuola(g, 11.8, 17.6, 22.4, 23.5, baseY, rng);
  addFlowerAiuola(g, 23.8, 34.8, 22.4, 23.5, baseY, rng);

  const trees: Array<{ x: number; z: number; kind: 'ficus' | 'palm' | 'cypress' | 'citrus'; h?: number }> = [
    { x: 4.8, z: 29.5, kind: 'cypress' },
    { x: 4.9, z: 39.8, kind: 'citrus' },
    { x: 4.8, z: 42.4, kind: 'cypress' },
    { x: 14.5, z: 40.6, kind: 'ficus' },
    { x: 16.5, z: 42.2, kind: 'citrus' },
    { x: 27.4, z: 29.8, kind: 'palm', h: 6.8 },
    { x: 31.8, z: 29.8, kind: 'ficus' },
    { x: 34.0, z: 43.2, kind: 'palm', h: 6.4 },
  ];
  for (const t of trees) {
    const tr = t.kind === 'palm' ? makePalmTree(rng, t.h ?? 6.4) : makeGardenTree(rng, t.kind);
    tr.position.set(t.x, baseY + 0.22, t.z);
    tr.rotation.y = rng() * Math.PI * 2;
    g.add(tr);
    circles.push({ x: t.x, z: t.z, r: 0.45 });
  }

  // 8. Historic Lava-Plinth & Wrought-Iron Perimeter Recinzione with 4 Open Gateways
  const northZ = gp.minZ + 0.22; // 21.97 (along south side of Via Cardinale Dusmet!)
  const southZ = gp.maxZ - 0.2;  // 45.0 (along north edge of Piazza Alcalà!)
  // North boundary (along Via Cardinale Dusmet, wide monumental entrance at x: 18.4 .. 22.8 aligned with Porta Uzeda & central Archi della Marina arch!)
  addGiardinoFenceRun(g, 2.4, northZ, gp.gateMinX, northZ, baseY, colliders);
  addGiardinoFenceRun(g, gp.gateMaxX, northZ, 36.0, northZ, baseY, colliders);
  // South boundary (along Piazza Alcalà, wide south gate at x: 18.4 .. 22.8 + open passage to Chiosco at 28.4 .. 32.4)
  addGiardinoFenceRun(g, 2.4, southZ, gp.gateMinX, southZ, baseY, colliders);
  addGiardinoFenceRun(g, gp.gateMaxX, southZ, 28.0, southZ, baseY, colliders);
  addGiardinoFenceRun(g, 32.6, southZ, 36.0, southZ, baseY, colliders);
  // West boundary (along Via Porticello, wide west gate at z: 32.2 .. 35.8 straight onto Ponticello sull'Amenano!)
  addGiardinoFenceRun(g, 2.4, northZ, 2.4, 32.1, baseY, colliders);
  addGiardinoFenceRun(g, 2.4, 35.9, 2.4, southZ, baseY, colliders);
  // East boundary (wide east gate at z: 32.2 .. 35.8)
  addGiardinoFenceRun(g, 36.0, northZ, 36.0, 32.1, baseY, colliders);
  addGiardinoFenceRun(g, 36.0, 35.9, 36.0, southZ, baseY, colliders);

  // Monumental North Entrance Gate from Via Cardinale Dusmet ("GIARDINO PACINI", x: 18.4 .. 22.8, z = 21.97)
  const gateCX = (gp.gateMinX + gp.gateMaxX) / 2; // 20.6
  for (const gx of [gp.gateMinX, gp.gateMaxX]) {
    pBox(g, M.lavaTex, 0.88, 0.85, 0.88, gx, baseY, northZ);
    pBox(g, M.limeTex, 0.78, 2.65, 0.78, gx, baseY + 0.85, northZ);
    pBox(g, M.lime, 0.98, 0.22, 0.98, gx, baseY + 3.5, northZ);
    pCyl(g, M.marble, 0.28, 0.16, 0.36, gx, baseY + 3.72, northZ, 12);
    g.add(mesh(new THREE.SphereGeometry(0.24, 10, 8), M.marble, gx, baseY + 4.18, northZ));
  }
  const archSpan = (gp.gateMaxX - gp.gateMinX) / 2;
  g.add(mesh(new THREE.TorusGeometry(archSpan, 0.065, 6, 24, Math.PI), M.iron, gateCX, baseY + 3.45, northZ));
  const gpSign = makeSignPlaqueMat('GIARDINO PACINI', '#1f3626', '#f2e4bd');
  pBox(g, gpSign, 2.75, 0.5, 0.12, gateCX, baseY + 3.58, northZ);
  // Ajar wrought-iron double gate leaves swung open inward (toward Archi della Marina!)
  const gateLeafMat = gardenFenceMat();
  for (const [lx, rot] of [[gp.gateMinX + 0.78, -0.95], [gp.gateMaxX - 0.78, 0.95]] as [number, number][]) {
    const leaf = mesh(new THREE.PlaneGeometry(1.55, 2.35), gateLeafMat, lx, baseY + 1.24, northZ + 0.58);
    leaf.rotation.y = rot;
    leaf.castShadow = false;
    g.add(leaf);
  }

  // South Gate Pillars leading directly out into Piazza Alcalà
  for (const gx of [gp.gateMinX, gp.gateMaxX]) {
    pBox(g, M.lavaTex, 0.76, 0.7, 0.76, gx, baseY, southZ);
    pBox(g, M.limeTex, 0.66, 2.25, 0.66, gx, baseY + 0.7, southZ);
    pBox(g, M.lime, 0.84, 0.18, 0.84, gx, baseY + 2.95, southZ);
    g.add(mesh(new THREE.SphereGeometry(0.2, 8, 6), M.marble, gx, baseY + 3.3, southZ));
  }

  // 9. Park Benches & Garden Lanterns around the circular esplanade, Amenano banks & Chiosco
  const benches: [number, number, number][] = [
    [16.2, 34.0, Math.PI / 2],
    [25.0, 34.0, -Math.PI / 2],
    [17.6, 30.8, 0.7],
    [23.6, 30.8, -0.7],
    [17.6, 37.2, Math.PI - 0.7],
    [24.6, 39.2, Math.PI / 2],
    [26.5, 34.8, 0],
    [34.2, 34.8, -Math.PI / 2],
  ];
  for (const [bx, bz, rot] of benches) {
    const bench = makeParkBench();
    bench.position.set(bx, baseY, bz);
    bench.rotation.y = rot;
    g.add(bench);
  }
  for (const [lx, lz] of [
    [12.2, 31.2],
    [12.2, 36.8],
    [17.4, 28.4],
    [23.8, 28.4],
    [17.4, 42.6],
    [24.4, 42.6],
    [34.6, 37.2],
  ] as [number, number][]) {
    const lamp = makeDuomoLamp();
    lamp.position.set(lx, baseY, lz);
    lamp.scale.setScalar(0.84);
    g.add(lamp);
    circles.push({ x: lx, z: lz, r: 0.36 });
  }

  staticGroup.add(g);
}

function buildViaDusmetAndArchiMarina(
  staticGroup: THREE.Group,
  colliders: LayoutAABB[],
  circles: LayoutCircle[]
) {
  const M = mats();
  const vd = DUOMO_PLACEMENTS.viaDusmet;
  const am = DUOMO_PLACEMENTS.archiMarina;
  const brickMat = makeBrickMat();
  const g = new THREE.Group();

  // 1. Continuous volcanic basalt paving for Via Cardinale Giuseppe Benedetto Dusmet (x: -100 .. 115, z: 14.25 .. 21.75)
  const dusmetBasaltMat = cachedMat(
    'de_dusmet_basalt',
    () => new THREE.MeshStandardMaterial({ color: 0xffffff, map: makeDuomoPavingTexture(), roughness: 0.91 })
  );
  const dusmetW = vd.maxX - vd.minX;
  const dusmetCX = (vd.minX + vd.maxX) / 2;
  const roadPlane = new THREE.Mesh(new THREE.PlaneGeometry(dusmetW, vd.w), dusmetBasaltMat);
  roadPlane.rotation.x = -Math.PI / 2;
  roadPlane.position.set(dusmetCX, 0.045, vd.centerZ);
  roadPlane.receiveShadow = true;
  g.add(roadPlane);

  // Pale limestone pedestrian promenade curbs along north & south edges of Via Cardinale Dusmet
  for (const cz of [14.42, 21.58]) {
    const strip = mesh(new THREE.BoxGeometry(108, 0.04, 0.34), M.lime, 12.0, 0.055, cz);
    strip.castShadow = false;
    g.add(strip);
  }
  // Cut-lava pedestrian bollards along north edge (skipping Pescheria, Porta Uzeda descent & east alleys)
  const bollardXs = [-32, -28, -24, 5.5, 8.5, 11.5, 14.5, 28.5, 31.5, 34.5, 42.5, 46.5];
  for (const bx of bollardXs) {
    pCyl(g, M.lavaTex, 0.13, 0.16, 0.72, bx, 0.045, 14.52, 8);
    g.add(mesh(new THREE.SphereGeometry(0.13, 8, 6), M.lime, bx, 0.8, 14.52));
  }

  // Historic 5-globe cast-iron streetlamps lining both sides of Via Cardinale Dusmet
  for (const lx of [-20.5, -1.5, 6.2, 17.8, 27.6, 36.4, 48.0]) {
    const lampN = makeDuomoLamp();
    lampN.position.set(lx, 0.045, 14.58);
    lampN.scale.setScalar(0.92);
    g.add(lampN);
    circles.push({ x: lx, z: 14.58, r: 0.38 });
  }
  for (const lx of [4.2, 16.4, 24.8, 34.4]) {
    const lampS = makeDuomoLamp();
    lampS.position.set(lx, 0.045, 21.38);
    lampS.scale.setScalar(0.9);
    g.add(lampS);
    circles.push({ x: lx, z: 21.38, r: 0.38 });
  }

  staticGroup.add(g);
  return;
  // Legacy misplaced Archi della Marina retired — rendered on real 1:1 coordinates in sectors/giardinoPacini.ts
  const archR = (am.pitch - am.pierW) / 2; // 4.2 m clear arch radius (8.4 m clear width!)
  const spandrelTopY = am.springH + archR + 0.82; // 9.52 m
  const totalStartX = am.firstPierX - am.pierW / 2;
  const totalEndX = am.firstPierX + (am.pierCount - 1) * am.pitch + am.pierW / 2;
  const totalLen = totalEndX - totalStartX;
  const totalCX = (totalStartX + totalEndX) / 2;

  // Massive Etna lava-stone vertical piers (ONLY the piers receive colliders so every arch is 100% passable!)
  for (let k = 0; k < am.pierCount; k++) {
    const px = am.firstPierX + k * am.pitch;
    pBox(g, M.lavaTex, am.pierW + 0.32, 0.72, am.depth + 0.34, px, 0.06, am.z);
    pBox(g, M.lavaTex, am.pierW, am.springH - 0.72 - 0.34, am.depth, px, 0.78, am.z);
    pBox(g, M.lime, am.pierW + 0.36, 0.36, am.depth + 0.36, px, am.springH - 0.34, am.z);
    pBox(g, M.limeTex, 0.68, spandrelTopY - am.springH, am.depth + 0.16, px, am.springH, am.z);
    colliders.push({
      minX: px - am.pierW / 2 - 0.04,
      maxX: px + am.pierW / 2 + 0.04,
      minZ: am.z - am.depth / 2 - 0.02,
      maxZ: am.z + am.depth / 2 + 0.02,
    });
  }

  // Reusable ExtrudeGeometry red-brick spandrel bay with genuine passable semicircular arch cutout
  const bayHalfW = am.pitch / 2;
  const bayH = spandrelTopY - am.springH;
  const spandrelShape = new THREE.Shape();
  spandrelShape.moveTo(-bayHalfW, 0);
  spandrelShape.lineTo(-archR, 0);
  spandrelShape.absarc(0, 0, archR, Math.PI, 0, true);
  spandrelShape.lineTo(bayHalfW, 0);
  spandrelShape.lineTo(bayHalfW, bayH);
  spandrelShape.lineTo(-bayHalfW, bayH);
  spandrelShape.closePath();
  const spandrelGeo = new THREE.ExtrudeGeometry(spandrelShape, {
    depth: am.depth,
    bevelEnabled: false,
    curveSegments: 24,
  });
  spandrelGeo.translate(0, 0, -am.depth / 2);
  const uv = spandrelGeo.attributes.uv;
  if (uv) {
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) / 3.2, uv.getY(i) / 3.2);
    }
    uv.needsUpdate = true;
  }

  const nVoussoirs = 15;
  for (let k = 0; k < am.pierCount - 1; k++) {
    const ax = am.firstPierX + (k + 0.5) * am.pitch;
    g.add(mesh(spandrelGeo, brickMat, ax, am.springH, am.z));
    for (let v = 0; v < nVoussoirs; v++) {
      const phi = (Math.PI * (v + 0.5)) / nVoussoirs;
      const isKey = v === 7;
      const rr = archR + 0.28;
      const vx = ax + Math.cos(phi) * rr;
      const vy = am.springH + Math.sin(phi) * rr;
      const vs = mesh(
        new THREE.BoxGeometry(isKey ? 0.62 : 0.44, isKey ? 0.86 : 0.56, am.depth + 0.18),
        isKey || v % 2 === 0 ? M.limeTex : brickMat,
        vx,
        vy,
        am.z
      );
      vs.rotation.z = phi - Math.PI / 2;
      g.add(vs);
    }
  }

  // Projecting limestone cornice, red-brick parapet walls & railway tracks along viaduct deck
  pBox(g, M.lime, totalLen + 0.6, 0.36, am.depth + 0.56, totalCX, spandrelTopY, am.z);
  const deckY = spandrelTopY + 0.36;
  for (const sz of [-1, 1]) {
    const pz = am.z + sz * (am.depth / 2 + 0.04);
    pBox(g, brickMat, totalLen + 0.3, 0.78, 0.24, totalCX, deckY, pz);
    pBox(g, M.lime, totalLen + 0.4, 0.14, 0.32, totalCX, deckY + 0.78, pz);
  }
  pBox(g, M.lava, totalLen, 0.18, am.depth - 0.3, totalCX, deckY, am.z).castShadow = false;
  const railMat = solidMat(0x525862, 0.36, 0.78);
  for (const rz of [am.z - 0.38, am.z + 0.38]) {
    pBox(g, railMat, totalLen, 0.1, 0.08, totalCX, deckY + 0.24, rz).castShadow = false;
  }
  for (let sx = totalStartX + 1.0; sx <= totalEndX - 1.0; sx += 1.6) {
    pBox(g, M.bark, 0.24, 0.08, 1.32, sx, deckY + 0.17, am.z).castShadow = false;
  }

  staticGroup.add(g);
}

function buildPiazzaAlcalaEnsemble(
  staticGroup: THREE.Group,
  colliders: LayoutAABB[],
  circles: LayoutCircle[]
) {
  const M = mats();
  const pa = DUOMO_PLACEMENTS.piazzaAlcala;
  const baseY = 0.06;
  const rng = mulberry32(1992);
  const g = new THREE.Group();

  // 1. Continuous basalt & limestone paving for Piazza Alcalà / Piazza Paolo Borsellino (x: 2.2 .. 36.2, z: 45.2 .. 68.5)
  const plazaMat = cachedMat(
    'de_alcala_paving',
    () => new THREE.MeshStandardMaterial({ color: 0xffffff, map: makeDuomoPavingTexture(), roughness: 0.9 })
  );
  const pw = pa.maxX - pa.minX;
  const pd = pa.maxZ - pa.minZ;
  const pcx = (pa.minX + pa.maxX) / 2;
  const pcz = (pa.minZ + pa.maxZ) / 2;
  const floor = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.08, pd), plazaMat);
  floor.position.set(pcx, baseY - 0.04, pcz);
  floor.receiveShadow = true;
  floor.castShadow = false;
  g.add(floor);

  // Curved ring roadway markings & inlaid limestone plaza border around Piazza Alcalà roundabout
  const outerRing = mesh(new THREE.CylinderGeometry(8.6, 8.6, 0.024, 40), M.lava, pa.fountainX, baseY + 0.012, pa.fountainZ);
  outerRing.castShadow = false;
  g.add(outerRing);
  const curbRing = mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.06, 36), M.lime, pa.fountainX, baseY + 0.03, pa.fountainZ);
  curbRing.castShadow = false;
  g.add(curbRing);

  // 2. Iconic Circular Fountain Roundabout of Piazza Alcalà (matches blue round fountain on Google Maps!)
  const fGroup = new THREE.Group();
  fGroup.position.set(pa.fountainX, baseY + 0.05, pa.fountainZ);
  pCyl(fGroup, M.lavaTex, 3.65, 3.85, 0.42, 0, 0, 0, 32);
  pCyl(fGroup, M.marble, 3.42, 3.52, 0.56, 0, 0.2, 0, 32);
  const pool = mesh(new THREE.CylinderGeometry(3.05, 3.05, 0.1, 32), M.water, 0, 0.68, 0);
  pool.castShadow = false;
  fGroup.add(pool);
  // Central two-tier marble & lava fountain bowl + rising water plume
  pCyl(fGroup, M.lavaTex, 0.65, 0.85, 1.05, 0, 0.62, 0, 16);
  const bowl = makeBasin(1.65, 1.45, 0.45, 0.18, true, 24);
  bowl.position.set(0, 1.45, 0);
  fGroup.add(bowl);
  pCyl(fGroup, M.marble, 0.24, 0.34, 0.72, 0, 1.82, 0, 12);
  const plume = mesh(new THREE.CylinderGeometry(0.18, 0.08, 1.15, 10), M.sheet, 0, 3.05, 0);
  plume.castShadow = false;
  fGroup.add(plume);
  g.add(fGroup);
  circles.push({ x: pa.fountainX, z: pa.fountainZ, r: pa.fountainR + 0.25 });

  // 3. Piazza Alcalà / Paolo Borsellino Historic Transit Shelters along West Promenade (x = 7.6)
  const shelterRoofMat = solidMat(0x283542, 0.55, 0.35);
  for (const sz of [51.5, 61.5]) {
    pBox(g, M.lime, 3.2, 0.16, 6.2, 7.6, baseY, sz).castShadow = false;
    for (const dz of [-2.4, 0, 2.4]) {
      pCyl(g, M.iron, 0.07, 0.08, 2.9, 6.4, baseY + 0.16, sz + dz, 8);
    }
    pBox(g, shelterRoofMat, 3.0, 0.16, 6.0, 7.6, baseY + 3.06, sz);
    const bench = makeParkBench();
    bench.position.set(7.2, baseY + 0.16, sz);
    bench.rotation.y = Math.PI / 2;
    g.add(bench);
    colliders.push({ minX: 6.1, maxX: 7.5, minZ: sz - 2.6, maxZ: sz + 2.6 });
  }

  // 4. "PIAZZA ALCALÀ" Historic Limestone Plaque Stele near south entrance of Giardino Pacini
  pBox(g, M.lavaTex, 1.65, 0.32, 0.72, 15.2, baseY, 47.2);
  pBox(g, M.limeTex, 1.45, 1.45, 0.45, 15.2, baseY + 0.32, 47.2);
  pBox(g, M.lime, 1.62, 0.18, 0.58, 15.2, baseY + 1.77, 47.2);
  const alcSign = makeSignPlaqueMat('PIAZZA ALCALÀ', '#222b36', '#f2e5c6');
  pBox(g, alcSign, 1.32, 0.42, 0.06, 15.2, baseY + 0.92, 47.46);
  pBox(g, alcSign, 1.32, 0.42, 0.06, 15.2, baseY + 0.92, 46.94);
  circles.push({ x: 15.2, z: 47.2, r: 0.95 });

  // 5. Mediterranean Canary Palms, Benches & 5-Globe Streetlamps framing Piazza Alcalà
  for (const [px, pz] of [
    [11.8, 47.4],
    [33.8, 48.2],
    [33.8, 65.8],
    [11.8, 65.8],
  ] as [number, number][]) {
    pBox(g, M.lime, 2.0, 0.24, 2.0, px, baseY, pz).castShadow = false;
    pBox(g, M.grass, 1.65, 0.26, 1.65, px, baseY, pz).castShadow = false;
    const palm = makePalmTree(rng, 6.2);
    palm.position.set(px, baseY + 0.24, pz);
    palm.rotation.y = rng() * Math.PI * 2;
    g.add(palm);
    circles.push({ x: px, z: pz, r: 0.55 });
  }
  for (const [lx, lz] of [
    [12.5, 53.0],
    [12.5, 62.0],
    [34.2, 53.0],
    [34.2, 62.0],
  ] as [number, number][]) {
    const lamp = makeDuomoLamp();
    lamp.position.set(lx, baseY, lz);
    lamp.scale.setScalar(0.92);
    g.add(lamp);
    circles.push({ x: lx, z: lz, r: 0.38 });
  }

  staticGroup.add(g);
}

/* ═══════════════════════════════════════════════════════════════════════════
 * Piazza Università: Palazzo dell'Università, Palazzo San Giuliano,
 * 4 Bronze 1957 Lampioni & Inlaid Basalt Coat of Arms
 * ═══════════════════════════════════════════════════════════════════════════ */

function makeUniversitaLampione(): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  // Stepped dark lava-stone plinth
  pBox(g, M.lavaTex, 1.9, 0.45, 1.9, 0, 0, 0);
  pBox(g, M.lime, 1.45, 0.35, 1.45, 0, 0.45, 0);
  pBox(g, M.lava, 1.2, 0.85, 1.2, 0, 0.8, 0);
  // Bronze pedestal with sculpted legend silhouette figures
  pCyl(g, M.bronze, 0.46, 0.56, 0.9, 0, 1.65, 0, 10);
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI * 2) / 3;
    const fig = makeSaint(1.05, M.bronze, k === 0 ? 1 : 0);
    fig.position.set(Math.sin(a) * 0.42, 1.65, Math.cos(a) * 0.42);
    fig.rotation.y = a;
    g.add(fig);
  }
  // Fluted bronze shaft + 4 candelabra arms + frosted glowing globes
  pCyl(g, M.bronze, 0.16, 0.24, 3.1, 0, 2.55, 0, 10);
  pCyl(g, M.bronze, 0.3, 0.2, 0.32, 0, 5.65, 0, 10);
  for (const [ax, az] of [[0.58, 0], [-0.58, 0], [0, 0.58], [0, -0.58]]) {
    const arm = mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.62, 6), M.bronze, ax / 2, 5.95, az / 2);
    arm.rotation.z = az === 0 ? Math.PI / 2 : 0;
    arm.rotation.x = az === 0 ? 0 : Math.PI / 2;
    g.add(arm);
    const globe = mesh(new THREE.SphereGeometry(0.24, 12, 10), M.lampGlass, ax, 6.18, az);
    globe.castShadow = false;
    g.add(globe);
  }
  const crown = mesh(new THREE.SphereGeometry(0.28, 12, 10), M.lampGlass, 0, 6.45, 0);
  crown.castShadow = false;
  g.add(crown);
  return g;
}

function makePalazzoUniversita(customW?: number, customD?: number): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  const W = customW ?? DUOMO_PLACEMENTS.palazzoUniversita.w;
  const D = customD ?? DUOMO_PLACEMENTS.palazzoUniversita.d;
  const T = 9.0;
  const H1 = 5.4;
  const H2 = 5.2;
  const H3 = 3.8;
  const top = H1 + H2 + H3; // 14.4 m

  // Courtyard paving + internal colonnaded loggia pillars
  const yard = mesh(new THREE.BoxGeometry(W - T * 2 + 1.0, 0.1, D - T * 2 + 1.0), M.lavaTex, 0, 0.05, 0);
  yard.castShadow = false;
  g.add(yard);

  const wings: [number, number, number, number][] = [
    [0, -(D - T) / 2, W, T],
    [0, (D - T) / 2, W, T],
    [-(W - T) / 2, 0, T, D - 2 * T],
    [(W - T) / 2, 0, T, D - 2 * T],
  ];
  for (const [wx, wz, ww, wd] of wings) {
    pBox(g, M.lavaTex, ww, H1, wd, wx, 0, wz);
    pBox(g, M.limeTex, ww, H2 + H3, wd, wx, H1, wz);
    pBox(g, M.lime, ww + 0.5, 0.35, wd + 0.5, wx, H1 - 0.18, wz);
    pBox(g, M.lime, ww + 0.45, 0.3, wd + 0.45, wx, H1 + H2 - 0.15, wz);
    pBox(g, M.lime, ww + 0.9, 0.6, wd + 0.9, wx, top - 0.6, wz);
  }
  // Courtyard Tuscan colonnade dynamically matching courtyard width
  const colHalfX = W * 0.5 - T - 1.2;
  for (const cz of [-14, -9, -4, 4, 9, 14]) {
    for (const cx of [-colHalfX, colHalfX]) addColumn(g, cx, 0, cz, 4.8, 0.34, M.marble, M.lime);
  }

  // East Facade facing Piazza Università (+x)
  const ef = onWall(g, W / 2, 0, 0, Math.PI / 2);
  const bayHalfD = D * 0.5 - 4.0;
  const nPerSide = Math.max(4, Math.round((bayHalfD - 8.0) / 4.4) + 1);
  for (const side of [-1, 1]) {
    for (let i = 0; i < nPerSide; i++) {
      const x = side * (8.0 + (i / Math.max(1, nPerSide - 1)) * (bayHalfD - 8.0));
      addWindow(ef, x, 1.4, 0, 1.35, 2.9, { ped: 'none' });
      addWindow(ef, x, H1 + 0.95, 0, 1.4, 3.1, { ped: Math.abs(x) < 14 ? 'tri' : 'seg', sill: false });
      addBalcony(ef, x, H1 + 0.65, 0, 2.25, 0.78);
      addWindow(ef, x, H1 + H2 + 0.75, 0, 1.15, 2.2, { ped: 'none' });
    }
  }
  // Grand 3-bay central portico & ceremonial balcony
  for (const bx of [-3.2, 0, 3.2]) {
    pBox(ef, M.door, 2.2, 4.1, 0.25, bx, 0, 0.05);
    ef.add(mesh(new THREE.CircleGeometry(1.1, 18, 0, Math.PI), M.door, bx, 4.1, 0.18));
    addWindow(ef, bx, H1 + 1.1, 0, 1.5, 3.2, { ped: bx === 0 ? 'seg' : 'tri', sill: false });
  }
  for (const cx of [-4.6, -1.6, 1.6, 4.6]) addColumn(ef, cx, 0, 0.7, 4.9, 0.38, M.marble, M.lime);
  addBalcony(ef, 0, 5.1, 0, 9.8, 1.5);
  addCoatOfArms(ef, 0, H1 + H2 + 1.4, 0.18, 1.8);
  balustradeRun(ef, M.lime, -D / 2 - 0.1, 0.5, D / 2 + 0.1, 0.5, top, 1.05);
  for (const ux of [-D * 0.46, -D * 0.23, 0, D * 0.23, D * 0.46]) {
    pBox(ef, M.lime, 0.5, 0.7, 0.5, ux, top + 0.9, 0.5);
    g.add(mesh(new THREE.SphereGeometry(0.28, 10, 8), M.marble, W / 2 + 0.5, top + 1.8, -ux));
  }

  // Dress North (Via La Piana) & South (Via Roccaforte) side wings
  const nW = Math.max(6, Math.round((W - 6.0) / 4.8));
  for (const sz of [-1, 1]) {
    const face = onWall(g, 0, 0, sz * (D / 2), sz > 0 ? 0 : Math.PI);
    for (let i = 0; i < nW; i++) {
      const bx = -(W * 0.5 - 3.6) + (i / Math.max(1, nW - 1)) * (W - 7.2);
      addWindow(face, bx, 1.4, 0, 1.3, 2.7, { ped: 'none' });
      addWindow(face, bx, H1 + 0.95, 0, 1.35, 3.0, { ped: i % 2 === 0 ? 'tri' : 'seg', sill: false });
      addBalcony(face, bx, H1 + 0.65, 0, 2.1, 0.7);
      addWindow(face, bx, H1 + H2 + 0.75, 0, 1.1, 2.1, { ped: 'none' });
    }
  }

  return g;
}

function makePalazzoSanGiuliano(customW?: number, customD?: number): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  const W = customW ?? DUOMO_PLACEMENTS.palazzoSanGiuliano.w;
  const D = customD ?? DUOMO_PLACEMENTS.palazzoSanGiuliano.d;
  const T = 8.8;
  const H1 = 5.4;
  const H2 = 5.2;
  const H3 = 4.0;
  const top = H1 + H2 + H3;

  const yard = mesh(new THREE.BoxGeometry(W - T * 2 + 1.0, 0.1, D - T * 2 + 1.0), M.lavaTex, 0, 0.05, 0);
  yard.castShadow = false;
  g.add(yard);

  const wings: [number, number, number, number][] = [
    [0, -(D - T) / 2, W, T],
    [0, (D - T) / 2, W, T],
    [-(W - T) / 2, 0, T, D - 2 * T],
    [(W - T) / 2, 0, T, D - 2 * T],
  ];
  for (const [wx, wz, ww, wd] of wings) {
    pBox(g, M.lavaTex, ww, H1, wd, wx, 0, wz);
    pBox(g, M.plasterTerra, ww, H2 + H3, wd, wx, H1, wz);
    pBox(g, M.lime, ww + 0.5, 0.35, wd + 0.5, wx, H1 - 0.18, wz);
    pBox(g, M.lime, ww + 0.45, 0.3, wd + 0.45, wx, H1 + H2 - 0.15, wz);
    pBox(g, M.lime, ww + 0.9, 0.65, wd + 0.9, wx, top - 0.65, wz);
  }

  // West Facade facing Piazza Università (-x) — dynamically spaced across D
  const wf = onWall(g, -W / 2, 0, 0, -Math.PI / 2);
  const bayHalfD = D * 0.5 - 4.0;
  const nPerSide = Math.max(4, Math.round((bayHalfD - 8.0) / 4.4) + 1);
  for (const side of [-1, 1]) {
    for (let i = 0; i < nPerSide; i++) {
      const x = side * (8.0 + (i / Math.max(1, nPerSide - 1)) * (bayHalfD - 8.0));
      pBox(wf, M.lava, 0.55, H1, 0.25, x - 1.4, 0, 0.04);
      addWindow(wf, x, 1.4, 0, 1.35, 2.8, { ped: 'none', frame: M.marble });
      addWindow(wf, x, H1 + 1.0, 0, 1.4, 3.1, { ped: Math.abs(x) < 14 ? 'seg' : 'tri', sill: false, frame: M.marble });
      addBalcony(wf, x, H1 + 0.68, 0, 2.25, 0.78);
      addWindow(wf, x, H1 + H2 + 0.75, 0, 1.15, 2.2, { ped: 'none', frame: M.marble });
    }
  }
  for (const sx of [-1, 1]) addColumn(wf, sx * 2.2, 0, 0.6, 4.7, 0.38, M.marble, M.lime);
  pBox(wf, M.door, 2.7, 3.8, 0.25, 0, 0, 0.05);
  wf.add(mesh(new THREE.CircleGeometry(1.35, 20, 0, Math.PI), M.door, 0, 3.8, 0.18));
  addBalcony(wf, 0, 5.1, 0, 7.2, 1.4);
  for (const bx of [-2.1, 0, 2.1]) {
    addWindow(wf, bx, H1 + 1.1, 0, 1.35, 3.1, { ped: bx === 0 ? 'seg' : 'none', sill: false, frame: M.marble });
  }
  addCoatOfArms(wf, 0, H1 + H2 + 1.35, 0.18, 1.75);
  balustradeRun(wf, M.lime, -D / 2 - 0.1, 0.5, D / 2 + 0.1, 0.5, top, 1.05);

  // Dress North (Via Euplio Reina) & South (Via Mons. Zito) side wings
  const nW = Math.max(6, Math.round((W - 6.0) / 4.8));
  for (const sz of [-1, 1]) {
    const face = onWall(g, 0, 0, sz * (D / 2), sz > 0 ? 0 : Math.PI);
    for (let i = 0; i < nW; i++) {
      const bx = -(W * 0.5 - 3.6) + (i / Math.max(1, nW - 1)) * (W - 7.2);
      addWindow(face, bx, 1.4, 0, 1.3, 2.7, { ped: 'none', frame: M.marble });
      addWindow(face, bx, H1 + 1.0, 0, 1.35, 3.0, { ped: i % 2 === 0 ? 'seg' : 'tri', sill: false, frame: M.marble });
      addBalcony(face, bx, H1 + 0.68, 0, 2.1, 0.7);
      addWindow(face, bx, H1 + H2 + 0.75, 0, 1.1, 2.1, { ped: 'none', frame: M.marble });
    }
  }

  return g;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * Historic Via Etnea Palazzo Blocks (Arcades, Shop Awnings, Balconies)
 * ═══════════════════════════════════════════════════════════════════════════ */

function makeViaEtneaPalazzoBlock(
  w: number,
  d: number,
  seed: number,
  plasterMat: THREE.MeshStandardMaterial,
  withCollegiataFacade = false
): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  const rng = mulberry32(seed);
  const H1 = 5.0;
  const H2 = 4.8;
  const H3 = 4.2;
  const top = H1 + H2 + H3; // 14.0 m

  pBox(g, M.lavaTex, w, H1, d, 0, 0, 0);
  pBox(g, plasterMat, w, H2 + H3, d, 0, H1, 0);
  pBox(g, M.lime, w + 0.45, 0.32, d + 0.45, 0, H1 - 0.16, 0);
  pBox(g, M.lime, w + 0.4, 0.28, d + 0.4, 0, H1 + H2 - 0.14, 0);
  pBox(g, M.lime, w + 0.8, 0.55, d + 0.8, 0, top - 0.55, 0);
  pBox(g, M.terracotta, w - 0.4, 0.35, d - 0.4, 0, top, 0);

  const dressWall = (face: THREE.Group, len: number, addShops: boolean) => {
    const nBays = Math.max(2, Math.floor((len - 3.0) / 4.2));
    const step = (len - 3.6) / Math.max(1, nBays - 1);
    const start = -(len - 3.6) / 2;
    for (let i = 0; i < nBays; i++) {
      const bx = nBays === 1 ? 0 : start + i * step;
      if (addShops) {
        // Ground-floor shop portal + warm lit display glass + café awning
        pBox(face, M.lime, 2.5, 4.0, 0.22, bx, 0, 0.04);
        pBox(face, M.shopGlass, 2.0, 3.2, 0.14, bx, 0.2, 0.12);
        if (i % 2 === 0 || rng() < 0.65) {
          const aw = awningMat(i % 2 === 0 ? '#a8342b' : '#254e7c', '#f2ece0');
          const canopy = mesh(new THREE.PlaneGeometry(2.6, 1.45), aw, bx, 3.65, 0.72);
          canopy.rotation.x = -Math.PI / 2 + 0.34;
          canopy.castShadow = false;
          face.add(canopy);
        }
      } else {
        addWindow(face, bx, 1.35, 0, 1.25, 2.6, { ped: 'none' });
      }
      addWindow(face, bx, H1 + 0.9, 0, 1.35, 2.9, { ped: i % 2 === 0 ? 'tri' : 'seg', sill: false });
      addBalcony(face, bx, H1 + 0.62, 0, 2.15, 0.72);
      addWindow(face, bx, H1 + H2 + 0.7, 0, 1.1, 2.1, { ped: 'none' });
    }
    balustradeRun(face, M.lime, -len / 2 + 0.3, 0.35, len / 2 - 0.3, 0.35, top, 0.95);
  };

  // Dress all 4 street-facing elevations so intersections look rich from every approach
  dressWall(onWall(g, 0, 0, d / 2, 0), w, true);
  dressWall(onWall(g, 0, 0, -d / 2, Math.PI), w, false);
  dressWall(onWall(g, -w / 2, 0, 0, -Math.PI / 2), d, true);
  dressWall(onWall(g, w / 2, 0, 0, Math.PI / 2), d, true);

  if (withCollegiataFacade) {
    // Basilica della Collegiata (concave Vaccarini Baroque church front facing +x toward Via Etnea!)
    const cf = onWall(g, w / 2 + 0.15, 0, 0, Math.PI / 2);
    pBox(cf, M.limeTex, d - 1.5, 16.5, 1.2, 0, 0, 0.5);
    for (const cx of [-4.2, -1.8, 1.8, 4.2]) addColumn(cf, cx, 0, 1.15, 6.8, 0.42, M.marble, M.lime);
    pBox(cf, M.cathedralPortal, 2.4, 4.5, 0.25, 0, 0, 1.1);
    addWindow(cf, 0, 9.6, 1.1, 1.8, 3.0, { ped: 'seg', sill: false });
    pBox(cf, M.lime, d - 1.0, 0.55, 1.5, 0, 16.5, 0.7);
    triPrism(cf, M.lime, 10.5, 2.4, 1.2, 0, 17.05, 0.7);
  }

  return g;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * Generic Street Lamp & Bench Helpers (for Piazza Duomo)
 * ═══════════════════════════════════════════════════════════════════════════ */

function makeDuomoLamp(): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  const pewter = solidMat(0x5a6068, 0.48, 0.55);
  pCyl(g, pewter, 0.3, 0.4, 0.72, 0, 0, 0, 10);
  pCyl(g, pewter, 0.11, 0.17, 5.0, 0, 0.72, 0, 10);
  pCyl(g, pewter, 0.2, 0.2, 0.16, 0, 2.9, 0, 10);
  pCyl(g, pewter, 0.22, 0.13, 0.36, 0, 5.72, 0, 10);
  for (const [ax, az] of [[0.64, 0], [-0.64, 0], [0, 0.64], [0, -0.64]]) {
    const arm = mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.68, 5), pewter, ax / 2, 6.08, az / 2);
    arm.castShadow = false;
    arm.rotation.z = az === 0 ? Math.PI / 2 - (ax > 0 ? 0.18 : -0.18) : 0;
    arm.rotation.x = az === 0 ? 0 : Math.PI / 2 + (az > 0 ? 0.18 : -0.18);
    g.add(arm);
    const globe = mesh(new THREE.SphereGeometry(0.21, 12, 10), M.lampGlass, ax, 6.26, az);
    globe.castShadow = false;
    g.add(globe);
  }
  const topGlobe = mesh(new THREE.SphereGeometry(0.24, 12, 10), M.lampGlass, 0, 6.62, 0);
  topGlobe.castShadow = false;
  g.add(topGlobe);
  pCyl(g, pewter, 0.02, 0.05, 0.48, 0, 6.84, 0, 6).castShadow = false;
  return g;
}

function makeStoneBench(): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  const seat = mesh(new RoundedBoxGeometry(2.4, 0.18, 0.68, 2, 0.07), M.lime, 0, 0.52, 0);
  g.add(seat);
  for (const sx of [-0.9, 0.9]) pBox(g, M.lava, 0.22, 0.44, 0.56, sx, 0, 0);
  return g;
}

function makeFishStall(variant = 0): THREE.Group {
  const g = new THREE.Group();
  const M = mats();
  const wood = solidMat(0x8a6547, 0.8);
  pBox(g, M.lava, 2.4, 0.85, 1.0, 0, 0, 0);
  pBox(g, M.marble, 2.7, 0.1, 1.2, 0, 0.85, 0.05);
  pBox(g, solidMat(0xcfd6da, 0.3, 0.6), 2.3, 0.06, 0.85, 0, 0.95, 0.05).castShadow = false;
  pBox(g, solidMat(0xf3f6f8, 0.9), 2.15, 0.08, 0.75, 0, 1.0, 0.05).castShadow = false;
  const fishCols = [0xb9c8d2, 0x8aa6b8, 0xc98a7a, 0xa7b7c2];
  for (let i = 0; i < 7; i++) {
    const f = mesh(
      new THREE.SphereGeometry(0.2, 8, 6),
      solidMat(fishCols[(i + variant) % 4], 0.35, 0.3),
      -0.85 + i * 0.28,
      1.12,
      0.05 + (((i * 37 + variant * 11) % 5) - 2) * 0.08
    );
    f.scale.set(1.5, 0.45, 0.5);
    f.castShadow = false;
    g.add(f);
  }
  const aw = awningMat(variant % 2 ? '#c8302b' : '#2a5fa8', '#f3efe4');
  const awning = mesh(new THREE.PlaneGeometry(3.2, 2.0), aw, 0, 2.55, 0.05);
  awning.rotation.x = -Math.PI / 2 + 0.28;
  g.add(awning);
  pBox(g, aw, 3.2, 0.3, 0.04, 0, 2.05, 1.02);
  for (const [px, pz, ph] of [
    [-1.45, 0.78, 2.3],
    [1.45, 0.78, 2.3],
    [-1.45, -0.58, 2.6],
    [1.45, -0.58, 2.6],
  ] as [number, number, number][]) {
    pCyl(g, wood, 0.05, 0.05, ph, px, 0, pz, 6);
  }
  return g;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * Master Builder for Piazza del Duomo, Cathedral + Floretta, Via Vittorio
 * Emanuele II, Via Etnea & Piazza Università
 * ═══════════════════════════════════════════════════════════════════════════ */

export function buildDuomoAndEtneaEnsemble(
  staticGroup: THREE.Group,
  colliders: LayoutAABB[],
  circles: LayoutCircle[]
): void {
  const M = mats();

  // 1. Piazza del Duomo sunlit limestone & geometric dark volcanic basalt band paving
  const duomoPavingMat = cachedMat(
    'de_duomo_paving',
    () => new THREE.MeshStandardMaterial({ color: 0xffffff, map: makeDuomoPavingTexture(), roughness: 0.76 })
  );
  const plazaW = PLAZA.x1 - PLAZA.x0;
  const plazaD = PLAZA.z1 - PLAZA.z0;
  const plazaCX = (PLAZA.x0 + PLAZA.x1) / 2;
  const plazaCZ = (PLAZA.z0 + PLAZA.z1) / 2;
  const paving = new THREE.Mesh(new RoundedBoxGeometry(plazaW, PAVE_Y, plazaD, 2, 0.2), duomoPavingMat);
  paving.position.set(plazaCX, PAVE_Y / 2, plazaCZ);
  paving.receiveShadow = true;
  staticGroup.add(paving);

  // Limestone border courses framing enlarged Piazza del Duomo
  for (const [x, z, w, d] of [
    [plazaCX, PLAZA.z0 + 0.2, plazaW, 0.55],
    [plazaCX, PLAZA.z1 - 0.2, plazaW, 0.55],
    [PLAZA.x0 + 0.25, plazaCZ, 0.55, plazaD],
    [PLAZA.x1 - 0.25, plazaCZ, 0.55, plazaD],
  ] as [number, number, number, number][]) {
    const course = mesh(new THREE.BoxGeometry(w, 0.08, d), M.lime, x, PAVE_Y + 0.04, z);
    course.castShadow = false;
    staticGroup.add(course);
  }

  // West extension slab under Palazzo del Duomo Ovest & Via Garibaldi pedestrian promenade (flush with PLAZA.x0 = -44.0)
  const westSlab = new THREE.Mesh(new THREE.BoxGeometry(29.5, PAVE_Y, plazaD), duomoPavingMat);
  westSlab.position.set(-58.75, PAVE_Y / 2, plazaCZ);
  westSlab.receiveShadow = true;
  staticGroup.add(westSlab);

  // East extension slab under Cattedrale di Sant'Agata & Giardino della Floretta (flush with PLAZA.x1 = 30.0)
  const eastSlab = new THREE.Mesh(new THREE.BoxGeometry(63.0, PAVE_Y, plazaD), duomoPavingMat);
  eastSlab.position.set(61.5, PAVE_Y / 2, plazaCZ);
  eastSlab.receiveShadow = true;
  staticGroup.add(eastSlab);

  // Historic basalt roadway strip for Via Vittorio Emanuele II (continuous E-W north of Cathedral & Duomo)
  const veStrip = mesh(new THREE.PlaneGeometry(200, VE_STREET.w), M.lava, 0, 0.045, VE_STREET.z);
  veStrip.rotation.x = -Math.PI / 2;
  veStrip.castShadow = false;
  staticGroup.add(veStrip);

  // 2. Fontana dell'Elefante ("u Liotru") + authentic flush volcanic basalt geometric paving bands
  const ef = DUOMO_PLACEMENTS.elephantFountain;
  buildDuomoPavingBands(staticGroup);
  const eleFountain = makeFontanaElefanteHero();
  eleFountain.position.set(ef.x, PAVE_Y, ef.z);
  staticGroup.add(eleFountain);
  circles.push({ x: ef.x, z: ef.z, r: ef.r });

  // 2b. Palazzo del Duomo Ovest (facing Cathedral across enlarged Piazza del Duomo, flush with PLAZA.x0 = -44.0)
  const pdo = DUOMO_PLACEMENTS.palazzoDuomoOvest;
  const palDuomoOvest = makePalazzoDuomoOvest();
  palDuomoOvest.position.set(pdo.x, PAVE_Y, pdo.z);
  staticGroup.add(palDuomoOvest);
  colliders.push({
    minX: pdo.x - pdo.w / 2,
    maxX: pdo.x + pdo.w / 2,
    minZ: pdo.z - pdo.d / 2,
    maxZ: pdo.z + pdo.d / 2,
  });
  // Café terrace seating/planter footprint along east facade (x: -44.0 .. -39.1)
  const pdoEast = pdo.x + pdo.w / 2;
  colliders.push({ minX: pdoEast, maxX: pdoEast + 4.9, minZ: pdo.z - 4.4, maxZ: pdo.z + 20.1 });
  colliders.push({ minX: pdoEast, maxX: pdoEast + 3.5, minZ: pdo.z - 21.2, maxZ: pdo.z - 15.2 });

  // 3. Fontana dell'Amenano ("acqua a linzolu" — open Carrara marble fountain over underground river arch)
  const am = DUOMO_PLACEMENTS.amenanoFountain;
  const amenano = makeAmenanoFountainHero();
  amenano.position.set(am.x, PAVE_Y, am.z);
  amenano.rotation.y = Math.PI;
  staticGroup.add(amenano);
  colliders.push({ minX: am.x - 4.6, maxX: am.x + 4.6, minZ: am.z - 3.3, maxZ: am.z + 1.3 });

  // 4. Enlarged Cattedrale di Sant'Agata (east side of Piazza del Duomo, facade facing -x)
  const cat = DUOMO_PLACEMENTS.cathedral;
  const cathedral = makeCathedralMonument();
  cathedral.scale.setScalar(CATHEDRAL_SCALE);
  cathedral.position.set(cat.x, PAVE_Y, cat.z);
  cathedral.rotation.y = -Math.PI / 2;
  staticGroup.add(cathedral);
  // Colliders scaled by CATHEDRAL_SCALE: sagrato & facade + nave + transept + apses + south bell tower
  colliders.push({
    minX: cat.x - 4.2 * CATHEDRAL_SCALE,
    maxX: cat.x + 45.0 * CATHEDRAL_SCALE,
    minZ: cat.z - 11.4 * CATHEDRAL_SCALE,
    maxZ: cat.z + 11.4 * CATHEDRAL_SCALE,
  });
  colliders.push({
    minX: cat.x + 26.5 * CATHEDRAL_SCALE,
    maxX: cat.x + 37.5 * CATHEDRAL_SCALE,
    minZ: cat.z - 14.5 * CATHEDRAL_SCALE,
    maxZ: cat.z + 14.5 * CATHEDRAL_SCALE,
  }); // transept
  colliders.push({
    minX: cat.x + 12.8 * CATHEDRAL_SCALE,
    maxX: cat.x + 18.2 * CATHEDRAL_SCALE,
    minZ: cat.z + 10.4 * CATHEDRAL_SCALE,
    maxZ: cat.z + 15.6 * CATHEDRAL_SCALE,
  }); // south bell tower

  // 5. Giardino della Cattedrale ("La Floretta") + External Wall, Gate & Trees
  const floretta = makeCathedralFlorettaGarden();
  staticGroup.add(floretta);
  const fl = DUOMO_PLACEMENTS.floretta;
  // Wall colliders (north along Via Vittorio Emanuele II, west along Piazza Duomo with gate clearance, east closing)
  colliders.push({ minX: fl.minX - 0.35, maxX: fl.maxX + 0.35, minZ: fl.minZ - 0.35, maxZ: fl.minZ + 0.35 });
  colliders.push({ minX: fl.minX - 0.35, maxX: fl.minX + 0.35, minZ: fl.minZ, maxZ: fl.gateZ - 1.6 });
  colliders.push({ minX: fl.minX - 0.35, maxX: fl.minX + 0.35, minZ: fl.gateZ + 1.6, maxZ: fl.maxZ });
  colliders.push({ minX: fl.maxX - 0.35, maxX: fl.maxX + 0.35, minZ: fl.minZ, maxZ: fl.maxZ });
  circles.push({ x: fl.minX + 10.0, z: fl.gateZ, r: 1.4 }); // garden statue

  // South Diocesan Museum / Archiepiscopal Palace wing (flush from Cathedral south flank z=-18.8 down to Porta Uzeda z=-3.2)
  const diocesan = makeViaEtneaPalazzoBlock(60.4, 15.6, 910, M.plasterWarm, false);
  diocesan.position.set(59.0, PAVE_Y, -11.0);
  staticGroup.add(diocesan);
  colliders.push({ minX: 28.8, maxX: 89.2, minZ: -18.8, maxZ: -3.2 });

  // 6. Palazzo dei Chierici (Seminario) — monumental bugnato pilasters, weathered volcanic stucco & café terraces
  const ch = DUOMO_PLACEMENTS.palazzoChierici;
  const seminario = makePalazzoChiericiHero();
  seminario.position.set(ch.x, PAVE_Y, ch.z);
  seminario.rotation.y = Math.PI;
  staticGroup.add(seminario);
  colliders.push({ minX: ch.x - ch.w / 2, maxX: ch.x + ch.w / 2, minZ: ch.z - ch.d / 2 - 0.2, maxZ: ch.z + ch.d / 2 });
  // Café umbrellas in front of east half of Palazzo dei Chierici (world x: 6.5 .. 15.8, z: -15.6 .. -12.4)
  colliders.push({ minX: 6.6, maxX: 15.8, minZ: -15.6, maxZ: -12.3 });

  // 7. Wide Passable Porta Uzeda (5.2 m arch opening connecting Piazza Duomo & Via Dusmet)
  const pu = DUOMO_PLACEMENTS.portaUzeda;
  const porta = makeWidePortaUzeda();
  porta.position.set(pu.x, PAVE_Y, pu.z);
  staticGroup.add(porta);
  colliders.push({
    minX: pu.x - pu.archHalfW - pu.pierW - 0.1,
    maxX: pu.x - pu.archHalfW,
    minZ: pu.z - pu.depth / 2 - 0.2,
    maxZ: pu.z + pu.depth / 2 + 0.2,
  });
  colliders.push({
    minX: pu.x + pu.archHalfW,
    maxX: pu.x + pu.archHalfW + pu.pierW + 0.1,
    minZ: pu.z - pu.depth / 2 - 0.2,
    maxZ: pu.z + pu.depth / 2 + 0.2,
  });

  // 8. Palazzo San Demetrio (Angolo Via Garibaldi) + Via Garibaldi Entrance + Sunken La Pescheria Market
  const pag = DUOMO_PLACEMENTS.palazzoAngoloGaribaldi;
  const angoloGaribaldi = makePalazzoAngoloGaribaldiHero();
  angoloGaribaldi.position.set(pag.x, PAVE_Y, pag.z);
  staticGroup.add(angoloGaribaldi);
  colliders.push({
    minX: pag.x - pag.w / 2,
    maxX: pag.x + pag.w / 2,
    minZ: pag.z - pag.d / 2,
    maxZ: pag.z + pag.d / 2,
  });

  buildViaGaribaldiCornerEnsemble(staticGroup, colliders, circles);
  buildLaPescheriaEnsemble(staticGroup, colliders, circles);
  buildPortaUzedaDescentAndSouthWings(staticGroup, colliders, circles);
  buildViaDusmetAndArchiMarina(staticGroup, colliders, circles);
  // Real-aligned Giardino Pacini & Piazza Alcalà / Piazza Paolo Borsellino are mounted in City.ts via sectors/giardinoPacini.ts
  void buildGiardinoPaciniEnsemble;
  void buildPiazzaAlcalaEnsemble;

  // 9. Enlarged Piazza del Duomo perimeter stone benches & ornate 5-globe Baroque candelabra lamps
  // Keep central fountain promenade completely open (removed obstructive foreground bench!)
  for (const [bx, bz, rot] of [
    [-28.0, -53.5, 0.15],
    [13.5, -53.5, -0.15],
    [18.5, -18.5, -1.55],
  ] as [number, number, number][]) {
    const bench = makeStoneBench();
    bench.position.set(bx, PAVE_Y, bz);
    bench.rotation.y = rot;
    staticGroup.add(bench);
  }
  // 4 Hero Ornate 5-Globe Wrought-Iron Candelabra Lamps framing Fontana dell'Elefante + perimeter lamps
  for (const [lx, lz] of [
    // Inner monumental candelabra quartet framing Fontana dell'Elefante (exact photo silhouette!)
    [3.4, -24.2],
    [-17.4, -24.2],
    [3.4, -41.8],
    [-17.4, -41.8],
    // Perimeter Piazza del Duomo candelabra lamps
    [-35.0, -55.5],
    [-16.0, -55.5],
    [12.0, -55.5],
    [22.5, -55.5],
    [-35.5, -34.0],
    [-35.0, -14.5],
    [21.5, -14.0],
  ] as [number, number][]) {
    const lamp = makeDuomoCandelabraLamp();
    lamp.position.set(lx, PAVE_Y, lz);
    staticGroup.add(lamp);
    circles.push({ x: lx, z: lz, r: 0.48 });
  }

  // 10. Palazzo degli Elefanti (4-wing courtyard hero palace north of Piazza Duomo, west of Via Etnea)
  const pe = DUOMO_PLACEMENTS.palazzoElefanti;
  const palEle = makePalazzoDegliElefanti();
  palEle.position.set(pe.x, PAVE_Y, pe.z);
  staticGroup.add(palEle);
  const peT = 9.0;
  colliders.push({ minX: pe.x - pe.w / 2, maxX: pe.x + pe.w / 2, minZ: pe.z + pe.d / 2 - peT, maxZ: pe.z + pe.d / 2 });
  colliders.push({ minX: pe.x - pe.w / 2, maxX: pe.x + pe.w / 2, minZ: pe.z - pe.d / 2, maxZ: pe.z - pe.d / 2 + peT });
  colliders.push({ minX: pe.x - pe.w / 2, maxX: pe.x - pe.w / 2 + peT, minZ: pe.z - pe.d / 2 + peT, maxZ: pe.z + pe.d / 2 - peT });
  colliders.push({ minX: pe.x + pe.w / 2 - peT, maxX: pe.x + pe.w / 2, minZ: pe.z - pe.d / 2 + peT, maxZ: pe.z + pe.d / 2 - peT });

  // 11. Palazzo Sammartino (Via Etnea SE corner, facing Via Etnea & Via Vittorio Emanuele II)
  const psm = DUOMO_PLACEMENTS.palazzoSammartino;
  const sammartino = makeViaEtneaPalazzoBlock(psm.w - 3.0, psm.d - 3.0, 202, M.plasterOchre, false);
  sammartino.position.set(psm.x, PAVE_Y, psm.z);
  staticGroup.add(sammartino);
  colliders.push({
    minX: psm.x - (psm.w - 3.0) / 2,
    maxX: psm.x + (psm.w - 3.0) / 2,
    minZ: psm.z - (psm.d - 3.0) / 2,
    maxZ: psm.z + (psm.d - 3.0) / 2,
  });

  // 12. Badia di Sant'Agata (facing South onto Via Vittorio Emanuele II across from Cathedral Floretta)
  const bad = DUOMO_PLACEMENTS.badiaSantAgata;
  const badia = makeBadiaSantAgata();
  badia.position.set(bad.x - 1.5, PAVE_Y, bad.z + 1.5);
  staticGroup.add(badia);
  colliders.push({
    minX: bad.x - 1.5 - 14.2,
    maxX: bad.x - 1.5 + 14.2,
    minZ: bad.z + 1.5 - 12.2,
    maxZ: bad.z + 1.5 + 12.2,
  });

  // 13. Piazza Università — Continuous Basalt & Limestone Slab, Coat of Arms & 4 Bronze Lampioni
  const uniPavingMat = cachedMat(
    'de_uni_paving',
    () => new THREE.MeshStandardMaterial({ color: 0xffffff, map: makeUniversitaPavingTexture(), roughness: 0.88 })
  );
  const uniW = PIAZZA_UNIVERSITA.x1 - PIAZZA_UNIVERSITA.x0;
  const uniD = PIAZZA_UNIVERSITA.z1 - PIAZZA_UNIVERSITA.z0;
  const uniSlab = new THREE.Mesh(new RoundedBoxGeometry(uniW, PAVE_Y, uniD, 2, 0.16), uniPavingMat);
  uniSlab.position.set(PIAZZA_UNIVERSITA.cx, PAVE_Y / 2, PIAZZA_UNIVERSITA.cz);
  uniSlab.receiveShadow = true;
  staticGroup.add(uniSlab);

  // Subtle limestone lane strips indicating Via Etnea axis through Piazza Università (cleanly lifted above single uniSlab)
  for (const sx of [-1, 1]) {
    const laneBand = mesh(new THREE.BoxGeometry(0.32, 0.03, uniD - 0.6), M.lime, sx * VIA_ETNEA_HALF_W, PAVE_Y + 0.025, PIAZZA_UNIVERSITA.cz);
    laneBand.castShadow = false;
    staticGroup.add(laneBand);
  }
  // Inlaid Catania coat-of-arms medallion at center of Piazza Università
  const crestRing = mesh(new THREE.CylinderGeometry(3.1, 3.1, 0.03, 32), M.lime, 0, PAVE_Y + 0.025, PIAZZA_UNIVERSITA.cz);
  crestRing.castShadow = false;
  staticGroup.add(crestRing);
  const crestRed = mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.035, 32), M.red, 0, PAVE_Y + 0.035, PIAZZA_UNIVERSITA.cz);
  crestRed.castShadow = false;
  staticGroup.add(crestRed);

  // 4 Iconic 1957 Bronze Candelabra Lampioni at the 4 corners of Piazza Università
  const uniCZ = PIAZZA_UNIVERSITA.cz;
  const uniLamps: [number, number][] = [
    [-14.5, uniCZ + 17.0],
    [14.5, uniCZ + 17.0],
    [-14.5, uniCZ - 17.0],
    [14.5, uniCZ - 17.0],
  ];
  for (const [lx, lz] of uniLamps) {
    const lp = makeUniversitaLampione();
    lp.position.set(lx, PAVE_Y, lz);
    staticGroup.add(lp);
    circles.push({ x: lx, z: lz, r: 1.05 });
  }
  for (const [bx, bz, rot] of [
    [-18.5, uniCZ + 7.5, Math.PI / 2],
    [-18.5, uniCZ - 7.5, Math.PI / 2],
    [18.5, uniCZ + 7.5, -Math.PI / 2],
    [18.5, uniCZ - 7.5, -Math.PI / 2],
  ] as [number, number, number][]) {
    const bench = makeStoneBench();
    bench.position.set(bx, PAVE_Y, bz);
    bench.rotation.y = rot;
    staticGroup.add(bench);
  }

  // 14. Palazzo dell'Università (west side of Piazza Università)
  const puni = DUOMO_PLACEMENTS.palazzoUniversita;
  const palUni = makePalazzoUniversita();
  palUni.position.set(puni.x, PAVE_Y, puni.z);
  staticGroup.add(palUni);
  const puT = 9.0;
  colliders.push({ minX: puni.x - puni.w / 2, maxX: puni.x + puni.w / 2, minZ: puni.z - puni.d / 2, maxZ: puni.z - puni.d / 2 + puT });
  colliders.push({ minX: puni.x - puni.w / 2, maxX: puni.x + puni.w / 2, minZ: puni.z + puni.d / 2 - puT, maxZ: puni.z + puni.d / 2 });
  colliders.push({ minX: puni.x - puni.w / 2, maxX: puni.x - puni.w / 2 + puT, minZ: puni.z - puni.d / 2 + puT, maxZ: puni.z + puni.d / 2 - puT });
  colliders.push({ minX: puni.x + puni.w / 2 - puT, maxX: puni.x + puni.w / 2, minZ: puni.z - puni.d / 2 + puT, maxZ: puni.z + puni.d / 2 - puT });

  // 15. Palazzo San Giuliano (east side of Piazza Università)
  const psg = DUOMO_PLACEMENTS.palazzoSanGiuliano;
  const palSG = makePalazzoSanGiuliano();
  palSG.position.set(psg.x, PAVE_Y, psg.z);
  staticGroup.add(palSG);
  const psT = 8.8;
  colliders.push({ minX: psg.x - psg.w / 2, maxX: psg.x + psg.w / 2, minZ: psg.z - psg.d / 2, maxZ: psg.z - psg.d / 2 + psT });
  colliders.push({ minX: psg.x - psg.w / 2, maxX: psg.x + psg.w / 2, minZ: psg.z + psg.d / 2 - psT, maxZ: psg.z + psg.d / 2 });
  colliders.push({ minX: psg.x - psg.w / 2, maxX: psg.x - psg.w / 2 + psT, minZ: psg.z - psg.d / 2 + psT, maxZ: psg.z + psg.d / 2 - psT });
  colliders.push({ minX: psg.x + psg.w / 2 - psT, maxX: psg.x + psg.w / 2, minZ: psg.z - psg.d / 2 + psT, maxZ: psg.z + psg.d / 2 - psT });

  // 16. North Frame of Piazza Università → Collegiata → Quattro Canti
  // Palazzo Gioeni d'Angiò (NW) & Collegiata (further north on west side)
  const pg = DUOMO_PLACEMENTS.palazzoGioeni;
  const gioeni = makeViaEtneaPalazzoBlock(pg.w - 3.0, pg.d - 2.6, 404, M.plasterRose, false);
  gioeni.position.set(pg.x, PAVE_Y, pg.z);
  staticGroup.add(gioeni);
  colliders.push({
    minX: pg.x - (pg.w - 3.0) / 2,
    maxX: pg.x + (pg.w - 3.0) / 2,
    minZ: pg.z - (pg.d - 2.6) / 2,
    maxZ: pg.z + (pg.d - 2.6) / 2,
  });

  const colB = DUOMO_PLACEMENTS.collegiataBlock;
  const collegiata = makeViaEtneaPalazzoBlock(colB.w - 3.0, colB.d - 2.6, 505, M.plasterWarm, true);
  collegiata.position.set(colB.x, PAVE_Y, colB.z);
  staticGroup.add(collegiata);
  colliders.push({
    minX: colB.x - (colB.w - 3.0) / 2,
    maxX: colB.x + (colB.w - 3.0) / 2,
    minZ: colB.z - (colB.d - 2.6) / 2,
    maxZ: colB.z + (colB.d - 2.6) / 2,
  });

  // Palazzo La Piana / Via Etnea Nord-Est (NE)
  const plp = DUOMO_PLACEMENTS.palazzoLaPiana;
  const laPiana = makeViaEtneaPalazzoBlock(plp.w - 3.0, plp.d - 3.0, 606, M.plasterOchre, false);
  laPiana.position.set(plp.x, PAVE_Y, plp.z);
  staticGroup.add(laPiana);
  colliders.push({
    minX: plp.x - (plp.w - 3.0) / 2,
    maxX: plp.x + (plp.w - 3.0) / 2,
    minZ: plp.z - (plp.d - 3.0) / 2,
    maxZ: plp.z + (plp.d - 3.0) / 2,
  });
}

/* ═══════════════════════════════════════════════════════════════════════════
 * DISASSEMBLED 1:1 STANDALONE BUILDER — Piazza del Duomo & Piazza Università
 *
 * Mounts every monument, fountain, church, palazzo, arch, and plaza as an
 * INDEPENDENT georeferenced Three.js entity directly in 1:1 Catania world space,
 * fitted in position, yaw, and scale to its real OSM perimeter in cataniaRegistry.ts.
 * Surrounding historic streets & palazzi come directly from the real OSM map.
 * ═══════════════════════════════════════════════════════════════════════════ */

export function buildDuomoAndUniversitaStandalone(
  worldStaticGroup: THREE.Group,
  worldColliders: AABB[],
  worldCircles: CircleCollider[],
): void {
  const M = mats();

  // 1. Piazza del Duomo — standalone paving slab + candelabra quartet & perimeter benches
  {
    const spec = STRUCTURE_BY_ID.piazza_duomo_plaza;
    const g = new THREE.Group();
    const duomoPavingMat = cachedMat(
      'de_duomo_paving',
      () => new THREE.MeshStandardMaterial({ color: 0xffffff, map: makeDuomoPavingTexture(), roughness: 0.76 }),
    );
    const w = spec.nativeW;
    const d = spec.nativeD;
    const paving = new THREE.Mesh(new RoundedBoxGeometry(w, PAVE_Y, d, 2, 0.2), duomoPavingMat);
    paving.position.set(0, PAVE_Y / 2, 0);
    paving.receiveShadow = true;
    g.add(paving);

    for (const [x, z, bw, bd] of [
      [0, -d * 0.5 + 0.2, w, 0.55],
      [0, d * 0.5 - 0.2, w, 0.55],
      [-w * 0.5 + 0.25, 0, 0.55, d],
      [w * 0.5 - 0.25, 0, 0.55, d],
    ] as [number, number, number, number][]) {
      const course = mesh(new THREE.BoxGeometry(bw, 0.08, bd), M.lime, x, PAVE_Y + 0.04, z);
      course.castShadow = false;
      g.add(course);
    }

    // Perimeter stone benches & 5-globe Baroque candelabra lamps around Piazza del Duomo
    for (const [bx, bz, rot] of [
      [-21.0, -22.0, 0.15],
      [18.0, -22.0, -0.15],
      [24.0, 11.0, -1.55],
    ] as [number, number, number][]) {
      const bench = makeStoneBench();
      bench.position.set(bx, PAVE_Y, bz);
      bench.rotation.y = rot;
      g.add(bench);
    }

    const lampCircles: CircleCollider[] = [];
    for (const [lx, lz] of [
      [10.2, 8.8],
      [-10.2, 8.8],
      [10.2, -8.8],
      [-10.2, -8.8],
      [-28.0, -24.0],
      [-10.0, -24.0],
      [16.0, -24.0],
      [27.0, -24.0],
      [-28.5, -2.0],
      [-28.0, 15.0],
      [26.5, 15.0],
    ] as [number, number][]) {
      const lamp = makeDuomoLamp();
      lamp.position.set(lx, PAVE_Y, lz);
      g.add(lamp);
      lampCircles.push({ x: lx, z: lz, r: 0.48 });
    }

    mountStandaloneStructure(worldStaticGroup, g, spec, {
      localCircles: lampCircles,
      worldCircles,
    });
  }

  // 2. Fontana dell'Elefante ("u Liotru") — standalone focal fountain
  {
    const spec = STRUCTURE_BY_ID.fontana_elefante;
    const eleFountain = makeFontanaElefanteHero();
    mountStandaloneStructure(worldStaticGroup, eleFountain, spec, {
      yBase: PAVE_Y,
      localCircles: [{ x: 0, z: 0, r: 5.5 }],
      worldCircles,
    });
  }

  // 3. Fontana dell'Amenano ("acqua a linzolu") — standalone south-edge marble fountain
  {
    const spec = STRUCTURE_BY_ID.fontana_amenano;
    const amenano = makeAmenanoFountainHero();
    mountStandaloneStructure(worldStaticGroup, amenano, spec, {
      yBase: PAVE_Y,
      innerRotY: Math.PI,
      localBoxes: [{ minX: -4.6, maxX: 4.6, minZ: -1.3, maxZ: 3.3 }],
      worldColliders,
    });
  }

  // 4. Cattedrale di Sant'Agata — standalone east monument natively built 1:1 to exact real OSM way[58102740]
  {
    const spec = STRUCTURE_BY_ID.cattedrale_sant_agata;
    const holder = new THREE.Group();
    const cathedral = makeCathedralMonument(true);
    // Native realScale facade sagrato sits at z=+5.5, eastern apses at z=-96.5 (length 102 m).
    // After rotation.y = -PI/2, local -Z -> +X so x ∈ [-5.5, +96.5] (mid = +45.5).
    cathedral.rotation.y = -Math.PI / 2;
    cathedral.position.set(-45.5, 0, 0);
    holder.add(cathedral);
    mountStandaloneStructure(worldStaticGroup, holder, spec, {
      yBase: PAVE_Y,
      localBoxes: [
        { minX: -50.8, maxX: 50.8, minZ: -16.5, maxZ: 16.5 }, // sagrato, facade, nave & apses
        { minX: 18.0, maxX: 39.0, minZ: -32.2, maxZ: 32.2 },  // monumental cruciform transept
        { minX: 9.4, maxX: 15.6, minZ: 13.8, maxZ: 20.2 },    // south bell tower (Campanile)
      ],
      worldColliders,
    });
  }

  // 5. Giardino della Cattedrale ("La Floretta") — exact 1:1 OSM WAY 58102763 polygon
  {
    const spec = STRUCTURE_BY_ID.giardino_floretta;
    const { group: floretta, localBoxes, localCircles } = makeCathedralFlorettaGardenPolygon(spec);
    mountStandaloneStructure(worldStaticGroup, floretta, spec, {
      localBoxes,
      localCircles,
      worldColliders,
      worldCircles,
    });
  }

  // 6. Palazzo Zappalà / Palazzo del Duomo Ovest — standalone west facade natively 21.4 m × 48.9 m
  {
    const spec = STRUCTURE_BY_ID.palazzo_duomo_ovest;
    const palDuomoOvest = makePalazzoDuomoOvest(spec.nativeW, spec.nativeD);
    const hw = spec.nativeW * 0.5;
    const hd = spec.nativeD * 0.5;
    mountStandaloneStructure(worldStaticGroup, palDuomoOvest, spec, {
      yBase: PAVE_Y,
      localBoxes: [{ minX: -hw, maxX: hw, minZ: -hd, maxZ: hd }],
      worldColliders,
    });
  }

  // 6b. Palazzo San Demetrio — standalone Via Garibaldi / Amenano SW corner natively 20.0 m × 16.0 m
  {
    const spec = STRUCTURE_BY_ID.palazzo_san_demetrio;
    const sanDemetrio = makePalazzoAngoloGaribaldiHero(spec.nativeW, spec.nativeD);
    const hw = spec.nativeW * 0.5;
    const hd = spec.nativeD * 0.5;
    mountStandaloneStructure(worldStaticGroup, sanDemetrio, spec, {
      yBase: 0.06,
      localBoxes: [{ minX: -hw, maxX: hw, minZ: -hd, maxZ: hd }],
      worldColliders,
    });
  }

  // 7. Palazzo del Seminario dei Chierici — standalone 4-wing open-courtyard (cortile) palazzo 34.4 m × 50.0 m
  {
    const spec = STRUCTURE_BY_ID.palazzo_chierici;
    const seminario = makePalazzoChiericiCourtyardHero(spec.nativeW, spec.nativeD);
    const hw = spec.nativeW * 0.5;
    const hd = spec.nativeD * 0.5;
    const t = 7.5;
    mountStandaloneStructure(worldStaticGroup, seminario, spec, {
      yBase: PAVE_Y,
      localBoxes: [
        { minX: -hw, maxX: hw, minZ: -hd, maxZ: -hd + t },
        { minX: -hw, maxX: hw, minZ: hd - t, maxZ: hd },
        { minX: -hw, maxX: -hw + t, minZ: -hd + t, maxZ: hd - t },
        { minX: hw - t, maxX: hw, minZ: -hd + t, maxZ: hd - t },
      ],
      localCircles: [{ x: 0, z: 0, r: 1.7 }],
      worldColliders,
      worldCircles,
    });
  }

  // 8. Porta Uzeda — standalone passable barrel-vaulted arch over real OSM WAY 74451611 (Via Dusmet)
  {
    const spec = STRUCTURE_BY_ID.porta_uzeda;
    const archHalfW = 3.2;
    const pierW = 3.3;
    const depth = spec.nativeD;
    const porta = makeWidePortaUzeda(archHalfW, pierW, depth);
    mountStandaloneStructure(worldStaticGroup, porta, spec, {
      yBase: 0.04,
      localBoxes: [
        { minX: -archHalfW - pierW - 0.1, maxX: -archHalfW, minZ: -depth * 0.5 - 0.2, maxZ: depth * 0.5 + 0.2 },
        { minX: archHalfW, maxX: archHalfW + pierW + 0.1, minZ: -depth * 0.5 - 0.2, maxZ: depth * 0.5 + 0.2 },
      ],
      worldColliders,
    });
  }

  // 8b. Palazzo Arcivescovile Sud / Museo Diocesano — exact 1:1 OSM WAY 58102747 footprint
  {
    const spec = STRUCTURE_BY_ID.palazzo_arcivescovile_sud;
    const { group: curiaSud, localBoxes } = makePalazzoArcivescovileSudHero(spec);
    mountStandaloneStructure(worldStaticGroup, curiaSud, spec, {
      yBase: 0.06,
      localBoxes,
      worldColliders,
    });
  }

  // 9. La Pescheria di Catania — L-shaped sunken market, Sette Canali & 12-step staircases
  {
    const spec = STRUCTURE_BY_ID.la_pescheria;
    const { group: pescheriaGrp, localBoxes, localCircles } = buildLaPescheriaStandalone(spec);
    mountStandaloneStructure(worldStaticGroup, pescheriaGrp, spec, {
      localBoxes,
      localCircles,
      worldColliders,
      worldCircles,
    });
  }

  // 10. Palazzo degli Elefanti (Municipio) — standalone 4-wing courtyard palazzo natively 44.0 m × 54.5 m
  {
    const spec = STRUCTURE_BY_ID.palazzo_elefanti;
    const palEle = makePalazzoDegliElefanti(spec.nativeW, spec.nativeD);
    const hw = spec.nativeW * 0.5;
    const hd = spec.nativeD * 0.5;
    const t = 9.0;
    mountStandaloneStructure(worldStaticGroup, palEle, spec, {
      yBase: 0.06,
      localBoxes: [
        { minX: -hw, maxX: hw, minZ: hd - t, maxZ: hd },
        { minX: -hw, maxX: hw, minZ: -hd, maxZ: -hd + t },
        { minX: -hw, maxX: -hw + t, minZ: -hd + t, maxZ: hd - t },
        { minX: hw - t, maxX: hw, minZ: -hd + t, maxZ: hd - t },
      ],
      worldColliders,
    });
  }

  // 11. Palazzo Sant'Alfano / Sammartino — standalone east Via Etnea block natively 15.0 m × 58.0 m
  {
    const spec = STRUCTURE_BY_ID.palazzo_sammartino;
    const sammartino = makeViaEtneaPalazzoBlock(spec.nativeW, spec.nativeD, 202, M.plasterOchre, false);
    const hw = spec.nativeW * 0.5;
    const hd = spec.nativeD * 0.5;
    mountStandaloneStructure(worldStaticGroup, sammartino, spec, {
      yBase: 0.06,
      localBoxes: [{ minX: -hw, maxX: hw, minZ: -hd, maxZ: hd }],
      worldColliders,
    });
  }

  // 12. Badia di Sant'Agata — standalone Vaccarini Baroque church natively 26.5 m × 44.0 m (circular dome!)
  {
    const spec = STRUCTURE_BY_ID.badia_sant_agata;
    const badia = makeBadiaSantAgata(spec.nativeW, spec.nativeD);
    const hw = spec.nativeW * 0.5;
    const hd = spec.nativeD * 0.5;
    mountStandaloneStructure(worldStaticGroup, badia, spec, {
      yBase: 0.06,
      localBoxes: [{ minX: -hw, maxX: hw, minZ: -hd, maxZ: hd }],
      worldColliders,
    });
  }

  // 13. Piazza Università — standalone paved square (64.0 m × 56.0 m), Catania medallion & 4 bronze lampioni
  {
    const spec = STRUCTURE_BY_ID.piazza_universita_plaza;
    const g = new THREE.Group();
    const uniPavingMat = cachedMat(
      'de_uni_paving',
      () => new THREE.MeshStandardMaterial({ color: 0xffffff, map: makeUniversitaPavingTexture(), roughness: 0.88 }),
    );
    const w = spec.nativeW;
    const d = spec.nativeD;
    const uniSlab = new THREE.Mesh(new RoundedBoxGeometry(w, PAVE_Y, d, 2, 0.16), uniPavingMat);
    uniSlab.position.set(0, PAVE_Y / 2, 0);
    uniSlab.receiveShadow = true;
    g.add(uniSlab);

    for (const sx of [-1, 1]) {
      const laneBand = mesh(new THREE.BoxGeometry(0.32, 0.03, d - 0.6), M.lime, sx * VIA_ETNEA_HALF_W, PAVE_Y + 0.025, 0);
      laneBand.castShadow = false;
      g.add(laneBand);
    }
    const crestRing = mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.03, 32), M.lime, 0, PAVE_Y + 0.025, 0);
    crestRing.castShadow = false;
    g.add(crestRing);
    const crestRed = mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.035, 32), M.red, 0, PAVE_Y + 0.035, 0);
    crestRed.castShadow = false;
    g.add(crestRed);

    const lampCircles: CircleCollider[] = [];
    for (const [lx, lz] of [
      [-21.5, 19.0],
      [21.5, 19.0],
      [-21.5, -19.0],
      [21.5, -19.0],
    ] as [number, number][]) {
      const lp = makeUniversitaLampione();
      lp.position.set(lx, PAVE_Y, lz);
      g.add(lp);
      lampCircles.push({ x: lx, z: lz, r: 1.05 });
    }
    for (const [bx, bz, rot] of [
      [-27.5, 8.5, Math.PI / 2],
      [-27.5, -8.5, Math.PI / 2],
      [27.5, 8.5, -Math.PI / 2],
      [27.5, -8.5, -Math.PI / 2],
    ] as [number, number, number][]) {
      const bench = makeStoneBench();
      bench.position.set(bx, PAVE_Y, bz);
      bench.rotation.y = rot;
      g.add(bench);
    }

    mountStandaloneStructure(worldStaticGroup, g, spec, {
      localCircles: lampCircles,
      worldCircles,
    });
  }

  // 14. Palazzo dell'Università — standalone west Baroque courtyard palace natively 50.5 m × 52.0 m
  {
    const spec = STRUCTURE_BY_ID.palazzo_universita;
    const palUni = makePalazzoUniversita(spec.nativeW, spec.nativeD);
    const hw = spec.nativeW * 0.5;
    const hd = spec.nativeD * 0.5;
    const t = 9.0;
    mountStandaloneStructure(worldStaticGroup, palUni, spec, {
      yBase: 0.06,
      localBoxes: [
        { minX: -hw, maxX: hw, minZ: -hd, maxZ: -hd + t },
        { minX: -hw, maxX: hw, minZ: hd - t, maxZ: hd },
        { minX: -hw, maxX: -hw + t, minZ: -hd + t, maxZ: hd - t },
        { minX: hw - t, maxX: hw, minZ: -hd + t, maxZ: hd - t },
      ],
      worldColliders,
    });
  }

  // 15. Palazzo San Giuliano — standalone east Baroque courtyard palace natively 55.0 m × 55.0 m
  {
    const spec = STRUCTURE_BY_ID.palazzo_san_giuliano;
    const palSG = makePalazzoSanGiuliano(spec.nativeW, spec.nativeD);
    const hw = spec.nativeW * 0.5;
    const hd = spec.nativeD * 0.5;
    const t = 8.8;
    mountStandaloneStructure(worldStaticGroup, palSG, spec, {
      yBase: 0.06,
      localBoxes: [
        { minX: -hw, maxX: hw, minZ: -hd, maxZ: -hd + t },
        { minX: -hw, maxX: hw, minZ: hd - t, maxZ: hd },
        { minX: -hw, maxX: -hw + t, minZ: -hd + t, maxZ: hd - t },
        { minX: hw - t, maxX: hw, minZ: -hd + t, maxZ: hd - t },
      ],
      worldColliders,
    });
  }

  // 16. Basilica della Collegiata — standalone concave Baroque church natively 48.0 m × 20.9 m
  {
    const spec = STRUCTURE_BY_ID.basilica_collegiata;
    const collegiata = makeViaEtneaPalazzoBlock(spec.nativeW, spec.nativeD, 505, M.plasterWarm, true);
    const hw = spec.nativeW * 0.5;
    const hd = spec.nativeD * 0.5;
    mountStandaloneStructure(worldStaticGroup, collegiata, spec, {
      yBase: 0.06,
      localBoxes: [{ minX: -hw, maxX: hw, minZ: -hd, maxZ: hd }],
      worldColliders,
    });
  }
}
