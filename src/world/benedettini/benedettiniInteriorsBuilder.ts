import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { mulberry32 } from '../../utils';
import {
  BENEDETTINI_METRICS,
  CHIOSTRO_LEVANTE_RECT,
  CHIOSTRO_PONENTE_RECT,
  ORTO_NOVIZI_POLYGON,
} from './benedettiniLayout';
import type { BenedettiniMats } from './benedettiniMaterials';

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
  const m = mk(new THREE.BoxGeometry(w, h, d), mat, x, y + h * 0.5, z, cs, true);
  parent.add(m);
  return m;
}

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
): THREE.Mesh {
  const m = mk(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y + h * 0.5, z, cs, true);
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

/* ── Composite Botanical Helpers (3–12 part grounded procedural trees) ─── */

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
  addBox(parent, M.limestoneTrim, w + 0.44, h + 0.36, 0.18, x, y - 0.16, 0.04, false);
  addBox(parent, M.baroqueWindow, w, h, 0.12, x, y, 0.10, false);
  const topY = y + h + 0.18;
  addBox(parent, M.limestoneTrim, w + 0.66, 0.22, 0.28, x, topY, 0.08, false);
  if (ped === 'tri') {
    const s = new THREE.Shape();
    s.moveTo(-(w + 0.66) / 2, 0);
    s.lineTo((w + 0.66) / 2, 0);
    s.lineTo(0, 0.52);
    s.closePath();
    parent.add(mk(new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: false }), M.limestoneTrim, x, topY + 0.22, 0.04, false, true));
  } else {
    const arch = mk(new THREE.TorusGeometry(w * 0.44, 0.10, 6, 14, Math.PI), M.limestoneTrim, x, topY + 0.18, 0.16, false, true);
    arch.scale.set(1.06, ped === 'omega' ? 0.72 : 0.52, 1.0);
    parent.add(arch);
    if (ped === 'omega') {
      parent.add(mk(new THREE.SphereGeometry(0.14, 8, 6), M.carraraMarble, x, topY + 0.46, 0.18, false, true));
    }
  }
  if (withBalcony) {
    const bW = w + 0.82;
    const bD = 0.76;
    addBox(parent, M.limestoneTrim, bW, 0.20, bD, x, y - 0.28, bD * 0.5, false);
    for (const sx of [-0.36, 0.36]) {
      addBox(parent, M.limestoneTrim, 0.20, 0.44, bD * 0.78, x + sx * bW, y - 0.72, bD * 0.38, false);
    }
    parent.add(mk(new THREE.PlaneGeometry(bW, 0.90), M.railingAlpha, x, y + 0.36, bD, false, true));
  }
}

export function addDatePalm(
  parent: THREE.Object3D,
  M: BenedettiniMats,
  x: number,
  y: number,
  z: number,
  height = 7.8,
  seed = 1,
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const rng = mulberry32(seed * 97 + 13);
  addCyl(g, M.bark, 0.18, 0.29, height, 0, 0, 0, 8, true);
  for (let r = 0.9; r < height - 0.6; r += 0.95) {
    addCyl(g, M.bark, 0.24 - (r / height) * 0.06, 0.25 - (r / height) * 0.06, 0.14, 0, r, 0, 7, false);
  }
  const crownY = height - 0.15;
  for (let tier = 0; tier < 2; tier++) {
    const fronds = tier === 0 ? 7 : 9;
    for (let i = 0; i < fronds; i++) {
      const ang = (i / fronds) * Math.PI * 2 + tier * 0.34 + rng() * 0.16;
      const frond = new THREE.Group();
      frond.position.set(0, crownY + (tier === 0 ? 0.18 : -0.08), 0);
      frond.rotation.y = ang;
      const len = (tier === 0 ? 2.2 : 2.9) + rng() * 0.5;
      const seg1 = mk(new THREE.BoxGeometry(0.42, 0.08, len * 0.58), M.foliagePalm, 0, 0.24, len * 0.28, false, true);
      seg1.rotation.x = tier === 0 ? -0.34 : -0.06;
      frond.add(seg1);
      const seg2 = mk(
        new THREE.ConeGeometry(0.32, len * 0.62, 4),
        tier === 0 ? M.foliageMid : M.foliagePalm,
        0,
        tier === 0 ? 0.20 : -0.18,
        len * 0.72,
        false,
        true,
      );
      seg2.rotation.x = tier === 0 ? Math.PI * 0.58 : Math.PI * 0.74;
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
  const g = new THREE.Group();
  g.position.set(x, y, z);
  addCyl(g, M.bark, 0.32, 0.48, height * 0.78, 0, 0, 0, 8, true);
  for (const [bx, bz, rx, rz] of [
    [0.7, 0.4, 0.32, -0.45],
    [-0.7, -0.35, -0.28, 0.42],
    [0.2, -0.7, -0.45, -0.12],
  ] as [number, number, number, number][]) {
    const limb = mk(new THREE.CylinderGeometry(0.14, 0.20, 2.8, 6), M.bark, bx, height * 0.72, bz, false, true);
    limb.rotation.set(rx, 0, rz);
    g.add(limb);
  }
  for (const [cx, cy, cz, sx, sy, sz, mat] of [
    [0, height * 0.84, 0, radius * 0.94, radius * 0.34, radius * 0.90, M.foliageDeep],
    [radius * 0.48, height * 0.87, radius * 0.26, radius * 0.64, radius * 0.28, radius * 0.58, M.foliageMid],
    [-radius * 0.46, height * 0.86, -radius * 0.22, radius * 0.64, radius * 0.30, radius * 0.60, M.foliageDeep],
    [0.14, height * 0.93, -radius * 0.36, radius * 0.58, radius * 0.26, radius * 0.54, M.foliageMid],
    [-0.20, height * 0.96, 0.32, radius * 0.52, radius * 0.24, radius * 0.52, M.foliagePalm],
  ] as [number, number, number, number, number, number, THREE.Material][]) {
    const puff = mk(new THREE.DodecahedronGeometry(1.0, 1), mat, cx, cy, cz, true, true);
    puff.scale.set(sx, sy, sz);
    g.add(puff);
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
  const g = new THREE.Group();
  g.position.set(x, y, z);
  addCyl(g, M.bark, 0.20 * scale, 0.30 * scale, 3.2 * scale, 0, 0, 0, 7, true);
  const puffs: [number, number, number, number, THREE.Material][] = [
    [0, 4.4, 0, 2.1, M.jacarandaBloom],
    [1.35, 4.8, 0.8, 1.55, M.jacarandaBloom],
    [-1.25, 4.5, 0.65, 1.65, M.foliageMid],
    [0.4, 5.2, -1.1, 1.5, M.jacarandaBloom],
    [-0.6, 5.4, 0.3, 1.35, M.jacarandaBloom],
  ];
  for (const [px, py, pz, r, mat] of puffs) {
    const m = mk(new THREE.DodecahedronGeometry(r * scale, 1), mat, px * scale, py * scale, pz * scale, true, true);
    m.scale.set(1.12, 0.78, 1.08);
    g.add(m);
  }
  parent.add(g);
}

export function addCitrusTree(parent: THREE.Object3D, M: BenedettiniMats, x: number, y: number, z: number): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  addCyl(g, M.bark, 0.09, 0.13, 1.35, 0, 0, 0, 7, false);
  for (const [cx, cy, cz, r, mat] of [
    [0, 1.95, 0, 0.88, M.foliageDeep],
    [0.42, 2.08, 0.28, 0.64, M.foliageMid],
    [-0.44, 1.98, -0.24, 0.66, M.foliageDeep],
  ] as [number, number, number, number, THREE.Material][]) {
    g.add(mk(new THREE.DodecahedronGeometry(r, 1), mat, cx, cy, cz, true, true));
  }
  for (const [ox, oy, oz] of [
    [0.72, 2.15, 0.45],
    [-0.68, 1.95, 0.52],
    [0.25, 2.48, -0.62],
    [-0.45, 2.30, -0.52],
  ] as [number, number, number][]) {
    g.add(mk(new THREE.SphereGeometry(0.11, 6, 6), M.citrusOrange, ox, oy, oz, false, false));
  }
  parent.add(g);
}

export function addCypress(parent: THREE.Object3D, M: BenedettiniMats, x: number, y: number, z: number, height = 6.8): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  addCyl(g, M.bark, 0.11, 0.15, 1.0, 0, 0, 0, 6, false);
  const tiers = 5;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const r = (1 - t * 0.72) * 0.76;
    const h = (height / tiers) * 1.45;
    const cy = 0.8 + t * (height - 1.1);
    const seg = mk(new THREE.DodecahedronGeometry(r, 1), i % 2 === 0 ? M.foliageDeep : M.foliageMid, 0, cy + h * 0.45, 0, true, true);
    seg.scale.set(0.95, h / Math.max(0.25, r * 1.35), 0.95);
    g.add(seg);
  }
  parent.add(g);
}

