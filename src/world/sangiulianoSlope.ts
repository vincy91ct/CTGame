import * as THREE from 'three';
import type { AABB, CircleCollider } from './City';
import { clamp, mulberry32 } from '../utils';
import { CATANIA_Z, VIA_ETNEA_HALF_W, etneaWorldToLocal } from './duomoEtneaLayout';
import { getActiveCityNatureCollector } from './natureGlbLoader';

export const SANGIULIANO_Z = CATANIA_Z.quattroCanti; // -480.0
export const SANGIULIANO_HALF_W = 3.5;
export const SANGIULIANO_START_X = -VIA_ETNEA_HALF_W; // -5.5 (Quattro Canti west edge)
export const SANGIULIANO_SUMMIT_X = -96.0; // West edge of Via Etnea hero corridor
export const SANGIULIANO_MAX_CLIMB = 5.4;

/** Smooth 0..1 climb factor westward from Via Etnea (-5.5) up toward Via Crociferi (-96). */
export function sangiulianoSlopeT(x: number): number {
  if (x >= SANGIULIANO_START_X) return 0;
  const raw = clamp(
    (SANGIULIANO_START_X - x) / (SANGIULIANO_START_X - SANGIULIANO_SUMMIT_X),
    0,
    1
  );
  // Smooth ease-in at Quattro Canti and gentle crest at corridor edge
  return raw * raw * (3 - 2 * raw);
}

/** Z-axis envelope blending the ridge height smoothly into adjacent blocks without affecting nearby squares. */
export function sangiulianoZBlend(z: number): number {
  const dz = Math.abs(z - SANGIULIANO_Z);
  if (dz <= 6.5) return 1;
  if (dz >= 40.5) return 0;
  const u = (dz - 6.5) / (40.5 - 6.5);
  return 1 - u * u * (3 - 2 * u);
}

/**
 * Local-space ground elevation (meters above base plane) along the western climb
 * of Via Antonino di Sangiuliano ("La 'Cchianata") inside ETNEA_CORRIDOR_FRAME.
 */
export function sangiulianoClimbOffset(x: number, z: number): number {
  if (x >= SANGIULIANO_START_X || x < -100.0) return 0;
  const zb = sangiulianoZBlend(z);
  if (zb <= 0) return 0;
  return SANGIULIANO_MAX_CLIMB * sangiulianoSlopeT(x) * zb;
}

/** World-space (1:1 Pure North) climb elevation along Salita di Sangiuliano. */
export function sangiulianoClimbOffsetWorld(wx: number, wz: number): number {
  const local = etneaWorldToLocal(wx, wz);
  return sangiulianoClimbOffset(local.x, local.z);
}

/* ─────────────────────────── procedural PBR materials ─────────────────────────── */

const _sgMatCache = new Map<string, THREE.MeshStandardMaterial>();
function cachedMat(
  key: string,
  create: () => THREE.MeshStandardMaterial
): THREE.MeshStandardMaterial {
  let m = _sgMatCache.get(key);
  if (!m) {
    m = create();
    _sgMatCache.set(key, m);
  }
  return m;
}

