import * as THREE from 'three';

const canvasCache = new Map<string, HTMLCanvasElement>();
const sharedTextureCache = new Map<string, THREE.CanvasTexture>();

function canvasOf(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  return { c, ctx };
}

/** Generatore pseudocasuale deterministico per texture coerenti e pulite */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Disegna un cerchio sfumato con wrapping sui bordi (tiling senza giunzioni) */
function drawWrappedBlob(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  x: number,
  y: number,
  r: number,
  colorInner: string,
  colorOuter: string
) {
  for (let ox = -w; ox <= w; ox += w) {
    for (let oy = -h; oy <= h; oy += h) {
      const cx = x + ox;
      const cy = y + oy;
      if (cx + r < 0 || cx - r > w || cy + r < 0 || cy - r > h) continue;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, colorInner);
      g.addColorStop(1, colorOuter);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function getOrBuildCanvas(
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): HTMLCanvasElement {
  const cached = canvasCache.get(key);
  if (cached) return cached;
  const { c, ctx } = canvasOf(w, h);
  draw(ctx, w, h);
  canvasCache.set(key, c);
  return c;
}

let _defaultAnisotropy = 4;

/** Set texture anisotropy for all cached & future procedural textures (capped to GPU max). */
export function setTexturesDefaultAnisotropy(aniso: number): void {
  _defaultAnisotropy = Math.max(1, Math.min(8, Math.floor(aniso)));
  for (const tex of sharedTextureCache.values()) {
    tex.anisotropy = _defaultAnisotropy;
    tex.needsUpdate = true;
  }
}

function finish(c: HTMLCanvasElement, repeat = false): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = _defaultAnisotropy;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

function finishShared(key: string, c: HTMLCanvasElement, repeat = false): THREE.CanvasTexture {
  const cached = sharedTextureCache.get(key);
  if (cached) return cached;
  const tex = finish(c, repeat);
  sharedTextureCache.set(key, tex);
  return tex;
}

/** Cached linear-data texture helper (NoColorSpace — for bump, roughness, normal maps). */
export function finishDataShared(key: string, c: HTMLCanvasElement, repeat = false): THREE.CanvasTexture {
  const cached = sharedTextureCache.get(key);
  if (cached) return cached;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = _defaultAnisotropy;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.needsUpdate = true;
  sharedTextureCache.set(key, tex);
  return tex;
}

/**
 * Fast inlined 3x3 Sobel tangent-space normal map generator (zero closure calls, direct typed arrays).
 */
export function buildNormalCanvasFromHeight(
  heightCanvas: HTMLCanvasElement,
  strength = 2.4,
  seamless = true
): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const { c: out, ctx: outCtx } = canvasOf(w, h);
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;
  const dstImg = outCtx.createImageData(w, h);
  const dst = dstImg.data;

  const total = w * h;
  const lum = new Float32Array(total);
  const inv255 = 1 / 255;
  for (let i = 0, p = 0; i < total; i++, p += 4) {
    lum[i] = (0.299 * src[p] + 0.587 * src[p + 1] + 0.114 * src[p + 2]) * inv255;
  }

  const k = strength * 0.25;
  const wm1 = w - 1;
  const hm1 = h - 1;

  for (let y = 0; y < h; y++) {
    const yUp = (y > 0 ? y - 1 : seamless ? hm1 : 0) * w;
    const yMid = y * w;
    const yDn = (y < hm1 ? y + 1 : seamless ? 0 : hm1) * w;

    for (let x = 0; x < w; x++) {
      const xL = x > 0 ? x - 1 : seamless ? wm1 : 0;
      const xR = x < wm1 ? x + 1 : seamless ? 0 : wm1;

      const tl = lum[yUp + xL];
      const tc = lum[yUp + x];
      const tr = lum[yUp + xR];
      const ml = lum[yMid + xL];
      const mr = lum[yMid + xR];
      const bl = lum[yDn + xL];
      const bc = lum[yDn + x];
      const br = lum[yDn + xR];

      const gx = tr + 2 * mr + br - (tl + 2 * ml + bl);
      const gy = bl + 2 * bc + br - (tl + 2 * tc + tr);

      // Canvas Y points down while Three.js tangent-space +V points up
      const nxRaw = -gx * k;
      const nyRaw = gy * k;
      const invLen = 1 / Math.sqrt(nxRaw * nxRaw + nyRaw * nyRaw + 1.0);

      const idx = (yMid + x) * 4;
      let r = ((nxRaw * invLen * 0.5 + 0.5) * 255 + 0.5) | 0;
      let g = ((nyRaw * invLen * 0.5 + 0.5) * 255 + 0.5) | 0;
      let b = ((invLen * 0.5 + 0.5) * 255 + 0.5) | 0;
      dst[idx] = r < 0 ? 0 : r > 255 ? 255 : r;
      dst[idx + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
      dst[idx + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(dstImg, 0, 0);
  return out;
}

/**
 * Cached Sobel tangent-space normal map derived from a height canvas (NoColorSpace).
 */
export function finishNormalFromHeightKey(
  key: string,
  heightCanvas: HTMLCanvasElement,
  strength = 2.4,
  repeat = true,
  seamless = true
): THREE.CanvasTexture {
  const cached = sharedTextureCache.get(key);
  if (cached) return cached;
  let normalCanvas = canvasCache.get(key);
  if (!normalCanvas) {
    normalCanvas = buildNormalCanvasFromHeight(heightCanvas, strength, seamless);
    canvasCache.set(key, normalCanvas);
  }
  return finishDataShared(key, normalCanvas, repeat);
}

/** Base asfalto realistica con aggregati minerali, tracce longitudinali, micro-toppe e micro-crepe */
function paintAsphaltBase(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  rand: () => number,
  seamless = true
) {
  ctx.fillStyle = '#363a41';
  ctx.fillRect(0, 0, w, h);

  // Variazioni tonali organiche (zone più scure / più chiare)
  for (let i = 0; i < 18; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 36 + rand() * 75;
    const dark = rand() < 0.55;
    const inner = dark ? 'rgba(18,20,24,0.14)' : 'rgba(105,112,124,0.09)';
    const outer = dark ? 'rgba(18,20,24,0)' : 'rgba(105,112,124,0)';
    if (seamless) {
      drawWrappedBlob(ctx, w, h, x, y, r, inner, outer);
    } else {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, inner);
      g.addColorStop(1, outer);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Sottili tracce longitudinali di scorrimento pneumatici (seamless in Y)
  for (const lx of [w * 0.24, w * 0.74]) {
    const g = ctx.createLinearGradient(lx - 22, 0, lx + 22, 0);
    g.addColorStop(0, 'rgba(16,18,22,0)');
    g.addColorStop(0.5, 'rgba(16,18,22,0.09)');
    g.addColorStop(1, 'rgba(16,18,22,0)');
    ctx.fillStyle = g;
    ctx.fillRect(lx - 22, 0, 44, h);
  }

  // Rare micro-toppe bituminose di riparazione
  for (let p = 0; p < 3; p++) {
    const px = rand() * w;
    const py = rand() * h;
    const pr = 14 + rand() * 20;
    if (seamless) {
      drawWrappedBlob(ctx, w, h, px, py, pr, 'rgba(24,26,30,0.22)', 'rgba(24,26,30,0)');
    } else {
      const pg = ctx.createRadialGradient(px, py, 0, px, py, pr);
      pg.addColorStop(0, 'rgba(24,26,30,0.22)');
      pg.addColorStop(1, 'rgba(24,26,30,0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Fast typed-array mineral aggregate speckle pass (replaces ~26k ctx.fillRect calls)
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const count = Math.floor((w * h) / 10);
  for (let i = 0; i < count; i++) {
    const px = (rand() * w) | 0;
    const py = (rand() * h) | 0;
    const v = rand();
    const big = v > 0.93;
    const tr = v < 0.48 ? 16 : v < 0.88 ? 128 : 195;
    const tg = v < 0.48 ? 18 : v < 0.88 ? 136 : 200;
    const tb = v < 0.48 ? 22 : v < 0.88 ? 148 : 208;
    const a = v < 0.48 ? 0.24 : v < 0.88 ? 0.14 : 0.16;
    const invA = 1 - a;
    const span = big ? 2 : 1;
    for (let dy = 0; dy < span; dy++) {
      const yy = py + dy;
      if (yy >= h) break;
      for (let dx = 0; dx < span; dx++) {
        const xx = px + dx;
        if (xx >= w) break;
        const idx = (yy * w + xx) * 4;
        d[idx] = (d[idx] * invA + tr * a) | 0;
        d[idx + 1] = (d[idx + 1] * invA + tg * a) | 0;
        d[idx + 2] = (d[idx + 2] * invA + tb * a) | 0;
      }
    }
  }
  ctx.putImageData(img, 0, 0);

  // Micro-crepe sigillate (molto discrete)
  ctx.strokeStyle = 'rgba(15,17,20,0.32)';
  ctx.lineWidth = 1.1;
  for (let c = 0; c < 3; c++) {
    let cx = rand() * w;
    let cy = rand() * h;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 10; s++) {
      cx += (rand() - 0.5) * 28;
      cy += (rand() - 0.5) * 28;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
}

/** Soft dark asphalt with fine aggregate, subtle wear patches & micro-cracks */
export function makeAsphaltTexture(): THREE.CanvasTexture {
  const c = getOrBuildCanvas('asphalt_v2', 512, 512, (ctx, w, h) => {
    const rand = mulberry32(101);
    paintAsphaltBase(ctx, w, h, rand, true);
  });
  return finish(c, true);
}

/** Road strip texture: asphalt + tire wear tracks + weathered lane markings */
export function makeRoadTexture(): THREE.CanvasTexture {
  const c = getOrBuildCanvas('road_v2', 256, 512, (ctx, w, h) => {
    const rand = mulberry32(202);
    paintAsphaltBase(ctx, w, h, rand, false);

    // Tracce leggere di usura pneumatica nelle due corsie
    for (const lx of [w * 0.27, w * 0.73]) {
      const trackGrad = ctx.createLinearGradient(lx - 26, 0, lx + 26, 0);
      trackGrad.addColorStop(0, 'rgba(15,17,21,0)');
      trackGrad.addColorStop(0.3, 'rgba(15,17,21,0.16)');
      trackGrad.addColorStop(0.5, 'rgba(15,17,21,0.06)');
      trackGrad.addColorStop(0.7, 'rgba(15,17,21,0.16)');
      trackGrad.addColorStop(1, 'rgba(15,17,21,0)');
      ctx.fillStyle = trackGrad;
      ctx.fillRect(lx - 26, 0, 52, h);
    }

    // Leggera ombreggiatura vicino ai cordoli laterali
    const leftEdge = ctx.createLinearGradient(0, 0, 18, 0);
    leftEdge.addColorStop(0, 'rgba(12,14,18,0.32)');
    leftEdge.addColorStop(1, 'rgba(12,14,18,0)');
    ctx.fillStyle = leftEdge;
    ctx.fillRect(0, 0, 18, h);

    const rightEdge = ctx.createLinearGradient(w - 18, 0, w, 0);
    rightEdge.addColorStop(0, 'rgba(12,14,18,0)');
    rightEdge.addColorStop(1, 'rgba(12,14,18,0.32)');
    ctx.fillStyle = rightEdge;
    ctx.fillRect(w - 18, 0, 18, h);

    // Linee di margine (bianco morbido)
    ctx.fillStyle = 'rgba(235,236,230,0.68)';
    ctx.fillRect(8, 0, 5, h);
    ctx.fillRect(w - 13, 0, 5, h);

    // Linea centrale tratteggiata (giallo crema caldo)
    ctx.fillStyle = 'rgba(242,212,112,0.92)';
    for (let y = 16; y < h; y += 84) {
      ctx.fillRect(w / 2 - 3.5, y, 7, 40);
    }

    // Leggero effetto vernice porosa sull'asfalto (micro-grana sopra le strisce)
    for (let i = 0; i < 650; i++) {
      const px = rand() < 0.5 ? (rand() < 0.5 ? 8 + rand() * 5 : w - 13 + rand() * 5) : w / 2 - 3.5 + rand() * 7;
      const py = rand() * h;
      ctx.fillStyle = 'rgba(46,50,56,0.34)';
      ctx.fillRect(px, py, 1.5, 1.5);
    }
  });
  return finish(c);
}

/** Crosswalk stripes (weathered white paint over transparent background) */
export function makeCrosswalkTexture(): THREE.CanvasTexture {
  const c = getOrBuildCanvas('crosswalk_v2', 128, 256, (ctx, w, h) => {
    const rand = mulberry32(303);
    ctx.clearRect(0, 0, w, h);

    for (let y = 8; y < h; y += 32) {
      // Striscia principale con bordo leggermente arrotondato
      ctx.fillStyle = 'rgba(240,240,234,0.88)';
      ctx.beginPath();
      ctx.roundRect(8, y, w - 16, 18, 2);
      ctx.fill();

      // Leggera usura al centro dove passano le ruote
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 90; i++) {
        const sx = 12 + rand() * (w - 24);
        const sy = y + rand() * 18;
        ctx.fillStyle = `rgba(0,0,0,${0.08 + rand() * 0.22})`;
        ctx.fillRect(sx, sy, 2 + rand() * 3, 1.4);
      }
      ctx.restore();
    }
  });
  return finish(c, true);
}

/** Stone sidewalk tiles with micro-bevels, grout AO, curb weathering & concrete speckle */
export function makeSidewalkTexture(): THREE.CanvasTexture {
  const c = getOrBuildCanvas('sidewalk_v2', 512, 512, (ctx, w, h) => {
    const rand = mulberry32(404);
    ctx.fillStyle = '#bab5a6';
    ctx.fillRect(0, 0, w, h);

    const tile = 128;
    for (let i = 0; i < w; i += tile) {
      for (let j = 0; j < h; j += tile) {
        const shade = 224 + Math.floor(rand() * 16) - 8;
        const r = shade;
        const g = shade - 4;
        const b = shade - 16;

        // Corpo lastra
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(i + 3, j + 3, tile - 6, tile - 6);

        // Sfumatura sottile interna
        const tGrad = ctx.createLinearGradient(i, j, i + tile, j + tile);
        tGrad.addColorStop(0, 'rgba(255,253,245,0.14)');
        tGrad.addColorStop(1, 'rgba(90,84,70,0.12)');
        ctx.fillStyle = tGrad;
        ctx.fillRect(i + 3, j + 3, tile - 6, tile - 6);

        // Bisellatura (luce in alto/sinistra, ombra in basso/destra)
        ctx.fillStyle = 'rgba(255,255,250,0.38)';
        ctx.fillRect(i + 3, j + 3, tile - 6, 2);
        ctx.fillRect(i + 3, j + 3, 2, tile - 6);

        ctx.fillStyle = 'rgba(110,104,90,0.34)';
        ctx.fillRect(i + 3, j + tile - 5, tile - 6, 2);
        ctx.fillRect(i + tile - 5, j + 3, 2, tile - 6);

        // Usura e scheggiature leggere lungo i bordi dei giunti
        for (let e = 0; e < 7; e++) {
          const ex = i + 4 + rand() * (tile - 12);
          ctx.fillStyle = 'rgba(92,86,74,0.16)';
          ctx.fillRect(ex, j + 3, 3 + rand() * 5, 1.5);
          ctx.fillRect(ex, j + tile - 5, 3 + rand() * 5, 1.5);
        }

        // Piccolo giunto centrale decorativo
        ctx.fillStyle = 'rgba(120,112,96,0.28)';
        ctx.fillRect(i + tile / 2 - 2, j + tile / 2 - 2, 4, 4);
      }
    }

    // Grana minerale del cemento
    for (let k = 0; k < 5500; k++) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.fillStyle = rand() < 0.55 ? 'rgba(95,90,78,0.11)' : 'rgba(255,252,244,0.14)';
      ctx.fillRect(x, y, 1.6, 1.6);
    }

    // Fughe incise con leggera ombra
    ctx.strokeStyle = 'rgba(96,90,78,0.68)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= w; i += tile) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(w, i);
      ctx.stroke();
    }
  });
  return finish(c, true);
}

/** Lush layered lawn grass with organic tonal patches and directional blades */
export function makeGrassTexture(): THREE.CanvasTexture {
  const c = getOrBuildCanvas('grass_v2', 512, 512, (ctx, w, h) => {
    const rand = mulberry32(505);
    ctx.fillStyle = '#7fc265';
    ctx.fillRect(0, 0, w, h);

    // Chiazze morbide di luce solare e ombra (seamless)
    for (let i = 0; i < 24; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 40 + rand() * 85;
      const sunny = rand() < 0.5;
      drawWrappedBlob(
        ctx,
        w,
        h,
        x,
        y,
        r,
        sunny ? 'rgba(168,224,116,0.22)' : 'rgba(68,128,52,0.18)',
        sunny ? 'rgba(168,224,116,0)' : 'rgba(68,128,52,0)'
      );
    }

    // Fili d'erba direzionali in più strati
    for (let i = 0; i < 9000; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const len = 3 + rand() * 6;
      const tilt = (rand() - 0.5) * 4;
      const v = rand();
      ctx.strokeStyle =
        v < 0.35
          ? 'rgba(78,140,58,0.34)'
          : v < 0.72
            ? 'rgba(138,204,98,0.34)'
            : 'rgba(186,232,132,0.38)';
      ctx.lineWidth = 1 + rand() * 0.9;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + tilt, y - len);
      ctx.stroke();
    }

    // Pochissimi accenni di trifoglio/fiori chiari per spezzare la ripetizione
    for (let i = 0; i < 38; i++) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.fillStyle = rand() < 0.7 ? 'rgba(244,248,220,0.45)' : 'rgba(252,232,126,0.48)';
      ctx.beginPath();
      ctx.arc(x, y, 1.4 + rand() * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  return finish(c, true);
}

/** Warm travertine plaza pavement with sedimentary veining, slab joints & inset stone borders */
export function makePlazaTexture(): THREE.CanvasTexture {
  const c = getOrBuildCanvas('plaza_v2', 512, 512, (ctx, w, h) => {
    const rand = mulberry32(606);
    ctx.fillStyle = '#cbb996';
    ctx.fillRect(0, 0, w, h);

    const tile = 128;
    for (let i = 0; i < w; i += tile) {
      for (let j = 0; j < h; j += tile) {
        const delta = Math.floor(rand() * 16) - 8;
        ctx.fillStyle = `rgb(${232 + delta},${216 + delta},${180 + delta})`;
        ctx.fillRect(i + 3, j + 3, tile - 6, tile - 6);

        // Venature calcaree del travertino interno alla lastra
        ctx.save();
        ctx.beginPath();
        ctx.rect(i + 4, j + 4, tile - 8, tile - 8);
        ctx.clip();
        for (let v = 0; v < 5; v++) {
          let vx = i + 4;
          let vy = j + 14 + rand() * (tile - 28);
          ctx.strokeStyle = v % 2 === 0 ? 'rgba(176,156,120,0.18)' : 'rgba(255,248,232,0.22)';
          ctx.lineWidth = 1.2 + rand() * 1.3;
          ctx.beginPath();
          ctx.moveTo(vx, vy);
          for (let s = 0; s < 5; s++) {
            vx += (tile - 8) / 5;
            vy += (rand() - 0.5) * 7;
            ctx.lineTo(vx, vy);
          }
          ctx.stroke();
        }
        ctx.restore();

        // Cornice interna decorativa
        ctx.strokeStyle = 'rgba(164,144,108,0.35)';
        ctx.lineWidth = 2;
        ctx.strokeRect(i + 12, j + 12, tile - 24, tile - 24);

        // Bisellatura calda
        ctx.fillStyle = 'rgba(255,250,235,0.4)';
        ctx.fillRect(i + 3, j + 3, tile - 6, 2);
        ctx.fillRect(i + 3, j + 3, 2, tile - 6);

        ctx.fillStyle = 'rgba(132,114,82,0.3)';
        ctx.fillRect(i + 3, j + tile - 5, tile - 6, 2);
        ctx.fillRect(i + tile - 5, j + 3, 2, tile - 6);
      }
    }

    // Porosità della pietra travertino
    for (let i = 0; i < 4200; i++) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.fillStyle = rand() < 0.5 ? 'rgba(128,112,84,0.12)' : 'rgba(255,250,236,0.14)';
      ctx.fillRect(x, y, 2.2, 1.4);
    }

    // Fughe
    ctx.strokeStyle = 'rgba(138,122,92,0.54)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i <= w; i += tile) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(w, i);
      ctx.stroke();
    }
  });
  return finish(c, true);
}

function facadeBucketsAndSeed(base: string, cols: number, rows: number, litRatio: number) {
  const cBucket = cols <= 2 ? 2 : cols <= 3 ? 3 : cols <= 5 ? 4 : 6;
  const rBucket = rows <= 3 ? 3 : rows <= 4 ? 4 : rows <= 5 ? 5 : 6;
  const litBucket = Math.round(litRatio * 10);
  let seed = cBucket * 131 + rBucket * 977 + litBucket * 53;
  for (let i = 0; i < base.length; i++) seed = (seed * 31 + base.charCodeAt(i)) | 0;
  return { cBucket, rBucket, litBucket, seed };
}

interface FacadeWindowCell {
  x: number;
  y: number;
  w: number;
  h: number;
  lit: boolean;
  tint: number;
  hasBlind: boolean;
  blindFrac: number;
  hasShutters: boolean;
  shutterOpen: boolean;
}

interface FacadeLayout {
  W: number;
  H: number;
  cBucket: number;
  rBucket: number;
  mx: number;
  my: number;
  seed: number;
  floorTones: number[];
  windows: FacadeWindowCell[];
}

const facadeLayoutCache = new Map<string, FacadeLayout>();

function buildFacadeLayout(base: string, cols: number, rows: number, litRatio: number): FacadeLayout {
  const { cBucket, rBucket, litBucket, seed } = facadeBucketsAndSeed(base, cols, rows, litRatio);
  const cacheKey = `${base}_${cBucket}x${rBucket}_${litBucket}`;
  const cached = facadeLayoutCache.get(cacheKey);
  if (cached) return cached;
  const rand = mulberry32(seed);
  const decoRand = mulberry32(seed ^ 0x517cc1b7);
  const W = 512;
  const H = 512;
  const mx = W / cBucket;
  const my = H / rBucket;

  // Consume initial plaster speckle RNG calls identically to v1
  for (let i = 0; i < 3600; i++) rand();

  const floorTones: number[] = [];
  for (let j = 0; j < rBucket; j++) {
    floorTones.push(Math.round((decoRand() - 0.5) * 16));
  }

  const windows: FacadeWindowCell[] = [];
  for (let i = 0; i < cBucket; i++) {
    for (let j = 0; j < rBucket; j++) {
      const x = i * mx + mx * 0.2;
      const y = j * my + my * 0.18;
      const w = mx * 0.6;
      const h = my * 0.6;

      const lit = rand() < litRatio;
      const tint = lit ? 0 : Math.floor(rand() * 22);
      const hasBlind = rand() < 0.32;
      const blindFrac = hasBlind ? 0.25 + rand() * 0.35 : 0;

      const hasShutters = decoRand() < 0.44;
      const shutterOpen = hasShutters ? decoRand() < 0.78 : false;

      windows.push({ x, y, w, h, lit, tint, hasBlind, blindFrac, hasShutters, shutterOpen });
    }
  }

  const layout = { W, H, cBucket, rBucket, mx, my, seed, floorTones, windows };
  facadeLayoutCache.set(cacheKey, layout);
  return layout;
}

/** Building facade: textured plaster, floor cornices, recessed reflective/lit windows & shutters */
export function makeFacadeTexture(
  base: string,
  cols: number,
  rows: number,
  litRatio = 0.3
): THREE.CanvasTexture {
  const { cBucket, rBucket, litBucket, seed } = facadeBucketsAndSeed(base, cols, rows, litRatio);
  const key = `facade_v1_${base}_${cBucket}x${rBucket}_${litBucket}`;
  const cached = sharedTextureCache.get(key);
  if (cached) return cached;

  const layout = buildFacadeLayout(base, cols, rows, litRatio);
  const { W, H, mx, my, floorTones, windows } = layout;

  const c = getOrBuildCanvas(key, W, H, (ctx) => {
    const decoRand = mulberry32(seed ^ 0x6b2f19a3);

    // Base intonaco
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, W, H);

    // Sottile variazione tonale per piano
    for (let j = 0; j < rBucket; j++) {
      const delta = floorTones[j];
      if (delta !== 0) {
        ctx.fillStyle = delta > 0 ? `rgba(255,250,238,${delta * 0.004})` : `rgba(24,20,16,${-delta * 0.0045})`;
        ctx.fillRect(0, j * my, W, my);
      }
    }

    // Bugnato leggero al piano terra
    const groundY = (rBucket - 1) * my;
    ctx.fillStyle = 'rgba(32,28,24,0.06)';
    ctx.fillRect(0, groundY, W, my);
    ctx.strokeStyle = 'rgba(28,24,20,0.13)';
    ctx.lineWidth = 1.5;
    for (let by = groundY + 18; by < H; by += 22) {
      ctx.beginPath();
      ctx.moveTo(0, by);
      ctx.lineTo(W, by);
      ctx.stroke();
    }

    // Micro-grana intonaco arricchita + leggere colature di dilavamento
    for (let i = 0; i < 2400; i++) {
      const x = decoRand() * W;
      const y = decoRand() * H;
      ctx.fillStyle = decoRand() < 0.52 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,252,0.055)';
      ctx.fillRect(x, y, 1.8, 1.8);
    }

    // Sfumatura verticale (luce dall'alto, AO in basso)
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, 'rgba(255,255,255,0.16)');
    grad.addColorStop(0.65, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.26)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Cornici / marcapiani orizzontali in pietra tra i piani
    for (let j = 0; j < rBucket; j++) {
      const ly = j * my;
      ctx.fillStyle = 'rgba(255,252,244,0.28)';
      ctx.fillRect(0, ly, W, 2.5);
      ctx.fillStyle = 'rgba(232,226,214,0.22)';
      ctx.fillRect(0, ly + 2.5, W, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, ly + 5.5, W, 2.5);
    }

    // Scegli tinta persiane coerente per edificio (verde siciliano, noce o grigio ardesia)
    const shutterStyle = decoRand();
    const shutterColor =
      shutterStyle < 0.45 ? '#35503b' : shutterStyle < 0.78 ? '#5c4230' : '#4a535c';

    for (const win of windows) {
      const { x, y, w, h, lit, tint, hasBlind, blindFrac, hasShutters, shutterOpen } = win;

      // Persiane laterali aperte (stile siciliano)
      if (hasShutters && shutterOpen) {
        const sw = Math.min(mx * 0.14, w * 0.24);
        for (const sx of [x - sw - 3, x + w + 3]) {
          ctx.fillStyle = 'rgba(0,0,0,0.24)';
          ctx.fillRect(sx + 1, y + 1, sw, h);
          ctx.fillStyle = shutterColor;
          ctx.fillRect(sx, y, sw, h);
          ctx.fillStyle = 'rgba(0,0,0,0.26)';
          for (let ly = y + 4; ly < y + h - 3; ly += 5) {
            ctx.fillRect(sx + 2, ly, sw - 4, 1.5);
          }
        }
      }

      // Imbotte / incasso della finestra con profondità
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.roundRect(x - 2.5, y - 2.5, w + 5, h + 5, 3);
      ctx.fill();

      if (lit) {
        const wGrad = ctx.createLinearGradient(x, y, x, y + h);
        wGrad.addColorStop(0, '#fff4c8');
        wGrad.addColorStop(0.55, '#ffd984');
        wGrad.addColorStop(1, '#e8a850');
        ctx.fillStyle = wGrad;
      } else {
        const wGrad = ctx.createLinearGradient(x, y, x, y + h);
        wGrad.addColorStop(0, `rgb(${64 + tint},${88 + tint},${114 + tint})`);
        wGrad.addColorStop(0.55, `rgb(${36 + tint},${52 + tint},${72 + tint})`);
        wGrad.addColorStop(1, `rgb(${22 + tint},${30 + tint},${44 + tint})`);
        ctx.fillStyle = wGrad;
      }

      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 2);
      ctx.fill();

      // Veneziana / tenda parziale su alcune finestre
      if (hasBlind) {
        const blindH = h * blindFrac;
        ctx.fillStyle = lit ? 'rgba(255,220,150,0.35)' : 'rgba(200,210,220,0.16)';
        ctx.fillRect(x, y, w, blindH);
      }

      // Riflesso diagonale sul vetro
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 2);
      ctx.clip();
      ctx.fillStyle = lit ? 'rgba(255,255,255,0.14)' : 'rgba(220,240,255,0.16)';
      ctx.beginPath();
      ctx.moveTo(x + w * 0.12, y);
      ctx.lineTo(x + w * 0.42, y);
      ctx.lineTo(x + w * 0.08, y + h);
      ctx.lineTo(x - w * 0.15, y + h);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Infissi con spessore (cornice interna + montante verticale + traverso orizzontale)
      ctx.strokeStyle = 'rgba(26,30,36,0.58)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = 'rgba(20,24,30,0.56)';
      ctx.fillRect(x + w / 2 - 1.3, y, 2.6, h);
      ctx.fillRect(x, y + h * 0.56, w, 2.2);

      // Davanzale inferiore sporgente + ombra portata sotto
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(x - 3, y + h + 3.5, w + 6, 4.5);
      ctx.fillStyle = 'rgba(245,244,238,0.68)';
      ctx.fillRect(x - 3, y + h, w + 6, 3.8);
    }
  });

  return finishShared(key, c);
}

/**
 * Nighttime facade emissive map matching makeFacadeTexture 1:1.
 * Draws ONLY warm-lit windows (#ffdfa8 -> #ffd089) over pure #000000 background (SRGBColorSpace).
 */
export function makeFacadeEmissiveMap(
  base: string,
  cols: number,
  rows: number,
  litRatio = 0.3
): THREE.CanvasTexture {
  const { cBucket, rBucket, litBucket } = facadeBucketsAndSeed(base, cols, rows, litRatio);
  const key = `facade_emissive_v1_${base}_${cBucket}x${rBucket}_${litBucket}`;
  const cached = sharedTextureCache.get(key);
  if (cached) return cached;

  const layout = buildFacadeLayout(base, cols, rows, litRatio);
  const { W, H, windows } = layout;

  const c = getOrBuildCanvas(key, W, H, (ctx) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);

    for (const win of windows) {
      if (!win.lit) continue;
      const { x, y, w, h, hasBlind, blindFrac } = win;

      const wGrad = ctx.createLinearGradient(x, y, x, y + h);
      wGrad.addColorStop(0, '#ffdfa8');
      wGrad.addColorStop(1, '#ffd089');
      ctx.fillStyle = wGrad;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 2);
      ctx.fill();

      if (hasBlind) {
        ctx.fillStyle = 'rgba(0,0,0,0.24)';
        ctx.fillRect(x, y, w, h * blindFrac);
      }

      // Keep window mullions dark so only the glass panes emit
      ctx.fillStyle = 'rgba(0,0,0,0.84)';
      ctx.fillRect(x + w / 2 - 1.3, y, 2.6, h);
      ctx.fillRect(x, y + h * 0.56, w, 2.2);
    }
  });

  return finishShared(key, c);
}

