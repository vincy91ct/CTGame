import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { VehicleType } from '../config';

export type CarType = VehicleType;

export interface BuiltCar {
  group: THREE.Group;
  /** every wheel — {group, spinner, isFront, lx, lz} (motorcycle has 2) */
  wheels: { group: THREE.Group; spinner: THREE.Group; isFront: boolean; lx: number; lz: number }[];
  lightBar: { left: THREE.Mesh; right: THREE.Mesh } | null;
  taillightMats: THREE.MeshStandardMaterial[];
  bodyMat: THREE.MeshStandardMaterial;
  cabinMat: THREE.MeshStandardMaterial;
  name: CarType;
  dims: {
    width: number;
    length: number;
    /** collision circle radius (traffic + player) */
    bodyR: number;
    /** lateral axle offset from center (for rear wheel FX) */
    rearAxleZ: number;
    /** nose position for smoke FX */
    noseZ: number;
  };
}

// ============================================================================
// PROCEDURAL TEXTURE CACHE & GENERATORS
// ============================================================================

const textureCache = new Map<string, THREE.CanvasTexture>();

function getCachedTexture(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  options?: {
    srgb?: boolean;
    repeatX?: number;
    repeatY?: number;
    anisotropy?: number;
  }
): THREE.CanvasTexture {
  const existing = textureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, width, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (options?.repeatX || options?.repeatY) {
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  }
  if (options?.srgb !== false) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = options?.anisotropy ?? 4;
  tex.needsUpdate = true;

  textureCache.set(key, tex);
  return tex;
}

/** Micro-grana metallizzata per vernice carrozzeria (roughnessMap) */
function getPaintFlakeMap(): THREE.CanvasTexture {
  return getCachedTexture(
    'paint_flake',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#5a5a5a';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 6500; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const v = 65 + Math.floor(Math.random() * 60);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 2, 2);
      }
      // Sottili linee di giunzione pannelli
      ctx.strokeStyle = '#999999';
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 4, w - 8, h - 8);
    },
    { srgb: false, repeatX: 2, repeatY: 2 }
  );
}

/** Battistrada pneumatico (colore + bump) */
function getTireTreadMap(isBump = false): THREE.CanvasTexture {
  return getCachedTexture(
    isBump ? 'tire_tread_bump' : 'tire_tread_color',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = isBump ? '#404040' : '#1c1d20';
      ctx.fillRect(0, 0, w, h);

      // Scanalature longitudinali
      ctx.fillStyle = isBump ? '#101010' : '#101113';
      for (const gx of [w * 0.25, w * 0.5, w * 0.75]) {
        ctx.fillRect(gx - 5, 0, 10, h);
      }

      // Tasselli a spina di pesce
      ctx.strokeStyle = isBump ? '#d0d0d0' : '#2a2c30';
      ctx.lineWidth = 8;
      for (let y = -32; y < h + 32; y += 28) {
        ctx.beginPath();
        ctx.moveTo(8, y);
        ctx.lineTo(w * 0.45, y + 16);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(w - 8, y);
        ctx.lineTo(w * 0.55, y + 16);
        ctx.stroke();
      }
    },
    { srgb: !isBump, repeatX: 1, repeatY: 4 }
  );
}

/** Spalla laterale dello pneumatico */
function getTireSidewallMap(): THREE.CanvasTexture {
  return getCachedTexture('tire_sidewall', 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    ctx.fillStyle = '#1b1c1f';
    ctx.fillRect(0, 0, w, h);

    // Anelli concentrici della spalla
    ctx.strokeStyle = '#2b2d32';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.43, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#141518';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.36, 0, Math.PI * 2);
    ctx.stroke();
  });
}

