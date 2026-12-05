import * as THREE from 'three';
import type { AABB, CircleCollider } from './City';
import { PAVE_Y } from './duomoEtneaLayout';
import { STESICORO_LAYOUT, STESICORO_Z } from './stesicoroLayout';
import { STRUCTURE_BY_ID } from './cataniaRegistry';
import { mountStandaloneStructure } from './standaloneMount';
import { makeOBB, obbToCollider } from './orientedFrame';
import { mulberry32 } from '../utils';
import { getActiveCityNatureCollector } from './natureGlbLoader';

/* ─────────────────────────── procedural PBR textures & materials ─────────────────────────── */

const _matCache = new Map<string, THREE.MeshStandardMaterial>();
function cachedStdMat(
  key: string,
  create: () => THREE.MeshStandardMaterial
): THREE.MeshStandardMaterial {
  let m = _matCache.get(key);
  if (!m) {
    m = create();
    _matCache.set(key, m);
  }
  return m;
}

function solid(
  color: number,
  roughness = 0.85,
  metalness = 0,
  extra?: Partial<THREE.MeshStandardMaterialParameters>
): THREE.MeshStandardMaterial {
  const key = `st_s|${color}|${roughness}|${metalness}|${extra?.emissive ?? -1}|${extra?.emissiveIntensity ?? 0}|${extra?.transparent ? 1 : 0}|${extra?.opacity ?? 1}|${extra?.side ?? 0}`;
  return cachedStdMat(
    key,
    () =>
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        ...(extra ?? {}),
      })
  );
}

function makeCanvasTex(
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeat = false,
  isLinear = false
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = isLinear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
  }
  t.name = key;
  return t;
}

function makeSignMat(
  key: string,
  text: string,
  opts: {
    bg: string;
    fg: string;
    border?: string;
    subtext?: string;
    font?: string;
    emissive?: number;
    emissiveIntensity?: number;
    w?: number;
    h?: number;
    accentLeft?: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
    extraDraw?: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  }
): THREE.MeshStandardMaterial {
  return cachedStdMat(`st_sign|${key}`, () => {
    const W = opts.w ?? 512;
    const H = opts.h ?? 128;
    const tex = makeCanvasTex(key, W, H, (ctx) => {
      ctx.fillStyle = opts.bg;
      ctx.fillRect(0, 0, W, H);
      // Subtle top-to-bottom lighting gradient for depth
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, 'rgba(255,255,255,0.08)');
      grad.addColorStop(1, 'rgba(0,0,0,0.12)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      if (opts.border) {
        ctx.strokeStyle = opts.border;
        ctx.lineWidth = 6;
        ctx.strokeRect(5, 5, W - 10, H - 10);
      }
      if (opts.accentLeft) {
        opts.accentLeft(ctx, W, H);
      }
      if (opts.extraDraw) {
        opts.extraDraw(ctx, W, H);
      }
      if (text) {
        ctx.fillStyle = opts.fg;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = opts.font ?? 'bold 42px Georgia, serif';
        const cx = opts.accentLeft ? W * 0.56 : W * 0.5;
        ctx.fillText(text, cx, opts.subtext ? H * 0.41 : H * 0.52);
        if (opts.subtext) {
          ctx.font = '600 22px system-ui, sans-serif';
          ctx.globalAlpha = 0.88;
          ctx.fillText(opts.subtext, cx, H * 0.76);
          ctx.globalAlpha = 1;
        }
      }
    });
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.42,
      metalness: 0.12,
      emissive: opts.emissive ?? 0x000000,
      emissiveIntensity: opts.emissiveIntensity ?? 0,
    });
  });
}

function makeStoneMat(
  key: string,
  baseHex: string,
  jointHex: string,
  cols: number,
  rows: number,
  roughness: number,
  seed: number,
  bumpScale = 0.045,
  repeatX = 1,
  repeatY = 1
): THREE.MeshStandardMaterial {
  return cachedStdMat(`st_stone_pbr|${key}`, () => {
    const rng = mulberry32(seed);
    const rngBump = mulberry32(seed + 999);

    const tex = makeCanvasTex(
      key,
      512,
      512,
      (ctx, W, H) => {
        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, W, H);
        const bw = W / cols;
        const bh = H / rows;

        // Per-block tonal variation + subtle bevel lighting
        for (let r = 0; r < rows; r++) {
          const off = (r % 2) * (bw * 0.5);
          for (let c = -1; c <= cols; c++) {
            const x = c * bw + off;
            const y = r * bh;
            const alpha = (rng() - 0.5) * 0.16;
            ctx.fillStyle =
              alpha > 0 ? `rgba(255,250,240,${alpha})` : `rgba(18,16,14,${-alpha})`;
            ctx.fillRect(x, y, bw, bh);

            // Top edge highlight & bottom edge AO inside each stone course
            ctx.fillStyle = 'rgba(255,255,255,0.06)';
            ctx.fillRect(x + 2, y + 2, bw - 4, 3);
            ctx.fillStyle = 'rgba(0,0,0,0.09)';
            ctx.fillRect(x + 2, y + bh - 4, bw - 4, 3);
          }
        }

        // Mineral micro-grain speckles (volcanic pores / limestone fossils)
        for (let i = 0; i < 2400; i++) {
          const gx = rng() * W;
          const gy = rng() * H;
          const gs = 1 + rng() * 2.2;
          ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.075)';
          ctx.fillRect(gx, gy, gs, gs);
        }

        // Recessed mortar joints
        ctx.strokeStyle = jointHex;
        ctx.lineWidth = 3;
        for (let r = 0; r <= rows; r++) {
          ctx.beginPath();
          ctx.moveTo(0, r * bh);
          ctx.lineTo(W, r * bh);
          ctx.stroke();
        }
        for (let r = 0; r < rows; r++) {
          const off = (r % 2) * (bw * 0.5);
          for (let c = -1; c <= cols; c++) {
            const x = c * bw + off;
            ctx.beginPath();
            ctx.moveTo(x, r * bh);
            ctx.lineTo(x, (r + 1) * bh);
            ctx.stroke();
          }
        }
      },
      true
    );

    const bump = makeCanvasTex(
      `${key}_bump`,
      512,
      512,
      (ctx, W, H) => {
        ctx.fillStyle = '#c8c8c8';
        ctx.fillRect(0, 0, W, H);
        const bw = W / cols;
        const bh = H / rows;
        for (let r = 0; r < rows; r++) {
          const off = (r % 2) * (bw * 0.5);
          for (let c = -1; c <= cols; c++) {
            const lum = Math.floor(175 + (rngBump() - 0.5) * 46);
            ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
            ctx.fillRect(c * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
          }
        }
        for (let i = 0; i < 2600; i++) {
          const v = Math.floor(110 + rngBump() * 110);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(rngBump() * W, rngBump() * H, 2, 2);
        }
        ctx.strokeStyle = '#303030';
        ctx.lineWidth = 5;
        for (let r = 0; r <= rows; r++) {
          ctx.beginPath();
          ctx.moveTo(0, r * bh);
          ctx.lineTo(W, r * bh);
          ctx.stroke();
        }
        for (let r = 0; r < rows; r++) {
          const off = (r % 2) * (bw * 0.5);
          for (let c = -1; c <= cols; c++) {
            const x = c * bw + off;
            ctx.beginPath();
            ctx.moveTo(x, r * bh);
            ctx.lineTo(x, (r + 1) * bh);
            ctx.stroke();
          }
        }
      },
      true,
      true
    );

    tex.repeat.set(repeatX, repeatY);
    bump.repeat.set(repeatX, repeatY);

    return new THREE.MeshStandardMaterial({
      map: tex,
      bumpMap: bump,
      bumpScale,
      roughness,
      metalness: 0.02,
    });
  });
}

function makeRusticatedBandMat(
  key: string,
  baseHex: string,
  grooveHex: string,
  seed: number
): THREE.MeshStandardMaterial {
  return makeStoneMat(key, baseHex, grooveHex, 2, 10, 0.78, seed, 0.06, 1.5, 1.5);
}

function makeRomanMasonryMat(): THREE.MeshStandardMaterial {
  return cachedStdMat('st_roman_masonry_pbr', () => {
    const rng = mulberry32(4177);
    const rngB = mulberry32(5177);
    const tex = makeCanvasTex(
      'roman_masonry',
      512,
      512,
      (ctx, W, H) => {
        // Ancient sandy lime mortar base
        ctx.fillStyle = '#5a534a';
        ctx.fillRect(0, 0, W, H);
        // Authentic Catania Roman opus incertum / vittatum in dark Etna lava + occasional terracotta leveling courses
        const rows = 14;
        const rh = H / rows;
        for (let r = 0; r < rows; r++) {
          const isBrick = r % 5 === 2;
          const cols = isBrick ? 10 : 6;
          const cw = W / cols;
          const off = (r % 2) * cw * 0.45;
          for (let c = -1; c <= cols; c++) {
            const v = Math.floor((rng() - 0.5) * 30);
            const jx = (rng() - 0.5) * 4;
            const jy = (rng() - 0.5) * 2.5;
            if (isBrick) {
              ctx.fillStyle = `rgb(${152 + v}, ${78 + Math.floor(v * 0.5)}, ${54 + Math.floor(v * 0.4)})`;
            } else {
              // Dark volcanic Etna basalt with weathered grey patina
              ctx.fillStyle = `rgb(${56 + v}, ${55 + v}, ${58 + v})`;
            }
            ctx.fillRect(c * cw + off + 2 + jx, r * rh + 2 + jy, cw - 4, rh - 4);
          }
        }
        // Lichen / volcanic weathering specks
        for (let i = 0; i < 1400; i++) {
          const t = rng();
          ctx.fillStyle =
            t > 0.85
              ? 'rgba(130,136,102,0.12)'
              : t > 0.4
                ? 'rgba(20,18,16,0.14)'
                : 'rgba(220,210,190,0.08)';
          ctx.fillRect(rng() * W, rng() * H, 3, 3);
        }
      },
      true
    );

    const bump = makeCanvasTex(
      'roman_masonry_bump',
      512,
      512,
      (ctx, W, H) => {
        ctx.fillStyle = '#282828';
        ctx.fillRect(0, 0, W, H);
        const rows = 14;
        const rh = H / rows;
        for (let r = 0; r < rows; r++) {
          const isBrick = r % 5 === 2;
          const cols = isBrick ? 10 : 6;
          const cw = W / cols;
          const off = (r % 2) * cw * 0.45;
          for (let c = -1; c <= cols; c++) {
            const lum = Math.floor(155 + rngB() * 85);
            ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
            ctx.fillRect(c * cw + off + 3, r * rh + 3, cw - 6, rh - 6);
          }
        }
      },
      true,
      true
    );

    tex.repeat.set(1.8, 1.8);
    bump.repeat.set(1.8, 1.8);
    return new THREE.MeshStandardMaterial({
      map: tex,
      bumpMap: bump,
      bumpScale: 0.11,
      roughness: 0.95,
      metalness: 0,
    });
  });
}

function makeRomanBrickMat(): THREE.MeshStandardMaterial {
  return makeStoneMat(
    'st_roman_terracotta_brick',
    '#9a573f',
    'rgba(210,194,168,0.52)',
    8,
    14,
    0.92,
    4188,
    0.075,
    1.5,
    1.5
  );
}

function makeWindowGlassMat(key: string, warm = false): THREE.MeshStandardMaterial {
  return cachedStdMat(`st_win_glass|${key}|${warm ? 1 : 0}`, () => {
    const tex = makeCanvasTex(key, 128, 256, (ctx, W, H) => {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      if (warm) {
        grad.addColorStop(0, '#ffeec7');
        grad.addColorStop(0.55, '#f2c77c');
        grad.addColorStop(1, '#c98e46');
      } else {
        grad.addColorStop(0, '#3e5368');
        grad.addColorStop(0.45, '#253342');
        grad.addColorStop(1, '#18212b');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Subtle diagonal Sicilian sky reflection streak
      ctx.fillStyle = warm ? 'rgba(255,255,255,0.16)' : 'rgba(180,215,245,0.14)';
      ctx.beginPath();
      ctx.moveTo(0, H * 0.12);
      ctx.lineTo(W, 0);
      ctx.lineTo(W, H * 0.28);
      ctx.lineTo(0, H * 0.45);
      ctx.closePath();
      ctx.fill();

      // Traditional wooden/iron window mullions & transoms
      ctx.fillStyle = warm ? 'rgba(55,38,24,0.65)' : 'rgba(18,22,28,0.82)';
      ctx.fillRect(W / 2 - 3, 0, 6, H);
      ctx.fillRect(0, H * 0.34, W, 6);
      ctx.fillRect(0, H * 0.68, W, 5);
      ctx.strokeStyle = warm ? 'rgba(70,50,30,0.7)' : 'rgba(15,18,24,0.85)';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, W - 8, H - 8);
    });
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: warm ? 0.2 : 0.16,
      metalness: warm ? 0.15 : 0.42,
      emissive: warm ? 0xffbf5e : 0x0b121c,
      emissiveIntensity: warm ? 0.68 : 0.12,
    });
  });
}

