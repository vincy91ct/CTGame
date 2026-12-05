import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { mulberry32 } from '../../utils';
import {
  BENEDETTINI_METRICS,
  CHIOSTRO_LEVANTE_RECT,
  CHIOSTRO_PONENTE_RECT,
} from './benedettiniLayout';
import type { BenedettiniMats } from './benedettiniMaterials';
import { getActiveCityNatureCollector } from '../natureGlbLoader';

/* ═══════════════════════════════════════════════════════════════════════════
 * MONASTERO DEI BENEDETTINI DI SAN NICOLÒ L'ARENA — FULL WALKABLE 1:1 BUILDER
 *
 * File layout
 *   1. Constants & types
 *   2. Low-level primitives (geometry cache, mk / addBox / addCyl, colliders)
 *   3. Architectural helper   → addBaroqueWindow
 *   4. Botanical helpers      → addDatePalm, addUmbrellaPine, addJacarandaTree,
 *                               addCitrusTree, addCypress
 *   5. Furniture helper       → addStoneBench
 *   6. Build context
 *   7. Section builders       (one function per area of the monastery)
 *   8. Public entry point     → buildBenedettiniMonastery
 *
 * Public API (names + signatures) is unchanged from the previous version.
 * ═══════════════════════════════════════════════════════════════════════════ */

/* ── 1. Constants & types ───────────────────────────────────────────────── */

/** Terracotta roof base height (world Y) shared by every wing. */
const ROOF_Y = 17.8;
/** Thickness of the Piano Nobile floor slabs. */
const PN_THICK = 0.55;
/** Height above ground floor at which cloister courtyard upper walls begin (arcade stays open below). */
const ARCADE_CLEAR_H = 4.8;
/** Distance between cloister columns. */
const CLOISTER_COLUMN_STEP = 4.5;
/** Wall height of the NW monumental halls (Anti-Refettorio / Refettorio / Coro). */
const NW_HALL_WALL_H = 14.5;

/** Corner multipliers for symmetrical 4-parterre layouts. */
const CORNERS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];

type Metrics = typeof BENEDETTINI_METRICS;
type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };

/* ── 2. Low-level primitives ────────────────────────────────────────────── */

/**
 * Geometry cache, active only while `buildBenedettiniMonastery` runs.
 * Identical box / cylinder / sphere / dodecahedron / torus / plane geometries are shared
 * between meshes (fewer GPU buffers, same visual result). Outside a build the cache is null
 * and the exported helpers simply create fresh geometries.
 */
let geoCache: Map<string, THREE.BufferGeometry> | null = null;

function cachedGeo<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  if (!geoCache) return make();
  let geo = geoCache.get(key) as T | undefined;
  if (!geo) {
    geo = make();
    geoCache.set(key, geo);
  }
  return geo;
}

const boxGeo = (w: number, h: number, d: number) =>
  cachedGeo(`box:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d));
const cylGeo = (rt: number, rb: number, h: number, seg: number, openEnded = false) =>
  cachedGeo(`cyl:${rt}:${rb}:${h}:${seg}:${openEnded ? 1 : 0}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, openEnded));
const sphereGeo = (r: number, ws: number, hs: number) =>
  cachedGeo(`sph:${r}:${ws}:${hs}`, () => new THREE.SphereGeometry(r, ws, hs));
const dodecaGeo = (r: number, detail = 1) =>
  cachedGeo(`dod:${r}:${detail}`, () => new THREE.DodecahedronGeometry(r, detail));
const torusGeo = (r: number, tube: number, rs: number, ts: number, arc: number) =>
  cachedGeo(`tor:${r}:${tube}:${rs}:${ts}:${arc}`, () => new THREE.TorusGeometry(r, tube, rs, ts, arc));
const planeGeo = (w: number, h: number) =>
  cachedGeo(`pln:${w}:${h}`, () => new THREE.PlaneGeometry(w, h));

function mk(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  cs = true,
  rs = true,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cs;
  m.receiveShadow = rs;
  return m;
}

/** Box whose base sits at `y` (not its centre). */
function addBox(
  parent: THREE.Object3D,
  mat: THREE.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  cs = true,
): THREE.Mesh {
  const m = mk(boxGeo(w, h, d), mat, x, y + h * 0.5, z, cs, true);
  parent.add(m);
  return m;
}

/** Cylinder whose base sits at `y` (not its centre). */
function addCyl(
  parent: THREE.Object3D,
  mat: THREE.Material,
  rt: number,
  rb: number,
  h: number,
  x: number,
  y: number,
  z: number,
  seg = 12,
  cs = true,
  openEnded = false,
): THREE.Mesh {
  const m = mk(cylGeo(rt, rb, h, seg, openEnded), mat, x, y + h * 0.5, z, cs, true);
  parent.add(m);
  return m;
}

function pushWorldAABB(colliders: AABB[], cx: number, cz: number, w: number, d: number): void {
  colliders.push({
    minX: cx - w * 0.5,
    maxX: cx + w * 0.5,
    minZ: cz - d * 0.5,
    maxZ: cz + d * 0.5,
  });
}

/* ── 3. Architectural helper ────────────────────────────────────────────── */

function triangularPedimentGeo(width: number): THREE.ExtrudeGeometry {
  return cachedGeo(`ped:${width}`, () => {
    const s = new THREE.Shape();
    s.moveTo(-width / 2, 0);
    s.lineTo(width / 2, 0);
    s.lineTo(0, 0.52);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: false });
  });
}

export function addBaroqueWindow(
  parent: THREE.Object3D,
  M: BenedettiniMats,
  x: number,
  y: number,
  w: number,
  h: number,
  ped: 'tri' | 'seg' | 'omega' = 'omega',
  withBalcony = false,
): void {
  // Molded limestone frame, recessed glass and projecting lintel
  addBox(parent, M.limestoneTrim, w + 0.44, h + 0.36, 0.18, x, y - 0.16, 0.04, false);
  addBox(parent, M.baroqueWindow, w, h, 0.10, x, y, 0.12, false);
  const topY = y + h + 0.18;
  addBox(parent, M.limestoneTrim, w + 0.66, 0.22, 0.28, x, topY, 0.08, false);

  // Pediment
  if (ped === 'tri') {
    parent.add(mk(triangularPedimentGeo(w + 0.66), M.limestoneTrim, x, topY + 0.22, 0.04, false, true));
  } else {
    const arch = mk(torusGeo(w * 0.44, 0.10, 6, 14, Math.PI), M.limestoneTrim, x, topY + 0.18, 0.16, false, true);
    arch.scale.set(1.06, ped === 'omega' ? 0.72 : 0.52, 1.0);
    parent.add(arch);
    if (ped === 'omega') {
      parent.add(mk(sphereGeo(0.14, 8, 6), M.carraraMarble, x, topY + 0.46, 0.18, false, true));
    }
  }

  // Balcony: slab, two sculpted corbels, 3-sided wrought-iron railing
  if (withBalcony) {
    const bW = w + 0.82;
    const bD = 0.76;
    const railH = 0.90;
    addBox(parent, M.limestoneTrim, bW, 0.20, bD, x, y - 0.28, bD * 0.5, false);
    for (const sx of [-0.36, 0.36]) {
      addBox(parent, M.limestoneTrim, 0.20, 0.44, bD * 0.78, x + sx * bW, y - 0.72, bD * 0.38, false);
    }
    parent.add(mk(planeGeo(bW, railH), M.railingAlpha, x, y - 0.08 + railH * 0.5, bD, false, true));
    for (const side of [-1, 1]) {
      const sideRail = mk(planeGeo(bD, railH), M.railingAlpha, x + side * (bW * 0.5), y - 0.08 + railH * 0.5, bD * 0.5, false, true);
      sideRail.rotation.y = Math.PI / 2;
      parent.add(sideRail);
    }
  }
}

/* ── 4. Botanical helpers (3–12 part grounded procedural trees) ─────────── */

export function addDatePalm(
  parent: THREE.Object3D,
  M: BenedettiniMats,
  x: number,
  y: number,
  z: number,
  height = 7.8,
  seed = 1,
): void {
  const collector = getActiveCityNatureCollector();
  if (collector) {
    const s = Math.abs(seed + x * 0.11 + z * 0.17);
    collector.addTreeByHeight('palm', x, y, z, height + 1.5, (s * 1.9) % (Math.PI * 2), s);
    return;
  }

  const g = new THREE.Group();
  g.position.set(x, y, z);
  const rng = mulberry32(seed * 97 + 13);

  // Trunk + scar rings
  addCyl(g, M.bark, 0.18, 0.29, height, 0, 0, 0, 8, true);
  for (let r = 0.9; r < height - 0.6; r += 0.95) {
    addCyl(g, M.bark, 0.24 - (r / height) * 0.06, 0.25 - (r / height) * 0.06, 0.14, 0, r, 0, 7, false);
  }

  // Crown: 2 tiers of fronds (upper 7, lower 9)
  const crownY = height - 0.15;
  for (let tier = 0; tier < 2; tier++) {
    const upper = tier === 0;
    const fronds = upper ? 7 : 9;
    for (let i = 0; i < fronds; i++) {
      const ang = (i / fronds) * Math.PI * 2 + tier * 0.34 + rng() * 0.16;
      const len = (upper ? 2.2 : 2.9) + rng() * 0.5;

      const frond = new THREE.Group();
      frond.position.set(0, crownY + (upper ? 0.18 : -0.08), 0);
      frond.rotation.y = ang;

      const seg1 = mk(boxGeo(0.42, 0.08, len * 0.58), M.foliagePalm, 0, 0.24, len * 0.28, false, true);
      seg1.rotation.x = upper ? -0.34 : -0.06;
      frond.add(seg1);

      const seg2 = mk(
        new THREE.ConeGeometry(0.32, len * 0.62, 4),
        upper ? M.foliageMid : M.foliagePalm,
        0,
        upper ? 0.20 : -0.18,
        len * 0.72,
        false,
        true,
      );
      seg2.rotation.x = upper ? Math.PI * 0.58 : Math.PI * 0.74;
      seg2.scale.set(1.15, 1.0, 0.16);
      frond.add(seg2);

      g.add(frond);
    }
  }
  parent.add(g);
}

