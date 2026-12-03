import * as THREE from 'three';

/**
 * Procedural PBR materials & CanvasTextures for Stadio Angelo Massimino (Cibali, Catania),
 * inspired by real Google Maps, Street View, and the 2023-2024 stadium renovation:
 * - Hybrid mowed-stripe football pitch with crisp FIFA markings & worn goalmouths
 * - True stadion (capsule) 8-lane terracotta Mondo athletics track with D-zones & finish line
 * - 20,300 Rossazzurri bucket seats + stepped Tribuna B "CATANIA" mosaic with Rossazzurri shields
 * - High-res continuous Via Cifali "50 Volti per il Cibali" mural (UV-split across both wings)
 * - 2023-2024 glowing LED Maxischermo scoreboard with pixel-pitch grid
 * - 1937 Piazza Vincenzo Spedini travertine limestone & Etna lava-stone basolato paving
 * - Procedural diamond-mesh goal nets, safety polycarbonate glass & aviation beacons
 */

export interface StadioMaterials {
  apronAsphalt: THREE.MeshStandardMaterial;
  piazzaStone: THREE.MeshStandardMaterial;
  sidewalkCurb: THREE.MeshStandardMaterial;
  pitchMat: THREE.MeshStandardMaterial;
  infieldTurfMat: THREE.MeshStandardMaterial;
  cibalinoPitchMat: THREE.MeshStandardMaterial;
  trackMat: THREE.MeshStandardMaterial;
  seatsRossazzurri: THREE.MeshStandardMaterial;
  seatsTribunaBMosaic: THREE.MeshStandardMaterial;
  muralCifaliMat: THREE.MeshStandardMaterial;
  spediniSignMat: THREE.MeshStandardMaterial;
  maxischermoMat: THREE.MeshStandardMaterial;
  ledBoardMat: THREE.MeshStandardMaterial;
  concrete1937: THREE.MeshStandardMaterial;
  concreteDark: THREE.MeshStandardMaterial;
  roofWhite: THREE.MeshStandardMaterial;
  canopyUnderside: THREE.MeshStandardMaterial;
  rossazzurriRed: THREE.MeshStandardMaterial;
  rossazzurriBlue: THREE.MeshStandardMaterial;
  steelDark: THREE.MeshStandardMaterial;
  skyBoxGlass: THREE.MeshStandardMaterial;
  safetyGlass: THREE.MeshStandardMaterial;
  goalPostWhite: THREE.MeshStandardMaterial;
  goalNetMat: THREE.MeshStandardMaterial;
  floodlightLed: THREE.MeshStandardMaterial;
  aviationRed: THREE.MeshStandardMaterial;
  aisleYellow: THREE.MeshStandardMaterial;
  foliageGreen: THREE.MeshStandardMaterial;
  foliageDark: THREE.MeshStandardMaterial;
  treeTrunk: THREE.MeshStandardMaterial;
}

function makeCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 4,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