/** Cerchione in lega a 5 razze */
function getRimMap(): THREE.CanvasTexture {
  return getCachedTexture('alloy_rim', 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;

    // Fondo scuro (interno freno)
    ctx.fillStyle = '#181a1e';
    ctx.fillRect(0, 0, w, h);

    // Disco freno metallico sullo sfondo
    const brakeGrad = ctx.createRadialGradient(cx, cy, 20, cx, cy, w * 0.42);
    brakeGrad.addColorStop(0, '#3a3e45');
    brakeGrad.addColorStop(0.7, '#5c616a');
    brakeGrad.addColorStop(1, '#26292e');
    ctx.fillStyle = brakeGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.42, 0, Math.PI * 2);
    ctx.fill();

    // 5 razze metalliche
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 5; i++) {
      ctx.rotate((Math.PI * 2) / 5);
      const spokeGrad = ctx.createLinearGradient(-16, 0, 16, 0);
      spokeGrad.addColorStop(0, '#9ea4ad');
      spokeGrad.addColorStop(0.5, '#eef2f6');
      spokeGrad.addColorStop(1, '#858b94');
      ctx.fillStyle = spokeGrad;
      ctx.beginPath();
      ctx.moveTo(-14, 18);
      ctx.lineTo(-9, w * 0.44);
      ctx.lineTo(9, w * 0.44);
      ctx.lineTo(14, 18);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Bordo esterno del cerchione
    ctx.strokeStyle = '#dfe4ea';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.45, 0, Math.PI * 2);
    ctx.stroke();

    // Mozzo centrale + bulloni
    ctx.fillStyle = '#cfd5dc';
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#25282e';
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      ctx.fillStyle = '#40454e';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/** Fibra di carbonio intrecciata (per sports / trim) */
function getCarbonFiberMap(): THREE.CanvasTexture {
  return getCachedTexture(
    'carbon_fiber',
    64,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = '#15161a';
      ctx.fillRect(0, 0, w, h);
      const cell = 8;
      for (let y = 0; y < h; y += cell) {
        for (let x = 0; x < w; x += cell) {
          const even = ((x / cell) + (y / cell)) % 2 === 0;
          const grad = ctx.createLinearGradient(x, y, x + cell, y + cell);
          if (even) {
            grad.addColorStop(0, '#2c2f36');
            grad.addColorStop(1, '#141619');
          } else {
            grad.addColorStop(0, '#191b1f');
            grad.addColorStop(1, '#32363e');
          }
          ctx.fillStyle = grad;
          ctx.fillRect(x, y, cell - 1, cell - 1);
        }
      }
    },
    { repeatX: 6, repeatY: 6 }
  );
}

/** Vetro cabina con riflesso diagonale e sfumatura */
function getGlassMap(baseHex: string, pillars = 0): THREE.CanvasTexture {
  return getCachedTexture(`glass_${baseHex}_${pillars}`, 512, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0e151d');
    grad.addColorStop(0.45, baseHex);
    grad.addColorStop(1, '#121922');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Riflessi diagonali morbidi
    ctx.fillStyle = 'rgba(220, 240, 255, 0.14)';
    ctx.beginPath();
    ctx.moveTo(w * 0.12, 0);
    ctx.lineTo(w * 0.28, 0);
    ctx.lineTo(w * 0.1, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(220, 240, 255, 0.08)';
    ctx.beginPath();
    ctx.moveTo(w * 0.55, 0);
    ctx.lineTo(w * 0.65, 0);
    ctx.lineTo(w * 0.48, h);
    ctx.lineTo(w * 0.38, h);
    ctx.closePath();
    ctx.fill();

    // Guarnizione superiore e inferiore
    ctx.fillStyle = '#0c0e11';
    ctx.fillRect(0, 0, w, 12);
    ctx.fillRect(0, h - 12, w, 12);

    // Montanti verticali (es. finestrini bus/van)
    if (pillars > 0) {
      const step = w / pillars;
      ctx.fillStyle = '#14171c';
      for (let i = 1; i < pillars; i++) {
        ctx.fillRect(i * step - 8, 0, 16, h);
      }
    }
  });
}