export function addUmbrellaPine(
  parent: THREE.Object3D,
  M: BenedettiniMats,
  x: number,
  y: number,
  z: number,
  height = 12.5,
  radius = 5.4,
): void {
  const collector = getActiveCityNatureCollector();
  if (collector) {
    const seed = Math.abs(x * 0.13 + z * 0.17);
    collector.addTreeByHeight('pine', x, y, z, height, (seed * 2.3) % (Math.PI * 2), seed);
    return;
  }

  const g = new THREE.Group();
  g.position.set(x, y, z);

  // Trunk + 3 leaning limbs
  addCyl(g, M.bark, 0.32, 0.48, height * 0.78, 0, 0, 0, 8, true);
  for (const [bx, bz, rx, rz] of [
    [0.7, 0.4, 0.32, -0.45],
    [-0.7, -0.35, -0.28, 0.42],
    [0.2, -0.7, -0.45, -0.12],
  ] as [number, number, number, number][]) {
    const limb = mk(cylGeo(0.14, 0.20, 2.8, 6), M.bark, bx, height * 0.72, bz, false, true);
    limb.rotation.set(rx, 0, rz);
    g.add(limb);
  }

  // Flat umbrella canopy built from 5 flattened foliage puffs
  const puff = dodecaGeo(1.0);
  for (const [cx, cy, cz, sx, sy, sz, mat] of [
    [0, height * 0.84, 0, radius * 0.94, radius * 0.34, radius * 0.90, M.foliageDeep],
    [radius * 0.48, height * 0.87, radius * 0.26, radius * 0.64, radius * 0.28, radius * 0.58, M.foliageMid],
    [-radius * 0.46, height * 0.86, -radius * 0.22, radius * 0.64, radius * 0.30, radius * 0.60, M.foliageDeep],
    [0.14, height * 0.93, -radius * 0.36, radius * 0.58, radius * 0.26, radius * 0.54, M.foliageMid],
    [-0.20, height * 0.96, 0.32, radius * 0.52, radius * 0.24, radius * 0.52, M.foliagePalm],
  ] as [number, number, number, number, number, number, THREE.Material][]) {
    const p = mk(puff, mat, cx, cy, cz, true, true);
    p.scale.set(sx, sy, sz);
    g.add(p);
  }
  parent.add(g);
}

export function addJacarandaTree(
  parent: THREE.Object3D,
  M: BenedettiniMats,
  x: number,
  y: number,
  z: number,
  scale = 1.25,
): void {
  const collector = getActiveCityNatureCollector();
  if (collector) {
    const seed = Math.abs(x * 0.19 + z * 0.11);
    collector.addTreeByHeight('broadleaf', x, y, z, 6.2 * scale, (seed * 3.1) % (Math.PI * 2), seed, 0xb88cf2);
    // Scattered fallen violet petals beneath the blooming Jacaranda
    collector.add({ key: 'flower_petal', x: x + 0.9, y: y + 0.02, z: z - 0.7, yaw: seed, scale: 1.15, tintHex: 0xc292ff });
    collector.add({ key: 'flower_petal', x: x - 0.85, y: y + 0.02, z: z + 0.8, yaw: seed + 2.1, scale: 1.05, tintHex: 0xb686f5 });
    return;
  }

  const g = new THREE.Group();
  g.position.set(x, y, z);
  addCyl(g, M.bark, 0.20 * scale, 0.30 * scale, 3.2 * scale, 0, 0, 0, 7, true);

  // [x, y, z, radius, material]
  const puffs: [number, number, number, number, THREE.Material][] = [
    [0, 4.4, 0, 2.1, M.jacarandaBloom],
    [1.35, 4.8, 0.8, 1.55, M.jacarandaBloom],
    [-1.25, 4.5, 0.65, 1.65, M.foliageMid],
    [0.4, 5.2, -1.1, 1.5, M.jacarandaBloom],
    [-0.6, 5.4, 0.3, 1.35, M.jacarandaBloom],
  ];
  for (const [px, py, pz, r, mat] of puffs) {
    const m = mk(dodecaGeo(r * scale), mat, px * scale, py * scale, pz * scale, true, true);
    m.scale.set(1.12, 0.78, 1.08);
    g.add(m);
  }
  parent.add(g);
}

export function addCitrusTree(parent: THREE.Object3D, M: BenedettiniMats, x: number, y: number, z: number): void {
  const collector = getActiveCityNatureCollector();
  if (collector) {
    const seed = Math.abs(x * 0.23 + z * 0.29);
    collector.addTreeByHeight('broadleaf', x, y, z, 3.6, (seed * 2.7) % (Math.PI * 2), seed, 0xd8f0c8);
    return;
  }

  const g = new THREE.Group();
  g.position.set(x, y, z);
  addCyl(g, M.bark, 0.09, 0.13, 1.35, 0, 0, 0, 7, false);

  for (const [cx, cy, cz, r, mat] of [
    [0, 1.95, 0, 0.88, M.foliageDeep],
    [0.42, 2.08, 0.28, 0.64, M.foliageMid],
    [-0.44, 1.98, -0.24, 0.66, M.foliageDeep],
  ] as [number, number, number, number, THREE.Material][]) {
    g.add(mk(dodecaGeo(r), mat, cx, cy, cz, true, true));
  }

  const fruit = sphereGeo(0.11, 6, 6);
  for (const [ox, oy, oz] of [
    [0.72, 2.15, 0.45],
    [-0.68, 1.95, 0.52],
    [0.25, 2.48, -0.62],
    [-0.45, 2.30, -0.52],
  ] as [number, number, number][]) {
    g.add(mk(fruit, M.citrusOrange, ox, oy, oz, false, false));
  }
  parent.add(g);
}

export function addCypress(parent: THREE.Object3D, M: BenedettiniMats, x: number, y: number, z: number, height = 6.8): void {
  const collector = getActiveCityNatureCollector();
  if (collector) {
    const seed = Math.abs(x * 0.31 + z * 0.17);
    collector.addTreeByHeight('pine', x, y, z, height * 1.15, (seed * 1.9) % (Math.PI * 2), seed, 0x7aa874);
    return;
  }

  const g = new THREE.Group();
  g.position.set(x, y, z);
  addCyl(g, M.bark, 0.11, 0.15, 1.0, 0, 0, 0, 6, false);

  const tiers = 5;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const r = (1 - t * 0.72) * 0.76;
    const h = (height / tiers) * 1.45;
    const cy = 0.8 + t * (height - 1.1);
    const seg = mk(dodecaGeo(r), i % 2 === 0 ? M.foliageDeep : M.foliageMid, 0, cy + h * 0.45, 0, true, true);
    seg.scale.set(0.95, h / Math.max(0.25, r * 1.35), 0.95);
    g.add(seg);
  }
  parent.add(g);
}

/* ── 5. Furniture helper ────────────────────────────────────────────────── */

export function addStoneBench(parent: THREE.Object3D, M: BenedettiniMats, x: number, y: number, z: number, ry = 0): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  addBox(g, M.limestoneTrim, 2.2, 0.12, 0.60, 0, 0.44, 0, false); // seat
  addBox(g, M.limestoneTrim, 0.22, 0.44, 0.48, -0.82, 0, 0, false); // legs
  addBox(g, M.limestoneTrim, 0.22, 0.44, 0.48, 0.82, 0, 0, false);
  parent.add(g);
}

/* ── 6. Build context ───────────────────────────────────────────────────── */

interface Ctx {
  readonly grp: THREE.Group;
  readonly M: BenedettiniMats;
  readonly BM: Metrics;
  /** Ground floor Y (1.65 m). */
  readonly gY: number;
  /** Piano Nobile Y (6.85 m). */
  readonly pnY: number;
  /** Hypogeum Y (-1.55 m). */
  readonly hypY: number;
  /** Whether big walls / trees cast shadows (false on software GL). */
  readonly shadows: boolean;