function makeStesicoroPavingMat(): THREE.MeshStandardMaterial {
  return cachedStdMat('st_radial_paving_pbr', () => {
    const tex = makeCanvasTex('stesicoro_radial_paving', 1024, 1024, (ctx, W, H) => {
      const cx = W / 2;
      const cy = H / 2;
      ctx.fillStyle = '#d4cab6';
      ctx.fillRect(0, 0, W, H);

      // Outer dark lava basalt ring
      ctx.fillStyle = '#383a40';
      ctx.beginPath();
      ctx.arc(cx, cy, W * 0.485, 0, Math.PI * 2);
      ctx.fill();

      // Alternating radial basalt & white Syracuse limestone wedges (16-point star)
      const rays = 16;
      for (let i = 0; i < rays; i++) {
        const a0 = (i / rays) * Math.PI * 2;
        const a1 = ((i + 0.5) / rays) * Math.PI * 2;
        ctx.fillStyle = i % 2 === 0 ? '#e3dac6' : '#454850';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, W * 0.445, a0, a1);
        ctx.closePath();
        ctx.fill();
      }

      // Concentric limestone bands & cobble joints
      ctx.strokeStyle = '#efe7d6';
      ctx.lineWidth = 14;
      for (const rFrac of [0.46, 0.34, 0.22]) {
        ctx.beginPath();
        ctx.arc(cx, cy, W * rFrac, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(20,20,24,0.34)';
      ctx.lineWidth = 2;
      for (let ring = 40; ring < W * 0.48; ring += 22) {
        ctx.beginPath();
        ctx.arc(cx, cy, ring, 0, Math.PI * 2);
        ctx.stroke();
      }
    });

    const bump = makeCanvasTex(
      'stesicoro_radial_paving_bump',
      512,
      512,
      (ctx, W, H) => {
        const cx = W / 2;
        const cy = H / 2;
        ctx.fillStyle = '#c8c8c8';
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = '#3c3c3c';
        ctx.lineWidth = 2;
        for (let ring = 20; ring < W * 0.48; ring += 12) {
          ctx.beginPath();
          ctx.arc(cx, cy, ring, 0, Math.PI * 2);
          ctx.stroke();
        }
      },
      false,
      true
    );

    return new THREE.MeshStandardMaterial({
      map: tex,
      bumpMap: bump,
      bumpScale: 0.03,
      roughness: 0.86,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
  });
}

function makeStripeAwningMat(key: string, c1: string, c2: string): THREE.MeshStandardMaterial {
  return cachedStdMat(`st_awning|${key}`, () => {
    const tex = makeCanvasTex(
      `awning_${key}`,
      256,
      256,
      (ctx, W, H) => {
        const stripes = 8;
        const sw = W / stripes;
        for (let i = 0; i < stripes; i++) {
          ctx.fillStyle = i % 2 === 0 ? c1 : c2;
          ctx.fillRect(i * sw, 0, sw, H);
        }
        // Subtle fabric weave shading
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, 'rgba(255,255,255,0.08)');
        grad.addColorStop(1, 'rgba(0,0,0,0.16)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
      },
      true
    );
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.9,
      metalness: 0,
      side: THREE.DoubleSide,
    });
  });
}

function makeRailingMat(): THREE.MeshStandardMaterial {
  return cachedStdMat('st_wrought_rail', () => {
    const tex = makeCanvasTex(
      'st_wrought_rail_tex',
      128,
      128,
      (ctx, W, H) => {
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = '#1b1d22';
        ctx.fillRect(0, 6, W, 10);
        ctx.fillRect(0, H - 14, W, 10);
        ctx.fillRect(0, H * 0.28, W, 5);
        for (let x = 8; x < W; x += 16) {
          ctx.fillRect(x, 8, 4, H - 16);
          ctx.beginPath();
          ctx.arc(x + 2, 10, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = '#1b1d22';
        ctx.lineWidth = 3;
        for (let x = 16; x < W; x += 32) {
          ctx.beginPath();
          ctx.arc(x, H * 0.19, 9, 0, Math.PI * 2);
          ctx.stroke();
        }
      },
      true
    );
    return new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.42,
      metalness: 0.62,
    });
  });
}

// Ornate wrought-iron fence around Bellini Monument featuring alternating laurel wreaths & musical lyres
function makeBelliniFenceMat(): THREE.MeshStandardMaterial {
  return cachedStdMat('st_bellini_laurel_fence', () => {
    const tex = makeCanvasTex(
      'bellini_laurel_fence_tex',
      256,
      128,
      (ctx, W, H) => {
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = '#202226';
        ctx.strokeStyle = '#202226';

        // Top and bottom rails
        ctx.fillRect(0, H - 14, W, 10);
        ctx.fillRect(0, H * 0.22, W, 5);

        // Arched upper cresting loops
        ctx.lineWidth = 4;
        for (let x = 32; x < W; x += 64) {
          ctx.beginPath();
          ctx.arc(x, 28, 22, Math.PI, 0);
          ctx.stroke();
          // Vertical wrought-iron bars
          ctx.fillRect(x - 32, 16, 4, H - 26);
          ctx.fillRect(x + 28, 16, 4, H - 26);
        }

        // Left bay: sculpted bronze-iron laurel wreath
        ctx.strokeStyle = '#33312b';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(64, H * 0.58, 24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#5c5340';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(64, H * 0.58, 24, 0, Math.PI * 2);
        ctx.stroke();

        // Right bay: classical Bellini musical lyre
        ctx.strokeStyle = '#484031';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(192, H * 0.58, 20, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
        ctx.fillStyle = '#484031';
        ctx.fillRect(174, H * 0.36, 36, 5);
        for (let sx = -10; sx <= 10; sx += 5) {
          ctx.fillRect(192 + sx, H * 0.39, 2, 34);
        }
      },
      true
    );
    return new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.38,
      metalness: 0.68,
    });
  });
}

function makeClockFaceMat(): THREE.MeshStandardMaterial {
  return cachedStdMat('st_tezzano_clock', () => {
    const tex = makeCanvasTex('tezzano_clock_face', 256, 256, (ctx, W, H) => {
      const cx = W / 2;
      const cy = H / 2;
      ctx.fillStyle = '#ece5d5';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#2a2824';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, W * 0.44, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.lineWidth = i % 3 === 0 ? 7 : 3;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * W * 0.32, cy + Math.sin(a) * H * 0.32);
        ctx.lineTo(cx + Math.cos(a) * W * 0.4, cy + Math.sin(a) * H * 0.4);
        ctx.stroke();
      }
      // Clock hands
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx - 28, cy - 52);
      ctx.stroke();
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + 62, cy - 22);
      ctx.stroke();
    });
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.1 });
  });
}

function makeSantAgataTondoMat(): THREE.MeshStandardMaterial {
  return cachedStdMat('st_san_biagio_tondo', () => {
    const tex = makeCanvasTex('san_biagio_tondo', 256, 256, (ctx, W, H) => {
      const cx = W / 2;
      const cy = H / 2;
      ctx.fillStyle = '#dfd7c6';
      ctx.fillRect(0, 0, W, H);
      // Carved stone circular frame
      ctx.strokeStyle = '#9c9280';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.arc(cx, cy, W * 0.42, 0, Math.PI * 2);
      ctx.stroke();
      // Subtle bas-relief silhouette in center
      ctx.fillStyle = '#bdb3a0';
      ctx.beginPath();
      ctx.arc(cx, cy - 18, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx, cy + 44, 42, 48, 0, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = '#eee6d4';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, W * 0.34, 0, Math.PI * 2);
      ctx.stroke();
    });
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.68, metalness: 0.04 });
  });
}

/* ─────────────────────────── geometry & urban props helpers ─────────────────────────── */

function addBox(
  g: THREE.Object3D,
  mat: THREE.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  yBottom: number,
  z: number,
  castShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, yBottom + h / 2, z);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  g.add(m);
  return m;
}

function addCyl(
  g: THREE.Object3D,
  mat: THREE.Material,
  rTop: number,
  rBot: number,
  h: number,
  x: number,
  yBottom: number,
  z: number,
  segs = 12,
  castShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, segs), mat);
  m.position.set(x, yBottom + h / 2, z);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  g.add(m);
  return m;
}

function addArchSpandrel(
  g: THREE.Object3D,
  mat: THREE.Material,
  spanW: number,
  archR: number,
  topH: number,
  depth: number,
  x: number,
  ySpring: number,
  z: number,
  rotY = 0
): THREE.Mesh {
  const half = spanW / 2;
  const r = Math.min(archR, half - 0.05);
  const hTop = Math.max(topH, r + 0.48);
  const sh = new THREE.Shape();
  sh.moveTo(-half, 0);
  sh.lineTo(-r, 0);
  sh.absarc(0, 0, r, Math.PI, 0, true);
  sh.lineTo(half, 0);
  sh.lineTo(half, hTop);
  sh.lineTo(-half, hTop);
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 18 });
  geo.translate(0, 0, -depth / 2);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, ySpring, z);
  m.rotation.y = rotY;
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}

function addPediment(
  g: THREE.Object3D,
  mat: THREE.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  yBottom: number,
  z: number,
  rotY = 0
): THREE.Mesh {
  const sh = new THREE.Shape();
  sh.moveTo(-w / 2, 0);
  sh.lineTo(w / 2, 0);
  sh.lineTo(0, h);
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false });
  geo.translate(0, 0, -d / 2);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, yBottom, z);
  m.rotation.y = rotY;
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}

function addClassicLamp(g: THREE.Object3D, x: number, y: number, z: number): void {
  const iron = solid(0x1f2329, 0.38, 0.65);
  const brass = solid(0x8c7344, 0.35, 0.72);
  const globe = solid(0xfff2d8, 0.2, 0, { emissive: 0xffcf82, emissiveIntensity: 1.55 });
  addCyl(g, iron, 0.25, 0.34, 0.58, x, y, z, 10);
  addCyl(g, iron, 0.08, 0.15, 3.65, x, y + 0.58, z, 10);
  addCyl(g, brass, 0.14, 0.14, 0.12, x, y + 4.12, z, 10);
  for (const [ax, az] of [
    [0.38, 0],
    [-0.38, 0],
    [0, 0.38],
    [0, -0.38],
  ]) {
    addBox(
      g,
      iron,
      ax !== 0 ? 0.44 : 0.05,
      0.05,
      az !== 0 ? 0.44 : 0.05,
      x + ax / 2,
      y + 4.2,
      z + az / 2,
      false
    );
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), globe);
    gl.position.set(x + ax, y + 4.38, z + az);
    g.add(gl);
  }
  const topGl = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), globe);
  topGl.position.set(x, y + 4.72, z);
  g.add(topGl);
}

function addBelliniCornerLantern(g: THREE.Object3D, x: number, y: number, z: number): void {
  const stone = solid(0xe5dcc9, 0.72);
  const bronze = solid(0x3a3326, 0.4, 0.68);
  const lantern = solid(0xfff0c8, 0.2, 0, { emissive: 0xffc663, emissiveIntensity: 1.8 });
  addBox(g, stone, 0.58, 1.38, 0.58, x, y, z);
  addBox(g, stone, 0.68, 0.14, 0.68, x, y + 1.38, z);
  addCyl(g, bronze, 0.06, 0.14, 1.55, x, y + 1.52, z, 8);
  // Hexagonal historic lantern glass & cap
  addCyl(g, lantern, 0.24, 0.16, 0.52, x, y + 3.07, z, 6, false);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.24, 6), bronze);
  cap.position.set(x, y + 3.71, z);
  g.add(cap);
}

function addModernStreetLamp(
  g: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  armDirZ: number
): void {
  const steel = solid(0x454b54, 0.35, 0.72);
  const led = solid(0xfff7e6, 0.2, 0, { emissive: 0xffe4ad, emissiveIntensity: 1.6 });
  addCyl(g, steel, 0.12, 0.16, 6.2, x, y, z, 8);
  addBox(g, steel, 0.14, 0.12, 1.8, x, y + 6.1, z + armDirZ * 0.85, false);
  addBox(g, led, 0.34, 0.08, 0.62, x, y + 6.02, z + armDirZ * 1.55, false);
}

function addBench(g: THREE.Object3D, x: number, y: number, z: number, rotY: number): void {
  const b = new THREE.Group();
  const wood = solid(0x7c4e2d, 0.76);
  const iron = solid(0x21252c, 0.42, 0.58);
  addBox(b, wood, 1.98, 0.1, 0.54, 0, 0.46, 0);
  addBox(b, wood, 1.98, 0.16, 0.08, 0, 0.62, -0.24);
  addBox(b, wood, 1.98, 0.16, 0.08, 0, 0.82, -0.26);
  for (const sx of [-0.78, 0.78]) {
    addBox(b, iron, 0.1, 0.48, 0.5, sx, 0, 0);
    addBox(b, iron, 0.08, 0.44, 0.08, sx, 0.48, -0.24);
  }
  b.position.set(x, y, z);
  b.rotation.y = rotY;
  g.add(b);
}

// Mediterranean palm tree (Phoenix / Washingtonia) characteristic of Piazza Stesicoro
function addPalmTree(
  g: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  height = 6.2,
  seed = 1
): void {
  const rng = mulberry32(seed);
  const p = new THREE.Group();
  const trunkMat = makeStoneMat(
    'st_palm_trunk',
    '#6c5742',
    'rgba(38,28,18,0.6)',
    2,
    14,
    0.94,
    901,
    0.08
  );
  const frondMat = solid(0x3a6b31, 0.72, 0.02, { side: THREE.DoubleSide });
  const frondDark = solid(0x2a5223, 0.76, 0.02, { side: THREE.DoubleSide });
  const lavaRim = solid(0x3b3c42, 0.9);
  const soil = solid(0x4a3b2c, 0.96);

  // Raised lava planter ring
  addCyl(p, lavaRim, 1.05, 1.12, 0.42, 0, 0, 0, 12);
  addCyl(p, soil, 0.9, 0.9, 0.36, 0, 0.08, 0, 12, false);

  const natureCol = getActiveCityNatureCollector();
  if (natureCol) {
    p.position.set(x, y, z);
    g.add(p);
    natureCol.addTreeByHeight('palm', x, y + 0.34, z, height + 1.8, rng() * Math.PI * 2, seed * 3.1 + x);
    return;
  }

  // Segmented slightly curved palm trunk
  const segs = 5;
  const segH = height / segs;
  let curX = 0;
  let curZ = 0;
  const leanX = (rng() - 0.5) * 0.14;
  const leanZ = (rng() - 0.5) * 0.14;
  for (let i = 0; i < segs; i++) {
    const rBot = 0.34 - i * 0.032;
    const rTop = 0.31 - i * 0.032;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, segH + 0.08, 10), trunkMat);
    seg.position.set(curX + leanX * i * 0.5, 0.38 + i * segH + segH / 2, curZ + leanZ * i * 0.5);
    seg.castShadow = true;
    seg.receiveShadow = true;
    p.add(seg);
  }

  // Crown of arched palm fronds
  const crownY = 0.38 + height;
  const crownX = leanX * (segs - 1) * 0.5;
  const crownZ = leanZ * (segs - 1) * 0.5;
  const frondCount = 14;
  for (let i = 0; i < frondCount; i++) {
    const a = (i / frondCount) * Math.PI * 2 + rng() * 0.25;
    const isUpper = i % 2 === 0;
    const fGroup = new THREE.Group();
    const mat = isUpper ? frondMat : frondDark;
    const len = isUpper ? 2.35 : 2.7;

    // 2-segment arching frond blade
    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, len * 0.55), mat);
    inner.position.set(0, 0.16, len * 0.28);
    inner.rotation.x = isUpper ? -0.22 : 0.06;
    inner.castShadow = false;
    fGroup.add(inner);

    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.28, len * 0.62, 4), mat);
    outer.scale.set(1.0, 1.0, 0.14);
    outer.rotation.x = Math.PI / 2 + (isUpper ? 0.35 : 0.58);
    outer.position.set(0, isUpper ? 0.1 : -0.18, len * 0.78);
    outer.castShadow = false;
    fGroup.add(outer);

    fGroup.position.set(crownX, crownY, crownZ);
    fGroup.rotation.y = a;
    p.add(fGroup);
  }

  p.position.set(x, y, z);
  g.add(p);
}

