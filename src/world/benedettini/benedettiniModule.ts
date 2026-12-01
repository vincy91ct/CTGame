import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { mulberry32 } from '../../utils';
import { BENEDETTINI_METRICS, BENEDETTINI_ORIGIN } from './benedettiniLayout';

/* ═══════════════════════════════════════════════════════════════════════════
 * PIAZZA DANTE ALIGHIERI & MONASTERO DEI BENEDETTINI DI SAN NICOLÒ L'ARENA
 *  - Piazza Dante Alighieri & Stefano Ittar's Semicircular Baroque Esedra
 *  - Chiesa di San Nicolò l'Arena (iconic unfinished 8-column facade,
 *    sweeping sagrato staircase, Latin-cross nave & Ittar's 62m dome)
 *  - Monastero dei Benedettini (UNICT DiSUM — Vaccarini East Baroque facade,
 *    walkable Chiostro di Levante with Neogothic Majolica Cafféhaus,
 *    walkable Chiostro di Ponente / dei Marmi with quadrilobed fountain)
 *  - Giardino dei Novizi (De Carlo red-steel bridge, stone amphitheater,
 *    umbrella pines, palms & flowering bougainvillea)
 *  - Giardino Pensile (elevated roof garden perched on the jagged black
 *    1669 Etna volcanic lava-flow bank)
 * ═══════════════════════════════════════════════════════════════════════════ */

function c8(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function makeCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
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

function mkMesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  return m;
}

function addBox(
  parent: THREE.Object3D,
  mat: THREE.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  castShadow = true,
): THREE.Mesh {
  const m = mkMesh(new THREE.BoxGeometry(w, h, d), mat, x, y + h * 0.5, z, castShadow, true);
  parent.add(m);
  return m;
}

function addCyl(
  parent: THREE.Object3D,
  mat: THREE.Material,
  rTop: number,
  rBot: number,
  h: number,
  x: number,
  y: number,
  z: number,
  seg = 12,
  castShadow = true,
): THREE.Mesh {
  const m = mkMesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat, x, y + h * 0.5, z, castShadow, true);
  parent.add(m);
  return m;
}

/* ── Cached Procedural PBR Materials ─────────────────────────────────────── */

interface BenedettiniMats {
  siracusaLimestone: THREE.MeshStandardMaterial;
  limestoneTrim: THREE.MeshStandardMaterial;
  volcanicStucco: THREE.MeshStandardMaterial;
  warmOchreStucco: THREE.MeshStandardMaterial;
  unfinishedMasonry: THREE.MeshStandardMaterial;
  carraraMarble: THREE.MeshStandardMaterial;
  lavaFlow1669: THREE.MeshStandardMaterial;
  basaltStone: THREE.MeshStandardMaterial;
  piazzaPaving: THREE.MeshStandardMaterial;
  cloisterPaving: THREE.MeshStandardMaterial;
  gravelPath: THREE.MeshStandardMaterial;
  lawnGrass: THREE.MeshStandardMaterial;
  terracottaRoof: THREE.MeshStandardMaterial;
  domeLead: THREE.MeshStandardMaterial;
  majolicaDome: THREE.MeshStandardMaterial;
  wroughtIron: THREE.MeshStandardMaterial;
  railingAlpha: THREE.MeshStandardMaterial;
  baroqueWindow: THREE.MeshStandardMaterial;
  bronzeDoor: THREE.MeshStandardMaterial;
  deCarloRed: THREE.MeshStandardMaterial;
  glassPavilion: THREE.MeshStandardMaterial;
  waterPool: THREE.MeshStandardMaterial;
  woodPergola: THREE.MeshStandardMaterial;
  lampGlobe: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  foliageDeep: THREE.MeshStandardMaterial;
  foliageMid: THREE.MeshStandardMaterial;
  foliagePalm: THREE.MeshStandardMaterial;
  citrusOrange: THREE.MeshStandardMaterial;
  bougainvillea: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  plaqueMat: THREE.MeshStandardMaterial;
}