/** Lente rigata per fari anteriori o fanali posteriori */
function getLightLensMap(kind: 'head' | 'tail' | 'red' | 'blue'): THREE.CanvasTexture {
  return getCachedTexture(`light_lens_${kind}`, 256, 128, (ctx, w, h) => {
    const colors: Record<typeof kind, [string, string]> = {
      head: ['#fffbe6', '#ffd98a'],
      tail: ['#ff4d4d', '#b80000'],
      red: ['#ff5a4f', '#c71208'],
      blue: ['#5ca2ff', '#134eb8'],
    };
    const [c1, c2] = colors[kind];

    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, w * 0.55);
    grad.addColorStop(0, c1);
    grad.addColorStop(1, c2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Griglia ottica Fresnel / LED
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    for (let x = 0; x < w; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    for (let y = 0; y < h; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Cornice scura del faro
    ctx.strokeStyle = '#1b1d22';
    ctx.lineWidth = 10;
    ctx.strokeRect(0, 0, w, h);
  });
}

/** Scacchiera classica per le strisce laterali del Taxi */
function getTaxiCheckerMap(): THREE.CanvasTexture {
  return getCachedTexture(
    'taxi_checker',
    256,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = '#f6c945';
      ctx.fillRect(0, 0, w, h);
      const sq = 32;
      ctx.fillStyle = '#18181c';
      for (let y = 0; y < h; y += sq) {
        for (let x = 0; x < w; x += sq) {
          if (((x / sq) + (y / sq)) % 2 === 0) {
            ctx.fillRect(x, y, sq, sq);
          }
        }
      }
    },
    { repeatX: 5, repeatY: 1 }
  );
}

/** Insegna luminosa TAXI sul tetto */
function getTaxiSignMap(): THREE.CanvasTexture {
  return getCachedTexture('taxi_sign', 256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#ffd54a';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#1b1b1e';
    ctx.lineWidth = 10;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#141417';
    ctx.font = 'bold 68px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TAXI', w / 2, h / 2 + 4);
  });
}

/** Striscia laterale POLICE */
function getPoliceStripeMap(): THREE.CanvasTexture {
  return getCachedTexture('police_stripe', 512, 64, (ctx, w, h) => {
    ctx.fillStyle = '#1d56b8';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f4f7fb';
    ctx.fillRect(0, 0, w, 8);
    ctx.fillRect(0, h - 8, w, 8);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('POLICE', w / 2, h / 2 + 2);
  });
}

/** Pelle/tessuto traforato per sella moto (bumpMap) */
function getLeatherBumpMap(): THREE.CanvasTexture {
  return getCachedTexture(
    'leather_bump',
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#4a4a4a';
      for (let y = 4; y < h; y += 8) {
        for (let x = 4; x < w; x += 8) {
          ctx.beginPath();
          ctx.arc(x, y, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },
    { srgb: false, repeatX: 3, repeatY: 3 }
  );
}

/** Pannelli metallici scanalati per furgone (bumpMap) */
function getRibbedPanelBumpMap(): THREE.CanvasTexture {
  return getCachedTexture(
    'van_ribbed_bump',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let y = 16; y < h; y += 28) {
        ctx.fillStyle = '#b5b5b5';
        ctx.fillRect(0, y, w, 6);
        ctx.fillStyle = '#484848';
        ctx.fillRect(0, y + 6, w, 4);
      }
    },
    { srgb: false, repeatX: 1, repeatY: 1 }
  );
}

/** Porta autobus con vetri e guarnizione centrale */
function getBusDoorMap(): THREE.CanvasTexture {
  return getCachedTexture('bus_door', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#eceff2';
    ctx.fillRect(0, 0, w, h);

    // Finestrini delle due ante
    ctx.fillStyle = '#1e2c38';
    ctx.fillRect(20, 22, 92, 125);
    ctx.fillRect(144, 22, 92, 125);

    // Riflesso sui vetri
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(26, 28, 22, 113);
    ctx.fillRect(150, 28, 22, 113);

    // Guarnizione centrale e bordo
    ctx.fillStyle = '#1c1f24';
    ctx.fillRect(w / 2 - 5, 0, 10, h);
    ctx.strokeStyle = '#252930';
    ctx.lineWidth = 10;
    ctx.strokeRect(0, 0, w, h);
  });
}

// ============================================================================
// MATERIAL HELPERS
// ============================================================================