/**
 * Facade PBR roughness map (NoColorSpace) aligned 1:1 with makeFacadeTexture:
 * matte plaster (0.88–0.94), semi-rough stone cornices/sills (0.72), shutters (0.60), glossy glass (0.14–0.20).
 */
export function makeFacadeRoughnessMap(
  base: string,
  cols: number,
  rows: number,
  litRatio = 0.3
): THREE.CanvasTexture {
  const { cBucket, rBucket, litBucket, seed } = facadeBucketsAndSeed(base, cols, rows, litRatio);
  const key = `facade_roughness_v1_${base}_${cBucket}x${rBucket}_${litBucket}`;
  const cached = sharedTextureCache.get(key);
  if (cached) return cached;

  const layout = buildFacadeLayout(base, cols, rows, litRatio);
  const { W, H, mx, my, windows } = layout;

  const c = getOrBuildCanvas(key, W, H, (ctx) => {
    const rand = mulberry32(seed ^ 0x3b9aca07);

    // Matte plaster (0.88 - 0.94 => 225 - 240)
    ctx.fillStyle = 'rgb(232,232,232)';
    ctx.fillRect(0, 0, W, H);

    for (let i = 0; i < 2400; i++) {
      const x = rand() * W;
      const y = rand() * H;
      const v = rand() < 0.5 ? 225 : 240;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }

    // Ground bugnato stone trim slightly smoother than plaster
    const groundY = (rBucket - 1) * my;
    ctx.fillStyle = 'rgb(204,204,204)';
    ctx.fillRect(0, groundY, W, my);

    // Stone marcapiano cornices (0.72 => ~184)
    for (let j = 0; j < rBucket; j++) {
      const ly = j * my;
      ctx.fillStyle = 'rgb(184,184,184)';
      ctx.fillRect(0, ly, W, 5.5);
    }

    for (const win of windows) {
      const { x, y, w, h, hasBlind, blindFrac, hasShutters, shutterOpen } = win;

      // Painted/wood shutters (0.60 => ~154)
      if (hasShutters && shutterOpen) {
        const sw = Math.min(mx * 0.14, w * 0.24);
        for (const sx of [x - sw - 3, x + w + 3]) {
          ctx.fillStyle = 'rgb(154,154,154)';
          ctx.fillRect(sx, y, sw, h);
        }
      }

      // Stone/plaster imbotte border
      ctx.fillStyle = 'rgb(208,208,208)';
      ctx.beginPath();
      ctx.roundRect(x - 2.5, y - 2.5, w + 5, h + 5, 3);
      ctx.fill();

      // Glossy reflective window glass (0.14 - 0.20 => 36 - 51)
      const gVal = Math.round(36 + rand() * 15);
      ctx.fillStyle = `rgb(${gVal},${gVal},${gVal})`;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 2);
      ctx.fill();

      // Partial interior blind diffuses glass response slightly
      if (hasBlind) {
        ctx.fillStyle = 'rgb(108,108,108)';
        ctx.fillRect(x, y, w, h * blindFrac);
      }

      // Window frame & mullions (painted metal/wood ~0.52 => 132)
      ctx.strokeStyle = 'rgb(132,132,132)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = 'rgb(132,132,132)';
      ctx.fillRect(x + w / 2 - 1.3, y, 2.6, h);
      ctx.fillRect(x, y + h * 0.56, w, 2.2);

      // Stone window sill (0.72 => 184)
      ctx.fillStyle = 'rgb(184,184,184)';
      ctx.fillRect(x - 3, y + h, w + 6, 3.8);
    }
  });

  return finishDataShared(key, c, false);
}