  box(mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, cs?: boolean): THREE.Mesh;
  cyl(
    mat: THREE.Material,
    rt: number,
    rb: number,
    h: number,
    x: number,
    y: number,
    z: number,
    seg?: number,
    cs?: boolean,
    openEnded?: boolean,
  ): THREE.Mesh;
  mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, cs?: boolean, rs?: boolean): THREE.Mesh;
  collideBox(cx: number, cz: number, w: number, d: number): void;
  collideCircle(x: number, z: number, r: number): void;
}

function createCtx(
  root: THREE.Object3D,
  M: BenedettiniMats,
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl: boolean,
): Ctx {
  const BM = BENEDETTINI_METRICS;
  const grp = new THREE.Group();
  grp.name = 'monastero-benedettini-1to1';
  root.add(grp);

  return {
    grp,
    M,
    BM,
    gY: BM.groundFloorY,
    pnY: BM.pianoNobileY,
    hypY: BM.hypogeumY,
    shadows: !isSoftwareGl,
    box: (mat, w, h, d, x, y, z, cs = true) => addBox(grp, mat, w, h, d, x, y, z, cs),
    cyl: (mat, rt, rb, h, x, y, z, seg = 12, cs = true, openEnded = false) =>
      addCyl(grp, mat, rt, rb, h, x, y, z, seg, cs, openEnded),
    mesh: (geo, mat, x, y, z, cs = true, rs = true) => {
      const m = mk(geo, mat, x, y, z, cs, rs);
      grp.add(m);
      return m;
    },
    collideBox: (cx, cz, w, d) => pushWorldAABB(colliders, cx, cz, w, d),
    collideCircle: (x, z, r) => {
      circles.push({ x, z, r });
    },
  };
}

/* ── 7. Section builders ────────────────────────────────────────────────── */

/**
 * 1. East forecourt (Officine Culturali), curved double stair & Vaccarini baroque facade.
 */
function buildEastForecourtAndFacade(c: Ctx): void {
  const { M, BM, gY } = c;

  c.box(M.piazzaPaving, 12.5, BM.forecourtY, 71.0, -579.25, 0, -161.5, false);

  // Subtle east ramp from Piazza Dante (-574.0 -> -576.5)
  for (let i = 0; i < 3; i++) {
    const t = (i + 1) / 3;
    c.box(M.limestoneTrim, 0.9, BM.piazzaY + t * (BM.forecourtY - BM.piazzaY), 70.0, -574.4 - i * 0.85, 0, -161.5, false);
  }

  // Curved double entrance stair climbing West into the main portal (x: -579 -> -585, z: -163)
  for (let i = 0; i < 6; i++) {
    const t = (i + 1) / 6;
    c.box(
      i % 2 === 0 ? M.carraraMarble : M.limestoneTrim,
      1.05,
      BM.forecourtY + t * (gY - BM.forecourtY),
      13.6 - i * 0.7,
      -579.2 - i * 0.98,
      0,
      -163.0,
      false,
    );
  }

  // Stone balustrades flanking the stair
  for (const sz of [-170.8, -155.2]) {
    c.box(M.siracusaLimestone, 6.2, gY + 0.85, 0.75, -582.0, 0, sz, false);
    c.box(M.limestoneTrim, 1.1, 1.35, 1.1, -578.8, BM.forecourtY, sz, false);
    c.mesh(sphereGeo(0.24, 10, 8), M.lampGlobe, -578.8, BM.forecourtY + 1.55, sz, false, false);
    c.collideCircle(-578.8, sz, 0.7);
  }

  // East facade (x = -585.5, z: -196.5 .. -126.5) — open portal z: -167..-159
  c.box(M.volcanicStucco, 1.6, ROOF_Y - gY, 29.5, -585.5, gY, -181.75, c.shadows);
  c.collideBox(-585.5, -181.75, 1.9, 29.5);
  c.box(M.volcanicStucco, 1.6, ROOF_Y - gY, 32.5, -585.5, gY, -142.75, c.shadows);
  c.collideBox(-585.5, -142.75, 1.9, 32.5);

  // Upper facade over the open portal (y >= gY + 5.2)
  c.box(M.volcanicStucco, 1.6, ROOF_Y - (gY + 5.2), 8.2, -585.5, gY + 5.2, -163.0, false);

  // Portal surround, folded bronze doors + UNESCO marble plaque facing East (+X)
  c.box(M.siracusaLimestone, 0.9, 5.8, 1.2, -584.5, gY, -167.4, false);
  c.box(M.siracusaLimestone, 0.9, 5.8, 1.2, -584.5, gY, -158.6, false);
  c.box(M.limestoneTrim, 1.1, 0.9, 10.2, -584.4, gY + 5.2, -163.0, false);
  for (const s of [-1, 1]) {
    c.box(M.bronzeDoor, 1.35, 5.0, 0.22, -586.6, gY, -163.0 + s * 3.7, false);
  }
  c.mesh(boxGeo(0.14, 1.25, 4.8), M.plaqueMat, -584.3, gY + 6.7, -163.0, false, true);

  // Rhythmic baroque pilasters and centered windows/balconies along the East facade (NO pilaster/window clipping!)
  const eastWall = new THREE.Group();
  eastWall.position.set(-584.65, gY, -161.5);
  eastWall.rotation.y = Math.PI / 2;
  c.grp.add(eastWall);
  for (let lz = -31; lz <= 31; lz += 6.2) {
    // Pilasters on bay dividers (skip immediately across the open portal z = -163 => local +1.5)
    if (Math.abs(lz - 1.5) > 3.6) {
      addBox(eastWall, M.siracusaLimestone, 0.72, ROOF_Y - gY - 0.6, 0.28, lz, 0, 0.08, false);
    }
    const winX = lz + 3.1;
    if (winX <= 30.5) {
      if (Math.abs(winX - 1.5) > 4.2) {
        addBaroqueWindow(eastWall, M, winX, 1.2, 1.65, 2.9, 'seg', false);
      }
      addBaroqueWindow(eastWall, M, winX, 6.2, 1.75, 3.25, 'omega', true);
      addBaroqueWindow(eastWall, M, winX, 11.4, 1.55, 2.55, 'tri', false);
    }
  }
  c.box(M.limestoneTrim, 2.4, 0.65, 71.0, -585.5, ROOF_Y - 0.55, -161.5, false);
}

/** Piano Nobile slab / ceiling vault / terracotta roof for one wing of the main block. */
interface WingSpec {
  /** [w, d, cx, cz] of the Piano Nobile floor slab (partitioned with ZERO coplanar overlap). */
  slab: readonly [number, number, number, number];
  /** [w, d, cx, cz] of the stucco ceiling under the roof (optional). */
  vault?: readonly [number, number, number, number];
  /** [w, h, d, cx, cz] of the terracotta roof. */
  roof: readonly [number, number, number, number, number];
}

const WINGS: readonly WingSpec[] = [
  // South wing (z: -138.0 .. -126.5 — cleanly south of Scalone shaft!)
  {
    slab: [161.0, 11.5, -665.5, -132.25],
    vault: [159.5, 11.0, -665.5, -132.25],
    roof: [162.0, 2.2, 13.0, -665.5, -132.25],
  },
  // North cloister wing (z: -196.0 .. -186.0)
  {
    slab: [161.0, 10.0, -665.5, -191.0],
    vault: [159.5, 9.5, -665.5, -191.0],
    roof: [161.0, 2.1, 11.2, -665.5, -191.0],
  },
  // East wing (z: -186.0 .. -138.0, x: -613.5 .. -585.0)
  {
    slab: [28.5, 48.0, -599.25, -162.0],
    vault: [27.5, 47.0, -599.25, -162.0],
    roof: [29.2, 2.16, 48.0, -599.25, -162.0],
  },
  // West wing (z: -186.0 .. -138.0, x: -746.0 .. -735.0)
  {
    slab: [11.0, 48.0, -740.5, -162.0],
    vault: [10.4, 47.0, -740.5, -162.0],
    roof: [12.0, 2.16, 48.0, -740.5, -162.0],
  },
  // Central spine (open shaft over the Scalone z: -158..-138; continuous north z: -186..-158)
  {
    slab: [33.5, 28.0, -675.25, -172.0],
    roof: [33.5, 2.26, 48.0, -675.25, -162.0],
  },
];

/**
 * Ground-floor ambulatory slabs: [w, d, cx, cz].
 * Partitioned into 5 contiguous non-overlapping rectangles framing the two hollow cloisters
 * (ZERO coplanar floor z-fighting and ZERO gaps around the cloister perimeters!).
 */
const GROUND_SLABS: ReadonlyArray<readonly [number, number, number, number]> = [
  [161.0, 14.5, -665.5, -133.75], // South wing (z: -141.0 .. -126.5)
  [161.0, 10.0, -665.5, -191.0],  // North wing (z: -196.0 .. -186.0)
  [28.5, 45.0, -599.25, -163.5],  // East wing (x: -613.5 .. -585.0, z: -186.0 .. -141.0)
  [33.5, 45.0, -675.25, -163.5],  // Central spine (x: -692.0 .. -658.5, z: -186.0 .. -141.0)
  [11.0, 45.0, -740.5, -163.5],   // West wing (x: -746.0 .. -735.0, z: -186.0 .. -141.0)
];

