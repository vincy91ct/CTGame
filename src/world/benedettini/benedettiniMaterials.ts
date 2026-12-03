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
  isLinear = false,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.colorSpace = isLinear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Draws a radial gradient seamlessly wrapped across tile boundaries (eliminates wall seams). */
function fillWrappedRadial(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  gx: number,
  gy: number,
  gr: number,
  innerColor: string,
  outerColor: string,
): void {
  for (let ox = -1; ox <= 1; ox++) {
    const cx = gx + ox * w;
    if (cx + gr < 0 || cx - gr > w) continue;
    for (let oy = -1; oy <= 1; oy++) {
      const cy = gy + oy * h;
      if (cy + gr < 0 || cy - gr > h) continue;
      const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, gr);
      grad.addColorStop(0, innerColor);
      grad.addColorStop(1, outerColor);
      ctx.fillStyle = grad;
      ctx.fillRect(cx - gr, cy - gr, gr * 2, gr * 2);
    }
  }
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
const _ownedTextures: THREE.Texture[] = [];

function trackTex(t: THREE.CanvasTexture): THREE.CanvasTexture {
  _ownedTextures.push(t);
  return t;
}

export function disposeBenedettiniMats(): void {
  if (!_cachedMats) return;
  for (const mat of Object.values(_cachedMats)) {
    mat.dispose();
  }
  for (const tex of _ownedTextures) {
    tex.dispose();
  }
  _ownedTextures.length = 0;
  _cachedMats = null;
}