function getFacadeBumpCanvas(base: string, cols: number, rows: number, litRatio: number): HTMLCanvasElement {
  const { cBucket, rBucket, litBucket, seed } = facadeBucketsAndSeed(base, cols, rows, litRatio);
  const key = `facade_bump_v1_${base}_${cBucket}x${rBucket}_${litBucket}`;
  const layout = buildFacadeLayout(base, cols, rows, litRatio);
  const { W, H, mx, my, windows } = layout;

  return getOrBuildCanvas(key, W, H, (ctx) => {
    const rand = mulberry32(seed ^ 0x47c9b11d);

    // Base plaster elevation
    ctx.fillStyle = 'rgb(154,154,154)';
    ctx.fillRect(0, 0, W, H);

    // Ground-floor bugnato stone rustication
    const groundY = (rBucket - 1) * my;
    ctx.fillStyle = 'rgb(174,174,174)';
    ctx.fillRect(0, groundY, W, my);
    ctx.strokeStyle = 'rgb(112,112,112)';
    ctx.lineWidth = 2;
    for (let by = groundY + 18; by < H; by += 22) {
      ctx.beginPath();
      ctx.moveTo(0, by);
      ctx.lineTo(W, by);
      ctx.stroke();
    }

    // Stucco micro-grain
    for (let i = 0; i < 2400; i++) {
      const x = rand() * W;
      const y = rand() * H;
      ctx.fillStyle = rand() < 0.5 ? 'rgba(136,136,136,0.35)' : 'rgba(176,176,176,0.35)';
      ctx.fillRect(x, y, 2, 2);
    }

    // Protruding marcapiano stone cornices
    for (let j = 0; j < rBucket; j++) {
      const ly = j * my;
      ctx.fillStyle = 'rgb(232,232,232)';
      ctx.fillRect(0, ly, W, 5.5);
      ctx.fillStyle = 'rgb(118,118,118)';
      ctx.fillRect(0, ly + 5.5, W, 2.5);
    }

    for (const win of windows) {
      const { x, y, w, h, hasShutters, shutterOpen } = win;

      // Louvered shutters proud of wall
      if (hasShutters && shutterOpen) {
        const sw = Math.min(mx * 0.14, w * 0.24);
        for (const sx of [x - sw - 3, x + w + 3]) {
          ctx.fillStyle = 'rgb(172,172,172)';
          ctx.fillRect(sx, y, sw, h);
          ctx.fillStyle = 'rgb(134,134,134)';
          for (let ly = y + 4; ly < y + h - 3; ly += 5) {
            ctx.fillRect(sx + 2, ly, sw - 4, 1.5);
          }
        }
      }

      // Recessed window imbotte reveal
      ctx.fillStyle = 'rgb(92,92,92)';
      ctx.beginPath();
      ctx.roundRect(x - 2.5, y - 2.5, w + 5, h + 5, 3);
      ctx.fill();

      // Deeply recessed glass plane
      ctx.fillStyle = 'rgb(44,44,44)';
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 2);
      ctx.fill();

      // Window mullions slightly forward of glass
      ctx.strokeStyle = 'rgb(104,104,104)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = 'rgb(104,104,104)';
      ctx.fillRect(x + w / 2 - 1.3, y, 2.6, h);
      ctx.fillRect(x, y + h * 0.56, w, 2.2);

      // Protruding stone window sill + recessed undercut
      ctx.fillStyle = 'rgb(108,108,108)';
      ctx.fillRect(x - 3, y + h + 3.5, w + 6, 4);
      ctx.fillStyle = 'rgb(238,238,238)';
      ctx.fillRect(x - 3, y + h, w + 6, 3.8);
    }
  });
}