/**
 * 2. Double-cloister main block shell, x: -746 .. -585, z: -196 .. -126.5 (161 m × 69.5 m):
 *    ground slabs, south facade, west & north outer walls, Piano Nobile slabs and roofs.
 */
function buildMainBlockShell(c: Ctx): void {
  const { M, gY, pnY } = c;

  for (const [w, d, cx, cz] of GROUND_SLABS) {
    c.box(M.cloisterPaving, w, gY, d, cx, 0, cz, false);
  }

  // South monumental baroque facade (z = -126.5, facing Via Teatro Greco & the umbrella pines)
  c.box(M.volcanicStucco, 161.5, ROOF_Y - gY, 1.6, -665.5, gY, -126.5, c.shadows);
  c.collideBox(-665.5, -126.5, 161.5, 1.9);
  c.box(M.limestoneTrim, 162.5, 0.72, 2.2, -665.5, ROOF_Y - 0.6, -126.5, false);
  const southWall = new THREE.Group();
  southWall.position.set(-665.5, gY, -125.65);
  c.grp.add(southWall);
  for (let wx = -74; wx <= 74; wx += 8.2) {
    addBox(southWall, M.siracusaLimestone, 0.72, ROOF_Y - gY - 0.6, 0.28, wx, 0, 0.08, false);
    if (wx + 4.1 <= 75) {
      addBaroqueWindow(southWall, M, wx + 4.1, 1.3, 1.6, 2.8, 'seg', false);
      addBaroqueWindow(southWall, M, wx + 4.1, 6.2, 1.75, 3.25, 'omega', true);
      addBaroqueWindow(southWall, M, wx + 4.1, 11.4, 1.55, 2.55, 'tri', false);
    }
  }

  // West outer wall (x = -746.0, z: -195..-126.5) — open passage at north end into the Hypogeum ramp
  c.box(M.volcanicStucco, 1.6, ROOF_Y - gY, 68.0, -746.0, gY, -160.5, c.shadows);
  c.collideBox(-746.0, -160.5, 1.9, 68.0);

  // North outer wall (z = -196.0). Left OPEN at:
  //   1) x: -621.5 .. -615.5  direct link to the south transept of Chiesa di San Nicolò
  //   2) x: -683.0 .. -669.0  central spine / corridor to Coro & Biblioteca
  //   3) x: -744.5 .. -735.5  Hypogeum descent ramp to the Cucine del Vaccarini
  const northWallSegs: ReadonlyArray<readonly [number, number]> = [
    [-615.5, -585.5],
    [-669.0, -621.5],
    [-735.5, -683.0],
  ];
  for (const [x0, x1] of northWallSegs) {
    const segW = x1 - x0;
    const segCx = (x0 + x1) * 0.5;
    c.box(M.volcanicStucco, segW, ROOF_Y - gY, 1.5, segCx, gY, -196.0, false);
    c.collideBox(segCx, -196.0, segW, 1.8);
  }

  // Piano Nobile slabs (y = 6.85) + ceilings + continuous terracotta roofs (y = 17.8)
  for (const { slab, vault, roof } of WINGS) {
    c.box(M.cloisterPaving, slab[0], PN_THICK, slab[1], slab[2], pnY - PN_THICK, slab[3], false);
    if (vault) {
      c.box(M.stuccoVaultCoffer, vault[0], 0.45, vault[1], vault[2], ROOF_Y - 1.2, vault[3], false);
    }
    c.box(M.terracottaRoof, roof[0], roof[1], roof[2], roof[3], ROOF_Y, roof[4], false);
  }
}

/**
 * 3. Instanced cloister colonnades & semicircular arches (Levante = Siracusa limestone,
 *    Ponente / dei Marmi = Carrara marble) plus windowed upper courtyard walls.
 */
function buildCloisterColonnades(c: Ctx): void {
  const { M, gY, pnY } = c;
  const colPositions: Array<{ x: number; z: number; marble: boolean }> = [];
  const archPositions: Array<{ x: number; z: number; ry: number; marble: boolean }> = [];

  const addCloisterRing = (rect: Rect, marble: boolean): void => {
    const step = CLOISTER_COLUMN_STEP;
    const cx = (rect.minX + rect.maxX) * 0.5;
    const cz = (rect.minZ + rect.maxZ) * 0.5;

    // Column positions & arches along N/S sides; wide central walkway entrances stay open
    for (let x = rect.minX; x <= rect.maxX + 0.1; x += step) {
      if (Math.abs(x - cx) > 2.4) {
        colPositions.push({ x, z: rect.minZ, marble });
        colPositions.push({ x, z: rect.maxZ, marble });
      }
      const nextX = x + step;
      if (nextX <= rect.maxX + 0.1 && Math.abs((x + nextX) * 0.5 - cx) > 2.4) {
        archPositions.push({ x: (x + nextX) * 0.5, z: rect.minZ, ry: 0, marble });
        archPositions.push({ x: (x + nextX) * 0.5, z: rect.maxZ, ry: 0, marble });
      }
    }
    // Column positions & arches along E/W sides
    for (let z = rect.minZ + step; z <= rect.maxZ - step + 0.1; z += step) {
      if (Math.abs(z - cz) > 2.6) {
        colPositions.push({ x: rect.minX, z, marble });
        colPositions.push({ x: rect.maxX, z, marble });
      }
    }
    for (let z = rect.minZ; z + step <= rect.maxZ + 0.1; z += step) {
      const midZ = z + step * 0.5;
      if (Math.abs(midZ - cz) > 2.6) {
        archPositions.push({ x: rect.minX, z: midZ, ry: Math.PI / 2, marble });
        archPositions.push({ x: rect.maxX, z: midZ, ry: Math.PI / 2, marble });
      }
    }

    // Upper courtyard walls (start at gY + 4.8 so the ground arcade is 100% open & walkable)
    const w = rect.maxX - rect.minX;
    const d = rect.maxZ - rect.minZ;
    const upperH = ROOF_Y - (gY + ARCADE_CLEAR_H);
    const wallMat = marble ? M.carraraMarble : M.siracusaLimestone;
    c.box(wallMat, w + 1.0, upperH, 0.75, cx, gY + ARCADE_CLEAR_H, rect.minZ, false);
    c.box(wallMat, w + 1.0, upperH, 0.75, cx, gY + ARCADE_CLEAR_H, rect.maxZ, false);
    c.box(wallMat, 0.75, upperH, d + 1.0, rect.minX, gY + ARCADE_CLEAR_H, cz, false);
    c.box(wallMat, 0.75, upperH, d + 1.0, rect.maxX, gY + ARCADE_CLEAR_H, cz, false);

    // Upper-floor cloister windows looking inward onto the courtyard gardens
    const winY = pnY + 1.25;
    for (let wx = rect.minX + 4.5; wx <= rect.maxX - 4.0; wx += 9.0) {
      c.box(M.baroqueWindow, 1.65, 2.8, 0.16, wx, winY, rect.minZ + 0.42, false);
      c.box(M.baroqueWindow, 1.65, 2.8, 0.16, wx, winY, rect.maxZ - 0.42, false);
    }
    for (let wz = rect.minZ + 4.5; wz <= rect.maxZ - 4.0; wz += 9.0) {
      c.box(M.baroqueWindow, 0.16, 2.8, 1.65, rect.minX + 0.42, winY, wz, false);
      c.box(M.baroqueWindow, 0.16, 2.8, 1.65, rect.maxX - 0.42, winY, wz, false);
    }

    // Bichrome dark Etna basalt cornice stripe on the Chiostro dei Marmi
    if (marble) {
      c.box(M.basaltStone, w + 1.2, 0.52, 0.95, cx, gY + 4.65, rect.minZ, false);
      c.box(M.basaltStone, w + 1.2, 0.52, 0.95, cx, gY + 4.65, rect.maxZ, false);
      c.box(M.basaltStone, 0.95, 0.52, d + 1.2, rect.minX, gY + 4.65, cz, false);
      c.box(M.basaltStone, 0.95, 0.52, d + 1.2, rect.maxX, gY + 4.65, cz, false);
    }
  };
  addCloisterRing(CHIOSTRO_LEVANTE_RECT, false);
  addCloisterRing(CHIOSTRO_PONENTE_RECT, true);

  // Batch all ground-floor columns (shafts, capitals, basalt bases) & arches into InstancedMeshes
  const dummy = new THREE.Object3D();
  const buildInstances = (
    list: typeof colPositions,
    arches: typeof archPositions,
    mat: THREE.Material,
  ): void => {
    const shafts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.34, 4.15, 10), mat, list.length);
    shafts.castShadow = c.shadows;
    shafts.receiveShadow = true;
    const bases = new THREE.InstancedMesh(new THREE.BoxGeometry(0.95, 0.42, 0.95), M.basaltStone, list.length);
    bases.receiveShadow = true;
    const caps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.84, 0.28, 0.84), M.limestoneTrim, list.length);
    caps.receiveShadow = true;

    for (let i = 0; i < list.length; i++) {
      const col = list[i];
      dummy.position.set(col.x, gY + 0.42 + 2.075, col.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      shafts.setMatrixAt(i, dummy.matrix);

      dummy.position.set(col.x, gY + 0.21, col.z);
      dummy.updateMatrix();
      bases.setMatrixAt(i, dummy.matrix);

      dummy.position.set(col.x, gY + 4.65, col.z);
      dummy.updateMatrix();
      caps.setMatrixAt(i, dummy.matrix);

      c.collideCircle(col.x, col.z, 0.48);
    }
    shafts.instanceMatrix.needsUpdate = true;
    bases.instanceMatrix.needsUpdate = true;
    caps.instanceMatrix.needsUpdate = true;
    shafts.computeBoundingSphere();
    bases.computeBoundingSphere();
    caps.computeBoundingSphere();
    c.grp.add(shafts);
    c.grp.add(bases);
    c.grp.add(caps);

    if (arches.length > 0) {
      const archMesh = new THREE.InstancedMesh(
        new THREE.TorusGeometry(CLOISTER_COLUMN_STEP * 0.5, 0.22, 6, 14, Math.PI),
        mat,
        arches.length,
      );
      archMesh.receiveShadow = true;
      for (let i = 0; i < arches.length; i++) {
        const a = arches[i];
        dummy.position.set(a.x, gY + 3.45, a.z);
        dummy.rotation.set(0, a.ry, 0);
        dummy.scale.set(1, 0.62, 1);
        dummy.updateMatrix();
        archMesh.setMatrixAt(i, dummy.matrix);
      }
      archMesh.instanceMatrix.needsUpdate = true;
      archMesh.computeBoundingSphere();
      c.grp.add(archMesh);
    }
  };
  buildInstances(
    colPositions.filter((p) => !p.marble),
    archPositions.filter((p) => !p.marble),
    M.siracusaLimestone,
  );
  buildInstances(
    colPositions.filter((p) => p.marble),
    archPositions.filter((p) => p.marble),
    M.carraraMarble,
  );
}

