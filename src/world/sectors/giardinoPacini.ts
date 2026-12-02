import * as THREE from 'three';
import { mulberry32 } from '../../utils';
import {
  frameGroupPosition,
  transformLocalCollider,
  type LocalBox,
  type OrientedAABB,
} from '../orientedFrame';
import {
  GIARDINO_PACINI_FRAME,
  GIARDINO_PACINI_LAYOUT,
  paciniLocalToWorld,
} from './giardinoPaciniLayout';

/**
 * Real-aligned 1:1 Catania 3D Ensemble for:
 *   1. Giardino Pacini ("Villa 'ê varagghi") — Archi della Marina viaduct, open-air Fiume Amenano
 *      canal & Ponticello, Busto di Giovanni Pacini circular piazzetta, Chiosco Pacini, Fontanella,
 *      manicured raised flowerbeds, wrought-iron perimeter fence with 4 wide open gates, and
 *      Mediterranean ficus, Canary palm, citrus & cypress groves.
 *   2. Piazza Alcalà / Piazza Paolo Borsellino — directly bordering Giardino Pacini's monumental
 *      South Gate, with continuous basalt & travertine paving, circular Fontana di Piazza Alcalà
 *      roundabout, AMTS historic transit canopies, civic stele, palm planters & 5-globe streetlamps.
 */

interface PaciniMats {
  lava: THREE.MeshStandardMaterial;
  basaltTex: THREE.MeshStandardMaterial;
  lime: THREE.MeshStandardMaterial;
  limeTex: THREE.MeshStandardMaterial;
  marble: THREE.MeshStandardMaterial;
  brick: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  gravel: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  soil: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  lampBulb: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  awningA: THREE.MeshStandardMaterial;
  awningB: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  trunk: THREE.MeshStandardMaterial;
  foliageDeep: THREE.MeshStandardMaterial;
  foliageBright: THREE.MeshStandardMaterial;
  foliagePalm: THREE.MeshStandardMaterial;
  flowerRed: THREE.MeshStandardMaterial;
  flowerPink: THREE.MeshStandardMaterial;
  flowerGold: THREE.MeshStandardMaterial;
}

function makeProceduralTex(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  repX: number,
  repY: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  draw(ctx, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repX, repY);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createPaciniMaterials(): PaciniMats {
  const basaltMap = makeProceduralTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#3d4147';
      ctx.fillRect(0, 0, s, s);
      const rng = mulberry32(4117);
      const rows = 8;
      const cols = 4;
      const rh = s / rows;
      const cw = s / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const v = 54 + Math.floor(rng() * 20);
          ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
          ctx.fillRect(c * cw + off + 2, r * rh + 2, cw - 4, rh - 4);
        }
      }
    },
    18,
    18,
  );

  const limeMap = makeProceduralTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#dfd5c3';
      ctx.fillRect(0, 0, s, s);
      const rng = mulberry32(4129);
      const rows = 8;
      const cols = 4;
      const rh = s / rows;
      const cw = s / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const v = 212 + Math.floor(rng() * 18);
          ctx.fillStyle = `rgb(${v},${v - 8},${v - 20})`;
          ctx.fillRect(c * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3);
        }
      }
    },
    10,
    10,
  );

  const brickMap = makeProceduralTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#735043';
      ctx.fillRect(0, 0, s, s);
      const rng = mulberry32(4153);
      const rows = 12;
      const cols = 6;
      const rh = s / rows;
      const cw = s / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const rr = 148 + Math.floor(rng() * 26);
          const gg = 76 + Math.floor(rng() * 18);
          const bb = 58 + Math.floor(rng() * 14);
          ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
          ctx.fillRect(c * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3);
        }
      }
    },
    3,
    3,
  );

  const gravelMap = makeProceduralTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#c8b89b';
      ctx.fillRect(0, 0, s, s);
      const rng = mulberry32(4177);
      for (let i = 0; i < 3200; i++) {
        const x = rng() * s;
        const y = rng() * s;
        const d = 175 + Math.floor(rng() * 44);
        ctx.fillStyle = `rgb(${d},${d - 14},${d - 32})`;
        ctx.fillRect(x, y, 2.2, 2.2);
      }
    },
    14,
    14,
  );

  const grassMap = makeProceduralTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#3f6e39';
      ctx.fillRect(0, 0, s, s);
      const rng = mulberry32(4199);
      for (let i = 0; i < 2800; i++) {
        const x = rng() * s;
        const y = rng() * s;
        const g = 92 + Math.floor(rng() * 42);
        ctx.fillStyle = `rgb(${Math.floor(g * 0.56)},${g},${Math.floor(g * 0.44)})`;
        ctx.fillRect(x, y, 2.4, 2.4);
      }
    },
    10,
    10,
  );

  return {
    lava: new THREE.MeshStandardMaterial({ color: 0x3b3e44, roughness: 0.88, metalness: 0.06 }),
    basaltTex: new THREE.MeshStandardMaterial({ map: basaltMap, roughness: 0.84, metalness: 0.06 }),
    lime: new THREE.MeshStandardMaterial({ color: 0xe6dcc9, roughness: 0.72, metalness: 0.04 }),
    limeTex: new THREE.MeshStandardMaterial({ map: limeMap, roughness: 0.74, metalness: 0.04 }),
    marble: new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.36, metalness: 0.05 }),
    brick: new THREE.MeshStandardMaterial({ map: brickMap, roughness: 0.85, metalness: 0.04 }),
    iron: new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.44, metalness: 0.72 }),
    gravel: new THREE.MeshStandardMaterial({ map: gravelMap, roughness: 0.94, metalness: 0.02 }),
    grass: new THREE.MeshStandardMaterial({ map: grassMap, roughness: 0.92, metalness: 0.02 }),
    soil: new THREE.MeshStandardMaterial({ color: 0x56402e, roughness: 0.96, metalness: 0.0 }),
    water: new THREE.MeshStandardMaterial({
      color: 0x2d89a8,
      roughness: 0.14,
      metalness: 0.18,
      emissive: 0x0b3242,
      emissiveIntensity: 0.28,
    }),
    glass: new THREE.MeshStandardMaterial({
      color: 0x99cadb,
      roughness: 0.16,
      metalness: 0.25,
      transparent: true,
      opacity: 0.58,
    }),
    gold: new THREE.MeshStandardMaterial({ color: 0xd9ad4a, roughness: 0.34, metalness: 0.76 }),
    lampBulb: new THREE.MeshStandardMaterial({
      color: 0xfff3d4,
      emissive: 0xffd27d,
      emissiveIntensity: 0.65,
      roughness: 0.25,
    }),
    terracotta: new THREE.MeshStandardMaterial({ color: 0xc87450, roughness: 0.78, metalness: 0.04 }),
    awningA: new THREE.MeshStandardMaterial({ color: 0xb8382c, roughness: 0.82 }),
    awningB: new THREE.MeshStandardMaterial({ color: 0xf4ead8, roughness: 0.82 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x6f4b2f, roughness: 0.82, metalness: 0.04 }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x5c4636, roughness: 0.92 }),
    foliageDeep: new THREE.MeshStandardMaterial({ color: 0x2f5e32, roughness: 0.86 }),
    foliageBright: new THREE.MeshStandardMaterial({ color: 0x457d3e, roughness: 0.84 }),
    foliagePalm: new THREE.MeshStandardMaterial({ color: 0x3b6e35, roughness: 0.82 }),
    flowerRed: new THREE.MeshStandardMaterial({ color: 0xc93545, roughness: 0.78 }),
    flowerPink: new THREE.MeshStandardMaterial({ color: 0xd95f8c, roughness: 0.78 }),
    flowerGold: new THREE.MeshStandardMaterial({ color: 0xe6a82e, roughness: 0.78 }),
  };
}