/** Facade bump map (NoColorSpace): recessed window openings & protruding sills/cornices/bugnato. */
export function makeFacadeBumpMap(
  base: string,
  cols: number,
  rows: number,
  litRatio = 0.3
): THREE.CanvasTexture {
  const { cBucket, rBucket, litBucket } = facadeBucketsAndSeed(base, cols, rows, litRatio);
  const key = `facade_bump_v1_${base}_${cBucket}x${rBucket}_${litBucket}`;
  const c = getFacadeBumpCanvas(base, cols, rows, litRatio);
  return finishDataShared(key, c, false);
}

/** Facade tangent-space normal map (NoColorSpace) derived via Sobel from facade height map. */
export function makeFacadeNormalMap(
  base: string,
  cols: number,
  rows: number,
  litRatio = 0.3
): THREE.CanvasTexture {
  const { cBucket, rBucket, litBucket } = facadeBucketsAndSeed(base, cols, rows, litRatio);
  const key = `facade_normal_v1_${base}_${cBucket}x${rBucket}_${litBucket}`;
  const heightCanvas = getFacadeBumpCanvas(base, cols, rows, litRatio);
  return finishNormalFromHeightKey(key, heightCanvas, 2.4, false, false);
}

/** Smoke sprite: multi-lobe volumetric puff */
export function makeSmokeTexture(): THREE.CanvasTexture {
  const c = getOrBuildCanvas('smoke_v2', 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    ctx.clearRect(0, 0, w, h);

    const puffs = [
      { x: cx, y: cy, r: 96, a: 0.72 },
      { x: cx - 32, y: cy - 18, r: 68, a: 0.45 },
      { x: cx + 34, y: cy - 12, r: 64, a: 0.42 },
      { x: cx - 18, y: cy + 30, r: 66, a: 0.42 },
      { x: cx + 24, y: cy + 26, r: 60, a: 0.38 },
      { x: cx, y: cy - 34, r: 58, a: 0.36 },
    ];

    for (const p of puffs) {
      const g = ctx.createRadialGradient(p.x, p.y, p.r * 0.08, p.x, p.y, p.r);
      g.addColorStop(0, `rgba(255,255,255,${p.a})`);
      g.addColorStop(0.55, `rgba(245,248,252,${p.a * 0.42})`);
      g.addColorStop(1, 'rgba(240,244,248,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  return finishShared('smoke_v2', c);
}

/** Skid mark streak with rubber tread grooves & feathered ends */
export function makeSkidTexture(): THREE.CanvasTexture {
  const c = getOrBuildCanvas('skid_v2', 64, 128, (ctx, w, h) => {
    const rand = mulberry32(707);
    ctx.clearRect(0, 0, w, h);

    // 3 costole di gomma parallele (scanalature battistrada)
    const ribs = [
      { x: 10, rw: 12 },
      { x: 26, rw: 12 },
      { x: 42, rw: 12 },
    ];

    for (const rib of ribs) {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(14,14,17,0)');
      g.addColorStop(0.18, 'rgba(14,14,17,0.78)');
      g.addColorStop(0.82, 'rgba(14,14,17,0.78)');
      g.addColorStop(1, 'rgba(14,14,17,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(rib.x, 0, rib.rw, h, 4);
      ctx.fill();
    }

    // Grana ruvida della gomma sull'asfalto
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 320; i++) {
      ctx.fillStyle = `rgba(0,0,0,${0.12 + rand() * 0.25})`;
      ctx.fillRect(8 + rand() * (w - 16), rand() * h, 1.8, 2.5);
    }
    ctx.restore();
  });
  return finishShared('skid_v2', c);
}

function isTerracottaRoofBase(base: string): boolean {
  const low = base.trim().toLowerCase();
  if (low.includes('terracotta') || low.includes('coppi')) return true;
  if (low.startsWith('#') && low.length === 7) {
    const r = parseInt(low.slice(1, 3), 16);
    const b = parseInt(low.slice(5, 7), 16);
    if (!Number.isNaN(r) && !Number.isNaN(b) && r - b > 30) return true;
  }
  return false;
}

/** Rooftop texture: tar-and-gravel membrane with welded seams & weathering */
export function makeRoofTexture(base: string): THREE.CanvasTexture {
  const key = `roof_v1_${base}`;
  const cached = sharedTextureCache.get(key);
  if (cached) return cached;

  const c = getOrBuildCanvas(key, 256, 256, (ctx, w, h) => {
    const rand = mulberry32(808 + base.length * 31);

    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    // Pannelli guaina leggermente alternati
    for (let i = 0; i < w; i += 32) {
      for (let j = 0; j < h; j += 32) {
        if ((i + j) % 64 === 0) {
          ctx.fillStyle = 'rgba(0,0,0,0.05)';
          ctx.fillRect(i, j, 32, 32);
        }
      }
    }

    // Chiazze leggere di umidità / usura (seamless)
    for (let i = 0; i < 8; i++) {
      drawWrappedBlob(
        ctx,
        w,
        h,
        rand() * w,
        rand() * h,
        24 + rand() * 36,
        'rgba(0,0,0,0.08)',
        'rgba(0,0,0,0)'
      );
    }

    // Ghiaietta fine del tetto
    for (let i = 0; i < 1000; i++) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.fillStyle = rand() < 0.5 ? 'rgba(0,0,0,0.11)' : 'rgba(255,255,255,0.09)';
      ctx.fillRect(x, y, 1.5, 1.5);
    }

    // Giunzioni saldate dei rotoli impermeabili
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= w; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(w, i);
      ctx.stroke();
    }
  });

  return finishShared(key, c, true);
}

/**
 * Roof roughness map (NoColorSpace): supports Sicilian terracotta coppi tiles and modern gravel/bituminous terraces.
 */
export function makeRoofRoughnessMap(base = '#8a7f74'): THREE.CanvasTexture {
  const terracotta = isTerracottaRoofBase(base);
  const key = terracotta ? 'roof_roughness_v1_terracotta' : 'roof_roughness_v1_flat';
  const cached = sharedTextureCache.get(key);
  if (cached) return cached;

  const c = getOrBuildCanvas(key, 256, 256, (ctx, w, h) => {
    const rand = mulberry32(terracotta ? 1809 : 1810);
    if (terracotta) {
      ctx.fillStyle = 'rgb(212,212,212)';
      ctx.fillRect(0, 0, w, h);

      const tileW = 16;
      const tileH = 24;
      for (let x = 0; x < w; x += tileW) {
        for (let y = 0; y < h; y += tileH) {
          const d = Math.floor(rand() * 20) - 10;
          const grad = ctx.createLinearGradient(x, y, x + tileW, y);
          grad.addColorStop(0, `rgb(${216 + d},${216 + d},${216 + d})`);
          grad.addColorStop(0.5, `rgb(${182 + d},${182 + d},${182 + d})`);
          grad.addColorStop(1, `rgb(${218 + d},${218 + d},${218 + d})`);
          ctx.fillStyle = grad;
          ctx.fillRect(x, y, tileW - 1, tileH - 1);

          // Rough weathered overlap groove
          ctx.fillStyle = 'rgb(242,242,242)';
          ctx.fillRect(x, y + tileH - 3, tileW, 3);
        }
      }
    } else {
      // Bituminous gravel terrace
      ctx.fillStyle = 'rgb(218,218,218)';
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 8; i++) {
        drawWrappedBlob(
          ctx,
          w,
          h,
          rand() * w,
          rand() * h,
          24 + rand() * 36,
          'rgba(132,132,132,0.45)',
          'rgba(132,132,132,0)'
        );
      }

      // Fine matte roof gravel
      for (let i = 0; i < 1400; i++) {
        const x = rand() * w;
        const y = rand() * h;
        ctx.fillStyle = rand() < 0.4 ? 'rgba(170,170,170,0.35)' : 'rgba(244,244,244,0.36)';
        ctx.fillRect(x, y, 1.6, 1.6);
      }

      // Welded bituminous membrane seams (smoother tar)
      ctx.strokeStyle = 'rgb(142,142,142)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= w; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(w, i);
        ctx.stroke();
      }
    }
  });

  return finishDataShared(key, c, true);
}