export function addStoneBench(parent: THREE.Object3D, M: BenedettiniMats, x: number, y: number, z: number, ry = 0): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  addBox(g, M.limestoneTrim, 2.2, 0.12, 0.60, 0, 0.44, 0, false);
  addBox(g, M.limestoneTrim, 0.22, 0.44, 0.48, -0.82, 0, 0, false);
  addBox(g, M.limestoneTrim, 0.22, 0.44, 0.48, 0.82, 0, 0, false);
  parent.add(g);
}

/* ═══════════════════════════════════════════════════════════════════════════
 * MONASTERO DEI BENEDETTINI DI SAN NICOLÒ L'ARENA — FULL WALKABLE 1:1 BUILDER
 * ═══════════════════════════════════════════════════════════════════════════ */

export function buildBenedettiniMonastery(
  root: THREE.Object3D,
  M: BenedettiniMats,
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl: boolean,
): void {
  const BM = BENEDETTINI_METRICS;
  const gY = BM.groundFloorY; // 1.65m
  const pnY = BM.pianoNobileY; // 6.85m
  const hypY = BM.hypogeumY; // -1.55m
  const roofY = 17.8;

  const monGrp = new THREE.Group();
  monGrp.name = 'monastero-benedettini-1to1';
  root.add(monGrp);

  /* ─────────────────────────────────────────────────────────────────────────
   * 1. EAST FORECOURT (OFFICINE CULTURALI), CURVED DOUBLE STAIR & BAROQUE FACADE
   * ───────────────────────────────────────────────────────────────────────── */
  addBox(monGrp, M.piazzaPaving, 12.5, BM.forecourtY, 71.0, -579.25, 0, -161.5, false);
  // Subtle east ramp from Piazza Dante (-574.0 -> -576.5)
  for (let i = 0; i < 3; i++) {
    const t = (i + 1) / 3;
    addBox(monGrp, M.limestoneTrim, 0.9, BM.piazzaY + t * (BM.forecourtY - BM.piazzaY), 70.0, -574.4 - i * 0.85, 0, -161.5, false);
  }
  // Iconic curved double entrance stair climbing West into main Baroque Portal (x: -579 -> -585, z: -163)
  for (let i = 0; i < 6; i++) {
    const t = (i + 1) / 6;
    const sw = 1.05;
    const sx = -579.2 - i * 0.98;
    const sd = 13.6 - i * 0.7;
    addBox(monGrp, i % 2 === 0 ? M.carraraMarble : M.limestoneTrim, sw, BM.forecourtY + t * (gY - BM.forecourtY), sd, sx, 0, -163.0, false);
  }
  // Curved stone balustrades flanking entrance forecourt stair
  for (const sz of [-170.8, -155.2]) {
    addBox(monGrp, M.siracusaLimestone, 6.2, gY + 0.85, 0.75, -582.0, 0, sz, false);
    addBox(monGrp, M.limestoneTrim, 1.1, 1.35, 1.1, -578.8, BM.forecourtY, sz, false);
    circles.push({ x: -578.8, z: sz, r: 0.7 });
  }

  // EAST VACCARINI MONUMENTAL BAROQUE FACADE (x = -585.5, z: -196.5 .. -126.5) — OPEN PORTAL z: -167..-159!
  addBox(monGrp, M.volcanicStucco, 1.6, roofY - gY, 29.5, -585.5, gY, -181.75, !isSoftwareGl);
  pushWorldAABB(colliders, -585.5, -181.75, 1.9, 29.5);
  addBox(monGrp, M.volcanicStucco, 1.6, roofY - gY, 32.5, -585.5, gY, -142.75, !isSoftwareGl);
  pushWorldAABB(colliders, -585.5, -142.75, 1.9, 32.5);
  // Upper facade over open portal (y >= gY + 5.2)
  addBox(monGrp, M.volcanicStucco, 1.6, roofY - (gY + 5.2), 8.2, -585.5, gY + 5.2, -163.0, false);
  // Portal surround + UNESCO Marble Plaque facing East (+X)
  addBox(monGrp, M.siracusaLimestone, 0.9, 5.8, 1.2, -584.5, gY, -167.4, false);
  addBox(monGrp, M.siracusaLimestone, 0.9, 5.8, 1.2, -584.5, gY, -158.6, false);
  addBox(monGrp, M.limestoneTrim, 1.1, 0.9, 10.2, -584.4, gY + 5.2, -163.0, false);
  const plaque = mk(new THREE.BoxGeometry(0.14, 1.25, 4.8), M.plaqueMat, -584.3, gY + 6.45, -163.0, false, true);
  monGrp.add(plaque);

  // Rhythmic Baroque windows, pilasters & wrought-iron balconies along East Facade
  const eastWall = new THREE.Group();
  eastWall.position.set(-584.65, gY, -161.5);
  eastWall.rotation.y = Math.PI / 2;
  monGrp.add(eastWall);
  for (let lz = -31; lz <= 31; lz += 6.2) {
    addBox(eastWall, M.siracusaLimestone, 0.72, roofY - gY - 0.6, 0.28, lz, 0, 0.08, false);
    if (Math.abs(lz + 1.5) > 4.2) {
      addBaroqueWindow(eastWall, M, lz, 1.2, 1.65, 2.9, 'seg', false);
    }
    addBaroqueWindow(eastWall, M, lz, 6.2, 1.75, 3.25, 'omega', true);
    addBaroqueWindow(eastWall, M, lz, 11.4, 1.55, 2.55, 'tri', false);
  }
  addBox(monGrp, M.limestoneTrim, 2.4, 0.65, 71.0, -585.5, roofY - 0.55, -161.5, false);

  /* ─────────────────────────────────────────────────────────────────────────
   * 2. DOUBLE-CLOISTER MAIN MONASTERY BLOCK (GROUND FLOOR & PIANO NOBILE!)
   *    x: -746 .. -585, z: -196 .. -126.5 (161m × 69.5m!)
   * ───────────────────────────────────────────────────────────────────────── */

  // Ground-floor ambulatory slab covering the double-cloister wings (with hollow gardens!)
  // East Wing (x: -606..-585), Central Spine (x: -685..-666), West Wing (x: -746..-735)
  // South Wing (z: -137..-126.5), North Wing (z: -196..-186.5)
  addBox(monGrp, M.cloisterPaving, 21.0, gY, 69.5, -595.5, 0, -161.25, false);
  addBox(monGrp, M.cloisterPaving, 19.5, gY, 69.5, -675.75, 0, -161.25, false);
  addBox(monGrp, M.cloisterPaving, 11.5, gY, 69.5, -740.25, 0, -161.25, false);
  addBox(monGrp, M.cloisterPaving, 161.0, gY, 14.5, -665.5, 0, -133.75, false);
  addBox(monGrp, M.cloisterPaving, 161.0, gY, 10.5, -665.5, 0, -191.25, false);

  // SOUTH MONUMENTAL BAROQUE FACADE (z = -126.5, x: -746..-585, facing Via Teatro Greco & Umbrella Pines!)
  addBox(monGrp, M.volcanicStucco, 161.5, roofY - gY, 1.6, -665.5, gY, -126.5, !isSoftwareGl);
  pushWorldAABB(colliders, -665.5, -126.5, 161.5, 1.9);
  addBox(monGrp, M.limestoneTrim, 162.5, 0.72, 2.2, -665.5, roofY - 0.6, -126.5, false);
  const southWall = new THREE.Group();
  southWall.position.set(-665.5, gY, -125.65);
  monGrp.add(southWall);
  for (let wx = -74; wx <= 74; wx += 8.2) {
    addBox(southWall, M.siracusaLimestone, 0.72, roofY - gY - 0.6, 0.28, wx, 0, 0.08, false);
    addBaroqueWindow(southWall, M, wx + 4.1, 1.3, 1.6, 2.8, 'seg', false);
    addBaroqueWindow(southWall, M, wx + 4.1, 6.2, 1.75, 3.25, 'omega', true);
    addBaroqueWindow(southWall, M, wx + 4.1, 11.4, 1.55, 2.55, 'tri', false);
  }

  // WEST OUTER WALL (x = -746.0, z: -195..-126.5) — OPEN passage at North end into Hypogeum Ramp!
  addBox(monGrp, M.volcanicStucco, 1.6, roofY - gY, 68.0, -746.0, gY, -160.5, !isSoftwareGl);
  pushWorldAABB(colliders, -746.0, -160.5, 1.9, 68.0);

  // NORTH OUTER WALL OF DOUBLE-CLOISTER BLOCK (z = -196.0)
  // Left OPEN at:
  //   1) x: -621.5 .. -615.5 (direct link to South Transept of Chiesa di San Nicolò!)
  //   2) x: -683.0 .. -669.0 (Central Spine / Corridoio connecting North to Coro & Biblioteca!)
  //   3) x: -744.5 .. -735.5 (Hypogeum descent ramp down to Cucine del Vaccarini!)
  const northWallSegs: Array<[number, number]> = [
    [-615.5, -585.5],
    [-669.0, -621.5],
    [-735.5, -683.0],
  ];
  for (const [x0, x1] of northWallSegs) {
    const segW = x1 - x0;
    const segCx = (x0 + x1) * 0.5;
    addBox(monGrp, M.volcanicStucco, segW, roofY - gY, 1.5, segCx, gY, -196.0, false);
    pushWorldAABB(colliders, segCx, -196.0, segW, 1.8);
  }

  // PIANO NOBILE UPPER FLOOR SLAB (y = 6.85) + CONTINUOUS TERRACOTTA ROOFS (y = 17.8)
  const pnThick = 0.55;
  // South Wing Piano Nobile + Roof
  addBox(monGrp, M.cloisterPaving, 160.0, pnThick, 12.2, -665.5, pnY - pnThick, -132.6, false);
  addBox(monGrp, M.stuccoVaultCoffer, 159.5, 0.45, 11.8, -665.5, roofY - 1.2, -132.6, false);
  addBox(monGrp, M.terracottaRoof, 162.0, 2.2, 13.8, -665.5, roofY, -132.6, false);

  // East Wing Piano Nobile + Roof
  addBox(monGrp, M.cloisterPaving, 21.0, pnThick, 69.0, -595.5, pnY - pnThick, -161.25, false);
  addBox(monGrp, M.stuccoVaultCoffer, 20.4, 0.45, 68.0, -595.5, roofY - 1.2, -161.25, false);
  addBox(monGrp, M.terracottaRoof, 22.0, 2.2, 70.5, -595.5, roofY, -161.25, false);

  // West Wing Piano Nobile + Roof
  addBox(monGrp, M.cloisterPaving, 11.5, pnThick, 69.0, -740.25, pnY - pnThick, -161.25, false);
  addBox(monGrp, M.stuccoVaultCoffer, 11.0, 0.45, 68.0, -740.25, roofY - 1.2, -161.25, false);
  addBox(monGrp, M.terracottaRoof, 12.6, 2.2, 70.5, -740.25, roofY, -161.25, false);

  // North Cloister Wings Piano Nobile + Roof
  addBox(monGrp, M.cloisterPaving, 159.0, pnThick, 9.6, -665.5, pnY - pnThick, -191.2, false);
  addBox(monGrp, M.terracottaRoof, 161.0, 2.1, 11.2, -665.5, roofY, -191.2, false);

  // Central Spine (between Cloisters, open shaft over Scalone z: -158..-135, continuous Corridoio dell'Orologio North!)
  addBox(monGrp, M.cloisterPaving, 19.0, pnThick, 37.5, -676.0, pnY - pnThick, -176.8, false);
  addBox(monGrp, M.terracottaRoof, 20.5, 2.3, 69.5, -676.0, roofY, -161.25, false);

  /* ─────────────────────────────────────────────────────────────────────────
   * 3. INSTANCED CLOISTER COLONNADES (LEVANTE & PONENTE / DEI MARMI!)
   * ───────────────────────────────────────────────────────────────────────── */
  const colPositions: Array<{ x: number; z: number; marble: boolean }> = [];
  // Helper to populate colonnade ring around a cloister courtyard
  const addCloisterRing = (
    rect: { minX: number; maxX: number; minZ: number; maxZ: number },
    marble: boolean,
  ) => {
    const step = 4.5;
    for (let x = rect.minX; x <= rect.maxX + 0.1; x += step) {
      // Leave wide central walkway entrances open!
      if (Math.abs(x - (rect.minX + rect.maxX) * 0.5) > 2.4) {
        colPositions.push({ x, z: rect.minZ, marble });
        colPositions.push({ x, z: rect.maxZ, marble });
      }
    }
    for (let z = rect.minZ + step; z <= rect.maxZ - step + 0.1; z += step) {
      if (Math.abs(z - (rect.minZ + rect.maxZ) * 0.5) > 2.6) {
        colPositions.push({ x: rect.minX, z, marble });
        colPositions.push({ x: rect.maxX, z, marble });
      }
    }
    // Upper courtyard facade wall with gallery windows above ground-floor arcade!
    const w = rect.maxX - rect.minX;
    const d = rect.maxZ - rect.minZ;
    const cx = (rect.minX + rect.maxX) * 0.5;
    const cz = (rect.minZ + rect.maxZ) * 0.5;
    const upperH = roofY - (gY + 4.8);
    // 4 inner courtyard upper walls (above y = gY + 4.8 so ground arcade is 100% open & walkable!)
    addBox(monGrp, marble ? M.carraraMarble : M.siracusaLimestone, w + 1.0, upperH, 0.75, cx, gY + 4.8, rect.minZ, false);
    addBox(monGrp, marble ? M.carraraMarble : M.siracusaLimestone, w + 1.0, upperH, 0.75, cx, gY + 4.8, rect.maxZ, false);
    addBox(monGrp, marble ? M.carraraMarble : M.siracusaLimestone, 0.75, upperH, d + 1.0, rect.minX, gY + 4.8, cz, false);
    addBox(monGrp, marble ? M.carraraMarble : M.siracusaLimestone, 0.75, upperH, d + 1.0, rect.maxX, gY + 4.8, cz, false);
    // Bichrome dark Etna basalt cornice stripe on Chiostro dei Marmi
    if (marble) {
      addBox(monGrp, M.basaltStone, w + 1.2, 0.55, 0.95, cx, gY + 4.6, rect.minZ, false);
      addBox(monGrp, M.basaltStone, w + 1.2, 0.55, 0.95, cx, gY + 4.6, rect.maxZ, false);
      addBox(monGrp, M.basaltStone, 0.95, 0.55, d + 1.2, rect.minX, gY + 4.6, cz, false);
      addBox(monGrp, M.basaltStone, 0.95, 0.55, d + 1.2, rect.maxX, gY + 4.6, cz, false);
    }
  };
  addCloisterRing(CHIOSTRO_LEVANTE_RECT, false);
  addCloisterRing(CHIOSTRO_PONENTE_RECT, true);

  // Batch all ground-floor cloister columns into two InstancedMeshes (Siracusa vs Carrara Marble)
  const dummy = new THREE.Object3D();
  const siracusaCols = colPositions.filter((c) => !c.marble);
  const marbleCols = colPositions.filter((c) => c.marble);

  const buildColInstances = (list: typeof colPositions, mat: THREE.Material) => {
    const shaftGeo = new THREE.CylinderGeometry(0.28, 0.34, 4.45, 10);
    const inst = new THREE.InstancedMesh(shaftGeo, mat, list.length);
    inst.castShadow = !isSoftwareGl;
    inst.receiveShadow = true;
    const baseGeo = new THREE.BoxGeometry(0.95, 0.42, 0.95);
    const baseInst = new THREE.InstancedMesh(baseGeo, M.basaltStone, list.length);
    baseInst.receiveShadow = true;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      dummy.position.set(c.x, gY + 2.55, c.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(c.x, gY + 0.21, c.z);
      dummy.updateMatrix();
      baseInst.setMatrixAt(i, dummy.matrix);

      circles.push({ x: c.x, z: c.z, r: 0.48 });
    }
    inst.instanceMatrix.needsUpdate = true;
    baseInst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    baseInst.computeBoundingSphere();
    monGrp.add(inst);
    monGrp.add(baseInst);
  };
  buildColInstances(siracusaCols, M.siracusaLimestone);
  buildColInstances(marbleCols, M.carraraMarble);

  /* ─────────────────────────────────────────────────────────────────────────
   * 4. CHIOSTRO DI LEVANTE — LUSH GARDEN, PURPLE JACARANDA & NEOGOTHIC CAFFÉHAUS
   * ───────────────────────────────────────────────────────────────────────── */
  {
    const CL = CHIOSTRO_LEVANTE_RECT;
    addBox(monGrp, M.gravelPath, CL.maxX - CL.minX, gY, CL.maxZ - CL.minZ, CL.cx, 0, CL.cz, false);
    // 4 symmetrical lush lawn parterres with limestone curbs
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as [number, number][]) {
      const px = CL.cx + sx * 12.2;
      const pz = CL.cz + sz * 11.8;
      addBox(monGrp, M.limestoneTrim, 14.5, 0.28, 13.8, px, gY, pz, false);
      addBox(monGrp, M.lawnGrass, 13.8, 0.32, 13.1, px, gY, pz, false);
      addDatePalm(monGrp, M, px - sx * 2.5, gY + 0.3, pz - sz * 2.2, 8.2, Math.abs(Math.round(px + pz)));
      addCitrusTree(monGrp, M, px + sx * 3.5, gY + 0.3, pz + sz * 2.8);
      addStoneBench(monGrp, M, px, gY, CL.cz + sz * 4.2, 0);
    }
    // Signature blooming purple Jacaranda visible in aerial reference photos!
    addJacarandaTree(monGrp, M, CL.cx + 7.5, gY + 0.3, CL.cz - 10.5, 1.35);
    addJacarandaTree(monGrp, M, CL.cx - 11.0, gY + 0.3, CL.cz + 11.5, 1.15);

    // ICONIC WALKABLE NEOGOTHIC MAJOLICA CAFFÉHAUS (OSM 112781155, center -636, -163.5!)
    const chx = CL.caffehausX;
    const chz = CL.caffehausZ;
    // Stepped octagonal-square Carrara marble podium (walkable!)
    addBox(monGrp, M.carraraMarble, 10.4, 0.25, 10.4, chx, gY, chz, false);
    addBox(monGrp, M.carraraMarble, 9.2, 0.50, 9.2, chx, gY, chz, false);
    // 4 Corner clustered Neogothic marble piers with pointed arches (interior wide open & walkable!)
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as [number, number][]) {
      const px = chx + sx * 3.6;
      const pz = chz + sz * 3.6;
      addBox(monGrp, M.carraraMarble, 0.95, 4.6, 0.95, px, BM.caffehausY, pz, !isSoftwareGl);
      addCyl(monGrp, M.limestoneTrim, 0.22, 0.28, 1.5, px, BM.caffehausY + 4.6, pz, 8, false);
      circles.push({ x: px, z: pz, r: 0.65 });
    }
    // Pointed Neogothic arches + pierced trefoil cornice around all 4 sides
    addBox(monGrp, M.carraraMarble, 8.2, 0.85, 8.2, chx, BM.caffehausY + 4.2, chz, false);
    // Glittering Sicilian turquoise/cobalt/ochre Majolica glazed cupola + lantern finial!
    const majDome = mk(
      new THREE.SphereGeometry(3.75, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
      M.majolicaDome,
      chx,
      BM.caffehausY + 5.0,
      chz,
      !isSoftwareGl,
      true,
    );
    majDome.scale.set(1, 1.18, 1);
    monGrp.add(majDome);
    addCyl(monGrp, M.gold, 0.14, 0.26, 1.6, chx, BM.caffehausY + 9.4, chz, 8, false);
    monGrp.add(mk(new THREE.SphereGeometry(0.28, 10, 8), M.lampGlobe, chx, BM.caffehausY + 3.6, chz, false, false));
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * 5. CHIOSTRO DI PONENTE (CHIOSTRO DEI MARMI) — FORMAL PARTERRES & FOUNTAIN
   * ───────────────────────────────────────────────────────────────────────── */
  {
    const CP = CHIOSTRO_PONENTE_RECT;
    addBox(monGrp, M.cloisterPaving, CP.maxX - CP.minX, gY, CP.maxZ - CP.minZ, CP.cx, 0, CP.cz, false);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as [number, number][]) {
      const px = CP.cx + sx * 11.4;
      const pz = CP.cz + sz * 11.5;
      addBox(monGrp, M.carraraMarble, 13.5, 0.24, 13.2, px, gY, pz, false);
      addBox(monGrp, M.lawnGrass, 12.8, 0.28, 12.5, px, gY, pz, false);
      addCitrusTree(monGrp, M, px, gY + 0.28, pz);
      addStoneBench(monGrp, M, px, gY, CP.cz + sz * 4.8, 0);
    }
    // Central Sculpted Carrara Marble Quadrilobed Fountain (Fontana del Chiostro!)
    const fx = CP.fountainX;
    const fz = CP.fountainZ;
    addCyl(monGrp, M.carraraMarble, 4.9, 5.2, 0.42, fx, gY, fz, 16, false);
    addCyl(monGrp, M.carraraMarble, 4.2, 4.4, 0.95, fx, gY + 0.42, fz, 16, !isSoftwareGl);
    addCyl(monGrp, M.waterPool, 3.8, 3.8, 0.86, fx, gY + 0.42, fz, 16, false);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      addCyl(monGrp, M.carraraMarble, 1.45, 1.55, 0.92, fx + Math.cos(a) * 3.4, gY + 0.42, fz + Math.sin(a) * 3.4, 12, false);
    }
    // Tiered Baroque fountain pedestal & finial
    addCyl(monGrp, M.carraraMarble, 0.65, 1.05, 2.2, fx, gY + 0.85, fz, 12, false);
    addCyl(monGrp, M.carraraMarble, 1.55, 0.55, 0.45, fx, gY + 2.95, fz, 14, false);
    addCyl(monGrp, M.carraraMarble, 0.28, 0.52, 1.45, fx, gY + 3.4, fz, 10, false);
    circles.push({ x: fx, z: fz, r: 4.85 });
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * 6. LO SCALONE MONUMENTALE DI PALAZZOTTO/VACCARINI & CORRIDOIO DELL'OROLOGIO
   * ───────────────────────────────────────────────────────────────────────── */
  {
    const sc = BM.scalone;
    const midX = sc.lowerFlightMinX; // -676.0
    const stepsPerFlight = 16;
    const runZ = sc.midLandingMinZ - sc.minZ; // 16.5m
    // Lower East Flight (x: -676 .. -667.8): climbs South from Ground Floor (1.65) to Mid-Landing (4.25)
    for (let i = 0; i < stepsPerFlight; i++) {
      const t = (i + 1) / stepsPerFlight;
      const sz = sc.minZ + (i + 0.5) * (runZ / stepsPerFlight);
      const sy = gY + t * (BM.scaloneMidY - gY);
      addBox(monGrp, i % 2 === 0 ? M.carraraMarble : M.limestoneTrim, 7.6, sy - gY, runZ / stepsPerFlight + 0.08, -671.8, gY, sz, false);
    }
    // Grand Mid-Landing (z: -141.5 .. -135.0, y = 4.25)
    addBox(monGrp, M.carraraMarble, 16.4, BM.scaloneMidY - gY, 6.5, -676.0, gY, -138.25, false);
    // Upper West Flight (x: -684.2 .. -676.0): climbs North from Mid-Landing (4.25) to Piano Nobile (6.85)
    for (let i = 0; i < stepsPerFlight; i++) {
      const t = (i + 1) / stepsPerFlight;
      const sz = sc.midLandingMinZ - (i + 0.5) * (runZ / stepsPerFlight);
      const sy = BM.scaloneMidY + t * (pnY - BM.scaloneMidY);
      addBox(monGrp, i % 2 === 0 ? M.carraraMarble : M.limestoneTrim, 7.6, 0.45, runZ / stepsPerFlight + 0.12, -680.2, sy - 0.45, sz, false);
    }
    // Central sculpted Siracusa limestone spine balustrade & monumental Baroque stucco ceiling vault!
    addBox(monGrp, M.siracusaLimestone, 0.72, 4.8, runZ, midX, gY, (sc.minZ + sc.midLandingMinZ) * 0.5, false);
    pushWorldAABB(colliders, midX, (sc.minZ + sc.midLandingMinZ) * 0.5, 0.85, runZ - 0.8);
    // Coffered Baroque vault overhead over Scalone + gilded medallions + warm hanging lantern
    addBox(monGrp, M.stuccoVaultCoffer, 17.5, 0.7, 23.5, -676.0, roofY - 1.6, -146.5, false);
    addCyl(monGrp, M.wroughtIron, 0.04, 0.04, 5.2, -676.0, roofY - 6.8, -144.0, 6, false);
    monGrp.add(mk(new THREE.SphereGeometry(0.45, 10, 8), M.lampGlobe, -676.0, roofY - 7.0, -144.0, false, false));

    // PIANO NOBILE — IL CORRIDOIO DELL'OROLOGIO (214m longitudinal vaulted corridor running North!)
    // Runs continuously along x: -684.5..-667.5 from z = -158 all the way North to z = -345!
    const corrNorthLen = 152.0; // z: -345 .. -193
    const corrMidZ = -269.0;
    addBox(monGrp, M.cloisterPaving, 16.5, pnThick, corrNorthLen, -676.0, pnY - pnThick, corrMidZ, false);
    // Vaulted barrel ceiling with rhythmic stucco arches & warm sconce globes every 14m!
    const corrVault = mk(
      new THREE.CylinderGeometry(7.2, 7.2, 210.0, 14, 1, true, 0, Math.PI),
      M.stuccoVaultCoffer,
      -676.0,
      pnY + 4.4,
      -238.0,
      false,
      true,
    );
    corrVault.rotation.x = Math.PI / 2;
    monGrp.add(corrVault);
    for (let lz = -336; lz <= -162; lz += 14) {
      const arch = mk(new THREE.TorusGeometry(7.0, 0.34, 6, 16, Math.PI), M.limestoneTrim, -676.0, pnY + 4.4, lz, false, true);
      monGrp.add(arch);
      monGrp.add(mk(new THREE.SphereGeometry(0.24, 8, 6), M.lampGlobe, -676.0, pnY + 8.6, lz, false, false));
    }
    // Historic Wall Clock crowning the South end of Corridoio dell'Orologio!
    addBox(monGrp, M.gold, 2.5, 2.5, 0.25, -676.0, pnY + 4.8, -158.8, false);
    monGrp.add(mk(new THREE.PlaneGeometry(2.15, 2.15), M.clockFace, -676.0, pnY + 6.05, -159.0, false, false));
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * 7. HYPOGEUM LEVEL (y = -1.55): CUCINE DEL VACCARINI, CANTINE 1669 LAVA & DOMUS ROMANA!
   * ───────────────────────────────────────────────────────────────────────── */
  {
    const hr = BM.hypogeumRamp;
    // Smooth stone descent ramp (NW corner of Chiostro dei Marmi: x: -744.5..-735.5, z: -195 -> -213)
    const rampSteps = 14;
    const rampLen = hr.topZ - hr.botZ; // 18m
    for (let i = 0; i < rampSteps; i++) {
      const t = (i + 1) / rampSteps;
      const sz = hr.topZ - (i + 0.5) * (rampLen / rampSteps);
      const sy = gY + t * (hypY - gY);
      addBox(monGrp, M.basaltStone, 8.6, 0.35, rampLen / rampSteps + 0.14, -740.0, sy - 0.35, sz, false);
    }

    // CUCINE MONUMENTALI DEL VACCARINI (x: -744..-707, z: -221..-196, y = -1.55)
    addBox(monGrp, M.basaltStone, 65.0, 0.35, 26.0, -711.5, hypY - 0.35, -208.5, false);
    // Stone groin-vaulted kitchen ceiling (y = gY + 1.2) so ground floor & hypogeum coexist cleanly
    addBox(monGrp, M.volcanicStucco, 65.0, 0.55, 25.5, -711.5, gY + 2.4, -208.5, false);
    addBox(monGrp, M.siracusaLimestone, 65.0, 4.4, 1.1, -711.5, hypY, -221.0, false);
    pushWorldAABB(colliders, -711.5, -221.0, 65.0, 1.4);
    // Central Monumental Vaccarini Stone Hearth Island & Conical Chimneys!
    addBox(monGrp, M.siracusaLimestone, 14.0, 1.25, 4.4, -722.0, hypY, -208.5, false);
    addBox(monGrp, M.basaltStone, 14.4, 0.22, 4.8, -722.0, hypY + 1.25, -208.5, false);
    for (const cx of [-726.0, -718.0]) {
      addCyl(monGrp, M.unfinishedMasonry, 0.9, 2.4, 3.2, cx, hypY + 2.5, -208.5, 10, false);
      monGrp.add(mk(new THREE.SphereGeometry(0.35, 8, 8), M.lampGlobe, cx, hypY + 1.75, -208.5, false, false));
    }
    pushWorldAABB(colliders, -722.0, -208.5, 14.2, 4.6);

    // CANTINE / MUSEO DELLA FABBRICA — DRAMATIC EXPOSED 1669 ETNA LAVA FLOW TONGUE!
    const rng = mulberry32(16692);
    for (let i = 0; i < 16; i++) {
      const lx = -704.0 + rng() * 23.0;
      const lz = -219.0 + rng() * 19.0;
      const lr = 1.4 + rng() * 2.4;
      const rock = mk(new THREE.DodecahedronGeometry(lr, 1), M.lavaFlow1669, lx, hypY + lr * 0.55, lz, false, true);
      rock.scale.set(1.3, 0.85 + rng() * 0.4, 1.1);
      monGrp.add(rock);
    }
    // Giancarlo De Carlo's red-steel museum catwalk bridging past the 1669 lava!
    addBox(monGrp, M.deCarloRed, 24.0, 0.22, 2.6, -695.0, hypY + 0.15, -206.5, false);
    addBox(monGrp, M.deCarloRed, 24.0, 1.05, 0.08, -695.0, hypY + 0.35, -207.8, false);
    addBox(monGrp, M.deCarloRed, 24.0, 1.05, 0.08, -695.0, hypY + 0.35, -205.2, false);

    // DOMUS ROMANA SOTTERRANEA (x: -738..-712, z: -196..-175, under NW Chiostro dei Marmi!)
    const dom = BM.domusRomanaRect;
    const domCx = (dom.minX + dom.maxX) * 0.5;
    const domCz = (dom.minZ + dom.maxZ) * 0.5;
    addBox(monGrp, M.basaltStone, 26.0, 0.35, 21.5, domCx, hypY - 0.35, domCz, false);
    // Detailed Polychrome Roman Geometric Floor Mosaic!
    const mosaic = mk(new THREE.PlaneGeometry(14.5, 12.5), M.romanMosaic, domCx, hypY + 0.04, domCz, false, true);
    mosaic.rotation.x = -Math.PI / 2;
    monGrp.add(mosaic);
    // Excavated ancient Roman reticulate brick walls & basalt decumanus curb
    addBox(monGrp, M.unfinishedMasonry, 16.0, 1.1, 0.85, domCx, hypY, dom.maxZ - 2.0, false);
    addBox(monGrp, M.unfinishedMasonry, 0.85, 1.1, 13.5, dom.maxX - 2.0, hypY, domCz, false);
    // Warm museum illumination globes lighting the Roman Mosaic!
    for (const [lx, lz] of [[domCx - 5, domCz - 4], [domCx + 5, domCz - 4], [domCx, domCz + 4]] as [number, number][]) {
      monGrp.add(mk(new THREE.SphereGeometry(0.28, 8, 8), M.lampGlobe, lx, hypY + 2.6, lz, false, false));
    }
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * 8. NW MONUMENTAL HALLS: REFETTORIO GRANDE, ANTI-REFETTORIO & CORO DI NOTTE
   *    (Iconic twin oval/circular terracotta domes matching Google Maps 3D!)
   * ───────────────────────────────────────────────────────────────────────── */
  {
    const ar = BM.antiRefettorio; // cx: -694, cz: -281, r: 10.6
    // Anti-Refettorio Circular Domed Rotunda (walkable interior!)
    addCyl(monGrp, M.cloisterPaving, ar.r, ar.r, gY, ar.cx, 0, ar.cz, 24, false);
    // Hollow rotunda drum with open West doorway (to Refettorio) & East doorway (to Coro/Spine)
    const arWallH = 14.5;
    const arSegs = 12;
    for (let i = 0; i < arSegs; i++) {
      const a = (i / arSegs) * Math.PI * 2;
      // Leave East (a ≈ 0), West (a ≈ PI), South (a ≈ PI/2) arches open!
      const deg = ((a * 180) / Math.PI + 360) % 360;
      if (deg < 24 || deg > 336 || Math.abs(deg - 180) < 24 || Math.abs(deg - 90) < 24) continue;
      const wx = ar.cx + Math.cos(a) * ar.r;
      const wz = ar.cz + Math.sin(a) * ar.r;
      const seg = mk(new THREE.BoxGeometry(1.1, arWallH, 5.2), M.volcanicStucco, wx, gY + arWallH * 0.5, wz, !isSoftwareGl, true);
      seg.rotation.y = -a;
      monGrp.add(seg);
      circles.push({ x: wx, z: wz, r: 1.5 });
    }
    // Iconic circular terracotta dome & coffered white interior stucco vault!
    const arDome = mk(new THREE.SphereGeometry(ar.r + 0.3, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), M.terracottaRoof, ar.cx, gY + arWallH, ar.cz, false, true);
    arDome.scale.set(1, 0.55, 1);
    monGrp.add(arDome);
    const arInner = mk(new THREE.SphereGeometry(ar.r - 0.5, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), M.stuccoVaultCoffer, ar.cx, gY + arWallH - 0.5, ar.cz, false, false);
    arInner.scale.set(1, 0.52, 1);
    monGrp.add(arInner);
    // De Carlo red-steel architectural balcony ring inside Anti-Refettorio
    const redRing = mk(new THREE.TorusGeometry(ar.r - 1.2, 0.22, 6, 28), M.deCarloRed, ar.cx, pnY + 0.9, ar.cz, false, false);
    redRing.rotation.x = Math.PI / 2;
    monGrp.add(redRing);

    // Refettorio Grande / Aula Magna Santo Mazzarino (x: -735.5..-704, z: -293.5..-268.5)
    const ref = BM.refettorioRect;
    const refW = ref.maxX - ref.minX;
    const refD = ref.maxZ - ref.minZ;
    const refCx = (ref.minX + ref.maxX) * 0.5;
    const refCz = (ref.minZ + ref.maxZ) * 0.5;
    addBox(monGrp, M.cloisterPaving, refW, gY, refD, refCx, 0, refCz, false);
    addBox(monGrp, M.volcanicStucco, refW, arWallH, 1.2, refCx, gY, ref.minZ, !isSoftwareGl);
    pushWorldAABB(colliders, refCx, ref.minZ, refW, 1.4);
    addBox(monGrp, M.volcanicStucco, refW, arWallH, 1.2, refCx, gY, ref.maxZ, !isSoftwareGl);
    pushWorldAABB(colliders, refCx, ref.maxZ, refW, 1.4);
    addBox(monGrp, M.volcanicStucco, 1.2, arWallH, refD, ref.minX, gY, refCz, !isSoftwareGl);
    pushWorldAABB(colliders, ref.minX, refCz, 1.4, refD);
    // Vaulted coffered roof + exterior terracotta gable
    const refVault = mk(new THREE.CylinderGeometry(refD * 0.48, refD * 0.48, refW, 16, 1, true, 0, Math.PI), M.stuccoVaultCoffer, refCx, gY + arWallH - 1.2, refCz, false, false);
    refVault.rotation.z = Math.PI / 2;
    refVault.rotation.x = Math.PI / 2;
    monGrp.add(refVault);
    addBox(monGrp, M.terracottaRoof, refW + 1.0, 2.8, refD + 1.0, refCx, gY + arWallH, refCz, false);
    // Wooden auditorium benches & ceremonial lectern inside Refettorio Grande!
    for (let bx = -729; bx <= -711; bx += 3.6) {
      addBox(monGrp, M.walnutWood, 1.2, 0.85, 14.0, bx, gY, refCz, false);
    }
    addBox(monGrp, M.walnutWood, 2.2, 1.4, 5.0, -732.5, gY, refCz, false);

    // Coro di Notte (connected oval domed hall at cx = -675.5, cz = -269.5!)
    const cn = BM.coroDiNotte;
    addCyl(monGrp, M.cloisterPaving, cn.rx, cn.rx, gY, cn.cx, 0, cn.cz, 20, false);
    const cnDome = mk(new THREE.SphereGeometry(cn.rx + 0.4, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.48), M.terracottaRoof, cn.cx, gY + arWallH, cn.cz, false, true);
    cnDome.scale.set(1.0, 0.58, cn.rz / cn.rx);
    monGrp.add(cnDome);
    // Carved walnut monastic choir stalls curving inside Coro di Notte
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI * 0.35 + (i / 9) * Math.PI * 0.7;
      addBox(monGrp, M.walnutWood, 1.2, 2.8, 1.8, cn.cx + Math.cos(a) * 6.8, gY, cn.cz + Math.sin(a) * 7.8, false);
    }
    monGrp.add(mk(new THREE.SphereGeometry(0.4, 10, 8), M.lampGlobe, cn.cx, gY + 8.5, cn.cz, false, false));
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * 9. BIBLIOTECHE RIUNITE CIVICA E A. URSINO RECUPERO (LONG NORTH WING!)
   *    x: -685 .. -660, z: -346 .. -281 (25m × 65m, 2 walkable reading levels!)
   * ───────────────────────────────────────────────────────────────────────── */
  {
    const lib = BM.bibliotecaRect;
    const libW = lib.maxX - lib.minX;
    const libD = lib.maxZ - lib.minZ;
    const libCx = (lib.minX + lib.maxX) * 0.5;
    const libCz = (lib.minZ + lib.maxZ) * 0.5;
    const libH = 16.2;

    addBox(monGrp, M.cloisterPaving, libW, gY, libD, libCx, 0, libCz, false);
    // Outer East & West walls lined inside with towering 2-tier antique walnut bookshelves!
    for (const side of [-1, 1]) {
      const wx = side < 0 ? lib.minX : lib.maxX;
      addBox(monGrp, M.warmOchreStucco, 1.3, libH, libD, wx, gY, libCz, !isSoftwareGl);
      pushWorldAABB(colliders, wx, libCz, 1.6, libD);
      // Towering interior antique bookshelves (Ground Floor + Piano Nobile!)
      addBox(monGrp, M.bookshelfWall, 0.85, libH - 2.6, libD - 4.0, wx - side * 1.1, gY, libCz, false);
      // Upper walkable wooden balcony overlooking central hall (y = pnY = 6.85)
      addBox(monGrp, M.walnutWood, 4.2, 0.4, libD - 3.0, wx - side * 2.8, pnY - 0.4, libCz, false);
      addBox(monGrp, M.wroughtIron, 0.14, 1.05, libD - 3.0, wx - side * 4.8, pnY, libCz, false);
    }
    // North End Wall (facing Piazza Annibale Riccò / Piazza Vaccarini)
    addBox(monGrp, M.warmOchreStucco, libW, libH, 1.4, libCx, gY, lib.minZ, !isSoftwareGl);
    pushWorldAABB(colliders, libCx, lib.minZ, libW, 1.6);
    // Lunette barrel-vaulted ceiling + Sicilian terracotta roof
    const libVault = mk(new THREE.CylinderGeometry(libW * 0.48, libW * 0.48, libD, 16, 1, true, 0, Math.PI), M.stuccoVaultCoffer, libCx, gY + libH - 1.5, libCz, false, false);
    libVault.rotation.x = Math.PI / 2;
    monGrp.add(libVault);
    addBox(monGrp, M.terracottaRoof, libW + 1.2, 2.4, libD + 1.2, libCx, gY + libH, libCz, false);

    // Monumental Oak Reading Tables & Green Glass Banker Lamps down the center of Sala Vaccarini!
    for (let tz = -336; tz <= -290; tz += 11.5) {
      addBox(monGrp, M.walnutWood, 3.6, 0.85, 6.2, libCx, gY, tz, false);
      for (const dz of [-1.8, 1.8]) {
        addCyl(monGrp, M.gold, 0.08, 0.12, 0.42, libCx, gY + 0.85, tz + dz, 8, false);
        addBox(monGrp, M.bankerLampGreen, 0.42, 0.18, 0.24, libCx, gY + 1.25, tz + dz, false);
      }
      pushWorldAABB(colliders, libCx, tz, 3.8, 6.4);
    }
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * 10. ORTO DEI NOVIZI (1669 LAVA CLIFF + DE CARLO RED BRIDGE) & SOUTHERN PINES!
   * ───────────────────────────────────────────────────────────────────────── */
  {
    // Jagged 1669 lava bank supporting Orto dei Novizi (x: -751.5..-681.5, z: -261..-222.5, y = 2.40)
    const novW = 70.0;
    const novD = 38.5;
    const novCx = -716.5;
    const novCz = -241.75;
    addBox(monGrp, M.lavaFlow1669, novW + 1.2, BM.noviziY - 0.15, novD + 1.2, novCx, 0, novCz, false);
    addBox(monGrp, M.gravelPath, novW - 1.0, 0.22, novD - 1.0, novCx, BM.noviziY - 0.22, novCz, false);

    // Dramatic dark jagged 1669 basalt lava boulders fringing the west/north perimeter
    const rng = mulberry32(16699);
    for (let i = 0; i < 14; i++) {
      const lx = -751.5 + rng() * 3.0;
      const lz = -260.0 + i * 2.75;
      const rock = mk(new THREE.DodecahedronGeometry(1.5 + rng() * 0.9, 1), M.lavaFlow1669, lx, 1.4, lz, false, true);
      rock.scale.set(1.2, 1.35, 1.1);
      monGrp.add(rock);
    }

    // Giancarlo De Carlo's Iconic Red-Steel Footbridge climbing from Monastery East into Orto dei Novizi!
    addBox(monGrp, M.deCarloRed, 6.2, 0.32, 4.2, -684.0, BM.noviziY - 0.25, -242.0, false);
    for (const sz of [-244.0, -240.0]) {
      addBox(monGrp, M.deCarloRed, 6.4, 1.1, 0.12, -684.0, BM.noviziY, sz, false);
    }

    // Symmetrical Mediterranean botanical parterres, palms, cypresses & stone amphitheater!
    for (const [gx, gz] of [[-735, -250], [-702, -250], [-735, -232], [-702, -232]] as [number, number][]) {
      addBox(monGrp, M.limestoneTrim, 22.0, 0.24, 12.5, gx, BM.noviziY, gz, false);
      addBox(monGrp, M.lawnGrass, 21.2, 0.28, 11.7, gx, BM.noviziY, gz, false);
      addDatePalm(monGrp, M, gx - 5.0, BM.noviziY + 0.28, gz, 8.6, Math.abs(Math.round(gx + gz)));
      addCypress(monGrp, M, gx + 6.5, BM.noviziY + 0.28, gz - 2.0, 7.6);
      addCitrusTree(monGrp, M, gx + 1.5, BM.noviziY + 0.28, gz + 2.5);
    }
    addJacarandaTree(monGrp, M, -716.5, BM.noviziY + 0.28, -248.0, 1.3);
    // Stone amphitheater steps in west Orto dei Novizi
    for (let s = 0; s < 3; s++) {
      const arc = mk(new THREE.TorusGeometry(6.5 + s * 1.3, 0.42, 6, 18, Math.PI), M.limestoneTrim, -718.0, BM.noviziY + 0.2 + s * 0.45, -237.0, false, true);
      arc.rotation.x = Math.PI / 2;
      monGrp.add(arc);
    }
    void ORTO_NOVIZI_POLYGON;
  }

  // SOUTHERN UMBRELLA-PINE PROMENADE (10 colossal Italian Stone Pines above Via Teatro Greco!)
  addBox(monGrp, M.piazzaPaving, 166.0, BM.pinePromenadeY, 18.0, -668.0, 0, -117.0, false);
  // Retaining Baroque limestone wall & balustrade overlooking Via Teatro Greco
  addBox(monGrp, M.siracusaLimestone, 166.0, BM.pinePromenadeY + 0.65, 0.75, -668.0, 0, -108.4, false);
  for (let i = 0; i < 10; i++) {
    const px = -742.0 + i * 16.4;
    const pz = -117.5 + (i % 2 === 0 ? -1.4 : 1.2);
    addBox(monGrp, M.limestoneTrim, 4.4, 0.26, 4.4, px, BM.pinePromenadeY, pz, false);
    addBox(monGrp, M.lawnGrass, 3.8, 0.30, 3.8, px, BM.pinePromenadeY, pz, false);
    addUmbrellaPine(monGrp, M, px, BM.pinePromenadeY + 0.28, pz, 13.5 + (i % 3) * 1.4, 5.8 + (i % 2) * 0.8);
    circles.push({ x: px, z: pz, r: 0.65 });
  }
}