function makeCanvasTex(
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeat = true,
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

/** Etna volcanic basalt carriageway with staggered stone slabs, tire wear & side drainage gutters. */
function makeBasaltRoadMat(): THREE.MeshStandardMaterial {
  return cachedMat('sg_basalt_road_pbr', () => {
    const rng = mulberry32(9101);
    const rngB = mulberry32(9102);

    const map = makeCanvasTex('sg_basalt_map', 512, 512, (ctx, W, H) => {
      ctx.fillStyle = '#383a42';
      ctx.fillRect(0, 0, W, H);

      const cols = 10;
      const rows = 14;
      const bw = W / cols;
      const bh = H / rows;

      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (bw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const x = c * bw + off;
          const y = r * bh;
          const v = Math.floor((rng() - 0.5) * 20);
          ctx.fillStyle = `rgb(${56 + v}, ${58 + v}, ${65 + v})`;
          ctx.fillRect(x + 1, y + 1, bw - 2, bh - 2);
        }
      }

      // Subtle lighter tire-polish tracks along the uphill driving lane
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0.0, 'rgba(12,12,16,0.38)');
      grad.addColorStop(0.1, 'rgba(12,12,16,0.0)');
      grad.addColorStop(0.28, 'rgba(210,208,200,0.09)');
      grad.addColorStop(0.42, 'rgba(0,0,0,0.0)');
      grad.addColorStop(0.58, 'rgba(0,0,0,0.0)');
      grad.addColorStop(0.72, 'rgba(210,208,200,0.09)');
      grad.addColorStop(0.9, 'rgba(12,12,16,0.0)');
      grad.addColorStop(1.0, 'rgba(12,12,16,0.38)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Volcanic pores & grit
      for (let i = 0; i < 2400; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.09)';
        ctx.fillRect(rng() * W, rng() * H, 2, 2);
      }

      // Basalt slab mortar lines
      ctx.strokeStyle = 'rgba(16,17,22,0.58)';
      ctx.lineWidth = 2.5;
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
    });

    const bump = makeCanvasTex(
      'sg_basalt_bump',
      512,
      512,
      (ctx, W, H) => {
        ctx.fillStyle = '#c0c0c0';
        ctx.fillRect(0, 0, W, H);
        const cols = 10;
        const rows = 14;
        const bw = W / cols;
        const bh = H / rows;
        for (let r = 0; r < rows; r++) {
          const off = (r % 2) * (bw * 0.5);
          for (let c = -1; c <= cols; c++) {
            const lum = Math.floor(170 + (rngB() - 0.5) * 44);
            ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
            ctx.fillRect(c * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
          }
        }
        ctx.strokeStyle = '#262626';
        ctx.lineWidth = 4;
        for (let r = 0; r <= rows; r++) {
          ctx.beginPath();
          ctx.moveTo(0, r * bh);
          ctx.lineTo(W, r * bh);
          ctx.stroke();
        }
      },
      true,
      true
    );

    return new THREE.MeshStandardMaterial({
      map,
      bumpMap: bump,
      bumpScale: 0.055,
      roughness: 0.86,
      metalness: 0.04,
    });
  });
}

function makeStoneBlockMat(
  key: string,
  baseHex: string,
  jointHex: string,
  cols: number,
  rows: number,
  roughness: number,
  seed: number,
  bumpScale = 0.045,
  repX = 1,
  repY = 1
): THREE.MeshStandardMaterial {
  return cachedMat(`sg_stone|${key}`, () => {
    const rng = mulberry32(seed);
    const map = makeCanvasTex(key, 256, 256, (ctx, W, H) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, W, H);
      const bw = W / cols;
      const bh = H / rows;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (bw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const a = (rng() - 0.5) * 0.14;
          ctx.fillStyle = a > 0 ? `rgba(255,250,240,${a})` : `rgba(16,14,12,${-a})`;
          ctx.fillRect(c * bw + off, r * bh, bw, bh);
        }
      }
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
        ctx.fillRect(rng() * W, rng() * H, 2, 2);
      }
      ctx.strokeStyle = jointHex;
      ctx.lineWidth = 2;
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
    });
    const bump = makeCanvasTex(
      `${key}_b`,
      256,
      256,
      (ctx, W, H) => {
        ctx.fillStyle = '#c8c8c8';
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = '#323232';
        ctx.lineWidth = 3;
        const bw = W / cols;
        const bh = H / rows;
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
    map.repeat.set(repX, repY);
    bump.repeat.set(repX, repY);
    return new THREE.MeshStandardMaterial({
      map,
      bumpMap: bump,
      bumpScale,
      roughness,
      metalness: 0.02,
    });
  });
}