// Traditional Catanese cast-iron kiosk (Chiosco / Edicola) seen on Piazza Stesicoro
function addCataneseKiosk(
  g: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  rotY: number
): void {
  const k = new THREE.Group();
  const darkIron = solid(0x23282e, 0.42, 0.62);
  const warmGlass = makeWindowGlassMat('st_kiosk_win', true);
  const awningOrange = solid(0xc96426, 0.82, 0.02);
  const cream = solid(0xeee5d2, 0.7);

  // Octagonal/rectangular kiosk body with glowing display vitrines
  addBox(k, darkIron, 3.2, 2.75, 2.3, 0, 0, 0);
  addBox(k, warmGlass, 2.5, 1.45, 2.36, 0, 0.95, 0, false);
  addBox(k, warmGlass, 3.26, 1.45, 1.65, 0, 0.95, 0, false);
  // Counter shelf
  addBox(k, cream, 2.7, 0.1, 0.42, 0, 0.92, 1.25);
  // Curved terracotta/orange awning canopy + dark iron crest roof
  const awning = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.12, 1.05), awningOrange);
  awning.position.set(0, 2.62, 1.42);
  awning.rotation.x = 0.42;
  awning.castShadow = true;
  k.add(awning);
  addBox(k, darkIron, 3.55, 0.28, 2.65, 0, 2.75, 0);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.2, 0.85, 4), darkIron);
  roof.rotation.y = Math.PI / 4;
  roof.position.set(0, 3.45, 0);
  roof.castShadow = true;
  k.add(roof);

  // Kiosk fascia sign
  const signMat = makeSignMat('chiosco_stesicoro', 'CHIOSCO · EDICOLA', {
    bg: '#1c242b',
    fg: '#ffd782',
    border: '#c96426',
    subtext: 'SELTZ LIMONE E SALE · PIAZZA STESICORO',
    font: 'bold 34px Georgia, serif',
    emissive: 0x3b2608,
    emissiveIntensity: 0.45,
  });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.48, 0.14), signMat);
  sign.position.set(0, 2.94, 1.32);
  k.add(sign);

  k.position.set(x, y, z);
  k.rotation.y = rotY;
  g.add(k);
}

function addFencedSpan(
  g: THREE.Object3D,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  yBase: number,
  colliders?: AABB[],
  fenceMat?: THREE.Material
): void {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  if (len < 0.2) return;
  const cx = (x1 + x2) / 2;
  const cz = (z1 + z2) / 2;
  const ang = -Math.atan2(dz, dx);

  const lavaPlinth = makeStoneMat('st_fence_lava', '#38373d', 'rgba(12,12,16,0.65)', 3, 2, 0.92, 111);
  const limeCap = solid(0xe0d4bc, 0.8);
  const iron = solid(0x1f2228, 0.4, 0.62);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(len, 0.42, 0.36), lavaPlinth);
  plinth.position.set(cx, yBase + 0.21, cz);
  plinth.rotation.y = ang;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  const coping = new THREE.Mesh(new THREE.BoxGeometry(len + 0.06, 0.09, 0.42), limeCap);
  coping.position.set(cx, yBase + 0.465, cz);
  coping.rotation.y = ang;
  coping.receiveShadow = true;
  g.add(coping);

  const rail = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.02), fenceMat ?? makeRailingMat());
  rail.position.set(cx, yBase + 1.0, cz);
  rail.rotation.y = ang;
  g.add(rail);

  const topBar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.06, 0.08), iron);
  topBar.position.set(cx, yBase + 1.5, cz);
  topBar.rotation.y = ang;
  g.add(topBar);

  // Rhythmic cast-iron vertical posts
  const postCount = Math.max(2, Math.floor(len / 3.4));
  for (let i = 0; i <= postCount; i++) {
    const t = i / postCount;
    const px = x1 + dx * t;
    const pz = z1 + dz * t;
    addBox(g, iron, 0.09, 1.12, 0.09, px, yBase + 0.48, pz, false);
  }

  if (colliders) {
    colliders.push(obbToCollider(makeOBB(cx, cz, len * 0.5 + 0.12, 0.24, ang)));
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
- 1. ANFITEATRO ROMANO ("CATANIA VECCHIA") — SUNKEN EXCAVATION & WALKABLE RUINS
- ═══════════════════════════════════════════════════════════════════════════ */

function buildAnfiteatroCataniaVecchia(
  group: THREE.Group,
  colliders: AABB[],
  circles: CircleCollider[]
): void {
  const { plaza, anfiteatro } = STESICORO_LAYOUT;
  const deckY = plaza.deckY;
  const floorY = anfiteatro.floorY;
  const pitDepth = deckY - floorY;

  const limeDeck = makeStoneMat('st_lime_deck', '#dfd4be', 'rgba(110,98,78,0.35)', 4, 4, 0.84, 301, 0.035, 3, 3);
  const lavaWall = makeStoneMat('st_lava_wall', '#37363c', 'rgba(14,14,18,0.65)', 4, 5, 0.94, 302, 0.09, 2, 2);
  const romanMat = makeRomanMasonryMat();
  const romanBrick = makeRomanBrickMat();
  const travertine = makeStoneMat('st_roman_trav', '#c8b89a', 'rgba(95,84,66,0.42)', 3, 4, 0.88, 303, 0.06);
  const sandFloor = makeStoneMat('st_arena_sand', '#b49b76', 'rgba(122,98,66,0.24)', 5, 5, 0.98, 304, 0.04, 3, 3);
  const marble = solid(0xeae3d4, 0.62);
  const steel = solid(0x4b515c, 0.34, 0.76);
  const mossBush = solid(0x496136, 0.92);
  const uplightMat = solid(0xffe0a6, 0.25, 0, { emissive: 0xffb85c, emissiveIntensity: 1.65 });

  // 4 perimeter limestone promenade decks around the excavated trench
  addBox(group, limeDeck, 4.5, deckY, 46.0, -39.75, 0, STESICORO_Z, false);
  addBox(group, limeDeck, 5.0, deckY, 46.0, -8.0, 0, STESICORO_Z, false);
  addBox(group, limeDeck, 27.0, deckY, 5.5, -24.0, 0, STESICORO_Z - 20.25, false);
  addBox(group, limeDeck, 27.0, deckY, 5.5, -24.0, 0, STESICORO_Z + 20.25, false);

  // Sunken arena floor slab at floorY
  const pitW = anfiteatro.maxX - anfiteatro.minX;
  const pitD = anfiteatro.maxZ - anfiteatro.minZ;
  addBox(group, sandFloor, pitW + 1.2, 0.35, pitD + 1.2, anfiteatro.cx, floorY - 0.35, anfiteatro.cz, false);

  // Deep masonry retaining walls lining all 4 trench sides, topped with authentic red-brick perimeter band
  addBox(group, lavaWall, 0.8, pitDepth - 0.55, pitD + 1.0, anfiteatro.minX - 0.4, floorY, anfiteatro.cz);
  addBox(group, romanBrick, 0.82, 0.55, pitD + 1.0, anfiteatro.minX - 0.4, deckY - 0.55, anfiteatro.cz);
  addBox(group, lavaWall, 0.8, pitDepth - 0.55, pitD + 1.0, anfiteatro.maxX + 0.4, floorY, anfiteatro.cz);
  addBox(group, romanBrick, 0.82, 0.55, pitD + 1.0, anfiteatro.maxX + 0.4, deckY - 0.55, anfiteatro.cz);
  addBox(group, lavaWall, pitW + 1.0, pitDepth - 0.55, 0.8, anfiteatro.cx, floorY, anfiteatro.minZ - 0.4);
  addBox(group, romanBrick, pitW + 1.0, 0.55, 0.82, anfiteatro.cx, deckY - 0.55, anfiteatro.minZ - 0.4);
  addBox(group, lavaWall, pitW + 1.0, pitDepth - 0.55, 0.8, anfiteatro.cx, floorY, anfiteatro.maxZ + 0.4);
  addBox(group, romanBrick, pitW + 1.0, 0.55, 0.82, anfiteatro.cx, deckY - 0.55, anfiteatro.maxZ + 0.4);

  // Perimeter wrought-iron archaeological railings with open entry gate on east side
  const st = anfiteatro.stair;
  addFencedSpan(group, anfiteatro.minX, anfiteatro.minZ, anfiteatro.maxX, anfiteatro.minZ, deckY, colliders);
  addFencedSpan(group, anfiteatro.minX, anfiteatro.maxZ, anfiteatro.maxX, anfiteatro.maxZ, deckY, colliders);
  addFencedSpan(group, anfiteatro.minX, anfiteatro.minZ, anfiteatro.minX, anfiteatro.maxZ, deckY, colliders);
  addFencedSpan(group, anfiteatro.maxX, anfiteatro.minZ, anfiteatro.maxX, st.minZ, deckY, colliders);
  addFencedSpan(group, anfiteatro.maxX, st.maxZ, anfiteatro.maxX, anfiteatro.maxZ, deckY, colliders);

  // Historic two-column stone propylaeum entrance portal at the east stair gate (visible in real photos)
  const gatePillarsZ = [st.minZ - 0.25, st.maxZ + 0.25];
  for (const gz of gatePillarsZ) {
    addBox(group, travertine, 0.78, 0.55, 0.78, anfiteatro.maxX + 0.15, deckY, gz);
    addCyl(group, marble, 0.26, 0.3, 2.35, anfiteatro.maxX + 0.15, deckY + 0.55, gz, 14);
    addBox(group, solid(0xeee5d4, 0.72), 0.78, 0.26, 0.78, anfiteatro.maxX + 0.15, deckY + 2.9, gz);
    circles.push({ x: anfiteatro.maxX + 0.15, z: gz, r: 0.45 });
  }
  // Carved limestone entablature spanning the propylaeum
  addBox(group, travertine, 0.75, 0.58, st.maxZ - st.minZ + 1.3, anfiteatro.maxX + 0.15, deckY + 3.16, (st.minZ + st.maxZ) / 2);
  const amphiSignMat = makeSignMat('amphi_catania_vecchia', 'ANFITEATRO ROMANO', {
    bg: '#23201d',
    fg: '#f3dfb4',
    border: '#b89456',
    subtext: 'CATANIA VECCHIA · II SEC. D.C.',
    font: 'bold 34px Georgia, serif',
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.76, 4.3), amphiSignMat);
  signBoard.position.set(anfiteatro.maxX + 0.54, deckY + 3.45, (st.minZ + st.maxZ) / 2);
  signBoard.castShadow = false;
  group.add(signBoard);

  // Walkable 14-step limestone staircase descending west from deckY to floorY
  const stepCount = 14;
  const stairW = st.maxZ - st.minZ;
  const stairLen = st.maxX - st.minX;
  const stepRun = stairLen / stepCount;
  for (let i = 0; i < stepCount; i++) {
    const t = (i + 1) / stepCount;
    const stepTop = deckY * (1 - t) + floorY * t;
    const stepH = Math.max(0.18, stepTop - floorY);
    const sx = st.maxX - (i + 0.5) * stepRun;
    addBox(group, travertine, stepRun + 0.04, stepH, stairW, sx, floorY, (st.minZ + st.maxZ) / 2, false);
  }
  for (const sz of [st.minZ - 0.18, st.maxZ + 0.18]) {
    addBox(group, lavaWall, stairLen, pitDepth + 0.65, 0.34, (st.minX + st.maxX) / 2, floorY, sz);
    const railSlope = Math.atan2(deckY - floorY, stairLen);
    const railLen = Math.hypot(stairLen, deckY - floorY);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(railLen, 0.07, 0.07), steel);
    rail.position.set((st.minX + st.maxX) / 2, (deckY + floorY) / 2 + 0.92, sz);
    rail.rotation.z = railSlope;
    group.add(rail);
    colliders.push({ minX: st.minX, maxX: st.maxX, minZ: sz - 0.2, maxZ: sz + 0.2 });
  }

  // Elliptical Roman Amphitheatre inner vaulted ambulacro + radial lava walls (setti radiali)
  const arcCx = -36.8;
  const arcCz = STESICORO_Z - 1.5;
  const innerRx = 14.5;
  const innerRz = 14.0;
  const outerRx = 19.2;
  const outerRz = 18.2;
  const arcSegments = 10;
  const aStart = -Math.PI * 0.42;
  const aEnd = Math.PI * 0.42;

  const innerPts: Array<{ x: number; z: number; ang: number }> = [];
  const outerPts: Array<{ x: number; z: number; ang: number }> = [];

  for (let i = 0; i <= arcSegments; i++) {
    const a = aStart + (i / arcSegments) * (aEnd - aStart);
    innerPts.push({
      x: arcCx + Math.cos(a) * innerRx,
      z: arcCz + Math.sin(a) * innerRz,
      ang: a,
    });
    outerPts.push({
      x: arcCx + Math.cos(a) * outerRx,
      z: arcCz + Math.sin(a) * outerRz,
      ang: a,
    });
  }

  for (let i = 0; i < innerPts.length; i++) {
    const p = innerPts[i];
    if (
      p.x < anfiteatro.minX + 1.1 ||
      p.x > anfiteatro.maxX - 1.4 ||
      p.z < anfiteatro.minZ + 1.2 ||
      p.z > anfiteatro.maxZ - 1.2
    ) {
      continue;
    }
    const pierH = 3.25 + (i % 3 === 1 ? 0.6 : 0.25);
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.42, pierH, 1.42), romanMat);
    pier.position.set(p.x, floorY + pierH / 2, p.z);
    pier.rotation.y = -p.ang;
    pier.castShadow = true;
    pier.receiveShadow = true;
    group.add(pier);

    // Roman brick leveling band & travertine impost capital
    const brickBand = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.24, 1.46), romanBrick);
    brickBand.position.set(p.x, floorY + pierH * 0.62, p.z);
    brickBand.rotation.y = -p.ang;
    group.add(brickBand);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.24, 1.62), travertine);
    cap.position.set(p.x, floorY + pierH + 0.12, p.z);
    cap.rotation.y = -p.ang;
    group.add(cap);
    circles.push({ x: p.x, z: p.z, r: 0.85 });

    // Radial lava-stone wall stub (setto radiale) extending inward toward cavea
    const radX = p.x - Math.cos(p.ang) * 1.55;
    const radZ = p.z - Math.sin(p.ang) * 1.55;
    if (radX > anfiteatro.minX + 1.2) {
      const radWall = new THREE.Mesh(new THREE.BoxGeometry(2.1, pierH * 0.72, 0.75), romanMat);
      radWall.position.set(radX, floorY + (pierH * 0.72) / 2, radZ);
      radWall.rotation.y = -p.ang;
      radWall.castShadow = true;
      radWall.receiveShadow = true;
      group.add(radWall);
    }

    if (i % 2 === 0) {
      addBox(group, uplightMat, 0.42, 0.12, 0.26, p.x + 0.86, floorY, p.z, false);
    }

    // Semicircular vaulted arch with authentic red terracotta brick arch ring (ghiera in laterizio)
    if (i < innerPts.length - 1) {
      const q = innerPts[i + 1];
      if (
        q.x >= anfiteatro.minX + 1.0 &&
        q.z >= anfiteatro.minZ + 1.0 &&
        q.z <= anfiteatro.maxZ - 1.0
      ) {
        const span = Math.hypot(q.x - p.x, q.z - p.z);
        const mx = (p.x + q.x) / 2;
        const mz = (p.z + q.z) / 2;
        const rotY = -Math.atan2(q.z - p.z, q.x - p.x);
        addArchSpandrel(group, romanMat, span, span * 0.42, 1.45, 1.18, mx, floorY + 2.35, mz, rotY);
        // Slightly protruding red-brick archivolt ring framing each Roman vault
        addArchSpandrel(
          group,
          romanBrick,
          span * 0.94,
          span * 0.41,
          span * 0.41 + 0.28,
          1.28,
          mx,
          floorY + 2.35,
          mz,
          rotY
        );
      }
    }
  }

  // Stepped curved Roman cavea seating tiers rising along the west wall
  for (let tier = 0; tier < 3; tier++) {
    const rx = 10.6 - tier * 2.0;
    const rz = 11.4 - tier * 1.9;
    const tierY = floorY + tier * 0.72;
    for (let i = 0; i < 9; i++) {
      const a0 = -Math.PI * 0.4 + (i / 9) * (Math.PI * 0.8);
      const a1 = -Math.PI * 0.4 + ((i + 1) / 9) * (Math.PI * 0.8);
      const am = (a0 + a1) / 2;
      const sx = arcCx + Math.cos(am) * rx;
      const sz = arcCz + Math.sin(am) * rz;
      if (sx < anfiteatro.minX + 0.8 || sx > anfiteatro.maxX - 1.6) continue;
      const segLen = Math.hypot(
        (Math.cos(a1) - Math.cos(a0)) * rx,
        (Math.sin(a1) - Math.sin(a0)) * rz
      );
      const seat = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 0.72, segLen + 0.25),
        tier % 2 === 0 ? travertine : romanMat
      );
      seat.position.set(sx, tierY + 0.36, sz);
      seat.rotation.y = -am;
      seat.castShadow = false;
      seat.receiveShadow = true;
      group.add(seat);
    }
  }

  // Outer surviving lava-stone vomitoria piers + Mediterranean caper/weed tufts on weathered ruins
  for (let i = 1; i < outerPts.length - 1; i += 2) {
    const op = outerPts[i];
    if (op.x > anfiteatro.maxX - 1.6 || op.z < anfiteatro.minZ + 1.5 || op.z > anfiteatro.maxZ - 5.5)
      continue;
    addBox(group, romanMat, 1.48, 2.85, 1.48, op.x, floorY, op.z);
    addBox(group, romanBrick, 1.52, 0.26, 1.52, op.x, floorY + 2.85, op.z);
    // Small organic Mediterranean bush tuft growing out of the ruined masonry
    const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), mossBush);
    tuft.scale.set(1.2, 0.65, 1.1);
    tuft.position.set(op.x + 0.45, floorY + 3.15, op.z - 0.35);
    group.add(tuft);
    circles.push({ x: op.x, z: op.z, r: 0.85 });
  }

  // Scattered Roman marble column drums & carved cornice blocks on the arena floor
  const drumSpots: Array<[number, number, number, boolean]> = [
    [-22.5, STESICORO_Z - 5.5, 1.4, false],
    [-20.8, STESICORO_Z - 7.2, 1.1, true],
    [-24.2, STESICORO_Z + 4.8, 1.8, false],
    [-19.5, STESICORO_Z + 2.2, 1.25, true],
    [-16.2, STESICORO_Z - 9.5, 1.5, false],
  ];
  for (const [dx, dz, dh, fallen] of drumSpots) {
    if (fallen) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, dh, 14), marble);
      col.rotation.z = Math.PI / 2;
      col.rotation.y = dx * 0.7;
      col.position.set(dx, floorY + 0.38, dz);
      col.castShadow = false;
      col.receiveShadow = true;
      group.add(col);
    } else {
      addBox(group, travertine, 1.05, 0.26, 1.05, dx, floorY, dz);
      addCyl(group, marble, 0.34, 0.38, dh, dx, floorY + 0.26, dz, 14);
    }
    circles.push({ x: dx, z: dz, r: 0.65 });
  }

  // Perimeter classic lamps & benches overlooking Catania Vecchia
  for (const [lx, lz] of [
    [-7.6, STESICORO_Z - 18.0],
    [-7.6, STESICORO_Z - 4.0],
    [-7.6, STESICORO_Z + 9.5],
    [-7.6, STESICORO_Z + 20.0],
    [-24.0, STESICORO_Z - 20.2],
    [-24.0, STESICORO_Z + 20.2],
  ] as [number, number][]) {
    addClassicLamp(group, lx, deckY, lz);
    circles.push({ x: lx, z: lz, r: 0.35 });
  }
  addBench(group, -7.8, deckY, STESICORO_Z - 11.0, Math.PI / 2);
  addBench(group, -7.8, deckY, STESICORO_Z + 2.5, Math.PI / 2);
}