let _bMats: BenedettiniMats | null = null;
function getBenedettiniMats(): BenedettiniMats {
  if (_bMats) return _bMats;

  // 1. Warm honey-cream Sicilian Siracusa limestone ashlar (San Nicolò l'Arena & Baroque facades)
  const limestoneTex = makeCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#ddd2bc';
      ctx.fillRect(0, 0, w, h);
      const rng = mulberry32(1769);
      const rows = 8;
      const cols = 4;
      const rw = w / cols;
      const rh = h / rows;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (rw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const x = c * rw + off;
          const y = r * rh;
          const v = 205 + rng() * 26;
          ctx.fillStyle = `rgb(${c8(v + 8)},${c8(v)},${c8(v - 20)})`;
          ctx.fillRect(x + 2, y + 2, rw - 4, rh - 4);
          ctx.fillStyle = 'rgba(255,248,232,0.16)';
          ctx.fillRect(x + 2, y + 2, rw - 4, 5);
        }
      }
      for (let i = 0; i < 1600; i++) {
        const g = 165 + rng() * 55;
        ctx.fillStyle = `rgba(${c8(g + 6)},${c8(g)},${c8(g - 15)},0.20)`;
        ctx.fillRect(rng() * w, rng() * h, 2, 2);
      }
    },
    3,
    3,
  );

  // 2. Warm Sicilian Baroque honey-taupe plaster (Monastero dei Benedettini & Esedra walls — authentic sunlit Catania hue!)
  const stuccoTex = makeCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#c6b8a2';
      ctx.fillRect(0, 0, w, h);
      const rng = mulberry32(1693);
      for (let i = 0; i < 65; i++) {
        const gx = rng() * w;
        const gy = rng() * h;
        const gr = 20 + rng() * 68;
        const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, gr);
        grad.addColorStop(0, rng() > 0.5 ? 'rgba(226,214,194,0.28)' : 'rgba(156,142,122,0.22)');
        grad.addColorStop(1, 'rgba(198,184,162,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
      }
      // Subtle ashlar plaster joints
      ctx.strokeStyle = 'rgba(128,116,98,0.16)';
      ctx.lineWidth = 1.5;
      for (let y = 0; y < h; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      for (let i = 0; i < 1800; i++) {
        const v = 162 + rng() * 52;
        ctx.fillStyle = `rgba(${c8(v + 8)},${c8(v)},${c8(v - 14)},0.20)`;
        ctx.fillRect(rng() * w, rng() * h, 1.5, 1.5);
      }
    },
    4,
    2,
  );

  // 3. Authentic fine-coursed unfinished masonry of San Nicolò l'Arena upper facade (Etna basalt rubble + warm terracotta brick bands)
  const unfinishedTex = makeCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#928270';
      ctx.fillRect(0, 0, w, h);
      const rng = mulberry32(1780);
      const rows = 26;
      const rh = h / rows;
      for (let r = 0; r < rows; r++) {
        const isBrickBand = r % 5 === 2;
        const cols = isBrickBand ? 18 : 11;
        const rw = w / cols;
        const off = (r % 2) * (rw * 0.45);
        for (let c = -1; c <= cols; c++) {
          const x = c * rw + off;
          const y = r * rh;
          if (isBrickBand) {
            const v = 148 + rng() * 28;
            ctx.fillStyle = `rgb(${c8(v + 24)},${c8(v - 14)},${c8(v - 34)})`;
          } else {
            const v = 112 + rng() * 44;
            ctx.fillStyle = `rgb(${c8(v + 12)},${c8(v + 4)},${c8(v - 8)})`;
          }
          ctx.fillRect(x + 1.5, y + 1.5, rw - 3, rh - 3);
        }
      }
      for (let i = 0; i < 1800; i++) {
        const v = 128 + rng() * 58;
        ctx.fillStyle = `rgba(${c8(v + 4)},${c8(v - 2)},${c8(v - 12)},0.22)`;
        ctx.fillRect(rng() * w, rng() * h, 1.5, 1.5);
      }
    },
    3,
    3,
  );

  // 4. Dramatic dark jagged 1669 Etna basalt lava flow rock texture (supporting Giardino Pensile!)
  const lava1669Tex = makeCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#26282e';
      ctx.fillRect(0, 0, w, h);
      const rng = mulberry32(16691);
      // Cooled pahoehoe / aa volcanic flow ridges
      for (let i = 0; i < 95; i++) {
        const gx = rng() * w;
        const gy = rng() * h;
        const gr = 14 + rng() * 46;
        const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, gr);
        grad.addColorStop(0, rng() > 0.4 ? 'rgba(66,70,78,0.45)' : 'rgba(18,20,24,0.55)');
        grad.addColorStop(1, 'rgba(38,40,46,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
      }
      // Porous volcanic mineral flecks & moss/lichen hints in crevices
      for (let i = 0; i < 2400; i++) {
        const v = 24 + rng() * 68;
        ctx.fillStyle = `rgba(${c8(v)},${c8(v + 1)},${c8(v + 5)},0.32)`;
        ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 2.5, 1 + rng() * 2.5);
      }
      for (let i = 0; i < 45; i++) {
        ctx.fillStyle = 'rgba(88,104,64,0.18)';
        ctx.beginPath();
        ctx.arc(rng() * w, rng() * h, 5 + rng() * 14, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    3,
    2,
  );

  // 5. Piazza Dante sunlit limestone flagstones with Etna basalt geometric bands
  const piazzaPaveTex = makeCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#cbc3b4';
      ctx.fillRect(0, 0, w, h);
      const rng = mulberry32(3141);
      const n = 8;
      const s = w / n;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const isBand = r === 0 || c === 0;
          const v = isBand ? 78 + rng() * 18 : 194 + rng() * 20;
          ctx.fillStyle = isBand
            ? `rgb(${c8(v)},${c8(v + 2)},${c8(v + 6)})`
            : `rgb(${c8(v + 6)},${c8(v)},${c8(v - 14)})`;
          ctx.fillRect(c * s + 2, r * s + 2, s - 4, s - 4);
        }
      }
    },
    10,
    10,
  );

  // 6. Cloister geometric limestone & lava-stone diagonal tile paving
  const cloisterPaveTex = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#d8d0c0';
      ctx.fillRect(0, 0, w, h);
      const s = w / 4;
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const dark = (r + c) % 2 === 0;
          ctx.fillStyle = dark ? '#cfc6b6' : '#dfd8c9';
          ctx.fillRect(c * s + 1, r * s + 1, s - 2, s - 2);
          ctx.strokeStyle = 'rgba(90,85,78,0.22)';
          ctx.strokeRect(c * s + 1, r * s + 1, s - 2, s - 2);
        }
      }
      ctx.strokeStyle = 'rgba(62,65,72,0.48)';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, w - 4, h - 4);
    },
    8,
    8,
  );

  // 7. Sicilian colorful turquoise, cobalt & ochre majolica dome tiles (Cafféhaus in Chiostro di Levante!)
  const majolicaTex = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#247488';
      ctx.fillRect(0, 0, w, h);
      const colors = ['#2b8da3', '#1f5c8a', '#e4b63c', '#f0ece0', '#3ca39c'];
      const step = 24;
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const idx = (Math.floor(x / step) + Math.floor(y / step)) % colors.length;
          ctx.fillStyle = colors[idx];
          ctx.beginPath();
          ctx.moveTo(x + step * 0.5, y + 1);
          ctx.lineTo(x + step - 1, y + step * 0.5);
          ctx.lineTo(x + step * 0.5, y + step - 1);
          ctx.lineTo(x + 1, y + step * 0.5);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.28)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    },
    4,
    2,
  );

  // 8. Veined white Carrara marble (Chiostro dei Marmi & Cafféhaus)
  const carraraTex = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#efeae0';
      ctx.fillRect(0, 0, w, h);
      const rng = mulberry32(1558);
      ctx.strokeStyle = 'rgba(138,136,132,0.25)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 20; i++) {
        ctx.beginPath();
        let x = rng() * w;
        let y = rng() * h;
        ctx.moveTo(x, y);
        for (let s = 0; s < 4; s++) {
          x += (rng() - 0.35) * 38;
          y += 12 + rng() * 24;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    },
    2,
    2,
  );

  // 9. Traditional Sicilian terracotta roof tiles
  const roofTex = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#a45e40';
      ctx.fillRect(0, 0, w, h);
      const rng = mulberry32(419);
      for (let y = 0; y < h; y += 16) {
        for (let x = 0; x < w; x += 22) {
          const v = rng() * 26;
          ctx.fillStyle = `rgb(${c8(154 + v)},${c8(88 + v * 0.55)},${c8(58 + v * 0.35)})`;
          ctx.fillRect(x + 1, y + 1, 20, 14);
        }
      }
    },
    6,
    4,
  );

  // 10. Sunlit Mediterranean gravel garden footpath
  const gravelTex = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#d4c8b2';
      ctx.fillRect(0, 0, w, h);
      const rng = mulberry32(7701);
      for (let i = 0; i < 2400; i++) {
        const v = 162 + rng() * 68;
        ctx.fillStyle = `rgba(${c8(v + 6)},${c8(v)},${c8(v - 16)},0.45)`;
        ctx.fillRect(rng() * w, rng() * h, 1.8, 1.8);
      }
    },
    8,
    8,
  );

  // 11. Baroque glazed window with warm wooden shutters & subtle sky reflection
  const winTex = makeCanvasTex(64, 128, (ctx, w, h) => {
    const gr = ctx.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#363b42');
    gr.addColorStop(0.55, '#463b30');
    gr.addColorStop(1, '#2b2824');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(215,232,248,0.22)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.76, 0);
    ctx.lineTo(0, h * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#6c533b';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.moveTo(0, h * 0.34);
    ctx.lineTo(w, h * 0.34);
    ctx.moveTo(0, h * 0.68);
    ctx.lineTo(w, h * 0.68);
    ctx.stroke();
  });
  winTex.wrapS = winTex.wrapT = THREE.ClampToEdgeWrapping;

  // 12. Scrolled Sicilian Baroque wrought-iron balcony & garden fence (transparent cutout)
  const ironFenceTex = makeCanvasTex(
    128,
    96,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#1f2329';
      ctx.strokeStyle = '#1f2329';
      ctx.fillRect(0, 8, w, 5);
      ctx.fillRect(0, h - 8, w, 5);
      ctx.fillRect(0, 26, w, 3.5);
      for (let x = 6; x < w; x += 13) {
        ctx.fillRect(x, 8, 3, h - 14);
        ctx.beginPath();
        ctx.arc(x + 1.5, 6, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.lineWidth = 3;
      for (let x = 12; x < w; x += 26) {
        ctx.beginPath();
        ctx.arc(x + 6, 17, 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x + 6, h * 0.62, 11, 0, Math.PI * 2);
        ctx.stroke();
      }
    },
    2,
    1,
  );
  ironFenceTex.wrapT = THREE.ClampToEdgeWrapping;

  // 13. University of Catania / Monastero dei Benedettini marble entrance plaque
  const plaqueTex = makeCanvasTex(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#f3eee2';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#5c4b34';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#2d241b';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MONASTERO DEI BENEDETTINI', w / 2, h * 0.36);
    ctx.font = '600 20px Georgia, serif';
    ctx.fillStyle = '#694d2f';
    ctx.fillText('UNIVERSITÀ DI CATANIA · PATRIMONIO UNESCO', w / 2, h * 0.68);
  });
  plaqueTex.wrapS = plaqueTex.wrapT = THREE.ClampToEdgeWrapping;

  _bMats = {
    siracusaLimestone: new THREE.MeshStandardMaterial({
      color: 0xf6efdf,
      map: limestoneTex,
      roughness: 0.72,
      metalness: 0.02,
      emissive: 0x221d16,
      emissiveIntensity: 0.16,
    }),
    limestoneTrim: new THREE.MeshStandardMaterial({
      color: 0xe6dac2,
      roughness: 0.70,
      emissive: 0x1d1914,
      emissiveIntensity: 0.14,
    }),
    volcanicStucco: new THREE.MeshStandardMaterial({
      color: 0xf4eadc,
      map: stuccoTex,
      roughness: 0.80,
      emissive: 0x352e25,
      emissiveIntensity: 0.26,
    }),
    warmOchreStucco: new THREE.MeshStandardMaterial({
      color: 0xe8cfa8,
      map: stuccoTex,
      roughness: 0.78,
      emissive: 0x322719,
      emissiveIntensity: 0.22,
    }),
    unfinishedMasonry: new THREE.MeshStandardMaterial({
      color: 0xefe5d6,
      map: unfinishedTex,
      roughness: 0.86,
      emissive: 0x2b241c,
      emissiveIntensity: 0.22,
    }),
    carraraMarble: new THREE.MeshStandardMaterial({
      color: 0xfaf7f0,
      map: carraraTex,
      roughness: 0.42,
      metalness: 0.03,
      emissive: 0x1d1c19,
      emissiveIntensity: 0.14,
    }),
    lavaFlow1669: new THREE.MeshStandardMaterial({
      color: 0xb8bec8,
      map: lava1669Tex,
      roughness: 0.86,
      metalness: 0.08,
      emissive: 0x16181e,
      emissiveIntensity: 0.24,
    }),
    basaltStone: new THREE.MeshStandardMaterial({
      color: 0x454952,
      roughness: 0.82,
      metalness: 0.06,
      emissive: 0x15171c,
      emissiveIntensity: 0.20,
    }),
    piazzaPaving: new THREE.MeshStandardMaterial({ color: 0xffffff, map: piazzaPaveTex, roughness: 0.80 }),
    cloisterPaving: new THREE.MeshStandardMaterial({ color: 0xffffff, map: cloisterPaveTex, roughness: 0.74 }),
    gravelPath: new THREE.MeshStandardMaterial({ color: 0xffffff, map: gravelTex, roughness: 0.90 }),
    lawnGrass: new THREE.MeshStandardMaterial({ color: 0x4a7b3f, roughness: 0.92 }),
    terracottaRoof: new THREE.MeshStandardMaterial({ color: 0xffffff, map: roofTex, roughness: 0.84 }),
    domeLead: new THREE.MeshStandardMaterial({
      color: 0x8d887e,
      roughness: 0.56,
      metalness: 0.22,
      emissive: 0x1c1b18,
      emissiveIntensity: 0.14,
    }),
    majolicaDome: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: majolicaTex,
      roughness: 0.28,
      metalness: 0.12,
    }),
    wroughtIron: new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.45, metalness: 0.62 }),
    railingAlpha: new THREE.MeshStandardMaterial({
      map: ironFenceTex,
      transparent: true,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.48,
      metalness: 0.48,
    }),
    baroqueWindow: new THREE.MeshStandardMaterial({
      map: winTex,
      roughness: 0.26,
      metalness: 0.24,
      emissive: 0x241d15,
      emissiveIntensity: 0.22,
    }),
    bronzeDoor: new THREE.MeshStandardMaterial({ color: 0x4b3928, roughness: 0.48, metalness: 0.42 }),
    deCarloRed: new THREE.MeshStandardMaterial({
      color: 0xa63128,
      roughness: 0.44,
      metalness: 0.32,
      emissive: 0x260906,
      emissiveIntensity: 0.16,
    }),
    glassPavilion: new THREE.MeshStandardMaterial({
      color: 0xc2e2ef,
      roughness: 0.14,
      metalness: 0.22,
      transparent: true,
      opacity: 0.56,
    }),
    waterPool: new THREE.MeshStandardMaterial({
      color: 0x3b93a6,
      roughness: 0.12,
      metalness: 0.14,
      transparent: true,
      opacity: 0.88,
      emissive: 0x0e303a,
      emissiveIntensity: 0.26,
    }),
    woodPergola: new THREE.MeshStandardMaterial({ color: 0x6a4930, roughness: 0.84 }),
    lampGlobe: new THREE.MeshStandardMaterial({
      color: 0xfff8e6,
      roughness: 0.24,
      emissive: 0xffe09c,
      emissiveIntensity: 0.90,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xdfb84c,
      roughness: 0.28,
      metalness: 0.78,
      emissive: 0x3d2e0a,
      emissiveIntensity: 0.18,
    }),
    foliageDeep: new THREE.MeshStandardMaterial({ color: 0x2f5e2c, roughness: 0.88 }),
    foliageMid: new THREE.MeshStandardMaterial({ color: 0x4b7e3e, roughness: 0.86 }),
    foliagePalm: new THREE.MeshStandardMaterial({ color: 0x568236, roughness: 0.82, side: THREE.DoubleSide }),
    citrusOrange: new THREE.MeshStandardMaterial({ color: 0xeb7f1a, roughness: 0.48 }),
    bougainvillea: new THREE.MeshStandardMaterial({ color: 0xc82a6f, roughness: 0.78 }),
    bark: new THREE.MeshStandardMaterial({ color: 0x5c4432, roughness: 0.92 }),
    plaqueMat: new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.55 }),
  };

  return _bMats;
}

/* ── Architectural & Botanical Reusable Helpers ──────────────────────────── */

function addBaroqueWindow(
  parent: THREE.Object3D,
  M: BenedettiniMats,
  x: number,
  y: number,
  w: number,
  h: number,
  ped: 'none' | 'tri' | 'seg' | 'omega' = 'omega',
  withBalcony = false,
): void {
  addBox(parent, M.limestoneTrim, w + 0.44, h + 0.36, 0.18, x, y - 0.16, 0.04, false);
  addBox(parent, M.baroqueWindow, w, h, 0.12, x, y, 0.10, false);
  const topY = y + h + 0.18;
  addBox(parent, M.limestoneTrim, w + 0.66, 0.22, 0.28, x, topY, 0.08, false);
  if (ped === 'tri') {
    const s = new THREE.Shape();
    s.moveTo(-(w + 0.68) / 2, 0);
    s.lineTo((w + 0.68) / 2, 0);
    s.lineTo(0, 0.54);
    s.closePath();
    parent.add(mkMesh(new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: false }), M.limestoneTrim, x, topY + 0.22, 0.04, false, true));
  } else if (ped === 'seg' || ped === 'omega') {
    const arch = mkMesh(
      new THREE.TorusGeometry(w * 0.44, 0.10, 6, 14, Math.PI),
      M.limestoneTrim,
      x,
      topY + 0.18,
      0.16,
      false,
      true,
    );
    arch.scale.set(1.06, ped === 'omega' ? 0.72 : 0.52, 1.0);
    parent.add(arch);
    if (ped === 'omega') {
      parent.add(mkMesh(new THREE.SphereGeometry(0.15, 8, 6), M.carraraMarble, x, topY + 0.48, 0.18, false, true));
    }
  }
  if (withBalcony) {
    const bW = w + 0.82;
    const bD = 0.78;
    addBox(parent, M.limestoneTrim, bW, 0.22, bD, x, y - 0.30, bD * 0.5, false);
    for (const sx of [-0.36, 0.36]) {
      addBox(parent, M.limestoneTrim, 0.20, 0.46, bD * 0.8, x + sx * bW, y - 0.76, bD * 0.38, false);
    }
    const rFront = mkMesh(new THREE.PlaneGeometry(bW, 0.92), M.railingAlpha, x, y + 0.38, bD, false, true);
    parent.add(rFront);
    for (const sx of [-1, 1]) {
      const rSide = mkMesh(new THREE.PlaneGeometry(bD, 0.92), M.railingAlpha, x + sx * (bW / 2), y + 0.38, bD / 2, false, true);
      rSide.rotation.y = Math.PI / 2;
      parent.add(rSide);
    }
  }
}