/**
 * 4. Chiostro di Levante — lush garden, purple jacarandas & the neogothic majolica Caffèhaus.
 */
function buildChiostroLevante(c: Ctx): void {
  const { M, BM, gY } = c;
  const CL = CHIOSTRO_LEVANTE_RECT;

  c.box(M.gravelPath, CL.maxX - CL.minX, gY, CL.maxZ - CL.minZ, CL.cx, 0, CL.cz, false);

  // 4 symmetrical lawn parterres with limestone curbs
  for (const [sx, sz] of CORNERS) {
    const px = CL.cx + sx * 12.2;
    const pz = CL.cz + sz * 11.8;
    c.box(M.limestoneTrim, 14.5, 0.28, 13.8, px, gY, pz, false);
    c.box(M.lawnGrass, 13.8, 0.28, 13.1, px, gY + 0.04, pz, false);
    addDatePalm(c.grp, M, px - sx * 2.5, gY + 0.3, pz - sz * 2.2, 8.2, Math.abs(Math.round(px + pz)));
    addCitrusTree(c.grp, M, px + sx * 3.5, gY + 0.3, pz + sz * 2.8);
    addStoneBench(c.grp, M, px, gY, CL.cz + sz * 4.2, 0);
  }

  // Signature blooming jacarandas
  addJacarandaTree(c.grp, M, CL.cx + 7.5, gY + 0.3, CL.cz - 10.5, 1.35);
  addJacarandaTree(c.grp, M, CL.cx - 11.0, gY + 0.3, CL.cz + 11.5, 1.15);

  // Walkable neogothic majolica Caffèhaus (OSM 112781155)
  const chx = CL.caffehausX;
  const chz = CL.caffehausZ;

  // Non-overlapping stepped Carrara marble podium
  c.box(M.carraraMarble, 10.4, 0.25, 10.4, chx, gY, chz, false);
  c.box(M.carraraMarble, 9.2, 0.25, 9.2, chx, gY + 0.25, chz, false);

  // 4 corner marble piers + pinnacles (interior wide open & walkable)
  for (const [sx, sz] of CORNERS) {
    const px = chx + sx * 3.6;
    const pz = chz + sz * 3.6;
    c.box(M.carraraMarble, 0.95, 4.6, 0.95, px, BM.caffehausY, pz, c.shadows);
    c.cyl(M.limestoneTrim, 0.14, 0.28, 1.8, px, BM.caffehausY + 4.6, pz, 8, false);
    c.collideCircle(px, pz, 0.65);
  }
  // 4 Neogothic pointed-style arches framing the open pavilion sides
  for (const [ax, az, ry] of [
    [chx, chz - 3.6, 0],
    [chx, chz + 3.6, 0],
    [chx - 3.6, chz, Math.PI / 2],
    [chx + 3.6, chz, Math.PI / 2],
  ] as const) {
    const arch = c.mesh(torusGeo(3.2, 0.22, 6, 16, Math.PI), M.carraraMarble, ax, BM.caffehausY + 2.3, az, false, true);
    arch.rotation.y = ry;
    arch.scale.set(1, 0.65, 1);
  }

  // Cornice + majolica cupola, finial and suspended lantern
  c.box(M.carraraMarble, 8.2, 0.85, 8.2, chx, BM.caffehausY + 4.2, chz, false);
  const dome = c.mesh(
    new THREE.SphereGeometry(3.75, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
    M.majolicaDome,
    chx,
    BM.caffehausY + 5.0,
    chz,
    c.shadows,
    true,
  );
  dome.scale.set(1, 1.18, 1);
  c.cyl(M.gold, 0.14, 0.26, 1.6, chx, BM.caffehausY + 9.4, chz, 8, false);
  c.cyl(M.wroughtIron, 0.03, 0.03, 1.6, chx, BM.caffehausY + 3.7, chz, 6, false);
  c.mesh(sphereGeo(0.28, 10, 8), M.lampGlobe, chx, BM.caffehausY + 3.55, chz, false, false);
}

/**
 * 5. Chiostro di Ponente (Chiostro dei Marmi) — formal parterres & carrara quadrilobed fountain.
 */
function buildChiostroPonente(c: Ctx): void {
  const { M, gY } = c;
  const CP = CHIOSTRO_PONENTE_RECT;

  c.box(M.cloisterPaving, CP.maxX - CP.minX, gY, CP.maxZ - CP.minZ, CP.cx, 0, CP.cz, false);
  for (const [sx, sz] of CORNERS) {
    const px = CP.cx + sx * 11.4;
    const pz = CP.cz + sz * 11.5;
    c.box(M.carraraMarble, 13.5, 0.24, 13.2, px, gY, pz, false);
    c.box(M.lawnGrass, 12.8, 0.24, 12.5, px, gY + 0.04, pz, false);
    addCitrusTree(c.grp, M, px, gY + 0.28, pz);
    addStoneBench(c.grp, M, px, gY, CP.cz + sz * 4.8, 0);
  }

  // Fontana del Chiostro: stepped plinth, hollow marble rim, VISIBLE turquoise water, 4 lobes & finial
  const fx = CP.fountainX;
  const fz = CP.fountainZ;
  c.cyl(M.carraraMarble, 4.9, 5.2, 0.42, fx, gY, fz, 20, false);
  // Outer open-ended marble basin wall + rounded coping rim
  c.cyl(M.carraraMarble, 4.2, 4.4, 0.95, fx, gY + 0.42, fz, 20, c.shadows, true);
  const basinRim = c.mesh(torusGeo(4.12, 0.22, 8, 24, Math.PI * 2), M.carraraMarble, fx, gY + 1.37, fz, false, true);
  basinRim.rotation.x = Math.PI / 2;
  // Visible turquoise water surface inside the basin!
  c.cyl(M.waterPool, 4.02, 4.02, 0.78, fx, gY + 0.44, fz, 20, false);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const lx = fx + Math.cos(a) * 3.55;
    const lz = fz + Math.sin(a) * 3.55;
    c.cyl(M.carraraMarble, 1.38, 1.48, 0.92, lx, gY + 0.42, lz, 14, false, true);
    const lobeRim = c.mesh(torusGeo(1.36, 0.16, 6, 16, Math.PI * 2), M.carraraMarble, lx, gY + 1.34, lz, false, true);
    lobeRim.rotation.x = Math.PI / 2;
    c.cyl(M.waterPool, 1.28, 1.28, 0.76, lx, gY + 0.44, lz, 14, false);
  }
  // Tiered central marble pedestal, upper bowl & sparkling water jet
  c.cyl(M.carraraMarble, 0.65, 1.05, 2.2, fx, gY + 0.85, fz, 12, false);
  c.cyl(M.carraraMarble, 1.55, 0.55, 0.45, fx, gY + 2.95, fz, 14, false);
  c.cyl(M.carraraMarble, 0.28, 0.52, 1.45, fx, gY + 3.4, fz, 10, false);
  c.cyl(M.waterPool, 0.08, 0.18, 0.75, fx, gY + 4.82, fz, 8, false);
  c.collideCircle(fx, fz, 4.95);
}

