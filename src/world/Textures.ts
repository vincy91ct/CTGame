import * as THREE from 'three';

const canvasCache = new Map<string, HTMLCanvasElement>();

function canvasOf(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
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

function finish(c: HTMLCanvasElement, repeat = false): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

/** Base asfalto realistica con aggregati minerali, usura e micro-crepe */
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

  // Granulometria fine + sassolini chiari e scuri
  const count = Math.floor((w * h) / 14);
  for (let i = 0; i < count; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const v = rand();
    const s = v > 0.92 ? 2.1 : 1.1 + rand() * 0.9;
    if (v < 0.48) {
      ctx.fillStyle = 'rgba(16,18,22,0.24)';
    } else if (v < 0.88) {
      ctx.fillStyle = 'rgba(128,136,148,0.14)';
    } else {
      ctx.fillStyle = 'rgba(195,200,208,0.15)';
    }
    ctx.fillRect(x, y, s, s);
  }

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

/** Stone sidewalk tiles with micro-bevels, grout AO & concrete speckle */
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

/** Warm travertine plaza pavement with inset stone borders */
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
      ctx.fillStyle = rand() < 0.5 ? 'rgba(128,112,84,0.11)' : 'rgba(255,250,236,0.14)';
      ctx.fillRect(x, y, 2.2, 1.4);
    }

    // Fughe
    ctx.strokeStyle = 'rgba(138,122,92,0.5)';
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

/** Building facade: textured plaster, floor cornices, recessed reflective/lit windows */
export function makeFacadeTexture(
  base: string,
  cols: number,
  rows: number,
  litRatio = 0.3
): THREE.CanvasTexture {
  const W = 512;
  const H = 512;
  const { c, ctx } = canvasOf(W, H);

  // Base intonaco
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  // Micro-grana intonaco
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * W;
    const y = Math.random() * H;
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Sfumatura verticale (luce dall'alto, AO in basso)
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(255,255,255,0.16)');
  grad.addColorStop(0.65, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.26)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  const mx = W / cols;
  const my = H / rows;

  // Cornici / marcapiani orizzontali tra i piani
  for (let j = 0; j < rows; j++) {
    const ly = j * my;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(0, ly, W, 2.5);
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(0, ly + 2.5, W, 3);
  }

  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const x = i * mx + mx * 0.2;
      const y = j * my + my * 0.18;
      const w = mx * 0.6;
      const h = my * 0.6;

      // Imbotte / incasso della finestra
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 3);
      ctx.fill();

      const lit = Math.random() < litRatio;

      if (lit) {
        // Interno illuminato caldo con leggera sfumatura
        const wGrad = ctx.createLinearGradient(x, y, x, y + h);
        wGrad.addColorStop(0, '#fff4c8');
        wGrad.addColorStop(0.55, '#ffd984');
        wGrad.addColorStop(1, '#e8a850');
        ctx.fillStyle = wGrad;
      } else {
        // Vetro scuro con riflesso del cielo
        const tint = Math.floor(Math.random() * 22);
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
      if (Math.random() < 0.32) {
        const blindH = h * (0.25 + Math.random() * 0.35);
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

      // Infissi (montante verticale + traverso orizzontale)
      ctx.fillStyle = 'rgba(20,24,30,0.48)';
      ctx.fillRect(x + w / 2 - 1.2, y, 2.4, h);
      ctx.fillRect(x, y + h * 0.56, w, 2);

      // Davanzale inferiore sporgente + ombra portata sotto
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x - 3, y + h + 3, w + 6, 4);
      ctx.fillStyle = 'rgba(245,244,238,0.62)';
      ctx.fillRect(x - 3, y + h, w + 6, 3.5);
    }
  }

  return finish(c);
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
  return finish(c);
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
  return finish(c);
}

/** Rooftop texture: tar-and-gravel membrane with welded seams & weathering */
export function makeRoofTexture(base: string): THREE.CanvasTexture {
  const { c, ctx } = canvasOf(256, 256);
  const rand = mulberry32(808 + base.length * 31);

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  // Pannelli guaina leggermente alternati
  for (let i = 0; i < 256; i += 32) {
    for (let j = 0; j < 256; j += 32) {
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
      256,
      256,
      rand() * 256,
      rand() * 256,
      24 + rand() * 36,
      'rgba(0,0,0,0.08)',
      'rgba(0,0,0,0)'
    );
  }

  // Ghiaietta fine del tetto
  for (let i = 0; i < 2400; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.fillStyle = rand() < 0.5 ? 'rgba(0,0,0,0.11)' : 'rgba(255,255,255,0.09)';
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  // Giunzioni saldate dei rotoli impermeabili
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  return finish(c, true);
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

/** Pietra lavica dell'Etna a conci squadrati (per absidi normanne, basamenti e inserti) */
export function makeLavaStoneTexture(): THREE.CanvasTexture {
  const c = getOrBuildCanvas('lava_stone_v1', 512, 512, (ctx, w, h) => {
    const rand = mulberry32(922);
    ctx.fillStyle = '#42454c';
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
      }
    }

    // Porosità vulcanica della pietra lavica
    for (let i = 0; i < 6500; i++) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.fillStyle = rand() < 0.6 ? 'rgba(20,22,26,0.28)' : 'rgba(130,136,144,0.16)';
      ctx.fillRect(x, y, 1.8, 1.8);
    }

    // Fughe di malta chiara tipiche delle absidi normanne
    ctx.strokeStyle = 'rgba(155,148,136,0.42)';
    ctx.lineWidth = 2.2;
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
  return finish(c, false);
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
  return finish(c, true);
}