/* ═══════════════════════════════════════════════════════════════════════════
- 2. MONUMENTO A VINCENZO BELLINI (1882) + PEDESTRIAN VIA ETNEA + EAST PLAZA
- ═══════════════════════════════════════════════════════════════════════════ */

function buildBelliniOperaFigure(
  group: THREE.Object3D,
  marble: THREE.Material,
  bronze: THREE.Material,
  x: number,
  y: number,
  z: number,
  rotY: number,
  variant: number
): void {
  const f = new THREE.Group();
  // Molded sub-plinth
  addBox(f, marble, 0.96, 0.26, 0.96, 0, 0, 0);
  // Classical full-length marble figure (Norma, I Puritani, La Sonnambula, Il Pirata)
  addCyl(f, marble, 0.24, 0.38, 1.48, 0, 0.26, 0, 14);
  addCyl(f, marble, 0.23, 0.25, 0.62, 0, 1.7, 0, 12);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), marble);
  head.position.set(0, 2.52, 0.02);
  head.castShadow = false;
  f.add(head);

  // Distinct iconographic silhouettes from Giulio Monteverde's real sculptures
  if (variant === 0) {
    // NORMA (West face): raised heroic arm with laurel wreath
    const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.85, 8), marble);
    armR.position.set(0.24, 2.58, 0.08);
    armR.rotation.set(-0.2, 0, -0.35);
    f.add(armR);
    const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.032, 8, 14), bronze);
    wreath.position.set(0.36, 2.98, 0.14);
    f.add(wreath);
  } else if (variant === 1) {
    // I PURITANI (South face): wide-brimmed plumed cavalier hat & cape
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 14), marble);
    brim.position.set(0, 2.66, 0.04);
    brim.rotation.z = 0.16;
    f.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.2, 12), marble);
    crown.position.set(0, 2.76, 0.02);
    f.add(crown);
    const cape = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.15, 10, 1, true, 0, Math.PI), marble);
    cape.position.set(0, 1.55, -0.06);
    f.add(cape);
  } else if (variant === 2) {
    // LA SONNAMBULA (North face): graceful flowing veil & lamp/lyre gesture
    const veil = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.72, 10), marble);
    veil.position.set(0, 2.38, -0.08);
    f.add(veil);
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.65, 8), marble);
    armL.position.set(-0.26, 2.1, 0.16);
    armL.rotation.set(-0.6, 0, 0.25);
    f.add(armL);
  } else {
    // IL PIRATA (East face): heroic stance with sword/staff
    const sword = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.95, 6), bronze);
    sword.position.set(0.36, 2.08, 0.18);
    sword.rotation.z = -0.18;
    f.add(sword);
  }

  f.position.set(x, y, z);
  f.rotation.y = rotY;
  group.add(f);
}