/**
 * 6. Scalone monumentale (Palazzotto / Vaccarini) & Corridoio dell'Orologio on the Piano Nobile.
 */
function buildScaloneAndCorridoio(c: Ctx): void {
  const { M, BM, gY, pnY } = c;
  const sc = BM.scalone;
  const midX = sc.lowerFlightMinX; // -676.0
  const stepsPerFlight = 16;
  const runZ = sc.midLandingMinZ - sc.minZ; // 14.5 m
  const stepDepth = runZ / stepsPerFlight;

  // Lower east flight (x: -676 .. -667.8): climbs south from ground floor (1.65) to mid-landing (4.25)
  for (let i = 0; i < stepsPerFlight; i++) {
    const t = (i + 1) / stepsPerFlight;
    const sz = sc.minZ + (i + 0.5) * stepDepth;
    const sy = gY + t * (BM.scaloneMidY - gY);
    c.box(i % 2 === 0 ? M.carraraMarble : M.limestoneTrim, 7.6, sy - gY, stepDepth + 0.06, -671.8, gY, sz, false);
  }

  // Grand mid-landing (z: -143.5 .. -138.0, y = 4.25)
  const landingD = sc.maxZ - sc.midLandingMinZ;
  const landingMidZ = (sc.midLandingMinZ + sc.maxZ) * 0.5;
  c.box(M.carraraMarble, 16.4, BM.scaloneMidY - gY, landingD, -676.0, gY, landingMidZ, false);

  // Upper west flight (x: -684.2 .. -676.0): climbs north from mid-landing (4.25) to Piano Nobile (6.85)
  for (let i = 0; i < stepsPerFlight; i++) {
    const t = (i + 1) / stepsPerFlight;
    const sz = sc.midLandingMinZ - (i + 0.5) * stepDepth;
    const sy = BM.scaloneMidY + t * (pnY - BM.scaloneMidY);
    c.box(i % 2 === 0 ? M.carraraMarble : M.limestoneTrim, 7.6, 0.45, stepDepth + 0.10, -680.2, sy - 0.45, sz, false);
  }

  // Central limestone spine balustrade, Piano Nobile safety balustrade, coffered vault & lantern
  const spineMidZ = (sc.minZ + sc.midLandingMinZ) * 0.5;
  c.box(M.siracusaLimestone, 0.72, 4.8, runZ, midX, gY, spineMidZ, false);
  c.collideBox(midX, spineMidZ, 0.85, runZ - 0.8);
  // Piano Nobile parapet overlooking the Scalone shaft (South edge z = -138.2 & East edge above lower flight)
  c.box(M.carraraMarble, 16.4, 1.05, 0.35, -676.0, pnY, sc.maxZ + 0.18, false);
  c.box(M.carraraMarble, 7.8, 1.05, 0.35, -671.9, pnY, sc.minZ - 0.18, false);
  c.box(M.stuccoVaultCoffer, 17.5, 0.7, 21.0, -676.0, ROOF_Y - 1.5, -148.0, false);
  c.cyl(M.wroughtIron, 0.04, 0.04, 5.2, -676.0, ROOF_Y - 6.8, -146.0, 6, false);
  c.mesh(sphereGeo(0.45, 10, 8), M.lampGlobe, -676.0, ROOF_Y - 7.0, -146.0, false, false);

  // Il Corridoio dell'Orologio — vaulted corridor running north on the Piano Nobile (z: -259 .. -158)
  // Connects seamlessly to the Coro di Notte & Biblioteca upper balconies without slicing their halls!
  const corrBridgeLen = 63.0; // z: -259 .. -196 (north of main cloister block to Coro di Notte)
  const corrBridgeMidZ = -227.5;
  c.box(M.cloisterPaving, 16.5, PN_THICK, corrBridgeLen, -676.0, pnY - PN_THICK, corrBridgeMidZ, false);
  // Flanking walls + roof for the north corridor bridge so it isn't floating open
  for (const side of [-1, 1]) {
    const wx = -676.0 + side * 8.1;
    c.box(M.volcanicStucco, 0.9, ROOF_Y - pnY, corrBridgeLen, wx, pnY, corrBridgeMidZ, false);
    c.collideBox(wx, corrBridgeMidZ, 1.1, corrBridgeLen);
  }
  c.box(M.terracottaRoof, 17.8, 2.2, corrBridgeLen + 1.0, -676.0, ROOF_Y, corrBridgeMidZ, false);

  // Properly oriented barrel vault arching UP (+Y) along the Z-axis, cleanly below ROOF_Y!
  const corrVaultLen = 100.0; // z: -258 .. -158
  const corrVault = c.mesh(
    new THREE.CylinderGeometry(7.0, 7.0, corrVaultLen, 18, 1, true, 0, Math.PI),
    M.stuccoVaultCoffer,
    -676.0,
    pnY + 3.6,
    -208.0,
    false,
    true,
  );
  corrVault.rotation.z = Math.PI / 2;
  corrVault.rotation.y = Math.PI / 2;

  // Rhythmic stucco arches & warm sconce globes every 14 m along the vaulted corridor
  for (let lz = -252; lz <= -162; lz += 14) {
    c.mesh(torusGeo(6.9, 0.32, 6, 18, Math.PI), M.limestoneTrim, -676.0, pnY + 3.6, lz, false, true);
    c.mesh(sphereGeo(0.24, 8, 6), M.lampGlobe, -676.0, pnY + 8.6, lz, false, false);
  }

  // Historic wall clock crowning the south end of the corridor
  c.box(M.gold, 2.5, 2.5, 0.25, -676.0, pnY + 4.8, -158.8, false);
  c.mesh(planeGeo(2.15, 2.15), M.clockFace, -676.0, pnY + 6.05, -159.0, false, false);
}

/**
 * 7. Hypogeum (y = -1.55): Cucine del Vaccarini, Cantine with the 1669 lava flow & Domus Romana.
 */
function buildHypogeum(c: Ctx): void {
  const { M, BM, gY, hypY } = c;
  const hr = BM.hypogeumRamp;

  // Descent ramp (NW corner of Chiostro dei Marmi: x: -744.5..-735.5, z: -195 -> -213)
  const rampSteps = 14;
  const rampLen = hr.topZ - hr.botZ; // 18 m
  for (let i = 0; i < rampSteps; i++) {
    const t = (i + 1) / rampSteps;
    const sz = hr.topZ - (i + 0.5) * (rampLen / rampSteps);
    const sy = gY + t * (hypY - gY);
    c.box(M.basaltStone, 8.6, 0.35, rampLen / rampSteps + 0.14, -740.0, sy - 0.35, sz, false);
  }

  // Cucine monumentali del Vaccarini (x: -744..-707, z: -221..-196)
  c.box(M.basaltStone, 65.0, 0.35, 26.0, -711.5, hypY - 0.35, -208.5, false);
  c.box(M.volcanicStucco, 65.0, 0.55, 25.5, -711.5, gY + 2.4, -208.5, false); // kitchen ceiling
  c.box(M.siracusaLimestone, 65.0, 4.4, 1.1, -711.5, hypY, -221.0, false);
  c.collideBox(-711.5, -221.0, 65.0, 1.4);

  // Vaulted stone piers framing the monumental kitchens
  for (const px of [-734.0, -710.0]) {
    for (const pz of [-216.5, -200.5]) {
      c.box(M.siracusaLimestone, 1.2, gY + 2.4 - hypY, 1.2, px, hypY, pz, false);
      c.collideBox(px, pz, 1.3, 1.3);
    }
  }

  // Central stone hearth island, warm glowing hearths & conical chimneys
  c.box(M.siracusaLimestone, 14.0, 1.25, 4.4, -722.0, hypY, -208.5, false);
  c.box(M.basaltStone, 14.4, 0.22, 4.8, -722.0, hypY + 1.25, -208.5, false);
  for (const cx of [-726.0, -718.0]) {
    c.cyl(M.unfinishedMasonry, 0.9, 2.4, 3.2, cx, hypY + 2.5, -208.5, 12, false);
    c.mesh(sphereGeo(0.35, 8, 8), M.lampGlobe, cx, hypY + 1.75, -208.5, false, false);
  }
  c.collideBox(-722.0, -208.5, 14.2, 4.6);

  // Cantine / Museo della Fabbrica — exposed 1669 Etna lava tongue (seeded, order-sensitive RNG)
  const rng = mulberry32(16692);
  for (let i = 0; i < 16; i++) {
    const lx = -704.0 + rng() * 23.0;
    const lz = -219.0 + rng() * 19.0;
    const lr = 1.4 + rng() * 2.4;
    const rock = c.mesh(new THREE.DodecahedronGeometry(lr, 1), M.lavaFlow1669, lx, hypY + lr * 0.55, lz, false, true);
    rock.scale.set(1.3, 0.85 + rng() * 0.4, 1.1);
  }

  // Giancarlo De Carlo's red-steel museum catwalk with stanchions
  c.box(M.deCarloRed, 24.0, 0.22, 2.6, -695.0, hypY + 0.15, -206.5, false);
  c.box(M.deCarloRed, 24.0, 0.08, 0.08, -695.0, hypY + 1.32, -207.8, false);
  c.box(M.deCarloRed, 24.0, 0.08, 0.08, -695.0, hypY + 1.32, -205.2, false);
  for (let sx = -706.5; sx <= -683.5; sx += 3.8) {
    c.box(M.deCarloRed, 0.08, 1.05, 0.08, sx, hypY + 0.35, -207.8, false);
    c.box(M.deCarloRed, 0.08, 1.05, 0.08, sx, hypY + 0.35, -205.2, false);
  }

  // Domus Romana sotterranea (x: -738..-712, z: -196..-175, under the NW Chiostro dei Marmi)
  const dom = BM.domusRomanaRect;
  const domCx = (dom.minX + dom.maxX) * 0.5;
  const domCz = (dom.minZ + dom.maxZ) * 0.5;
  c.box(M.basaltStone, 26.0, 0.35, 21.5, domCx, hypY - 0.35, domCz, false);

  const mosaic = c.mesh(planeGeo(14.5, 12.5), M.romanMosaic, domCx, hypY + 0.04, domCz, false, true);
  mosaic.rotation.x = -Math.PI / 2;

  // Excavated reticulate walls & museum illumination
  c.box(M.unfinishedMasonry, 16.0, 1.1, 0.85, domCx, hypY, dom.maxZ - 2.0, false);
  c.box(M.unfinishedMasonry, 0.85, 1.1, 13.5, dom.maxX - 2.0, hypY, domCz, false);
  for (const [lx, lz] of [
    [domCx - 5, domCz - 4],
    [domCx + 5, domCz - 4],
    [domCx, domCz + 4],
  ] as [number, number][]) {
    c.mesh(sphereGeo(0.28, 8, 8), M.lampGlobe, lx, hypY + 2.6, lz, false, false);
  }
}

