import * as THREE from 'three';
import { mulberry32 } from '../../utils';

/**
 * Mandatory Catania PBR material specifications & authentic color palettes
 * (Sicilian Baroque / 19th-century palazzi, volcanic Etna basalt paving,
 * Syracuse white limestone trim, dark wrought iron, and Sicilian shutters).
 */
export const CATANIA_PBR_SPEC = {
  basolato: {
    baseColors: ['#222426', '#282b2e', '#2d3033'] as const,
    roughnessMin: 0.75,
    roughnessMax: 0.85,
    roughness: 0.80,
    metalness: 0.04,
  },
  lavaCurb: {
    color: '#26282b',
    roughness: 0.82,
    metalness: 0.04,
  },
  sidewalkLimestone: {
    color: '#d4cfc5',
    roughness: 0.76,
    metalness: 0.02,
  },
  sidewalkLava: {
    color: '#4e5257',
    roughness: 0.83,
    metalness: 0.03,
  },
  plasterPalette: [
    '#d8c39e', // Ocra chiaro
    '#e6d5b8', // Giallo pallido
    '#d9b8a9', // Rosa antico tenue
    '#cfd2d4', // Grigio chiaro
  ] as const,
  limestoneTrim: {
    color: '#f0ede6',
    roughness: 0.70,
    metalness: 0.02,
  },
  wroughtIron: {
    color: '#1f2226',
    metalness: 0.80,
    roughness: 0.40,
  },
  shutters: {
    sicilianGreen: '#243b2c',
    woodBrown: '#5a3d28',
    roughness: 0.68,
    metalness: 0.04,
  },
} as const;

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function heightCanvasToNormalTexture(heightCanvas: HTMLCanvasElement, strength = 2.6): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const [outCanvas, outCtx] = makeCanvas(w, h);
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      dst[idx] = clampByte((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = clampByte((dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = clampByte((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);

  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

interface BasolatoMaps {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

let _basolatoMaps: BasolatoMaps | null = null;

/**
 * Procedural Etna Volcanic Basolato Lavico PBR texture suite:
 * Staggered rectangular basalt paving slabs (#222426 - #2d3033), recessed joints,
 * volcanic micro-porosity, Sobel normal map, and calibrated roughness map (0.75-0.85).
 */
export function getBasolatoLavicoMaps(): BasolatoMaps {
  if (_basolatoMaps) return _basolatoMaps;

  const W = 512;
  const H = 512;
  const rng = mulberry32(42173);

  const [albedoCanvas, aCtx] = makeCanvas(W, H);
  const [heightCanvas, hCtx] = makeCanvas(W, H);
  const [roughCanvas, rCtx] = makeCanvas(W, H);

  // Dark volcanic sand/mortar bed in joints
  aCtx.fillStyle = '#181a1c';
  aCtx.fillRect(0, 0, W, H);
  hCtx.fillStyle = 'rgb(34,34,34)';
  hCtx.fillRect(0, 0, W, H);
  rCtx.fillStyle = 'rgb(228,228,228)'; // ~0.89 in mortar seams
  rCtx.fillRect(0, 0, W, H);

  const rows = 8;
  const cols = 4;
  const rowH = H / rows;
  const colW = W / cols;
  const joint = 4;
  const basePalette = CATANIA_PBR_SPEC.basolato.baseColors.map(hexToRgb);

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = Math.round(c * colW + offset) + joint * 0.5;
      const y = Math.round(r * rowH) + joint * 0.5;
      const bw = Math.round(colW) - joint;
      const bh = Math.round(rowH) - joint;

      const [br, bg, bb] = basePalette[Math.floor(rng() * basePalette.length)];
      const jitter = (rng() - 0.5) * 10;
      const sr = clampByte(br + jitter);
      const sg = clampByte(bg + jitter);
      const sb = clampByte(bb + jitter);

      // Slab albedo with slight worn center sheen
      const grad = aCtx.createLinearGradient(x, y, x + bw, y + bh);
      grad.addColorStop(0, `rgb(${clampByte(sr + 5)},${clampByte(sg + 5)},${clampByte(sb + 6)})`);
      grad.addColorStop(0.5, `rgb(${sr},${sg},${sb})`);
      grad.addColorStop(1, `rgb(${clampByte(sr - 5)},${clampByte(sg - 5)},${clampByte(sb - 4)})`);
      aCtx.fillStyle = grad;
      aCtx.fillRect(x, y, bw, bh);

      // Subtle bevel highlight inside slab edge
      aCtx.strokeStyle = 'rgba(72,76,82,0.28)';
      aCtx.lineWidth = 1.5;
      aCtx.strokeRect(x + 1, y + 1, bw - 2, bh - 2);

      // Height field: elevated block with slight crown + chamfered edge
      const hVal = clampByte(192 + (rng() - 0.5) * 26);
      hCtx.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
      hCtx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      hCtx.strokeStyle = `rgb(${clampByte(hVal - 55)},${clampByte(hVal - 55)},${clampByte(hVal - 55)})`;
      hCtx.lineWidth = 2;
      hCtx.strokeRect(x + 1, y + 1, bw - 2, bh - 2);

      // Roughness calibrated strictly in 0.75..0.85 (191..217)
      const rVal = clampByte((0.75 + rng() * 0.10) * 255);
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.fillRect(x, y, bw, bh);
    }
  }

  // Volcanic vesicular basalt pores & tire-track polish grain
  for (let i = 0; i < 4200; i++) {
    const px = rng() * W;
    const py = rng() * H;
    const sz = 1 + rng() * 2.1;
    const dark = rng() < 0.58;
    aCtx.fillStyle = dark ? 'rgba(18,19,21,0.36)' : 'rgba(66,70,76,0.24)';
    aCtx.fillRect(px, py, sz, sz);
    const hv = dark ? 115 : 228;
    hCtx.fillStyle = `rgba(${hv},${hv},${hv},0.28)`;
    hCtx.fillRect(px, py, sz, sz);
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const normalMap = heightCanvasToNormalTexture(heightCanvas, 2.8);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 4;

  _basolatoMaps = { map, normalMap, roughnessMap };
  return _basolatoMaps;
}

let _basolatoMat: THREE.MeshStandardMaterial | null = null;
let _basolatoMatNoOffset: THREE.MeshStandardMaterial | null = null;
export function getBasolatoLavicoMaterial(polygonOffset = true): THREE.MeshStandardMaterial {
  if (polygonOffset && _basolatoMat) return _basolatoMat;
  if (!polygonOffset && _basolatoMatNoOffset) return _basolatoMatNoOffset;
  const { map, normalMap, roughnessMap } = getBasolatoLavicoMaps();
  const mat = new THREE.MeshStandardMaterial({
    map,
    normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap,
    roughness: 1.0, // Driven by roughnessMap (0.75-0.85)
    metalness: CATANIA_PBR_SPEC.basolato.metalness,
    ...(polygonOffset
      ? { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }
      : {}),
  });
  if (polygonOffset) _basolatoMat = mat;
  else _basolatoMatNoOffset = mat;
  return mat;
}

let _lightweightBasolatoMap: THREE.CanvasTexture | null = null;
let _lightweightBasolatoMat: THREE.MeshStandardMaterial | null = null;

/**
 * High-FPS single-texture pre-baked Etna Basolato Lavico material:
 * - Uniform dark volcanic basalt slabs (#212428 - #2c3035) in staggered 8x4 courses
 *   with baked bevel lighting, subtle volcanic pores, and recessed dark mortar joints.
 * - Strictly NO light side borders or lane stripes.
 * - Strictly NO normalMap / roughnessMap / bumpMap so urban chunk shaders stay fast
 *   and hitch-free across Via Etnea and historic intersections.
 */
export function getLightweightBasolatoLavicoMaterial(polygonOffset = true): THREE.MeshStandardMaterial {
  if (_lightweightBasolatoMat && polygonOffset) return _lightweightBasolatoMat;

  if (!_lightweightBasolatoMap) {
    const W = 256;
    const H = 256;
    const rng = mulberry32(42179);
    const [canvas, ctx] = makeCanvas(W, H);

    // Dark volcanic mortar bed
    ctx.fillStyle = '#15171a';
    ctx.fillRect(0, 0, W, H);

    const rows = 8;
    const cols = 4;
    const rowH = H / rows;
    const colW = W / cols;
    const joint = 2.5;
    const basePalette = ['#212428', '#25282d', '#2a2d33', '#23262a'].map(hexToRgb);

    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (colW * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = Math.round(c * colW + offset) + joint * 0.5;
        const y = Math.round(r * rowH) + joint * 0.5;
        const bw = Math.round(colW) - joint;
        const bh = Math.round(rowH) - joint;

        const [br, bg, bb] = basePalette[Math.floor(rng() * basePalette.length)];
        const jitter = (rng() - 0.5) * 9;
        const sr = clampByte(br + jitter);
        const sg = clampByte(bg + jitter);
        const sb = clampByte(bb + jitter);

        // Pre-baked directional stone shading (subtle top-left sheen, darker bottom-right bevel)
        const grad = ctx.createLinearGradient(x, y, x + bw, y + bh);
        grad.addColorStop(0, `rgb(${clampByte(sr + 8)},${clampByte(sg + 8)},${clampByte(sb + 10)})`);
        grad.addColorStop(0.45, `rgb(${sr},${sg},${sb})`);
        grad.addColorStop(1, `rgb(${clampByte(sr - 7)},${clampByte(sg - 7)},${clampByte(sb - 6)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, bw, bh);

        // Crisp baked top/left stone edge catchlight + bottom/right joint shadow
        ctx.fillStyle = 'rgba(84,90,98,0.22)';
        ctx.fillRect(x + 1, y + 1, bw - 2, 1.5);
        ctx.fillRect(x + 1, y + 1, 1.5, bh - 2);
        ctx.fillStyle = 'rgba(10,11,13,0.34)';
        ctx.fillRect(x + 1, y + bh - 2.5, bw - 2, 1.5);
        ctx.fillRect(x + bw - 2.5, y + 1, 1.5, bh - 2);
      }
    }

    // Fine Etna volcanic basalt micro-grain
    for (let i = 0; i < 1650; i++) {
      const px = rng() * W;
      const py = rng() * H;
      const sz = 1 + rng() * 1.4;
      ctx.fillStyle = rng() < 0.6 ? 'rgba(14,15,18,0.32)' : 'rgba(70,74,82,0.20)';
      ctx.fillRect(px, py, sz, sz);
    }

    const map = new THREE.CanvasTexture(canvas);
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 2;
    _lightweightBasolatoMap = map;
  }

  const mat = new THREE.MeshStandardMaterial({
    map: _lightweightBasolatoMap,
    roughness: 0.85,
    metalness: 0.03,
    ...(polygonOffset
      ? { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }
      : {}),
  });
  if (polygonOffset) _lightweightBasolatoMat = mat;
  return mat;
}

let _lavaCurbMat: THREE.MeshStandardMaterial | null = null;
export function getLavaCurbMaterial(): THREE.MeshStandardMaterial {
  if (_lavaCurbMat) return _lavaCurbMat;
  const { normalMap } = getBasolatoLavicoMaps();
  _lavaCurbMat = new THREE.MeshStandardMaterial({
    color: CATANIA_PBR_SPEC.lavaCurb.color,
    normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: CATANIA_PBR_SPEC.lavaCurb.roughness,
    metalness: CATANIA_PBR_SPEC.lavaCurb.metalness,
  });
  return _lavaCurbMat;
}

let _limestoneSidewalkMat: THREE.MeshStandardMaterial | null = null;
export function getLimestoneSidewalkMaterial(): THREE.MeshStandardMaterial {
  if (_limestoneSidewalkMat) return _limestoneSidewalkMat;

  const W = 256;
  const H = 256;
  const rng = mulberry32(73109);
  const [c, ctx] = makeCanvas(W, H);
  const [hc, hCtx] = makeCanvas(W, H);

  ctx.fillStyle = '#aba69c';
  ctx.fillRect(0, 0, W, H);
  hCtx.fillStyle = 'rgb(70,70,70)';
  hCtx.fillRect(0, 0, W, H);

  const [br, bg, bb] = hexToRgb(CATANIA_PBR_SPEC.sidewalkLimestone.color);
  const tiles = 4;
  const step = W / tiles;
  for (let r = 0; r < tiles; r++) {
    for (let col = 0; col < tiles; col++) {
      const d = (rng() - 0.5) * 14;
      ctx.fillStyle = `rgb(${clampByte(br + d)},${clampByte(bg + d)},${clampByte(bb + d)})`;
      ctx.fillRect(col * step + 2, r * step + 2, step - 4, step - 4);
      const hv = clampByte(200 + (rng() - 0.5) * 18);
      hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.fillRect(col * step + 2, r * step + 2, step - 4, step - 4);
    }
  }
  for (let i = 0; i < 900; i++) {
    const shade = rng() < 0.5 ? 'rgba(95,90,82,0.16)' : 'rgba(245,242,235,0.18)';
    ctx.fillStyle = shade;
    ctx.fillRect(rng() * W, rng() * H, 1.5, 1.5);
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const normalMap = heightCanvasToNormalTexture(hc, 1.6);

  _limestoneSidewalkMat = new THREE.MeshStandardMaterial({
    map,
    normalMap,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: CATANIA_PBR_SPEC.sidewalkLimestone.roughness,
    metalness: CATANIA_PBR_SPEC.sidewalkLimestone.metalness,
  });
  return _limestoneSidewalkMat;
}

let _lavaSidewalkMat: THREE.MeshStandardMaterial | null = null;
export function getLavaSidewalkMaterial(): THREE.MeshStandardMaterial {
  if (_lavaSidewalkMat) return _lavaSidewalkMat;
  const { normalMap } = getBasolatoLavicoMaps();
  _lavaSidewalkMat = new THREE.MeshStandardMaterial({
    color: CATANIA_PBR_SPEC.sidewalkLava.color,
    normalMap,
    normalScale: new THREE.Vector2(0.48, 0.48),
    roughness: CATANIA_PBR_SPEC.sidewalkLava.roughness,
    metalness: CATANIA_PBR_SPEC.sidewalkLava.metalness,
  });
  return _lavaSidewalkMat;
}

let _limestoneTrimMat: THREE.MeshStandardMaterial | null = null;
export function getLimestoneTrimMaterial(): THREE.MeshStandardMaterial {
  if (_limestoneTrimMat) return _limestoneTrimMat;
  _limestoneTrimMat = new THREE.MeshStandardMaterial({
    color: CATANIA_PBR_SPEC.limestoneTrim.color,
    roughness: CATANIA_PBR_SPEC.limestoneTrim.roughness,
    metalness: CATANIA_PBR_SPEC.limestoneTrim.metalness,
  });
  return _limestoneTrimMat;
}

let _wroughtIronMat: THREE.MeshStandardMaterial | null = null;
export function getWroughtIronMaterial(): THREE.MeshStandardMaterial {
  if (_wroughtIronMat) return _wroughtIronMat;
  _wroughtIronMat = new THREE.MeshStandardMaterial({
    color: CATANIA_PBR_SPEC.wroughtIron.color,
    metalness: CATANIA_PBR_SPEC.wroughtIron.metalness,
    roughness: CATANIA_PBR_SPEC.wroughtIron.roughness,
  });
  return _wroughtIronMat;
}

let _shutterMats: [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial] | null = null;
export function getSicilianShutterMaterials(): [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial] {
  if (_shutterMats) return _shutterMats;
  _shutterMats = [
    new THREE.MeshStandardMaterial({
      color: CATANIA_PBR_SPEC.shutters.sicilianGreen,
      roughness: CATANIA_PBR_SPEC.shutters.roughness,
      metalness: CATANIA_PBR_SPEC.shutters.metalness,
    }),
    new THREE.MeshStandardMaterial({
      color: CATANIA_PBR_SPEC.shutters.woodBrown,
      roughness: CATANIA_PBR_SPEC.shutters.roughness + 0.04,
      metalness: CATANIA_PBR_SPEC.shutters.metalness,
    }),
  ];
  return _shutterMats;
}

let _baroquePlasterMats: THREE.MeshStandardMaterial[] | null = null;

/**
 * Generates 4 authentic Sicilian Baroque / 19th-century warm plaster facade materials:
 * light ochre (#d8c39e), pale yellow (#e6d5b8), antique rose (#d9b8a9), and light gray (#cfd2d4),
 * complete with rusticated lava-stone ground floor, Syracuse limestone trim lines, recessed
 * tall window glass panes, and warm interior emissive window glow for night scenes.
 */
export function getBaroquePlasterMaterials(): THREE.MeshStandardMaterial[] {
  if (_baroquePlasterMats) return _baroquePlasterMats;

  _baroquePlasterMats = CATANIA_PBR_SPEC.plasterPalette.map((hex, idx) => {
    const W = 512;
    const H = 512;
    const rng = mulberry32(9100 + idx * 977);
    const [br, bg, bb] = hexToRgb(hex);

    const [albedoC, aCtx] = makeCanvas(W, H);
    const [emissiveC, eCtx] = makeCanvas(W, H);

    // Warm lime plaster base
    aCtx.fillStyle = hex;
    aCtx.fillRect(0, 0, W, H);
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, W, H);

    // Subtle sunlit Mediterranean plaster mottling
    for (let i = 0; i < 1600; i++) {
      const d = (rng() - 0.5) * 16;
      aCtx.fillStyle = `rgba(${clampByte(br + d)},${clampByte(bg + d)},${clampByte(bb + d)},0.25)`;
      aCtx.fillRect(rng() * W, rng() * H, 4 + rng() * 14, 4 + rng() * 12);
    }

    // Ground floor rusticated volcanic/limestone ashlar plinth (bottom 24% of facade)
    const gfH = Math.round(H * 0.24);
    const gfY = H - gfH;
    aCtx.fillStyle = '#c8c2b6';
    aCtx.fillRect(0, gfY, W, gfH);
    aCtx.strokeStyle = 'rgba(72,68,62,0.35)';
    aCtx.lineWidth = 2;
    for (let y = gfY; y < H; y += 20) {
      aCtx.beginPath();
      aCtx.moveTo(0, y);
      aCtx.lineTo(W, y);
      aCtx.stroke();
    }

    // Syracuse limestone cornice & floor stringcourses (marcapiano)
    const floors = 4;
    const upperH = gfY;
    const floorH = upperH / (floors - 1);
    aCtx.fillStyle = CATANIA_PBR_SPEC.limestoneTrim.color;
    aCtx.fillRect(0, 0, W, 16); // Top entablature / cornice
    aCtx.fillStyle = 'rgba(95,88,78,0.34)';
    aCtx.fillRect(0, 16, W, 5); // Under-cornice shadow

    for (let f = 1; f < floors; f++) {
      const sy = Math.round(f * floorH);
      aCtx.fillStyle = CATANIA_PBR_SPEC.limestoneTrim.color;
      aCtx.fillRect(0, sy - 4, W, 8);
      aCtx.fillStyle = 'rgba(85,78,68,0.28)';
      aCtx.fillRect(0, sy + 4, W, 3);
    }

    // Vertical Syracuse limestone corner pilasters (lesene)
    aCtx.fillStyle = CATANIA_PBR_SPEC.limestoneTrim.color;
    aCtx.fillRect(0, 16, 14, gfY - 16);
    aCtx.fillRect(W - 14, 16, 14, gfY - 16);

    // Tall Sicilian French balcony door bays across upper floors
    const bays = 4;
    const bayW = W / bays;
    for (let f = 0; f < floors - 1; f++) {
      const yTop = Math.round(f * floorH) + 26;
      const winH = Math.round(floorH - 36);
      const winW = Math.round(bayW * 0.42);

      for (let b = 0; b < bays; b++) {
        const cx = Math.round((b + 0.5) * bayW);
        const wx = Math.round(cx - winW * 0.5);

        // White limestone baroque frame & triangular/arched pediment
        aCtx.fillStyle = CATANIA_PBR_SPEC.limestoneTrim.color;
        aCtx.fillRect(wx - 7, yTop - 8, winW + 14, winH + 10);
        aCtx.fillRect(wx - 11, yTop - 13, winW + 22, 6);

        // Recessed dark interior glass + wooden muntins
        const isLit = rng() < 0.34;
        aCtx.fillStyle = isLit ? '#4a4337' : '#252b31';
        aCtx.fillRect(wx, yTop, winW, winH);
        aCtx.strokeStyle = '#d8d0c0';
        aCtx.lineWidth = 2;
        aCtx.beginPath();
        aCtx.moveTo(cx, yTop);
        aCtx.lineTo(cx, yTop + winH);
        aCtx.moveTo(wx, yTop + winH * 0.45);
        aCtx.lineTo(wx + winW, yTop + winH * 0.45);
        aCtx.stroke();

        if (isLit) {
          eCtx.fillStyle = '#ffc977';
          eCtx.fillRect(wx + 2, yTop + 2, winW - 4, winH - 4);
        }
      }
    }

    // Ground floor arched commercial storefronts & portoni
    for (let b = 0; b < bays; b++) {
      const cx = Math.round((b + 0.5) * bayW);
      const archW = Math.round(bayW * 0.58);
      const archH = Math.round(gfH * 0.78);
      const ax = Math.round(cx - archW * 0.5);
      const ay = H - archH;

      // Lava stone arch surround
      aCtx.fillStyle = '#383b40';
      aCtx.fillRect(ax - 6, ay - 6, archW + 12, archH + 6);

      // Dark commercial shopfront / timber carriage door
      const shopLit = b % 2 === 0;
      aCtx.fillStyle = shopLit ? '#3c3328' : '#2a241f';
      aCtx.fillRect(ax, ay, archW, archH);
      if (shopLit) {
        eCtx.fillStyle = '#ffb85c';
        eCtx.fillRect(ax + 4, ay + 6, archW - 8, archH - 12);
      }
    }

    const map = new THREE.CanvasTexture(albedoC);
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.ClampToEdgeWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;

    const emissiveMap = new THREE.CanvasTexture(emissiveC);
    emissiveMap.wrapS = THREE.RepeatWrapping;
    emissiveMap.wrapT = THREE.ClampToEdgeWrapping;
    emissiveMap.colorSpace = THREE.SRGBColorSpace;

    return new THREE.MeshStandardMaterial({
      map,
      emissiveMap,
      emissive: new THREE.Color(0xffca7a),
      emissiveIntensity: 0,
      roughness: 0.84,
      metalness: 0.03,
    });
  });

  return _baroquePlasterMats;
}

let _modernPoleMat: THREE.MeshStandardMaterial | null = null;
export function getModernPoleMaterial(): THREE.MeshStandardMaterial {
  if (_modernPoleMat) return _modernPoleMat;
  _modernPoleMat = new THREE.MeshStandardMaterial({
    color: 0x565d66,
    metalness: 0.72,
    roughness: 0.36,
  });
  return _modernPoleMat;
}

let _drainGrateMat: THREE.MeshStandardMaterial | null = null;
export function getDrainGrateMaterial(): THREE.MeshStandardMaterial {
  if (_drainGrateMat) return _drainGrateMat;
  _drainGrateMat = new THREE.MeshStandardMaterial({
    color: 0x22262b,
    metalness: 0.76,
    roughness: 0.48,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  return _drainGrateMat;
}

let _crosswalkMat: THREE.MeshStandardMaterial | null = null;
export function getCrosswalkOverlayMaterial(): THREE.MeshStandardMaterial {
  if (_crosswalkMat) return _crosswalkMat;
  const [c, ctx] = makeCanvas(256, 128);
  ctx.clearRect(0, 0, 256, 128);
  ctx.fillStyle = 'rgba(238,236,228,0.88)';
  const stripes = 6;
  const sw = 256 / (stripes * 2);
  for (let i = 0; i < stripes; i++) {
    ctx.fillRect(Math.round((i * 2 + 0.5) * sw), 10, Math.round(sw), 108);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  _crosswalkMat = new THREE.MeshStandardMaterial({
    map,
    transparent: true,
    roughness: 0.86,
    metalness: 0.02,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  return _crosswalkMat;
}