function getRoofBumpCanvas(base = '#8a7f74'): HTMLCanvasElement {
  const terracotta = isTerracottaRoofBase(base);
  const key = terracotta ? 'roof_bump_v1_terracotta' : 'roof_bump_v1_flat';

  return getOrBuildCanvas(key, 256, 256, (ctx, w, h) => {
    const rand = mulberry32(terracotta ? 1811 : 1812);
    if (terracotta) {
      ctx.fillStyle = 'rgb(90,90,90)';
      ctx.fillRect(0, 0, w, h);

      const tileW = 16;
      const tileH = 24;
      for (let x = 0; x < w; x += tileW) {
        for (let y = 0; y < h; y += tileH) {
          const d = Math.floor(rand() * 18) - 9;
          const grad = ctx.createLinearGradient(x, y, x + tileW, y);
          grad.addColorStop(0, `rgb(${78 + d},${78 + d},${78 + d})`);
          grad.addColorStop(0.5, `rgb(${224 + d},${224 + d},${224 + d})`);
          grad.addColorStop(1, `rgb(${74 + d},${74 + d},${74 + d})`);
          ctx.fillStyle = grad;
          ctx.fillRect(x, y, tileW - 1, tileH - 1);

          ctx.fillStyle = 'rgb(44,44,44)';
          ctx.fillRect(x, y + tileH - 3, tileW, 3);
        }
      }
    } else {
      ctx.fillStyle = 'rgb(132,132,132)';
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < w; i += 32) {
        for (let j = 0; j < h; j += 32) {
          if ((i + j) % 64 === 0) {
            ctx.fillStyle = 'rgb(122,122,122)';
            ctx.fillRect(i, j, 32, 32);
          }
        }
      }

      for (let i = 0; i < 1400; i++) {
        const x = rand() * w;
        const y = rand() * h;
        ctx.fillStyle = rand() < 0.45 ? 'rgba(72,72,72,0.34)' : 'rgba(208,208,208,0.34)';
        ctx.fillRect(x, y, 1.6, 1.6);
      }

      // Welded overlap ridges
      ctx.strokeStyle = 'rgb(168,168,168)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= w; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(w, i);
        ctx.stroke();
      }
    }
  });
}

/**
 * Roof bump map (NoColorSpace): Sicilian coppi tiles or modern gravel/bituminous terrace membrane.
 */
export function makeRoofBumpMap(base = '#8a7f74'): THREE.CanvasTexture {
  const terracotta = isTerracottaRoofBase(base);
  const key = terracotta ? 'roof_bump_v1_terracotta' : 'roof_bump_v1_flat';
  const c = getRoofBumpCanvas(base);
  return finishDataShared(key, c, true);
}

/** Roof tangent-space normal map (NoColorSpace) derived via Sobel from roof height canvas. */
export function makeRoofNormalMap(base = '#8a7f74'): THREE.CanvasTexture {
  const terracotta = isTerracottaRoofBase(base);
  const key = terracotta ? 'roof_normal_v1_terracotta' : 'roof_normal_v1_flat';
  return finishNormalFromHeightKey(key, getRoofBumpCanvas(base), 2.2, true, true);
}

// ============================================================================
// TEXTURE DEDICATE AL DUOMO DI CATANIA (CATTEDRALE DI SANT'AGATA)
// ============================================================================

/** Marmo bianco di Carrara / pietra calcarea chiara di Siracusa con conci e venature */
export function makeCathedralMarbleTexture(): THREE.CanvasTexture {
  const c = getOrBuildCanvas('cathedral_marble_v1', 512, 512, (ctx, w, h) => {
    const rand = mulberry32(911);
    ctx.fillStyle = '#e9e2d4';
    ctx.fillRect(0, 0, w, h);

    // Conci isodomi sfalsati con leggere variazioni cromatiche
    const rowH = 64;
    const colW = 128;
    for (let row = 0; row < h / rowH; row++) {
      const offset = (row % 2) * (colW / 2);
      for (let col = -1; col <= w / colW; col++) {
        const x = col * colW + offset;
        const y = row * rowH;
        const d = Math.floor(rand() * 14) - 7;
        ctx.fillStyle = `rgb(${236 + d},${229 + d},${215 + d})`;
        ctx.fillRect(x + 1, y + 1, colW - 2, rowH - 2);
      }
    }

    // Venature morbide del marmo di Carrara
    ctx.strokeStyle = 'rgba(145,140,132,0.16)';
    ctx.lineWidth = 1.6;
    for (let v = 0; v < 22; v++) {
      let vx = rand() * w;
      let vy = rand() * h;
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      for (let s = 0; s < 14; s++) {
        vx += 18 + (rand() - 0.3) * 20;
        vy += (rand() - 0.5) * 18;
        ctx.lineTo(vx, vy);
      }
      ctx.stroke();
    }

    // Patina calda e micro-porosità
    for (let i = 0; i < 10; i++) {
      drawWrappedBlob(
        ctx,
        w,
        h,
        rand() * w,
        rand() * h,
        45 + rand() * 70,
        'rgba(165,148,120,0.08)',
        'rgba(165,148,120,0)'
      );
    }

    // Fughe sottili tra i conci
    ctx.strokeStyle = 'rgba(130,122,108,0.34)';
    ctx.lineWidth = 1.5;
    for (let row = 0; row <= h / rowH; row++) {
      const y = row * rowH;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      const offset = (row % 2) * (colW / 2);
      for (let col = 0; col <= w / colW + 1; col++) {
        const x = col * colW + offset;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rowH);
        ctx.stroke();
      }
    }
  });
  return finish(c, true);
}

/** Pietra lavica dell'Etna a conci squadrati (per basamenti, basolato, absidi normanne e inserti) */
export function makeLavaStoneTexture(): THREE.CanvasTexture {
  const c = getOrBuildCanvas('lava_stone_v1', 512, 512, (ctx, w, h) => {
    const rand = mulberry32(922);
    ctx.fillStyle = '#33363c';
    ctx.fillRect(0, 0, w, h);

    const rowH = 56;
    const colW = 112;
    for (let row = 0; row < h / rowH + 1; row++) {
      const offset = (row % 2) * (colW / 2);
      for (let col = -1; col <= w / colW + 1; col++) {
        const x = col * colW + offset;
        const y = row * rowH;
        const d = Math.floor(rand() * 22) - 11;
        ctx.fillStyle = `rgb(${68 + d},${70 + d},${76 + d})`;
        ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);

        // Leggero smusso scalpellato sui bordi del blocco
        ctx.fillStyle = 'rgba(210,216,226,0.08)';
        ctx.fillRect(x + 2, y + 2, colW - 4, 2);
        ctx.fillRect(x + 2, y + 2, 2, rowH - 4);
        ctx.fillStyle = 'rgba(12,14,18,0.22)';
        ctx.fillRect(x + 2, y + rowH - 4, colW - 4, 2);
        ctx.fillRect(x + colW - 4, y + 2, 2, rowH - 4);
      }
    }

    // Porosità vulcanica della pietra lavica (vescicole scure e cristalli grigio-argento)
    for (let i = 0; i < 7200; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const v = rand();
      ctx.fillStyle =
        v < 0.62
          ? 'rgba(16,18,22,0.34)'
          : v < 0.9
            ? 'rgba(130,136,144,0.16)'
            : 'rgba(178,184,194,0.13)';
      ctx.fillRect(x, y, v < 0.25 ? 2.1 : 1.5, v < 0.25 ? 2.1 : 1.5);
    }

    // Fughe di malta scura vulcanica con leggero bordo chiaro
    ctx.strokeStyle = 'rgba(24,25,29,0.78)';
    ctx.lineWidth = 2.6;
    for (let row = 0; row <= h / rowH + 1; row++) {
      const y = row * rowH;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      const offset = (row % 2) * (colW / 2);
      for (let col = 0; col <= w / colW + 1; col++) {
        const x = col * colW + offset;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rowH);
        ctx.stroke();
      }
    }
  });
  return finish(c, true);
}