/** 8a. Anti-Refettorio — circular domed rotunda (walkable interior). */
function buildAntiRefettorio(c: Ctx): void {
  const { M, BM, gY, pnY } = c;
  const ar = BM.antiRefettorio; // cx: -694, cz: -281, r: 10.6
  const wallH = NW_HALL_WALL_H;

  c.cyl(M.cloisterPaving, ar.r, ar.r, gY, ar.cx, 0, ar.cz, 24, false);

  // Drum with open East (to Coro/Spine), West (to Refettorio) and South arches
  const segs = 12;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const deg = ((a * 180) / Math.PI + 360) % 360;
    if (deg < 24 || deg > 336 || Math.abs(deg - 180) < 24 || Math.abs(deg - 90) < 24) continue;
    const wx = ar.cx + Math.cos(a) * ar.r;
    const wz = ar.cz + Math.sin(a) * ar.r;
    const seg = c.mesh(boxGeo(1.1, wallH, 5.2), M.volcanicStucco, wx, gY + wallH * 0.5, wz, c.shadows, true);
    seg.rotation.y = -a;
    c.collideCircle(wx, wz, 1.5);
  }

  // Terracotta dome + coffered white interior vault
  const dome = c.mesh(
    new THREE.SphereGeometry(ar.r + 0.3, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.45),
    M.terracottaRoof,
    ar.cx,
    gY + wallH,
    ar.cz,
    false,
    true,
  );
  dome.scale.set(1, 0.55, 1);
  const inner = c.mesh(
    new THREE.SphereGeometry(ar.r - 0.5, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
    M.stuccoVaultCoffer,
    ar.cx,
    gY + wallH - 0.5,
    ar.cz,
    false,
    false,
  );
  inner.scale.set(1, 0.52, 1);

  // De Carlo red-steel balcony ring
  const ring = c.mesh(torusGeo(ar.r - 1.2, 0.22, 6, 28, Math.PI * 2), M.deCarloRed, ar.cx, pnY + 0.9, ar.cz, false, false);
  ring.rotation.x = Math.PI / 2;
}

/** 8b. Refettorio Grande / Aula Magna Santo Mazzarino (x: -735.5..-704, z: -293.5..-268.5). */
function buildRefettorioGrande(c: Ctx): void {
  const { M, BM, gY } = c;
  const wallH = NW_HALL_WALL_H;
  const ref = BM.refettorioRect;
  const refW = ref.maxX - ref.minX;
  const refD = ref.maxZ - ref.minZ;
  const refCx = (ref.minX + ref.maxX) * 0.5;
  const refCz = (ref.minZ + ref.maxZ) * 0.5;

  c.box(M.cloisterPaving, refW, gY, refD, refCx, 0, refCz, false);

  // North, south and west walls (east side stays open to the Anti-Refettorio)
  c.box(M.volcanicStucco, refW, wallH, 1.2, refCx, gY, ref.minZ, c.shadows);
  c.collideBox(refCx, ref.minZ, refW, 1.4);
  c.box(M.volcanicStucco, refW, wallH, 1.2, refCx, gY, ref.maxZ, c.shadows);
  c.collideBox(refCx, ref.maxZ, refW, 1.4);
  c.box(M.volcanicStucco, 1.2, wallH, refD, ref.minX, gY, refCz, c.shadows);
  c.collideBox(ref.minX, refCz, 1.4, refD);

  // Vaulted coffered ceiling — properly oriented arching UP (+Y) along X-axis!
  const vault = c.mesh(
    new THREE.CylinderGeometry(refD * 0.48, refD * 0.48, refW, 18, 1, true, 0, Math.PI),
    M.stuccoVaultCoffer,
    refCx,
    gY + wallH - 3.6,
    refCz,
    false,
    false,
  );
  vault.rotation.z = Math.PI / 2;
  vault.scale.set(0.32, 1, 1); // shallow elliptical baroque vault fitting cleanly under roof!
  c.box(M.terracottaRoof, refW + 1.0, 2.8, refD + 1.0, refCx, gY + wallH, refCz, false);

  // Auditorium walnut benches & lectern
  for (let bx = -729; bx <= -711; bx += 3.6) {
    c.box(M.walnutWood, 1.2, 0.85, 14.0, bx, gY, refCz, false);
  }
  c.box(M.walnutWood, 2.2, 1.4, 5.0, -732.5, gY, refCz, false);
}