function makeCarPaintMat(
  color: number,
  opts?: { roughness?: number; metalness?: number; clearcoat?: number; bumpMap?: THREE.Texture; bumpScale?: number }
): THREE.MeshStandardMaterial {
  const flake = getPaintFlakeMap();
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: opts?.roughness ?? 0.32,
    metalness: opts?.metalness ?? 0.28,
    roughnessMap: flake,
    bumpMap: opts?.bumpMap ?? flake,
    bumpScale: opts?.bumpScale ?? 0.008,
    clearcoat: opts?.clearcoat ?? 0.85,
    clearcoatRoughness: 0.14,
  });
}

function makeGlassMat(hex: string, pillars = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshPhysicalMaterial({
    map: getGlassMap(hex, pillars),
    roughness: 0.1,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
}

function headlightMat(): THREE.MeshStandardMaterial {
  const lens = getLightLensMap('head');
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: lens,
    emissive: 0xffedb8,
    emissiveMap: lens,
    emissiveIntensity: 1.65,
    roughness: 0.2,
  });
}

function taillightMat(): THREE.MeshStandardMaterial {
  const lens = getLightLensMap('tail');
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: lens,
    emissive: 0xff1a1a,
    emissiveMap: lens,
    emissiveIntensity: 1.4,
    roughness: 0.25,
  });
}

// ============================================================================
// SHARED GEOMETRY HELPERS
// ============================================================================

function makeWheel(x: number, z: number, radius = 0.42, width = 0.34) {
  const group = new THREE.Group();
  group.position.set(x, radius, z);
  const spinner = new THREE.Group();

  const treadMat = new THREE.MeshStandardMaterial({
    map: getTireTreadMap(false),
    bumpMap: getTireTreadMap(true),
    bumpScale: 0.04,
    roughness: 0.9,
  });
  const sidewallMat = new THREE.MeshStandardMaterial({
    map: getTireSidewallMap(),
    roughness: 0.82,
  });

  // CylinderGeometry usa 3 gruppi materiale: [lato, faccia top, faccia bottom]
  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, width, 20),
    [treadMat, sidewallMat, sidewallMat]
  );
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;

  const hubSideMat = new THREE.MeshStandardMaterial({ color: 0xb0b6be, roughness: 0.35, metalness: 0.6 });
  const rimFaceMat = new THREE.MeshStandardMaterial({
    map: getRimMap(),
    roughness: 0.26,
    metalness: 0.72,
  });

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width + 0.03, 18),
    [hubSideMat, rimFaceMat, rimFaceMat]
  );
  hub.rotation.z = Math.PI / 2;

  spinner.add(tire);
  spinner.add(hub);
  group.add(spinner);
  return { group, spinner };
}

function addRectLight(
  group: THREE.Group,
  mat: THREE.MeshStandardMaterial,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number
) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 1, 0.05), mat);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}

// ============================================================================
// VEHICLE BUILDERS
// ============================================================================