function addDatePalm(parent: THREE.Object3D, M: BenedettiniMats, x: number, y: number, z: number, height = 7.2, seed = 1): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const rng = mulberry32(seed * 97 + 13);
  addCyl(g, M.bark, 0.18, 0.28, height, 0, 0, 0, 8, true);
  // Textured palm trunk rings
  for (let r = 0.8; r < height - 0.5; r += 0.85) {
    addCyl(g, M.bark, 0.24 - (r / height) * 0.06, 0.25 - (r / height) * 0.06, 0.14, 0, r, 0, 7, false);
  }
  const crownY = height - 0.15;
  // Two-tier arched Canary Island date palm fronds (upper rising + lower drooping)
  for (let tier = 0; tier < 2; tier++) {
    const fronds = tier === 0 ? 8 : 10;
    for (let i = 0; i < fronds; i++) {
      const ang = (i / fronds) * Math.PI * 2 + tier * 0.32 + rng() * 0.18;
      const frond = new THREE.Group();
      frond.position.set(0, crownY + (tier === 0 ? 0.2 : -0.08), 0);
      frond.rotation.y = ang;
      const len = (tier === 0 ? 2.2 : 2.85) + rng() * 0.55;
      // Two-segment arched frond silhouette
      const seg1 = mkMesh(new THREE.BoxGeometry(0.42, 0.08, len * 0.58), M.foliagePalm, 0, 0.26, len * 0.28, false, true);
      seg1.rotation.x = tier === 0 ? -0.34 : -0.06;
      frond.add(seg1);
      const seg2 = mkMesh(
        new THREE.ConeGeometry(0.32, len * 0.62, 4),
        tier === 0 ? M.foliageMid : M.foliagePalm,
        0,
        tier === 0 ? 0.22 : -0.18,
        len * 0.72,
        false,
        true,
      );
      seg2.rotation.x = tier === 0 ? Math.PI * 0.58 : Math.PI * 0.74;
      seg2.scale.set(1.15, 1.0, 0.16);
      frond.add(seg2);
      g.add(frond);
    }
  }
  parent.add(g);
}

function addUmbrellaPine(parent: THREE.Object3D, M: BenedettiniMats, x: number, y: number, z: number, height = 9.5, radius = 3.8): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  addCyl(g, M.bark, 0.26, 0.40, height * 0.78, 0, 0, 0, 8, true);
  // Forked upper pine limbs
  for (const [bx, bz, rx, rz] of [
    [0.55, 0.35, 0.32, -0.45],
    [-0.55, -0.30, -0.28, 0.42],
    [0.15, -0.58, -0.45, -0.12],
  ] as [number, number, number, number][]) {
    const limb = mkMesh(new THREE.CylinderGeometry(0.11, 0.16, 2.2, 6), M.bark, bx, height * 0.72, bz, false, true);
    limb.rotation.set(rx, 0, rz);
    g.add(limb);
  }
  // Multi-lobed Mediterranean stone-pine umbrella canopy
  for (const [cx, cy, cz, sx, sy, sz, mat] of [
    [0, height * 0.84, 0, radius * 0.92, radius * 0.34, radius * 0.88, M.foliageDeep],
    [radius * 0.48, height * 0.87, radius * 0.26, radius * 0.62, radius * 0.28, radius * 0.58, M.foliageMid],
    [-radius * 0.46, height * 0.86, -radius * 0.22, radius * 0.64, radius * 0.30, radius * 0.60, M.foliageDeep],
    [0.12, height * 0.93, -radius * 0.36, radius * 0.58, radius * 0.26, radius * 0.54, M.foliageMid],
    [-0.18, height * 0.95, 0.32, radius * 0.52, radius * 0.24, radius * 0.52, M.foliagePalm],
  ] as [number, number, number, number, number, number, THREE.Material][]) {
    const puff = mkMesh(new THREE.DodecahedronGeometry(1.0, 1), mat, cx, cy, cz, true, true);
    puff.scale.set(sx, sy, sz);
    g.add(puff);
  }
  parent.add(g);
}

function addShadeTree(parent: THREE.Object3D, M: BenedettiniMats, x: number, y: number, z: number, scale = 1.0, flowering = false): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  addCyl(g, M.bark, 0.16 * scale, 0.24 * scale, 2.7 * scale, 0, 0, 0, 7, true);
  // Multi-clustered organic Mediterranean shade canopy
  const puffs: [number, number, number, number, THREE.Material][] = [
    [0, 3.85, 0, 1.55, M.foliageDeep],
    [0.92, 4.15, 0.55, 1.15, flowering ? M.bougainvillea : M.foliageMid],
    [-0.88, 3.95, 0.42, 1.22, M.foliageDeep],
    [0.25, 4.55, -0.78, 1.12, M.foliageMid],
    [-0.42, 4.68, 0.18, 0.96, flowering ? M.bougainvillea : M.foliagePalm],
  ];
  for (const [px, py, pz, r, mat] of puffs) {
    const m = mkMesh(new THREE.DodecahedronGeometry(r * scale, 1), mat, px * scale, py * scale, pz * scale, true, true);
    m.scale.set(1.08, 0.84, 1.04);
    g.add(m);
  }
  parent.add(g);
}

function addCitrusTree(parent: THREE.Object3D, M: BenedettiniMats, x: number, y: number, z: number, potted = false): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  let base = 0;
  if (potted) {
    addCyl(g, M.terracottaRoof, 0.42, 0.28, 0.58, 0, 0, 0, 10, false);
    addCyl(g, M.terracottaRoof, 0.46, 0.43, 0.10, 0, 0.54, 0, 10, false);
    base = 0.58;
  }
  addCyl(g, M.bark, 0.09, 0.13, 1.35, 0, base, 0, 7, false);
  for (const [cx, cy, cz, r, mat] of [
    [0, 1.95, 0, 0.85, M.foliageDeep],
    [0.42, 2.08, 0.28, 0.62, M.foliageMid],
    [-0.44, 1.98, -0.24, 0.64, M.foliageDeep],
    [0.05, 2.35, -0.18, 0.56, M.foliageMid],
  ] as [number, number, number, number, THREE.Material][]) {
    g.add(mkMesh(new THREE.DodecahedronGeometry(r, 1), mat, cx, base + cy, cz, true, true));
  }
  // Glowing Sicilian bitter oranges
  for (const [ox, oy, oz] of [
    [0.72, 2.15, 0.45],
    [-0.68, 1.95, 0.52],
    [0.25, 2.55, -0.62],
    [-0.45, 2.35, -0.52],
    [0.62, 1.72, -0.42],
  ] as [number, number, number][]) {
    g.add(mkMesh(new THREE.SphereGeometry(0.11, 6, 6), M.citrusOrange, ox, base + oy, oz, false, false));
  }
  parent.add(g);
}

function addCypress(parent: THREE.Object3D, M: BenedettiniMats, x: number, y: number, z: number, height = 6.2): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  addCyl(g, M.bark, 0.11, 0.15, 1.0, 0, 0, 0, 6, false);
  // Layered organic Tuscan cypress profile
  const tiers = 5;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const r = (1 - t * 0.72) * 0.76;
    const h = (height / tiers) * 1.45;
    const cy = 0.8 + t * (height - 1.1);
    const seg = mkMesh(new THREE.DodecahedronGeometry(r, 1), i % 2 === 0 ? M.foliageDeep : M.foliageMid, 0, cy + h * 0.45, 0, true, true);
    seg.scale.set(0.95, h / Math.max(0.25, r * 1.35), 0.95);
    g.add(seg);
  }
  parent.add(g);
}

function addCataniaLamp(parent: THREE.Object3D, M: BenedettiniMats, x: number, y: number, z: number, height = 4.2): void {
  addCyl(parent, M.wroughtIron, 0.10, 0.18, 0.75, x, y, z, 8, false);
  addCyl(parent, M.wroughtIron, 0.05, 0.08, height - 0.75, x, y + 0.75, z, 8, false);
  parent.add(mkMesh(new THREE.SphereGeometry(0.24, 10, 8), M.lampGlobe, x, y + height + 0.16, z, false, false));
}

function addStoneBench(parent: THREE.Object3D, M: BenedettiniMats, x: number, y: number, z: number, ry = 0): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  addBox(g, M.limestoneTrim, 2.1, 0.12, 0.58, 0, 0.44, 0, false);
  addBox(g, M.limestoneTrim, 0.22, 0.44, 0.48, -0.78, 0, 0, false);
  addBox(g, M.limestoneTrim, 0.22, 0.44, 0.48, 0.78, 0, 0, false);
  parent.add(g);
}

/* ═══════════════════════════════════════════════════════════════════════════
 * MAIN BUILDER: buildBenedettiniModule
 * ═══════════════════════════════════════════════════════════════════════════ */

