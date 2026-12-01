import * as THREE from 'three';

/**
 * Procedural PBR materials & CanvasTextures for Stadio Angelo Massimino (Cibali, Catania),
 * inspired by real Google Maps, Street View, and the 2023-2024 stadium renovation:
 * - Hybrid mowed-stripe football pitch with crisp FIFA markings
 * - 8-lane red-terracotta Mondo athletics track
 * - 20,300 Rossazzurri seats + Tribuna B "CATANIA" Rossazzurri mosaic
 * - Via Cifali "50 Volti per il Cibali" street-art mural wall (Andrea Marusic)
 * - 2023-2024 glowing LED Maxischermo scoreboard at Curva Nord
 * - Historic 1937 Piazza Vincenzo Spedini rationalist facade signage
 */

export interface StadioMaterials {
  apronAsphalt: THREE.MeshStandardMaterial;
  piazzaStone: THREE.MeshStandardMaterial;
  sidewalkCurb: THREE.MeshStandardMaterial;
  pitchMat: THREE.MeshStandardMaterial;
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
  rossazzurriRed: THREE.MeshStandardMaterial;
  rossazzurriBlue: THREE.MeshStandardMaterial;
  steelDark: THREE.MeshStandardMaterial;
  skyBoxGlass: THREE.MeshStandardMaterial;
  goalPostWhite: THREE.MeshStandardMaterial;
  goalNetMat: THREE.MeshStandardMaterial;
  floodlightLed: THREE.MeshStandardMaterial;
  foliageGreen: THREE.MeshStandardMaterial;
  treeTrunk: THREE.MeshStandardMaterial;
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
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

function createPitchTexture(): THREE.CanvasTexture {
  return makeCanvasTex(1024, 512, (ctx, w, h) => {
    // Base mowed hybrid emerald grass stripes
    const stripes = 16;
    const sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#1f7036' : '#298344';
      ctx.fillRect(i * sw, 0, sw + 1, h);
    }

    // Subtle organic turf grain
    for (let i = 0; i < 3600; i++) {
      const gx = ((i * 73) % w);
      const gy = ((i * 197 + Math.floor(i / 7) * 31) % h);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(18, 60, 28, 0.14)' : 'rgba(120, 210, 125, 0.08)';
      ctx.fillRect(gx, gy, 3, 2);
    }

    // Crisp FIFA white pitch lines
    const padX = 42;
    const padY = 28;
    const fw = w - padX * 2;
    const fh = h - padY * 2;

    ctx.strokeStyle = 'rgba(246, 250, 248, 0.96)';
    ctx.fillStyle = 'rgba(246, 250, 248, 0.96)';
    ctx.lineWidth = 4.5;

    // Outer touchlines & goal lines
    ctx.strokeRect(padX, padY, fw, fh);

    // Halfway line & center circle
    ctx.beginPath();
    ctx.moveTo(w / 2, padY);
    ctx.lineTo(w / 2, h - padY);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(w / 2, h / 2, fh * 0.175, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Penalty areas (18-yard) & 6-yard goal boxes
    const penW = fw * 0.155;
    const penH = fh * 0.56;
    const box6W = fw * 0.055;
    const box6H = fh * 0.25;
    const penY = (h - penH) / 2;
    const box6Y = (h - box6H) / 2;

    // Left penalty area
    ctx.strokeRect(padX, penY, penW, penH);
    ctx.strokeRect(padX, box6Y, box6W, box6H);
    ctx.beginPath();
    ctx.arc(padX + fw * 0.108, h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(padX + fw * 0.108, h / 2, fh * 0.15, -0.64, 0.64);
    ctx.stroke();

    // Right penalty area
    ctx.strokeRect(w - padX - penW, penY, penW, penH);
    ctx.strokeRect(w - padX - box6W, box6Y, box6W, box6H);
    ctx.beginPath();
    ctx.arc(w - padX - fw * 0.108, h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(w - padX - fw * 0.108, h / 2, fh * 0.15, Math.PI - 0.64, Math.PI + 0.64);
    ctx.stroke();

    // Four corner arcs
    const cr = 13;
    ctx.beginPath(); ctx.arc(padX, padY, cr, 0, Math.PI / 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(w - padX, padY, cr, Math.PI / 2, Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(w - padX, h - padY, cr, Math.PI, Math.PI * 1.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(padX, h - padY, cr, Math.PI * 1.5, Math.PI * 2); ctx.stroke();
  });
}

function createTrackTexture(): THREE.CanvasTexture {
  return makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#a24332';
    ctx.fillRect(0, 0, w, h);

    // Subtle Mondo rubberized track speckle
    for (let i = 0; i < 2200; i++) {
      const x = (i * 89) % w;
      const y = (i * 149 + Math.floor(i / 5) * 23) % h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 42, 28, 0.24)' : 'rgba(210, 118, 92, 0.14)';
      ctx.fillRect(x, y, 2, 2);
    }

    // Concentric 8-lane white lines around the ellipse
    const cx = w / 2;
    const cy = h / 2;
    ctx.strokeStyle = 'rgba(244, 246, 248, 0.85)';
    ctx.lineWidth = 2.2;
    for (let lane = 0; lane <= 7; lane++) {
      const t = 0.69 + lane * 0.041;
      ctx.beginPath();
      ctx.ellipse(cx, cy, cx * t, cy * t, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
}

function createRossazzurriSeatsTexture(withCataniaMosaic: boolean): THREE.CanvasTexture {
  return makeCanvasTex(
    withCataniaMosaic ? 1024 : 512,
    256,
    (ctx, w, h) => {
      // Concrete stepped deck base
      ctx.fillStyle = '#4e5560';
      ctx.fillRect(0, 0, w, h);

      const rows = 14;
      const rowH = h / rows;
      const stripes = withCataniaMosaic ? 14 : 6;
      const stripeW = w / stripes;

      for (let r = 0; r < rows; r++) {
        const y = r * rowH;
        // Concrete riser shadow
        ctx.fillStyle = '#383e47';
        ctx.fillRect(0, y, w, rowH * 0.28);

        // Alternating Rossazzurri vertical bands of stadium bucket seats
        for (let s = 0; s < stripes; s++) {
          const isRed = s % 2 === 0;
          const baseCol = isRed ? '#cc272e' : '#146cc8';
          const hiCol = isRed ? '#e54248' : '#2d8ae8';
          ctx.fillStyle = baseCol;
          ctx.fillRect(s * stripeW, y + rowH * 0.28, stripeW + 1, rowH * 0.68);

          // Individual seat highlights
          ctx.fillStyle = hiCol;
          const step = withCataniaMosaic ? 8 : 10;
          for (let sx = s * stripeW + 2; sx < (s + 1) * stripeW - 2; sx += step) {
            ctx.fillRect(sx, y + rowH * 0.34, step - 3, rowH * 0.42);
          }
        }
      }

      // White concrete radial aisle stairways
      ctx.fillStyle = '#d5dbe2';
      const aisleCount = withCataniaMosaic ? 6 : 3;
      for (let a = 1; a <= aisleCount; a++) {
        const ax = (w / (aisleCount + 1)) * a;
        ctx.fillRect(ax - 5, 0, 10, h);
        ctx.fillStyle = '#f2c14e';
        ctx.fillRect(ax - 1.5, 0, 3, h);
        ctx.fillStyle = '#d5dbe2';
      }

      // Tribuna B signature "CATANIA" mosaic + vintage crest accent (2023-2024 renovation)
      if (withCataniaMosaic) {
        ctx.save();
        // Dark crisp halo band behind white seat mosaic letters
        ctx.fillStyle = 'rgba(14, 34, 68, 0.58)';
        ctx.fillRect(w * 0.16, h * 0.26, w * 0.68, h * 0.48);

        // Rossazzurri crest shield on left & right of wordmark
        const drawCrest = (cx: number, cy: number) => {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(cx, cy - 38);
          ctx.lineTo(cx + 30, cy - 22);
          ctx.lineTo(cx + 24, cy + 20);
          ctx.lineTo(cx, cy + 40);
          ctx.lineTo(cx - 24, cy + 20);
          ctx.lineTo(cx - 30, cy - 22);
          ctx.closePath();
          ctx.fillStyle = '#d4292f';
          ctx.fill();
          ctx.save();
          ctx.clip();
          ctx.fillStyle = '#136ac8';
          ctx.fillRect(cx, cy - 40, 34, 84);
          ctx.restore();
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#f4d36a';
          ctx.stroke();
          // Stylized Liotru elephant silhouette dot
          ctx.fillStyle = '#f7f9fc';
          ctx.beginPath();
          ctx.arc(cx, cy + 2, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        };
        drawCrest(w * 0.22, h * 0.5);
        drawCrest(w * 0.78, h * 0.5);

        ctx.font = '900 94px "Space Grotesk", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#f5f8fc';
        ctx.fillText('CATANIA', w * 0.5, h * 0.52);
        ctx.restore();
      }
    },
    withCataniaMosaic ? 1 : 2,
    1,
  );
}

/**
 * Famous Via Cifali "50 Volti per il Cibali" street-art mural by Andrea Marusic:
 * 240-meter Rossazzurri tribute wall of legendary Catania FC faces, years & colors.
 */
function createCifaliMuralTexture(): THREE.CanvasTexture {
  return makeCanvasTex(1024, 256, (ctx, w, h) => {
    // Warm Sicilian plaster / lava-grey street wall backdrop
    const bg = ctx.createLinearGradient(0, 0, w, 0);
    bg.addColorStop(0, '#132645');
    bg.addColorStop(0.25, '#8f1f27');
    bg.addColorStop(0.5, '#13498f');
    bg.addColorStop(0.75, '#a8232c');
    bg.addColorStop(1, '#12294b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Expressive diagonal Rossazzurri street-art brush ribbons
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(218, 44, 52, 0.48)' : 'rgba(24, 122, 224, 0.45)';
      ctx.beginPath();
      const x0 = i * 74 - 40;
      ctx.moveTo(x0, h);
      ctx.lineTo(x0 + 48, 0);
      ctx.lineTo(x0 + 82, 0);
      ctx.lineTo(x0 + 34, h);
      ctx.closePath();
      ctx.fill();
    }

    // Series of 10 stylized pop-art portraits ("50 Volti per il Cibali")
    const portraitPalette = [
      '#f4d5b4', '#e8be96', '#f2cfb0', '#dfb089', '#f5dbc0',
      '#e5ba92', '#f1cea8', '#dcae86', '#f3d7b8', '#e7bd95',
    ];
    const hairPalette = ['#1d1c21', '#2c2520', '#5a5c64', '#1b1a1f', '#3c2e24'];

    const count = 10;
    const cellW = w / count;
    for (let i = 0; i < count; i++) {
      const cx = cellW * (i + 0.5);
      const cy = h * 0.53;

      // Painted aura halo behind each legend
      ctx.fillStyle = i % 2 === 0 ? 'rgba(246, 200, 78, 0.22)' : 'rgba(255, 255, 255, 0.16)';
      ctx.beginPath();
      ctx.arc(cx, cy - 6, 42, 0, Math.PI * 2);
      ctx.fill();

      // Shoulders in Rossazzurri jersey stripes
      ctx.fillStyle = i % 2 === 0 ? '#cc262e' : '#146cc8';
      ctx.beginPath();
      ctx.ellipse(cx, h - 18, 36, 36, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i % 2 === 0 ? '#146cc8' : '#cc262e';
      ctx.fillRect(cx - 10, h - 50, 20, 42);

      // Stylized face silhouette (pop-art stencil style)
      ctx.fillStyle = portraitPalette[i % portraitPalette.length];
      ctx.beginPath();
      ctx.ellipse(cx, cy - 10, 21, 27, 0, 0, Math.PI * 2);
      ctx.fill();

      // Hair crown
      ctx.fillStyle = hairPalette[i % hairPalette.length];
      ctx.beginPath();
      ctx.ellipse(cx, cy - 28, 22, 13, 0, Math.PI, Math.PI * 2);
      ctx.fill();

      // Bold graphic sunglasses / brows & expression strokes
      ctx.fillStyle = '#1b1d24';
      ctx.fillRect(cx - 12, cy - 16, 9, 4);
      ctx.fillRect(cx + 3, cy - 16, 9, 4);
      ctx.fillStyle = '#7a3b34';
      ctx.fillRect(cx - 7, cy + 4, 14, 3);
    }

    // Street-art top frieze & stencil banner "50 VOLTI PER IL CIBALI · 1946 · CATANIA"
    ctx.fillStyle = 'rgba(10, 16, 28, 0.78)';
    ctx.fillRect(0, 0, w, 46);
    ctx.fillStyle = '#d42b32';
    ctx.fillRect(0, 44, w, 4);
    ctx.fillStyle = '#1976d2';
    ctx.fillRect(0, 48, w, 4);

    ctx.font = '800 24px "Space Grotesk", system-ui, sans-serif';
    ctx.fillStyle = '#f6f8fb';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('50 VOLTI PER IL CIBALI  ·  STADIO ANGELO MASSIMINO  ·  CATANIA 1946', w / 2, 24);

    // Concrete wall vertical expansion joints & lower street curb plinth
    ctx.fillStyle = 'rgba(20, 24, 30, 0.35)';
    for (let j = 1; j < 8; j++) {
      ctx.fillRect((w / 8) * j - 1, 52, 2, h - 52);
    }
    ctx.fillStyle = '#5a5f68';
    ctx.fillRect(0, h - 22, w, 22);
  });
}

function createSpediniSignTexture(): THREE.CanvasTexture {
  return makeCanvasTex(1024, 128, (ctx, w, h) => {
    // 1937 Travertine / rationalist limestone frieze
    ctx.fillStyle = '#dfd8c8';
    ctx.fillRect(0, 0, w, h);

    // Rossazzurri racing stripes at top & bottom
    ctx.fillStyle = '#c8262d';
    ctx.fillRect(0, 0, w, 12);
    ctx.fillStyle = '#156ac4';
    ctx.fillRect(0, 12, w, 10);
    ctx.fillStyle = '#156ac4';
    ctx.fillRect(0, h - 22, w, 10);
    ctx.fillStyle = '#c8262d';
    ctx.fillRect(0, h - 12, w, 12);

    ctx.font = '900 44px "Space Grotesk", system-ui, sans-serif';
    ctx.fillStyle = '#1a2333';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('STADIO ANGELO MASSIMINO · CIBALI', w / 2, h / 2 + 2);
  });
}

function createMaxischermoTexture(): THREE.CanvasTexture {
  return makeCanvasTex(512, 256, (ctx, w, h) => {
    // LED screen dark backing
    ctx.fillStyle = '#09111f';
    ctx.fillRect(0, 0, w, h);

    // Top Rossazzurri stadium banner
    ctx.fillStyle = '#c9262e';
    ctx.fillRect(10, 10, w / 2 - 10, 38);
    ctx.fillStyle = '#146cc8';
    ctx.fillRect(w / 2, 10, w / 2 - 10, 38);

    ctx.font = '800 20px "Space Grotesk", system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('STADIO ANGELO MASSIMINO', w / 2, 29);

    // Main illuminated scoreboard
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(18, 62, w - 36, 122);

    ctx.font = '900 46px "Space Grotesk", system-ui, sans-serif';
    ctx.fillStyle = '#53b3ff';
    ctx.textAlign = 'left';
    ctx.fillText('CATANIA', 34, 118);

    ctx.fillStyle = '#ffd166';
    ctx.textAlign = 'center';
    ctx.fillText('3 - 0', w / 2 + 44, 118);

    ctx.font = '700 18px ui-monospace, monospace';
    ctx.fillStyle = '#9fe2ff';
    ctx.textAlign = 'center';
    ctx.fillText('90:00  ·  FORZA ELEFANTE  ·  CIBALI', w / 2, 162);

    // Bottom Rossazzurri LED ticker
    ctx.fillStyle = '#d42b32';
    ctx.fillRect(18, 198, w - 36, 38);
    ctx.font = '800 20px "Space Grotesk", system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText('CATANIA FOOTBALL CLUB · 1946', w / 2, 218);
  });
}

function createLedBoardTexture(): THREE.CanvasTexture {
  return makeCanvasTex(
    1024,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = '#0d1a33';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#cf272e';
      ctx.fillRect(0, 0, w, 10);
      ctx.fillStyle = '#1572d4';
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

export function createStadioMaterials(): StadioMaterials {
  const pitchTex = createPitchTexture();
  const trackTex = createTrackTexture();
  const seatsStdTex = createRossazzurriSeatsTexture(false);
  const seatsMosaicTex = createRossazzurriSeatsTexture(true);
  const muralTex = createCifaliMuralTexture();
  const spediniSignTex = createSpediniSignTexture();
  const maxiTex = createMaxischermoTexture();
  const ledBoardTex = createLedBoardTexture();

  return {
    apronAsphalt: new THREE.MeshStandardMaterial({ color: 0x383c44, roughness: 0.92 }),
    piazzaStone: new THREE.MeshStandardMaterial({ color: 0xb7b2a8, roughness: 0.86 }),
    sidewalkCurb: new THREE.MeshStandardMaterial({ color: 0xc9c3b6, roughness: 0.82 }),
    pitchMat: new THREE.MeshStandardMaterial({ map: pitchTex, roughness: 0.88 }),
    cibalinoPitchMat: new THREE.MeshStandardMaterial({ map: pitchTex, roughness: 0.90 }),
    trackMat: new THREE.MeshStandardMaterial({ map: trackTex, roughness: 0.86 }),
    seatsRossazzurri: new THREE.MeshStandardMaterial({ map: seatsStdTex, roughness: 0.78 }),
    seatsTribunaBMosaic: new THREE.MeshStandardMaterial({ map: seatsMosaicTex, roughness: 0.78 }),
    muralCifaliMat: new THREE.MeshStandardMaterial({ map: muralTex, roughness: 0.82 }),
    spediniSignMat: new THREE.MeshStandardMaterial({ map: spediniSignTex, roughness: 0.76 }),
    maxischermoMat: new THREE.MeshStandardMaterial({
      map: maxiTex,
      emissive: 0xffffff,
      emissiveMap: maxiTex,
      emissiveIntensity: 0.95,
      roughness: 0.35,
    }),
    ledBoardMat: new THREE.MeshStandardMaterial({
      map: ledBoardTex,
      emissive: 0xffffff,
      emissiveMap: ledBoardTex,
      emissiveIntensity: 0.42,
      roughness: 0.42,
    }),
    concrete1937: new THREE.MeshStandardMaterial({ color: 0xd4ccbc, roughness: 0.84 }),
    concreteDark: new THREE.MeshStandardMaterial({ color: 0x676d77, roughness: 0.86 }),
    roofWhite: new THREE.MeshStandardMaterial({ color: 0xe6eaf0, roughness: 0.56, metalness: 0.14 }),
    rossazzurriRed: new THREE.MeshStandardMaterial({ color: 0xcf262e, roughness: 0.62 }),
    rossazzurriBlue: new THREE.MeshStandardMaterial({ color: 0x156bc8, roughness: 0.62 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x2b323d, roughness: 0.48, metalness: 0.68 }),
    skyBoxGlass: new THREE.MeshStandardMaterial({
      color: 0x1e3854,
      emissive: 0x2b5074,
      emissiveIntensity: 0.38,
      roughness: 0.18,
      metalness: 0.52,
    }),
    goalPostWhite: new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.35, metalness: 0.25 }),
    goalNetMat: new THREE.MeshStandardMaterial({
      color: 0xeaf0f8,
      roughness: 0.9,
      transparent: true,
      opacity: 0.46,
      side: THREE.DoubleSide,
    }),
    floodlightLed: new THREE.MeshStandardMaterial({
      color: 0xfff8ea,
      emissive: 0xfff0c8,
      emissiveIntensity: 1.85,
      roughness: 0.25,
    }),
    foliageGreen: new THREE.MeshStandardMaterial({ color: 0x2f6838, roughness: 0.88 }),
    treeTrunk: new THREE.MeshStandardMaterial({ color: 0x5c4432, roughness: 0.92 }),
  };
}