/** standard sedan-like chassis — taxi / sedan / sports / police */
function buildSedanLike(type: CarType): BuiltCar {
  const group = new THREE.Group();

  const palettes: Record<string, { body: number; cabinHex: string; metalness: number }> = {
    taxi: { body: 0xf6c945, cabinHex: '#2c3540', metalness: 0.22 },
    sedan: { body: 0x2b313a, cabinHex: '#2f3d4a', metalness: 0.38 },
    sports: { body: 0xe23232, cabinHex: '#1f232b', metalness: 0.45 },
    police: { body: 0xf4f6f8, cabinHex: '#24313d', metalness: 0.22 },
  };
  const pal = palettes[type] ?? palettes.sedan;

  const bodyMat = makeCarPaintMat(pal.body, { metalness: pal.metalness });
  const cabinMat = makeGlassMat(pal.cabinHex, 0);

  // lower shell (nose = +z)
  const body = new THREE.Mesh(new RoundedBoxGeometry(1.9, 0.62, 3.95, 3, 0.26), bodyMat);
  body.position.y = 0.72;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // hood / trunk inset panels
  const panelMat = makeCarPaintMat(new THREE.Color(pal.body).multiplyScalar(0.86).getHex(), {
    roughness: 0.38,
    metalness: pal.metalness,
    clearcoat: 0.65,
  });
  const hood = new THREE.Mesh(new RoundedBoxGeometry(1.58, 0.12, 1.1, 2, 0.06), panelMat);
  hood.position.set(0, 1.02, 1.35);
  const trunk = new THREE.Mesh(new RoundedBoxGeometry(1.58, 0.12, 0.95, 2, 0.06), panelMat);
  trunk.position.set(0, 1.02, -1.4);
  group.add(hood, trunk);

  // front grille
  const grilleMat = new THREE.MeshStandardMaterial({
    map: getCarbonFiberMap(),
    roughness: 0.45,
    metalness: 0.55,
  });
  addRectLight(group, grilleMat, 0, 0.66, 1.98, 0.86, 0.24, 0.08);

  // cabin
  const cabin = new THREE.Mesh(new RoundedBoxGeometry(1.58, 0.55, 1.9, 3, 0.24), cabinMat);
  cabin.position.set(0, 1.3, -0.22);
  cabin.castShadow = true;
  group.add(cabin);

  // side stripes (specifiche per tipo veicolo)
  let stripeMat: THREE.MeshStandardMaterial;
  if (type === 'taxi') {
    stripeMat = new THREE.MeshStandardMaterial({ map: getTaxiCheckerMap(), roughness: 0.4 });
  } else if (type === 'police') {
    stripeMat = new THREE.MeshStandardMaterial({ map: getPoliceStripeMap(), roughness: 0.35, metalness: 0.15 });
  } else if (type === 'sports') {
    stripeMat = new THREE.MeshStandardMaterial({ map: getCarbonFiberMap(), roughness: 0.3, metalness: 0.35 });
  } else {
    stripeMat = new THREE.MeshStandardMaterial({ color: 0x6c7582, roughness: 0.32, metalness: 0.55 });
  }

  for (const sx of [-0.97, 0.97]) {
    const stripe = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.24, 3.7, 1, 0.03), stripeMat);
    stripe.position.set(sx, 0.78, 0);
    group.add(stripe);
  }

  // wheel arch trim
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1a1b1f, roughness: 0.78, metalness: 0.1 });
  for (const zz of [1.35, -1.35]) {
    for (const xx of [-0.82, 0.82]) {
      const arch = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.5, 0.94, 1, 0.12), trimMat);
      arch.position.set(xx, 0.55, zz);
      group.add(arch);
    }
  }

  // headlights (front = +z)
  const headMat = headlightMat();
  for (const xx of [-0.6, 0.6]) {
    addRectLight(group, headMat, xx, 0.8, 1.97, 0.42, 0.2, 0.16);
  }

  // taillights
  const taillightMats: THREE.MeshStandardMaterial[] = [];
  for (const xx of [-0.58, 0.58]) {
    const tlMat = taillightMat();
    taillightMats.push(tlMat);
    addRectLight(group, tlMat, xx, 0.82, -1.97, 0.46, 0.2, 0.14);
  }

  // wheels
  const fl = makeWheel(-0.82, 1.35);
  const fr = makeWheel(0.82, 1.35);
  const rl = makeWheel(-0.82, -1.35);
  const rr = makeWheel(0.82, -1.35);
  group.add(fl.group, fr.group, rl.group, rr.group);

  let lightBar: BuiltCar['lightBar'] = null;

  if (type === 'police') {
    const barBase = new THREE.Mesh(
      new RoundedBoxGeometry(0.7, 0.22, 0.62, 1, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.45, metalness: 0.4 })
    );
    barBase.position.set(0, 1.66, -0.15);
    group.add(barBase);

    const redLens = getLightLensMap('red');
    const blueLens = getLightLensMap('blue');
    const left = new THREE.Mesh(
      new RoundedBoxGeometry(0.32, 0.16, 0.34, 1, 0.04),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: redLens,
        emissive: 0xff2a1a,
        emissiveMap: redLens,
        emissiveIntensity: 0.3,
        roughness: 0.2,
      })
    );
    left.position.set(-0.17, 1.82, -0.15);

    const right = new THREE.Mesh(
      new RoundedBoxGeometry(0.32, 0.16, 0.34, 1, 0.04),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: blueLens,
        emissive: 0x2a6ae0,
        emissiveMap: blueLens,
        emissiveIntensity: 0.3,
        roughness: 0.2,
      })
    );
    right.position.set(0.17, 1.82, -0.15);
    group.add(left, right);
    lightBar = { left, right };
  }

  if (type === 'taxi') {
    const signTex = getTaxiSignMap();
    const sign = new THREE.Mesh(
      new RoundedBoxGeometry(0.62, 0.26, 0.62, 1, 0.08),
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissive: 0x6b5810,
        emissiveMap: signTex,
        emissiveIntensity: 0.55,
        roughness: 0.3,
      })
    );
    sign.position.set(0, 1.68, -0.35);
    group.add(sign);
  }

  if (type === 'sports') {
    const carbonMat = new THREE.MeshStandardMaterial({
      map: getCarbonFiberMap(),
      roughness: 0.28,
      metalness: 0.4,
    });
    const wing = new THREE.Mesh(new RoundedBoxGeometry(1.72, 0.1, 0.42, 1, 0.04), carbonMat);
    wing.position.set(0, 1.42, -1.88);
    group.add(wing);
    for (const xx of [-0.62, 0.62]) {
      const fin = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.42, 0.3, 1, 0.03), carbonMat);
      fin.position.set(xx, 1.2, -1.84);
      group.add(fin);
    }
    const stripe = new THREE.Mesh(new RoundedBoxGeometry(0.6, 0.1, 3.2, 1, 0.03), carbonMat);
    stripe.position.set(0, 1.06, 0.2);
    group.add(stripe);
  }

  const wheels = [
    { group: fl.group, spinner: fl.spinner, isFront: true, lx: -0.82, lz: 1.35 },
    { group: fr.group, spinner: fr.spinner, isFront: true, lx: 0.82, lz: 1.35 },
    { group: rl.group, spinner: rl.spinner, isFront: false, lx: -0.82, lz: -1.35 },
    { group: rr.group, spinner: rr.spinner, isFront: false, lx: 0.82, lz: -1.35 },
  ];

  group.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
    }
  });

  return {
    group,
    wheels,
    lightBar,
    taillightMats,
    bodyMat,
    cabinMat,
    name: type,
    dims: { width: 1.9, length: 3.95, bodyR: 1.5, rearAxleZ: -1.35, noseZ: 1.95 },
  };
}

