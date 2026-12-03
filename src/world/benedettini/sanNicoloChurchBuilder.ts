import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { BENEDETTINI_METRICS } from './benedettiniLayout';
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
  openEnded = false,
): THREE.Mesh {
  const m = mk(new THREE.CylinderGeometry(rt, rb, h, seg, 1, openEnded), mat, x, y + h * 0.5, z, cs, true);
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

/**
 * Builds the complete 1:1 walkable Chiesa di San Nicolò l'Arena (NE of Monastero dei Benedettini,
 * facing EAST onto Piazza Dante Alighieri at x = -560.4, z = -235.0):
 *  - Sweeping monumental Sagrato staircase (walkable)
 *  - Colossal unfinished 8-column Baroque facade with twin incomplete lava-stone bell-tower stubs
 *  - Hollow 3-nave Latin-cross interior (Central Nave + N/S Side Aisles + 8 Baroque Chapels)
 *  - Colossal paired Corinthian piers, longitudinal arcades & coffered stucco barrel vaults
 *  - Monumental 75m Transept with the inlaid 40m 1841 Meridiana Solare & aligned noon sunbeam
 *  - Stefano Ittar's 62m Baroque Dome (open hollow crossing + windowed drum + coffered inner dome)
 *  - Elevated Presbytery, Polychrome High Altar, Carved Monastic Choir & Donato Del Piano Organ
 *  - Open South transept passage leading directly into Monastero dei Benedettini
 */
export function buildSanNicoloChurch(
  root: THREE.Object3D,
  M: BenedettiniMats,
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl: boolean,
): void {
  const BM = BENEDETTINI_METRICS;
  const C = BM.church;
  const baseY = BM.groundFloorY; // 1.65m
  const cz = C.centerZ; // -235.0

  const chGrp = new THREE.Group();
  chGrp.name = 'chiesa-san-nicolo-arena-1to1';
  root.add(chGrp);

  /* ── 1. Sagrato Plinth & Sweeping Walkable East Staircase ─────────────── */
  const stairSteps = 8;
  const sMinX = BM.sagratoStairMinX; // -560.4
  const sMaxX = BM.sagratoStairMaxX; // -552.8
  const sSpanX = sMaxX - sMinX;
  const sZLen = BM.sagratoStairMaxZ - BM.sagratoStairMinZ;
  const sMidZ = (BM.sagratoStairMinZ + BM.sagratoStairMaxZ) * 0.5;
  for (let i = 0; i < stairSteps; i++) {
    const t = (i + 1) / stairSteps;
    const stepH = BM.piazzaY + t * (baseY - BM.piazzaY);
    const stepXEnd = sMaxX - (i / stairSteps) * sSpanX;
    const stepW = stepXEnd - sMinX;
    addBox(
      chGrp,
      i % 2 === 0 ? M.limestoneTrim : M.siracusaLimestone,
      stepW,
      stepH,
      sZLen,
      sMinX + stepW * 0.5,
      0,
      sMidZ,
      false,
    );
  }
  // Flanking stone cheek walls & sculpted obelisk lamp pedestals
  for (const sz of [BM.sagratoStairMinZ - 0.55, BM.sagratoStairMaxZ + 0.55]) {
    addBox(chGrp, M.siracusaLimestone, sSpanX + 1.0, baseY + 0.55, 1.05, (sMinX + sMaxX) * 0.5, 0, sz);
    addBox(chGrp, M.limestoneTrim, sSpanX + 1.15, 0.16, 1.22, (sMinX + sMaxX) * 0.5, baseY + 0.55, sz, false);
    addBox(chGrp, M.limestoneTrim, 1.4, 2.5, 1.4, sMaxX + 0.4, BM.piazzaY, sz);
    addBox(chGrp, M.siracusaLimestone, 1.6, 0.24, 1.6, sMaxX + 0.4, BM.piazzaY + 2.5, sz, false);
    addCyl(chGrp, M.basaltStone, 0.2, 0.45, 1.9, sMaxX + 0.4, BM.piazzaY + 2.74, sz, 4);
    chGrp.add(mk(new THREE.SphereGeometry(0.28, 10, 8), M.lampGlobe, sMaxX + 0.4, BM.piazzaY + 4.88, sz, false, false));
    circles.push({ x: sMaxX + 0.4, z: sz, r: 0.9 });
  }

  /* ── 2. Non-Overlapping Walkable Marble Church Floor & Presbytery ─────── */
  // Partitioned cleanly into 3 contiguous zones (ZERO coplanar floor z-fighting!)
  // East Nave + Side Aisles (x: -605.0 .. -560.4, z: -253.5 .. -216.5)
  addBox(chGrp, M.churchFloorMarble, 44.6, baseY, 37.0, -582.7, 0, cz, false);
  // Central Crossing + North & South Transept (x: -635.0 .. -605.0, z: -277.5 .. -199.0)
  addBox(chGrp, M.churchFloorMarble, 30.0, baseY, 78.5, C.domeX, 0, -238.25, false);
  // Deep West Apse & Choir (x: -669.5 .. -635.0, z: -250.0 .. -220.0)
  addBox(chGrp, M.churchFloorMarble, 34.5, baseY, 30.0, -652.25, 0, cz, false);

  // Elevated Presbytery platform (y = 2.25) with 4 full-width marble steps & Carrara balustrade
  for (let s = 0; s < 4; s++) {
    const stepD = 0.65;
    const sx = C.presbyteryMaxX - s * stepD;
    const sh = ((s + 1) / 4) * (BM.presbyteryY - baseY);
    addBox(chGrp, M.carraraMarble, stepD, sh, 24.0, sx - stepD * 0.5, baseY, cz, false);
  }
  addBox(chGrp, M.polychromeMarble, 29.9, BM.presbyteryY - baseY, 24.0, -654.55, baseY, cz, false);
  for (const side of [-1, 1]) {
    addBox(chGrp, M.carraraMarble, 0.45, 0.95, 7.6, C.presbyteryMaxX - 2.6, BM.presbyteryY, cz + side * 8.0, false);
    addBox(chGrp, M.limestoneTrim, 0.58, 0.14, 7.8, C.presbyteryMaxX - 2.6, BM.presbyteryY + 0.95, cz + side * 8.0, false);
  }

  /* ── 3. Hollow Exterior & Interior Perimeter Walls (with Walkable Doors!) ─ */
  const wallH = 22.5;
  const wallT = 1.6;

  // EAST UNFINISHED MONUMENTAL FACADE (x = -560.4, z: -254 .. -216) — OPEN central & side portals!
  const facadeSegs: Array<[number, number, number]> = [
    [-254.0, -248.2, wallH], // Far North pier
    [-244.8, -239.0, wallH], // North-center pier
    [-231.0, -225.2, wallH], // South-center pier
    [-221.8, -216.0, wallH], // Far South pier
  ];
  for (const [z0, z1, h] of facadeSegs) {
    const segD = z1 - z0;
    const segCz = (z0 + z1) * 0.5;
    addBox(chGrp, M.unfinishedMasonry, 2.0, h, segD, C.facadeX - 0.6, baseY, segCz, !isSoftwareGl);
    addBox(chGrp, M.siracusaLimestone, 0.7, 13.0, segD + 0.08, C.facadeX + 0.45, baseY, segCz, false);
    // Decorative Baroque blind niche recessed on lower limestone bay
    addBox(chGrp, M.limestoneTrim, 0.22, 4.2, 2.1, C.facadeX + 0.78, baseY + 4.4, segCz, false);
    addBox(chGrp, M.unfinishedMasonry, 0.14, 3.6, 1.5, C.facadeX + 0.85, baseY + 4.7, segCz, false);
    pushWorldAABB(colliders, C.facadeX - 0.3, segCz, 2.4, segD);
  }
  // Upper lintel walls above the 3 open portals (walkable below y = baseY + 7.2!)
  addBox(chGrp, M.unfinishedMasonry, 2.0, wallH - 7.5, 8.0, C.facadeX - 0.6, baseY + 7.5, cz, false);
  addBox(chGrp, M.siracusaLimestone, 0.7, 5.5, 8.0, C.facadeX + 0.45, baseY + 7.5, cz, false);
  addBox(chGrp, M.unfinishedMasonry, 2.0, wallH - 5.6, 3.6, C.facadeX - 0.6, baseY + 5.6, -246.5, false);
  addBox(chGrp, M.unfinishedMasonry, 2.0, wallH - 5.6, 3.6, C.facadeX - 0.6, baseY + 5.6, -223.5, false);
  // Side portal carved limestone lintels & triangular pediments
  for (const spz of [-246.5, -223.5]) {
    addBox(chGrp, M.limestoneTrim, 0.7, 0.65, 4.2, C.facadeX + 0.65, baseY + 5.5, spz, false);
    addBox(chGrp, M.siracusaLimestone, 0.7, 7.2, 3.6, C.facadeX + 0.45, baseY + 5.8, spz, false);
  }
  // Projecting horizontal stringcourse separating finished limestone lower half from raw masonry upper half
  addBox(chGrp, M.limestoneTrim, 0.95, 0.75, 38.4, C.facadeX + 0.55, baseY + 12.7, cz, false);

  // Broken Baroque attic frontispiece + Twin Incomplete Dark Lava-Stone Bell-Tower Stubs!
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-19.0, 0);
  gableShape.lineTo(19.0, 0);
  gableShape.lineTo(16.5, 1.8);
  gableShape.lineTo(10.5, 2.2);
  gableShape.lineTo(9.0, 4.8);
  gableShape.lineTo(0, 5.8);
  gableShape.lineTo(-9.0, 4.8);
  gableShape.lineTo(-10.5, 2.2);
  gableShape.lineTo(-16.5, 1.8);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 1.8, bevelEnabled: false });
  gableGeo.rotateY(Math.PI / 2);
  chGrp.add(mk(gableGeo, M.unfinishedMasonry, C.facadeX - 1.5, baseY + wallH - 0.2, cz, false, true));
  // Iconic twin curved incomplete lava-stone bell-tower stubs flanking central facade upper bay
  for (const sz of [-5.8, 5.8]) {
    addCyl(chGrp, M.basaltStone, 2.6, 2.8, 4.4, C.facadeX - 0.2, baseY + wallH - 1.2, cz + sz, 14, false);
    addCyl(chGrp, M.limestoneTrim, 2.88, 2.88, 0.42, C.facadeX - 0.2, baseY + wallH + 3.1, cz + sz, 14, false);
  }

  // 8 SIGNATURE COLOSSAL PAIRED TRUNCATED COLUMNS ON SCULPTED BAROQUE PEDESTALS!
  const facadeCols: Array<{ dz: number; colH: number }> = [
    { dz: -15.4, colH: 7.6 },
    { dz: -12.1, colH: 8.8 },
    { dz: -6.4, colH: 10.2 },
    { dz: -4.2, colH: 10.8 },
    { dz: 4.2, colH: 10.8 },
    { dz: 6.4, colH: 10.2 },
    { dz: 12.1, colH: 8.8 },
    { dz: 15.4, colH: 7.6 },
  ];
  for (const fc of facadeCols) {
    const colZ = cz + fc.dz;
    const colX = C.facadeX + 1.45;
    // Tall Baroque carved stone pedestal (non-overlapping vertical stack)
    addBox(chGrp, M.basaltStone, 2.25, 0.42, 2.25, colX, baseY, colZ, false);
    addBox(chGrp, M.siracusaLimestone, 2.05, 3.16, 2.05, colX, baseY + 0.42, colZ, !isSoftwareGl);
    // Carved relief panel on East pedestal face
    addBox(chGrp, M.limestoneTrim, 0.14, 1.85, 1.25, colX + 1.02, baseY + 1.05, colZ, false);
    addBox(chGrp, M.limestoneTrim, 2.38, 0.36, 2.38, colX, baseY + 3.58, colZ, false);
    // Attic base + smooth truncated limestone cylindrical shaft
    addCyl(chGrp, M.limestoneTrim, 0.88, 0.96, 0.36, colX, baseY + 3.94, colZ, 16, false);
    addCyl(chGrp, M.siracusaLimestone, 0.72, 0.80, fc.colH, colX, baseY + 4.30, colZ, 16, !isSoftwareGl);
    // Rough truncated basalt/stone crown (unfinished!)
    addCyl(chGrp, M.unfinishedMasonry, 0.66, 0.72, 0.48, colX, baseY + 4.30 + fc.colH, colZ, 12, false);
    circles.push({ x: colX, z: colZ, r: 1.15 });
  }
  // Ornate central portal carved Baroque surround & upper choir window
  addBox(chGrp, M.limestoneTrim, 0.8, 0.8, 9.2, C.facadeX + 0.85, baseY + 7.2, cz, false);
  for (const s of [-1, 1]) {
    addBox(chGrp, M.limestoneTrim, 0.75, 7.2, 0.65, C.facadeX + 0.82, baseY, cz + s * 4.25, false);
  }
  const centralArch = mk(new THREE.TorusGeometry(4.1, 0.36, 10, 22, Math.PI), M.limestoneTrim, C.facadeX + 0.9, baseY + 7.4, cz, false, true);
  centralArch.rotation.y = Math.PI / 2;
  chGrp.add(centralArch);
  // Open tall coffered bronze portal leaves folded inward so user walks smoothly inside
  for (const s of [-1, 1]) {
    addBox(chGrp, M.bronzeDoor, 1.6, 6.8, 0.25, C.facadeX - 2.2, baseY, cz + s * 3.7, false);
  }
  // Upper Baroque facade window + broken cornice wings
  addBox(chGrp, M.limestoneTrim, 0.45, 5.8, 4.1, C.facadeX + 0.48, baseY + 13.3, cz, false);
  addBox(chGrp, M.baroqueWindow, 0.24, 5.2, 3.4, C.facadeX + 0.66, baseY + 13.6, cz, false);
  addBox(chGrp, M.limestoneTrim, 1.1, 0.9, 10.2, C.facadeX + 0.7, baseY + 12.6, cz - 13.4, false);
  addBox(chGrp, M.limestoneTrim, 1.1, 0.9, 10.2, C.facadeX + 0.7, baseY + 12.6, cz + 13.4, false);

  // NORTH & SOUTH NAVE OUTER WALLS (x: -604.5 .. -560.4, z = -254.0 and z = -216.0)
  for (const wz of [-253.6, -216.4]) {
    addBox(chGrp, M.siracusaLimestone, 44.5, wallH, wallT, -582.5, baseY, wz, !isSoftwareGl);
    pushWorldAABB(colliders, -582.5, wz, 44.5, wallT + 0.3);
    // Exterior pilasters & clerestory windows (bounded strictly inside nave wall length!)
    for (let px = -600; px <= -564; px += 9.0) {
      addBox(chGrp, M.limestoneTrim, 1.1, wallH - 0.8, 0.45, px, baseY, wz + (wz < cz ? -0.95 : 0.95), false);
      if (px + 4.5 <= -565.5) {
        addBox(chGrp, M.baroqueWindow, 2.8, 4.6, 0.25, px + 4.5, baseY + 13.5, wz + (wz < cz ? -0.88 : 0.88), false);
      }
    }
  }

  // NORTH TRANSEPT WALLS (x: -635.5 .. -604.5, z: -278.5 .. -254.0)
  addBox(chGrp, M.siracusaLimestone, wallT, wallH, 25.0, -604.5, baseY, -266.0, false);
  pushWorldAABB(colliders, -604.5, -266.0, wallT + 0.3, 25.0);
  addBox(chGrp, M.siracusaLimestone, wallT, wallH, 28.0, -635.5, baseY, -264.5, false);
  pushWorldAABB(colliders, -635.5, -264.5, wallT + 0.3, 28.0);
  addBox(chGrp, M.siracusaLimestone, 32.0, wallH, wallT, C.domeX, baseY, -278.0, !isSoftwareGl);
  pushWorldAABB(colliders, C.domeX, -278.0, 32.0, wallT + 0.3);
  // Large luminous Baroque North Transept window
  addBox(chGrp, M.baroqueWindow, 5.2, 6.2, 0.25, C.domeX, baseY + 11.5, -277.1, false);

  // SOUTH TRANSEPT WALLS (x: -635.5 .. -604.5, z: -216.0 .. -198.5) — WITH OPEN WALKABLE DOOR TO MONASTERY!
  addBox(chGrp, M.siracusaLimestone, wallT, wallH, 18.0, -604.5, baseY, -207.0, false);
  pushWorldAABB(colliders, -604.5, -207.0, wallT + 0.3, 18.0);
  addBox(chGrp, M.siracusaLimestone, wallT, wallH, 23.0, -635.5, baseY, -209.5, false);
  pushWorldAABB(colliders, -635.5, -209.5, wallT + 0.3, 23.0);
  // South Transept end wall split around open Monastery passage (x: -621.5 .. -615.5 OPEN!)
  addBox(chGrp, M.siracusaLimestone, 14.0, wallH, wallT, -628.5, baseY, -198.8, false);
  pushWorldAABB(colliders, -628.5, -198.8, 14.0, wallT + 0.3);
  addBox(chGrp, M.siracusaLimestone, 11.5, wallH, wallT, -609.75, baseY, -198.8, false);
  pushWorldAABB(colliders, -609.75, -198.8, 11.5, wallT + 0.3);
  addBox(chGrp, M.siracusaLimestone, 6.2, wallH - 5.2, wallT, -618.5, baseY + 5.2, -198.8, false);
  // Molded stone portal frame around Monastery passage
  addBox(chGrp, M.limestoneTrim, 6.8, 0.55, wallT + 0.35, -618.5, baseY + 5.15, -198.8, false);
  addBox(chGrp, M.limestoneTrim, 0.45, 5.2, wallT + 0.35, -621.5, baseY, -198.8, false);
  addBox(chGrp, M.limestoneTrim, 0.45, 5.2, wallT + 0.35, -615.5, baseY, -198.8, false);

  // DEEP WEST APSE / CHOIR WALLS (x: -670.5 .. -635.5, z: -251 .. -221)
  addBox(chGrp, M.siracusaLimestone, 35.0, wallH, wallT, -653.0, baseY, -250.4, false);
  pushWorldAABB(colliders, -653.0, -250.4, 35.0, wallT + 0.3);
  addBox(chGrp, M.siracusaLimestone, 35.0, wallH, wallT, -653.0, baseY, -221.4, false);
  pushWorldAABB(colliders, -653.0, -221.4, 35.0, wallT + 0.3);
  addBox(chGrp, M.siracusaLimestone, wallT, wallH, 30.0, -669.8, baseY, cz, !isSoftwareGl);
  pushWorldAABB(colliders, -669.8, cz, wallT + 0.4, 30.0);

  /* ── 4. Colossal Paired Corinthian Nave Piers, Arcades, Vaults & Chapels ─ */
  const pierXs = [-569.5, -579.5, -589.5, -599.5, -607.5, -632.5];
  for (const px of pierXs) {
    for (const side of [-1, 1]) {
      const pz = cz + side * 9.8;
      // Monumental compound pier with Corinthian pilasters & molded plinth
      addBox(chGrp, M.basaltStone, 2.7, 1.3, 2.7, px, baseY, pz, false);
      addBox(chGrp, M.interiorStucco, 2.35, 16.0, 2.35, px, baseY + 1.3, pz, false);
      addBox(chGrp, M.gold, 2.58, 0.32, 2.58, px, baseY + 17.3, pz, false);
      addBox(chGrp, M.limestoneTrim, 2.82, 0.88, 2.82, px, baseY + 17.62, pz, false);
      pushWorldAABB(colliders, px, pz, 2.6, 2.6);
    }
    // Transverse coffered stucco arch rib spanning the 18m central nave!
    const navRib = mk(new THREE.TorusGeometry(9.6, 0.52, 8, 22, Math.PI), M.limestoneTrim, px, baseY + 18.0, cz, false, true);
    navRib.rotation.y = Math.PI / 2;
    chGrp.add(navRib);
  }
  // Longitudinal Baroque nave arcades & upper cornice entablature connecting piers
  for (const side of [-1, 1]) {
    const pz = cz + side * 9.8;
    addBox(chGrp, M.limestoneTrim, 45.0, 0.85, 2.5, -585.0, baseY + 17.4, pz, false);
    for (const archX of [-574.5, -584.5, -594.5]) {
      const sideArch = mk(new THREE.TorusGeometry(4.2, 0.42, 8, 16, Math.PI), M.interiorStucco, archX, baseY + 11.8, pz, false, true);
      chGrp.add(sideArch);
    }
  }

  // Interior Nave Coffered Barrel Vault — properly oriented arching UP (+Y) along X-axis!
  const naveVault = mk(
    new THREE.CylinderGeometry(9.8, 9.8, 45.2, 22, 1, true, 0, Math.PI),
    M.stuccoVaultCoffer,
    -584.9,
    baseY + 18.0,
    cz,
    false,
    true,
  );
  naveVault.rotation.z = Math.PI / 2;
  chGrp.add(naveVault);

  // West Choir / Apse Coffered Barrel Vault (x: -669.0 .. -632.5)
  const apseVault = mk(
    new THREE.CylinderGeometry(9.8, 9.8, 36.5, 22, 1, true, 0, Math.PI),
    M.stuccoVaultCoffer,
    -650.75,
    baseY + 18.0,
    cz,
    false,
    true,
  );
  apseVault.rotation.z = Math.PI / 2;
  chGrp.add(apseVault);

  // North & South Transept Coffered Barrel Vaults (axis along Z, arching UP +Y across X!)
  for (const [tz, tLen] of [
    [-261.25, 32.5], // North Transept arm (z: -277.5 .. -245.0)
    [-212.0, 26.0],  // South Transept arm (z: -225.0 .. -199.0)
  ] as const) {
    const trVault = mk(
      new THREE.CylinderGeometry(9.8, 9.8, tLen, 20, 1, true, 0, Math.PI),
      M.stuccoVaultCoffer,
      C.domeX,
      baseY + 18.0,
      tz,
      false,
      true,
    );
    trVault.rotation.z = Math.PI / 2;
    trVault.rotation.y = Math.PI / 2;
    chGrp.add(trVault);
  }

  // Side aisle flat coffered ceilings
  for (const side of [-1, 1]) {
    addBox(chGrp, M.stuccoVaultCoffer, 45.0, 0.8, 8.6, -583.0, baseY + 14.5, cz + side * 14.2, false);
  }

  // Exterior pitched terracotta roofs over Nave, Split Transept (OPEN at Dome Crossing!) & Apse
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-19.2, 0);
  roofShape.lineTo(19.2, 0);
  roofShape.lineTo(0, 4.6);
  roofShape.closePath();
  const naveRoofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 44.4, bevelEnabled: false });
  naveRoofGeo.rotateY(Math.PI / 2);
  naveRoofGeo.translate(-605.0, baseY + wallH, cz);
  chGrp.add(mk(naveRoofGeo, M.terracottaRoof, 0, 0, 0, false, true));
  // Transept roof cleanly split around the 18.4x18.4 crossing well so the interior dome is unobstructed!
  addBox(chGrp, M.terracottaRoof, 31.2, 1.5, 33.6, C.domeX, baseY + wallH, -261.2, false); // North arm
  addBox(chGrp, M.terracottaRoof, 31.2, 1.5, 27.0, C.domeX, baseY + wallH, -212.3, false); // South arm
  addBox(chGrp, M.terracottaRoof, 6.2, 1.5, 19.0, -607.5, baseY + wallH, cz, false);      // East crossing collar
  addBox(chGrp, M.terracottaRoof, 6.2, 1.5, 19.0, -632.5, baseY + wallH, cz, false);      // West crossing collar
  addBox(chGrp, M.terracottaRoof, 35.5, 1.5, 30.2, -652.5, baseY + wallH, cz, false);     // West Apse roof

  // 8 Side-Aisle Baroque Chapels (polychrome marble altars + framed Baroque canvases!)
  for (const cx of [-574.5, -584.5, -594.5, -601.0]) {
    for (const side of [-1, 1]) {
      const az = cz + side * 17.5;
      addBox(chGrp, M.polychromeMarble, 4.2, 1.15, 1.1, cx, baseY, az, false);
      addBox(chGrp, M.carraraMarble, 4.5, 0.16, 1.3, cx, baseY + 1.15, az, false);
      // Altar painting + gilded Baroque frame
      addBox(chGrp, M.gold, 2.75, 4.6, 0.22, cx, baseY + 1.75, az + side * 0.45, false);
      addBox(chGrp, M.altarPainting, 2.35, 4.15, 0.14, cx, baseY + 1.98, az + side * 0.36, false);
      // Twin golden altar candlesticks
      for (const dx of [-1.4, 1.4]) {
        addCyl(chGrp, M.gold, 0.08, 0.14, 0.55, cx + dx, baseY + 1.3, az, 8, false);
      }
      pushWorldAABB(colliders, cx, az, 4.3, 1.3);
    }
  }

  // Carved Walnut Church Pews flanking the wide central nave aisle (7.2m clear center aisle!)
  for (let px = -572.5; px >= -596.5; px -= 3.2) {
    for (const side of [-1, 1]) {
      const pz = cz + side * 5.2;
      addBox(chGrp, M.walnutWood, 0.55, 0.92, 3.0, px, baseY, pz, false);
      addBox(chGrp, M.walnutWood, 0.42, 0.48, 3.0, px + 0.32, baseY, pz, false);
    }
  }

  /* ── 5. LA MERIDIANA SOLARE (1841) — 40m Zodiac Brass Line + Noon Sunbeam ─ */
  const meridianaLen = C.meridianaMaxZ - C.meridianaMinZ; // 45m
  const meridianaMidZ = (C.meridianaMinZ + C.meridianaMaxZ) * 0.5;
  const meridianaMesh = mk(
    new THREE.PlaneGeometry(2.6, meridianaLen),
    M.meridianaDial,
    C.meridianaX,
    baseY + 0.035,
    meridianaMidZ,
    false,
    true,
  );
  meridianaMesh.rotation.x = -Math.PI / 2;
  chGrp.add(meridianaMesh);

  // Brass gnomon oculus ring high on the South Transept vault & exact aligned noon sunbeam!
  const oculusPos = new THREE.Vector3(C.meridianaX, baseY + 21.2, -203.0);
  const spotPos = new THREE.Vector3(C.meridianaX, baseY + 0.055, meridianaMidZ);
  const beamVec = new THREE.Vector3().subVectors(spotPos, oculusPos);
  const beamLen = beamVec.length();
  const beamMid = new THREE.Vector3().addVectors(oculusPos, spotPos).multiplyScalar(0.5);

  const oculusRing = mk(new THREE.TorusGeometry(0.42, 0.08, 8, 16), M.gold, oculusPos.x, oculusPos.y, oculusPos.z, false, false);
  chGrp.add(oculusRing);

  const sunbeam = mk(
    new THREE.CylinderGeometry(0.28, 0.95, beamLen, 14, 1, true),
    M.sunbeamMat,
    beamMid.x,
    beamMid.y,
    beamMid.z,
    false,
    false,
  );
  sunbeam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), beamVec.clone().normalize());
  chGrp.add(sunbeam);

  // Bright solar spot precisely where the sunbeam strikes the inlaid brass zodiac rule
  const sunSpot = mk(
    new THREE.CircleGeometry(0.62, 18),
    M.lampGlobe,
    spotPos.x,
    spotPos.y,
    spotPos.z,
    false,
    false,
  );
  sunSpot.rotation.x = -Math.PI / 2;
  chGrp.add(sunSpot);

  /* ── 6. Presbytery: High Altar, Monastic Choir Stalls & Organo Del Piano ─ */
  // Polychrome Baroque Altare Maggiore
  addBox(chGrp, M.polychromeMarble, 3.2, 1.35, 6.8, C.altarX, BM.presbyteryY, cz, false);
  addBox(chGrp, M.carraraMarble, 3.5, 0.22, 7.2, C.altarX, BM.presbyteryY + 1.35, cz, false);
  // Golden Baroque Tabernacle & Altar Cross
  addBox(chGrp, M.gold, 1.3, 2.2, 1.6, C.altarX - 0.3, BM.presbyteryY + 1.55, cz, false);
  addCyl(chGrp, M.gold, 0.07, 0.07, 1.8, C.altarX - 0.3, BM.presbyteryY + 3.75, cz, 8, false);
  addBox(chGrp, M.gold, 0.14, 0.16, 0.9, C.altarX - 0.3, BM.presbyteryY + 4.95, cz, false);
  for (const dz of [-2.4, -1.6, 1.6, 2.4]) {
    addCyl(chGrp, M.gold, 0.07, 0.12, 0.72, C.altarX + 0.5, BM.presbyteryY + 1.57, cz + dz, 8, false);
  }
  pushWorldAABB(colliders, C.altarX, cz, 3.6, 7.2);

  // Carved Walnut Monastic Choir Stalls flanking Presbytery
  for (const side of [-1, 1]) {
    addBox(chGrp, M.walnutWood, 16.0, 3.4, 1.6, -654.0, BM.presbyteryY, cz + side * 10.6, false);
    addBox(chGrp, M.gold, 16.0, 0.28, 1.7, -654.0, BM.presbyteryY + 3.4, cz + side * 10.6, false);
    pushWorldAABB(colliders, -654.0, cz + side * 10.6, 16.0, 1.8);
  }

  // MONUMENTAL PIPE ORGAN OF DONATO DEL PIANO (1755–1767 — 2,378 pipes!) on West Apse Cantoria
  const orgX = -666.8;
  const orgY = BM.presbyteryY + 3.8;
  // Sculpted marble cantoria gallery + balustrade
  addBox(chGrp, M.carraraMarble, 3.6, 3.8, 13.5, orgX + 0.4, BM.presbyteryY, cz, false);
  addBox(chGrp, M.gold, 3.8, 0.35, 13.8, orgX + 0.4, orgY, cz, false);
  addBox(chGrp, M.carraraMarble, 0.3, 1.05, 13.4, orgX + 2.05, orgY + 0.35, cz, false);
  // Gilded baroque wooden organ case (3 sculpted pipe towers!)
  addBox(chGrp, M.walnutWood, 2.4, 11.2, 11.4, orgX, orgY + 0.3, cz, false);
  addBox(chGrp, M.walnutWood, 2.75, 13.2, 3.2, orgX + 0.18, orgY + 0.3, cz, false); // Tall central tower
  for (const tz of [-4.4, 4.4]) {
    addBox(chGrp, M.walnutWood, 2.65, 12.2, 2.6, orgX + 0.14, orgY + 0.3, cz + tz, false); // Flanking towers
    addBox(chGrp, M.gold, 2.9, 0.65, 3.0, orgX + 0.2, orgY + 12.5, cz + tz, false);
  }
  addBox(chGrp, M.gold, 3.0, 0.85, 3.6, orgX + 0.24, orgY + 13.5, cz, false);
  addBox(chGrp, M.gold, 2.6, 0.72, 12.0, orgX + 0.15, orgY + 11.4, cz, false);
  // 31 tiered silver organ pipes across the 3 Baroque towers
  for (let i = 0; i < 31; i++) {
    const t = (i / 30) * 2 - 1;
    const pz = cz + t * 5.0;
    const pipeH = 5.4 + Math.cos(t * Math.PI * 1.5) * 2.2 + (Math.abs(t) < 0.22 ? 2.6 : 0);
    const pxOff = Math.abs(t) < 0.22 || Math.abs(t) > 0.72 ? 1.48 : 1.26;
    addCyl(chGrp, M.organPipeMetal, 0.11, 0.095, pipeH, orgX + pxOff, orgY + 1.6, pz, 8, false);
  }
  pushWorldAABB(colliders, orgX + 0.4, cz, 4.0, 13.8);

  /* ── 7. STEFANO ITTAR'S 62m BAROQUE DOME (Hollow Interior & Exterior!) ──── */
  const domeGrp = new THREE.Group();
  domeGrp.position.set(C.domeX, baseY + wallH, cz);
  chGrp.add(domeGrp);

  // Hollow Square Attic Plinth (4 perimeter walls so looking up from Meridiana is 100% open!)
  const plinthOuter = 18.8;
  const plinthWallT = 1.6;
  const plinthH = 3.4;
  addBox(domeGrp, M.siracusaLimestone, plinthOuter, plinthH, plinthWallT, 0, 0, -plinthOuter * 0.5 + plinthWallT * 0.5, false);
  addBox(domeGrp, M.siracusaLimestone, plinthOuter, plinthH, plinthWallT, 0, 0, plinthOuter * 0.5 - plinthWallT * 0.5, false);
  addBox(domeGrp, M.siracusaLimestone, plinthWallT, plinthH, plinthOuter - plinthWallT * 2, -plinthOuter * 0.5 + plinthWallT * 0.5, 0, 0, false);
  addBox(domeGrp, M.siracusaLimestone, plinthWallT, plinthH, plinthOuter - plinthWallT * 2, plinthOuter * 0.5 - plinthWallT * 0.5, 0, 0, false);
  // Interior crossing pendentive cornice ring visible from below
  const innerRing = mk(new THREE.TorusGeometry(8.2, 0.55, 8, 28), M.limestoneTrim, 0, 0.4, 0, false, false);
  innerRing.rotation.x = Math.PI / 2;
  domeGrp.add(innerRing);

  // High Luminous Hollow Windowed Drum ringed by 16 paired Corinthian pilasters
  const drumR = 8.4;
  const drumH = 11.2;
  // Exterior open-ended limestone drum
  addCyl(domeGrp, M.siracusaLimestone, drumR, drumR + 0.3, drumH, 0, plinthH, 0, 24, !isSoftwareGl, true);
  // Interior open-ended warm stucco drum shell (visible looking up from the Meridiana!)
  const innerDrumGeo = new THREE.CylinderGeometry(drumR - 0.55, drumR - 0.55, drumH + 0.8, 24, 1, true);
  innerDrumGeo.scale(-1, 1, 1); // invert normals inward
  domeGrp.add(mk(innerDrumGeo, M.interiorStucco, 0, plinthH + drumH * 0.5, 0, false, false));

  // Hollow inner coffered dome visible when looking up from the Meridiana!
  const innerDome = mk(
    new THREE.SphereGeometry(drumR - 0.55, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
    M.stuccoVaultCoffer,
    0,
    plinthH + drumH,
    0,
    false,
    false,
  );
  innerDome.scale.set(1, 1.28, 1);
  domeGrp.add(innerDome);

  // Upper drum exterior cornice ring (hollow torus instead of solid capped cylinder!)
  const drumCornice = mk(new THREE.TorusGeometry(drumR + 0.35, 0.52, 8, 28), M.limestoneTrim, 0, plinthH + drumH + 0.25, 0, false, true);
  drumCornice.rotation.x = Math.PI / 2;
  domeGrp.add(drumCornice);

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const pil = mk(
      new THREE.BoxGeometry(0.56, drumH - 0.4, 0.66),
      M.limestoneTrim,
      Math.cos(a) * (drumR + 0.25),
      plinthH + drumH * 0.5,
      Math.sin(a) * (drumR + 0.25),
      false,
      true,
    );
    pil.rotation.y = -a;
    domeGrp.add(pil);
    if (i % 2 === 0) {
      const wa = a + Math.PI / 16;
      // Exterior Baroque drum window
      const win = mk(
        new THREE.BoxGeometry(0.26, 5.4, 2.0),
        M.baroqueWindow,
        Math.cos(wa) * (drumR + 0.14),
        plinthH + drumH * 0.52,
        Math.sin(wa) * (drumR + 0.14),
        false,
        false,
      );
      win.rotation.y = -wa;
      domeGrp.add(win);
      // Interior sunlit glowing drum window visible from the nave floor
      const innerWin = mk(
        new THREE.BoxGeometry(0.18, 5.2, 1.9),
        M.lampGlobe,
        Math.cos(wa) * (drumR - 0.62),
        plinthH + drumH * 0.52,
        Math.sin(wa) * (drumR - 0.62),
        false,
        false,
      );
      innerWin.rotation.y = -wa;
      domeGrp.add(innerWin);
    }
  }

  // Graceful Tall Ribbed Cupola + Colonnaded Lantern + Gilt Cross (total height ~62m!)
  const cupolaY = plinthH + drumH + 0.65;
  const cupola = mk(
    new THREE.SphereGeometry(drumR - 0.1, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
    M.domeLead,
    0,
    cupolaY,
    0,
    !isSoftwareGl,
    true,
  );
  cupola.scale.set(1.0, 1.38, 1.0);
  domeGrp.add(cupola);
  for (let i = 0; i < 8; i++) {
    const rib = mk(new THREE.TorusGeometry(drumR - 0.02, 0.24, 6, 20, Math.PI), M.limestoneTrim, 0, cupolaY, 0, false, true);
    rib.rotation.y = (i / 8) * Math.PI;
    rib.scale.set(1.0, 1.38, 1.0);
    domeGrp.add(rib);
  }
  const lanternY = cupolaY + drumR * 1.36;
  addCyl(domeGrp, M.siracusaLimestone, 2.25, 2.5, 5.4, 0, lanternY, 0, 12, false);
  domeGrp.add(mk(new THREE.ConeGeometry(2.45, 3.2, 12), M.domeLead, 0, lanternY + 6.9, 0, false, true));
  addCyl(domeGrp, M.gold, 0.14, 0.14, 3.2, 0, lanternY + 8.4, 0, 6, false);
  addBox(domeGrp, M.gold, 0.18, 0.18, 1.6, 0, lanternY + 10.4, 0, false);

  // Subtle warm interior chandeliers suspended cleanly from the nave & choir barrel vaults
  for (const lx of [-574.5, -589.5, -604.5, -645.0]) {
    addCyl(chGrp, M.wroughtIron, 0.04, 0.04, 17.4, lx, baseY + 10.0, cz, 6, false);
    const ring = mk(new THREE.TorusGeometry(1.18, 0.08, 8, 18), M.gold, lx, baseY + 10.0, cz, false, false);
    ring.rotation.x = Math.PI / 2;
    chGrp.add(ring);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      chGrp.add(
        mk(
          new THREE.SphereGeometry(0.18, 8, 6),
          M.lampGlobe,
          lx + Math.cos(a) * 1.18,
          baseY + 10.22,
          cz + Math.sin(a) * 1.18,
          false,
          false,
        ),
      );
    }
  }
}