function buildBelliniMonumentAndEastPlaza(
  group: THREE.Group,
  colliders: AABB[],
  circles: CircleCollider[],
  standalone = false,
): void {
  const { plaza, belliniMonument, viaEtneaPedestrian } = STESICORO_LAYOUT;
  const y0 = plaza.deckY;
  const bx = belliniMonument.x;
  const bz = belliniMonument.z;

  const marble = solid(0xf1eadc, 0.38, 0.04);
  const marbleStep = makeStoneMat('st_bellini_step', '#e5dccb', 'rgba(122,114,98,0.38)', 4, 4, 0.65, 401, 0.03);
  const baseStone = makeStoneMat('st_bellini_base', '#dcd2be', 'rgba(105,98,86,0.42)', 4, 3, 0.74, 405, 0.04);
  const bronze = solid(0x524532, 0.34, 0.76);
  const basalt = makeStoneMat('st_etnea_basalt', '#393b42', 'rgba(16,16,20,0.58)', 5, 5, 0.88, 402, 0.055, 3, 6);
  const limeTrim = solid(0xdfd4be, 0.78);

  if (standalone) {
    // Clean standalone limestone & basalt salon slab directly under Monumento a Vincenzo Bellini
    const limeDeck = makeStoneMat('st_lime_deck', '#dfd4be', 'rgba(110,98,78,0.35)', 4, 4, 0.84, 301, 0.035, 3, 3);
    addBox(group, limeDeck, 31.0, y0, 39.0, bx, 0, bz, false);
  } else {
    // Legacy pedestrianized Via Etnea basalt promenade through Piazza Stesicoro
    const pedLen = viaEtneaPedestrian.maxZ - viaEtneaPedestrian.minZ;
    addBox(group, basalt, 11.0, viaEtneaPedestrian.deckY, pedLen, 0, 0, STESICORO_Z, false);
    addBox(group, limeTrim, 0.38, viaEtneaPedestrian.deckY + 0.015, pedLen, -5.3, 0, STESICORO_Z, false);
    addBox(group, limeTrim, 0.38, viaEtneaPedestrian.deckY + 0.015, pedLen, 5.3, 0, STESICORO_Z, false);
    for (let rz = viaEtneaPedestrian.minZ + 3; rz < viaEtneaPedestrian.maxZ; rz += 6.5) {
      addBox(group, limeTrim, 10.3, viaEtneaPedestrian.deckY + 0.012, 0.24, 0, 0, rz, false);
    }

    for (const dir of [-1, 1]) {
      const rz =
        dir === 1
          ? viaEtneaPedestrian.maxZ + viaEtneaPedestrian.rampLen / 2
          : viaEtneaPedestrian.minZ - viaEtneaPedestrian.rampLen / 2;
      const ramp = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.14, viaEtneaPedestrian.rampLen), basalt);
      ramp.position.set(0, 0.045, rz);
      ramp.rotation.x = dir * Math.atan2(viaEtneaPedestrian.deckY - 0.045, viaEtneaPedestrian.rampLen);
      ramp.receiveShadow = true;
      group.add(ramp);
    }
    for (const bzEdge of [viaEtneaPedestrian.minZ + 0.4, viaEtneaPedestrian.maxZ - 0.4]) {
      for (const px of [-4.2, -2.1, 0, 2.1, 4.2]) {
        addCyl(group, solid(0x34363c, 0.86), 0.16, 0.21, 0.78, px, viaEtneaPedestrian.deckY, bzEdge, 10);
        addCyl(group, limeTrim, 0.18, 0.18, 0.08, px, viaEtneaPedestrian.deckY + 0.78, bzEdge, 10);
        circles.push({ x: px, z: bzEdge, r: 0.24 });
      }
    }
  }

  // High-res radial black-lava & white-limestone medallion around Bellini Monument
  const starDisk = new THREE.Mesh(new THREE.CircleGeometry(11.2, 48), makeStesicoroPavingMat());
  starDisk.rotation.x = -Math.PI / 2;
  starDisk.position.set(bx, y0 + 0.014, bz);
  starDisk.receiveShadow = true;
  group.add(starDisk);

  // Ornate wrought-iron fence with laurel wreaths & lyres + 4 corner stone plinth lanterns (seen in real photos!)
  const { stepCount, stepH, outerHalf, pedHalf } = belliniMonument;
  const fenceHalf = outerHalf + 1.55;
  const belliniFenceMat = makeBelliniFenceMat();
  // Leave a clean ceremonial opening on the West face (toward Via Etnea) so steps remain reachable if desired
  addFencedSpan(group, bx - fenceHalf, bz - fenceHalf, bx + fenceHalf, bz - fenceHalf, y0, undefined, belliniFenceMat);
  addFencedSpan(group, bx - fenceHalf, bz + fenceHalf, bx + fenceHalf, bz + fenceHalf, y0, undefined, belliniFenceMat);
  addFencedSpan(group, bx + fenceHalf, bz - fenceHalf, bx + fenceHalf, bz + fenceHalf, y0, undefined, belliniFenceMat);
  addFencedSpan(group, bx - fenceHalf, bz - fenceHalf, bx - fenceHalf, bz - 1.65, y0, undefined, belliniFenceMat);
  addFencedSpan(group, bx - fenceHalf, bz + 1.65, bx - fenceHalf, bz + fenceHalf, y0, undefined, belliniFenceMat);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBelliniCornerLantern(group, bx + sx * fenceHalf, y0, bz + sz * fenceHalf);
      circles.push({ x: bx + sx * fenceHalf, z: bz + sz * fenceHalf, r: 0.42 });
    }
  }

  // Real Monumento a Bellini lower monumental plinth ("A VINCENZO BELLINI · LA PATRIA")
  const lowerPlinthH = 1.65;
  addBox(group, baseStone, outerHalf * 2 + 0.5, 0.34, outerHalf * 2 + 0.5, bx, y0, bz);
  addBox(group, baseStone, outerHalf * 2, lowerPlinthH, outerHalf * 2, bx, y0 + 0.34, bz);
  addBox(group, marble, outerHalf * 2 + 0.42, 0.24, outerHalf * 2 + 0.42, bx, y0 + 0.34 + lowerPlinthH, bz);

  // Authentic inscription plaque on West face ("A / VINCENZO BELLINI / LA PATRIA")
  const belliniPlaqueMat = makeSignMat('bellini_plaque_real', '', {
    bg: '#e6decd',
    fg: '#332b22',
    border: '#b5a88e',
    w: 512,
    h: 220,
    extraDraw: (ctx, W, H) => {
      ctx.fillStyle = '#3a3126';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '600 28px Georgia, serif';
      ctx.fillText('A', W / 2, H * 0.24);
      ctx.font = 'bold 42px Georgia, serif';
      ctx.fillText('VINCENZO BELLINI', W / 2, H * 0.52);
      ctx.font = '600 26px Georgia, serif';
      ctx.fillText('LA PATRIA', W / 2, H * 0.78);
    },
  });
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.18, 3.85), belliniPlaqueMat);
  plaque.position.set(bx - outerHalf - 0.04, y0 + 0.34 + lowerPlinthH * 0.52, bz);
  group.add(plaque);

  // 7 concentric stepped marble tiers (the 7 musical notes!) rising above the lower basamento
  const stepsStartY = y0 + 0.34 + lowerPlinthH + 0.24;
  for (let i = 0; i < stepCount; i++) {
    const t = i / (stepCount - 1);
    const half = (outerHalf - 0.35) * (1 - t) + (pedHalf + 0.3) * t;
    addBox(group, marbleStep, half * 2, stepH, half * 2, bx, stepsStartY + i * stepH, bz);
  }
  const statueDeckY = stepsStartY + stepCount * stepH;

  // Tall molded Carrara marble shaft with carved frieze & cornice rising above the 7 steps
  addBox(group, marble, 2.35, 3.85, 2.35, bx, statueDeckY, bz);
  for (const sx of [-1.05, 1.05]) {
    for (const sz of [-1.05, 1.05]) {
      addBox(group, marble, 0.34, 3.85, 0.34, bx + sx, statueDeckY, bz + sz);
    }
  }
  // Ornate upper pedestal cornice + carved musical lyre frieze directly under Bellini's armchair
  addBox(group, marble, 2.95, 0.34, 2.95, bx, statueDeckY + 3.85, bz);
  addBox(group, marble, 3.25, 0.28, 3.25, bx, statueDeckY + 4.19, bz);
  addBox(group, marble, 1.95, 0.72, 1.95, bx, statueDeckY + 4.47, bz);

  for (const [dx, dz, ry] of [
    [-1.0, 0, Math.PI / 2],
    [1.0, 0, Math.PI / 2],
    [0, -1.0, 0],
    [0, 1.0, 0],
  ] as [number, number, number][]) {
    const lyre = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.055, 8, 14), bronze);
    lyre.position.set(bx + dx, statueDeckY + 4.82, bz + dz);
    lyre.rotation.y = ry;
    group.add(lyre);
  }

  // 4 standing allegorical opera figures hugging the 4 cardinal sides of the central shaft (real layout!)
  const figCards: Array<[number, number, number, number]> = [
    [-1.58, 0, -Math.PI / 2, 0], // Norma facing West toward Via Etnea
    [0, 1.58, 0, 1], // I Puritani facing South
    [0, -1.58, Math.PI, 2], // La Sonnambula facing North
    [1.58, 0, Math.PI / 2, 3], // Il Pirata facing East
  ];
  for (const [fx, fz, fry, v] of figCards) {
    buildBelliniOperaFigure(group, marble, bronze, bx + fx, statueDeckY, bz + fz, fry, v);
  }

  // Seated white-marble Vincenzo Bellini crowning the summit (facing West toward Via Etnea)
  const summitY = statueDeckY + 5.19;
  const belliniStatue = new THREE.Group();
  addBox(belliniStatue, marble, 1.38, 0.92, 1.28, 0.12, 0, 0);
  addBox(belliniStatue, marble, 0.28, 1.92, 1.28, 0.68, 0.92, 0);
  addBox(belliniStatue, marble, 1.08, 0.24, 0.22, 0.1, 1.4, -0.54);
  addBox(belliniStatue, marble, 1.08, 0.24, 0.22, 0.1, 1.4, 0.54);
  addBox(belliniStatue, marble, 0.92, 0.85, 0.94, -0.18, 0.14, 0);
  addCyl(belliniStatue, marble, 0.32, 0.4, 1.1, 0.06, 0.94, 0, 14);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 12), marble);
  head.position.set(-0.02, 2.3, 0);
  head.castShadow = false;
  belliniStatue.add(head);
  addBox(belliniStatue, bronze, 0.34, 0.08, 0.44, -0.34, 1.24, 0.12);
  belliniStatue.position.set(bx, summitY, bz);
  group.add(belliniStatue);

  // Monument base collider
  colliders.push({
    minX: bx - outerHalf - 0.35,
    maxX: bx + outerHalf + 0.35,
    minZ: bz - outerHalf - 0.35,
    maxZ: bz + outerHalf + 0.35,
  });

  // Iconic Mediterranean palms flanking Palazzo del Toscano & the Bellini plaza (seen in real photos!)
  const palmSpots: Array<[number, number, number, number]> = [
    [10.2, STESICORO_Z - 19.6, 6.6, 11],
    [16.8, STESICORO_Z - 19.6, 7.2, 22],
    [26.2, STESICORO_Z - 19.6, 6.4, 33],
    [33.0, STESICORO_Z - 19.6, 7.0, 44],
    [34.5, STESICORO_Z - 11.2, 5.8, 55],
  ];
  for (const [px, pz, ph, pseed] of palmSpots) {
    addPalmTree(group, px, y0, pz, ph, pseed);
    circles.push({ x: px, z: pz, r: 1.05 });
  }

  // Historic Catanese kiosk / edicola on the north-east plaza edge (real Piazza Stesicoro detail!)
  addCataneseKiosk(group, 32.8, y0, STESICORO_Z - 15.8, -Math.PI * 0.25);
  colliders.push({
    minX: 30.8,
    maxX: 34.8,
    minZ: STESICORO_Z - 17.5,
    maxZ: STESICORO_Z - 14.0,
  });

  // Historic 5-globe streetlamps & benches framing the Bellini plaza
  for (const [lx, lz] of [
    [9.2, STESICORO_Z - 14.5],
    [9.2, STESICORO_Z - 4.5],
    [9.2, STESICORO_Z + 6.5],
    [9.2, STESICORO_Z + 17.5],
    [34.2, STESICORO_Z - 6.0],
    [21.5, STESICORO_Z - 17.8],
  ] as [number, number][]) {
    addClassicLamp(group, lx, y0, lz);
    circles.push({ x: lx, z: lz, r: 0.35 });
  }
  const benches: Array<[number, number, number]> = [
    [21.5, STESICORO_Z - 11.8, 0],
    [21.5, STESICORO_Z + 11.8, Math.PI],
    [11.4, STESICORO_Z - 3.5, Math.PI / 2],
    [11.4, STESICORO_Z + 3.5, Math.PI / 2],
    [31.2, STESICORO_Z - 2.0, -Math.PI / 2],
  ];
  for (const [x, z, rot] of benches) {
    addBench(group, x, y0, z, rot);
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
- 3. MCDONALD'S PIAZZA STESICORO (EX CINEMA TEATRO OLYMPIA) + OUTDOOR PATIO
- ═══════════════════════════════════════════════════════════════════════════ */

function buildMcDonaldsOlympia(
  group: THREE.Group,
  colliders: AABB[],
  circles: CircleCollider[]
): void {
  const mc = STESICORO_LAYOUT.mcdonalds;
  const y0 = STESICORO_LAYOUT.plaza.deckY;
  const bW = 26.8;
  const bD = 17.4;
  const cx = mc.x + 0.5;
  const cz = mc.z + 1.45;
  const bH = 14.8;

  // Authentic Piazza Stesicoro palette: light cream horizontal rusticated ashlar + dark basalt plinths + forest-green inserts
  const rusticatedCream = makeRusticatedBandMat('st_mc_ashlar', '#dfd6c4', 'rgba(110,98,82,0.34)', 501);
  const lavaPlinth = makeStoneMat('st_mc_lava_base', '#47494f', 'rgba(18,18,22,0.58)', 2, 3, 0.88, 502, 0.05);
  const limeTrim = solid(0xeee6d6, 0.74);
  const warmGlass = makeWindowGlassMat('st_mc_shop_win', true);
  const darkWindow = makeWindowGlassMat('st_mc_upper_win', false);
  const terracotta = makeStoneMat('st_mc_roof', '#9e5c3b', 'rgba(68,36,22,0.45)', 6, 4, 0.88, 503, 0.06);
  const iron = solid(0x20232a, 0.42, 0.62);

  // Main historic rusticated palazzo volume
  addBox(group, rusticatedCream, bW, bH, bD, cx, y0, cz);
  addBox(group, limeTrim, bW + 0.55, 0.36, bD + 0.55, cx, y0 + 4.45, cz);
  addBox(group, limeTrim, bW + 0.48, 0.3, bD + 0.48, cx, y0 + 7.2, cz);
  addBox(group, limeTrim, bW + 0.45, 0.28, bD + 0.45, cx, y0 + 10.9, cz);
  addBox(group, limeTrim, bW + 0.95, 0.65, bD + 0.95, cx, y0 + bH, cz);
  addBox(group, terracotta, bW - 0.8, 1.35, bD - 0.8, cx, y0 + bH + 0.65, cz);

  const northZ = cz - bD / 2;
  const westX = cx - bW / 2;

  // Vertical stone pilasters with dark basalt bases (as seen in the real McDonald's photo!)
  for (let i = 0; i <= 6; i++) {
    const px = cx - bW / 2 + 0.45 + i * ((bW - 0.9) / 6);
    addBox(group, lavaPlinth, 0.84, 2.35, 0.36, px, y0, northZ - 0.14);
    addBox(group, limeTrim, 0.92, 0.22, 0.42, px, y0 + 2.35, northZ - 0.15);
    addBox(group, rusticatedCream, 0.72, bH - 2.6, 0.28, px, y0 + 2.57, northZ - 0.12);
  }

  // Mezzanine dark-green Golden Arches panels (iconic real Piazza Stesicoro facade detail!)
  const archPanelMat = makeSignMat('mc_mezz_arches', '', {
    bg: '#1c3a2a',
    fg: '#ffd028',
    border: '#355442',
    emissive: 0x2b2004,
    emissiveIntensity: 0.4,
    w: 256,
    h: 320,
    extraDraw: (ctx, W, H) => {
      ctx.strokeStyle = '#ffcb05';
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(46, H - 56);
      ctx.quadraticCurveTo(86, 42, W / 2, H - 88);
      ctx.quadraticCurveTo(W - 86, 42, W - 46, H - 56);
      ctx.stroke();
    },
  });

  // Vertical hanging dark-green "McDonald's" fabric street banners on pilasters
  const bannerMat = makeSignMat('mc_vert_banner', '', {
    bg: '#163525',
    fg: '#e8eef0',
    w: 128,
    h: 420,
    extraDraw: (ctx, W, _H) => {
      ctx.fillStyle = '#e8efe8';
      ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const letters = "McDonald's";
      for (let idx = 0; idx < letters.length; idx++) {
        ctx.fillText(letters[idx], W / 2, 42 + idx * 36);
      }
    },
  });

  // Ground-floor recessed dark-green transoms ("McDonald's" & "McCafé") + mezzanine Golden Arches
  const transomMc = makeSignMat('mc_transom_main', "McDonald's", {
    bg: '#163726',
    fg: '#ffffff',
    font: 'bold 52px system-ui, sans-serif',
    emissive: 0x10281b,
    emissiveIntensity: 0.4,
  });
  const transomCafe = makeSignMat('mc_transom_cafe', 'McCafé', {
    bg: '#163726',
    fg: '#f2e8d2',
    font: 'italic bold 50px Georgia, serif',
    emissive: 0x10281b,
    emissiveIntensity: 0.4,
  });

  for (let i = 0; i < 6; i++) {
    const bx = cx - bW / 2 + 2.55 + i * ((bW - 5.1) / 5);
    // Stone portal surround
    addBox(group, limeTrim, 2.75, 4.15, 0.24, bx, y0, northZ - 0.12);
    addBox(group, warmGlass, 2.25, 3.15, 0.28, bx, y0 + 0.12, northZ - 0.16, false);
    // Dark green McDonald's / McCafé transom sign inside the opening
    const tr = new THREE.Mesh(
      new THREE.BoxGeometry(2.28, 0.72, 0.3),
      i % 2 === 0 ? transomMc : transomCafe
    );
    tr.position.set(bx, y0 + 3.65, northZ - 0.16);
    group.add(tr);

    // Mezzanine Golden Arches window panel above ground floor
    const mp = new THREE.Mesh(new THREE.BoxGeometry(1.68, 2.05, 0.22), archPanelMat);
    mp.position.set(bx, y0 + 5.88, northZ - 0.12);
    group.add(mp);

    // Upper-floor balconies on carved stone corbels (mensole)
    for (const fy of [y0 + 7.9, y0 + 11.4]) {
      addBox(group, limeTrim, 1.9, 2.55, 0.2, bx, fy, northZ - 0.08);
      addBox(group, darkWindow, 1.4, 2.1, 0.24, bx, fy + 0.22, northZ - 0.1);
      addBox(group, limeTrim, 2.3, 0.18, 0.72, bx, fy - 0.18, northZ - 0.36);
      for (const mx of [-0.82, 0, 0.82]) {
        addBox(group, limeTrim, 0.22, 0.34, 0.56, bx + mx, fy - 0.52, northZ - 0.28);
      }
      const rail = new THREE.Mesh(new THREE.PlaneGeometry(2.24, 0.86), makeRailingMat());
      rail.position.set(bx, fy + 0.42, northZ - 0.7);
      group.add(rail);
    }
  }

  // Hanging vertical McDonald's banners on alternating facade pilasters
  for (const idx of [1, 3, 5]) {
    const px = cx - bW / 2 + 0.45 + idx * ((bW - 0.9) / 6);
    const bMesh = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.85, 0.08), bannerMat);
    bMesh.position.set(px, y0 + 4.35, northZ - 0.36);
    group.add(bMesh);
  }

  // West facade (Via Etnea frontage) — matching rusticated cream stone, green transoms & arches
  for (let i = 0; i < 4; i++) {
    const wz = cz - bD / 2 + 2.5 + i * ((bD - 5.0) / 3);
    addBox(group, limeTrim, 0.24, 4.15, 2.75, westX - 0.12, y0, wz);
    addBox(group, warmGlass, 0.28, 3.15, 2.25, westX - 0.16, y0 + 0.12, wz, false);
    const trW = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.72, 2.28),
      i % 2 === 0 ? transomMc : transomCafe
    );
    trW.position.set(westX - 0.16, y0 + 3.65, wz);
    group.add(trW);

    const mpW = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.05, 1.68), archPanelMat);
    mpW.position.set(westX - 0.12, y0 + 5.88, wz);
    group.add(mpW);

    for (const fy of [y0 + 7.9, y0 + 11.4]) {
      addBox(group, limeTrim, 0.22, 2.55, 1.85, westX - 0.08, fy, wz);
      addBox(group, darkWindow, 0.26, 2.1, 1.35, westX - 0.1, fy + 0.22, wz);
    }
  }

  colliders.push({
    minX: cx - bW / 2 - 0.25,
    maxX: cx + bW / 2 + 0.25,
    minZ: cz - bD / 2 - 0.25,
    maxZ: cz + bD / 2 + 0.25,
  });

  // Lively McDonald's outdoor patio terrace along Piazza Stesicoro
  const umbrellaMat = solid(0x18422d, 0.8);
  const tableTopMat = solid(0xe5ddd0, 0.5);
  const terraceZ = northZ - 1.95;
  for (let i = 0; i < 5; i++) {
    const tx = cx - 9.8 + i * 4.8;
    addCyl(group, iron, 0.06, 0.18, 0.78, tx, y0, terraceZ, 8);
    addCyl(group, tableTopMat, 0.55, 0.55, 0.07, tx, y0 + 0.78, terraceZ, 12);
    addCyl(group, iron, 0.035, 0.04, 2.45, tx, y0 + 0.85, terraceZ, 8);
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.68, 0.55, 4), umbrellaMat);
    canopy.position.set(tx, y0 + 3.22, terraceZ);
    canopy.rotation.y = Math.PI / 4;
    canopy.castShadow = true;
    group.add(canopy);
    for (const sx of [-0.72, 0.72]) {
      addBox(group, iron, 0.42, 0.45, 0.42, tx + sx, y0, terraceZ);
    }
    circles.push({ x: tx, z: terraceZ, r: 0.95 });
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
- 4. INGRESSO METRO STESICORO (FCE) — GLASS CANOPY, STAIRS & RED "M" TOTEM
- ═══════════════════════════════════════════════════════════════════════════ */