function makeSignTexture(title: string, subtitle: string, bg = '#efe7d6', fg = '#231e18'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#9c865b';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 140);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 38px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(title, 256, 66);
  ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#5c4b34';
  ctx.fillText(subtitle, 256, 114);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function addMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  cast = true,
  receive = true,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

function addFiveGlobeLamp(parent: THREE.Object3D, M: PaciniMats, x: number, baseY: number, z: number) {
  const lamp = new THREE.Group();
  lamp.position.set(x, baseY, z);
  addMesh(lamp, new THREE.CylinderGeometry(0.16, 0.24, 0.72, 8), M.iron, 0, 0.36, 0);
  addMesh(lamp, new THREE.CylinderGeometry(0.075, 0.12, 3.65, 8), M.iron, 0, 2.52, 0);
  const globeGeo = new THREE.SphereGeometry(0.16, 8, 6);
  addMesh(lamp, globeGeo, M.lampBulb, 0, 4.55, 0, false, false);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.045, 0.045), M.iron);
    arm.position.set(Math.cos(a) * 0.26, 4.05, Math.sin(a) * 0.26);
    arm.rotation.y = -a;
    lamp.add(arm);
    addMesh(lamp, globeGeo, M.lampBulb, Math.cos(a) * 0.5, 4.22, Math.sin(a) * 0.5, false, false);
  }
  parent.add(lamp);
}

function addParkBench(parent: THREE.Object3D, M: PaciniMats, x: number, baseY: number, z: number, rotY: number) {
  const bench = new THREE.Group();
  bench.position.set(x, baseY, z);
  bench.rotation.y = rotY;
  addMesh(bench, new THREE.BoxGeometry(1.9, 0.08, 0.52), M.wood, 0, 0.48, 0);
  addMesh(bench, new THREE.BoxGeometry(1.9, 0.38, 0.07), M.wood, 0, 0.78, -0.22);
  addMesh(bench, new THREE.BoxGeometry(0.09, 0.48, 0.46), M.iron, -0.78, 0.24, 0);
  addMesh(bench, new THREE.BoxGeometry(0.09, 0.48, 0.46), M.iron, 0.78, 0.24, 0);
  parent.add(bench);
}

function addFenceSegment(
  parent: THREE.Object3D,
  M: PaciniMats,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  baseY: number,
  pushLocalCollider: (box: LocalBox) => void,
) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.6) return;
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;
  const ang = Math.atan2(dx, dz);

  const seg = new THREE.Group();
  seg.position.set(cx, baseY, cz);
  seg.rotation.y = ang;

  // Low Etna lava-stone plinth & limestone coping
  addMesh(seg, new THREE.BoxGeometry(0.46, 0.62, len), M.lava, 0, 0.31, 0);
  addMesh(seg, new THREE.BoxGeometry(0.54, 0.1, len + 0.04), M.lime, 0, 0.67, 0);
  // Top & bottom iron rails
  addMesh(seg, new THREE.BoxGeometry(0.08, 0.06, len), M.iron, 0, 1.85, 0, false, false);
  addMesh(seg, new THREE.BoxGeometry(0.08, 0.05, len), M.iron, 0, 0.92, 0, false, false);

  // Iron balusters spaced every ~1.25 m + stone pilasters every ~6.5 m
  const postCount = Math.max(2, Math.floor(len / 1.25));
  const picketGeo = new THREE.BoxGeometry(0.04, 1.18, 0.04);
  for (let i = 0; i <= postCount; i++) {
    const zp = -len * 0.5 + (i / postCount) * len;
    addMesh(seg, picketGeo, M.iron, 0, 1.32, zp, false, false);
  }
  const pillarSpan = Math.max(1, Math.round(len / 6.5));
  for (let i = 0; i <= pillarSpan; i++) {
    const zp = -len * 0.5 + (i / pillarSpan) * len;
    addMesh(seg, new THREE.BoxGeometry(0.58, 2.08, 0.58), M.lava, 0, 1.04, zp);
    addMesh(seg, new THREE.BoxGeometry(0.68, 0.14, 0.68), M.lime, 0, 2.15, zp);
  }

  parent.add(seg);

  // Axis-aligned local collider matching segment direction
  const halfT = 0.32;
  if (Math.abs(dx) >= Math.abs(dz)) {
    pushLocalCollider({
      minX: Math.min(x0, x1) - 0.15,
      maxX: Math.max(x0, x1) + 0.15,
      minZ: cz - halfT,
      maxZ: cz + halfT,
    });
  } else {
    pushLocalCollider({
      minX: cx - halfT,
      maxX: cx + halfT,
      minZ: Math.min(z0, z1) - 0.15,
      maxZ: Math.max(z0, z1) + 0.15,
    });
  }
}

function addFlowerAiuola(
  parent: THREE.Object3D,
  M: PaciniMats,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  baseY: number,
  rng: () => number,
) {
  const w = maxX - minX;
  const d = maxZ - minZ;
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  // Lava-stone curb border + lush turf mound
  addMesh(parent, new THREE.BoxGeometry(w, 0.24, d), M.lava, cx, baseY + 0.12, cz, false, true);
  addMesh(parent, new THREE.BoxGeometry(w - 0.42, 0.28, d - 0.42), M.grass, cx, baseY + 0.15, cz, false, true);

  // Ornamental Sicilian shrubs & bougainvillea blooms along bed edges
  const shrubGeo = new THREE.DodecahedronGeometry(0.56, 1);
  const flowerMats = [M.flowerRed, M.flowerPink, M.flowerGold];
  const count = Math.max(4, Math.min(10, Math.floor((w * d) / 14)));
  for (let i = 0; i < count; i++) {
    const sx = minX + 0.9 + rng() * Math.max(0.5, w - 1.8);
    const sz = minZ + 0.9 + rng() * Math.max(0.5, d - 1.8);
    const sc = 0.72 + rng() * 0.52;
    const bush = addMesh(
      parent,
      shrubGeo,
      rng() > 0.35 ? M.foliageBright : M.foliageDeep,
      sx,
      baseY + 0.46 * sc,
      sz,
      true,
      true,
    );
    bush.scale.set(sc * 1.15, sc * 0.78, sc * 1.15);
    if (rng() > 0.42) {
      const bloom = addMesh(
        parent,
        shrubGeo,
        flowerMats[Math.floor(rng() * flowerMats.length)],
        sx + (rng() - 0.5) * 0.35,
        baseY + 0.68 * sc,
        sz + (rng() - 0.5) * 0.35,
        false,
        false,
      );
      bloom.scale.setScalar(0.32 * sc);
    }
  }
}

