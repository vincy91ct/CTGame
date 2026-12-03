import * as THREE from 'three';
import { mulberry32 } from '../../utils';

function c8(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

export function makeBenedettiniCanvasTex(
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

export interface BenedettiniMats {
  siracusaLimestone: THREE.MeshStandardMaterial;
  limestoneTrim: THREE.MeshStandardMaterial;
  volcanicStucco: THREE.MeshStandardMaterial;
  warmOchreStucco: THREE.MeshStandardMaterial;
  interiorStucco: THREE.MeshStandardMaterial;
  stuccoVaultCoffer: THREE.MeshStandardMaterial;
  unfinishedMasonry: THREE.MeshStandardMaterial;
  carraraMarble: THREE.MeshStandardMaterial;
  polychromeMarble: THREE.MeshStandardMaterial;
  churchFloorMarble: THREE.MeshStandardMaterial;
  meridianaDial: THREE.MeshStandardMaterial;
  romanMosaic: THREE.MeshStandardMaterial;
  bookshelfWall: THREE.MeshStandardMaterial;
  walnutWood: THREE.MeshStandardMaterial;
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
  sunbeamMat: THREE.MeshBasicMaterial;
  waterPool: THREE.MeshStandardMaterial;
  lampGlobe: THREE.MeshStandardMaterial;
  bankerLampGreen: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  organPipeMetal: THREE.MeshStandardMaterial;
  altarPainting: THREE.MeshStandardMaterial;
  clockFace: THREE.MeshStandardMaterial;
  foliageDeep: THREE.MeshStandardMaterial;
  foliageMid: THREE.MeshStandardMaterial;
  foliagePalm: THREE.MeshStandardMaterial;
  jacarandaBloom: THREE.MeshStandardMaterial;
  citrusOrange: THREE.MeshStandardMaterial;
  bougainvillea: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  plaqueMat: THREE.MeshStandardMaterial;
}

let _cachedMats: BenedettiniMats | null = null;

export function getBenedettiniMats(): BenedettiniMats {
  if (_cachedMats) return _cachedMats;

  // 1. Warm honey-cream Sicilian Siracusa limestone ashlar
  const limestoneTex = makeBenedettiniCanvasTex(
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

  // 2. Warm Sicilian Baroque plaster
  const stuccoTex = makeBenedettiniCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#c8baa4';
      ctx.fillRect(0, 0, w, h);
      const rng = mulberry32(1693);
      for (let i = 0; i < 65; i++) {
        const gx = rng() * w;
        const gy = rng() * h;
        const gr = 20 + rng() * 68;
        const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, gr);
        grad.addColorStop(0, rng() > 0.5 ? 'rgba(232,220,200,0.28)' : 'rgba(154,140,120,0.22)');
        grad.addColorStop(1, 'rgba(200,186,164,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
      }
      ctx.strokeStyle = 'rgba(128,116,98,0.16)';
      ctx.lineWidth = 1.5;
      for (let y = 0; y < h; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    },
    4,
    2,
  );

  // 3. Baroque white & gold stucco coffered vault texture (Scalone, Coro di Notte, Corridoio, Nave)
  const stuccoCofferTex = makeBenedettiniCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#f2ece0';
      ctx.fillRect(0, 0, w, h);
      const cell = w / 4;
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const x = c * cell;
          const y = r * cell;
          ctx.fillStyle = '#e5dccb';
          ctx.fillRect(x + 8, y + 8, cell - 16, cell - 16);
          ctx.strokeStyle = '#c9a45c';
          ctx.lineWidth = 3;
          ctx.strokeRect(x + 14, y + 14, cell - 28, cell - 28);
          ctx.fillStyle = '#f7f2e8';
          ctx.fillRect(x + 20, y + 20, cell - 40, cell - 40);
          // Central gilt stucco rosette medallion
          ctx.fillStyle = '#d4af5a';
          ctx.beginPath();
          ctx.arc(x + cell * 0.5, y + cell * 0.5, cell * 0.14, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#f8f2e4';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }
    },
    3,
    3,
  );

  // 4. Unfinished masonry of San Nicolò l'Arena upper facade (Etna basalt rubble + brick bands)
  const unfinishedTex = makeBenedettiniCanvasTex(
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
    },
    3,
    3,
  );

  // 5. Jagged dark 1669 Etna basalt lava flow rock
  const lava1669Tex = makeBenedettiniCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#25272d';
      ctx.fillRect(0, 0, w, h);
      const rng = mulberry32(16691);
      for (let i = 0; i < 95; i++) {
        const gx = rng() * w;
        const gy = rng() * h;
        const gr = 14 + rng() * 46;
        const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, gr);
        grad.addColorStop(0, rng() > 0.4 ? 'rgba(72,76,86,0.48)' : 'rgba(16,18,22,0.58)');
        grad.addColorStop(1, 'rgba(37,39,45,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
      }
      for (let i = 0; i < 2400; i++) {
        const v = 22 + rng() * 72;
        ctx.fillStyle = `rgba(${c8(v)},${c8(v + 1)},${c8(v + 6)},0.34)`;
        ctx.fillRect(rng() * w, rng() * h, 1.5 + rng() * 2, 1.5 + rng() * 2);
      }
    },
    3,
    2,
  );

  // 6. Piazza Dante sunlit limestone flagstones with Etna basalt geometric bands
  const piazzaPaveTex = makeBenedettiniCanvasTex(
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

  // 7. Cloister limestone & lava-stone diagonal tile paving
  const cloisterPaveTex = makeBenedettiniCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#d8d0c0';
      ctx.fillRect(0, 0, w, h);
      const s = w / 4;
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#cfc6b6' : '#e0d8c8';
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

  // 8. San Nicolò l'Arena polished checkerboard marble nave floor
  const churchFloorTex = makeBenedettiniCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#e7dfd0';
      ctx.fillRect(0, 0, w, h);
      const n = 4;
      const s = w / n;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#ece5d8' : '#b7aa97';
          ctx.fillRect(c * s + 3, r * s + 3, s - 6, s - 6);
          ctx.strokeStyle = '#6f6559';
          ctx.lineWidth = 2;
          ctx.strokeRect(c * s + 3, r * s + 3, s - 6, s - 6);
        }
      }
    },
    10,
    10,
  );

  // 9. La Meridiana Solare (1841) — 40m inlaid brass & marble zodiac calendar line!
  const meridianaTex = makeBenedettiniCanvasTex(
    256,
    1024,
    (ctx, w, h) => {
      // White Carrara marble band bordered by dark Sicilian marble
      ctx.fillStyle = '#2d2824';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#efe9dc';
      ctx.fillRect(16, 8, w - 32, h - 16);
      // Central inlaid brass meridian rule
      ctx.fillStyle = '#d4a942';
      ctx.fillRect(w * 0.5 - 5, 10, 10, h - 20);
      // Degree & month graduation ticks
      ctx.fillStyle = '#524432';
      for (let y = 24; y < h - 24; y += 16) {
        const isMajor = y % 64 === 0;
        const tw = isMajor ? 48 : 22;
        ctx.fillRect(w * 0.5 - tw, y, tw * 2, isMajor ? 3 : 1.5);
      }
      // 12 Zodiac marble medallions flanking the brass meridian line!
      const signs = ['CAP', 'AQU', 'PIS', 'ARI', 'TAU', 'GEM', 'CAN', 'LEO', 'VIR', 'LIB', 'SCO', 'SAG'];
      const colors = ['#8b3a2e', '#2f5d78', '#3c6e4e', '#9c6e2e'];
      for (let i = 0; i < 12; i++) {
        const cy = 52 + i * ((h - 104) / 11);
        const side = i % 2 === 0 ? -1 : 1;
        const cx = w * 0.5 + side * 66;
        ctx.fillStyle = colors[i % colors.length];
        ctx.beginPath();
        ctx.arc(cx, cy, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#d4a942';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.fillStyle = '#f8f2e4';
        ctx.font = 'bold 16px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(signs[i], cx, cy);
      }
    },
    1,
    1,
  );
  meridianaTex.wrapS = meridianaTex.wrapT = THREE.ClampToEdgeWrapping;

  // 10. Domus Romana Sotterranea — Polychrome Roman floor mosaic!
  const romanMosaicTex = makeBenedettiniCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#d8cbb4';
      ctx.fillRect(0, 0, w, h);
      // Outer black & terracotta guilloche frame
      ctx.strokeStyle = '#2d2926';
      ctx.lineWidth = 22;
      ctx.strokeRect(20, 20, w - 40, h - 40);
      ctx.strokeStyle = '#9c452d';
      ctx.lineWidth = 10;
      ctx.strokeRect(42, 42, w - 84, h - 84);
      ctx.strokeStyle = '#2d2926';
      ctx.lineWidth = 6;
      ctx.strokeRect(60, 60, w - 120, h - 120);
      // Geometric tesserae star grid
      const cx = w * 0.5;
      const cy = h * 0.5;
      for (let r = 170; r >= 35; r -= 34) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = r % 68 === 34 ? '#a34c33' : r % 68 === 0 ? '#d8aa54' : '#35312c';
        ctx.fill();
        ctx.strokeStyle = '#ece3d0';
        ctx.lineWidth = 5;
        ctx.stroke();
      }
      // Subtle mosaic stone tesserae grid lines
      ctx.strokeStyle = 'rgba(40,34,28,0.16)';
      ctx.lineWidth = 1;
      for (let g = 0; g < w; g += 8) {
        ctx.beginPath();
        ctx.moveTo(g, 0);
        ctx.lineTo(g, h);
        ctx.moveTo(0, g);
        ctx.lineTo(w, g);
        ctx.stroke();
      }
    },
    1,
    1,
  );
  romanMosaicTex.wrapS = romanMosaicTex.wrapT = THREE.ClampToEdgeWrapping;

  // 11. Biblioteche Riunite — Antique wooden bookshelves packed with historic leather tomes!
  const bookshelfTex = makeBenedettiniCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#3c2516';
      ctx.fillRect(0, 0, w, h);
      const rng = mulberry32(1755);
      const palette = ['#6d251e', '#284534', '#2b395c', '#8a5d29', '#5a3a22', '#7a3b2a', '#b59458', '#422c24'];
      const shelves = 8;
      const sh = h / shelves;
      for (let s = 0; s < shelves; s++) {
        const y0 = s * sh;
        ctx.fillStyle = '#24140b';
        ctx.fillRect(0, y0 + 8, w, sh - 10);
        let bx = 8;
        while (bx < w - 12) {
          const bw = 7 + rng() * 11;
          const bh = (sh - 16) * (0.72 + rng() * 0.25);
          ctx.fillStyle = palette[Math.floor(rng() * palette.length)];
          ctx.fillRect(bx, y0 + sh - 6 - bh, bw - 1.5, bh);
          // Gold spine bands
          ctx.fillStyle = 'rgba(220,185,95,0.72)';
          ctx.fillRect(bx + 1, y0 + sh - 6 - bh + 6, bw - 3.5, 2.5);
          ctx.fillRect(bx + 1, y0 + sh - 16, bw - 3.5, 2.5);
          bx += bw;
        }
        // Solid walnut shelf plank
        ctx.fillStyle = '#5a3922';
        ctx.fillRect(0, y0 + sh - 6, w, 7);
      }
      // Vertical bookcase stiles
      ctx.fillStyle = '#4e311d';
      ctx.fillRect(0, 0, 10, h);
      ctx.fillRect(w * 0.5 - 5, 0, 10, h);
      ctx.fillRect(w - 10, 0, 10, h);
    },
    3,
    2,
  );

  // 12. Sicilian turquoise, cobalt & ochre majolica dome tiles (Cafféhaus!)
  const majolicaTex = makeBenedettiniCanvasTex(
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

  // 13. Veined white Carrara marble
  const carraraTex = makeBenedettiniCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#f2ede3';
      ctx.fillRect(0, 0, w, h);
      const rng = mulberry32(1558);
      ctx.strokeStyle = 'rgba(136,134,130,0.26)';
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

  // 14. Polychrome Sicilian Baroque altar marble (red jasper, ochre & serpentine)
  const polychromeTex = makeBenedettiniCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#6e2c26';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#c89b4b';
      ctx.fillRect(16, 16, w - 32, h - 32);
      ctx.fillStyle = '#2d4b3c';
      ctx.fillRect(36, 36, w - 72, h - 72);
      ctx.strokeStyle = '#efe6d2';
      ctx.lineWidth = 6;
      ctx.strokeRect(26, 26, w - 52, h - 52);
    },
    2,
    2,
  );

  // 15. Sicilian terracotta roof tiles
  const roofTex = makeBenedettiniCanvasTex(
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

  // 16. Sunlit Mediterranean gravel footpath
  const gravelTex = makeBenedettiniCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#d4c8b2';
      ctx.fillRect(0, 0, w, h);
      const rng = mulberry32(7701);
      for (let i = 0; i < 2200; i++) {
        const v = 162 + rng() * 68;
        ctx.fillStyle = `rgba(${c8(v + 6)},${c8(v)},${c8(v - 16)},0.45)`;
        ctx.fillRect(rng() * w, rng() * h, 1.8, 1.8);
      }
    },
    8,
    8,
  );

  // 17. Baroque window + wrought-iron balcony cutout
  const winTex = makeBenedettiniCanvasTex(64, 128, (ctx, w, h) => {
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

  const ironFenceTex = makeBenedettiniCanvasTex(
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

  // 18. Monumental Corridoio dell'Orologio wall clock face
  const clockTex = makeBenedettiniCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#2d241c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f4eee0';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 112, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c89e42';
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.fillStyle = '#261e16';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.fillText(numerals[i], w / 2 + Math.cos(a) * 84, h / 2 + Math.sin(a) * 84);
    }
    ctx.strokeStyle = '#1a1510';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(w / 2, h / 2);
    ctx.lineTo(w / 2, h / 2 - 64);
    ctx.moveTo(w / 2, h / 2);
    ctx.lineTo(w / 2 + 46, h / 2 - 22);
    ctx.stroke();
  });
  clockTex.wrapS = clockTex.wrapT = THREE.ClampToEdgeWrapping;

  // 19. Baroque side-chapel altar painting canvas
  const paintingTex = makeBenedettiniCanvasTex(128, 256, (ctx, w, h) => {
    const gr = ctx.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#506480');
    gr.addColorStop(0.35, '#9e7d4a');
    gr.addColorStop(0.7, '#4f2c1f');
    gr.addColorStop(1, '#261812');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, w, h);
    // Warm golden Baroque halo & chiaroscuro glow
    const rad = ctx.createRadialGradient(w * 0.5, h * 0.32, 6, w * 0.5, h * 0.32, 52);
    rad.addColorStop(0, 'rgba(255,232,165,0.85)');
    rad.addColorStop(1, 'rgba(255,210,120,0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#d4af52';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
  });
  paintingTex.wrapS = paintingTex.wrapT = THREE.ClampToEdgeWrapping;

  // 20. UNICT / UNESCO marble entrance plaque
  const plaqueTex = makeBenedettiniCanvasTex(512, 128, (ctx, w, h) => {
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

  _cachedMats = {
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
      roughness: 0.68,
      emissive: 0x1d1914,
      emissiveIntensity: 0.14,
    }),
    volcanicStucco: new THREE.MeshStandardMaterial({
      color: 0xf4eadc,
      map: stuccoTex,
      roughness: 0.80,
      emissive: 0x352e25,
      emissiveIntensity: 0.24,
    }),
    warmOchreStucco: new THREE.MeshStandardMaterial({
      color: 0xe8cfa8,
      map: stuccoTex,
      roughness: 0.78,
      emissive: 0x322719,
      emissiveIntensity: 0.22,
    }),
    interiorStucco: new THREE.MeshStandardMaterial({
      color: 0xf6f0e4,
      roughness: 0.76,
      emissive: 0x423a2e,
      emissiveIntensity: 0.34,
    }),
    stuccoVaultCoffer: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: stuccoCofferTex,
      roughness: 0.68,
      emissive: 0x463d30,
      emissiveIntensity: 0.36,
      side: THREE.DoubleSide,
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
      roughness: 0.36,
      metalness: 0.04,
      emissive: 0x24221d,
      emissiveIntensity: 0.18,
    }),
    polychromeMarble: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: polychromeTex,
      roughness: 0.32,
      metalness: 0.06,
      emissive: 0x241612,
      emissiveIntensity: 0.20,
    }),
    churchFloorMarble: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: churchFloorTex,
      roughness: 0.34,
      metalness: 0.04,
      emissive: 0x26211a,
      emissiveIntensity: 0.20,
    }),
    meridianaDial: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: meridianaTex,
      roughness: 0.32,
      metalness: 0.14,
      emissive: 0x342a18,
      emissiveIntensity: 0.24,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    romanMosaic: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: romanMosaicTex,
      roughness: 0.68,
      emissive: 0x34281b,
      emissiveIntensity: 0.28,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    bookshelfWall: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: bookshelfTex,
      roughness: 0.72,
      emissive: 0x2a1c12,
      emissiveIntensity: 0.28,
    }),
    walnutWood: new THREE.MeshStandardMaterial({
      color: 0x52341e,
      roughness: 0.64,
      metalness: 0.04,
      emissive: 0x1d1108,
      emissiveIntensity: 0.18,
    }),
    lavaFlow1669: new THREE.MeshStandardMaterial({
      color: 0xb8bec8,
      map: lava1669Tex,
      roughness: 0.88,
      metalness: 0.08,
      emissive: 0x181a20,
      emissiveIntensity: 0.26,
    }),
    basaltStone: new THREE.MeshStandardMaterial({
      color: 0x454952,
      roughness: 0.82,
      metalness: 0.06,
      emissive: 0x15171c,
      emissiveIntensity: 0.20,
    }),
    piazzaPaving: new THREE.MeshStandardMaterial({ color: 0xffffff, map: piazzaPaveTex, roughness: 0.80 }),
    cloisterPaving: new THREE.MeshStandardMaterial({ color: 0xffffff, map: cloisterPaveTex, roughness: 0.72 }),
    gravelPath: new THREE.MeshStandardMaterial({ color: 0xffffff, map: gravelTex, roughness: 0.90 }),
    lawnGrass: new THREE.MeshStandardMaterial({ color: 0x4a7b3f, roughness: 0.92 }),
    terracottaRoof: new THREE.MeshStandardMaterial({ color: 0xffffff, map: roofTex, roughness: 0.84 }),
    domeLead: new THREE.MeshStandardMaterial({
      color: 0x8d887e,
      roughness: 0.54,
      metalness: 0.24,
      emissive: 0x1c1b18,
      emissiveIntensity: 0.14,
    }),
    majolicaDome: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: majolicaTex,
      roughness: 0.26,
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
      emissive: 0x282018,
      emissiveIntensity: 0.24,
    }),
    bronzeDoor: new THREE.MeshStandardMaterial({ color: 0x4b3928, roughness: 0.48, metalness: 0.42 }),
    deCarloRed: new THREE.MeshStandardMaterial({
      color: 0xa63128,
      roughness: 0.44,
      metalness: 0.36,
      emissive: 0x260906,
      emissiveIntensity: 0.18,
    }),
    glassPavilion: new THREE.MeshStandardMaterial({
      color: 0xc2e2ef,
      roughness: 0.14,
      metalness: 0.20,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
    sunbeamMat: new THREE.MeshBasicMaterial({
      color: 0xffe9a6,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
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
    lampGlobe: new THREE.MeshStandardMaterial({
      color: 0xfff8e6,
      roughness: 0.22,
      emissive: 0xffe09c,
      emissiveIntensity: 0.95,
    }),
    bankerLampGreen: new THREE.MeshStandardMaterial({
      color: 0x268f4b,
      roughness: 0.25,
      emissive: 0x208040,
      emissiveIntensity: 0.72,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xdfb84c,
      roughness: 0.24,
      metalness: 0.82,
      emissive: 0x3d2e0a,
      emissiveIntensity: 0.22,
    }),
    organPipeMetal: new THREE.MeshStandardMaterial({
      color: 0xd6d2c8,
      roughness: 0.22,
      metalness: 0.88,
      emissive: 0x24221e,
      emissiveIntensity: 0.18,
    }),
    altarPainting: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: paintingTex,
      roughness: 0.56,
      emissive: 0x241a10,
      emissiveIntensity: 0.22,
    }),
    clockFace: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: clockTex,
      roughness: 0.45,
      emissive: 0x2e281d,
      emissiveIntensity: 0.25,
    }),
    foliageDeep: new THREE.MeshStandardMaterial({ color: 0x2d5b2a, roughness: 0.88 }),
    foliageMid: new THREE.MeshStandardMaterial({ color: 0x487c3c, roughness: 0.86 }),
    foliagePalm: new THREE.MeshStandardMaterial({ color: 0x568236, roughness: 0.82, side: THREE.DoubleSide }),
    jacarandaBloom: new THREE.MeshStandardMaterial({
      color: 0x8964c4,
      roughness: 0.82,
      emissive: 0x22143a,
      emissiveIntensity: 0.18,
    }),
    citrusOrange: new THREE.MeshStandardMaterial({ color: 0xeb7f1a, roughness: 0.48 }),
    bougainvillea: new THREE.MeshStandardMaterial({ color: 0xc82a6f, roughness: 0.78 }),
    bark: new THREE.MeshStandardMaterial({ color: 0x5c4432, roughness: 0.92 }),
    plaqueMat: new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.55 }),
  };

  return _cachedMats;
}