/** the bus — long, wide and heavy */
function buildBus(): BuiltCar {
  const group = new THREE.Group();
  const bodyMat = makeCarPaintMat(0xe8912d, { roughness: 0.38, metalness: 0.18, clearcoat: 0.6 });
  const cabinMat = makeGlassMat('#1e2c38', 5);
  const windshieldMat = makeGlassMat('#1e2c38', 0);

  // hull
  const body = new THREE.Mesh(new RoundedBoxGeometry(2.35, 1.72, 7.2, 3, 0.22), bodyMat);
  body.position.y = 1.32;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // window band (dark glass con montanti)
  const band = new THREE.Mesh(new RoundedBoxGeometry(2.38, 0.66, 5.3, 2, 0.12), cabinMat);
  band.position.set(0, 1.72, 0.3);
  band.castShadow = true;
  group.add(band);

  // roof
  const roof = new THREE.Mesh(new RoundedBoxGeometry(2.08, 0.18, 6.6, 2, 0.08), bodyMat);
  roof.position.set(0, 2.24, 0);
  roof.castShadow = true;
  group.add(roof);

  // front windshield
  addRectLight(group, windshieldMat, 0, 1.62, 3.62, 1.9, 0.72, 0.14);

  // side stripes
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x1d2128, roughness: 0.48, metalness: 0.25 });
  for (const sx of [-1.2, 1.2]) {
    addRectLight(group, stripeMat, sx, 0.9, 0, 0.08, 0.4, 7.1);
  }

  // side door con vetri
  const doorMat = new THREE.MeshStandardMaterial({
    map: getBusDoorMap(),
    roughness: 0.32,
    metalness: 0.2,
  });
  addRectLight(group, doorMat, 1.2, 1.25, 2.2, 0.08, 1.3, 1.5);

  // headlights / taillights
  const headMat = headlightMat();
  for (const xx of [-0.78, 0.78]) addRectLight(group, headMat, xx, 0.95, 3.62, 0.44, 0.2, 0.14);
  const taillightMats: THREE.MeshStandardMaterial[] = [];
  for (const xx of [-0.85, 0.85]) {
    const tlMat = taillightMat();
    taillightMats.push(tlMat);
    addRectLight(group, tlMat, xx, 0.95, -3.62, 0.42, 0.22, 0.14);
  }

  // wheels — bigger, chunkier
  const fl = makeWheel(-0.98, 2.45, 0.5, 0.46);
  const fr = makeWheel(0.98, 2.45, 0.5, 0.46);
  const rl = makeWheel(-0.98, -2.45, 0.5, 0.46);
  const rr = makeWheel(0.98, -2.45, 0.5, 0.46);
  group.add(fl.group, fr.group, rl.group, rr.group);

  const wheels = [
    { group: fl.group, spinner: fl.spinner, isFront: true, lx: -0.98, lz: 2.45 },
    { group: fr.group, spinner: fr.spinner, isFront: true, lx: 0.98, lz: 2.45 },
    { group: rl.group, spinner: rl.spinner, isFront: false, lx: -0.98, lz: -2.45 },
    { group: rr.group, spinner: rr.spinner, isFront: false, lx: 0.98, lz: -2.45 },
  ];

  group.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
    }
  });

  return {
    group,
    wheels,
    lightBar: null,
    taillightMats,
    bodyMat,
    cabinMat,
    name: 'bus',
    dims: { width: 2.35, length: 7.2, bodyR: 2.05, rearAxleZ: -2.45, noseZ: 3.55 },
  };
}