/** 8c. Coro di Notte — enclosed oval domed hall with open arches & walnut choir stalls. */
function buildCoroDiNotte(c: Ctx): void {
  const { M, BM, gY } = c;
  const cn = BM.coroDiNotte; // cx = -675.5, cz = -269.5, rx = 9.2, rz = 10.8
  const wallH = NW_HALL_WALL_H;

  c.cyl(M.cloisterPaving, cn.rx, cn.rx, gY, cn.cx, 0, cn.cz, 20, false);

  // Oval masonry drum walls with wide open passages North (Biblioteca), South (Spine) & West (Anti-Refettorio)
  const segs = 12;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const deg = ((a * 180) / Math.PI + 360) % 360;
    // Open passages at West (180°), South (90°), North (270°)
    if (Math.abs(deg - 180) < 26 || Math.abs(deg - 90) < 26 || Math.abs(deg - 270) < 26) continue;
    const wx = cn.cx + Math.cos(a) * cn.rx;
    const wz = cn.cz + Math.sin(a) * cn.rz;
    const seg = c.mesh(boxGeo(1.1, wallH, 5.4), M.volcanicStucco, wx, gY + wallH * 0.5, wz, false, true);
    seg.rotation.y = -a;
    c.collideCircle(wx, wz, 1.4);
  }

  // Exterior terracotta dome + interior coffered oval vault
  const dome = c.mesh(
    new THREE.SphereGeometry(cn.rx + 0.4, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
    M.terracottaRoof,
    cn.cx,
    gY + wallH,
    cn.cz,
    false,
    true,
  );
  dome.scale.set(1.0, 0.58, cn.rz / cn.rx);

  const inner = c.mesh(
    new THREE.SphereGeometry(cn.rx - 0.45, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
    M.stuccoVaultCoffer,
    cn.cx,
    gY + wallH - 0.5,
    cn.cz,
    false,
    false,
  );
  inner.scale.set(1.0, 0.54, cn.rz / cn.rx);

  for (let i = 0; i < 10; i++) {
    const a = -Math.PI * 0.35 + (i / 9) * Math.PI * 0.7;
    c.box(M.walnutWood, 1.2, 2.8, 1.8, cn.cx + Math.cos(a) * 6.8, gY, cn.cz + Math.sin(a) * 7.8, false);
  }
  c.mesh(sphereGeo(0.4, 10, 8), M.lampGlobe, cn.cx, gY + 8.5, cn.cz, false, false);
}

/**
 * 9. Biblioteche Riunite Civica e A. Ursino Recupero — long north wing,
 *    x: -684.5 .. -660.5, z: -345 .. -281 (24 m × 64 m, 2 walkable reading levels).
 */
function buildBiblioteca(c: Ctx): void {
  const { M, BM, gY, pnY } = c;
  const lib = BM.bibliotecaRect;
  const libW = lib.maxX - lib.minX;
  const libD = lib.maxZ - lib.minZ;
  const libCx = (lib.minX + lib.maxX) * 0.5;
  const libCz = (lib.minZ + lib.maxZ) * 0.5;
  const libH = 16.2;

  c.box(M.cloisterPaving, libW, gY, libD, libCx, 0, libCz, false);

  // East & west walls lined with 2-tier walnut bookshelves + upper walkable balcony (y = pnY)
  for (const side of [-1, 1]) {
    const wx = side < 0 ? lib.minX : lib.maxX;
    c.box(M.warmOchreStucco, 1.3, libH, libD, wx, gY, libCz, c.shadows);
    c.collideBox(wx, libCz, 1.6, libD);
    c.box(M.bookshelfWall, 0.85, libH - 2.6, libD - 4.0, wx - side * 1.1, gY, libCz, false);
    c.box(M.walnutWood, 4.2, 0.4, libD - 3.0, wx - side * 2.8, pnY - 0.4, libCz, false);
    c.box(M.wroughtIron, 0.14, 1.05, libD - 3.0, wx - side * 4.8, pnY, libCz, false);
  }
  // South connecting upper balcony bridge linking Corridoio dell'Orologio to both reading galleries
  c.box(M.walnutWood, libW - 2.4, 0.4, 3.6, libCx, pnY - 0.4, lib.maxZ - 2.2, false);
  c.box(M.wroughtIron, libW - 10.0, 1.05, 0.14, libCx, pnY, lib.maxZ - 4.0, false);

  // North end wall (facing Piazza Annibale Riccò / Piazza Vaccarini) with 3 tall arched windows
  c.box(M.warmOchreStucco, libW, libH, 1.4, libCx, gY, lib.minZ, c.shadows);
  c.collideBox(libCx, lib.minZ, libW, 1.6);
  for (const dx of [-6.0, 0, 6.0]) {
    c.box(M.baroqueWindow, 2.4, 4.4, 0.2, libCx + dx, pnY + 1.8, lib.minZ + 0.72, false);
  }

  // Barrel-vaulted ceiling — properly oriented arching UP (+Y) along Z-axis!
  const vault = c.mesh(
    new THREE.CylinderGeometry(libW * 0.48, libW * 0.48, libD, 18, 1, true, 0, Math.PI),
    M.stuccoVaultCoffer,
    libCx,
    gY + libH - 3.8,
    libCz,
    false,
    false,
  );
  vault.rotation.z = Math.PI / 2;
  vault.rotation.y = Math.PI / 2;
  vault.scale.set(0.32, 1, 1);
  c.box(M.terracottaRoof, libW + 1.2, 2.4, libD + 1.2, libCx, gY + libH, libCz, false);

  // Reading tables & green banker lamps down the centre of Sala Vaccarini
  for (let tz = -336; tz <= -290; tz += 11.5) {
    c.box(M.walnutWood, 3.6, 0.85, 6.2, libCx, gY, tz, false);
    for (const dz of [-1.8, 1.8]) {
      c.cyl(M.gold, 0.08, 0.12, 0.42, libCx, gY + 0.85, tz + dz, 8, false);
      c.box(M.bankerLampGreen, 0.42, 0.18, 0.24, libCx, gY + 1.25, tz + dz, false);
    }
    c.collideBox(libCx, tz, 3.8, 6.4);
  }
}

/**
 * 10. Orto dei Novizi (1669 lava cliff + De Carlo red bridge).
 */
function buildOrtoNovizi(c: Ctx): void {
  const { M, BM, gY } = c;

  // Jagged 1669 lava bank supporting the garden (x: -751.5..-681.5, z: -261..-222.5, y = 2.40)
  const novW = 70.0;
  const novD = 38.5;
  const novCx = -716.5;
  const novCz = -241.75;
  c.box(M.lavaFlow1669, novW + 1.2, BM.noviziY - 0.15, novD + 1.2, novCx, 0, novCz, false);
  c.box(M.gravelPath, novW - 1.0, 0.22, novD - 1.0, novCx, BM.noviziY - 0.22, novCz, false);

  // Dark basalt boulders fringing the west perimeter (seeded, order-sensitive RNG)
  const rng = mulberry32(16699);
  for (let i = 0; i < 14; i++) {
    const lx = -751.5 + rng() * 3.0;
    const lz = -260.0 + i * 2.75;
    const rock = c.mesh(new THREE.DodecahedronGeometry(1.5 + rng() * 0.9, 1), M.lavaFlow1669, lx, 1.4, lz, false, true);
    rock.scale.set(1.2, 1.35, 1.1);
  }

  // Giancarlo De Carlo's red-steel footbridge from the monastery east side into the garden
  c.box(M.deCarloRed, 6.2, 0.32, 4.2, -684.0, BM.noviziY - 0.25, -242.0, false);
  for (const sz of [-244.0, -240.0]) {
    c.box(M.deCarloRed, 6.4, 0.10, 0.12, -684.0, BM.noviziY + 1.02, sz, false);
    for (const sx of [-686.8, -685.0, -683.0, -681.2]) {
      c.box(M.deCarloRed, 0.10, 1.05, 0.10, sx, BM.noviziY, sz, false);
    }
  }

  // North transition steps down toward Anti-Refettorio / Refettorio
  for (let s = 0; s < 4; s++) {
    const t = (s + 1) / 4;
    c.box(M.limestoneTrim, 8.0, gY + t * (BM.noviziY - gY), 1.15, -716.5, 0, -260.6 + s * 1.1, false);
  }

  // Mediterranean parterres: palm + cypress + citrus
  for (const [gx, gz] of [
    [-735, -250],
    [-702, -250],
    [-735, -232],
    [-702, -232],
  ] as [number, number][]) {
    c.box(M.limestoneTrim, 22.0, 0.24, 12.5, gx, BM.noviziY, gz, false);
    c.box(M.lawnGrass, 21.2, 0.24, 11.7, gx, BM.noviziY + 0.04, gz, false);
    addDatePalm(c.grp, M, gx - 5.0, BM.noviziY + 0.28, gz, 8.6, Math.abs(Math.round(gx + gz)));
    addCypress(c.grp, M, gx + 6.5, BM.noviziY + 0.28, gz - 2.0, 7.6);
    addCitrusTree(c.grp, M, gx + 1.5, BM.noviziY + 0.28, gz + 2.5);
  }
  addJacarandaTree(c.grp, M, -716.5, BM.noviziY + 0.28, -248.0, 1.3);

  // Stone amphitheatre steps (west side)
  for (let s = 0; s < 3; s++) {
    const arc = c.mesh(
      torusGeo(6.5 + s * 1.3, 0.42, 6, 18, Math.PI),
      M.limestoneTrim,
      -718.0,
      BM.noviziY + 0.2 + s * 0.45,
      -237.0,
      false,
      true,
    );
    arc.rotation.x = Math.PI / 2;
  }
}

/**
 * 11. Southern umbrella-pine promenade — 10 Italian stone pines above Via Teatro Greco.
 */
function buildPinePromenade(c: Ctx): void {
  const { M, BM } = c;

  c.box(M.piazzaPaving, 166.0, BM.pinePromenadeY, 18.0, -668.0, 0, -117.0, false);
  // Retaining baroque limestone wall overlooking Via Teatro Greco
  c.box(M.siracusaLimestone, 166.0, BM.pinePromenadeY + 0.65, 0.75, -668.0, 0, -108.4, false);
  c.box(M.limestoneTrim, 166.4, 0.16, 0.92, -668.0, BM.pinePromenadeY + 0.65, -108.4, false);

  for (let i = 0; i < 10; i++) {
    const px = -742.0 + i * 16.4;
    const pz = -117.5 + (i % 2 === 0 ? -1.4 : 1.2);
    c.box(M.limestoneTrim, 4.4, 0.26, 4.4, px, BM.pinePromenadeY, pz, false);
    c.box(M.lawnGrass, 3.8, 0.26, 3.8, px, BM.pinePromenadeY + 0.04, pz, false);
    addUmbrellaPine(c.grp, M, px, BM.pinePromenadeY + 0.28, pz, 13.5 + (i % 3) * 1.4, 5.8 + (i % 2) * 0.8);
    c.collideCircle(px, pz, 0.65);
  }
}

/* ── 8. Public entry point ──────────────────────────────────────────────── */

export function buildBenedettiniMonastery(
  root: THREE.Object3D,
  M: BenedettiniMats,
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl: boolean,
): void {
  const ctx = createCtx(root, M, colliders, circles, isSoftwareGl);

  geoCache = new Map();
  try {
    buildEastForecourtAndFacade(ctx);
    buildMainBlockShell(ctx);
    buildCloisterColonnades(ctx);
    buildChiostroLevante(ctx);
    buildChiostroPonente(ctx);
    buildScaloneAndCorridoio(ctx);
    buildHypogeum(ctx);
    buildAntiRefettorio(ctx);
    buildRefettorioGrande(ctx);
    buildCoroDiNotte(ctx);
    buildBiblioteca(ctx);
    buildOrtoNovizi(ctx);
    buildPinePromenade(ctx);
  } finally {
    // Meshes keep their (shared) geometries; the cache itself must not outlive the build.
    geoCache = null;
  }
}