export function buildBenedettiniModule(
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl = false,
): THREE.Group {
  const M = getBenedettiniMats();
  const root = new THREE.Group();
  root.name = 'benedettini-piazza-dante-module';
  root.position.set(BENEDETTINI_ORIGIN.x, 0, BENEDETTINI_ORIGIN.z);

  const BM = BENEDETTINI_METRICS;
  const OX = BENEDETTINI_ORIGIN.x;
  const OZ = BENEDETTINI_ORIGIN.z;

  const pushLocalAABB = (cx: number, cz: number, w: number, d: number) => {
    colliders.push({
      minX: OX + cx - w * 0.5,
      maxX: OX + cx + w * 0.5,
      minZ: OZ + cz - d * 0.5,
      maxZ: OZ + cz + d * 0.5,
    });
  };
  const pushLocalCircle = (cx: number, cz: number, r: number) => {
    circles.push({ x: OX + cx, z: OZ + cz, r });
  };

  /* ─────────────────────────────────────────────────────────────────────────
   * 1. GROUND PLATFORMS, PIAZZA DANTE & SWEEPING MONUMENTAL STAIRCASE
   * ───────────────────────────────────────────────────────────────────────── */

  // Clean Piazza Dante basalt/limestone base terrace (fitted tightly inside the perimeter streets!)
  addBox(root, M.piazzaPaving, 128, BM.piazzaY, 94, 0, 0, -16, false);

  // Elevated Sagrato & Monastery plinth (y = 1.65)
  addBox(root, M.piazzaPaving, 63.5, BM.sagratoY, 69.5, -9.3, 0, -10.5, false);
  // Retaining limestone wall face along east Sagrato edge north & south of staircase
  addBox(root, M.siracusaLimestone, 0.7, BM.sagratoY + 0.55, 11.0, 22.3, 0, -39.5, true);
  addBox(root, M.limestoneTrim, 0.9, 0.18, 11.4, 22.3, BM.sagratoY + 0.55, -39.5, false);

  // Sweeping 8-step monumental limestone staircase climbing from Piazza Dante (lx = 28.6) up to Sagrato (lx = 22.4)
  const stairSteps = 8;
  const stairSpanX = BM.stairsMaxLx - BM.stairsMinLx;
  const stairZLen = BM.stairsMaxLz - BM.stairsMinLz;
  const stairMidZ = (BM.stairsMinLz + BM.stairsMaxLz) * 0.5;
  for (let i = 0; i < stairSteps; i++) {
    const t = (i + 1) / stairSteps;
    const stepH = BM.piazzaY + t * (BM.sagratoY - BM.piazzaY);
    const stepXEnd = BM.stairsMaxLx - (i / stairSteps) * stairSpanX;
    const stepW = stepXEnd - BM.stairsMinLx;
    const stepCx = BM.stairsMinLx + stepW * 0.5;
    addBox(root, i % 2 === 0 ? M.limestoneTrim : M.siracusaLimestone, stepW, stepH, stairZLen, stepCx, 0, stairMidZ, false);
  }
  // Flanking carved stone staircase cheek walls & monumental obelisk lamp piers!
  for (const sz of [BM.stairsMinLz - 0.5, BM.stairsMaxLz + 0.5]) {
    addBox(root, M.siracusaLimestone, stairSpanX + 0.8, BM.sagratoY + 0.6, 0.9, (BM.stairsMinLx + BM.stairsMaxLx) * 0.5, 0, sz);
    addBox(root, M.limestoneTrim, 1.35, 2.6, 1.35, BM.stairsMaxLx + 0.3, BM.piazzaY, sz);
    addCyl(root, M.basaltStone, 0.18, 0.42, 1.85, BM.stairsMaxLx + 0.3, BM.piazzaY + 2.6, sz, 4);
    root.add(mkMesh(new THREE.SphereGeometry(0.28, 10, 8), M.lampGlobe, BM.stairsMaxLx + 0.3, BM.piazzaY + 4.7, sz, false, false));
    pushLocalCircle(BM.stairsMaxLx + 0.3, sz, 0.85);
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * 2. PIAZZA DANTE ALIGHIERI — GARDEN PARTERRES & STEFANO ITTAR'S ESEDRA
   * ───────────────────────────────────────────────────────────────────────── */

  // Semicircular ornamental limestone paving compass accent in Piazza Dante center
  const plazaDisc = mkMesh(
    new THREE.CircleGeometry(19.5, 32),
    M.cloisterPaving,
    BM.piazzaCenterLx,
    BM.piazzaY + 0.02,
    BM.piazzaCenterLz,
    false,
    true,
  );
  plazaDisc.rotation.x = -Math.PI / 2;
  root.add(plazaDisc);
  const compassRing = mkMesh(
    new THREE.RingGeometry(18.6, 19.6, 32),
    M.basaltStone,
    BM.piazzaCenterLx,
    BM.piazzaY + 0.03,
    BM.piazzaCenterLz,
    false,
    true,
  );
  compassRing.rotation.x = -Math.PI / 2;
  root.add(compassRing);

  // Two symmetrical shaded Mediterranean tree parterres flanking Piazza Dante (leaving central axis wide open!)
  for (const [px, pz, r] of [
    [39.5, -10.0, 5.2],
    [39.5, 19.5, 5.2],
  ] as [number, number, number][]) {
    addCyl(root, M.limestoneTrim, r + 0.35, r + 0.45, 0.38, px, BM.piazzaY, pz, 20, false);
    addCyl(root, M.lawnGrass, r, r, 0.42, px, BM.piazzaY, pz, 20, false);
    addShadeTree(root, M, px - 1.6, BM.piazzaY + 0.4, pz - 1.2, 1.05, false);
    addDatePalm(root, M, px + 1.8, BM.piazzaY + 0.4, pz + 1.1, 7.6, Math.round(Math.abs(pz)));
    // Carved stone benches tucked around the shaded flowerbeds
    addStoneBench(root, M, px - r - 1.1, BM.piazzaY, pz, Math.PI / 2);
    addStoneBench(root, M, px + r + 1.1, BM.piazzaY, pz, -Math.PI / 2);
    pushLocalCircle(px, pz, r + 0.4);
  }

  // Ornate Catania streetlamps & lava-stone pedestrian bollards curving around Piazza Dante
  for (let i = -3; i <= 3; i++) {
    const ang = (i / 3.4) * (Math.PI * 0.42);
    const lx = BM.piazzaCenterLx + Math.cos(ang) * 18.2;
    const lz = BM.piazzaCenterLz + Math.sin(ang) * 18.2;
    addCataniaLamp(root, M, lx, BM.piazzaY, lz, 4.4);
    pushLocalCircle(lx, lz, 0.32);
  }

  // STEFANO ITTAR'S SEMICIRCULAR BAROQUE ESEDRA (3 symmetrical curved palaces along the EAST arc of Piazza Dante!)
  // Leaves 2 open road/pedestrian portals at ang ≈ -36° (NE -> Via Gesuiti) and ang ≈ +36° (SE -> Via Teatro Greco)!
  const esedraSectors: Array<{ startDeg: number; endDeg: number; segs: number; height: number; isCenter: boolean }> = [
    { startDeg: -72, endDeg: -42, segs: 2, height: 11.8, isCenter: false }, // North Esedra Palace
    { startDeg: -28, endDeg: 28, segs: 4, height: 13.6, isCenter: true },    // Grand Central Esedra Palace
    { startDeg: 42, endDeg: 72, segs: 2, height: 11.8, isCenter: false },   // South Esedra Palace
  ];

  for (const sector of esedraSectors) {
    const stepDeg = (sector.endDeg - sector.startDeg) / sector.segs;
    const midR = (BM.esedraInnerR + BM.esedraOuterR) * 0.5;
    const depth = BM.esedraOuterR - BM.esedraInnerR; // 7.0 m
    for (let s = 0; s < sector.segs; s++) {
      const a0 = ((sector.startDeg + s * stepDeg) * Math.PI) / 180;
      const a1 = ((sector.startDeg + (s + 1) * stepDeg) * Math.PI) / 180;
      const aMid = (a0 + a1) * 0.5;
      const chordW = 2 * midR * Math.sin((a1 - a0) * 0.5) + 0.55;
      const cx = BM.piazzaCenterLx + Math.cos(aMid) * midR;
      const cz = BM.piazzaCenterLz + Math.sin(aMid) * midR;

      const bay = new THREE.Group();
      bay.position.set(cx, BM.piazzaY, cz);
      // Local +Z faces inward toward Piazza Dante center!
      bay.rotation.y = Math.atan2(BM.piazzaCenterLx - cx, BM.piazzaCenterLz - cz);

      const H = sector.height;
      addBox(bay, sector.isCenter ? M.warmOchreStucco : M.volcanicStucco, chordW, H, depth, 0, 0, 0, !isSoftwareGl);
      addBox(bay, M.limestoneTrim, chordW + 0.2, 0.55, depth + 0.2, 0, 0, 0, false);
      addBox(bay, M.limestoneTrim, chordW + 0.35, 0.34, depth + 0.35, 0, 4.2, 0, false);
      addBox(bay, M.limestoneTrim, chordW + 0.65, 0.58, depth + 0.65, 0, H - 0.55, 0, false);
      addBox(bay, M.terracottaRoof, chordW - 0.1, 1.35, depth - 0.2, 0, H, 0, false);

      // Front facade facing Piazza Dante (local +Z = depth/2)
      const fz = depth * 0.5;
      const wall = new THREE.Group();
      wall.position.set(0, 0, fz);
      bay.add(wall);
      // Rusticated limestone pilasters & arched ground-floor shopfront bay
      for (const px of [-chordW * 0.44, chordW * 0.44]) {
        addBox(wall, M.siracusaLimestone, 0.62, H - 0.6, 0.24, px, 0, 0.08, false);
      }
      addBox(wall, M.baroqueWindow, 2.1, 2.9, 0.12, 0, 0.12, 0.08, false);
      const portalArch = mkMesh(new THREE.TorusGeometry(1.15, 0.15, 6, 14, Math.PI), M.limestoneTrim, 0, 3.0, 0.12, false, true);
      wall.add(portalArch);
      // Piano Nobile Baroque window + wrought-iron balcony
      addBaroqueWindow(wall, M, 0, 5.1, 1.45, 2.85, sector.isCenter ? 'omega' : 'seg', true);
      // Attic floor window (on central palace)
      if (sector.isCenter) {
        addBaroqueWindow(wall, M, 0, 9.6, 1.32, 2.35, 'tri', false);
      }

      root.add(bay);
      pushLocalAABB(cx, cz, Math.max(depth, chordW * 0.82), Math.max(depth, chordW * 0.82));
    }
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * 3. CHIESA DI SAN NICOLÒ L'ARENA (South-Center, Facing EAST into Piazza Dante!)
   * ───────────────────────────────────────────────────────────────────────── */
  {
    const C = BM.church;
    const chGrp = new THREE.Group();
    chGrp.position.set(0, BM.sagratoY, C.centerLz);
    root.add(chGrp);

    // Colossal Latin-cross nave body (x: -26 .. +19.5)
    const naveW = 45.5;
    const naveD = 23.0;
    const naveH = 21.5;
    const naveCx = -3.25;
    addBox(chGrp, M.siracusaLimestone, naveW, naveH, naveD, naveCx, 0, 0, !isSoftwareGl);
    // Clerestory roof ridge & terracotta pitched roof
    addBox(chGrp, M.limestoneTrim, naveW + 0.9, 0.85, naveD + 0.9, naveCx, naveH - 0.7, 0, false);
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-naveD * 0.5, 0);
    roofShape.lineTo(naveD * 0.5, 0);
    roofShape.lineTo(0, 4.4);
    roofShape.closePath();
    const naveRoofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: naveW - 1.2, bevelEnabled: false });
    naveRoofGeo.rotateY(Math.PI / 2);
    naveRoofGeo.translate(naveCx - (naveW - 1.2) * 0.5, naveH, 0);
    chGrp.add(mkMesh(naveRoofGeo, M.terracottaRoof, 0, 0, 0, false, true));

    // Monumental Transept crossing (x = -7.5, spanning ±16.5m in Z) & semicircular west Apse
    addBox(chGrp, M.siracusaLimestone, 15.5, 20.5, 33.0, C.domeLx, 0, 0, !isSoftwareGl);
    addBox(chGrp, M.terracottaRoof, 15.8, 1.4, 33.4, C.domeLx, 20.5, 0, false);
    addCyl(chGrp, M.siracusaLimestone, 7.6, 7.8, 18.0, -26.2, 0, 0, 16, !isSoftwareGl);
    const apseCap = mkMesh(new THREE.SphereGeometry(7.7, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), M.terracottaRoof, -26.2, 18.0, 0, false, true);
    chGrp.add(apseCap);

    // Side clerestory Baroque windows & pilasters along South flank (facing Via Teatro Greco / Via Biblioteca!)
    for (let sx = -19; sx <= 14; sx += 5.5) {
      addBox(chGrp, M.limestoneTrim, 0.9, naveH - 1.0, 0.35, sx, 0, naveD * 0.5 + 0.12, false);
      addBox(chGrp, M.baroqueWindow, 2.2, 4.2, 0.18, sx + 2.75, 11.5, naveD * 0.5 + 0.10, false);
      addBox(chGrp, M.limestoneTrim, 2.8, 0.35, 0.35, sx + 2.75, 15.8, naveD * 0.5 + 0.16, false);
    }

    // STEFANO ITTAR'S MONUMENTAL BAROQUE DOME (CUPOLA DI SAN NICOLÒ L'ARENA — slender 62m landmark!)
    const domeGrp = new THREE.Group();
    domeGrp.position.set(C.domeLx, naveH + 0.2, 0);
    chGrp.add(domeGrp);
    // Square attic plinth
    addBox(domeGrp, M.siracusaLimestone, 16.4, 2.8, 16.4, 0, 0, 0, false);
    // High windowed drum ringed by 16 paired Corinthian pilasters
    const drumR = 7.4;
    const drumH = 9.2;
    addCyl(domeGrp, M.siracusaLimestone, drumR, drumR + 0.28, drumH, 0, 2.8, 0, 24, !isSoftwareGl);
    addCyl(domeGrp, M.limestoneTrim, drumR + 0.52, drumR + 0.52, 0.85, 0, 2.8 + drumH, 0, 24, false);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const px = Math.cos(a) * (drumR + 0.22);
      const pz = Math.sin(a) * (drumR + 0.22);
      const pil = mkMesh(new THREE.BoxGeometry(0.50, drumH - 0.5, 0.58), M.limestoneTrim, px, 2.8 + drumH * 0.5, pz, false, true);
      pil.rotation.y = -a;
      domeGrp.add(pil);
      if (i % 2 === 0) {
        const wa = a + Math.PI / 16;
        const win = mkMesh(
          new THREE.BoxGeometry(0.22, 4.6, 1.75),
          M.baroqueWindow,
          Math.cos(wa) * (drumR + 0.12),
          2.8 + drumH * 0.52,
          Math.sin(wa) * (drumR + 0.12),
          false,
          false,
        );
        win.rotation.y = -wa;
        domeGrp.add(win);
      }
    }
    // Tall, graceful ribbed Baroque cupola
    const cupolaY = 2.8 + drumH + 0.55;
    const cupola = mkMesh(
      new THREE.SphereGeometry(drumR - 0.1, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
      M.domeLead,
      0,
      cupolaY,
      0,
      !isSoftwareGl,
      true,
    );
    cupola.scale.set(1.0, 1.34, 1.0);
    domeGrp.add(cupola);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI;
      const rib = mkMesh(new THREE.TorusGeometry(drumR - 0.02, 0.20, 6, 20, Math.PI), M.limestoneTrim, 0, cupolaY, 0, false, true);
      rib.rotation.y = a;
      rib.scale.set(1.0, 1.34, 1.0);
      domeGrp.add(rib);
    }
    // Crowning colonnaded lantern + gilt cross
    const lanternY = cupolaY + drumR * 1.32;
    addCyl(domeGrp, M.siracusaLimestone, 2.0, 2.2, 4.8, 0, lanternY, 0, 12, false);
    const lCap = mkMesh(new THREE.ConeGeometry(2.2, 2.8, 12), M.domeLead, 0, lanternY + 6.1, 0, false, true);
    domeGrp.add(lCap);
    addCyl(domeGrp, M.gold, 0.12, 0.12, 2.8, 0, lanternY + 7.4, 0, 6, false);
    addBox(domeGrp, M.gold, 1.4, 0.16, 0.16, 0, lanternY + 9.2, 0, false);

    // ICONIC UNFINISHED MONUMENTAL FACADE OF SAN NICOLÒ L'ARENA (lx = +19.5, facing EAST +X onto Piazza Dante!)
    const facade = new THREE.Group();
    facade.position.set(C.facadeLx, 0, 0);
    facade.rotation.y = Math.PI / 2; // local +Z now points EAST (+X) directly into Piazza Dante!
    chGrp.add(facade);

    // Raw unfinished masonry upper facade wall with stepped Baroque frontispiece & broken attic gable
    addBox(facade, M.unfinishedMasonry, 25.5, 21.8, 1.6, 0, 0, -0.45, !isSoftwareGl);
    // Stepped incomplete upper frontispiece piers flanking the gable roof cleanly (no flat floating billboard!)
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-12.7, 0);
    gableShape.lineTo(12.7, 0);
    gableShape.lineTo(11.4, 1.4);
    gableShape.lineTo(7.2, 1.6);
    gableShape.lineTo(6.2, 3.8);
    gableShape.lineTo(0, 4.7);
    gableShape.lineTo(-6.2, 3.8);
    gableShape.lineTo(-7.2, 1.6);
    gableShape.lineTo(-11.4, 1.4);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 1.5, bevelEnabled: false });
    facade.add(mkMesh(gableGeo, M.unfinishedMasonry, 0, 21.6, -1.2, false, true));

    // Warm limestone ashlar lower order cladding up to the broken entablature
    addBox(facade, M.siracusaLimestone, 25.8, 12.2, 0.55, 0, 0, 0.28, false);
    // Molded stepped podium plinth across the entire facade base
    addBox(facade, M.limestoneTrim, 26.4, 0.42, 1.45, 0, 0, 0.65, false);
    // Broken / unfinished upper cornice fragments
    addBox(facade, M.limestoneTrim, 7.6, 0.95, 1.15, -9.2, 12.1, 0.48, false);
    addBox(facade, M.limestoneTrim, 7.6, 0.95, 1.15, 9.2, 12.1, 0.48, false);

    // 8 SIGNATURE PAIRED TRUNCATED CYLINDRICAL COLUMNS ON MASSIVE SCULPTED PEDESTALS!
    const colPositions: Array<{ x: number; colH: number }> = [
      { x: -10.4, colH: 7.4 },
      { x: -7.5, colH: 8.6 },
      { x: -4.4, colH: 9.8 },
      { x: -2.6, colH: 10.4 },
      { x: 2.6, colH: 10.4 },
      { x: 4.4, colH: 9.8 },
      { x: 7.5, colH: 8.6 },
      { x: 10.4, colH: 7.4 },
    ];
    for (const c of colPositions) {
      // Massive sculpted Baroque stone pedestal with molded base, sunken panel & cornice cap
      addBox(facade, M.limestoneTrim, 2.30, 0.55, 2.48, c.x, 0, 1.38, false);
      addBox(facade, M.siracusaLimestone, 1.98, 3.05, 2.16, c.x, 0.55, 1.38, true);
      addBox(facade, M.limestoneTrim, 1.32, 2.15, 0.14, c.x, 1.0, 2.45, false);
      addBox(facade, M.limestoneTrim, 2.28, 0.44, 2.46, c.x, 3.60, 1.38, false);
      // Huge smooth truncated cylindrical Siracusa limestone column shaft (broken off cleanly without capital!)
      addCyl(facade, M.siracusaLimestone, 0.72, 0.82, c.colH, c.x, 4.04, 1.38, 16, !isSoftwareGl);
      addCyl(facade, M.limestoneTrim, 0.90, 0.95, 0.34, c.x, 4.04, 1.38, 16, false);
    }

    // Grand Central Baroque Bronze Portal + Flanking Side Portals + Carved Oval Relief Medallions
    addBox(facade, M.limestoneTrim, 4.4, 7.6, 0.75, 0, 0, 0.55, false);
    addBox(facade, M.bronzeDoor, 3.2, 6.2, 0.25, 0, 0.1, 0.88, false);
    addBox(facade, M.limestoneTrim, 5.2, 0.55, 1.05, 0, 7.4, 0.65, false);
    const centPed = mkMesh(new THREE.TorusGeometry(1.75, 0.26, 8, 18, Math.PI), M.limestoneTrim, 0, 7.85, 0.78, false, true);
    centPed.scale.set(1.15, 0.68, 1.0);
    facade.add(centPed);
    // Benedictine coat of arms above main doorway
    const shield = mkMesh(new THREE.SphereGeometry(0.68, 12, 10), M.carraraMarble, 0, 8.95, 0.85, false, true);
    shield.scale.set(0.95, 1.25, 0.36);
    facade.add(shield);
    // Unfinished arched upper central window recess
    addBox(facade, M.baroqueWindow, 3.4, 5.4, 0.25, 0, 14.5, 0.38, false);
    addBox(facade, M.limestoneTrim, 4.2, 0.45, 0.65, 0, 14.1, 0.48, false);

    // Side portals between outer pairs of truncated columns
    for (const sx of [-5.95, 5.95]) {
      addBox(facade, M.limestoneTrim, 2.4, 5.1, 0.62, sx, 0, 0.50, false);
      addBox(facade, M.bronzeDoor, 1.75, 4.2, 0.22, sx, 0.1, 0.78, false);
      addBox(facade, M.limestoneTrim, 2.8, 0.38, 0.78, sx, 5.0, 0.58, false);
      // Sculpted oval medallion above side portal
      const med = mkMesh(new THREE.CylinderGeometry(0.72, 0.72, 0.22, 14), M.carraraMarble, sx, 7.6, 0.58, false, true);
      med.rotation.x = Math.PI / 2;
      facade.add(med);
    }

    // Church collider
    pushLocalAABB(naveCx, C.centerLz, naveW + 2.5, naveD + 1.5);
    pushLocalAABB(C.domeLx, C.centerLz, 16.5, 33.5);
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * 4. MONASTERO DEI BENEDETTINI (UNICT DiSUM) — FACCIATA ORIENTALE,
   *    CHIOSTRO DI LEVANTE (CAFFÉHAUS) & CHIOSTRO DI PONENTE (DEI MARMI)
   *    (100% WALKABLE FROM PIAZZA DANTE THROUGH OPEN VAULTED PORTALS!)
   * ───────────────────────────────────────────────────────────────────────── */
  {
    const CL = BM.chiostroLevante;
    const CP = BM.chiostroPonente;
    const baseY = BM.cloisterY;
    const wingH = 13.8; // Two-story monumental Baroque monastery wings
    const galleryH = 4.6;

    // Cloister geometric courtyard pavements
    addBox(root, M.cloisterPaving, 21.0, 0.08, 33.0, CL.cx, baseY, CL.cz, false);
    addBox(root, M.cloisterPaving, 33.0, 0.08, 33.0, CP.cx, baseY, CP.cz, false);

    // Helper: build a walkable 2-story Monastery wing with SOLID rusticated exterior Baroque ground walls
    // (split cleanly around walkable vaulted entrance portals!) and OPEN arched cloister colonnades facing the courtyards!
    const addCloisterWing = (
      x0: number,
      z0: number,
      x1: number,
      z1: number,
      thickness: number,
      colMat: THREE.Material,
      wallMat: THREE.Material,
      doorGapCenter?: number, // open wide archway along the wing length
      doorGapHalfW = 2.6,
      addCollider = true,
      solidGroundSide: 'none' | 'posX' | 'negX' | 'both' = 'posX',
    ) => {
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      const ang = Math.atan2(dx, dz); // local +Z runs along wing length; local +X is to the left of (x0->x1)
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;

      const wg = new THREE.Group();
      wg.position.set(mx, baseY, mz);
      wg.rotation.y = ang;
      root.add(wg);

      // Upper Piano Nobile Baroque body (y = galleryH .. wingH) spans continuously above arches & open portals!
      const upperH = wingH - galleryH;
      addBox(wg, wallMat, thickness, upperH, len, 0, galleryH, 0, !isSoftwareGl);
      addBox(wg, M.limestoneTrim, thickness + 0.58, 0.38, len + 0.25, 0, galleryH - 0.16, 0, false);
      addBox(wg, M.limestoneTrim, thickness + 0.88, 0.58, len + 0.35, 0, wingH - 0.54, 0, false);
      addBox(wg, M.terracottaRoof, thickness + 0.32, 1.55, len + 0.2, 0, wingH, 0, false);

      // Build solid rusticated Baroque ground-floor masonry walls on exterior face(s), leaving the walkthrough portal 100% open!
      const buildSolidWallFace = (sideSign: 1 | -1) => {
        const wallThick = 0.95;
        const wx = sideSign * (thickness * 0.5 - wallThick * 0.5);
        const spans: [number, number][] =
          doorGapCenter === undefined
            ? [[-len * 0.5, len * 0.5]]
            : [
                [-len * 0.5, doorGapCenter - doorGapHalfW],
                [doorGapCenter + doorGapHalfW, len * 0.5],
              ];
        for (const [zA, zB] of spans) {
          const sLen = zB - zA;
          if (sLen < 0.8) continue;
          const zMid = (zA + zB) * 0.5;
          // Ashlar ground story wall + molded limestone socle plinth
          addBox(wg, wallMat, wallThick, galleryH, sLen, wx, 0, zMid, !isSoftwareGl);
          addBox(wg, M.siracusaLimestone, wallThick + 0.18, 0.88, sLen + 0.08, wx, 0, zMid, false);
          // Rusticated limestone pilasters & framed ground-floor Baroque windows
          const subWin = Math.max(1, Math.round(sLen / 4.4));
          const stepW = sLen / subWin;
          for (let i = 0; i < subWin; i++) {
            const wz = zA + (i + 0.5) * stepW;
            const gf = new THREE.Group();
            gf.position.set(sideSign * (thickness * 0.5), 0, wz);
            gf.rotation.y = sideSign > 0 ? Math.PI / 2 : -Math.PI / 2;
            wg.add(gf);
            addBox(gf, M.siracusaLimestone, 0.58, galleryH - 0.2, 0.22, -stepW * 0.46, 0, 0.06, false);
            if (stepW >= 2.8) {
              addBaroqueWindow(gf, M, 0, 1.35, 1.25, 2.05, 'seg', false);
            }
          }
        }
        // Vaulted archway lintel over the open walkthrough portal
        if (doorGapCenter !== undefined) {
          addBox(wg, M.siracusaLimestone, wallThick + 0.16, 0.72, doorGapHalfW * 2 + 0.6, wx, galleryH - 0.72, doorGapCenter, false);
          const pArch = mkMesh(
            new THREE.TorusGeometry(doorGapHalfW * 0.88, 0.22, 8, 16, Math.PI),
            M.limestoneTrim,
            sideSign * (thickness * 0.5 + 0.04),
            galleryH - 1.55,
            doorGapCenter,
            false,
            true,
          );
          pArch.rotation.y = Math.PI / 2;
          pArch.scale.set(1.0, 0.62, 1.0);
          wg.add(pArch);
        }
      };

      // Build open Baroque semicircular arched cloister colonnade on interior courtyard face(s)
      const buildArcadeFace = (sideSign: 1 | -1) => {
        const ax = sideSign * (thickness * 0.43);
        const nBays = Math.max(3, Math.round(len / 3.4));
        const bayL = len / nBays;
        // Continuous molded stone spandrel fascia along the top of the cloister arcade
        addBox(wg, M.siracusaLimestone, 0.52, 0.88, len, ax, galleryH - 0.88, 0, false);
        for (let i = 0; i <= nBays; i++) {
          const pz = -len * 0.5 + i * bayL;
          if (doorGapCenter !== undefined && Math.abs(pz - doorGapCenter) < doorGapHalfW - 0.3) continue;
          // Pedestal plinth + Tuscan column shaft + molded stone capital
          addBox(wg, M.limestoneTrim, 0.68, 0.42, 0.68, ax, 0, pz, false);
          addCyl(wg, colMat, 0.24, 0.29, galleryH - 1.32, ax, 0.42, pz, 12, !isSoftwareGl);
          addBox(wg, M.limestoneTrim, 0.66, 0.24, 0.66, ax, galleryH - 0.92, pz, false);
          if (i < nBays) {
            const midPz = pz + bayL * 0.5;
            const inGap = doorGapCenter !== undefined && Math.abs(midPz - doorGapCenter) < doorGapHalfW - 0.1;
            const archR = inGap ? Math.min(doorGapHalfW * 0.82, bayL * 0.48) : bayL * 0.44;
            const arch = mkMesh(
              new THREE.TorusGeometry(archR, 0.18, 8, 16, Math.PI),
              M.limestoneTrim,
              ax,
              galleryH - 1.15,
              midPz,
              false,
              true,
            );
            arch.rotation.y = Math.PI / 2;
            arch.scale.set(1.0, 0.72, 1.0);
            wg.add(arch);
          }
        }
      };

      if (solidGroundSide === 'posX' || solidGroundSide === 'both') buildSolidWallFace(1);
      else buildArcadeFace(1);

      if (solidGroundSide === 'negX' || solidGroundSide === 'both') buildSolidWallFace(-1);
      else buildArcadeFace(-1);

      // Upper Baroque windows facing both sides of the wing (with carved limestone pilasters between bays!)
      const nWin = Math.max(2, Math.round(len / 4.4));
      for (let i = 0; i < nWin; i++) {
        const wz = -len * 0.5 + ((i + 0.5) / nWin) * len;
        for (const side of [-1, 1]) {
          const wf = new THREE.Group();
          wf.position.set(side * (thickness * 0.5), 0, wz);
          wf.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
          wg.add(wf);
          addBox(wf, M.siracusaLimestone, 0.52, upperH - 0.6, 0.20, -(len / nWin) * 0.48, galleryH, 0.06, false);
          addBaroqueWindow(wf, M, 0, galleryH + 1.4, 1.35, 2.75, 'omega', side > 0);
          addBaroqueWindow(wf, M, 0, galleryH + 5.4, 1.22, 2.15, 'tri', false);
        }
      }

      // Split ground-floor colliders cleanly around any open walkable archway portal!
      if (addCollider) {
        const isNS = Math.abs(dz) > Math.abs(dx);
        if (doorGapCenter === undefined) {
          pushLocalAABB(mx, mz, isNS ? thickness : len, isNS ? len : thickness);
        } else {
          // Segment A: before gap
          const segALen = len * 0.5 + doorGapCenter - doorGapHalfW;
          if (segALen > 1.0) {
            const aOff = -len * 0.5 + segALen * 0.5;
            const ax = mx + Math.sin(ang) * aOff;
            const az = mz + Math.cos(ang) * aOff;
            pushLocalAABB(ax, az, isNS ? thickness : segALen, isNS ? segALen : thickness);
          }
          // Segment B: after gap
          const segBLen = len * 0.5 - (doorGapCenter + doorGapHalfW);
          if (segBLen > 1.0) {
            const bOff = len * 0.5 - segBLen * 0.5;
            const bx = mx + Math.sin(ang) * bOff;
            const bz = mz + Math.cos(ang) * bOff;
            pushLocalAABB(bx, bz, isNS ? thickness : segBLen, isNS ? segBLen : thickness);
          }
        }
      }
    };

    // Note on local +X of addCloisterWing(x0, z0, x1, z1):
    // When going South (+Z: dz > 0, ang = 0): local +X = world +X (East), local -X = world -X (West).
    // When going East (+X: dx > 0, ang = +PI/2): local +X = world -Z (North), local -X = world +Z (South).

    // 4A. MONUMENTAL EAST BAROQUE FACADE ON PIAZZA DANTE (solid ground wall on +X East, open arcade on -X Levante!)
    addCloisterWing(19.2, -44.2, 19.2, -6.2, 4.2, M.siracusaLimestone, M.volcanicStucco, -1.8, 3.0, true, 'posX');
    // Grand Baroque entrance portal surround + UNICT UNESCO marble plaque facing Piazza Dante (+X)
    const entryPortal = new THREE.Group();
    entryPortal.position.set(21.4, baseY, -27.0);
    entryPortal.rotation.y = Math.PI / 2;
    root.add(entryPortal);
    for (const sx of [-2.4, 2.4]) {
      addBox(entryPortal, M.siracusaLimestone, 1.05, 5.2, 0.85, sx, 0, 0, true);
      addCyl(entryPortal, M.carraraMarble, 0.34, 0.38, 4.8, sx, 0.2, 0.48, 12, false);
    }
    addBox(entryPortal, M.limestoneTrim, 6.2, 0.72, 1.15, 0, 5.1, 0.15, false);
    addBox(entryPortal, M.plaqueMat, 4.2, 1.05, 0.14, 0, 5.95, 0.42, false);
    // Roof balustrade with carved Baroque stone urns crowning the East Monastery facade
    for (let uz = -42.5; uz <= -8.0; uz += 4.2) {
      addBox(root, M.limestoneTrim, 0.45, 0.95, 3.6, 21.1, baseY + wingH, uz, false);
      addCyl(root, M.carraraMarble, 0.24, 0.16, 0.65, 21.1, baseY + wingH + 0.95, uz, 8, false);
    }

    // 4B. CENTRAL SPINE WING BETWEEN CHIOSTRO DI LEVANTE & CHIOSTRO DI PONENTE (open arcades on BOTH cloister sides!)
    addCloisterWing(-3.8, -44.2, -3.8, -9.8, 4.2, M.carraraMarble, M.volcanicStucco, 0.0, 3.2, true, 'none');

    // 4C. NORTH BAROQUE MONASTERY WING (solid ground wall facing Giardino dei Novizi +X=North, open cloister arcade facing South!)
    addCloisterWing(-39.5, -44.2, -5.8, -44.2, 4.2, M.carraraMarble, M.volcanicStucco, 0.6, 3.0, true, 'posX');
    addCloisterWing(-1.8, -44.2, 17.5, -44.2, 4.2, M.siracusaLimestone, M.volcanicStucco, 0.3, 3.0, true, 'posX');

    // 4D. SOUTH CLOISTER WING BORDERING CHURCH NORTH FLANK (solid ground wall on South -X, open arcade on North +X into Cloisters!)
    addCloisterWing(-39.5, -9.8, 17.5, -9.8, 3.8, M.siracusaLimestone, M.volcanicStucco, undefined, 0, true, 'negX');

    // 4E. WEST WING OF CHIOSTRO DI PONENTE (open marble arcade on East +X into Ponente, solid ground wall on West -X facing Giardino Pensile!)
    addCloisterWing(-38.8, -44.2, -38.8, -9.8, 3.8, M.carraraMarble, M.warmOchreStucco, 0.0, 3.2, true, 'negX');

    // BAROQUE CLOCK & BELL PAVILION rising proudly atop the NW Monastery corner (-38.8, -44.2)
    {
      const tx = -38.8;
      const tz = -44.2;
      const ty = baseY + wingH;
      addBox(root, M.siracusaLimestone, 6.2, 6.5, 6.2, tx, ty, tz, !isSoftwareGl);
      addBox(root, M.limestoneTrim, 6.8, 0.6, 6.8, tx, ty + 6.4, tz, false);
      // Clock face medallion facing East & North
      for (const [ox, oz, ry] of [
        [3.18, 0, Math.PI / 2],
        [0, -3.18, Math.PI],
      ] as [number, number, number][]) {
        const dial = mkMesh(new THREE.CylinderGeometry(1.15, 1.15, 0.14, 16), M.carraraMarble, tx + ox, ty + 3.4, tz + oz, false, false);
        dial.rotation.z = ry === Math.PI / 2 ? Math.PI / 2 : 0;
        dial.rotation.x = ry === Math.PI ? Math.PI / 2 : 0;
        root.add(dial);
      }
      const belfry = mkMesh(new THREE.ConeGeometry(3.4, 4.2, 8), M.terracottaRoof, tx, ty + 9.0, tz, false, true);
      root.add(belfry);
      addCyl(root, M.gold, 0.08, 0.10, 1.6, tx, ty + 11.1, tz, 6, false);
    }

    /* ── CHIOSTRO DI LEVANTE CENTERPIECE: NEOGOTHIC-MOORISH MARBLE CAFFÉHAUS (CHIOSCO) ── */
    {
      const cGrp = new THREE.Group();
      cGrp.position.set(CL.cx, baseY + 0.06, CL.cz);
      root.add(cGrp);

      // Stepped octagonal Carrara marble plinth
      addCyl(cGrp, M.carraraMarble, 4.15, 4.35, 0.36, 0, 0, 0, 8, false);
      addCyl(cGrp, M.carraraMarble, 3.65, 3.85, 0.34, 0, 0.36, 0, 8, false);

      // 8 slim white Carrara marble columns around octagonal pavilion + pointed Neogothic-Moorish arches
      const pavR = 3.05;
      const colH = 4.25;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const px = Math.cos(a) * pavR;
        const pz = Math.sin(a) * pavR;
        addCyl(cGrp, M.carraraMarble, 0.16, 0.19, colH, px, 0.70, pz, 10, true);
        addBox(cGrp, M.carraraMarble, 0.44, 0.32, 0.44, px, 0.70 + colH, pz, false);

        // Pointed Gothic/Moorish arch connecting adjacent columns
        const aNext = ((i + 1) / 8) * Math.PI * 2;
        const mx = (px + Math.cos(aNext) * pavR) * 0.5;
        const mz = (pz + Math.sin(aNext) * pavR) * 0.5;
        const span = 2 * pavR * Math.sin(Math.PI / 8);
        const arch = mkMesh(new THREE.TorusGeometry(span * 0.46, 0.11, 6, 12, Math.PI), M.carraraMarble, mx, 0.70 + colH - 0.25, mz, false, true);
        arch.rotation.y = Math.atan2(mx, mz);
        arch.scale.set(1.0, 1.32, 1.0);
        cGrp.add(arch);
      }

      // Pierced cornice drum + Neogothic marble pinnacles + iconic vivid SICILIAN MAJOLICA TILED DOME CUPOLA!
      const roofY = 0.70 + colH + 0.32;
      addCyl(cGrp, M.carraraMarble, 3.35, 3.25, 0.78, 0, roofY, 0, 8, false);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        addCyl(cGrp, M.carraraMarble, 0.06, 0.22, 1.15, Math.cos(a) * 3.15, roofY + 0.78, Math.sin(a) * 3.15, 6, false);
      }
      const majDome = mkMesh(
        new THREE.SphereGeometry(3.12, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
        M.majolicaDome,
        0,
        roofY + 0.65,
        0,
        true,
        true,
      );
      majDome.scale.set(1.0, 1.24, 1.0);
      cGrp.add(majDome);
      // White marble ribs highlighting the colorful majolica dome
      for (let i = 0; i < 4; i++) {
        const rib = mkMesh(new THREE.TorusGeometry(3.15, 0.07, 6, 18, Math.PI), M.carraraMarble, 0, roofY + 0.65, 0, false, true);
        rib.rotation.y = (i / 4) * Math.PI;
        rib.scale.set(1.0, 1.24, 1.0);
        cGrp.add(rib);
      }
      // Central marble cupola finial & golden spire
      addCyl(cGrp, M.carraraMarble, 0.32, 0.44, 1.2, 0, roofY + 4.45, 0, 8, false);
      addCyl(cGrp, M.gold, 0.04, 0.12, 1.25, 0, roofY + 5.65, 0, 6, false);

      pushLocalCircle(CL.cx, CL.cz, 4.2);

      // 4 Mediterranean garden beds framing the Cafféhaus (tucked cleanly into corners so central axis is 100% open!)
      for (const [gx, gz] of [
        [CL.cx - 5.2, CL.cz - 8.6],
        [CL.cx + 5.2, CL.cz - 8.6],
        [CL.cx - 5.2, CL.cz + 8.6],
        [CL.cx + 5.2, CL.cz + 8.6],
      ] as [number, number][]) {
        addBox(root, M.limestoneTrim, 3.4, 0.34, 4.2, gx, baseY + 0.06, gz, false);
        addBox(root, M.lawnGrass, 3.0, 0.38, 3.8, gx, baseY + 0.06, gz, false);
        addDatePalm(root, M, gx, baseY + 0.44, gz, 6.8, Math.round(Math.abs(gx + gz)));
        addCitrusTree(root, M, gx + (gx < CL.cx ? 0.9 : -0.9), baseY + 0.44, gz + (gz < CL.cz ? 1.1 : -1.1));
        pushLocalAABB(gx, gz, 3.3, 4.1);
      }
      addStoneBench(root, M, CL.cx, baseY + 0.06, CL.cz - 11.2, 0);
      addStoneBench(root, M, CL.cx, baseY + 0.06, CL.cz + 11.2, Math.PI);
    }

    /* ── CHIOSTRO DI PONENTE (CHIOSTRO DEI MARMI) CENTERPIECE: QUADRILOBED MARBLE FOUNTAIN ── */
    {
      const fGrp = new THREE.Group();
      fGrp.position.set(CP.cx, baseY + 0.06, CP.cz);
      root.add(fGrp);

      // Iconic Quadrilobed (4-leaf clover) white Carrara marble basin!
      const lobeOffsets: [number, number][] = [
        [1.45, 0],
        [-1.45, 0],
        [0, 1.45],
        [0, -1.45],
      ];
      addCyl(fGrp, M.carraraMarble, 2.25, 2.45, 0.92, 0, 0, 0, 16, true);
      addCyl(fGrp, M.waterPool, 2.02, 2.02, 0.14, 0, 0.74, 0, 16, false);
      for (const [lx, lz] of lobeOffsets) {
        addCyl(fGrp, M.carraraMarble, 1.18, 1.28, 0.92, lx, 0, lz, 14, true);
        addCyl(fGrp, M.waterPool, 0.98, 0.98, 0.14, lx, 0.74, lz, 14, false);
      }
      // Sculpted central Baroque Carrara marble fountain stem, upper tazza & shimmering water jet
      addCyl(fGrp, M.carraraMarble, 0.42, 0.62, 1.55, 0, 0.65, 0, 14, true);
      addCyl(fGrp, M.carraraMarble, 1.25, 0.45, 0.48, 0, 2.05, 0, 16, true);
      addCyl(fGrp, M.waterPool, 1.10, 1.10, 0.08, 0, 2.48, 0, 16, false);
      addCyl(fGrp, M.carraraMarble, 0.22, 0.30, 0.85, 0, 2.52, 0, 12, false);
      addCyl(fGrp, M.waterPool, 0.08, 0.16, 0.95, 0, 3.35, 0, 8, false);
      pushLocalCircle(CP.cx, CP.cz, 2.75);

      // 4 Symmetrical Formal Renaissance-Baroque Clipped Boxwood Parterres + Potted Citrus & Cypresses
      for (const [sx, sz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as [number, number][]) {
        const px = CP.cx + sx * 6.8;
        const pz = CP.cz + sz * 6.8;
        addBox(root, M.limestoneTrim, 7.6, 0.30, 7.2, px, baseY + 0.06, pz, false);
        addBox(root, M.lawnGrass, 7.1, 0.34, 6.7, px, baseY + 0.06, pz, false);
        // Clipped geometric boxwood hedge border inside parterre
        addBox(root, M.foliageDeep, 5.4, 0.58, 0.45, px, baseY + 0.38, pz - 2.3, false);
        addBox(root, M.foliageDeep, 5.4, 0.58, 0.45, px, baseY + 0.38, pz + 2.3, false);
        addBox(root, M.foliageDeep, 0.45, 0.58, 4.6, px - 2.45, baseY + 0.38, pz, false);
        addBox(root, M.foliageDeep, 0.45, 0.58, 4.6, px + 2.45, baseY + 0.38, pz, false);
        addCitrusTree(root, M, px, baseY + 0.40, pz, false);
        addCypress(root, M, px + sx * 2.1, baseY + 0.40, pz + sz * 1.9, 5.8);
        pushLocalAABB(px, pz, 7.4, 7.0);
      }
      // Potted Sicilian lemon trees lining the cross promenades
      for (const [tx, tz] of [
        [CP.cx - 3.6, CP.cz - 3.6],
        [CP.cx + 3.6, CP.cz - 3.6],
        [CP.cx - 3.6, CP.cz + 3.6],
        [CP.cx + 3.6, CP.cz + 3.6],
      ] as [number, number][]) {
        addCitrusTree(root, M, tx, baseY + 0.06, tz, true);
      }
    }
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * 5. GIARDINO DEI NOVIZI (North Botanical Garden, Amphitheater & De Carlo Bridge!)
   * ───────────────────────────────────────────────────────────────────────── */
  {
    const GN = BM.giardinoNovizi;
    const baseY = BM.cloisterY;
    const gW = GN.maxLx - GN.minLx; // 60 m
    const gD = GN.maxLz - GN.minLz; // 19 m

    // Elevated north garden plateau + retaining basalt/limestone wall facing Via Antico Corso (-Z)
    addBox(root, M.basaltStone, gW + 0.6, baseY, gD + 0.6, GN.cx, 0, GN.cz, false);
    addBox(root, M.gravelPath, gW, 0.08, gD, GN.cx, baseY, GN.cz, false);

    // Historic lava-stone low garden wall + scrolled wrought-iron fence along North & East borders (open central north gate!)
    const wallZ = GN.minLz + 0.4;
    for (const [wx0, wx1] of [
      [GN.minLx + 0.5, -13.5],
      [-7.5, GN.maxLx - 0.5],
    ] as [number, number][]) {
      const wLen = wx1 - wx0;
      const wCx = (wx0 + wx1) * 0.5;
      addBox(root, M.basaltStone, wLen, 1.05, 0.6, wCx, baseY, wallZ, false);
      addBox(root, M.limestoneTrim, wLen + 0.1, 0.14, 0.72, wCx, baseY + 1.05, wallZ, false);
      const fence = mkMesh(new THREE.PlaneGeometry(wLen, 1.45), M.railingAlpha, wCx, baseY + 1.9, wallZ, false, true);
      root.add(fence);
      pushLocalAABB(wCx, wallZ, wLen, 0.85);
    }
    // East garden wall bordering Piazza Dante north steps
    addBox(root, M.basaltStone, 0.6, 1.05, gD, GN.maxLx - 0.3, baseY, GN.cz, false);
    const eFence = mkMesh(new THREE.PlaneGeometry(gD, 1.45), M.railingAlpha, GN.maxLx - 0.3, baseY + 1.9, GN.cz, false, true);
    eFence.rotation.y = Math.PI / 2;
    root.add(eFence);
    pushLocalAABB(GN.maxLx - 0.3, GN.cz, 0.85, gD);

    // Ornate carved stone garden gate piers facing Via Antico Corso
    for (const gx of [-13.5, -7.5]) {
      addBox(root, M.siracusaLimestone, 1.0, 3.1, 1.0, gx, baseY, wallZ, true);
      addCyl(root, M.carraraMarble, 0.28, 0.20, 0.65, gx, baseY + 3.1, wallZ, 8, false);
      pushLocalCircle(gx, wallZ, 0.65);
    }

    // Lush Mediterranean lawn & botanical planting islands in Giardino dei Novizi
    for (const [bx, bz, bw, bd] of [
      [-28.5, -54.0, 14.0, 11.5],
      [6.5, -54.0, 16.5, 11.5],
    ] as [number, number, number, number][]) {
      addBox(root, M.limestoneTrim, bw + 0.5, 0.28, bd + 0.5, bx, baseY + 0.06, bz, false);
      addBox(root, M.lawnGrass, bw, 0.32, bd, bx, baseY + 0.06, bz, false);
    }

    // Iconic Giancarlo De Carlo contemporary red-steel & basalt university walkway bridge + glass reading pavilion!
    const bridgeX = -10.5;
    const bridgeZ = -52.8;
    // Curved limestone student amphitheater seating tiers around the center lawn
    for (let tier = 0; tier < 3; tier++) {
      const rIn = 4.2 + tier * 1.1;
      const rOut = rIn + 0.95;
      const seat = mkMesh(
        new THREE.RingGeometry(rIn, rOut, 18, 1, Math.PI * 0.15, Math.PI * 0.70),
        M.limestoneTrim,
        bridgeX,
        baseY + 0.35 + tier * 0.38,
        bridgeZ + 3.2,
        false,
        true,
      );
      seat.rotation.x = -Math.PI / 2;
      root.add(seat);
    }
    // Red-steel De Carlo elevated pedestrian skywalk linking the North Monastery wing across the garden
    addBox(root, M.deCarloRed, 2.2, 0.35, 11.2, bridgeX, baseY + 4.3, -49.6, true);
    for (const sx of [-1.05, 1.05]) {
      addBox(root, M.deCarloRed, 0.12, 1.05, 11.2, bridgeX + sx, baseY + 4.65, -49.6, false);
      addCyl(root, M.deCarloRed, 0.16, 0.18, 4.3, bridgeX + sx, baseY, -54.6, 8, false);
    }
    // Contemporary glass & red-steel university reading pavilion on the East side of Giardino dei Novizi
    addBox(root, M.deCarloRed, 7.6, 0.32, 5.2, 8.0, baseY + 3.6, -54.2, true);
    addBox(root, M.glassPavilion, 7.0, 3.4, 4.6, 8.0, baseY + 0.2, -54.2, false);
    for (const [px, pz] of [
      [4.5, -56.5],
      [11.5, -56.5],
      [4.5, -51.9],
      [11.5, -51.9],
    ] as [number, number][]) {
      addCyl(root, M.deCarloRed, 0.14, 0.14, 3.6, px, baseY + 0.08, pz, 8, false);
    }
    pushLocalAABB(8.0, -54.2, 7.4, 5.0);

    // Mature Sicilian Umbrella Pines, Date Palms, Cypresses & Bougainvillea beds
    addUmbrellaPine(root, M, -31.5, baseY + 0.35, -56.5, 9.8, 4.2);
    addUmbrellaPine(root, M, -24.0, baseY + 0.35, -51.5, 8.8, 3.6);
    addUmbrellaPine(root, M, 13.5, baseY + 0.35, -57.2, 9.6, 4.0);
    addDatePalm(root, M, -18.5, baseY + 0.10, -58.5, 7.8, 11);
    addDatePalm(root, M, -2.5, baseY + 0.10, -58.5, 7.4, 17);
    addShadeTree(root, M, -28.0, baseY + 0.35, -57.0, 0.92, true); // Flowering bougainvillea tree!
    addShadeTree(root, M, 2.2, baseY + 0.35, -56.8, 0.96, true);
    addCypress(root, M, -36.5, baseY + 0.10, -59.5, 6.8);
    addCypress(root, M, 17.0, baseY + 0.10, -59.5, 6.8);

    // Garden benches & warm historic lamps along walkways
    for (const bx of [-22.0, -4.0, 3.0]) {
      addStoneBench(root, M, bx, baseY + 0.08, -47.2, 0);
      addCataniaLamp(root, M, bx + 2.2, baseY + 0.08, -47.2, 3.8);
    }
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * 6. GIARDINO PENSILE (ELEVATED ROOF GARDEN ON THE JAGGED 1669 ETNA LAVA FLOW!)
   * ───────────────────────────────────────────────────────────────────────── */
  {
    const GP = BM.giardinoPensile;
    const pY = BM.giardinoPensileY; // 2.65 m elevated directly over the 1669 lava bank!
    const pW = GP.maxLx - GP.minLx; // 22 m
    const pD = GP.maxLz - GP.minLz; // 45 m

    // Core dark basalt 1669 lava bank mass supporting the Giardino Pensile
    addBox(root, M.lavaFlow1669, pW, pY, pD, GP.cx, 0, GP.cz, !isSoftwareGl);
    // Sunlit gravel & limestone terrace deck on top of the lava bank
    addBox(root, M.gravelPath, pW - 0.6, 0.08, pD - 0.6, GP.cx, pY, GP.cz, false);

    // DRAMATIC SCULPTED JAGGED BLACK 1669 ETNA LAVA-FLOW CLIFF BOULDERS wrapping West, North & South faces!
    const rngLava = mulberry32(1669);
    const lavaGeo = new THREE.DodecahedronGeometry(1.0, 1);
    for (let z = GP.minLz; z <= GP.maxLz; z += 3.2) {
      const rx = 1.6 + rngLava() * 1.3;
      const ry = 1.3 + rngLava() * 0.85;
      const rz = 1.8 + rngLava() * 1.1;
      const b = mkMesh(lavaGeo, M.lavaFlow1669, GP.minLx - 0.4 - rngLava() * 0.8, ry * 0.72, z, !isSoftwareGl, true);
      b.scale.set(rx, ry, rz);
      b.rotation.set(rngLava() * 0.6, rngLava() * Math.PI, rngLava() * 0.5);
      root.add(b);
    }
    for (let x = GP.minLx; x <= GP.maxLx; x += 3.4) {
      for (const ez of [GP.minLz - 0.4, GP.maxLz + 0.4]) {
        const rx = 1.8 + rngLava() * 1.0;
        const ry = 1.25 + rngLava() * 0.75;
        const rz = 1.4 + rngLava() * 0.9;
        const b = mkMesh(lavaGeo, M.lavaFlow1669, x, ry * 0.70, ez, false, true);
        b.scale.set(rx, ry, rz);
        b.rotation.set(rngLava() * 0.5, rngLava() * Math.PI, rngLava() * 0.5);
        root.add(b);
      }
    }

    // Carved Siracusa limestone perimeter balustrade overlooking Via Osservatorio & western Catania!
    // West balustrade
    addBox(root, M.limestoneTrim, 0.55, 0.95, pD - 0.6, GP.minLx + 0.35, pY, GP.cz, false);
    addBox(root, M.carraraMarble, 0.72, 0.14, pD - 0.4, GP.minLx + 0.35, pY + 0.95, GP.cz, false);
    pushLocalAABB(GP.minLx + 0.35, GP.cz, 0.8, pD);
    // South balustrade
    addBox(root, M.limestoneTrim, pW - 0.6, 0.95, 0.55, GP.cx, pY, GP.maxLz - 0.35, false);
    addBox(root, M.carraraMarble, pW - 0.4, 0.14, 0.72, GP.cx, pY + 0.95, GP.maxLz - 0.35, false);
    pushLocalAABB(GP.cx, GP.maxLz - 0.35, pW, 0.8);
    // North balustrade
    addBox(root, M.limestoneTrim, pW - 0.6, 0.95, 0.55, GP.cx, pY, GP.minLz + 0.35, false);
    addBox(root, M.carraraMarble, pW - 0.4, 0.14, 0.72, GP.cx, pY + 0.95, GP.minLz + 0.35, false);
    pushLocalAABB(GP.cx, GP.minLz + 0.35, pW, 0.8);

    // Two wide walkable limestone staircases climbing from Cloister/Novizi (1.65) up to Giardino Pensile (2.65)!
    for (const st of [BM.pensileStairsWest, BM.pensileStairsNorth]) {
      const steps = 5;
      const sxSpan = st.maxLx - st.minLx;
      const szLen = st.maxLz - st.minLz;
      const szMid = (st.minLz + st.maxLz) * 0.5;
      for (let i = 0; i < steps; i++) {
        const t = (i + 1) / steps;
        const h = BM.cloisterY + t * (pY - BM.cloisterY);
        const xEnd = st.maxLx - (i / steps) * sxSpan;
        const w = xEnd - st.minLx;
        addBox(root, M.limestoneTrim, w, h, szLen, st.minLx + w * 0.5, 0, szMid, false);
      }
    }

    // Central Octagonal Baroque Stone Fountain in Giardino Pensile
    const fX = GP.cx;
    const fZ = GP.cz;
    addCyl(root, M.siracusaLimestone, 2.35, 2.55, 0.78, fX, pY + 0.06, fZ, 8, true);
    addCyl(root, M.waterPool, 2.05, 2.05, 0.12, fX, pY + 0.68, fZ, 8, false);
    addCyl(root, M.carraraMarble, 0.35, 0.48, 1.35, fX, pY + 0.65, fZ, 10, false);
    addCyl(root, M.carraraMarble, 0.92, 0.35, 0.35, fX, pY + 1.85, fZ, 10, false);
    pushLocalCircle(fX, fZ, 2.5);

    // Shaded Sicilian Timber & Stone Vine Pergola along the West panoramic terrace
    const pergX = GP.minLx + 4.0;
    for (let pz = GP.minLz + 6.5; pz <= GP.maxLz - 6.5; pz += 5.2) {
      addCyl(root, M.siracusaLimestone, 0.20, 0.24, 3.1, pergX - 1.6, pY + 0.06, pz, 8, false);
      addCyl(root, M.siracusaLimestone, 0.20, 0.24, 3.1, pergX + 1.6, pY + 0.06, pz, 8, false);
      addBox(root, M.woodPergola, 3.8, 0.18, 0.18, pergX, pY + 3.15, pz, false);
    }
    for (const ox of [-1.5, 0, 1.5]) {
      addBox(root, M.woodPergola, 0.16, 0.16, pD - 12.0, pergX + ox, pY + 3.32, GP.cz, false);
    }
    // Lush flowering bougainvillea & vine canopy draped atop pergola rafters
    for (let pz = GP.minLz + 8.0; pz <= GP.maxLz - 8.0; pz += 4.2) {
      const vine = mkMesh(
        new THREE.DodecahedronGeometry(1.45, 0),
        Math.round(pz) % 2 === 0 ? M.foliageMid : M.bougainvillea,
        pergX + (Math.round(pz) % 3 - 1) * 0.5,
        pY + 3.65,
        pz,
        false,
        true,
      );
      vine.scale.set(1.4, 0.32, 1.2);
      root.add(vine);
    }

    // Formal Baroque garden parterres, Mediterranean citrus groves, palms & stone benches
    for (const [bx, bz] of [
      [GP.cx + 3.2, GP.cz - 13.5],
      [GP.cx + 3.2, GP.cz + 13.5],
    ] as [number, number][]) {
      addBox(root, M.limestoneTrim, 7.2, 0.30, 11.5, bx, pY + 0.06, bz, false);
      addBox(root, M.lawnGrass, 6.7, 0.34, 11.0, bx, pY + 0.06, bz, false);
      addDatePalm(root, M, bx, pY + 0.40, bz - 2.6, 6.6, Math.round(Math.abs(bz)));
      addCitrusTree(root, M, bx, pY + 0.40, bz + 2.8, false);
      addStoneBench(root, M, bx - 4.4, pY + 0.06, bz, Math.PI / 2);
      pushLocalAABB(bx, bz, 7.0, 11.3);
    }
    addCypress(root, M, GP.minLx + 2.4, pY + 0.08, GP.minLz + 2.4, 6.4);
    addCypress(root, M, GP.minLx + 2.4, pY + 0.08, GP.maxLz - 2.4, 6.4);
    for (const lz of [GP.cz - 14, GP.cz, GP.cz + 14]) {
      addCataniaLamp(root, M, GP.minLx + 1.2, pY + 0.08, lz, 3.8);
    }
  }

  return root;
}