function makeStairRailingMat(): THREE.MeshStandardMaterial {
  return cachedMat('sg_stair_railing', () => {
    const tex = makeCanvasTex(
      'sg_stair_railing_tex',
      128,
      128,
      (ctx, W, H) => {
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = '#20242b';
        // Top & bottom horizontal iron bars
        ctx.fillRect(0, 6, W, 9);
        ctx.fillRect(0, H - 14, W, 9);
        ctx.fillRect(0, H * 0.26, W, 4);
        // Tight vertical wrought-iron pickets seen along Salita di Sangiuliano
        for (let x = 6; x < W; x += 12) {
          ctx.fillRect(x, 8, 4, H - 16);
        }
        ctx.strokeStyle = '#20242b';
        ctx.lineWidth = 2.5;
        for (let x = 16; x < W; x += 32) {
          ctx.beginPath();
          ctx.arc(x, H * 0.17, 7, 0, Math.PI * 2);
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

function makeStreetPlaqueMat(key: string, line1: string, line2: string): THREE.MeshStandardMaterial {
  return cachedMat(`sg_plaque|${key}`, () => {
    const tex = makeCanvasTex(
      `plaque_${key}`,
      512,
      192,
      (ctx, W, H) => {
        // Traditional Catanese white marble street plaque with double black border
        ctx.fillStyle = '#ece6d9';
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = '#1e2024';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, W - 16, H - 16);
        ctx.lineWidth = 3;
        ctx.strokeRect(20, 20, W - 40, H - 40);
        ctx.fillStyle = '#1d1f24';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 34px Georgia, serif';
        ctx.fillText(line1, W / 2, H * 0.38);
        ctx.font = '600 28px Georgia, serif';
        ctx.fillText(line2, W / 2, H * 0.68);
      },
      false
    );
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.05 });
  });
}

/* ─────────────────────────── geometry & flora helpers ─────────────────────────── */

/** Exact slope angle around Z axis so a box/bar aligned with X sits flush on the uphill grade. */
function slopeRotZ(x: number): number {
  const dx = 0.25;
  const dy =
    SANGIULIANO_MAX_CLIMB * (sangiulianoSlopeT(x + dx) - sangiulianoSlopeT(x - dx));
  return Math.atan2(dy, 2 * dx);
}

/** Iconic reddish-purple Prunus pissardii / flowering oleander tree lining both sides of Salita di Sangiuliano. */
function addSangiulianoTree(
  group: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  seed: number,
  trunkMat: THREE.Material,
  foliageMats: THREE.Material[]
): void {
  const rng = mulberry32(seed);
  const collector = getActiveCityNatureCollector();
  if (collector) {
    const tints = [0xc97b8c, 0xd992a6, 0xbfd8a8, 0xd48496];
    collector.addTreeByHeight('broadleaf', x, y, z, 4.3 + rng() * 0.9, rng() * Math.PI * 2, seed, tints[seed % tints.length]);
    return;
  }
  const t = new THREE.Group();
  const trunkH = 1.65 + rng() * 0.45;

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.145, trunkH, 8),
    trunkMat
  );
  trunk.position.y = trunkH * 0.5;
  trunk.rotation.z = (rng() - 0.5) * 0.14;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  t.add(trunk);

  // Forked upper branches
  for (const ang of [0, 2.1, 4.2]) {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.06, 0.85, 6), trunkMat);
    br.position.set(Math.cos(ang) * 0.22, trunkH + 0.22, Math.sin(ang) * 0.22);
    br.rotation.z = -Math.cos(ang) * 0.52;
    br.rotation.x = Math.sin(ang) * 0.52;
    t.add(br);
  }

  // Lush multi-cluster burgundy / rose-blossom / deep-green Mediterranean canopy
  const clusters: Array<[number, number, number, number]> = [
    [0, trunkH + 0.95, 0, 1.05],
    [-0.55, trunkH + 0.72, 0.32, 0.76],
    [0.52, trunkH + 0.78, -0.28, 0.8],
    [0.14, trunkH + 0.68, 0.56, 0.7],
    [-0.28, trunkH + 1.12, -0.44, 0.68],
  ];
  for (let i = 0; i < clusters.length; i++) {
    const [cx, cy, cz, r] = clusters[i];
    const mat = foliageMats[(seed + i) % foliageMats.length];
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r * (0.9 + rng() * 0.22), 1), mat);
    puff.scale.set(1.12, 0.82, 1.08);
    puff.position.set(cx, cy, cz);
    puff.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    puff.castShadow = true;
    puff.receiveShadow = true;
    t.add(puff);
  }

  t.position.set(x, y, z);
  group.add(t);
}

/** Ornate double-globe historic Catanese streetlamp along Salita di Sangiuliano. */
function addHistoricSangiulianoLamp(
  group: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  inwardDirZ: number,
  ironMat: THREE.Material,
  globeMat: THREE.Material
): void {
  const l = new THREE.Group();
  // Cast-iron fluted pedestal & tapered column
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.62, 10), ironMat);
  plinth.position.y = 0.31;
  plinth.castShadow = false;
  l.add(plinth);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.12, 3.65, 10), ironMat);
  post.position.y = 0.62 + 1.825;
  post.castShadow = true;
  l.add(post);

  // Decorative collar & twin scrolled arms (one toward carriageway, one toward stepped sidewalk)
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.14, 10), ironMat);
  collar.position.y = 4.22;
  l.add(collar);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.88), ironMat);
  arm.position.set(0, 4.28, inwardDirZ * 0.08);
  l.add(arm);

  for (const dz of [-0.36, 0.44]) {
    const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.04, 0.14, 8), ironMat);
    holder.position.set(0, 4.35, inwardDirZ * dz);
    l.add(holder);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), globeMat);
    globe.position.set(0, 4.55, inwardDirZ * dz);
    l.add(globe);
  }

  // Crown finial sphere
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), globeMat);
  crown.position.set(0, 4.78, 0);
  l.add(crown);

  l.position.set(x, y, z);
  group.add(l);
}