function buildPaciniBustMonument(M: PaciniMats): THREE.Group {
  const g = new THREE.Group();
  // 2-step octagonal basalt base
  addMesh(g, new THREE.CylinderGeometry(2.15, 2.35, 0.24, 8), M.lava, 0, 0.12, 0);
  addMesh(g, new THREE.CylinderGeometry(1.68, 1.82, 0.22, 8), M.lime, 0, 0.35, 0);
  // Classical travertine pedestal with moldings
  addMesh(g, new THREE.BoxGeometry(1.36, 0.22, 1.36), M.lime, 0, 0.56, 0);
  addMesh(g, new THREE.BoxGeometry(1.06, 1.72, 1.06), M.limeTex, 0, 1.52, 0);
  addMesh(g, new THREE.BoxGeometry(1.26, 0.18, 1.26), M.lime, 0, 2.46, 0);
  // Gilded bronze name plaque on south face (facing Piazza Alcalà)
  const plaqueTex = makeSignTexture('GIOVANNI PACINI', '1796 – 1867 · COMPOSITORE');
  addMesh(
    g,
    new THREE.BoxGeometry(0.84, 0.34, 0.05),
    new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.45 }),
    0,
    1.56,
    0.54,
    false,
    false,
  );
  // White Carrara marble bust (socle, draped shoulders, neck & sculpted head)
  addMesh(g, new THREE.CylinderGeometry(0.32, 0.42, 0.24, 12), M.marble, 0, 2.66, 0);
  const torso = addMesh(g, new THREE.SphereGeometry(0.46, 14, 10), M.marble, 0, 3.06, 0);
  torso.scale.set(1.22, 0.92, 0.74);
  addMesh(g, new THREE.CylinderGeometry(0.14, 0.17, 0.24, 10), M.marble, 0, 3.44, 0);
  const head = addMesh(g, new THREE.SphereGeometry(0.24, 14, 12), M.marble, 0, 3.74, 0.02);
  head.scale.set(0.92, 1.14, 0.98);
  return g;
}

function buildChioscoPacini(M: PaciniMats): THREE.Group {
  const g = new THREE.Group();
  // Octagonal stone base & counter
  addMesh(g, new THREE.CylinderGeometry(2.55, 2.7, 0.2, 8), M.lava, 0, 0.1, 0);
  addMesh(g, new THREE.CylinderGeometry(2.22, 2.28, 1.12, 8), M.terracotta, 0, 0.76, 0);
  addMesh(g, new THREE.CylinderGeometry(2.48, 2.48, 0.1, 8), M.marble, 0, 1.36, 0);
  // Corner wrought-iron canopy columns
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    addMesh(g, new THREE.CylinderGeometry(0.06, 0.07, 1.85, 6), M.iron, Math.cos(a) * 2.12, 2.32, Math.sin(a) * 2.12);
  }
  // Striped Mediterranean pagoda canopy & finial
  addMesh(g, new THREE.ConeGeometry(2.98, 1.18, 8), M.awningA, 0, 3.78, 0);
  addMesh(g, new THREE.CylinderGeometry(2.96, 3.04, 0.22, 8), M.awningB, 0, 3.16, 0);
  addMesh(g, new THREE.SphereGeometry(0.18, 10, 8), M.gold, 0, 4.42, 0);
  // Signboard "CHIOSCO PACINI · SELTZ LIMONE E SALE"
  const signTex = makeSignTexture('CHIOSCO PACINI', 'SELTZ · MANDARINO · TAMARINDO', '#1b2733', '#ffd88a');
  addMesh(
    g,
    new THREE.BoxGeometry(2.45, 0.56, 0.08),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 }),
    0,
    2.94,
    2.24,
    false,
    false,
  );
  return g;
}

function buildAlcalaFountain(M: PaciniMats): THREE.Group {
  const g = new THREE.Group();
  const r = GIARDINO_PACINI_LAYOUT.piazzaAlcala.fountainR;
  // Stepped circular lava-stone & travertine outer basin
  addMesh(g, new THREE.CylinderGeometry(r + 0.55, r + 0.75, 0.26, 28), M.lava, 0, 0.13, 0);
  addMesh(g, new THREE.CylinderGeometry(r, r + 0.18, 0.76, 28), M.limeTex, 0, 0.54, 0);
  // Luminous turquoise water basin surface
  addMesh(g, new THREE.CylinderGeometry(r - 0.34, r - 0.34, 0.14, 28), M.water, 0, 0.84, 0, false, true);
  // Central tiered marble pedestal & bowls
  addMesh(g, new THREE.CylinderGeometry(1.55, 1.85, 0.75, 16), M.lime, 0, 1.18, 0);
  addMesh(g, new THREE.CylinderGeometry(2.25, 0.85, 0.42, 20), M.marble, 0, 1.72, 0);
  addMesh(g, new THREE.CylinderGeometry(2.05, 2.05, 0.08, 20), M.water, 0, 1.94, 0, false, false);
  addMesh(g, new THREE.CylinderGeometry(0.56, 0.72, 1.25, 14), M.marble, 0, 2.55, 0);
  addMesh(g, new THREE.CylinderGeometry(1.18, 0.45, 0.32, 16), M.marble, 0, 3.22, 0);
  // Translucent central water plume & crown spray
  addMesh(g, new THREE.ConeGeometry(0.42, 1.55, 12), M.glass, 0, 4.12, 0, false, false);
  addMesh(g, new THREE.SphereGeometry(0.54, 12, 8), M.glass, 0, 4.78, 0, false, false);
  return g;
}