function buildMetroStesicoro(
  group: THREE.Group,
  colliders: AABB[],
  circles: CircleCollider[]
): void {
  const m = STESICORO_LAYOUT.metroStesicoro;
  const y0 = STESICORO_LAYOUT.plaza.deckY;

  const steel = solid(0x5a6370, 0.28, 0.84);
  const darkSteel = solid(0x1f242c, 0.38, 0.72);
  const glass = solid(0x8ec8e8, 0.1, 0.28, { transparent: true, opacity: 0.46, side: THREE.DoubleSide });
  const redFce = solid(0xc82424, 0.38, 0.16);
  const lava = makeStoneMat('st_metro_lava', '#393a40', 'rgba(14,14,18,0.6)', 3, 2, 0.9, 811);
  const tunnelDark = solid(0x141a24, 0.85, 0, { emissive: 0x264466, emissiveIntensity: 0.65 });
  const tactileYellow = solid(0xe8bd2e, 0.72);
  const ledStrip = solid(0xfff4dd, 0.2, 0, { emissive: 0xffe4ad, emissiveIntensity: 1.8 });

  // Basalt stone curbing + glass guardrails around descending metro stairwell
  addBox(group, lava, 0.36, 0.92, m.d, m.x - m.w / 2, y0, m.z);
  addBox(group, lava, 0.36, 0.92, m.d, m.x + m.w / 2, y0, m.z);
  addBox(group, lava, m.w + 0.36, 0.92, 0.36, m.x, y0, m.z - m.d / 2);

  // Tactile yellow warning tiles at entrance threshold
  addBox(group, tactileYellow, m.w - 0.2, 0.025, 0.55, m.x, y0 + 0.01, m.z + m.d / 2 + 0.35, false);

  // Illuminated descending stairwell steps + center stainless escalator divider
  addBox(group, tunnelDark, m.w - 0.4, 0.12, m.d - 0.5, m.x, y0 + 0.02, m.z, false);
  for (let i = 0; i < 8; i++) {
    addBox(
      group,
      solid(0x666c78, 0.78, 0.25),
      m.w - 0.6,
      0.07,
      0.46,
      m.x,
      y0 + 0.04 + (7 - i) * 0.01,
      m.z + 2.8 - i * 0.64,
      false
    );
  }
  addBox(group, steel, 0.22, 0.92, m.d - 1.2, m.x, y0 + 0.06, m.z - 0.2);

  // Modern brushed-steel & curved glass barrel canopy with glowing interior LED strip
  const archR = m.w * 0.54;
  for (let i = 0; i < 5; i++) {
    const rz = m.z - m.d / 2 + 0.4 + i * ((m.d - 0.8) / 4);
    addCyl(group, steel, 0.09, 0.1, 2.55, m.x - m.w / 2, y0 + 0.92, rz, 8);
    addCyl(group, steel, 0.09, 0.1, 2.55, m.x + m.w / 2, y0 + 0.92, rz, 8);
    const rib = new THREE.Mesh(new THREE.TorusGeometry(archR, 0.09, 8, 20, Math.PI), steel);
    rib.position.set(m.x, y0 + 3.45, rz);
    rib.castShadow = true;
    group.add(rib);
  }
  addBox(group, ledStrip, 0.18, 0.08, m.d - 0.4, m.x, y0 + 3.45 + archR - 0.18, m.z, false);

  const roof = new THREE.Mesh(
    new THREE.CylinderGeometry(archR + 0.05, archR + 0.05, m.d + 0.2, 20, 1, true, 0, Math.PI),
    glass
  );
  roof.rotation.z = Math.PI / 2;
  roof.rotation.y = Math.PI / 2;
  roof.position.set(m.x, y0 + 3.45, m.z);
  group.add(roof);

  // Glowing "METRO STESICORO · FCE" front fascia
  const metroFasciaMat = makeSignMat('metro_stesicoro_fascia', 'METRO STESICORO', {
    bg: '#132540',
    fg: '#ffffff',
    border: '#c82424',
    subtext: 'FERROVIA CIRCUMETNEA · FCE',
    font: 'bold 40px system-ui, sans-serif',
    emissive: 0x162b4a,
    emissiveIntensity: 0.55,
    accentLeft: (ctx, _w, h) => {
      ctx.fillStyle = '#c82424';
      ctx.fillRect(16, 16, h - 32, h - 32);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 64px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('M', 16 + (h - 32) / 2, h / 2 + 2);
    },
  });
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(m.w + 0.5, 0.92, 0.24), metroFasciaMat);
  fascia.position.set(m.x, y0 + 3.25, m.z + m.d / 2 + 0.08);
  group.add(fascia);

  colliders.push({
    minX: m.x - m.w / 2 - 0.35,
    maxX: m.x + m.w / 2 + 0.35,
    minZ: m.z - m.d / 2 - 0.35,
    maxZ: m.z + m.d / 2 + 0.35,
  });

  // Crimson-red FCE "M" totem pillar
  const tx = m.totemX;
  const tz = m.totemZ;
  addBox(group, darkSteel, 0.92, 0.58, 0.48, tx, y0, tz);
  addBox(group, redFce, 0.72, 4.75, 0.32, tx, y0 + 0.58, tz);
  const mBadgeMat = makeSignMat('metro_totem_m', 'M', {
    bg: '#c82424',
    fg: '#ffffff',
    subtext: 'METRO',
    font: 'bold 88px system-ui, sans-serif',
    emissive: 0x520c0c,
    emissiveIntensity: 0.55,
    w: 256,
    h: 256,
  });
  const mCube = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.12, 0.44), mBadgeMat);
  mCube.position.set(tx, y0 + 4.72, tz);
  mCube.castShadow = true;
  group.add(mCube);
  circles.push({ x: tx, z: tz, r: 0.65 });
}

/* ═══════════════════════════════════════════════════════════════════════════
- 5. WEST & NORTH HISTORIC LANDMARKS (SAN BIAGIO, TEZZANO, BORSA, TOSCANO)
- ═══════════════════════════════════════════════════════════════════════════ */