function createPitchTexture(): THREE.CanvasTexture {
  return makeCanvasTex(
    2048,
    1024,
    (ctx, w, h) => {
      // Natural mowed hybrid grass stripes (balanced broadcast contrast, zero glare)
      const stripes = 18;
      const sw = w / stripes;
      for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#1f6634' : '#26753d';
        ctx.fillRect(i * sw, 0, sw + 1, h);
      }

      // Subtle cross-cut turf sheen
      for (let j = 0; j < 8; j++) {
        ctx.fillStyle = j % 2 === 0 ? 'rgba(255, 255, 255, 0.016)' : 'rgba(10, 36, 18, 0.02)';
        ctx.fillRect(0, (h / 8) * j, w, h / 8);
      }

      // Organic turf grain
      for (let i = 0; i < 8400; i++) {
        const gx = (i * 137) % w;
        const gy = (i * 389 + Math.floor(i / 7) * 53) % h;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(16, 56, 26, 0.13)' : 'rgba(124, 198, 124, 0.06)';
        ctx.fillRect(gx, gy, 4, 3);
      }

      // Exact normalized FIFA line margins matching STADIO_METRICS (42/1024, 28/512)
      const padX = 84;
      const padY = 56;
      const fw = w - padX * 2;
      const fh = h - padY * 2;

      // Subtle worn goalmouth grass tint
      const drawGoalWear = (gx: number) => {
        const grad = ctx.createRadialGradient(gx, h / 2, 8, gx, h / 2, 68);
        grad.addColorStop(0, 'rgba(122, 110, 72, 0.22)');
        grad.addColorStop(1, 'rgba(122, 110, 72, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(gx - 72, h / 2 - 84, 144, 168);
      };
      drawGoalWear(padX + 20);
      drawGoalWear(w - padX - 20);

      // Matte grass-painted chalk lines (natural off-white chalk prevents HDR bloom & eyestrain)
      const chalkColor = 'rgba(210, 218, 208, 0.85)';
      ctx.strokeStyle = chalkColor;
      ctx.fillStyle = chalkColor;
      ctx.lineWidth = 3.8;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // Outer touchlines & goal lines
      ctx.strokeRect(padX, padY, fw, fh);

      // Halfway line & center circle
      ctx.beginPath();
      ctx.moveTo(w / 2, padY);
      ctx.lineTo(w / 2, h - padY);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(w / 2, h / 2, fh * 0.178, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 7.5, 0, Math.PI * 2);
      ctx.fill();

      // Penalty areas (18-yard) & 6-yard goal boxes
      const penW = fw * 0.156;
      const penH = fh * 0.56;
      const box6W = fw * 0.055;
      const box6H = fh * 0.25;
      const penY = (h - penH) / 2;
      const box6Y = (h - box6H) / 2;

      // Left penalty area
      ctx.strokeRect(padX, penY, penW, penH);
      ctx.strokeRect(padX, box6Y, box6W, box6H);
      ctx.beginPath();
      ctx.arc(padX + fw * 0.108, h / 2, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(padX + fw * 0.108, h / 2, fh * 0.15, -0.64, 0.64);
      ctx.stroke();

      // Right penalty area
      ctx.strokeRect(w - padX - penW, penY, penW, penH);
      ctx.strokeRect(w - padX - box6W, box6Y, box6W, box6H);
      ctx.beginPath();
      ctx.arc(w - padX - fw * 0.108, h / 2, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(w - padX - fw * 0.108, h / 2, fh * 0.15, Math.PI - 0.64, Math.PI + 0.64);
      ctx.stroke();

      // Four corner arcs
      const cr = 26;
      ctx.beginPath(); ctx.arc(padX, padY, cr, 0, Math.PI / 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(w - padX, padY, cr, Math.PI / 2, Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.arc(w - padX, h - padY, cr, Math.PI, Math.PI * 1.5); ctx.stroke();
      ctx.beginPath(); ctx.arc(padX, h - padY, cr, Math.PI * 1.5, Math.PI * 2); ctx.stroke();

      // Technical area dashed boxes along Tribuna A touchline (top edge of canvas -> -Z)
      ctx.save();
      ctx.setLineDash([14, 10]);
      ctx.lineWidth = 3.0;
      ctx.strokeStyle = 'rgba(204, 212, 202, 0.56)';
      ctx.strokeRect(w * 0.28, 12, w * 0.14, padY - 20);
      ctx.strokeRect(w * 0.58, 12, w * 0.14, padY - 20);
      ctx.restore();
    },
    1,
    1,
    8,
  );
}

function createCibalinoPitchTexture(): THREE.CanvasTexture {
  return makeCanvasTex(512, 256, (ctx, w, h) => {
    const stripes = 10;
    const sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#23753b' : '#2c8646';
      ctx.fillRect(i * sw, 0, sw + 1, h);
    }
    const padX = 20;
    const padY = 16;
    const fw = w - padX * 2;
    const fh = h - padY * 2;
    ctx.strokeStyle = 'rgba(245, 250, 248, 0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(padX, padY, fw, fh);
    ctx.beginPath();
    ctx.moveTo(w / 2, padY);
    ctx.lineTo(w / 2, h - padY);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, fh * 0.19, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeRect(padX, (h - fh * 0.52) / 2, fw * 0.16, fh * 0.52);
    ctx.strokeRect(w - padX - fw * 0.16, (h - fh * 0.52) / 2, fw * 0.16, fh * 0.52);
  });
}

/**
 * True stadion (capsule) 8-lane sky-blue Mondo athletics track texture (2023-2024 renovation).
 * Mapped planarly onto [-trackRx..+trackRx] x [-trackRz..+trackRz].
 */
function createTrackTexture(): THREE.CanvasTexture {
  return makeCanvasTex(1024, 512, (ctx, w, h) => {
    // Vibrant sky-blue Mondo rubberized base (matches 2024 aerial reference)
    ctx.fillStyle = '#2587cc';
    ctx.fillRect(0, 0, w, h);

    // Subtle rubberized granule speckle
    for (let i = 0; i < 4800; i++) {
      const x = (i * 89) % w;
      const y = (i * 149 + Math.floor(i / 5) * 23) % h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(18, 84, 146, 0.20)' : 'rgba(128, 206, 255, 0.14)';
      ctx.fillRect(x, y, 2, 2);
    }

    // World-to-canvas proportional mapping: straightHalf=45.0, trackOuterR=48.5 -> halfW=93.5, halfH=48.5
    const halfW = 93.5;
    const halfH = 48.5;
    const straightHalf = 45.0;
    const rIn = 36.5;
    const rOut = 48.5;

    const toX = (wx: number) => ((wx + halfW) / (2 * halfW)) * w;
    const toY = (wz: number) => ((wz + halfH) / (2 * halfH)) * h;
    const scaleX = w / (2 * halfW);
    const scaleY = h / (2 * halfH);

    const strokeCapsule = (radius: number, color: string, lineWidth: number) => {
      const cxL = toX(-straightHalf);
      const cxR = toX(straightHalf);
      const cy = h / 2;
      const rx = radius * scaleX;
      const ry = radius * scaleY;
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.beginPath();
      ctx.moveTo(cxL, cy - ry);
      ctx.lineTo(cxR, cy - ry);
      ctx.ellipse(cxR, cy, rx, ry, 0, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(cxL, cy + ry);
      ctx.ellipse(cxL, cy, rx, ry, 0, Math.PI / 2, Math.PI * 1.5);
      ctx.closePath();
      ctx.stroke();
    };

    // Slightly deeper sky-blue outer apron border
    strokeCapsule(rOut - 0.3, 'rgba(14, 58, 108, 0.32)', 5);

    // 8 balanced matte white concentric stadion running lanes
    const lanes = 8;
    for (let l = 0; l <= lanes; l++) {
      const r = rIn + ((rOut - rIn) * l) / lanes;
      strokeCapsule(r, l === 0 ? 'rgba(216, 224, 232, 0.84)' : 'rgba(208, 216, 226, 0.72)', l === 0 ? 2.6 : 1.5);
    }

    // White finish line on Tribuna A (-Z) straightaway
    const finX = toX(36.0);
    ctx.strokeStyle = 'rgba(218, 226, 234, 0.84)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(finX, toY(-rIn));
    ctx.lineTo(finX, toY(-rOut));
    ctx.stroke();

    // Subtle start-line tick marks on opposite straightaway
    const startX = toX(-36.0);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(startX, toY(rIn));
    ctx.lineTo(startX, toY(rOut));
    ctx.stroke();
  });
}

function createRossazzurriSeatsTexture(withCataniaMosaic: boolean): THREE.CanvasTexture {
  return makeCanvasTex(
    withCataniaMosaic ? 1024 : 512,
    withCataniaMosaic ? 512 : 256,
    (ctx, w, h) => {
      // Concrete stepped base
      ctx.fillStyle = '#474e59';
      ctx.fillRect(0, 0, w, h);

      const rows = withCataniaMosaic ? 16 : 14;
      const rowH = h / rows;
      const stripes = withCataniaMosaic ? 14 : 6;
      const stripeW = w / stripes;

      for (let r = 0; r < rows; r++) {
        const y = r * rowH;
        // Concrete step riser shadow band
        ctx.fillStyle = '#313740';
        ctx.fillRect(0, y, w, rowH * 0.26);

        // Alternating Rossazzurri vertical sectors of bucket seats
        for (let s = 0; s < stripes; s++) {
          const isRed = s % 2 === 0;
          const baseCol = isRed ? '#c8242c' : '#1369c6';
          const hiCol = isRed ? '#e44248' : '#308ce8';
          const darkCol = isRed ? '#96191f' : '#0c4b91';

          ctx.fillStyle = baseCol;
          ctx.fillRect(s * stripeW, y + rowH * 0.26, stripeW + 1, rowH * 0.72);

          // Individual molded bucket-seat backrests
          const step = withCataniaMosaic ? 7 : 9;
          for (let sx = s * stripeW + 1.5; sx < (s + 1) * stripeW - 2; sx += step) {
            ctx.fillStyle = hiCol;
            ctx.fillRect(sx, y + rowH * 0.32, step - 2.5, rowH * 0.36);
            ctx.fillStyle = darkCol;
            ctx.fillRect(sx, y + rowH * 0.68, step - 2.5, rowH * 0.16);
          }
        }
      }

      // Concrete radial aisle stairways with yellow safety striping
      const aisleCount = withCataniaMosaic ? 4 : 3;
      for (let a = 1; a <= aisleCount; a++) {
        const ax = (w / (aisleCount + 1)) * a;
        ctx.fillStyle = '#cfd6de';
        ctx.fillRect(ax - 6, 0, 12, h);
        ctx.fillStyle = '#eab938';
        ctx.fillRect(ax - 1.5, 0, 3, h);
        // Individual stair treads
        ctx.fillStyle = 'rgba(30, 36, 44, 0.32)';
        for (let st = 0; st < rows * 2; st++) {
          ctx.fillRect(ax - 6, (h / (rows * 2)) * st, 12, 1.5);
        }
      }

      // Tribuna B signature "CATANIA" white-seat mosaic + twin Rossazzurri shields (2023-2024 renovation)
      if (withCataniaMosaic) {
        ctx.save();
        // Subtle dark navy contrast band behind white seats
        ctx.fillStyle = 'rgba(11, 28, 58, 0.68)';
        ctx.fillRect(w * 0.08, h * 0.22, w * 0.84, h * 0.56);

        const drawCrest = (cx: number, cy: number) => {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(cx, cy - 58);
          ctx.lineTo(cx + 44, cy - 34);
          ctx.lineTo(cx + 36, cy + 32);
          ctx.lineTo(cx, cy + 62);
          ctx.lineTo(cx - 36, cy + 32);
          ctx.lineTo(cx - 44, cy - 34);
          ctx.closePath();
          ctx.fillStyle = '#d4262e';
          ctx.fill();
          ctx.save();
          ctx.clip();
          ctx.fillStyle = '#1369c6';
          ctx.fillRect(cx, cy - 62, 50, 128);
          ctx.restore();
          ctx.lineWidth = 6;
          ctx.strokeStyle = '#f2ce5e';
          ctx.stroke();
          // Stylized Liotru elephant silhouette emblem
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.arc(cx, cy + 4, 17, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(cx + 10, cy + 4, 11, 16);
          ctx.restore();
        };
        drawCrest(w * 0.16, h * 0.5);
        drawCrest(w * 0.84, h * 0.5);

        ctx.font = '900 132px "Space Grotesk", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#f7faff';
        ctx.fillText('CATANIA', w * 0.5, h * 0.52);

        // Subtle seat-row horizontal grooves overlaid on the mosaic lettering so it reads like real seats
        ctx.fillStyle = 'rgba(16, 26, 44, 0.26)';
        for (let r = 0; r < rows; r++) {
          ctx.fillRect(w * 0.08, r * rowH, w * 0.84, rowH * 0.2);
        }
        ctx.restore();
      }
    },
    withCataniaMosaic ? 1 : 2,
    1,
  );
}

/**
 * Continuous high-resolution Via Cifali "50 Volti per il Cibali" street-art mural (Andrea Marusic).
 * UV-split across the West (0..0.46) and East (0.54..1.0) wings so portraits never repeat!
 */
function createCifaliMuralTexture(): THREE.CanvasTexture {
  return makeCanvasTex(2048, 256, (ctx, w, h) => {
    // Expressive Rossazzurri gradient wall backdrop
    const bg = ctx.createLinearGradient(0, 0, w, 0);
    bg.addColorStop(0, '#102342');
    bg.addColorStop(0.18, '#951e27');
    bg.addColorStop(0.38, '#134c96');
    bg.addColorStop(0.5, '#0d1b33');
    bg.addColorStop(0.65, '#a8222b');
    bg.addColorStop(0.84, '#1355a6');
    bg.addColorStop(1, '#102446');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Diagonal Rossazzurri street-art brush ribbons
    for (let i = 0; i < 32; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(222, 42, 50, 0.42)' : 'rgba(24, 122, 224, 0.40)';
      ctx.beginPath();
      const x0 = i * 72 - 40;
      ctx.moveTo(x0, h);
      ctx.lineTo(x0 + 48, 0);
      ctx.lineTo(x0 + 82, 0);
      ctx.lineTo(x0 + 34, h);
      ctx.closePath();
      ctx.fill();
    }

    // 20 distinct stylized pop-art portraits across the continuous 84m Via Cifali wall
    const skinTones = ['#f4d5b4', '#e8be96', '#f2cfb0', '#dfb089', '#f5dbc0', '#e5ba92', '#ecc39d'];
    const hairTones = ['#1c1b20', '#2e251f', '#60636c', '#18181d', '#423023', '#8b8e96'];

    const count = 20;
    const cellW = w / count;
    for (let i = 0; i < count; i++) {
      const cx = cellW * (i + 0.5);
      const cy = h * 0.54;
      const tilt = ((i % 3) - 1) * 0.08;

      // Painted aura halo
      ctx.fillStyle = i % 2 === 0 ? 'rgba(246, 200, 78, 0.24)' : 'rgba(255, 255, 255, 0.18)';
      ctx.beginPath();
      ctx.arc(cx, cy - 6, 40, 0, Math.PI * 2);
      ctx.fill();

      // Shoulders in Rossazzurri vertical stripes
      ctx.fillStyle = i % 2 === 0 ? '#cc242c' : '#1369c6';
      ctx.beginPath();
      ctx.ellipse(cx, h - 18, 35, 34, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i % 2 === 0 ? '#1369c6' : '#cc242c';
      ctx.fillRect(cx - 10, h - 50, 20, 42);

      // Pop-art stencil face
      ctx.save();
      ctx.translate(cx, cy - 10);
      ctx.rotate(tilt);
      ctx.fillStyle = skinTones[i % skinTones.length];
      ctx.beginPath();
      ctx.ellipse(0, 0, 20, 26, 0, 0, Math.PI * 2);
      ctx.fill();

      // Hair crown
      ctx.fillStyle = hairTones[i % hairTones.length];
      ctx.beginPath();
      ctx.ellipse(0, -18, 21, 12, 0, Math.PI, Math.PI * 2);
      ctx.fill();

      // Expressive eyes, brows, and mustache/beard variation
      ctx.fillStyle = '#181b22';
      ctx.fillRect(-11, -6, 8, 4);
      ctx.fillRect(3, -6, 8, 4);
      if (i % 3 === 0) {
        ctx.fillRect(-9, 7, 18, 4);
      } else {
        ctx.fillStyle = '#7a3b34';
        ctx.fillRect(-6, 10, 12, 3);
      }
      ctx.restore();
    }

    // Top street-art frieze banner (separate legible titles on West and East halves)
    ctx.fillStyle = 'rgba(10, 16, 28, 0.82)';
    ctx.fillRect(0, 0, w, 46);
    ctx.fillStyle = '#d4262e';
    ctx.fillRect(0, 44, w, 4);
    ctx.fillStyle = '#146ed2';
    ctx.fillRect(0, 48, w, 4);

    ctx.font = '800 26px "Space Grotesk", system-ui, sans-serif';
    ctx.fillStyle = '#f6f8fb';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('50 VOLTI PER IL CIBALI  ·  LA STORIA ROSSAZZURRA', w * 0.23, 24);
    ctx.fillText('STADIO ANGELO MASSIMINO  ·  CATANIA 1946', w * 0.77, 24);

    // Architectural expansion joints & lava-stone street plinth
    ctx.fillStyle = 'rgba(18, 22, 28, 0.34)';
    for (let j = 1; j < 16; j++) {
      ctx.fillRect((w / 16) * j - 1, 52, 2, h - 52);
    }
    ctx.fillStyle = '#505660';
    ctx.fillRect(0, h - 22, w, 22);
  });
}

function createSpediniSignTexture(): THREE.CanvasTexture {
  return makeCanvasTex(1024, 128, (ctx, w, h) => {
    // 1937 Sicilian travertine limestone frieze
    ctx.fillStyle = '#dfd7c6';
    ctx.fillRect(0, 0, w, h);

    // Subtle limestone horizontal veining
    ctx.fillStyle = 'rgba(140, 128, 108, 0.14)';
    for (let y = 26; y < h - 24; y += 16) {
      ctx.fillRect(0, y, w, 2);
    }

    // Rossazzurri top & bottom architectural trim stripes
    ctx.fillStyle = '#c8242c';
    ctx.fillRect(0, 0, w, 12);
    ctx.fillStyle = '#1369c6';
    ctx.fillRect(0, 12, w, 9);
    ctx.fillStyle = '#1369c6';
    ctx.fillRect(0, h - 21, w, 9);
    ctx.fillStyle = '#c8242c';
    ctx.fillRect(0, h - 12, w, 12);

    ctx.font = '900 42px "Space Grotesk", system-ui, sans-serif';
    ctx.fillStyle = '#182233';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('STADIO ANGELO MASSIMINO · 1937 · CIBALI', w / 2, h / 2 + 1);
  });
}

function createMaxischermoTexture(): THREE.CanvasTexture {
  return makeCanvasTex(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#070f1d';
    ctx.fillRect(0, 0, w, h);

    // Top Rossazzurri stadium banner
    ctx.fillStyle = '#c8242c';
    ctx.fillRect(10, 10, w / 2 - 10, 38);
    ctx.fillStyle = '#1369c6';
    ctx.fillRect(w / 2, 10, w / 2 - 10, 38);

    ctx.font = '800 20px "Space Grotesk", system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('STADIO ANGELO MASSIMINO · CIBALI', w / 2, 29);

    // Scoreboard panel
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(18, 60, w - 36, 124);

    ctx.font = '900 46px "Space Grotesk", system-ui, sans-serif';
    ctx.fillStyle = '#5bc0ff';
    ctx.textAlign = 'left';
    ctx.fillText('CATANIA', 34, 114);

    ctx.fillStyle = '#ffd166';
    ctx.textAlign = 'center';
    ctx.fillText('3 - 0', w / 2 + 56, 114);

    ctx.font = '700 18px ui-monospace, monospace';
    ctx.fillStyle = '#a6e4ff';
    ctx.textAlign = 'center';
    ctx.fillText('90:00  ·  FORZA ELEFANTE  ·  SERIE C', w / 2, 160);

    // Bottom ticker
    ctx.fillStyle = '#d4262e';
    ctx.fillRect(18, 198, w - 36, 38);
    ctx.font = '800 20px "Space Grotesk", system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('CATANIA FOOTBALL CLUB · 1946', w / 2, 217);

    // Subtle LED pixel-pitch scanline overlay
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    for (let y = 0; y < h; y += 4) {
      ctx.fillRect(0, y, w, 1);
    }
  });
}

function createLedBoardTexture(): THREE.CanvasTexture {
  return makeCanvasTex(
    1024,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = '#0c1932';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#cf242c';
      ctx.fillRect(0, 0, w, 10);
      ctx.fillStyle = '#1470d4';
      ctx.fillRect(0, h - 10, w, 10);

      ctx.font = '900 28px "Space Grotesk", system-ui, sans-serif';
      ctx.fillStyle = '#f8fbff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CATANIA FC   ·   FORZA ROSSAZZURRI   ·   CIBALI   ·   MASSIMINO', w / 2, h / 2);
    },
    3,
    1,
  );
}

/** 1937 Sicilian travertine / rationalist limestone block texture */
function createTravertineTexture(): THREE.CanvasTexture {
  return makeCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#d6cebe';
      ctx.fillRect(0, 0, w, h);

      const rows = 8;
      const rh = h / rows;
      for (let r = 0; r < rows; r++) {
        ctx.fillStyle = r % 2 === 0 ? 'rgba(175, 164, 145, 0.16)' : 'rgba(245, 240, 228, 0.12)';
        ctx.fillRect(0, r * rh, w, rh);
        ctx.fillStyle = 'rgba(110, 100, 86, 0.28)';
        ctx.fillRect(0, r * rh, w, 2);

        const cols = 4;
        const cw = w / cols;
        const offset = (r % 2) * (cw * 0.5);
        for (let c = 0; c <= cols; c++) {
          ctx.fillRect((c * cw + offset) % w, r * rh, 2, rh);
        }
      }
    },
    3,
    2,
  );
}

/** Sicilian lava-stone & travertine geometric paving for Piazza Vincenzo Spedini */
function createPiazzaBasolatoTexture(): THREE.CanvasTexture {
  return makeCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#aba69e';
      ctx.fillRect(0, 0, w, h);

      const step = 64;
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const isDark = ((x / step + y / step) % 2) === 0;
          ctx.fillStyle = isDark ? '#8c8882' : '#bcb6ab';
          ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
        }
      }
      ctx.strokeStyle = 'rgba(48, 46, 44, 0.35)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= w; i += step) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
      }
    },
    10,
    2,
  );
}