/** Portone ligneo monumentale di Sant'Agata con formelle scolpite e borchie in bronzo */
export function makeCathedralPortalTexture(): THREE.CanvasTexture {
  const c = getOrBuildCanvas('cathedral_portal_v1', 256, 512, (ctx, w, h) => {
    const rand = mulberry32(933);
    // Legno scuro stagionato
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#4f3624');
    g.addColorStop(0.5, '#422c1d');
    g.addColorStop(1, '#312015');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Venature legno
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = rand() < 0.5 ? 'rgba(0,0,0,0.09)' : 'rgba(140,98,66,0.08)';
      ctx.fillRect(rand() * w, rand() * h, 1.5, 18 + rand() * 32);
    }

    // Due ante con 4x4 formelle scolpite per anta (32 formelle totali)
    const cols = 4;
    const rows = 8;
    const padX = 16;
    const padY = 20;
    const cw = (w - padX * 2) / cols;
    const ch = (h - padY * 2) / rows;

    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const px = padX + col * cw + 5;
        const py = padY + r * ch + 5;
        const pw = cw - 10;
        const ph = ch - 10;

        ctx.fillStyle = '#2d1c11';
        ctx.fillRect(px - 2, py - 2, pw + 4, ph + 4);
        ctx.fillStyle = '#5c3f2a';
        ctx.fillRect(px, py, pw, ph);
        ctx.strokeStyle = 'rgba(210,175,115,0.28)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 3, py + 3, pw - 6, ph - 6);

        // Rilievo centrale stilizzato
        ctx.fillStyle = 'rgba(180,136,88,0.26)';
        ctx.beginPath();
        ctx.arc(px + pw / 2, py + ph / 2, Math.min(pw, ph) * 0.24, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Battuta centrale tra le due ante + borchie in bronzo
    ctx.fillStyle = '#24160d';
    ctx.fillRect(w / 2 - 4, 0, 8, h);
    ctx.fillStyle = '#b8944f';
    for (let y = 34; y < h - 20; y += 56) {
      ctx.beginPath();
      ctx.arc(w / 2, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  return finishShared('cathedral_portal_v1', c, false);
}

/** Coppi siciliani in terracotta per i tetti delle navate e del transetto */
export function makeTerracottaRoofTexture(): THREE.CanvasTexture {
  const c = getOrBuildCanvas('terracotta_roof_v1', 256, 256, (ctx, w, h) => {
    const rand = mulberry32(944);
    ctx.fillStyle = '#a85e3c';
    ctx.fillRect(0, 0, w, h);

    const tileW = 16;
    const tileH = 24;
    for (let x = 0; x < w; x += tileW) {
      for (let y = 0; y < h; y += tileH) {
        const d = Math.floor(rand() * 24) - 12;
        const grad = ctx.createLinearGradient(x, y, x + tileW, y);
        grad.addColorStop(0, `rgb(${135 + d},${72 + d},${46 + d})`);
        grad.addColorStop(0.5, `rgb(${182 + d},${106 + d},${70 + d})`);
        grad.addColorStop(1, `rgb(${120 + d},${62 + d},${40 + d})`);
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, tileW - 1, tileH - 1);

        // Ombra inferiore del coppo
        ctx.fillStyle = 'rgba(38,18,10,0.34)';
        ctx.fillRect(x, y + tileH - 3, tileW, 3);
      }
    }
  });
  return finishShared('terracotta_roof_v1', c, true);
}

// ============================================================================
// PBR DATA MAPS (Linear / NoColorSpace) & NIGHT STREETLAMP LIGHT-POOL DECAL
// ============================================================================

/** Seamless 512x512 patchy asphalt roughness map (smooth puddle patches + rough aggregate grain). */
export function makeAsphaltRoughnessMap(): THREE.CanvasTexture {
  const key = 'asphalt_roughness_v1';
  const cached = sharedTextureCache.get(key);
  if (cached) return cached;

  const c = getOrBuildCanvas(key, 512, 512, (ctx, w, h) => {
    const rand = mulberry32(1101);
    ctx.fillStyle = 'rgb(218,218,218)';
    ctx.fillRect(0, 0, w, h);

    // Smooth dark puddle/tar-wear patches & rough bright aggregate patches (seamless)
    for (let i = 0; i < 24; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 34 + rand() * 72;
      const smoothPatch = i < 15;
      drawWrappedBlob(
        ctx,
        w,
        h,
        x,
        y,
        r,
        smoothPatch ? 'rgba(98,98,98,0.52)' : 'rgba(248,248,248,0.32)',
        smoothPatch ? 'rgba(98,98,98,0)' : 'rgba(248,248,248,0)'
      );
    }

    // Subtle longitudinal tire-polished wear strips
    for (const lx of [w * 0.24, w * 0.74]) {
      const g = ctx.createLinearGradient(lx - 22, 0, lx + 22, 0);
      g.addColorStop(0, 'rgba(128,128,128,0)');
      g.addColorStop(0.5, 'rgba(128,128,128,0.32)');
      g.addColorStop(1, 'rgba(128,128,128,0)');
      ctx.fillStyle = g;
      ctx.fillRect(lx - 22, 0, 44, h);
    }

    // Fine aggregate grain via direct typed-array pass (replaces ~24k ctx.fillRect calls)
    const rImg = ctx.getImageData(0, 0, w, h);
    const rd = rImg.data;
    const count = Math.floor((w * h) / 11);
    for (let i = 0; i < count; i++) {
      const px = (rand() * w) | 0;
      const py = (rand() * h) | 0;
      const v = rand();
      const span = v > 0.92 ? 2 : 1;
      const tv = v < 0.38 ? 128 : 246;
      const a = v < 0.38 ? 0.26 : 0.28;
      const invA = 1 - a;
      for (let dy = 0; dy < span; dy++) {
        const yy = py + dy;
        if (yy >= h) break;
        for (let dx = 0; dx < span; dx++) {
          const xx = px + dx;
          if (xx >= w) break;
          const idx = (yy * w + xx) * 4;
          const nv = (rd[idx] * invA + tv * a) | 0;
          rd[idx] = nv;
          rd[idx + 1] = nv;
          rd[idx + 2] = nv;
        }
      }
    }
    ctx.putImageData(rImg, 0, 0);

    // Sealed tar micro-cracks (smooth glossy tar)
    ctx.strokeStyle = 'rgba(102,102,102,0.42)';
    ctx.lineWidth = 1.2;
    for (let k = 0; k < 3; k++) {
      let cx = rand() * w;
      let cy = rand() * h;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 9; s++) {
        cx += (rand() - 0.5) * 26;
        cy += (rand() - 0.5) * 26;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  });
  return finishDataShared(key, c, true);
}

function getAsphaltBumpCanvas(): HTMLCanvasElement {
  return getOrBuildCanvas('asphalt_bump_v1', 512, 512, (ctx, w, h) => {
    const rand = mulberry32(1102);
    ctx.fillStyle = 'rgb(128,128,128)';
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 18; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 36 + rand() * 75;
      const low = rand() < 0.55;
      drawWrappedBlob(
        ctx,
        w,
        h,
        x,
        y,
        r,
        low ? 'rgba(98,98,98,0.2)' : 'rgba(158,158,158,0.18)',
        low ? 'rgba(98,98,98,0)' : 'rgba(158,158,158,0)'
      );
    }

    const bImg = ctx.getImageData(0, 0, w, h);
    const bd = bImg.data;
    const count = Math.floor((w * h) / 10);
    for (let i = 0; i < count; i++) {
      const px = (rand() * w) | 0;
      const py = (rand() * h) | 0;
      const v = rand();
      const span = v > 0.93 ? 2 : 1;
      const tv = v < 0.45 ? 58 : v < 0.88 ? 176 : 220;
      const a = v < 0.45 ? 0.3 : v < 0.88 ? 0.26 : 0.34;
      const invA = 1 - a;
      for (let dy = 0; dy < span; dy++) {
        const yy = py + dy;
        if (yy >= h) break;
        for (let dx = 0; dx < span; dx++) {
          const xx = px + dx;
          if (xx >= w) break;
          const idx = (yy * w + xx) * 4;
          const nv = (bd[idx] * invA + tv * a) | 0;
          bd[idx] = nv;
          bd[idx + 1] = nv;
          bd[idx + 2] = nv;
        }
      }
    }
    ctx.putImageData(bImg, 0, 0);

    ctx.strokeStyle = 'rgba(34,34,34,0.48)';
    ctx.lineWidth = 1.1;
    for (let k = 0; k < 3; k++) {
      let cx = rand() * w;
      let cy = rand() * h;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 10; s++) {
        cx += (rand() - 0.5) * 28;
        cy += (rand() - 0.5) * 28;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  });
}

/** Seamless 512x512 asphalt bump map matching aggregate grain & micro-cracks (NoColorSpace). */
export function makeAsphaltBumpMap(): THREE.CanvasTexture {
  const key = 'asphalt_bump_v1';
  const cached = sharedTextureCache.get(key);
  if (cached) return cached;
  return finishDataShared(key, getAsphaltBumpCanvas(), true);
}

/** Seamless 512x512 asphalt tangent-space normal map derived via Sobel (NoColorSpace). */
export function makeAsphaltNormalMap(): THREE.CanvasTexture {
  return finishNormalFromHeightKey('asphalt_normal_v1', getAsphaltBumpCanvas(), 2.0, true, true);
}

function getSidewalkBumpCanvas(): HTMLCanvasElement {
  return getOrBuildCanvas('sidewalk_bump_v1', 512, 512, (ctx, w, h) => {
    const rand = mulberry32(1103);
    ctx.fillStyle = 'rgb(48,48,48)';
    ctx.fillRect(0, 0, w, h);

    const tile = 128;
    for (let i = 0; i < w; i += tile) {
      for (let j = 0; j < h; j += tile) {
        const d = Math.floor(rand() * 16) - 8;
        const v = 194 + d;
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(i + 3, j + 3, tile - 6, tile - 6);

        // Beveled rim
        ctx.strokeStyle = 'rgb(154,154,154)';
        ctx.lineWidth = 2;
        ctx.strokeRect(i + 4, j + 4, tile - 8, tile - 8);

        // Edge curb weathering chips
        for (let e = 0; e < 7; e++) {
          const ex = i + 4 + rand() * (tile - 12);
          ctx.fillStyle = 'rgb(118,118,118)';
          ctx.fillRect(ex, j + 3, 3 + rand() * 5, 1.5);
          ctx.fillRect(ex, j + tile - 5, 3 + rand() * 5, 1.5);
        }

        // Central decorative joint recess
        ctx.fillStyle = 'rgb(84,84,84)';
        ctx.fillRect(i + tile / 2 - 2, j + tile / 2 - 2, 4, 4);
      }
    }

    for (let k = 0; k < 5500; k++) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.fillStyle = rand() < 0.55 ? 'rgba(92,92,92,0.22)' : 'rgba(232,232,232,0.2)';
      ctx.fillRect(x, y, 1.6, 1.6);
    }

    ctx.strokeStyle = 'rgb(40,40,40)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= w; i += tile) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(w, i);
      ctx.stroke();
    }
  });
}

/** Seamless 512x512 sidewalk tile bump map matching makeSidewalkTexture joints & bevels (NoColorSpace). */
export function makeSidewalkBumpMap(): THREE.CanvasTexture {
  const key = 'sidewalk_bump_v1';
  const cached = sharedTextureCache.get(key);
  if (cached) return cached;
  return finishDataShared(key, getSidewalkBumpCanvas(), true);
}

/** Seamless 512x512 sidewalk roughness map: foot-worn slab centers vs rough joints (NoColorSpace). */
export function makeSidewalkRoughnessMap(): THREE.CanvasTexture {
  const key = 'sidewalk_roughness_v1';
  const cached = sharedTextureCache.get(key);
  if (cached) return cached;

  const c = getOrBuildCanvas(key, 512, 512, (ctx, w, h) => {
    const rand = mulberry32(1113);
    ctx.fillStyle = 'rgb(238,238,238)';
    ctx.fillRect(0, 0, w, h);

    const tile = 128;
    for (let i = 0; i < w; i += tile) {
      for (let j = 0; j < h; j += tile) {
        const d = Math.floor(rand() * 18) - 9;
        const v = 182 + d;
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(i + 3, j + 3, tile - 6, tile - 6);

        // Slightly smoother worn slab center
        const g = ctx.createRadialGradient(
          i + tile / 2,
          j + tile / 2,
          6,
          i + tile / 2,
          j + tile / 2,
          tile * 0.45
        );
        g.addColorStop(0, 'rgba(164,164,164,0.45)');
        g.addColorStop(1, 'rgba(164,164,164,0)');
        ctx.fillStyle = g;
        ctx.fillRect(i + 3, j + 3, tile - 6, tile - 6);
      }
    }

    for (let k = 0; k < 4500; k++) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.fillStyle = rand() < 0.5 ? 'rgba(155,155,155,0.22)' : 'rgba(225,225,225,0.22)';
      ctx.fillRect(x, y, 1.6, 1.6);
    }

    ctx.strokeStyle = 'rgb(242,242,242)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= w; i += tile) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(w, i);
      ctx.stroke();
    }
  });
  return finishDataShared(key, c, true);
}

/** Seamless 512x512 sidewalk tangent-space normal map derived via Sobel (NoColorSpace). */
export function makeSidewalkNormalMap(): THREE.CanvasTexture {
  return finishNormalFromHeightKey('sidewalk_normal_v1', getSidewalkBumpCanvas(), 2.2, true, true);
}

function getPlazaBumpCanvas(): HTMLCanvasElement {
  return getOrBuildCanvas('plaza_bump_v1', 512, 512, (ctx, w, h) => {
    const rand = mulberry32(1104);
    ctx.fillStyle = 'rgb(52,52,52)';
    ctx.fillRect(0, 0, w, h);

    const tile = 128;
    for (let i = 0; i < w; i += tile) {
      for (let j = 0; j < h; j += tile) {
        const d = Math.floor(rand() * 14) - 7;
        const v = 204 + d;
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(i + 3, j + 3, tile - 6, tile - 6);

        // Carved inner border groove
        ctx.strokeStyle = 'rgb(120,120,120)';
        ctx.lineWidth = 2;
        ctx.strokeRect(i + 12, j + 12, tile - 24, tile - 24);
      }
    }

    // Travertine pores
    for (let i = 0; i < 4200; i++) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.fillStyle = rand() < 0.65 ? 'rgba(84,84,84,0.28)' : 'rgba(232,232,232,0.16)';
      ctx.fillRect(x, y, 2.2, 1.4);
    }

    ctx.strokeStyle = 'rgb(46,46,46)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i <= w; i += tile) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(w, i);
      ctx.stroke();
    }
  });
}

/** Seamless 512x512 travertine plaza bump map matching makePlazaTexture (NoColorSpace). */
export function makePlazaBumpMap(): THREE.CanvasTexture {
  const key = 'plaza_bump_v1';
  const cached = sharedTextureCache.get(key);
  if (cached) return cached;
  return finishDataShared(key, getPlazaBumpCanvas(), true);
}