/** the van — boxy and tall */
function buildVan(): BuiltCar {
  const group = new THREE.Group();
  const bodyMat = makeCarPaintMat(0xe6e2d8, {
    roughness: 0.4,
    metalness: 0.14,
    clearcoat: 0.55,
    bumpMap: getRibbedPanelBumpMap(),
    bumpScale: 0.015,
  });
  const cabinMat = makeGlassMat('#222832', 2);

  // lower shell
  const body = new THREE.Mesh(new RoundedBoxGeometry(2.0, 0.85, 4.3, 3, 0.2), bodyMat);
  body.position.y = 0.95;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // tall cabin
  const cabin = new THREE.Mesh(new RoundedBoxGeometry(1.9, 0.85, 3.1, 2, 0.16), bodyMat);
  cabin.position.set(0, 1.78, 0.15);
  cabin.castShadow = true;
  group.add(cabin);

  // windshield strip
  const glass = new THREE.Mesh(new RoundedBoxGeometry(1.72, 0.56, 1.3, 2, 0.1), makeGlassMat('#222832', 0));
  glass.position.set(0, 1.72, 1.45);
  group.add(glass);

  // dark window bands along the cabin
  for (const sx of [-0.96, 0.96]) {
    addRectLight(group, cabinMat, sx, 1.78, -0.15, 0.08, 0.5, 2.2);
  }

  // side stripe (teal)
  const stripeMat = makeCarPaintMat(0x2e9a8a, { roughness: 0.35, clearcoat: 0.5 });
  for (const sx of [-1.02, 1.02]) {
    addRectLight(group, stripeMat, sx, 1.05, 0, 0.07, 0.22, 3.9);
  }

  // headlights / taillights
  const headMat = headlightMat();
  for (const xx of [-0.68, 0.68]) addRectLight(group, headMat, xx, 0.88, 2.13, 0.4, 0.2, 0.14);
  const taillightMats: THREE.MeshStandardMaterial[] = [];
  for (const xx of [-0.7, 0.7]) {
    const tlMat = taillightMat();
    taillightMats.push(tlMat);
    addRectLight(group, tlMat, xx, 0.95, -2.13, 0.4, 0.22, 0.14);
  }

  // wheels
  const fl = makeWheel(-0.85, 1.5, 0.46, 0.36);
  const fr = makeWheel(0.85, 1.5, 0.46, 0.36);
  const rl = makeWheel(-0.85, -1.5, 0.46, 0.36);
  const rr = makeWheel(0.85, -1.5, 0.46, 0.36);
  group.add(fl.group, fr.group, rl.group, rr.group);

  const wheels = [
    { group: fl.group, spinner: fl.spinner, isFront: true, lx: -0.85, lz: 1.5 },
    { group: fr.group, spinner: fr.spinner, isFront: true, lx: 0.85, lz: 1.5 },
    { group: rl.group, spinner: rl.spinner, isFront: false, lx: -0.85, lz: -1.5 },
    { group: rr.group, spinner: rr.spinner, isFront: false, lx: 0.85, lz: -1.5 },
  ];

  group.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
    }
  });

  return {
    group,
    wheels,
    lightBar: null,
    taillightMats,
    bodyMat,
    cabinMat,
    name: 'van',
    dims: { width: 2.0, length: 4.3, bodyR: 1.7, rearAxleZ: -1.5, noseZ: 2.1 },
  };
}