/** Procedural corrugated metallic canopy soffit texture */
function createCanopyUndersideTexture(): THREE.CanvasTexture {
  return makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#cfd6df';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) {
        ctx.fillStyle = 'rgba(70, 82, 98, 0.22)';
        ctx.fillRect(x, 0, 5, h);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
        ctx.fillRect(x + 6, 0, 4, h);
      }
    },
    12,
    3,
  );
}

/** Procedural crisp white goal-net mesh with alpha transparency */
function createGoalNetTexture(): THREE.CanvasTexture {
  return makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(244, 248, 255, 0.88)';
      ctx.lineWidth = 3;
      const step = 24;
      for (let x = 0; x <= w; x += step) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = 0; y <= h; y += step) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
    },
    3,
    2,
  );
}

export function createStadioMaterials(): StadioMaterials {
  const pitchTex = createPitchTexture();
  const cibalinoTex = createCibalinoPitchTexture();
  const trackTex = createTrackTexture();
  const seatsStdTex = createRossazzurriSeatsTexture(false);
  const seatsMosaicTex = createRossazzurriSeatsTexture(true);
  const muralTex = createCifaliMuralTexture();
  const spediniSignTex = createSpediniSignTexture();
  const maxiTex = createMaxischermoTexture();
  const ledBoardTex = createLedBoardTexture();
  const travertineTex = createTravertineTexture();
  const piazzaTex = createPiazzaBasolatoTexture();
  const canopyUnderTex = createCanopyUndersideTexture();
  const goalNetTex = createGoalNetTexture();

  return {
    apronAsphalt: new THREE.MeshStandardMaterial({ color: 0x363a42, roughness: 0.92 }),
    piazzaStone: new THREE.MeshStandardMaterial({ map: piazzaTex, roughness: 0.84 }),
    sidewalkCurb: new THREE.MeshStandardMaterial({ color: 0xc5bfb2, roughness: 0.82 }),
    pitchMat: new THREE.MeshStandardMaterial({
      map: pitchTex,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.18,
    }),
    infieldTurfMat: new THREE.MeshStandardMaterial({
      color: 0x216a37,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.18,
    }),
    cibalinoPitchMat: new THREE.MeshStandardMaterial({
      map: cibalinoTex,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.2,
    }),
    trackMat: new THREE.MeshStandardMaterial({
      map: trackTex,
      roughness: 0.9,
      metalness: 0.0,
      envMapIntensity: 0.24,
    }),
    seatsRossazzurri: new THREE.MeshStandardMaterial({ map: seatsStdTex, roughness: 0.76 }),
    seatsTribunaBMosaic: new THREE.MeshStandardMaterial({ map: seatsMosaicTex, roughness: 0.76 }),
    muralCifaliMat: new THREE.MeshStandardMaterial({ map: muralTex, roughness: 0.82 }),
    spediniSignMat: new THREE.MeshStandardMaterial({ map: spediniSignTex, roughness: 0.74 }),
    maxischermoMat: new THREE.MeshStandardMaterial({
      map: maxiTex,
      emissive: 0xffffff,
      emissiveMap: maxiTex,
      emissiveIntensity: 0.96,
      roughness: 0.34,
    }),
    ledBoardMat: new THREE.MeshStandardMaterial({
      map: ledBoardTex,
      emissive: 0xffffff,
      emissiveMap: ledBoardTex,
      emissiveIntensity: 0.3,
      roughness: 0.44,
    }),
    concrete1937: new THREE.MeshStandardMaterial({ map: travertineTex, roughness: 0.82 }),
    concreteDark: new THREE.MeshStandardMaterial({ color: 0x5c636d, roughness: 0.86 }),
    roofWhite: new THREE.MeshStandardMaterial({ color: 0xe8ecf2, roughness: 0.52, metalness: 0.16 }),
    canopyUnderside: new THREE.MeshStandardMaterial({
      map: canopyUnderTex,
      roughness: 0.62,
      metalness: 0.24,
    }),
    rossazzurriRed: new THREE.MeshStandardMaterial({ color: 0xcc242c, roughness: 0.60 }),
    rossazzurriBlue: new THREE.MeshStandardMaterial({ color: 0x1369c6, roughness: 0.60 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x29303b, roughness: 0.46, metalness: 0.70 }),
    skyBoxGlass: new THREE.MeshStandardMaterial({
      color: 0x1b3754,
      emissive: 0x355c82,
      emissiveIntensity: 0.44,
      roughness: 0.16,
      metalness: 0.56,
    }),
    safetyGlass: new THREE.MeshStandardMaterial({
      color: 0x8cc2e8,
      roughness: 0.14,
      metalness: 0.25,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
    }),
    goalPostWhite: new THREE.MeshStandardMaterial({ color: 0xdce2e8, roughness: 0.44, metalness: 0.18 }),
    goalNetMat: new THREE.MeshStandardMaterial({
      map: goalNetTex,
      transparent: true,
      opacity: 0.92,
      alphaTest: 0.08,
      roughness: 0.88,
      side: THREE.DoubleSide,
    }),
    floodlightLed: new THREE.MeshStandardMaterial({
      color: 0xfffaf0,
      emissive: 0xfff1cc,
      emissiveIntensity: 1.9,
      roughness: 0.24,
    }),
    aviationRed: new THREE.MeshStandardMaterial({
      color: 0xff2a2a,
      emissive: 0xff1e1e,
      emissiveIntensity: 2.2,
      roughness: 0.3,
    }),
    aisleYellow: new THREE.MeshStandardMaterial({ color: 0xe8b838, roughness: 0.72 }),
    foliageGreen: new THREE.MeshStandardMaterial({ color: 0x2f6a38, roughness: 0.88 }),
    foliageDark: new THREE.MeshStandardMaterial({ color: 0x21502a, roughness: 0.90 }),
    treeTrunk: new THREE.MeshStandardMaterial({ color: 0x5c4432, roughness: 0.92 }),
  };
}