function buildWestAndNorthPalazzi(group: THREE.Group, colliders: AABB[]): void {
  const yWalk = Math.max(0.55, PAVE_Y);
  const lime = makeStoneMat('st_pal_lime', '#dfd4be', 'rgba(116,102,80,0.36)', 4, 5, 0.82, 601, 0.045, 2, 2);
  const lava = makeStoneMat('st_pal_lava', '#3a393f', 'rgba(14,14,18,0.62)', 3, 4, 0.92, 602, 0.075, 2, 2);
  const tezzanoPlaster = makeStoneMat('st_tezzano_lava', '#464549', 'rgba(20,20,24,0.42)', 4, 5, 0.88, 609, 0.04, 2, 2);
  const trav = makeStoneMat('st_pal_trav', '#d7cebb', 'rgba(110,104,92,0.32)', 4, 5, 0.78, 603, 0.045, 2, 2);
  const marble = solid(0xeee8da, 0.52);
  const limeTrim = solid(0xebe2cf, 0.74);
  const bluePortal = solid(0x7d92a6, 0.64); // Iconic sky-blue/grey-blue wooden door of San Biagio!
  const walnut = solid(0x4a2f1e, 0.72);
  const glass = makeWindowGlassMat('st_pal_win', false);
  const shopGlow = makeWindowGlassMat('st_pal_shop', true);
  const terracotta = makeStoneMat('st_pal_roof', '#9c5c3c', 'rgba(68,36,22,0.45)', 5, 4, 0.88, 605, 0.06);
  const bronze = solid(0x4b3f2e, 0.36, 0.72);

  // ——— A. Chiesa di San Biagio (Sant'Agata alla Fornace), facing East (+x) onto Anfiteatro ———
  {
    const sb = STESICORO_LAYOUT.sanBiagio;
    const ch = new THREE.Group();

    // Black Etna basalt stepped sagrato + wrought-iron churchyard fence
    addBox(ch, lava, 14.8, 0.55, 3.8, 0, 0, 7.2);
    const fenceFront = new THREE.Mesh(new THREE.PlaneGeometry(14.6, 1.45), makeRailingMat());
    fenceFront.position.set(0, 1.28, 8.95);
    ch.add(fenceFront);

    // Main Neoclassical facade wall & nave
    addBox(ch, lime, 14.4, 11.4, 1.4, 0, 0.55, 5.2);
    addBox(ch, lime, 12.6, 10.0, 13.0, 0, 0.55, -1.6);
    addPediment(ch, terracotta, 13.0, 2.5, 13.2, 0, 10.55, -1.6);

    // Authentic 4 PAIRED (binate) fluted Corinthian columns flanking the central portal (2 left + 2 right)
    for (const cx of [-3.45, -2.35, 2.35, 3.45]) {
      addBox(ch, limeTrim, 0.92, 0.55, 0.92, cx, 0.55, 6.75);
      addCyl(ch, marble, 0.33, 0.39, 7.15, cx, 1.1, 6.75, 16);
      addBox(ch, limeTrim, 0.98, 0.42, 0.98, cx, 8.25, 6.75);
    }

    // Outer wing pilasters & recessed side windows with triangular pediments
    for (const wx of [-5.6, 5.6]) {
      addBox(ch, limeTrim, 0.55, 7.8, 0.36, wx - Math.sign(wx) * 1.15, 0.55, 6.0);
      addBox(ch, limeTrim, 0.62, 7.8, 0.36, wx + Math.sign(wx) * 1.15, 0.55, 6.0);
      addBox(ch, limeTrim, 1.95, 3.2, 0.24, wx, 2.4, 5.95);
      addBox(ch, glass, 1.4, 2.6, 0.28, wx, 2.65, 6.0);
      addPediment(ch, limeTrim, 2.15, 0.58, 0.34, wx, 5.65, 6.02);
    }

    // Monumental entablature, central triangular pediment & full attic balustrade
    addBox(ch, limeTrim, 14.8, 0.88, 2.6, 0, 8.67, 6.2);
    addPediment(ch, limeTrim, 8.8, 2.45, 1.35, 0, 9.55, 6.72);
    addBox(ch, lime, 14.6, 1.45, 0.9, 0, 9.55, 5.45);
    addBox(ch, limeTrim, 14.9, 0.26, 1.05, 0, 11.0, 5.45);

    // 3 iconic rooftop marble statues + central tall iron cross + corner urn finials (from real photo!)
    // Central allegorical sculptural group holding the tall cross
    addBox(ch, marble, 2.2, 1.15, 0.95, 0, 11.98, 6.5);
    addCyl(ch, marble, 0.28, 0.42, 1.35, 0, 12.1, 6.5, 10);
    addBox(ch, bronze, 0.14, 1.85, 0.14, 0, 12.9, 6.5);
    addBox(ch, bronze, 0.88, 0.14, 0.14, 0, 14.1, 6.5);
    // Flanking standing saints on pedestals left & right of pediment
    for (const sx of [-3.55, 3.55]) {
      addBox(ch, limeTrim, 0.85, 0.45, 0.85, sx, 11.26, 6.1);
      addCyl(ch, marble, 0.22, 0.32, 1.65, sx, 11.71, 6.1, 10);
      const shHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), marble);
      shHead.position.set(sx, 13.52, 6.1);
      ch.add(shHead);
    }
    // Outer corner Baroque urns
    for (const ux of [-6.5, 6.5]) {
      addCyl(ch, limeTrim, 0.26, 0.18, 0.72, ux, 11.26, 5.6, 8);
    }

    // Iconic sky-blue wooden portal topped by carved marble circular tondo of Sant'Agata
    addBox(ch, limeTrim, 3.1, 4.95, 0.42, 0, 0.55, 5.95);
    addBox(ch, bluePortal, 2.35, 4.35, 0.48, 0, 0.55, 6.0);
    const tondo = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.22, 24), makeSantAgataTondoMat());
    tondo.rotation.x = Math.PI / 2;
    tondo.position.set(0, 6.85, 6.02);
    ch.add(tondo);

    ch.position.set(sb.x, yWalk, sb.z);
    ch.rotation.y = Math.PI / 2;
    group.add(ch);
    colliders.push({ minX: sb.x - 9.0, maxX: sb.x + 9.2, minZ: sb.z - 7.8, maxZ: sb.z + 7.8 });
  }

  // ——— B. Palazzo Tezzano (Alonzo Di Benedetto Baroque: dark lava plaster + white pilasters + clock tower!) ———
  {
    const pt = STESICORO_LAYOUT.palazzoTezzano;
    const w = 17.6;
    const d = 12.2;
    const h = 13.6;
    const eastX = pt.x + w / 2;

    // Authentic dark charcoal-grey lava plaster facade contrasting with crisp white Syracuse limestone
    addBox(group, tezzanoPlaster, w, h, d, pt.x, yWalk, pt.z);
    addBox(group, limeTrim, w + 0.45, 0.42, d + 0.45, pt.x, yWalk + 4.3, pt.z);
    addBox(group, limeTrim, w + 0.65, 0.62, d + 0.65, pt.x, yWalk + h, pt.z);
    addBox(group, terracotta, w - 0.8, 1.1, d - 0.8, pt.x, yWalk + h + 0.62, pt.z);

    // Giant white Syracuse-limestone pilasters framing the dark Baroque facade
    for (let i = 0; i <= 4; i++) {
      const pz = pt.z - d / 2 + 0.5 + i * ((d - 1.0) / 4);
      addBox(group, limeTrim, 0.38, h - 0.3, 0.78, eastX + 0.14, yWalk + 0.15, pz);
    }

    // Grand central rusticated Baroque arched portal + flanking arched ground-floor bays
    addBox(group, limeTrim, 0.46, 4.15, 2.9, eastX + 0.16, yWalk, pt.z);
    addBox(group, walnut, 0.5, 3.55, 2.1, eastX + 0.2, yWalk, pt.z);
    for (const sz of [pt.z - 3.9, pt.z + 3.9]) {
      addBox(group, limeTrim, 0.34, 3.8, 2.2, eastX + 0.12, yWalk, sz);
      addBox(group, shopGlow, 0.38, 3.2, 1.65, eastX + 0.14, yWalk + 0.15, sz, false);
    }

    // Ornate white rusticated window surrounds & wrought-iron balconies on upper floors
    for (const fy of [yWalk + 5.1, yWalk + 9.2]) {
      for (let i = 0; i < 4; i++) {
        const wz = pt.z - d / 2 + 1.9 + i * ((d - 3.8) / 3);
        addBox(group, limeTrim, 0.28, 2.85, 1.85, eastX + 0.1, fy, wz);
        addBox(group, glass, 0.32, 2.3, 1.25, eastX + 0.12, fy + 0.26, wz);
        addBox(group, limeTrim, 0.68, 0.18, 2.08, eastX + 0.34, fy - 0.18, wz);
        const rail = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.8), makeRailingMat());
        rail.rotation.y = Math.PI / 2;
        rail.position.set(eastX + 0.66, fy + 0.4, wz);
        group.add(rail);
      }
    }

    // Iconic Palazzo Tezzano central rooftop bell-gable & clock tower (torretta dell'orologio!)
    const twY = yWalk + h + 0.62;
    addBox(group, tezzanoPlaster, 1.2, 4.1, 4.6, eastX - 0.45, twY, pt.z);
    addBox(group, limeTrim, 1.38, 0.34, 4.9, eastX - 0.45, twY + 2.55, pt.z);
    // Twin dark arched bell openings
    for (const az of [-1.05, 1.05]) {
      addBox(group, limeTrim, 1.28, 2.15, 1.38, eastX - 0.42, twY + 0.25, pt.z + az);
      addBox(group, solid(0x1f1c1a, 0.9), 1.34, 1.85, 0.98, eastX - 0.38, twY + 0.35, pt.z + az);
    }
    // Upper circular clock gable + white clock face + rooftop bronze bell
    addPediment(group, limeTrim, 3.4, 1.65, 1.25, eastX - 0.45, twY + 2.88, pt.z, Math.PI / 2);
    const clockMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.18, 20), makeClockFaceMat());
    clockMesh.rotation.z = Math.PI / 2;
    clockMesh.position.set(eastX + 0.2, twY + 3.45, pt.z);
    group.add(clockMesh);
    addCyl(group, bronze, 0.16, 0.32, 0.55, eastX - 0.45, twY + 4.48, pt.z, 10);

    colliders.push({
      minX: pt.x - w / 2 - 0.2,
      maxX: pt.x + w / 2 + 0.2,
      minZ: pt.z - d / 2 - 0.2,
      maxZ: pt.z + d / 2 + 0.2,
    });
  }

  // ——— C. Palazzo della Borsa (1930s Monumental Travertine with grand arched portal & balustrade) ———
  {
    const pb = STESICORO_LAYOUT.palazzoBorsa;
    const w = 17.6;
    const d = 10.6;
    const h = 14.8;
    const eastX = pb.x + w / 2;

    addBox(group, makeRusticatedBandMat('st_borsa_base', '#cfc6b4', 'rgba(92,86,74,0.42)', 612), w + 0.2, 4.6, d + 0.2, pb.x, yWalk, pb.z);
    addBox(group, trav, w, h - 4.6, d, pb.x, yWalk + 4.6, pb.z);
    addBox(group, limeTrim, w + 0.75, 0.68, d + 0.75, pb.x, yWalk + h, pb.z);
    // Rooftop classical balustrade parapet
    addBox(group, limeTrim, w + 0.25, 0.95, d + 0.25, pb.x, yWalk + h + 0.68, pb.z);

    // Grand central arched entrance portal
    addBox(group, limeTrim, 0.45, 4.3, 2.75, eastX + 0.16, yWalk, pb.z);
    addBox(group, walnut, 0.5, 3.7, 1.95, eastX + 0.2, yWalk, pb.z);

    // Monumental vertical fluted piers & upper colonnade windows
    for (let i = 0; i <= 5; i++) {
      const pz = pb.z - d / 2 + 0.55 + i * ((d - 1.1) / 5);
      addBox(group, limeTrim, 0.58, h - 4.8, 0.66, eastX + 0.22, yWalk + 4.6, pz);
    }
    for (const fy of [yWalk + 5.6, yWalk + 10.1]) {
      for (let i = 0; i < 5; i++) {
        const wz = pb.z - d / 2 + 1.55 + i * ((d - 3.1) / 4);
        addBox(group, limeTrim, 0.24, 2.95, 1.55, eastX + 0.08, fy, wz);
        addBox(group, glass, 0.28, 2.5, 1.18, eastX + 0.1, fy + 0.22, wz);
      }
    }
    colliders.push({
      minX: pb.x - w / 2 - 0.2,
      maxX: pb.x + w / 2 + 0.2,
      minZ: pb.z - d / 2 - 0.2,
      maxZ: pb.z + d / 2 + 0.2,
    });
  }

  // ——— D. Palazzo Paternò del Toscano (Vaccarini + Alvino — 4-story travertine & basalt palace) ———
  {
    const to = STESICORO_LAYOUT.palazzoToscano;
    const w = 30.2;
    const d = 20.6;
    const h = 17.4;
    const southZ = to.z + d / 2;

    addBox(group, lava, w + 0.3, 4.8, d + 0.3, to.x, yWalk, to.z);
    addBox(group, trav, w, h - 4.8, d, to.x, yWalk + 4.8, to.z);
    addBox(group, limeTrim, w + 0.65, 0.42, d + 0.65, to.x, yWalk + 4.75, to.z);
    addBox(group, limeTrim, w + 0.55, 0.32, d + 0.55, to.x, yWalk + 8.6, to.z);
    addBox(group, limeTrim, w + 0.55, 0.32, d + 0.55, to.x, yWalk + 13.0, to.z);
    // Deep corbeled Neo-Renaissance dentil cornice
    addBox(group, limeTrim, w + 1.25, 0.85, d + 1.25, to.x, yWalk + h, to.z);
    addBox(group, terracotta, w - 0.8, 1.5, d - 0.8, to.x, yWalk + h + 0.85, to.z);

    const bays = 7;
    const bayW = (w - 2.4) / bays;
    for (let i = 0; i < bays; i++) {
      const bx = to.x - (w - 2.4) / 2 + (i + 0.5) * bayW;
      // Ground-floor arched shopfront & mezzanine bay
      addArchSpandrel(group, limeTrim, bayW - 0.15, bayW * 0.38, 1.6, 0.45, bx, yWalk + 3.05, southZ + 0.16);
      addBox(group, shopGlow, bayW * 0.72, 3.25, 0.25, bx, yWalk + 0.15, southZ + 0.08, false);

      // 3 distinct upper stories (mezzanine + piano nobile with pediments + attic floor)
      for (const [fIdx, fy] of [
        [0, yWalk + 5.5],
        [1, yWalk + 9.4],
        [2, yWalk + 13.7],
      ] as [number, number][]) {
        const wh = fIdx === 1 ? 3.05 : 2.55;
        addBox(group, limeTrim, 2.05, wh, 0.24, bx, fy, southZ + 0.1);
        addBox(group, glass, 1.48, wh - 0.48, 0.28, bx, fy + 0.24, southZ + 0.12);
        if (fIdx === 1) {
          addPediment(group, limeTrim, 2.3, 0.58, 0.34, bx, fy + wh, southZ + 0.16);
        }
        addBox(group, limeTrim, 2.38, 0.18, 0.72, bx, fy - 0.18, southZ + 0.36);
        const rail = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.82), makeRailingMat());
        rail.position.set(bx, fy + 0.4, southZ + 0.7);
        group.add(rail);
      }
    }
    for (let i = 0; i <= bays; i++) {
      const px = to.x - (w - 2.4) / 2 + i * bayW;
      addBox(group, limeTrim, 0.62, h - 5.0, 0.32, px, yWalk + 5.0, southZ + 0.14);
    }
    colliders.push({
      minX: to.x - w / 2 - 0.25,
      maxX: to.x + w / 2 + 0.25,
      minZ: to.z - d / 2 - 0.25,
      maxZ: to.z + d / 2 + 0.25,
    });
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
- 6. SCORCIO DEL MERCATO FERA 'O LUNI (NORD-EST VERSO PIAZZA CARLO ALBERTO)
- ═══════════════════════════════════════════════════════════════════════════ */

function buildFeraOLuniCorner(
  group: THREE.Group,
  colliders: AABB[],
  circles: CircleCollider[]
): void {
  const fl = STESICORO_LAYOUT.feraOLuni;
  const y0 = STESICORO_LAYOUT.plaza.deckY;
  const midZ = (fl.minZ + fl.maxZ) / 2;

  const iron = solid(0x23272e, 0.45, 0.58);
  const wood = makeStoneMat('st_crate_wood', '#8f643c', 'rgba(48,30,14,0.48)', 2, 6, 0.88, 751, 0.04);
  const bulbMat = solid(0xfff1c9, 0.2, 0, { emissive: 0xffc966, emissiveIntensity: 1.7 });
  const awnings = [
    makeStripeAwningMat('fl_red', '#c6382f', '#f6efe2'),
    makeStripeAwningMat('fl_blue', '#295b96', '#f6efe2'),
    makeStripeAwningMat('fl_gold', '#d99324', '#f9f2e0'),
    makeStripeAwningMat('fl_green', '#2c7a4b', '#f4efe2'),
  ];
  const produceColors = [0xe86b1a, 0xe8c426, 0xc82b24, 0x5c2b6e, 0x4b8f3a];

  // Festive overhead market gateway arch
  for (const gz of [fl.minZ + 0.7, fl.maxZ - 0.7]) {
    addCyl(group, iron, 0.12, 0.15, 3.85, fl.minX + 1.0, y0, gz, 8);
    circles.push({ x: fl.minX + 1.0, z: gz, r: 0.26 });
  }
  const feraSignMat = makeSignMat('fera_o_luni_arch', "FERA 'O LUNI", {
    bg: '#b83227',
    fg: '#fff6e0',
    border: '#f0c659',
    subtext: 'MERCATO STORICO · PIAZZA CARLO ALBERTO',
    font: 'bold 44px Georgia, serif',
  });
  const archBoard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.05, 5.6), feraSignMat);
  archBoard.position.set(fl.minX + 1.0, y0 + 3.55, midZ);
  archBoard.castShadow = false;
  group.add(archBoard);

  // Two lively rows of striped stalls + overhead warm market string bulbs
  const stallXs = [43.0, 48.0, 53.0, 58.0, 63.0];
  for (let i = 0; i < stallXs.length; i++) {
    const sx = stallXs[i];
    // Overhead festoon light spanning the market aisle
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), bulbMat);
    bulb.position.set(sx, y0 + 3.35, midZ);
    group.add(bulb);

    for (const side of [-1, 1] as const) {
      const sz = side === -1 ? fl.minZ + 1.25 : fl.maxZ - 1.25;
      const awMat = awnings[(i + (side === 1 ? 2 : 0)) % awnings.length];
      addBox(group, wood, 3.4, 0.85, 1.45, sx, y0, sz);
      for (const px of [-1.55, 1.55]) {
        for (const pz of [-0.62, 0.62]) {
          addCyl(group, iron, 0.04, 0.045, 2.55, sx + px, y0, sz + pz, 6);
        }
      }
      const roof = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.08, 2.15), awMat);
      roof.position.set(sx, y0 + 2.55, sz - side * 0.15);
      roof.rotation.x = side * 0.18;
      roof.castShadow = true;
      group.add(roof);
      for (let c = 0; c < 3; c++) {
        const cx = sx - 1.0 + c * 1.0;
        addBox(group, solid(0x7c5330, 0.9), 0.8, 0.24, 0.72, cx, y0 + 0.85, sz, false);
        addBox(
          group,
          solid(produceColors[(i + c + (side > 0 ? 1 : 0)) % produceColors.length], 0.72),
          0.68,
          0.18,
          0.6,
          cx,
          y0 + 1.09,
          sz,
          false
        );
      }
      colliders.push({ minX: sx - 1.75, maxX: sx + 1.75, minZ: sz - 0.8, maxZ: sz + 0.8 });
    }
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
- 7. INIZIO DI CORSO SICILIA — PORTICI RAZIONALISTI, BUS STOP AMTS & TRAFFIC
- ═══════════════════════════════════════════════════════════════════════════ */