/** the motorcycle — thin, light and fast */
function buildMotorcycle(): BuiltCar {
  const group = new THREE.Group();
  const bodyMat = makeCarPaintMat(0x2e3338, { roughness: 0.3, metalness: 0.55, clearcoat: 0.7 });
  const cabinMat = new THREE.MeshStandardMaterial({
    color: 0x16181d,
    bumpMap: getLeatherBumpMap(),
    bumpScale: 0.025,
    roughness: 0.72,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd8dfe6, roughness: 0.18, metalness: 0.88 });

  // frame
  const frame = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.26, 1.5, 1, 0.08), bodyMat);
  frame.position.set(0, 0.66, 0.08);
  group.add(frame);

  // fuel tank (yellow metallizzato lucido)
  const tankMat = makeCarPaintMat(0xffd166, { roughness: 0.22, metalness: 0.35, clearcoat: 1.0 });
  const tank = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.3, 0.8, 1, 0.12), tankMat);
  tank.position.set(0, 0.88, 0.42);
  group.add(tank);

  // seat (pelle traforata)
  const seat = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.2, 0.9, 1, 0.08), cabinMat);
  seat.position.set(0, 0.98, -0.38);
  group.add(seat);

  // front fork (cromata)
  const fork = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.75, 0.13, 1, 0.05), chromeMat);
  fork.position.set(0, 0.82, 1.02);
  fork.rotation.x = 0.42;
  group.add(fork);

  // handlebar
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.58, 10), chromeMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 1.18, 1.02);
  group.add(bar);

  // headlight
  const headMat = headlightMat();
  addRectLight(group, headMat, 0, 1.06, 1.22, 0.3, 0.2, 0.16);

  // tail + fender
  const tail = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.16, 0.5, 1, 0.06), bodyMat);
  tail.position.set(0, 0.86, -1.08);
  group.add(tail);
  const taillightMats: THREE.MeshStandardMaterial[] = [];
  const tlMat = taillightMat();
  taillightMats.push(tlMat);
  addRectLight(group, tlMat, 0, 0.88, -1.3, 0.22, 0.14, 0.12);

  // wheels — one front, one rear
  const front = makeWheel(0, 1.12, 0.42, 0.24);
  const rear = makeWheel(0, -1.05, 0.46, 0.28);
  group.add(front.group, rear.group);

  const wheels = [
    { group: front.group, spinner: front.spinner, isFront: true, lx: 0, lz: 1.12 },
    { group: rear.group, spinner: rear.spinner, isFront: false, lx: 0, lz: -1.05 },
  ];

  group.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
    }
  });

  return {
    group,
    wheels,
    lightBar: null,
    taillightMats,
    bodyMat,
    cabinMat,
    name: 'motorcycle',
    dims: { width: 1.05, length: 2.5, bodyR: 1.0, rearAxleZ: -1.05, noseZ: 1.2 },
  };
}

export function buildCar(type: CarType): BuiltCar {
  if (type === 'bus') return buildBus();
  if (type === 'van') return buildVan();
  if (type === 'motorcycle') return buildMotorcycle();
  return buildSedanLike(type);
}