/* ═══════════════════════════════════════════════════════════════════════════
 * MASTER BUILDER: SALITA DI VIA ANTONINO DI SANGIULIANO ("LA 'CCHIANATA")
 * ═══════════════════════════════════════════════════════════════════════════ */

/** Builds the 3D sloped basalt roadway, terraced Prunus/oleander planters, lateral stepped stone staircases, railings, cross-streets & historic streetlamps of Salita di Via Sangiuliano. */
export function buildSalitaSangiuliano(
  group: THREE.Group,
  colliders: AABB[],
  circles: CircleCollider[],
  sidewalkThickness: number
): void {
  const segs = 30;
  const xMin = -98.0;
  const xMax = SANGIULIANO_START_X;
  const span = xMax - xMin;

  // Cross-street center matching Via Etnea corridor: Via Crociferi / Via San Giuseppe (-76)
  const crossXs = [-76.0];
  const crossHalfGap = 4.6;
  const isCrossStreet = (x: number, extraPad = 0): boolean =>
    crossXs.some((cx) => Math.abs(x - cx) < crossHalfGap + extraPad);

  const yRoadAt = (x: number) => 0.052 + SANGIULIANO_MAX_CLIMB * sangiulianoSlopeT(x);
  const yWalkAt = (x: number) => sidewalkThickness + SANGIULIANO_MAX_CLIMB * sangiulianoSlopeT(x);

  // Materials
  const basaltMat = makeBasaltRoadMat();
  const lavaCurbMat = makeStoneBlockMat(
    'sg_lava_curb',
    '#43444b',
    'rgba(16,16,20,0.62)',
    3,
    2,
    0.9,
    9201,
    0.06,
    2,
    1
  );
  const stepTreadMat = makeStoneBlockMat(
    'sg_step_tread',
    '#52535a',
    'rgba(20,20,24,0.52)',
    4,
    2,
    0.88,
    9202,
    0.055
  );
  const limeNoseMat = cachedMat(
    'sg_lime_nose',
    () => new THREE.MeshStandardMaterial({ color: 0xded4c0, roughness: 0.78 })
  );
  const walkSlabMat = makeStoneBlockMat(
    'sg_walk_slab',
    '#bfb6a4',
    'rgba(78,72,62,0.42)',
    4,
    4,
    0.86,
    9203,
    0.04,
    10,
    2
  );
  const stonePlinthMat = makeStoneBlockMat(
    'sg_retaining_plinth',
    '#c6baa0',
    'rgba(96,86,68,0.36)',
    4,
    4,
    0.88,
    9204,
    0.05,
    3,
    2
  );
  const soilMat = cachedMat(
    'sg_soil',
    () => new THREE.MeshStandardMaterial({ color: 0x3f3124, roughness: 0.98 })
  );
  const lineMat = cachedMat(
    'sg_road_line',
    () => new THREE.MeshStandardMaterial({ color: 0xe8e3d5, roughness: 0.82 })
  );
  const ironMat = cachedMat(
    'sg_iron',
    () => new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.42, metalness: 0.65 })
  );
  const globeMat = cachedMat(
    'sg_lamp_globe',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xfff3d4,
        emissive: 0xffc864,
        emissiveIntensity: 1.35,
        roughness: 0.22,
      })
  );
  const trunkMat = makeStoneBlockMat(
    'sg_tree_bark',
    '#4d3c2e',
    'rgba(22,16,10,0.55)',
    2,
    6,
    0.94,
    9208,
    0.07
  );
  const hedgeMat = cachedMat(
    'sg_hedge',
    () => new THREE.MeshStandardMaterial({ color: 0x355c2e, roughness: 0.9 })
  );
  // Signature Prunus pissardii (burgundy-plum) + flowering pink/crimson oleanders seen in real photos
  const foliageMats = [
    cachedMat(
      'sg_foliage_burgundy',
      () => new THREE.MeshStandardMaterial({ color: 0x6e2b36, roughness: 0.84 })
    ),
    cachedMat(
      'sg_foliage_plum',
      () => new THREE.MeshStandardMaterial({ color: 0x873b48, roughness: 0.82 })
    ),
    cachedMat(
      'sg_foliage_blossom',
      () => new THREE.MeshStandardMaterial({ color: 0xb8586d, roughness: 0.8 })
    ),
    cachedMat(
      'sg_foliage_green',
      () => new THREE.MeshStandardMaterial({ color: 0x3c5d33, roughness: 0.86 })
    ),
  ];
  const railMat = makeStairRailingMat();

  const makeSlopedStrip = (
    z0: number,
    z1: number,
    yBase: number,
    mat: THREE.Material,
    uvRepeatX = 16,
    castShadow = false,
    xStart = xMin,
    xEnd = xMax,
    subSegs = segs
  ) => {
    const pos: number[] = [];
    const norm: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const localSpan = xEnd - xStart;

    for (let i = 0; i <= subSegs; i++) {
      const u = i / subSegs;
      const x = xStart + u * localSpan;
      const y = yBase + SANGIULIANO_MAX_CLIMB * sangiulianoSlopeT(x);
      pos.push(x, y, z0, x, y, z1);

      const dx = 0.2;
      const dy =
        SANGIULIANO_MAX_CLIMB * (sangiulianoSlopeT(x + dx) - sangiulianoSlopeT(x - dx));
      const nx = -dy;
      const ny = 2 * dx;
      const inv = 1 / Math.hypot(nx, ny);
      norm.push(nx * inv, ny * inv, 0, nx * inv, ny * inv, 0);
      uv.push(u * uvRepeatX, 0, u * uvRepeatX, 1);

      if (i < subSegs) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        idx.push(a, b, c, b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = castShadow;
    group.add(mesh);
  };

  /* ── 1. Central volcanic basalt carriageway & fixed-angle lane markings ── */
  makeSlopedStrip(
    SANGIULIANO_Z - SANGIULIANO_HALF_W - 0.5,
    SANGIULIANO_Z + SANGIULIANO_HALF_W + 0.5,
    0.052,
    basaltMat,
    24
  );

  // Subtle dashed centerline aligned cleanly to the uphill slope (skipping cross-street boxes)
  for (let x = xMax - 7.5; x >= xMin + 6; x -= 8.8) {
    if (isCrossStreet(x, 1.5)) continue;
    const xm = x - 1.9;
    const ym = yRoadAt(xm) + 0.018;
    const dash = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.022, 0.2), lineMat);
    dash.position.set(xm, ym, SANGIULIANO_Z);
    dash.rotation.z = slopeRotZ(xm);
    dash.receiveShadow = true;
    group.add(dash);
  }

  // Zebra pedestrian crosswalks at Quattro Canti (x = -7.6) & flanking Via Crociferi (-70.6, -81.4)
  for (const zx of [-7.6, -70.6, -81.4]) {
    const zy = yRoadAt(zx) + 0.02;
    const rot = slopeRotZ(zx);
    for (let z = SANGIULIANO_Z - SANGIULIANO_HALF_W + 0.55; z <= SANGIULIANO_Z + SANGIULIANO_HALF_W - 0.55; z += 0.92) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.022, 0.44), lineMat);
      stripe.position.set(zx, zy, z);
      stripe.rotation.z = rot;
      stripe.receiveShadow = true;
      group.add(stripe);
    }
  }

  /* ── 2. Continuous flat base apron + stepped outer pedestrian staircases & terraced planters ── */
  // Segment spans between intersections: Quattro Canti -> Via Crociferi -> Via Osservatorio -> Benedettini
  const streetSegments: Array<[number, number, boolean]> = [
    [-98.0, -81.2, false], // Upper crest west of Via Crociferi
    [-70.8, -11.8, true], // Iconic steep climb ("La 'Cchianata")
    [-11.8, SANGIULIANO_START_X, false], // Quattro Canti transition apron
  ];

  const planterInnerOff = SANGIULIANO_HALF_W + 0.18; // 3.68
  const planterOuterOff = SANGIULIANO_HALF_W + 1.32; // 4.82 (1.14 m wide planter terrace)
  const stairOuterOff = SANGIULIANO_HALF_W + 3.15; // 6.65 (1.83 m wide outer stepped walkway)
  const planterCenterOff = (planterInnerOff + planterOuterOff) * 0.5;
  const planterW = planterOuterOff - planterInnerOff;
  const stairCenterOff = (planterOuterOff + stairOuterOff) * 0.5;
  const stairW = stairOuterOff - planterOuterOff;

  for (const [segStart, segEnd, hasTerraceAndSteps] of streetSegments) {
    const segLen = segEnd - segStart;
    const subSegs = Math.max(4, Math.round(segLen / 3.2));

    for (const side of [-1, 1] as const) {
      const zInner = SANGIULIANO_Z + side * planterInnerOff;
      const zOuter = SANGIULIANO_Z + side * stairOuterOff;

      // Base sloped sidewalk deck beneath steps & planters (prevents any seam gap)
      makeSlopedStrip(
        Math.min(zInner, zOuter),
        Math.max(zInner, zOuter),
        sidewalkThickness + 0.01,
        walkSlabMat,
        Math.max(2, segLen / 4.5),
        true,
        segStart,
        segEnd,
        subSegs
      );

      // Lava-stone roadside curb along this segment
      const curbPieces = Math.max(4, Math.round(segLen / 3.8));
      for (let i = 0; i < curbPieces; i++) {
        const x0 = segStart + (i / curbPieces) * segLen;
        const x1 = segStart + ((i + 1) / curbPieces) * segLen;
        const xm = (x0 + x1) * 0.5;
        const hClimb = SANGIULIANO_MAX_CLIMB * sangiulianoSlopeT(xm);
        const curbH = hClimb + sidewalkThickness + 0.04;
        const curb = new THREE.Mesh(
          new THREE.BoxGeometry(x1 - x0 + 0.08, curbH, 0.34),
          lavaCurbMat
        );
        curb.position.set(xm, curbH * 0.5, SANGIULIANO_Z + side * (SANGIULIANO_HALF_W + 0.16));
        curb.receiveShadow = true;
        curb.castShadow = false;
        group.add(curb);
      }

      if (!hasTerraceAndSteps) continue;

      /* ── 2A. Authentic lateral stepped lava-stone staircases (gradinate di Via Sangiuliano) ── */
      const stepRun = 0.78;
      const stepCount = Math.floor(segLen / stepRun);
      const zStair = SANGIULIANO_Z + side * stairCenterOff;

      for (let i = 0; i < stepCount; i++) {
        const sx = segEnd - (i + 0.5) * stepRun;
        const yLeft = yWalkAt(sx - stepRun * 0.5);
        const yRight = yWalkAt(sx + stepRun * 0.5);
        const rise = Math.max(0.06, yLeft - yRight);
        const stepTop = Math.max(yLeft, yRight) + 0.04;
        const stepBase = Math.min(yLeft, yRight) - 0.14;
        const stepH = stepTop - stepBase;

        // Horizontal lava-stone step block
        const stepMesh = new THREE.Mesh(
          new THREE.BoxGeometry(stepRun + 0.03, stepH, stairW),
          stepTreadMat
        );
        stepMesh.position.set(sx, stepBase + stepH * 0.5, zStair);
        stepMesh.receiveShadow = true;
        stepMesh.castShadow = false;
        group.add(stepMesh);

        // Pale limestone front nosing edge (makes every single step crisp & readable like real photos!)
        if (rise > 0.028) {
          const nose = new THREE.Mesh(
            new THREE.BoxGeometry(0.11, 0.055, stairW + 0.02),
            limeNoseMat
          );
          nose.position.set(sx + stepRun * 0.45, stepTop - 0.018, zStair);
          nose.receiveShadow = true;
          group.add(nose);
        }
      }

      /* ── 2B. Raised terraced planter boxes with hedges & burgundy/pink Prunus trees ── */
      const zPlanter = SANGIULIANO_Z + side * planterCenterOff;
      const boxLen = 6.2;
      const boxCount = Math.max(2, Math.floor((segLen - 2.0) / boxLen));
      const actualBoxLen = (segLen - 2.0) / boxCount;

      for (let i = 0; i < boxCount; i++) {
        const bx0 = segStart + 1.0 + i * actualBoxLen;
        const bx1 = bx0 + actualBoxLen - 0.25;
        const bxm = (bx0 + bx1) * 0.5;
        const bw = bx1 - bx0;
        const yHigh = yWalkAt(bx0);
        const yLow = yWalkAt(bx1);
        const boxTop = yHigh + 0.46;
        const boxBot = yLow - 0.05;
        const boxH = boxTop - boxBot;

        // Lava stone planter wall + pale limestone coping rim + dark soil bed
        const planterWall = new THREE.Mesh(
          new THREE.BoxGeometry(bw, boxH, planterW),
          lavaCurbMat
        );
        planterWall.position.set(bxm, boxBot + boxH * 0.5, zPlanter);
        planterWall.castShadow = false;
        planterWall.receiveShadow = true;
        group.add(planterWall);

        const coping = new THREE.Mesh(
          new THREE.BoxGeometry(bw + 0.08, 0.08, planterW + 0.08),
          limeNoseMat
        );
        coping.position.set(bxm, boxTop + 0.04, zPlanter);
        coping.receiveShadow = true;
        group.add(coping);

        const soil = new THREE.Mesh(
          new THREE.BoxGeometry(bw - 0.24, 0.06, planterW - 0.24),
          soilMat
        );
        soil.position.set(bxm, boxTop + 0.02, zPlanter);
        group.add(soil);

        // Low Mediterranean flowering shrubs along the planter bed
        const planterCollector = getActiveCityNatureCollector();
        if (planterCollector) {
          const shrubCount = Math.max(2, Math.round(bw / 2.2));
          for (let sh = 0; sh < shrubCount; sh++) {
            const sx = bx0 + 0.6 + ((sh + 0.5) / shrubCount) * Math.max(0.5, bw - 1.2);
            planterCollector.add({
              key: (i + sh) % 2 === 0 ? 'bush_flowers' : 'bush',
              x: sx,
              y: boxTop + 0.04,
              z: zPlanter,
              yaw: (i * 1.7 + sh * 2.1) % (Math.PI * 2),
              scale: 0.62,
            });
          }
        } else {
          const hedge = new THREE.Mesh(
            new THREE.BoxGeometry(bw - 0.45, 0.48, planterW - 0.34),
            hedgeMat
          );
          hedge.position.set(bxm, boxTop + 0.26, zPlanter);
          hedge.castShadow = false;
          hedge.receiveShadow = true;
          group.add(hedge);
        }

        // Signature reddish-purple Prunus / flowering oleander tree rising from each terrace
        addSangiulianoTree(
          group,
          bxm,
          boxTop + 0.04,
          zPlanter,
          Math.abs(Math.round(bxm * 13 + side * 71)),
          trunkMat,
          foliageMats
        );

        // Keep collider tight to the planter wall so both road and lateral stairs stay freely walkable
        colliders.push({
          minX: bx0,
          maxX: bx1,
          minZ: zPlanter - planterW * 0.5,
          maxZ: zPlanter + planterW * 0.5,
        });
      }

      /* ── 2C. Wrought-iron railings & inclined handrails flanking the lateral staircases ── */
      const zRail = SANGIULIANO_Z + side * (planterOuterOff + 0.04);
      const railSpan = 5.4;
      const railSegs = Math.max(2, Math.round(segLen / railSpan));
      const rStep = segLen / railSegs;

      for (let i = 0; i < railSegs; i++) {
        const rx0 = segStart + i * rStep;
        const rx1 = rx0 + rStep;
        const rxm = (rx0 + rx1) * 0.5;
        const ry0 = yWalkAt(rx0);
        const ry1 = yWalkAt(rx1);
        const rLen = Math.hypot(rx1 - rx0, ry1 - ry0);
        const rAng = Math.atan2(ry1 - ry0, rx1 - rx0);

        const railPanel = new THREE.Mesh(new THREE.PlaneGeometry(rLen, 0.96), railMat);
        railPanel.position.set(rxm, (ry0 + ry1) * 0.5 + 0.56, zRail);
        railPanel.rotation.z = rAng;
        group.add(railPanel);

        const topHandrail = new THREE.Mesh(new THREE.BoxGeometry(rLen, 0.055, 0.065), ironMat);
        topHandrail.position.set(rxm, (ry0 + ry1) * 0.5 + 1.04, zRail);
        topHandrail.rotation.z = rAng;
        group.add(topHandrail);

        // Vertical cast-iron stanchion post at segment start
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.075, 1.08, 0.075), ironMat);
        post.position.set(rx0, ry0 + 0.54, zRail);
        group.add(post);
      }
    }
  }

  /* ── 3. Sloped retaining walls under adjacent blocks (with clean open gaps at Via Crociferi & Via Osservatorio!) ── */
  for (let i = 0; i < segs; i++) {
    const x0 = xMin + (i / segs) * span;
    const x1 = xMin + ((i + 1) / segs) * span;
    const xm = (x0 + x1) * 0.5;
    if (isCrossStreet(xm, 0.4)) continue; // Leave cross-streets completely open!

    const segW = Math.abs(x1 - x0) + 0.14;
    const hClimb = SANGIULIANO_MAX_CLIMB * sangiulianoSlopeT(xm);
    if (hClimb < 0.04) continue;

    for (const zWall of [SANGIULIANO_Z - 16.5, SANGIULIANO_Z + 16.5]) {
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(segW, hClimb + 0.5, 19.6),
        stonePlinthMat
      );
      wall.position.set(xm, (hClimb + 0.5) * 0.5, zWall);
      wall.receiveShadow = true;
      group.add(wall);
    }
  }

  /* ── 4. Cross-street connection ramps (Via Crociferi at x=-76 & Via Osservatorio at x=-130) ── */
  for (const crossX of crossXs) {
    const crestY = yRoadAt(crossX);
    for (const dir of [-1, 1] as const) {
      const zStart = SANGIULIANO_Z + dir * (SANGIULIANO_HALF_W + 0.2);
      const zEnd = SANGIULIANO_Z + dir * 39.5;
      const zMid = (zStart + zEnd) * 0.5;
      const len = Math.abs(zEnd - zStart);
      const slopeRad = Math.atan2(crestY - 0.045, len);

      // Sloped basalt roadway ramp
      const ramp = new THREE.Mesh(new THREE.PlaneGeometry(5.6, len), basaltMat);
      ramp.position.set(crossX, (crestY + 0.045) * 0.5, zMid);
      ramp.rotation.order = 'YXZ';
      ramp.rotation.x = -Math.PI / 2 + dir * slopeRad;
      ramp.receiveShadow = true;
      group.add(ramp);

      // Flanking stone sidewalks along Via Crociferi / Via Osservatorio ramps
      for (const xSide of [-3.55, 3.55]) {
        const sw = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.36, len), walkSlabMat);
        sw.position.set(crossX + xSide, (crestY + 0.045) * 0.5 + 0.06, zMid);
        sw.rotation.x = dir * slopeRad;
        sw.receiveShadow = true;
        group.add(sw);
      }

      // Corner lava bollards at the intersection curb radii
      for (const bx of [crossX - 4.1, crossX + 4.1]) {
        const bz = SANGIULIANO_Z + dir * (SANGIULIANO_HALF_W + 0.9);
        const by = yWalkAt(bx);
        const bollard = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.18, 0.78, 10),
          lavaCurbMat
        );
        bollard.position.set(bx, by + 0.39, bz);
        bollard.castShadow = false;
        group.add(bollard);
        circles.push({ x: bx, z: bz, r: 0.22 });
      }
    }
  }

  /* ── 5. Historic Catanese double-globe lamps, overhead street wires & marble street plaques ── */
  const lampXs = [-14.0, -32.0, -50.0, -68.0, -84.0];
  for (const x of lampXs) {
    const baseY = yWalkAt(x);
    for (const side of [-1, 1] as const) {
      const zLamp = SANGIULIANO_Z + side * (planterOuterOff + 0.18);
      addHistoricSangiulianoLamp(group, x, baseY, zLamp, -side, ironMat, globeMat);
      circles.push({ x, z: zLamp, r: 0.32 });
    }

    // Subtle overhead tension wires spanning between opposite Baroque facades (authentic historic center detail!)
    if (x === -32.0 || x === -68.0 || x === -102.0) {
      const wire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 13.8, 5),
        ironMat
      );
      wire.rotation.x = Math.PI / 2;
      wire.position.set(x, baseY + 6.4, SANGIULIANO_Z);
      group.add(wire);
    }
  }

  // Historic marble street-name plaques mounted on sleek iron posts at Quattro Canti & Via Crociferi
  const plaques: Array<[number, number, string, string, string]> = [
    [-11.2, SANGIULIANO_Z - stairOuterOff + 0.3, 'sangiuliano', 'VIA ANTONINO', 'DI SANGIULIANO'],
    [-70.5, SANGIULIANO_Z + stairOuterOff - 0.3, 'crociferi', 'INCROCIO', 'VIA CROCIFERI'],
  ];
  for (const [px, pz, key, l1, l2] of plaques) {
    const py = yWalkAt(px);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 2.85, 8), ironMat);
    pole.position.set(px, py + 1.425, pz);
    group.add(pole);

    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.44, 0.07),
      makeStreetPlaqueMat(key, l1, l2)
    );
    sign.position.set(px, py + 2.75, pz);
    group.add(sign);
    circles.push({ x: px, z: pz, r: 0.2 });
  }
}