export function getBenedettiniMats(): BenedettiniMats {
  if (_cachedMats) return _cachedMats;

  // 1. Warm honey-cream Sicilian Siracusa limestone ashlar + matching mortar bump
  const limestoneTex = trackTex(
    makeBenedettiniCanvasTex(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#c9bda5';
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
            const v = 206 + rng() * 24;
            ctx.fillStyle = `rgb(${c8(v + 8)},${c8(v)},${c8(v - 20)})`;
            ctx.fillRect(x + 2, y + 2, rw - 4, rh - 4);
            // Sunlit top bevel & subtle lower shadow
            ctx.fillStyle = 'rgba(255,248,232,0.22)';
            ctx.fillRect(x + 2, y + 2, rw - 4, 4);
            ctx.fillStyle = 'rgba(110,96,76,0.14)';
            ctx.fillRect(x + 2, y + rh - 5, rw - 4, 3);
          }
        }
        for (let i = 0; i < 1800; i++) {
          const g = 162 + rng() * 58;
          ctx.fillStyle = `rgba(${c8(g + 6)},${c8(g)},${c8(g - 16)},0.20)`;
          ctx.fillRect(rng() * w, rng() * h, 2, 2);
        }
      },
      3,
      3,
    ),
  );

  const limestoneBump = trackTex(
    makeBenedettiniCanvasTex(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#404040';
        ctx.fillRect(0, 0, w, h);
        const rng = mulberry32(1770);
        const rows = 8;
        const cols = 4;
        const rw = w / cols;
        const rh = h / rows;
        for (let r = 0; r < rows; r++) {
          const off = (r % 2) * (rw * 0.5);
          for (let c = -1; c <= cols; c++) {
            const v = c8(185 + rng() * 35);
            ctx.fillStyle = `rgb(${v},${v},${v})`;
            ctx.fillRect(c * rw + off + 2, r * rh + 2, rw - 4, rh - 4);
          }
        }
      },
      3,
      3,
      true,
    ),
  );

  // 2. Warm Sicilian Baroque plaster (seamlessly wrapped gradients)
  const stuccoTex = trackTex(
    makeBenedettiniCanvasTex(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#c8baa4';
        ctx.fillRect(0, 0, w, h);
        const rng = mulberry32(1693);
        for (let i = 0; i < 60; i++) {
          const gx = rng() * w;
          const gy = rng() * h;
          const gr = 22 + rng() * 64;
          fillWrappedRadial(
            ctx,
            w,
            h,
            gx,
            gy,
            gr,
            rng() > 0.5 ? 'rgba(234,222,202,0.26)' : 'rgba(150,136,116,0.22)',
            'rgba(200,186,164,0)',
          );
        }
        ctx.strokeStyle = 'rgba(128,116,98,0.14)';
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
    ),
  );

  // 3. Baroque white & gold stucco coffered vault texture + depth bump
  const stuccoCofferTex = trackTex(
    makeBenedettiniCanvasTex(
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
            ctx.fillStyle = '#ded4c2';
            ctx.fillRect(x + 7, y + 7, cell - 14, cell - 14);
            ctx.fillStyle = '#ebe3d4';
            ctx.fillRect(x + 12, y + 12, cell - 24, cell - 24);
            ctx.strokeStyle = '#c9a45c';
            ctx.lineWidth = 3;
            ctx.strokeRect(x + 15, y + 15, cell - 30, cell - 30);
            ctx.fillStyle = '#f7f2e8';
            ctx.fillRect(x + 21, y + 21, cell - 42, cell - 42);
            // Central gilt stucco rosette medallion with 8 petals
            const cx = x + cell * 0.5;
            const cy = y + cell * 0.5;
            ctx.fillStyle = '#d4af5a';
            for (let p = 0; p < 8; p++) {
              const a = (p / 8) * Math.PI * 2;
              ctx.beginPath();
              ctx.arc(cx + Math.cos(a) * cell * 0.09, cy + Math.sin(a) * cell * 0.09, cell * 0.055, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.fillStyle = '#e6c56e';
            ctx.beginPath();
            ctx.arc(cx, cy, cell * 0.08, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#f8f2e4';
            ctx.lineWidth = 1.8;
            ctx.stroke();
          }
        }
      },
      3,
      3,
    ),
  );

  const stuccoCofferBump = trackTex(
    makeBenedettiniCanvasTex(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#ececec';
        ctx.fillRect(0, 0, w, h);
        const cell = w / 4;
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            const x = c * cell;
            const y = r * cell;
            ctx.fillStyle = '#909090';
            ctx.fillRect(x + 4, y + 4, cell - 8, cell - 8);
            ctx.fillStyle = '#585858';
            ctx.fillRect(x + 10, y + 10, cell - 20, cell - 20);
            ctx.fillStyle = '#d8d8d8';
            ctx.beginPath();
            ctx.arc(x + cell * 0.5, y + cell * 0.5, cell * 0.14, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      },
      3,
      3,
      true,
    ),
  );

  // 4. Unfinished masonry of San Nicolò l'Arena upper facade (Etna basalt rubble + brick bands)
  const unfinishedTex = trackTex(
    makeBenedettiniCanvasTex(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#8b7c6b';
        ctx.fillRect(0, 0, w, h);
        const rng = mulberry32(1780);
        const rows = 32;
        const rh = h / rows;
        for (let r = 0; r < rows; r++) {
          const isBrickBand = r % 6 === 2;
          const cols = isBrickBand ? 16 : 8;
          const rw = w / cols;
          const off = (r % 2) * (rw * 0.5);
          for (let c = -1; c <= cols; c++) {
            const x = c * rw + off;
            const y = r * rh;
            if (isBrickBand) {
              const v = 148 + rng() * 28;
              ctx.fillStyle = `rgb(${c8(v + 24)},${c8(v - 14)},${c8(v - 34)})`;
            } else {
              const v = 108 + rng() * 48;
              ctx.fillStyle = `rgb(${c8(v + 12)},${c8(v + 4)},${c8(v - 8)})`;
            }
            ctx.fillRect(x + 1.5, y + 1.5, rw - 3, rh - 3);
          }
        }
      },
      3,
      3,
    ),
  );

  // 5. Jagged dark 1669 Etna basalt lava flow rock (seamlessly wrapped + strong relief bump)
  const lava1669Tex = trackTex(
    makeBenedettiniCanvasTex(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#25272d';
        ctx.fillRect(0, 0, w, h);
        const rng = mulberry32(16691);
        for (let i = 0; i < 85; i++) {
          const gx = rng() * w;
          const gy = rng() * h;
          const gr = 16 + rng() * 44;
          fillWrappedRadial(
            ctx,
            w,
            h,
            gx,
            gy,
            gr,
            rng() > 0.42 ? 'rgba(78,82,92,0.52)' : 'rgba(14,16,20,0.62)',
            'rgba(37,39,45,0)',
          );
        }
        for (let i = 0; i < 2400; i++) {
          const v = 22 + rng() * 72;
          ctx.fillStyle = `rgba(${c8(v)},${c8(v + 1)},${c8(v + 6)},0.34)`;
          ctx.fillRect(rng() * w, rng() * h, 1.5 + rng() * 2, 1.5 + rng() * 2);
        }
      },
      3,
      2,
    ),
  );

  // 6. Piazza Dante sunlit limestone flagstones with Etna basalt geometric bands
  const piazzaPaveTex = trackTex(
    makeBenedettiniCanvasTex(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#bdb4a4';
        ctx.fillRect(0, 0, w, h);
        const rng = mulberry32(3141);
        const n = 8;
        const s = w / n;
        for (let r = 0; r < n; r++) {
          for (let c = 0; c < n; c++) {
            const isBand = r === 0 || c === 0;
            const v = isBand ? 76 + rng() * 18 : 194 + rng() * 20;
            ctx.fillStyle = isBand
              ? `rgb(${c8(v)},${c8(v + 2)},${c8(v + 6)})`
              : `rgb(${c8(v + 6)},${c8(v)},${c8(v - 14)})`;
            ctx.fillRect(c * s + 2, r * s + 2, s - 4, s - 4);
            ctx.fillStyle = 'rgba(255,250,240,0.12)';
            ctx.fillRect(c * s + 2, r * s + 2, s - 4, 3);
          }
        }
      },
      10,
      10,
    ),
  );

  // 7. Cloister limestone & lava-stone paving
  const cloisterPaveTex = trackTex(
    makeBenedettiniCanvasTex(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#d4cbb9';
        ctx.fillRect(0, 0, w, h);
        const s = w / 4;
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            ctx.fillStyle = (r + c) % 2 === 0 ? '#cdc4b3' : '#e0d8c8';
            ctx.fillRect(c * s + 1.5, r * s + 1.5, s - 3, s - 3);
            ctx.strokeStyle = 'rgba(90,85,78,0.24)';
            ctx.strokeRect(c * s + 1.5, r * s + 1.5, s - 3, s - 3);
          }
        }
        ctx.strokeStyle = 'rgba(62,65,72,0.52)';
        ctx.lineWidth = 4;
        ctx.strokeRect(2, 2, w - 4, h - 4);
      },
      8,
      8,
    ),
  );

  // 8. San Nicolò l'Arena polished checkerboard marble nave floor
  const churchFloorTex = trackTex(
    makeBenedettiniCanvasTex(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#e7dfd0';
        ctx.fillRect(0, 0, w, h);
        const rng = mulberry32(1841);
        const n = 4;
        const s = w / n;
        for (let r = 0; r < n; r++) {
          for (let c = 0; c < n; c++) {
            const light = (r + c) % 2 === 0;
            ctx.fillStyle = light ? '#ece5d8' : '#b7aa97';
            ctx.fillRect(c * s + 3, r * s + 3, s - 6, s - 6);
            // Subtle diagonal marble vein inside each slab
            ctx.strokeStyle = light ? 'rgba(155,146,132,0.22)' : 'rgba(235,226,210,0.18)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(c * s + 8, r * s + 14 + rng() * 30);
            ctx.lineTo(c * s + s - 8, r * s + s - 14 - rng() * 30);
            ctx.stroke();
            ctx.strokeStyle = '#6f6559';
            ctx.lineWidth = 2;
            ctx.strokeRect(c * s + 3, r * s + 3, s - 6, s - 6);
          }
        }
      },
      10,
      10,
    ),
  );

  // 9. La Meridiana Solare (1841) — 40m inlaid brass & marble zodiac calendar line
  const meridianaTex = trackTex(
    makeBenedettiniCanvasTex(
      256,
      1024,
      (ctx, w, h) => {
        ctx.fillStyle = '#2a2521';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#efe9dc';
        ctx.fillRect(14, 8, w - 28, h - 16);
        // Inner gilt border lines
        ctx.strokeStyle = '#c9a044';
        ctx.lineWidth = 2;
        ctx.strokeRect(20, 14, w - 40, h - 28);
        // Central inlaid brass meridian rule
        ctx.fillStyle = '#d4a942';
        ctx.fillRect(w * 0.5 - 5, 10, 10, h - 20);
        // Degree & month graduation ticks
        ctx.fillStyle = '#524432';
        for (let y = 24; y < h - 24; y += 12) {
          const isMajor = y % 48 === 0;
          const tw = isMajor ? 48 : 20;
          ctx.fillRect(w * 0.5 - tw, y, tw * 2, isMajor ? 3 : 1.5);
        }
        // 12 Zodiac marble medallions flanking the brass meridian line
        const signs = ['CAP', 'AQU', 'PIS', 'ARI', 'TAU', 'GEM', 'CAN', 'LEO', 'VIR', 'LIB', 'SCO', 'SAG'];
        const colors = ['#8b3a2e', '#2f5d78', '#3c6e4e', '#9c6e2e'];
        for (let i = 0; i < 12; i++) {
          const cy = 54 + i * ((h - 108) / 11);
          const side = i % 2 === 0 ? -1 : 1;
          const cx = w * 0.5 + side * 66;
          ctx.fillStyle = colors[i % colors.length];
          ctx.beginPath();
          ctx.arc(cx, cy, 31, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#d4a942';
          ctx.lineWidth = 4;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(248,242,228,0.45)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(cx, cy, 24, 0, Math.PI * 2);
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
    ),
  );
  meridianaTex.wrapS = meridianaTex.wrapT = THREE.ClampToEdgeWrapping;

  // 10. Domus Romana Sotterranea — Polychrome Roman floor mosaic
  const romanMosaicTex = trackTex(
    makeBenedettiniCanvasTex(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#d8cbb4';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#2d2926';
        ctx.lineWidth = 22;
        ctx.strokeRect(20, 20, w - 40, h - 40);
        ctx.strokeStyle = '#9c452d';
        ctx.lineWidth = 10;
        ctx.strokeRect(42, 42, w - 84, h - 84);
        ctx.strokeStyle = '#2d2926';
        ctx.lineWidth = 6;
        ctx.strokeRect(60, 60, w - 120, h - 120);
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
        // 8-point Roman compass star inside central medallion
        ctx.fillStyle = '#ece3d0';
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(a - 0.18) * 38, cy + Math.sin(a - 0.18) * 38);
          ctx.lineTo(cx + Math.cos(a) * 92, cy + Math.sin(a) * 92);
          ctx.lineTo(cx + Math.cos(a + 0.18) * 38, cy + Math.sin(a + 0.18) * 38);
          ctx.closePath();
          ctx.fill();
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
    ),
  );
  romanMosaicTex.wrapS = romanMosaicTex.wrapT = THREE.ClampToEdgeWrapping;

  // 11. Biblioteche Riunite — Antique wooden bookshelves packed with historic leather tomes
  const bookshelfTex = trackTex(
    makeBenedettiniCanvasTex(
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
          ctx.fillStyle = '#201109';
          ctx.fillRect(0, y0 + 8, w, sh - 10);
          let bx = 8;
          while (bx < w - 12) {
            const bw = 7 + rng() * 11;
            const bh = (sh - 16) * (0.72 + rng() * 0.25);
            ctx.fillStyle = palette[Math.floor(rng() * palette.length)];
            ctx.fillRect(bx, y0 + sh - 6 - bh, bw - 1.5, bh);
            // Gold spine bands & subtle highlight
            ctx.fillStyle = 'rgba(220,185,95,0.72)';
            ctx.fillRect(bx + 1, y0 + sh - 6 - bh + 6, bw - 3.5, 2.5);
            ctx.fillRect(bx + 1, y0 + sh - 16, bw - 3.5, 2.5);
            ctx.fillStyle = 'rgba(255,245,220,0.12)';
            ctx.fillRect(bx, y0 + sh - 6 - bh, 1.5, bh);
            bx += bw;
          }
          // Solid walnut shelf plank
          ctx.fillStyle = '#5a3922';
          ctx.fillRect(0, y0 + sh - 6, w, 7);
          ctx.fillStyle = 'rgba(255,225,180,0.12)';
          ctx.fillRect(0, y0 + sh - 6, w, 1.5);
        }
        // Vertical bookcase stiles
        ctx.fillStyle = '#4e311d';
        ctx.fillRect(0, 0, 10, h);
        ctx.fillRect(w * 0.5 - 5, 0, 10, h);
        ctx.fillRect(w - 10, 0, 10, h);
      },
      3,
      2,
    ),
  );

  // 12. Sicilian turquoise, cobalt & ochre majolica dome tiles (SEAMLESS: 256 / 32 = 8 exact tiles!)
  const majolicaTex = trackTex(
    makeBenedettiniCanvasTex(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#1d6578';
        ctx.fillRect(0, 0, w, h);
        const colors = ['#2b8da3', '#1f5c8a', '#e4b63c', '#f0ece0'];
        const step = 32;
        for (let y = 0; y < h; y += step) {
          for (let x = 0; x < w; x += step) {
            const idx = (Math.floor(x / step) + Math.floor(y / step)) % colors.length;
            ctx.fillStyle = colors[idx];
            ctx.beginPath();
            ctx.moveTo(x + step * 0.5, y + 1.5);
            ctx.lineTo(x + step - 1.5, y + step * 0.5);
            ctx.lineTo(x + step * 0.5, y + step - 1.5);
            ctx.lineTo(x + 1.5, y + step * 0.5);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.34)';
            ctx.lineWidth = 1.2;
            ctx.stroke();
          }
        }
      },
      4,
      2,
    ),
  );

  // 13. Veined white Carrara marble
  const carraraTex = trackTex(
    makeBenedettiniCanvasTex(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#f2ede3';
        ctx.fillRect(0, 0, w, h);
        const rng = mulberry32(1558);
        ctx.strokeStyle = 'rgba(136,134,130,0.24)';
        ctx.lineWidth = 1.6;
        for (let i = 0; i < 22; i++) {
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
    ),
  );

  // 14. Polychrome Sicilian Baroque altar marble (red jasper, ochre & serpentine)
  const polychromeTex = trackTex(
    makeBenedettiniCanvasTex(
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
        ctx.strokeStyle = '#d9b55c';
        ctx.lineWidth = 2;
        ctx.strokeRect(46, 46, w - 92, h - 92);
      },
      2,
      2,
    ),
  );

  // 15. Sicilian terracotta coppi roof tiles (SEAMLESS: 256 / 16 = 16 exact cols & rows!)
  const roofTex = trackTex(
    makeBenedettiniCanvasTex(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#8b4d32';
        ctx.fillRect(0, 0, w, h);
        const rng = mulberry32(419);
        for (let y = 0; y < h; y += 16) {
          for (let x = 0; x < w; x += 16) {
            const v = rng() * 28;
            const gr = ctx.createLinearGradient(x, y, x + 16, y);
            gr.addColorStop(0, `rgb(${c8(128 + v)},${c8(72 + v * 0.5)},${c8(46 + v * 0.35)})`);
            gr.addColorStop(0.5, `rgb(${c8(176 + v)},${c8(102 + v * 0.55)},${c8(66 + v * 0.35)})`);
            gr.addColorStop(1, `rgb(${c8(116 + v)},${c8(64 + v * 0.45)},${c8(40 + v * 0.3)})`);
            ctx.fillStyle = gr;
            ctx.fillRect(x + 1, y + 1, 14, 14);
            ctx.fillStyle = 'rgba(40,18,8,0.28)';
            ctx.fillRect(x + 1, y + 13, 14, 2);
          }
        }
      },
      6,
      4,
    ),
  );

  const roofBump = trackTex(
    makeBenedettiniCanvasTex(
      128,
      128,
      (ctx, w, h) => {
        for (let y = 0; y < h; y += 8) {
          for (let x = 0; x < w; x += 8) {
            const gr = ctx.createLinearGradient(x, y, x + 8, y);
            gr.addColorStop(0, '#444');
            gr.addColorStop(0.5, '#eee');
            gr.addColorStop(1, '#333');
            ctx.fillStyle = gr;
            ctx.fillRect(x, y, 8, 7);
            ctx.fillStyle = '#222';
            ctx.fillRect(x, y + 7, 8, 1);
          }
        }
      },
      6,
      4,
      true,
    ),
  );

  // 16. Sunlit Mediterranean gravel footpath
  const gravelTex = trackTex(
    makeBenedettiniCanvasTex(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#d4c8b2';
        ctx.fillRect(0, 0, w, h);
        const rng = mulberry32(7701);
        for (let i = 0; i < 2400; i++) {
          const v = 160 + rng() * 70;
          ctx.fillStyle = `rgba(${c8(v + 6)},${c8(v)},${c8(v - 16)},0.45)`;
          ctx.fillRect(rng() * w, rng() * h, 1.8, 1.8);
        }
      },
      8,
      8,
    ),
  );

  // 17. Baroque window + wrought-iron balcony cutout (SEAMLESS railing: 128 / 16 = 8 bars)
  const winTex = trackTex(
    makeBenedettiniCanvasTex(128, 256, (ctx, w, h) => {
      const gr = ctx.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, '#333942');
      gr.addColorStop(0.55, '#463b30');
      gr.addColorStop(1, '#262320');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, w, h);
      // Sky reflection diagonal
      ctx.fillStyle = 'rgba(215,232,248,0.22)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.78, 0);
      ctx.lineTo(0, h * 0.45);
      ctx.closePath();
      ctx.fill();
      // Deep timber muntins & outer frame
      ctx.strokeStyle = '#6c533b';
      ctx.lineWidth = 7;
      ctx.strokeRect(3.5, 3.5, w - 7, h - 7);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.moveTo(0, h * 0.34);
      ctx.lineTo(w, h * 0.34);
      ctx.moveTo(0, h * 0.68);
      ctx.lineTo(w, h * 0.68);
      ctx.stroke();
    }),
  );
  winTex.wrapS = winTex.wrapT = THREE.ClampToEdgeWrapping;

  const ironFenceTex = trackTex(
    makeBenedettiniCanvasTex(
      128,
      96,
      (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = '#1f2329';
        ctx.strokeStyle = '#1f2329';
        ctx.fillRect(0, 8, w, 5);
        ctx.fillRect(0, h - 8, w, 5);
        ctx.fillRect(0, 26, w, 3.5);
        for (let x = 8; x < w; x += 16) {
          ctx.fillRect(x - 1.5, 8, 3, h - 14);
          ctx.beginPath();
          ctx.arc(x, 6, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.lineWidth = 3;
        for (let x = 16; x < w; x += 32) {
          ctx.beginPath();
          ctx.arc(x, 17, 7, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(x, h * 0.62, 11, 0, Math.PI * 2);
          ctx.stroke();
        }
      },
      2,
      1,
    ),
  );
  ironFenceTex.wrapT = THREE.ClampToEdgeWrapping;

  // 18. Monumental Corridoio dell'Orologio wall clock face
  const clockTex = trackTex(
    makeBenedettiniCanvasTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#2d241c';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f4eee0';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 112, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c89e42';
      ctx.lineWidth = 10;
      ctx.stroke();
      // Subtle minute tick ring
      ctx.strokeStyle = '#5c4b36';
      for (let m = 0; m < 60; m++) {
        const a = (m / 60) * Math.PI * 2;
        const r0 = m % 5 === 0 ? 96 : 101;
        ctx.lineWidth = m % 5 === 0 ? 2.5 : 1;
        ctx.beginPath();
        ctx.moveTo(w / 2 + Math.cos(a) * r0, h / 2 + Math.sin(a) * r0);
        ctx.lineTo(w / 2 + Math.cos(a) * 106, h / 2 + Math.sin(a) * 106);
        ctx.stroke();
      }
      ctx.fillStyle = '#261e16';
      ctx.font = 'bold 20px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
        ctx.fillText(numerals[i], w / 2 + Math.cos(a) * 80, h / 2 + Math.sin(a) * 80);
      }
      ctx.strokeStyle = '#1a1510';
      ctx.lineCap = 'round';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(w / 2, h / 2);
      ctx.lineTo(w / 2, h / 2 - 66);
      ctx.moveTo(w / 2, h / 2);
      ctx.lineTo(w / 2 + 46, h / 2 - 22);
      ctx.stroke();
      ctx.fillStyle = '#c89e42';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 7, 0, Math.PI * 2);
      ctx.fill();
    }),
  );
  clockTex.wrapS = clockTex.wrapT = THREE.ClampToEdgeWrapping;

  // 19. Baroque side-chapel altar painting canvas
  const paintingTex = trackTex(
    makeBenedettiniCanvasTex(128, 256, (ctx, w, h) => {
      const gr = ctx.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#495f7c');
      gr.addColorStop(0.35, '#9e7d4a');
      gr.addColorStop(0.7, '#4f2c1f');
      gr.addColorStop(1, '#221510');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, w, h);
      const rad = ctx.createRadialGradient(w * 0.5, h * 0.30, 5, w * 0.5, h * 0.30, 54);
      rad.addColorStop(0, 'rgba(255,235,172,0.88)');
      rad.addColorStop(0.5, 'rgba(230,180,96,0.32)');
      rad.addColorStop(1, 'rgba(255,210,120,0)');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, w, h);
      // Stylized chiaroscuro altar drapery silhouette
      ctx.fillStyle = 'rgba(130,36,28,0.58)';
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.36);
      ctx.lineTo(w * 0.76, h * 0.86);
      ctx.lineTo(w * 0.24, h * 0.86);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#d4af52';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.strokeStyle = '#7a5920';
      ctx.lineWidth = 2;
      ctx.strokeRect(10, 10, w - 20, h - 20);
    }),
  );
  paintingTex.wrapS = paintingTex.wrapT = THREE.ClampToEdgeWrapping;

  // 20. UNICT / UNESCO marble entrance plaque
  const plaqueTex = trackTex(
    makeBenedettiniCanvasTex(512, 128, (ctx, w, h) => {
      ctx.fillStyle = '#f3eee2';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#5c4b34';
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.strokeStyle = '#c8a252';
      ctx.lineWidth = 2;
      ctx.strokeRect(15, 15, w - 30, h - 30);
      ctx.fillStyle = '#2d241b';
      ctx.font = 'bold 28px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('MONASTERO DEI BENEDETTINI', w / 2, h * 0.36);
      ctx.font = '600 20px Georgia, serif';
      ctx.fillStyle = '#694d2f';
      ctx.fillText('UNIVERSITÀ DI CATANIA · PATRIMONIO UNESCO', w / 2, h * 0.68);
    }),
  );
  plaqueTex.wrapS = plaqueTex.wrapT = THREE.ClampToEdgeWrapping;

  // 21. NEW: Aged Sicilian walnut woodgrain (Coro di Notte stalls, Refettorio, Library, Organ case)
  const walnutTex = trackTex(
    makeBenedettiniCanvasTex(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#52341e';
        ctx.fillRect(0, 0, w, h);
        const rng = mulberry32(1748);
        for (let y = 0; y < h; y += 3) {
          const v = (rng() - 0.5) * 24;
          ctx.fillStyle = `rgb(${c8(82 + v)},${c8(52 + v * 0.65)},${c8(30 + v * 0.45)})`;
          ctx.fillRect(0, y, w, 3);
        }
        ctx.strokeStyle = 'rgba(30,16,8,0.28)';
        ctx.lineWidth = 2;
        for (let x = 0; x < w; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
      },
      2,
      2,
    ),
  );

  // 22. NEW: Ribbed lead sheets for San Nicolò l'Arena 62m dome
  const domeLeadTex = trackTex(
    makeBenedettiniCanvasTex(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#8d887e';
        ctx.fillRect(0, 0, w, h);
        const cols = 8;
        const cw = w / cols;
        for (let c = 0; c < cols; c++) {
          const x = c * cw;
          const gr = ctx.createLinearGradient(x, 0, x + cw, 0);
          gr.addColorStop(0, '#726d65');
          gr.addColorStop(0.18, '#9b968c');
          gr.addColorStop(0.82, '#8b867c');
          gr.addColorStop(1, '#68635b');
          ctx.fillStyle = gr;
          ctx.fillRect(x, 0, cw, h);
        }
        ctx.strokeStyle = 'rgba(55,52,48,0.22)';
        ctx.lineWidth = 1.5;
        for (let y = 0; y < h; y += 32) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
      },
      4,
      2,
    ),
  );

  // 23. NEW: Coffered bronze portal panels
  const bronzeDoorTex = trackTex(
    makeBenedettiniCanvasTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#473626';
      ctx.fillRect(0, 0, w, h);
      const cw = w / 2;
      const ch = h / 4;
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 2; c++) {
          const x = c * cw + 12;
          const y = r * ch + 8;
          ctx.fillStyle = '#382a1d';
          ctx.fillRect(x, y, cw - 24, ch - 16);
          ctx.strokeStyle = '#6b533b';
          ctx.lineWidth = 3;
          ctx.strokeRect(x + 4, y + 4, cw - 32, ch - 24);
        }
      }
    }),
  );
  bronzeDoorTex.wrapS = bronzeDoorTex.wrapT = THREE.ClampToEdgeWrapping;

  // 24. NEW: Etna basalt masonry texture
  const basaltTex = trackTex(
    makeBenedettiniCanvasTex(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#444850';
        ctx.fillRect(0, 0, w, h);
        const rng = mulberry32(9901);
        for (let i = 0; i < 1600; i++) {
          const v = 46 + rng() * 44;
          ctx.fillStyle = `rgba(${c8(v)},${c8(v + 2)},${c8(v + 6)},0.45)`;
          ctx.fillRect(rng() * w, rng() * h, 2, 2);
        }
      },
      3,
      3,
    ),
  );

  // 25. NEW: Mediterranean lawn grass texture
  const lawnTex = trackTex(
    makeBenedettiniCanvasTex(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#48793d';
        ctx.fillRect(0, 0, w, h);
        const rng = mulberry32(6012);
        for (let i = 0; i < 2400; i++) {
          const v = rng() * 34;
          ctx.fillStyle = `rgba(${c8(58 + v)},${c8(108 + v * 1.15)},${c8(48 + v * 0.6)},0.48)`;
          ctx.fillRect(rng() * w, rng() * h, 2, 4);
        }
      },
      8,
      8,
    ),
  );

  // 26. NEW: Fountain water ripple texture
  const waterTex = trackTex(
    makeBenedettiniCanvasTex(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#368a9c';
        ctx.fillRect(0, 0, w, h);
        const rng = mulberry32(2026);
        ctx.strokeStyle = 'rgba(185,235,245,0.24)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 18; i++) {
          const cx = rng() * w;
          const cy = rng() * h;
          const r = 10 + rng() * 28;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      },
      2,
      2,
    ),
  );

  // 27. NEW: Soft volumetric sunbeam alpha gradient (for Meridiana gnomon light shaft)
  const sunbeamTex = trackTex(
    makeBenedettiniCanvasTex(64, 256, (ctx, w, h) => {
      const vg = ctx.createLinearGradient(0, 0, 0, h);
      vg.addColorStop(0, 'rgba(255,240,180,0.0)');
      vg.addColorStop(0.15, 'rgba(255,238,175,0.75)');
      vg.addColorStop(0.85, 'rgba(255,232,160,0.55)');
      vg.addColorStop(1, 'rgba(255,225,140,0.0)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);
    }),
  );
  sunbeamTex.wrapS = sunbeamTex.wrapT = THREE.ClampToEdgeWrapping;

  // 28. NEW: Mediterranean tree bark grain
  const barkTex = trackTex(
    makeBenedettiniCanvasTex(
      128,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#5c4432';
        ctx.fillRect(0, 0, w, h);
        const rng = mulberry32(3318);
        for (let x = 0; x < w; x += 4) {
          const v = (rng() - 0.5) * 32;
          ctx.fillStyle = `rgb(${c8(92 + v)},${c8(68 + v * 0.75)},${c8(50 + v * 0.6)})`;
          ctx.fillRect(x, 0, 4, h);
        }
      },
      2,
      3,
    ),
  );

  _cachedMats = {
    siracusaLimestone: new THREE.MeshStandardMaterial({
      color: 0xf6efdf,
      map: limestoneTex,
      bumpMap: limestoneBump,
      bumpScale: 0.045,
      roughness: 0.72,
      metalness: 0.02,
      emissive: 0x221d16,
      emissiveIntensity: 0.16,
    }),
    limestoneTrim: new THREE.MeshStandardMaterial({
      color: 0xe6dac2,
      roughness: 0.66,
      metalness: 0.02,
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
      bumpMap: stuccoCofferBump,
      bumpScale: 0.07,
      roughness: 0.68,
      emissive: 0x463d30,
      emissiveIntensity: 0.36,
      side: THREE.DoubleSide,
    }),
    unfinishedMasonry: new THREE.MeshStandardMaterial({
      color: 0xefe5d6,
      map: unfinishedTex,
      bumpMap: limestoneBump,
      bumpScale: 0.06,
      roughness: 0.86,
      emissive: 0x2b241c,
      emissiveIntensity: 0.22,
    }),
    carraraMarble: new THREE.MeshStandardMaterial({
      color: 0xfaf7f0,
      map: carraraTex,
      roughness: 0.34,
      metalness: 0.04,
      emissive: 0x24221d,
      emissiveIntensity: 0.18,
    }),
    polychromeMarble: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: polychromeTex,
      roughness: 0.30,
      metalness: 0.06,
      emissive: 0x241612,
      emissiveIntensity: 0.20,
    }),
    churchFloorMarble: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: churchFloorTex,
      roughness: 0.32,
      metalness: 0.05,
      emissive: 0x26211a,
      emissiveIntensity: 0.20,
    }),
    meridianaDial: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: meridianaTex,
      roughness: 0.32,
      metalness: 0.16,
      emissive: 0x342a18,
      emissiveIntensity: 0.24,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    romanMosaic: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: romanMosaicTex,
      roughness: 0.68,
      emissive: 0x34281b,
      emissiveIntensity: 0.28,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    bookshelfWall: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: bookshelfTex,
      roughness: 0.72,
      emissive: 0x2a1c12,
      emissiveIntensity: 0.28,
    }),
    walnutWood: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: walnutTex,
      roughness: 0.60,
      metalness: 0.04,
      emissive: 0x1d1108,
      emissiveIntensity: 0.18,
    }),
    lavaFlow1669: new THREE.MeshStandardMaterial({
      color: 0xb8bec8,
      map: lava1669Tex,
      bumpMap: lava1669Tex,
      bumpScale: 0.12,
      roughness: 0.88,
      metalness: 0.08,
      emissive: 0x181a20,
      emissiveIntensity: 0.26,
    }),
    basaltStone: new THREE.MeshStandardMaterial({
      color: 0xd8dce4,
      map: basaltTex,
      roughness: 0.82,
      metalness: 0.06,
      emissive: 0x15171c,
      emissiveIntensity: 0.20,
    }),
    piazzaPaving: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: piazzaPaveTex,
      bumpMap: piazzaPaveTex,
      bumpScale: 0.03,
      roughness: 0.80,
    }),
    cloisterPaving: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: cloisterPaveTex,
      roughness: 0.72,
    }),
    gravelPath: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: gravelTex,
      roughness: 0.90,
    }),
    lawnGrass: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: lawnTex,
      roughness: 0.92,
    }),
    terracottaRoof: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: roofTex,
      bumpMap: roofBump,
      bumpScale: 0.06,
      roughness: 0.84,
    }),
    domeLead: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: domeLeadTex,
      roughness: 0.50,
      metalness: 0.28,
      emissive: 0x1c1b18,
      emissiveIntensity: 0.14,
    }),
    majolicaDome: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: majolicaTex,
      roughness: 0.24,
      metalness: 0.14,
    }),
    wroughtIron: new THREE.MeshStandardMaterial({
      color: 0x22262c,
      roughness: 0.44,
      metalness: 0.64,
    }),
    railingAlpha: new THREE.MeshStandardMaterial({
      map: ironFenceTex,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.48,
      metalness: 0.48,
    }),
    baroqueWindow: new THREE.MeshStandardMaterial({
      map: winTex,
      roughness: 0.24,
      metalness: 0.26,
      emissive: 0x282018,
      emissiveIntensity: 0.24,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    bronzeDoor: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: bronzeDoorTex,
      roughness: 0.46,
      metalness: 0.44,
    }),
    deCarloRed: new THREE.MeshStandardMaterial({
      color: 0xa63128,
      roughness: 0.42,
      metalness: 0.38,
      emissive: 0x260906,
      emissiveIntensity: 0.18,
    }),
    glassPavilion: new THREE.MeshStandardMaterial({
      color: 0xc2e2ef,
      roughness: 0.12,
      metalness: 0.20,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    sunbeamMat: new THREE.MeshBasicMaterial({
      color: 0xffe9a6,
      map: sunbeamTex,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    waterPool: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: waterTex,
      bumpMap: waterTex,
      bumpScale: 0.025,
      roughness: 0.10,
      metalness: 0.16,
      transparent: true,
      opacity: 0.86,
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
      roughness: 0.54,
      emissive: 0x241a10,
      emissiveIntensity: 0.22,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    clockFace: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: clockTex,
      roughness: 0.45,
      emissive: 0x2e281d,
      emissiveIntensity: 0.25,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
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
    bark: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: barkTex,
      bumpMap: barkTex,
      bumpScale: 0.05,
      roughness: 0.92,
    }),
    plaqueMat: new THREE.MeshStandardMaterial({
      map: plaqueTex,
      roughness: 0.52,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  };

  return _cachedMats;
}