/** Seamless 512x512 travertine plaza roughness map (NoColorSpace): honed slabs vs rough pores & joints. */
export function makePlazaRoughnessMap(): THREE.CanvasTexture {
  const key = 'plaza_roughness_v1';
  const cached = sharedTextureCache.get(key);
  if (cached) return cached;

  const c = getOrBuildCanvas(key, 512, 512, (ctx, w, h) => {
    const rand = mulberry32(1114);
    ctx.fillStyle = 'rgb(228,228,228)';
    ctx.fillRect(0, 0, w, h);

    const tile = 128;
    for (let i = 0; i < w; i += tile) {
      for (let j = 0; j < h; j += tile) {
        const d = Math.floor(rand() * 20) - 10;
        const v = 114 + d;
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(i + 3, j + 3, tile - 6, tile - 6);

        // Carved border groove (rougher)
        ctx.strokeStyle = 'rgb(214,214,214)';
        ctx.lineWidth = 2;
        ctx.strokeRect(i + 12, j + 12, tile - 24, tile - 24);
      }
    }

    // Travertine pores (matte pits)
    for (let i = 0; i < 4200; i++) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.fillStyle = rand() < 0.65 ? 'rgba(182,182,182,0.36)' : 'rgba(96,96,96,0.22)';
      ctx.fillRect(x, y, 2.2, 1.4);
    }

    ctx.strokeStyle = 'rgb(232,232,232)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i <= w; i += tile) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(w, i);
      ctx.stroke();
    }
  });
  return finishDataShared(key, c, true);
}

/** Seamless 512x512 travertine plaza tangent-space normal map derived via Sobel (NoColorSpace). */
export function makePlazaNormalMap(): THREE.CanvasTexture {
  return finishNormalFromHeightKey('plaza_normal_v1', getPlazaBumpCanvas(), 2.2, true, true);
}