function buildCorsoSiciliaGateway(
  group: THREE.Group,
  colliders: AABB[],
  circles: CircleCollider[]
): void {
  const cs = STESICORO_LAYOUT.corsoSicilia;
  const yWalk = 0.55;
  const yRoad = 0.045;

  const travA = makeStoneMat('st_cs_trav_a', '#ddd5c5', 'rgba(116,110,98,0.28)', 4, 5, 0.74, 701, 0.04, 2, 2);
  const travB = makeStoneMat('st_cs_trav_b', '#cfc7b6', 'rgba(104,98,86,0.34)', 4, 5, 0.78, 702, 0.04, 2, 2);
  const stoneTrim = solid(0xebe4d6, 0.7);
  const darkBase = solid(0x363a42, 0.8);
  const glass = makeWindowGlassMat('st_cs_curtain_win', false);
  const shopWarm = makeWindowGlassMat('st_cs_shop_win', true);
  const roadLine = solid(0xf2efe6, 0.82);

  for (let x = 44.5; x < 164; x += 6.2) {
    addBox(group, roadLine, 3.0, 0.02, 0.22, x, yRoad, cs.centerZ, false);
  }
  for (const cx of [40.6, 70.0]) {
    for (let z = cs.centerZ - 4.4; z <= cs.centerZ + 4.4; z += 1.1) {
      addBox(group, roadLine, 2.8, 0.02, 0.52, cx, yRoad, z, false);
    }
  }

  const buildRationalistWing = (
    xMin: number,
    xMax: number,
    zFront: number,
    zBack: number,
    h: number,
    mat: THREE.Material,
    signText: string,
    signSub: string
  ) => {
    const w = xMax - xMin;
    const cx = (xMin + xMax) / 2;
    const dir = zBack > zFront ? 1 : -1;
    const porticoDepth = 2.65;
    const upperD = Math.abs(zBack - zFront);
    const bodyD = upperD - porticoDepth;
    const bodyCenterZ = zFront + dir * (porticoDepth + bodyD / 2);
    const upperCenterZ = (zFront + zBack) / 2;
    const porticoH = 4.6;

    addBox(group, darkBase, w, porticoH, bodyD, cx, yWalk, bodyCenterZ);
    colliders.push({
      minX: xMin,
      maxX: xMax,
      minZ: Math.min(zFront + dir * porticoDepth, zBack),
      maxZ: Math.max(zFront + dir * porticoDepth, zBack),
    });

    addBox(group, mat, w, h - porticoH, upperD, cx, yWalk + porticoH, upperCenterZ);
    addBox(group, stoneTrim, w + 0.45, 0.45, upperD + 0.45, cx, yWalk + porticoH - 0.22, upperCenterZ);
    addBox(group, stoneTrim, w + 0.55, 0.55, upperD + 0.55, cx, yWalk + h, upperCenterZ);

    // Rhythmic travertine portico columns
    const colCount = Math.max(3, Math.round(w / 4.2));
    for (let i = 0; i <= colCount; i++) {
      const px = xMin + 0.45 + (i / colCount) * (w - 0.9);
      const pz = zFront + dir * 0.45;
      addBox(group, stoneTrim, 0.74, porticoH, 0.74, px, yWalk, pz);
      addBox(group, darkBase, 0.82, 0.45, 0.82, px, yWalk, pz);
      circles.push({ x: px, z: pz, r: 0.48 });
    }

    const shopFaceZ = zFront + dir * (porticoDepth - 0.08);
    const bayCount = Math.max(3, Math.floor(w / 4.8));
    for (let i = 0; i < bayCount; i++) {
      const wx = xMin + 2.4 + (i + 0.5) * ((w - 4.8) / bayCount);
      addBox(group, shopWarm, 3.2, 3.35, 0.18, wx, yWalk + 0.35, shopFaceZ, false);
    }

    const frontFaceZ = zFront - dir * 0.06;
    const floors = Math.max(2, Math.floor((h - porticoH - 1.2) / 3.2));
    for (let f = 0; f < floors; f++) {
      const fy = yWalk + porticoH + 0.95 + f * 3.15;
      addBox(group, stoneTrim, w - 0.6, 0.22, 0.85, cx, fy - 0.22, frontFaceZ - dir * 0.38);
      addBox(group, solid(0x3a4048, 0.42, 0.55), w - 0.8, 0.68, 0.08, cx, fy, frontFaceZ - dir * 0.76, false);
      for (let i = 0; i < colCount; i++) {
        const wx = xMin + (i + 0.5) * (w / colCount);
        addBox(group, glass, 2.38, 2.12, 0.16, wx, fy + 0.18, frontFaceZ);
      }
    }

    // West-facing gateway end wall fronting Piazza Stesicoro (with modern grid glazing visible behind Bellini!)
    if (xMin <= 39.5) {
      const westFaceX = xMin - 0.06;
      const sideBays = Math.max(2, Math.floor((upperD - 1.6) / 3.6));
      const zLow = Math.min(zFront, zBack);
      const zHigh = Math.max(zFront, zBack);
      const sideSpan = zHigh - zLow - 2.0;
      for (let f = 0; f < floors; f++) {
        const fy = yWalk + porticoH + 0.95 + f * 3.15;
        addBox(group, stoneTrim, 0.36, 0.22, upperD - 0.6, westFaceX - 0.14, fy - 0.22, upperCenterZ);
        for (let b = 0; b < sideBays; b++) {
          const wz = zLow + 1.0 + (b + 0.5) * (sideSpan / sideBays);
          addBox(group, stoneTrim, 0.16, 2.38, 2.45, westFaceX - 0.04, fy + 0.04, wz);
          addBox(group, glass, 0.2, 2.08, 2.15, westFaceX - 0.06, fy + 0.18, wz);
        }
      }
      const bodyZLow = Math.min(zFront + dir * porticoDepth, zBack);
      const bodyZHigh = Math.max(zFront + dir * porticoDepth, zBack);
      const gSpan = bodyZHigh - bodyZLow;
      const gBays = Math.max(1, Math.floor(gSpan / 4.2));
      for (let b = 0; b < gBays; b++) {
        const wz = bodyZLow + (b + 0.5) * (gSpan / gBays);
        addBox(
          group,
          shopWarm,
          0.2,
          3.25,
          Math.min(2.9, gSpan / gBays - 0.9),
          westFaceX - 0.04,
          yWalk + 0.38,
          wz,
          false
        );
      }
    }

    const fasciaMat = makeSignMat(`cs_${signText}`, signText, {
      bg: '#262b33',
      fg: '#f2ead8',
      border: '#b8a888',
      subtext: signSub,
      font: 'bold 34px system-ui, sans-serif',
    });
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(Math.min(9.5, w * 0.48), 0.95, 0.24), fasciaMat);
    fascia.position.set(cx, yWalk + porticoH + 0.15, zFront - dir * 0.16);
    group.add(fascia);
  };

  // North side of Corso Sicilia
  const zNFront = STESICORO_Z - 5.8;
  const zNBack = STESICORO_Z - 15.1;
  buildRationalistWing(39.0, 58.2, zNFront, zNBack, 15.6, travA, 'BANCO DI SICILIA', 'CORSO SICILIA · PORTICI NORD');
  buildRationalistWing(59.2, 78.6, zNFront, zNBack, 17.2, travB, 'GALLERIA CORSO SICILIA', 'UFFICI E NEGOZI');
  buildRationalistWing(79.6, 99.0, zNFront, zNBack, 15.8, travA, 'PALAZZO INA', 'CORSO SICILIA');

  // South side of Corso Sicilia
  const zSFront = STESICORO_Z + 5.8;
  const zSBack = STESICORO_Z + 22.2;
  buildRationalistWing(39.0, 58.2, zSFront, zSBack, 16.4, travB, 'CORSO SICILIA 2', 'PORTICI COMMERCIALI');
  buildRationalistWing(59.2, 78.6, zSFront, zSBack, 15.4, travA, 'BAR CAFFÈ CORSO', 'CORSO SICILIA');
  buildRationalistWing(79.6, 99.0, zSFront, zSBack, 17.0, travB, 'CREDITO SICILIANO', 'CORSO SICILIA');

  // AMTS Bus Stop Shelter
  const bx = cs.busStopX;
  const bz = STESICORO_Z - 5.45;
  const shelterSteel = solid(0x263242, 0.36, 0.72);
  const shelterGlass = solid(0x9bc8df, 0.12, 0.24, { transparent: true, opacity: 0.45, side: THREE.DoubleSide });
  addBox(group, shelterSteel, 4.6, 0.16, 1.45, bx, yWalk + 2.55, bz);
  for (const px of [bx - 2.1, bx, bx + 2.1]) {
    addCyl(group, shelterSteel, 0.06, 0.07, 2.55, px, yWalk, bz - 0.55, 8);
  }
  const backGlass = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.2), shelterGlass);
  backGlass.position.set(bx, yWalk + 1.35, bz - 0.55);
  group.add(backGlass);
  addBench(group, bx, yWalk, bz - 0.18, 0);
  const amtsSignMat = makeSignMat('amts_corso_sicilia', 'FERMATA AMTS · BUS', {
    bg: '#1c4488',
    fg: '#ffffff',
    border: '#f2c230',
    subtext: 'CORSO SICILIA · LINEA ALIBUS / 421 / 442',
    font: 'bold 34px system-ui, sans-serif',
    emissive: 0x0d2144,
    emissiveIntensity: 0.4,
  });
  const busHeader = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.48, 0.18), amtsSignMat);
  busHeader.position.set(bx, yWalk + 2.72, bz + 0.68);
  group.add(busHeader);
  addCyl(group, solid(0xf2c230, 0.42, 0.34), 0.055, 0.06, 3.1, bx - 2.85, yWalk, bz + 0.45, 8);
  addBox(group, solid(0x1c4488, 0.42), 0.58, 0.68, 0.08, bx - 2.85, yWalk + 2.45, bz + 0.45);
  circles.push({ x: bx - 2.85, z: bz + 0.45, r: 0.28 });

  const lampNZ = STESICORO_Z - 5.65;
  const lampSZ = STESICORO_Z + 5.65;
  for (const lx of [44.0, 62.0, 80.0, 96.0]) {
    addModernStreetLamp(group, lx, yWalk, lampNZ, 1);
    addModernStreetLamp(group, lx, yWalk, lampSZ, -1);
    circles.push({ x: lx, z: lampNZ, r: 0.26 });
    circles.push({ x: lx, z: lampSZ, r: 0.26 });
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
- MASTER ENTRYPOINT
- ═══════════════════════════════════════════════════════════════════════════ */

export function buildPiazzaStesicoroEnsemble(
  staticGroup: THREE.Group,
  colliders: AABB[],
  circles: CircleCollider[]
): void {
  buildAnfiteatroCataniaVecchia(staticGroup, colliders, circles);
  buildBelliniMonumentAndEastPlaza(staticGroup, colliders, circles);
  buildMcDonaldsOlympia(staticGroup, colliders, circles);
  buildMetroStesicoro(staticGroup, colliders, circles);
  buildWestAndNorthPalazzi(staticGroup, colliders);
  buildFeraOLuniCorner(staticGroup, colliders, circles);
  buildCorsoSiciliaGateway(staticGroup, colliders, circles);
}

/**
 * Disassembled 1:1 Standalone Piazza Stesicoro Builder.
 * Mounts ONLY the 4 independent focal monuments (Anfiteatro Romano, Monumento a Vincenzo Bellini,
 * Metro Stesicoro FCE, and Fera 'o Luni) directly onto their exact real OSM perimeters while
 * letting real 1:1 OSM palazzi (Palazzo Tezzano, San Biagio, Palazzo della Borsa, Corso Sicilia)
 * and real OSM streets frame the square with zero overlaps.
 */
export function buildPiazzaStesicoroStandalone(
  worldStaticGroup: THREE.Group,
  worldColliders: AABB[],
  worldCircles: CircleCollider[],
): void {
  const { anfiteatro, belliniMonument, metroStesicoro, feraOLuni } = STESICORO_LAYOUT;

  const mountRecentered = (
    specId: string,
    cx: number,
    cz: number,
    builder: (g: THREE.Group, boxes: AABB[], circles: CircleCollider[]) => void,
    innerRotY = 0,
  ) => {
    const spec = STRUCTURE_BY_ID[specId];
    const localG = new THREE.Group();
    const localBoxes: AABB[] = [];
    const localCircles: CircleCollider[] = [];
    builder(localG, localBoxes, localCircles);

    const cosR = Math.cos(innerRotY);
    const sinR = Math.sin(innerRotY);
    const rotatePt = (dx: number, dz: number) => ({
      x: dx * cosR + dz * sinR,
      z: -dx * sinR + dz * cosR,
    });

    const rotBoxes: AABB[] = localBoxes.map((b) => {
      const corners = [
        rotatePt(b.minX - cx, b.minZ - cz),
        rotatePt(b.maxX - cx, b.minZ - cz),
        rotatePt(b.maxX - cx, b.maxZ - cz),
        rotatePt(b.minX - cx, b.maxZ - cz),
      ];
      return {
        minX: Math.min(corners[0].x, corners[1].x, corners[2].x, corners[3].x),
        maxX: Math.max(corners[0].x, corners[1].x, corners[2].x, corners[3].x),
        minZ: Math.min(corners[0].z, corners[1].z, corners[2].z, corners[3].z),
        maxZ: Math.max(corners[0].z, corners[1].z, corners[2].z, corners[3].z),
      };
    });

    const rotCircles: CircleCollider[] = localCircles.map((c) => {
      const p = rotatePt(c.x - cx, c.z - cz);
      return { x: p.x, z: p.z, r: c.r };
    });

    if (innerRotY !== 0) {
      const pivot = new THREE.Group();
      localG.position.set(-cx, 0, -cz);
      pivot.rotation.y = innerRotY;
      pivot.add(localG);
      mountStandaloneStructure(worldStaticGroup, pivot, spec, {
        localBoxes: rotBoxes,
        localCircles: rotCircles,
        worldColliders,
        worldCircles,
      });
    } else {
      mountStandaloneStructure(worldStaticGroup, localG, spec, {
        innerOffsetX: -cx,
        innerOffsetZ: -cz,
        localBoxes: rotBoxes,
        localCircles: rotCircles,
        worldColliders,
        worldCircles,
      });
    }
  };

  // 1. Anfiteatro Romano (Catania Vecchia) — rotated +90° so its 46m long axis aligns East-West with real OSM way[25380983]
  mountRecentered(
    'anfiteatro_romano',
    anfiteatro.cx,
    anfiteatro.cz,
    buildAnfiteatroCataniaVecchia,
    Math.PI / 2,
  );

  // 2. Monumento a Vincenzo Bellini & East Piazza Stesicoro Salon
  mountRecentered('monumento_bellini_stesicoro', belliniMonument.x, belliniMonument.z, (g, boxes, circles) =>
    buildBelliniMonumentAndEastPlaza(g, boxes, circles, true),
  );

  // 3. Metro Stesicoro (FCE) entrance canopy & red totem
  mountRecentered('metro_stesicoro', metroStesicoro.x, metroStesicoro.z, buildMetroStesicoro);

  // 4. Fera 'o Luni historic market stalls at Piazza Carlo Alberto
  const feraCx = (feraOLuni.minX + feraOLuni.maxX) * 0.5;
  const feraCz = (feraOLuni.minZ + feraOLuni.maxZ) * 0.5;
  mountRecentered('fera_o_luni', feraCx, feraCz, buildFeraOLuniCorner);
}