function buildTransitShelter(M: PaciniMats): THREE.Group {
  const g = new THREE.Group();
  // Historic-modern Catania AMTS bus shelter (oriented facing +X into Piazza Paolo Borsellino)
  addMesh(g, new THREE.BoxGeometry(2.1, 0.14, 7.6), M.lava, 0, 0.07, 0, false, true);
  // Slender dark iron structural columns
  for (const zp of [-3.3, 0, 3.3]) {
    addMesh(g, new THREE.CylinderGeometry(0.075, 0.09, 2.95, 8), M.iron, -0.78, 1.54, zp);
    addMesh(g, new THREE.CylinderGeometry(0.06, 0.07, 2.8, 8), M.iron, 0.68, 1.46, zp);
  }
  // Tempered glass rear windbreak panels & canopy roof
  addMesh(g, new THREE.BoxGeometry(0.07, 2.15, 6.4), M.glass, -0.76, 1.55, 0, false, false);
  addMesh(g, new THREE.BoxGeometry(2.35, 0.12, 7.85), M.iron, 0.04, 3.02, 0);
  addMesh(g, new THREE.BoxGeometry(2.05, 0.06, 7.35), M.glass, 0.04, 3.09, 0, false, false);
  // Wooden waiting bench inside shelter
  addMesh(g, new THREE.BoxGeometry(0.48, 0.08, 4.8), M.wood, -0.28, 0.56, 0);
  addMesh(g, new THREE.BoxGeometry(0.08, 0.44, 0.36), M.iron, -0.28, 0.32, -1.9);
  addMesh(g, new THREE.BoxGeometry(0.08, 0.44, 0.36), M.iron, -0.28, 0.32, 1.9);
  // AMTS route totem sign
  const signTex = makeSignTexture('AMTS · BORSELLINO', 'ALIBUS · LIBRINO · LUNGOMARE', '#142436', '#ffd166');
  addMesh(
    g,
    new THREE.BoxGeometry(0.12, 0.54, 1.95),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 }),
    0.82,
    2.62,
    0,
    false,
    false,
  );
  return g;
}

function buildArchiDellaMarina(
  parent: THREE.Object3D,
  M: PaciniMats,
  pushLocalCollider: (box: LocalBox) => void,
) {
  const am = GIARDINO_PACINI_LAYOUT.archiMarina;
  const baseY = GIARDINO_PACINI_LAYOUT.park.baseY;
  const archR = (am.pitch - am.pierW) * 0.5; // 3.55 m clear arch radius (7.1 m passable opening!)
  const spandrelTopY = am.springH + archR + 0.95; // ~9.1 m

  // 7 volcanic lava-stone piers (ONLY piers receive colliders so every arch is 100% passable!)
  const pierGeo = new THREE.BoxGeometry(am.pierW, am.springH + 0.25, am.depth);
  const plinthGeo = new THREE.BoxGeometry(am.pierW + 0.36, 0.92, am.depth + 0.36);
  const impostGeo = new THREE.BoxGeometry(am.pierW + 0.32, 0.3, am.depth + 0.32);

  for (let i = 0; i < am.pierCount; i++) {
    const px = am.firstPierX + i * am.pitch;
    addMesh(parent, plinthGeo, M.lava, px, baseY + 0.46, am.z);
    addMesh(parent, pierGeo, M.lava, px, baseY + am.springH * 0.5, am.z);
    addMesh(parent, impostGeo, M.lime, px, baseY + am.springH + 0.08, am.z);

    pushLocalCollider({
      minX: px - am.pierW * 0.5 - 0.16,
      maxX: px + am.pierW * 0.5 + 0.16,
      minZ: am.z - am.depth * 0.5 - 0.16,
      maxZ: am.z + am.depth * 0.5 + 0.16,
    });
  }

  // Extruded red-brick spandrel bay with genuine passable semicircular arch cutout
  const bayHalfW = am.pitch * 0.5;
  const spandrelH = spandrelTopY - am.springH;
  const spandrelShape = new THREE.Shape();
  spandrelShape.moveTo(-bayHalfW, 0);
  spandrelShape.lineTo(-archR, 0);
  spandrelShape.absarc(0, 0, archR, Math.PI, 0, true);
  spandrelShape.lineTo(bayHalfW, 0);
  spandrelShape.lineTo(bayHalfW, spandrelH);
  spandrelShape.lineTo(-bayHalfW, spandrelH);
  spandrelShape.closePath();

  const spandrelGeo = new THREE.ExtrudeGeometry(spandrelShape, {
    depth: am.depth - 0.08,
    bevelEnabled: false,
    curveSegments: 18,
  });
  spandrelGeo.translate(0, 0, -(am.depth - 0.08) * 0.5);

  const keystoneGeo = new THREE.BoxGeometry(0.46, 0.72, am.depth + 0.24);
  for (let i = 0; i < am.pierCount - 1; i++) {
    const cx = am.firstPierX + (i + 0.5) * am.pitch;
    addMesh(parent, spandrelGeo, M.brick, cx, baseY + am.springH, am.z);
    addMesh(parent, keystoneGeo, M.lime, cx, baseY + am.springH + archR + 0.28, am.z);
  }

  // Continuous upper cornice, stone parapet & railway viaduct deck
  const totalLen = (am.pierCount - 1) * am.pitch + am.pierW + 1.2;
  const midX = am.firstPierX + ((am.pierCount - 1) * am.pitch) * 0.5;
  addMesh(parent, new THREE.BoxGeometry(totalLen, 0.36, am.depth + 0.52), M.lime, midX, baseY + spandrelTopY + 0.18, am.z);
  addMesh(parent, new THREE.BoxGeometry(totalLen, 0.85, 0.32), M.lava, midX, baseY + spandrelTopY + 0.78, am.z - am.depth * 0.5 - 0.08);
  addMesh(parent, new THREE.BoxGeometry(totalLen, 0.85, 0.32), M.lava, midX, baseY + spandrelTopY + 0.78, am.z + am.depth * 0.5 + 0.08);
  addMesh(parent, new THREE.BoxGeometry(totalLen, 0.18, am.depth), M.gravel, midX, baseY + spandrelTopY + 0.42, am.z, false, true);
}