function getLavaStoneBumpCanvas(): HTMLCanvasElement {
  return getOrBuildCanvas('lava_stone_bump_v1', 512, 512, (ctx, w, h) => {
    const rand = mulberry32(1105);
    ctx.fillStyle = 'rgb(52,52,52)';
    ctx.fillRect(0, 0, w, h);

    const rowH = 56;
    const colW = 112;
    for (let row = 0; row < h / rowH + 1; row++) {
      const offset = (row % 2) * (colW / 2);
      for (let col = -1; col <= w / colW + 1; col++) {
        const x = col * colW + offset;
        const y = row * rowH;
        const d = Math.floor(rand() * 24) - 12;
        const v = 188 + d;
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);

        // Chiseled block bevel
        ctx.strokeStyle = `rgb(${v - 34},${v - 34},${v - 34})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 3, y + 3, colW - 6, rowH - 6);
      }
    }

    // Volcanic vesicular pores
    for (let i = 0; i < 6800; i++) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.fillStyle = rand() < 0.65 ? 'rgba(34,34,34,0.46)' : 'rgba(222,222,222,0.22)';
      ctx.fillRect(x, y, 1.8, 1.8);
    }

    // Recessed mortar joints
    ctx.strokeStyle = 'rgb(48,48,48)';
    ctx.lineWidth = 2.6;
    for (let row = 0; row <= h / rowH + 1; row++) {
      const y = row * rowH;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      const offset = (row % 2) * (colW / 2);
      for (let col = 0; col <= w / colW + 1; col++) {
        const x = col * colW + offset;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rowH);
        ctx.stroke();
      }
    }
  });
}

/** Seamless 512x512 volcanic Etna basalt ashlar bump map (NoColorSpace). */
export function makeLavaStoneBumpMap(): THREE.CanvasTexture {
  const key = 'lava_stone_bump_v1';
  const cached = sharedTextureCache.get(key);
  if (cached) return cached;
  return finishDataShared(key, getLavaStoneBumpCanvas(), true);
}

/**
 * Seamless 512x512 volcanic Etna basalt roughness map (NoColorSpace):
 * worn polished basola centers (0.42–0.58), porous pits (0.80–0.88), rough mortar joints (0.95).
 */
export function makeLavaStoneRoughnessMap(): THREE.CanvasTexture {
  const key = 'lava_stone_roughness_v1';
  const cached = sharedTextureCache.get(key);
  if (cached) return cached;

  const c = getOrBuildCanvas(key, 512, 512, (ctx, w, h) => {
    const rand = mulberry32(1115);
    ctx.fillStyle = 'rgb(242,242,242)';
    ctx.fillRect(0, 0, w, h);

    const rowH = 56;
    const colW = 112;
    for (let row = 0; row < h / rowH + 1; row++) {
      const offset = (row % 2) * (colW / 2);
      for (let col = -1; col <= w / colW + 1; col++) {
        const x = col * colW + offset;
        const y = row * rowH;
        const d = Math.floor(rand() * 20) - 10;
        const baseV = 136 + d;
        ctx.fillStyle = `rgb(${baseV},${baseV},${baseV})`;
        ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);

        // Polished worn basola center (0.42–0.50 => ~107–128)
        const g = ctx.createRadialGradient(
          x + colW / 2,
          y + rowH / 2,
          4,
          x + colW / 2,
          y + rowH / 2,
          colW * 0.45
        );
        g.addColorStop(0, 'rgba(108,108,108,0.68)');
        g.addColorStop(1, 'rgba(108,108,108,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
      }
    }

    // Porous volcanic pits (rougher)
    for (let i = 0; i < 6200; i++) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.fillStyle = rand() < 0.68 ? 'rgba(216,216,216,0.44)' : 'rgba(116,116,116,0.22)';
      ctx.fillRect(x, y, 1.8, 1.8);
    }

    // Rough mortar joints (0.95 => 242)
    ctx.strokeStyle = 'rgb(242,242,242)';
    ctx.lineWidth = 2.6;
    for (let row = 0; row <= h / rowH + 1; row++) {
      const y = row * rowH;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      const offset = (row % 2) * (colW / 2);
      for (let col = 0; col <= w / colW + 1; col++) {
        const x = col * colW + offset;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rowH);
        ctx.stroke();
      }
    }
  });
  return finishDataShared(key, c, true);
}

/** Seamless 512x512 volcanic Etna basalt tangent-space normal map derived via Sobel (NoColorSpace). */
export function makeLavaStoneNormalMap(): THREE.CanvasTexture {
  return finishNormalFromHeightKey('lava_stone_normal_v1', getLavaStoneBumpCanvas(), 2.6, true, true);
}

/** Seamless 512x512 Carrara marble / limestone ashlar bump map (NoColorSpace). */
export function makeCathedralMarbleBumpMap(): THREE.CanvasTexture {
  const key = 'cathedral_marble_bump_v1';
  const cached = sharedTextureCache.get(key);
  if (cached) return cached;

  const c = getOrBuildCanvas(key, 512, 512, (ctx, w, h) => {
    const rand = mulberry32(1106);
    ctx.fillStyle = 'rgb(84,84,84)';
    ctx.fillRect(0, 0, w, h);

    const rowH = 64;
    const colW = 128;
    for (let row = 0; row < h / rowH; row++) {
      const offset = (row % 2) * (colW / 2);
      for (let col = -1; col <= w / colW; col++) {
        const x = col * colW + offset;
        const y = row * rowH;
        const d = Math.floor(rand() * 14) - 7;
        const v = 212 + d;
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x + 1, y + 1, colW - 2, rowH - 2);
      }
    }

    // Subtle stone grain
    for (let i = 0; i < 2400; i++) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.fillStyle = rand() < 0.5 ? 'rgba(155,155,155,0.14)' : 'rgba(235,235,235,0.12)';
      ctx.fillRect(x, y, 1.5, 1.5);
    }

    ctx.strokeStyle = 'rgb(80,80,80)';
    ctx.lineWidth = 1.5;
    for (let row = 0; row <= h / rowH; row++) {
      const y = row * rowH;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      const offset = (row % 2) * (colW / 2);
      for (let col = 0; col <= w / colW + 1; col++) {
        const x = col * colW + offset;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rowH);
        ctx.stroke();
      }
    }
  });
  return finishDataShared(key, c, true);
}

/** Seamless 256x256 Sicilian terracotta barrel-tile bump map (NoColorSpace). */
export function makeTerracottaRoofBumpMap(): THREE.CanvasTexture {
  const key = 'terracotta_roof_bump_v1';
  const cached = sharedTextureCache.get(key);
  if (cached) return cached;

  const c = getOrBuildCanvas(key, 256, 256, (ctx, w, h) => {
    const rand = mulberry32(1107);
    ctx.fillStyle = 'rgb(90,90,90)';
    ctx.fillRect(0, 0, w, h);

    const tileW = 16;
    const tileH = 24;
    for (let x = 0; x < w; x += tileW) {
      for (let y = 0; y < h; y += tileH) {
        const d = Math.floor(rand() * 18) - 9;
        const grad = ctx.createLinearGradient(x, y, x + tileW, y);
        grad.addColorStop(0, `rgb(${78 + d},${78 + d},${78 + d})`);
        grad.addColorStop(0.5, `rgb(${224 + d},${224 + d},${224 + d})`);
        grad.addColorStop(1, `rgb(${74 + d},${74 + d},${74 + d})`);
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, tileW - 1, tileH - 1);

        // Lower overlap step recess
        ctx.fillStyle = 'rgb(44,44,44)';
        ctx.fillRect(x, y + tileH - 3, tileW, 3);
      }
    }
  });
  return finishDataShared(key, c, true);
}

/** Radial soft warm glow texture for streetlamp ground light-pool decals (SRGBColorSpace). */
export function makeLampPoolTexture(): THREE.CanvasTexture {
  const key = 'lamp_pool_v1';
  const cached = sharedTextureCache.get(key);
  if (cached) return cached;

  const c = getOrBuildCanvas(key, 128, 128, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const r = w / 2;
    ctx.clearRect(0, 0, w, h);

    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, 'rgba(255, 232, 178, 1.0)');
    g.addColorStop(0.32, 'rgba(255, 208, 130, 0.72)');
    g.addColorStop(0.64, 'rgba(255, 184, 98, 0.28)');
    g.addColorStop(1, 'rgba(255, 160, 70, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  return finishShared(key, c);
}

// ============================================================================
// ORGANIC VEGETATION TEXTURES (ALPHA-TESTED FOLIAGE, PALM FRONDS & PALM BARK)
// ============================================================================

/**
 * Crisp 256x256 Mediterranean leaf cluster sprig with opaque leaf blades (alpha >= 0.9)
 * over clean transparent background (alpha = 0) for alphaTest: 0.45 (SRGBColorSpace).
 */
export function makeFoliageAlphaTexture(): THREE.CanvasTexture {
  const key = 'foliage_alpha_v1';
  const cached = sharedTextureCache.get(key);
  if (cached) return cached;

  const c = getOrBuildCanvas(key, 256, 256, (ctx, w, h) => {
    const rand = mulberry32(1401);
    ctx.clearRect(0, 0, w, h);

    // Central woody olive/citrus twig
    ctx.strokeStyle = '#53432b';
    ctx.lineCap = 'round';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.96);
    ctx.quadraticCurveTo(w * 0.48, h * 0.55, w * 0.51, h * 0.18);
    ctx.stroke();

    const drawLeaf = (cx: number, cy: number, len: number, wid: number, angle: number, hueShift: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);

      const g = ctx.createLinearGradient(0, 0, 0, -len);
      const r0 = Math.round(48 + hueShift);
      const g0 = Math.round(98 + hueShift * 1.2);
      const b0 = Math.round(42 + hueShift * 0.4);
      const r1 = Math.round(104 + hueShift);
      const g1 = Math.round(162 + hueShift);
      const b1 = Math.round(68 + hueShift * 0.5);
      g.addColorStop(0, `rgb(${r0},${g0},${b0})`);
      g.addColorStop(0.65, `rgb(${r1},${g1},${b1})`);
      g.addColorStop(1, `rgb(${Math.min(255, r1 + 22)},${Math.min(255, g1 + 20)},${b1 + 10})`);

      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-wid, -len * 0.28, -wid * 0.72, -len * 0.78, 0, -len);
      ctx.bezierCurveTo(wid * 0.72, -len * 0.78, wid, -len * 0.28, 0, 0);
      ctx.closePath();
      ctx.fill();

      // Subtle central midrib
      ctx.strokeStyle = 'rgba(186,216,132,0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -3);
      ctx.lineTo(0, -len * 0.86);
      ctx.stroke();
      ctx.restore();
    };

    const leaves = [
      { x: 128, y: 214, len: 68, wid: 26, a: -0.95, h: -6 },
      { x: 128, y: 210, len: 68, wid: 26, a: 0.92, h: -4 },
      { x: 126, y: 178, len: 74, wid: 27, a: -1.18, h: 4 },
      { x: 130, y: 174, len: 76, wid: 27, a: 1.15, h: 8 },
      { x: 126, y: 140, len: 78, wid: 28, a: -0.88, h: 10 },
      { x: 130, y: 138, len: 76, wid: 27, a: 0.86, h: 12 },
      { x: 126, y: 108, len: 72, wid: 25, a: -0.58, h: 14 },
      { x: 130, y: 106, len: 72, wid: 25, a: 0.56, h: 16 },
      { x: 128, y: 164, len: 66, wid: 24, a: -0.22, h: 18 },
      { x: 128, y: 132, len: 64, wid: 24, a: 0.24, h: 20 },
      { x: 128, y: 82, len: 68, wid: 24, a: -0.28, h: 22 },
      { x: 130, y: 80, len: 66, wid: 23, a: 0.3, h: 22 },
      { x: 129, y: 66, len: 58, wid: 20, a: 0.02, h: 24 },
    ];

    for (const lf of leaves) {
      drawLeaf(
        lf.x + (rand() - 0.5) * 4,
        lf.y + (rand() - 0.5) * 4,
        lf.len,
        lf.wid,
        lf.a + (rand() - 0.5) * 0.08,
        lf.h
      );
    }
  });

  return finishShared(key, c, false);
}

/**
 * Crisp 256x256 arched pinnate date-palm frond with serrated leaflets and clean
 * transparent background (alphaTest: 0.45, SRGBColorSpace, ClampToEdgeWrapping).
 */
export function makePalmFrondTexture(): THREE.CanvasTexture {
  const key = 'palm_frond_v1';
  const cached = sharedTextureCache.get(key);
  if (cached) return cached;

  const c = getOrBuildCanvas(key, 256, 256, (ctx, w, h) => {
    const rand = mulberry32(1402);
    ctx.clearRect(0, 0, w, h);

    const rachisPoint = (t: number) => {
      // Gentle natural arch from base (bottom center) to tip (top)
      const x = w * 0.5 + Math.sin(t * Math.PI * 0.85) * 6;
      const y = h * (0.96 - t * 0.9);
      return { x, y };
    };

    // Draw pairs of long lanceolate pinnate leaflets along the rachis
    const pairs = 22;
    for (let i = 1; i <= pairs; i++) {
      const t = i / (pairs + 1);
      const { x, y } = rachisPoint(t);
      // Envelope: shorter at base and apex, longest in middle
      const env = Math.sin(Math.pow(t, 0.72) * Math.PI);
      const leafletLen = 28 + env * 74 + (rand() - 0.5) * 4;
      const leafletWid = 4.2 + env * 2.8;

      for (const side of [-1, 1]) {
        const splay = (1.18 - t * 0.76) * side;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(splay);

        const g = ctx.createLinearGradient(0, 0, 0, -leafletLen);
        g.addColorStop(0, '#467432');
        g.addColorStop(0.55, '#629842');
        g.addColorStop(1, '#84b856');
        ctx.fillStyle = g;

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(side * leafletWid, -leafletLen * 0.38, side * leafletWid * 0.25, -leafletLen);
        ctx.quadraticCurveTo(-side * leafletWid * 0.55, -leafletLen * 0.42, 0, 0);
        ctx.closePath();
        ctx.fill();

        // Crisp central rib per leaflet
        ctx.strokeStyle = 'rgba(176,208,112,0.5)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(0, -1);
        ctx.lineTo(side * leafletWid * 0.18, -leafletLen * 0.88);
        ctx.stroke();

        ctx.restore();
      }
    }

    // Central woody-green rachis spine on top
    ctx.strokeStyle = '#6f8740';
    ctx.lineCap = 'round';
    for (let i = 0; i < 24; i++) {
      const t0 = i / 24;
      const t1 = (i + 1) / 24;
      const p0 = rachisPoint(t0);
      const p1 = rachisPoint(t1);
      ctx.lineWidth = 6.5 * (1 - t0 * 0.72);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
  });

  return finishShared(key, c, false);
}

/**
 * Seamless 256x256 date-palm trunk bark texture with diamond leaf-base scars & fibrous husks (SRGBColorSpace).
 */
export function makePalmBarkTexture(): THREE.CanvasTexture {
  const key = 'palm_bark_v1';
  const cached = sharedTextureCache.get(key);
  if (cached) return cached;

  const c = getOrBuildCanvas(key, 256, 256, (ctx, w, h) => {
    const rand = mulberry32(1403);
    ctx.fillStyle = '#3c2a1d';
    ctx.fillRect(0, 0, w, h);

    const cols = 6;
    const rows = 8;
    const cw = w / cols;
    const rh = h / rows;

    const drawDiamond = (cx: number, cy: number, shade: number) => {
      const hw = cw * 0.56;
      const hh = rh * 0.62;
      const g = ctx.createLinearGradient(cx, cy - hh, cx, cy + hh);
      g.addColorStop(0, `rgb(${128 + shade},${98 + shade},${68 + shade})`);
      g.addColorStop(0.55, `rgb(${94 + shade},${68 + shade},${46 + shade})`);
      g.addColorStop(1, `rgb(${48 + shade},${34 + shade},${22 + shade})`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx, cy - hh);
      ctx.lineTo(cx + hw, cy);
      ctx.lineTo(cx, cy + hh);
      ctx.lineTo(cx - hw, cy);
      ctx.closePath();
      ctx.fill();

      // Fibrous golden-tan leaf-scar rim
      ctx.strokeStyle = 'rgba(168,134,92,0.42)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - hw * 0.86, cy);
      ctx.lineTo(cx, cy - hh * 0.86);
      ctx.lineTo(cx + hw * 0.86, cy);
      ctx.stroke();

      // Dark crevice below scar
      ctx.strokeStyle = 'rgba(22,14,9,0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - hw * 0.9, cy);
      ctx.lineTo(cx, cy + hh * 0.9);
      ctx.lineTo(cx + hw * 0.9, cy);
      ctx.stroke();
    };

    for (let r = -1; r <= rows + 1; r++) {
      const xOff = (Math.abs(r) % 2) * (cw * 0.5);
      for (let col = -1; col <= cols + 1; col++) {
        const cx = col * cw + xOff;
        const cy = r * rh;
        const shade = Math.floor(rand() * 22) - 11;
        drawDiamond(cx, cy, shade);
      }
    }

    // Fibrous husk strands
    for (let i = 0; i < 1200; i++) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.fillStyle = rand() < 0.55 ? 'rgba(26,18,12,0.28)' : 'rgba(176,144,102,0.18)';
      ctx.fillRect(x, y, 1.4, 3.5 + rand() * 5);
    }
  });

  return finishShared(key, c, true);
}

/**
 * Seamless 256x256 date-palm trunk bark bump map with diamond/ringed relief (NoColorSpace, RepeatWrapping).
 */
export function makePalmBarkBumpMap(): THREE.CanvasTexture {
  const key = 'palm_bark_bump_v1';
  const cached = sharedTextureCache.get(key);
  if (cached) return cached;

  const c = getOrBuildCanvas(key, 256, 256, (ctx, w, h) => {
    const rand = mulberry32(1404);
    ctx.fillStyle = 'rgb(42,42,42)';
    ctx.fillRect(0, 0, w, h);

    const cols = 6;
    const rows = 8;
    const cw = w / cols;
    const rh = h / rows;

    for (let r = -1; r <= rows + 1; r++) {
      const xOff = (Math.abs(r) % 2) * (cw * 0.5);
      for (let col = -1; col <= cols + 1; col++) {
        const cx = col * cw + xOff;
        const cy = r * rh;
        const hw = cw * 0.54;
        const hh = rh * 0.6;
        const d = Math.floor(rand() * 20) - 10;

        const g = ctx.createLinearGradient(cx, cy - hh, cx, cy + hh);
        g.addColorStop(0, `rgb(${224 + d},${224 + d},${224 + d})`);
        g.addColorStop(0.55, `rgb(${168 + d},${168 + d},${168 + d})`);
        g.addColorStop(1, 'rgb(64,64,64)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(cx, cy - hh);
        ctx.lineTo(cx + hw, cy);
        ctx.lineTo(cx, cy + hh);
        ctx.lineTo(cx - hw, cy);
        ctx.closePath();
        ctx.fill();

        // Deep interstitial scar recess
        ctx.strokeStyle = 'rgb(36,36,36)';
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
    }

    // Bark fiber roughness
    for (let i = 0; i < 1200; i++) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.fillStyle = rand() < 0.55 ? 'rgba(56,56,56,0.34)' : 'rgba(232,232,232,0.24)';
      ctx.fillRect(x, y, 1.4, 3.5 + rand() * 5);
    }
  });

  return finishDataShared(key, c, true);
}

// ============================================================================
// UNIFIED PBR MATERIAL MAP SET HELPER
// ============================================================================

export interface PBRMapSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

/**
 * Returns a complete cached PBR texture map set (sRGB color/emissive + NoColorSpace data maps)
 * for any primary Catania surface category.
 */
export function makePBRMaterialSet(
  kind: 'facade' | 'lava' | 'plaza' | 'sidewalk' | 'asphalt' | 'roof',
  opts?: { base?: string; cols?: number; rows?: number; litRatio?: number }
): PBRMapSet {
  switch (kind) {
    case 'facade': {
      const base = opts?.base ?? '#e0d6c4';
      const cols = opts?.cols ?? 4;
      const rows = opts?.rows ?? 4;
      const litRatio = opts?.litRatio ?? 0.3;
      return {
        map: makeFacadeTexture(base, cols, rows, litRatio),
        roughnessMap: makeFacadeRoughnessMap(base, cols, rows, litRatio),
        bumpMap: makeFacadeBumpMap(base, cols, rows, litRatio),
        normalMap: makeFacadeNormalMap(base, cols, rows, litRatio),
        emissiveMap: makeFacadeEmissiveMap(base, cols, rows, litRatio),
      };
    }
    case 'lava':
      return {
        map: makeLavaStoneTexture(),
        roughnessMap: makeLavaStoneRoughnessMap(),
        bumpMap: makeLavaStoneBumpMap(),
        normalMap: makeLavaStoneNormalMap(),
      };
    case 'plaza':
      return {
        map: makePlazaTexture(),
        roughnessMap: makePlazaRoughnessMap(),
        bumpMap: makePlazaBumpMap(),
        normalMap: makePlazaNormalMap(),
      };
    case 'sidewalk':
      return {
        map: makeSidewalkTexture(),
        roughnessMap: makeSidewalkRoughnessMap(),
        bumpMap: makeSidewalkBumpMap(),
        normalMap: makeSidewalkNormalMap(),
      };
    case 'asphalt':
      return {
        map: makeAsphaltTexture(),
        roughnessMap: makeAsphaltRoughnessMap(),
        bumpMap: makeAsphaltBumpMap(),
        normalMap: makeAsphaltNormalMap(),
      };
    case 'roof': {
      const base = opts?.base ?? '#8a7f74';
      return {
        map: isTerracottaRoofBase(base) && base.trim().toLowerCase() === 'terracotta'
          ? makeTerracottaRoofTexture()
          : makeRoofTexture(base),
        roughnessMap: makeRoofRoughnessMap(base),
        bumpMap: makeRoofBumpMap(base),
        normalMap: makeRoofNormalMap(base),
      };
    }
  }
}