function addInstancedGroves(
  parent: THREE.Object3D,
  M: PaciniMats,
  ficusSpots: readonly [number, number, number][],
  palmSpots: readonly [number, number, number][],
  cypressSpots: readonly [number, number, number][],
  baseY: number,
  pushCircle: (lx: number, lz: number, r: number) => void,
) {
  const dummy = new THREE.Object3D();

  // 1. Umbrella Mediterranean Ficuses (iconic Giardino Pacini shade canopy)
  if (ficusSpots.length > 0) {
    const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.38, 3.6, 8), M.trunk, ficusSpots.length);
    const crownInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(2.65, 1), M.foliageDeep, ficusSpots.length);
    const subCrownInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.95, 1), M.foliageBright, ficusSpots.length);
    trunkInst.castShadow = crownInst.castShadow = subCrownInst.castShadow = true;
    crownInst.receiveShadow = subCrownInst.receiveShadow = true;
    ficusSpots.forEach(([x, z, s], i) => {
      dummy.position.set(x, baseY + 1.8 * s, z);
      dummy.rotation.set(0, i * 1.1, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, baseY + 4.4 * s, z);
      dummy.scale.set(1.25 * s, 0.74 * s, 1.25 * s);
      dummy.updateMatrix();
      crownInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x + 0.7 * s, baseY + 5.1 * s, z - 0.5 * s);
      dummy.scale.set(1.05 * s, 0.68 * s, 1.05 * s);
      dummy.updateMatrix();
      subCrownInst.setMatrixAt(i, dummy.matrix);

      pushCircle(x, z, 0.55 * s);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    subCrownInst.instanceMatrix.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    crownInst.computeBoundingSphere();
    subCrownInst.computeBoundingSphere();
    parent.add(trunkInst, crownInst, subCrownInst);
  }

  // 2. Sicilian Canary Palms (graceful 2-tier arching slender fronds + fibrous crown heart)
  if (palmSpots.length > 0) {
    const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.34, 6.2, 8), M.trunk, palmSpots.length);
    const heartInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.46, 1), M.trunk, palmSpots.length);
    const frondGeo = new THREE.BoxGeometry(0.34, 0.05, 2.75);
    frondGeo.translate(0, 0, 1.32);
    const frondCount = palmSpots.length * 14;
    const frondInst = new THREE.InstancedMesh(frondGeo, M.foliagePalm, frondCount);
    trunkInst.castShadow = frondInst.castShadow = true;
    let fi = 0;
    palmSpots.forEach(([x, z, s], i) => {
      dummy.position.set(x, baseY + 3.1 * s, z);
      dummy.rotation.set(0, i * 0.7, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, baseY + 6.2 * s, z);
      dummy.scale.set(s, 0.85 * s, s);
      dummy.updateMatrix();
      heartInst.setMatrixAt(i, dummy.matrix);

      // Lower drooping ring (8 fronds) + upper arching crown (6 fronds)
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + i * 0.35;
        dummy.position.set(x, baseY + 6.18 * s, z);
        dummy.rotation.set(0.32, a, 0);
        dummy.scale.set(s, s, s * 1.05);
        dummy.updateMatrix();
        frondInst.setMatrixAt(fi++, dummy.matrix);
      }
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + i * 0.35 + 0.3;
        dummy.position.set(x, baseY + 6.38 * s, z);
        dummy.rotation.set(-0.28, a, 0);
        dummy.scale.set(s * 0.88, s, s * 0.84);
        dummy.updateMatrix();
        frondInst.setMatrixAt(fi++, dummy.matrix);
      }

      pushCircle(x, z, 0.48 * s);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    heartInst.instanceMatrix.needsUpdate = true;
    frondInst.instanceMatrix.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    heartInst.computeBoundingSphere();
    frondInst.computeBoundingSphere();
    parent.add(trunkInst, heartInst, frondInst);
  }

  // 3. Tall Italian Cypresses accenting the Amenano canal & Archi della Marina
  if (cypressSpots.length > 0) {
    const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.22, 2.2, 6), M.trunk, cypressSpots.length);
    const coneInst = new THREE.InstancedMesh(new THREE.ConeGeometry(1.05, 6.8, 8), M.foliageDeep, cypressSpots.length);
    coneInst.castShadow = true;
    cypressSpots.forEach(([x, z, s], i) => {
      dummy.position.set(x, baseY + 1.1 * s, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, baseY + 4.9 * s, z);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      coneInst.setMatrixAt(i, dummy.matrix);

      pushCircle(x, z, 0.36 * s);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    coneInst.instanceMatrix.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    coneInst.computeBoundingSphere();
    parent.add(trunkInst, coneInst);
  }
}

/**
 * Mounts the complete real-aligned Giardino Pacini & Piazza Alcalà / Piazza Paolo Borsellino
 * 3D architectural ensemble into the world scene, pushing oriented colliders & circular obstacles.
 */
export function buildGiardinoPaciniAndAlcalaEnsemble(
  parent: THREE.Object3D,
  colliders: OrientedAABB[],
  circles: { x: number; z: number; r: number }[],
): void {
  const M = createPaciniMaterials();
  const rng = mulberry32(202607);
  const pk = GIARDINO_PACINI_LAYOUT.park;
  const pa = GIARDINO_PACINI_LAYOUT.piazzaAlcala;

  const root = new THREE.Group();
  const pos = frameGroupPosition(GIARDINO_PACINI_FRAME);
  root.position.set(pos.x, 0, pos.z);
  root.rotation.y = GIARDINO_PACINI_FRAME.yaw;
  root.name = 'GiardinoPaciniPiazzaAlcalaEnsemble';

  const pushLocalCollider = (box: LocalBox) => {
    colliders.push(transformLocalCollider(box, GIARDINO_PACINI_FRAME));
  };
  const pushLocalCircle = (lx: number, lz: number, r: number) => {
    const w = paciniLocalToWorld(lx, lz);
    circles.push({ x: w.x, z: w.z, r });
  };

  // ============================================================================
  // PART 1: GIARDINO PACINI ("Villa 'ê varagghi" — North Half, lz ∈ [-64, +4])
  // ============================================================================
  const parkW = pk.maxX - pk.minX; // 60 m
  const parkD = pk.maxZ - pk.minZ; // 68 m
  const parkCX = (pk.minX + pk.maxX) * 0.5;
  const parkCZ = (pk.minZ + pk.maxZ) * 0.5;

  // Compacted Mediterranean gravel & travertine pedestrian slab
  addMesh(root, new THREE.BoxGeometry(parkW, pk.baseY, parkD), M.gravel, parkCX, pk.baseY * 0.5, parkCZ, false, true);

  // Main inlaid travertine cross-promenades (N-S Porta Uzeda -> South Gate & E-W Colombo -> Ionica)
  addMesh(root, new THREE.BoxGeometry(7.2, 0.03, parkD - 1.2), M.limeTex, pk.piazzettaX, pk.baseY + 0.015, parkCZ, false, true);
  addMesh(root, new THREE.BoxGeometry(parkW - 1.2, 0.03, 5.4), M.limeTex, parkCX, pk.baseY + 0.015, pk.piazzettaZ, false, true);

  // Iconic Circular Central Piazzetta & Busto di Giovanni Pacini
  addMesh(
    root,
    new THREE.CylinderGeometry(pk.piazzettaR, pk.piazzettaR + 0.18, 0.045, 32),
    M.limeTex,
    pk.piazzettaX,
    pk.baseY + 0.022,
    pk.piazzettaZ,
    false,
    true,
  );
  addMesh(
    root,
    new THREE.RingGeometry(pk.piazzettaR - 0.55, pk.piazzettaR - 0.12, 32),
    M.lava,
    pk.piazzettaX,
    pk.baseY + 0.048,
    pk.piazzettaZ,
    false,
    true,
  ).rotation.x = -Math.PI / 2;

  const bust = buildPaciniBustMonument(M);
  bust.position.set(pk.bustX, pk.baseY + 0.04, pk.bustZ);
  root.add(bust);
  pushLocalCircle(pk.bustX, pk.bustZ, 2.35);

  // Open-air Fiume Amenano volcanic-stone canal (west grove) + arched tunnel mouths + Ponticello
  const canalW = pk.canalMaxX - pk.canalMinX;
  const canalL = pk.canalMaxZ - pk.canalMinZ;
  const canalCX = (pk.canalMinX + pk.canalMaxX) * 0.5;
  const canalCZ = (pk.canalMinZ + pk.canalMaxZ) * 0.5;
  addMesh(root, new THREE.BoxGeometry(canalW, 0.06, canalL), M.water, canalCX, 0.04, canalCZ, false, true);
  // Lava-stone embankments flanking the canal (split cleanly around Ponticello bridge!)
  const northBankL = pk.bridgeMinZ - pk.canalMinZ;
  const southBankL = pk.canalMaxZ - pk.bridgeMaxZ;
  for (const bx of [pk.canalMinX - 0.28, pk.canalMaxX + 0.28]) {
    addMesh(root, new THREE.BoxGeometry(0.56, 0.62, northBankL), M.lava, bx, pk.baseY + 0.24, pk.canalMinZ + northBankL * 0.5);
    addMesh(root, new THREE.BoxGeometry(0.56, 0.62, southBankL), M.lava, bx, pk.baseY + 0.24, pk.bridgeMaxZ + southBankL * 0.5);
  }
  // Colliders preventing walking straight into the deep river channel (except across Ponticello!)
  pushLocalCollider({
    minX: pk.canalMinX - 0.25,
    maxX: pk.canalMaxX + 0.25,
    minZ: pk.canalMinZ,
    maxZ: pk.bridgeMinZ - 0.2,
  });
  pushLocalCollider({
    minX: pk.canalMinX - 0.25,
    maxX: pk.canalMaxX + 0.25,
    minZ: pk.bridgeMaxZ + 0.2,
    maxZ: pk.canalMaxZ,
  });
  // Arched volcanic-stone river portal vaults at north & south tunnel exits
  for (const tz of [pk.canalMinZ + 0.8, pk.canalMaxZ - 0.8]) {
    addMesh(root, new THREE.BoxGeometry(canalW + 1.6, 1.55, 1.5), M.lava, canalCX, pk.baseY + 0.72, tz);
    addMesh(root, new THREE.BoxGeometry(canalW + 1.85, 0.18, 1.68), M.lime, canalCX, pk.baseY + 1.56, tz);
  }

  // Passable Arched Pedestrian Ponticello sull'Amenano (matches giardinoPaciniGroundHeightLocal!)
  const brW = pk.bridgeMaxX - pk.bridgeMinX;
  const brD = pk.bridgeMaxZ - pk.bridgeMinZ;
  const brCX = (pk.bridgeMinX + pk.bridgeMaxX) * 0.5;
  const brCZ = (pk.bridgeMinZ + pk.bridgeMaxZ) * 0.5;
  const brHalfW = brW * 0.5;
  const deckShape = new THREE.Shape();
  deckShape.moveTo(-brHalfW, 0);
  const segs = 12;
  for (let i = 0; i <= segs; i++) {
    const u = -1 + (2 * i) / segs;
    deckShape.lineTo(u * brHalfW, pk.bridgePeakDeltaY * (1 - u * u) + 0.04);
  }
  deckShape.lineTo(brHalfW, 0);
  deckShape.lineTo(1.85, 0);
  deckShape.absarc(0, -0.5, 1.92, 0.28, Math.PI - 0.28, false);
  deckShape.closePath();
  const deckGeo = new THREE.ExtrudeGeometry(deckShape, { depth: brD, bevelEnabled: false });
  deckGeo.translate(0, 0, -brD * 0.5);
  addMesh(root, deckGeo, M.limeTex, brCX, pk.baseY, brCZ);
  // Bridge stone parapets (north & south railings)
  const railShape = new THREE.Shape();
  railShape.moveTo(-brHalfW, 0.04);
  for (let i = 0; i <= segs; i++) {
    const u = -1 + (2 * i) / segs;
    railShape.lineTo(u * brHalfW, pk.bridgePeakDeltaY * (1 - u * u) + 0.92);
  }
  for (let i = segs; i >= 0; i--) {
    const u = -1 + (2 * i) / segs;
    railShape.lineTo(u * brHalfW, pk.bridgePeakDeltaY * (1 - u * u) + 0.04);
  }
  railShape.closePath();
  const railGeo = new THREE.ExtrudeGeometry(railShape, { depth: 0.26, bevelEnabled: false });
  railGeo.translate(0, 0, -0.13);
  addMesh(root, railGeo, M.lime, brCX, pk.baseY, pk.bridgeMinZ + 0.16);
  addMesh(root, railGeo, M.lime, brCX, pk.baseY, pk.bridgeMaxZ - 0.16);

  // Monumental 19th-Century Archi della Marina Railway Viaduct (lz = -52.5)
  buildArchiDellaMarina(root, M, pushLocalCollider);

  // Traditional Catanese Chiosco Pacini & Carved Stone Fontanella
  const chiosco = buildChioscoPacini(M);
  chiosco.position.set(pk.chioscoX, pk.baseY, pk.chioscoZ);
  root.add(chiosco);
  pushLocalCircle(pk.chioscoX, pk.chioscoZ, 2.65);

  const fontanella = new THREE.Group();
  fontanella.position.set(pk.fontanellaX, pk.baseY, pk.fontanellaZ);
  addMesh(fontanella, new THREE.CylinderGeometry(0.76, 0.92, 0.56, 12), M.lava, 0, 0.28, 0);
  addMesh(fontanella, new THREE.CylinderGeometry(0.62, 0.62, 0.08, 12), M.water, 0, 0.55, 0, false, false);
  addMesh(fontanella, new THREE.CylinderGeometry(0.2, 0.26, 1.35, 10), M.lime, 0, 1.05, 0);
  addMesh(fontanella, new THREE.SphereGeometry(0.24, 10, 8), M.lime, 0, 1.82, 0);
  root.add(fontanella);
  pushLocalCircle(pk.fontanellaX, pk.fontanellaZ, 0.95);

  // Lush Manicured Raised Flowerbeds ("Aiuole") in all 4 park quadrants
  addFlowerAiuola(root, M, -27.2, -19.0, -45.5, -31.5, pk.baseY, rng); // NW grove west of Amenano
  addFlowerAiuola(root, M, -27.2, -19.0, -20.5, -1.5, pk.baseY, rng);  // SW grove west of Amenano
  addFlowerAiuola(root, M, -10.2, -2.5, -45.5, -37.2, pk.baseY, rng);  // North-center-west lawn
  addFlowerAiuola(root, M, 7.5, 27.2, -45.5, -31.8, pk.baseY, rng);    // NE palm & ficus grove
  addFlowerAiuola(root, M, -10.2, -2.8, -14.2, -1.8, pk.baseY, rng);   // South-west central lawn
  addFlowerAiuola(root, M, 7.8, 13.8, -18.5, -2.0, pk.baseY, rng);     // South-east lawn beside Chiosco

  // Historic Lava-Stone & Wrought-Iron Perimeter Fence with 4 Wide Open Entrances
  const fMinX = pk.minX + 0.35;
  const fMaxX = pk.maxX - 0.35;
  const fMinZ = pk.minZ + 0.35;
  const fMaxZ = pk.maxZ - 0.25;
  // North boundary (along Via Dusmet — wide monumental gate at [-4.6 .. +4.6])
  addFenceSegment(root, M, fMinX, fMinZ, pk.northGateMinX, fMinZ, pk.baseY, pushLocalCollider);
  addFenceSegment(root, M, pk.northGateMaxX, fMinZ, fMaxX, fMinZ, pk.baseY, pushLocalCollider);
  // South boundary (bordering Piazza Alcalà / Piazza Paolo Borsellino — WIDE South Gate [-6.5 .. +6.5] + East Promenade [+15 .. +24])
  addFenceSegment(root, M, fMinX, fMaxZ, pk.southGateMinX, fMaxZ, pk.baseY, pushLocalCollider);
  addFenceSegment(root, M, pk.southGateMaxX, fMaxZ, pk.southEastGateMinX, fMaxZ, pk.baseY, pushLocalCollider);
  addFenceSegment(root, M, pk.southEastGateMaxX, fMaxZ, fMaxX, fMaxZ, pk.baseY, pushLocalCollider);
  // West boundary (along Via Cristoforo Colombo — West Gate at [-29.5 .. -22.5])
  addFenceSegment(root, M, fMinX, fMinZ, fMinX, pk.sideGateMinZ, pk.baseY, pushLocalCollider);
  addFenceSegment(root, M, fMinX, pk.sideGateMaxZ, fMinX, fMaxZ, pk.baseY, pushLocalCollider);
  // East boundary (along Via Ionica — East Gate at [-29.5 .. -22.5])
  addFenceSegment(root, M, fMaxX, fMinZ, fMaxX, pk.sideGateMinZ, pk.baseY, pushLocalCollider);
  addFenceSegment(root, M, fMaxX, pk.sideGateMaxZ, fMaxX, fMaxZ, pk.baseY, pushLocalCollider);

  // Monumental North & South Gate Pillars with wrought-iron arches & gold signage
  const gatePillarGeo = new THREE.BoxGeometry(0.92, 3.35, 0.92);
  const gateCapGeo = new THREE.BoxGeometry(1.12, 0.24, 1.12);
  const gateFinialGeo = new THREE.SphereGeometry(0.28, 10, 8);
  const paciniSignTex = makeSignTexture('GIARDINO PACINI', "VILLA 'Ê VARAGGHI · CATANIA");
  const paciniSignMat = new THREE.MeshStandardMaterial({ map: paciniSignTex, roughness: 0.45 });

  // North gate pillars & arch
  for (const gx of [pk.northGateMinX, pk.northGateMaxX]) {
    addMesh(root, gatePillarGeo, M.lava, gx, pk.baseY + 1.67, fMinZ);
    addMesh(root, gateCapGeo, M.lime, gx, pk.baseY + 3.45, fMinZ);
    addMesh(root, gateFinialGeo, M.lime, gx, pk.baseY + 3.75, fMinZ);
  }
  const northArchR = (pk.northGateMaxX - pk.northGateMinX) * 0.5;
  addMesh(root, new THREE.TorusGeometry(northArchR, 0.08, 6, 24, Math.PI), M.iron, 0, pk.baseY + 3.45, fMinZ);
  addMesh(root, new THREE.BoxGeometry(3.4, 0.82, 0.12), paciniSignMat, 0, pk.baseY + 3.45 + northArchR * 0.52, fMinZ);

  // Wide South Gate pillars & wrought-iron arch opening directly onto Piazza Alcalà / Paolo Borsellino!
  for (const gx of [pk.southGateMinX, pk.southGateMaxX]) {
    addMesh(root, gatePillarGeo, M.lava, gx, pk.baseY + 1.67, fMaxZ);
    addMesh(root, gateCapGeo, M.lime, gx, pk.baseY + 3.45, fMaxZ);
    addMesh(root, gateFinialGeo, M.lime, gx, pk.baseY + 3.75, fMaxZ);
  }
  const southArchR = (pk.southGateMaxX - pk.southGateMinX) * 0.5;
  addMesh(root, new THREE.TorusGeometry(southArchR, 0.085, 6, 28, Math.PI), M.iron, 0, pk.baseY + 3.45, fMaxZ);
  addMesh(root, new THREE.BoxGeometry(3.6, 0.86, 0.12), paciniSignMat, 0, pk.baseY + 3.45 + southArchR * 0.48, fMaxZ);

  // Park Benches & 5-Globe Streetlamps around Central Piazzetta & walkways
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const bx = pk.piazzettaX + Math.cos(a) * (pk.piazzettaR - 1.35);
    const bz = pk.piazzettaZ + Math.sin(a) * (pk.piazzettaR - 1.35);
    addParkBench(root, M, bx, pk.baseY + 0.04, bz, -a + Math.PI / 2);
  }
  addParkBench(root, M, 6.2, pk.baseY, -5.0, -Math.PI / 2);
  addParkBench(root, M, -2.5, pk.baseY, -5.0, Math.PI / 2);

  for (const [lx, lz] of [
    [-7.5, -58.5],
    [11.5, -58.5],
    [-8.5, -32.0],
    [12.5, -32.0],
    [-8.5, -18.5],
    [12.5, -18.5],
    [-8.5, -1.5],
    [12.5, -1.5],
  ] as const) {
    addFiveGlobeLamp(root, M, lx, pk.baseY, lz);
  }

  // ============================================================================
  // PART 2: PIAZZA ALCALÀ / PIAZZA PAOLO BORSELLINO (South Half, lz ∈ [+4, +64])
  // ============================================================================
  const plazaW = pa.maxX - pa.minX; // 60 m
  const plazaD = pa.maxZ - pa.minZ; // 60 m
  const plazaCX = (pa.minX + pa.maxX) * 0.5;
  const plazaCZ = (pa.minZ + pa.maxZ) * 0.5;

  // Continuous Etna basalt plaza slab directly meeting Giardino Pacini's South Gate
  addMesh(root, new THREE.BoxGeometry(plazaW, pa.baseY, plazaD), M.basaltTex, plazaCX, pa.baseY * 0.5, plazaCZ, false, true);

  // Warm white Sicilian limestone pedestrian aprons (North Promenade along Giardino Pacini + West Bus Apron)
  addMesh(root, new THREE.BoxGeometry(plazaW - 1.0, 0.035, 9.6), M.limeTex, plazaCX, pa.baseY + 0.018, pa.minZ + 4.8, false, true);
  addMesh(root, new THREE.BoxGeometry(11.5, 0.035, plazaD - 1.6), M.limeTex, pa.minX + 5.75, pa.baseY + 0.018, plazaCZ, false, true);
  addMesh(root, new THREE.BoxGeometry(6.8, 0.035, plazaD - 1.6), M.limeTex, pa.maxX - 3.4, pa.baseY + 0.018, plazaCZ, false, true);

  // Inlaid geometric travertine plaza rays & circular roundabout ring around Fontana di Piazza Alcalà
  addMesh(
    root,
    new THREE.RingGeometry(pa.fountainR + 1.0, pa.ringOuterR, 40),
    M.limeTex,
    pa.fountainX,
    pa.baseY + 0.024,
    pa.fountainZ,
    false,
    true,
  ).rotation.x = -Math.PI / 2;
  addMesh(
    root,
    new THREE.RingGeometry(pa.ringOuterR - 0.55, pa.ringOuterR + 0.15, 40),
    M.lava,
    pa.fountainX,
    pa.baseY + 0.03,
    pa.fountainZ,
    false,
    true,
  ).rotation.x = -Math.PI / 2;
  addMesh(
    root,
    new THREE.BoxGeometry(6.4, 0.028, 22.0),
    M.limeTex,
    pa.fountainX,
    pa.baseY + 0.016,
    pa.minZ + 14.5,
    false,
    true,
  );

  // Iconic Circular Fontana di Piazza Alcalà
  const alcalaFountain = buildAlcalaFountain(M);
  alcalaFountain.position.set(pa.fountainX, pa.baseY + 0.02, pa.fountainZ);
  root.add(alcalaFountain);
  pushLocalCircle(pa.fountainX, pa.fountainZ, pa.fountainR + 0.65);

  // Piazza Paolo Borsellino / AMTS Historic Transit Shelters along West Promenade
  for (const sz of pa.shelterZs) {
    const shelter = buildTransitShelter(M);
    shelter.position.set(pa.shelterX, pa.baseY + 0.03, sz);
    root.add(shelter);
    pushLocalCollider({
      minX: pa.shelterX - 1.1,
      maxX: pa.shelterX - 0.45,
      minZ: sz - 3.8,
      maxZ: sz + 3.8,
    });
  }

  // "PIAZZA ALCALÀ · PAOLO BORSELLINO" Carved Limestone Civic Stele beside Giardino Pacini South Gate
  const stele = new THREE.Group();
  stele.position.set(pa.steleX, pa.baseY + 0.03, pa.steleZ);
  addMesh(stele, new THREE.BoxGeometry(2.55, 0.34, 1.05), M.lava, 0, 0.17, 0);
  addMesh(stele, new THREE.BoxGeometry(2.25, 2.05, 0.62), M.limeTex, 0, 1.36, 0);
  addMesh(stele, new THREE.BoxGeometry(2.42, 0.2, 0.78), M.lime, 0, 2.48, 0);
  const alcalaSignTex = makeSignTexture('PIAZZA ALCALÀ', 'PIAZZA PAOLO BORSELLINO · CATANIA');
  addMesh(
    stele,
    new THREE.BoxGeometry(1.96, 0.72, 0.06),
    new THREE.MeshStandardMaterial({ map: alcalaSignTex, roughness: 0.44 }),
    0,
    1.56,
    0.32,
    false,
    false,
  );
  root.add(stele);
  pushLocalCollider({
    minX: pa.steleX - 1.3,
    maxX: pa.steleX + 1.3,
    minZ: pa.steleZ - 0.6,
    maxZ: pa.steleZ + 0.6,
  });

  // Raised Lava-Stone Palm Planters & Benches framing Piazza Paolo Borsellino
  const planterSpots: readonly [number, number][] = [
    [-12.5, 11.5],
    [13.5, 11.5],
    [22.5, 20.0],
    [22.5, 34.5],
    [22.5, 49.0],
    [-12.5, 57.0],
    [13.5, 57.0],
  ];
  const planterOuterGeo = new THREE.BoxGeometry(2.6, 0.56, 2.6);
  const planterSoilGeo = new THREE.BoxGeometry(2.1, 0.52, 2.1);
  for (const [px, pz] of planterSpots) {
    addMesh(root, planterOuterGeo, M.lava, px, pa.baseY + 0.28, pz);
    addMesh(root, planterSoilGeo, M.soil, px, pa.baseY + 0.32, pz, false, true);
    pushLocalCircle(px, pz, 1.45);
  }

  for (const [bx, bz, rot] of [
    [-4.5, 9.2, 0],
    [9.2, 9.2, 0],
    [19.0, 26.5, -Math.PI / 2],
    [19.0, 42.5, -Math.PI / 2],
    [2.5, 56.5, Math.PI],
  ] as const) {
    addParkBench(root, M, bx, pa.baseY + 0.03, bz, rot);
  }

  // 5-Globe Catanese Streetlamps across Piazza Alcalà / Piazza Paolo Borsellino
  for (const [lx, lz] of [
    [-14.0, 9.5],
    [11.5, 9.5],
    [24.5, 13.0],
    [-14.0, 27.0],
    [24.5, 27.0],
    [-14.0, 43.0],
    [24.5, 43.0],
    [-14.0, 58.5],
    [2.5, 58.5],
    [21.5, 58.5],
  ] as const) {
    addFiveGlobeLamp(root, M, lx, pa.baseY + 0.02, lz);
  }

  // ============================================================================
  // PART 3: INSTANCED MEDITERRANEAN FLORA (Ficuses, Canary Palms & Cypresses)
  // ============================================================================
  const ficusSpots: [number, number, number][] = [
    [-23.5, -42.0, 1.15],
    [-23.5, -34.5, 1.05],
    [-23.5, -16.5, 1.12],
    [-23.5, -6.5, 1.08],
    [-6.5, -42.5, 1.0],
    [12.5, -42.0, 1.2],
    [22.5, -41.0, 1.15],
    [22.5, -34.5, 1.08],
    [-6.8, -8.5, 1.06],
    [10.8, -12.5, 1.02],
  ];

  const palmSpots: [number, number, number][] = [
    // Giardino Pacini palms flanking North/South gates & central piazzetta
    [-10.2, -57.5, 1.04],
    [13.8, -57.5, 1.08],
    [15.8, -35.5, 1.0],
    [24.5, -18.0, 1.05],
    [25.2, -4.5, 1.0],
    // Piazza Alcalà / Piazza Paolo Borsellino palms inside stone planters
    ...planterSpots.map(([px, pz], idx): [number, number, number] => [px, pz, 0.98 + (idx % 3) * 0.06]),
  ];

  const cypressSpots: [number, number, number][] = [
    [-18.8, -57.0, 1.02],
    [-10.0, -47.0, 0.96],
    [-18.8, -46.5, 1.05],
    [-18.8, -2.5, 0.98],
    [26.2, -46.5, 1.04],
    [26.2, -31.8, 0.95],
  ];

  addInstancedGroves(root, M, ficusSpots, palmSpots, cypressSpots, pk.baseY, pushLocalCircle);

  parent.add(root);
}
