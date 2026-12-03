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

/**
 * Builds the complete 1:1 walkable Chiesa di San Nicolò l'Arena (NE of Monastero dei Benedettini,
 * facing EAST onto Piazza Dante Alighieri at x = -560.4, z = -235.0):
 *  - Sweeping monumental Sagrato staircase (walkable)
 *  - Colossal unfinished 8-column Baroque facade with twin incomplete lava-stone bell-tower stubs
 *  - Hollow 3-nave Latin-cross interior (Central Nave + N/S Side Aisles + 8 Baroque Chapels)
 *  - Colossal paired Corinthian piers supporting coffered stucco barrel vaults & clerestory
 *  - Monumental 75m Transept with the inlaid 40m 1841 Meridiana Solare & noon sunbeam
 *  - Stefano Ittar's 62m Baroque Dome (coffered interior vault + windowed drum + ribbed exterior)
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
  // Flanking stone cheek walls & sculpted obelisk pedestals
  for (const sz of [BM.sagratoStairMinZ - 0.55, BM.sagratoStairMaxZ + 0.55]) {
    addBox(chGrp, M.siracusaLimestone, sSpanX + 1.0, baseY + 0.55, 1.05, (sMinX + sMaxX) * 0.5, 0, sz);
    addBox(chGrp, M.limestoneTrim, 1.4, 2.5, 1.4, sMaxX + 0.4, BM.piazzaY, sz);
    addCyl(chGrp, M.basaltStone, 0.2, 0.45, 1.9, sMaxX + 0.4, BM.piazzaY + 2.5, sz, 4);
    chGrp.add(mk(new THREE.SphereGeometry(0.28, 10, 8), M.lampGlobe, sMaxX + 0.4, BM.piazzaY + 4.65, sz, false, false));
    circles.push({ x: sMaxX + 0.4, z: sz, r: 0.9 });
  }

  /* ── 2. Walkable Marble Church Floor & Elevated Presbytery ────────────── */
  // Main Nave + Side Aisles floor (x: -637 .. -560.4, z: -253.5 .. -216.5)
  addBox(chGrp, M.churchFloorMarble, 76.6, baseY, 37.0, -598.7, 0, cz, false);
  // North & South Transept floor (x: -635 .. -605, z: -277.5 .. -199.0)
  addBox(chGrp, M.churchFloorMarble, 30.0, baseY, 78.5, C.domeX, 0, -238.25, false);
  // Deep West Apse & Choir floor (x: -669.5 .. -635, z: -250 .. -220)
  addBox(chGrp, M.churchFloorMarble, 34.5, baseY, 30.0, -652.25, 0, cz, false);

  // Elevated Presbytery platform (y = 2.25) with 4 marble steps
  for (let s = 0; s < 4; s++) {
    const sx = C.presbyteryMaxX - s * 0.65;
    const sh = ((s + 1) / 4) * (BM.presbyteryY - baseY);
    addBox(chGrp, M.carraraMarble, 0.7, sh, 22.0, sx - 0.35, baseY, cz, false);
  }
  addBox(chGrp, M.polychromeMarble, 30.0, BM.presbyteryY - baseY, 24.0, -654.6, baseY, cz, false);

  /* ── 3. Hollow Exterior & Interior Perimeter Walls (with Walkable Doors!) ─ */
  const wallH = 22.5;
  const wallT = 1.6;

  // EAST UNFINISHED MONUMENTAL FACADE (x = -560.4, z: -254 .. -216) — OPEN central & side portals!
  // Solid piers flanking central portal (z: -239.0 .. -231.0 OPEN!) and side portals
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
    addBox(chGrp, M.siracusaLimestone, 0.7, 13.0, segD + 0.1, C.facadeX + 0.45, baseY, segCz, false);
    pushWorldAABB(colliders, C.facadeX - 0.3, segCz, 2.4, segD);
  }
  // Upper lintel walls above the 3 open portals (walkable below y = baseY + 7.2!)
  addBox(chGrp, M.unfinishedMasonry, 2.0, wallH - 7.5, 8.0, C.facadeX - 0.6, baseY + 7.5, cz, false);
  addBox(chGrp, M.siracusaLimestone, 0.7, 5.5, 8.0, C.facadeX + 0.45, baseY + 7.5, cz, false);
  addBox(chGrp, M.unfinishedMasonry, 2.0, wallH - 5.6, 3.6, C.facadeX - 0.6, baseY + 5.6, -246.5, false);
  addBox(chGrp, M.unfinishedMasonry, 2.0, wallH - 5.6, 3.6, C.facadeX - 0.6, baseY + 5.6, -223.5, false);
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
  // Iconic twin curved incomplete lava-stone bell-tower stubs flanking central facade upper bay (as seen in Street View!)
  for (const sz of [-5.8, 5.8]) {
    addCyl(chGrp, M.basaltStone, 2.6, 2.8, 4.4, C.facadeX - 0.2, baseY + wallH - 1.2, cz + sz, 12, false);
    addCyl(chGrp, M.limestoneTrim, 2.85, 2.85, 0.42, C.facadeX - 0.2, baseY + wallH + 3.1, cz + sz, 12, false);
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
    // Tall Baroque carved stone pedestal
    addBox(chGrp, M.siracusaLimestone, 2.05, 3.6, 2.05, colX, baseY, colZ, !isSoftwareGl);
    addBox(chGrp, M.limestoneTrim, 2.35, 0.35, 2.35, colX, baseY + 3.55, colZ, false);
    addBox(chGrp, M.basaltStone, 2.25, 0.42, 2.25, colX, baseY, colZ, false);
    // Smooth truncated limestone cylindrical shaft
    addCyl(chGrp, M.siracusaLimestone, 0.72, 0.80, fc.colH, colX, baseY + 3.9, colZ, 16, !isSoftwareGl);
    addCyl(chGrp, M.limestoneTrim, 0.88, 0.94, 0.38, colX, baseY + 3.9, colZ, 16, false);
    // Rough truncated basalt/stone crown (unfinished!)
    addCyl(chGrp, M.unfinishedMasonry, 0.68, 0.72, 0.48, colX, baseY + 3.9 + fc.colH, colZ, 12, false);
    circles.push({ x: colX, z: colZ, r: 1.15 });
  }
  // Ornate central portal carved Baroque surround & upper choir window
  addBox(chGrp, M.limestoneTrim, 0.8, 0.8, 9.2, C.facadeX + 0.85, baseY + 7.2, cz, false);
  const centralArch = mk(new THREE.TorusGeometry(4.1, 0.35, 8, 18, Math.PI), M.limestoneTrim, C.facadeX + 0.9, baseY + 7.4, cz, false, true);
  centralArch.rotation.y = Math.PI / 2;
  chGrp.add(centralArch);
  // Open tall wooden portal leaves folded inward so user walks smoothly inside
  for (const s of [-1, 1]) {
    addBox(chGrp, M.bronzeDoor, 1.6, 6.8, 0.25, C.facadeX - 2.2, baseY, cz + s * 3.7, false);
  }
  // Upper Baroque facade window + broken cornice wings
  addBox(chGrp, M.baroqueWindow, 0.3, 5.2, 3.4, C.facadeX + 0.55, baseY + 13.6, cz, false);
  addBox(chGrp, M.limestoneTrim, 1.1, 0.9, 10.2, C.facadeX + 0.7, baseY + 12.6, cz - 13.4, false);
  addBox(chGrp, M.limestoneTrim, 1.1, 0.9, 10.2, C.facadeX + 0.7, baseY + 12.6, cz + 13.4, false);

  // NORTH & SOUTH NAVE OUTER WALLS (x: -604.5 .. -560.4, z = -254.0 and z = -216.0)
  for (const wz of [-253.6, -216.4]) {
    addBox(chGrp, M.siracusaLimestone, 44.5, wallH, wallT, -582.5, baseY, wz, !isSoftwareGl);
    pushWorldAABB(colliders, -582.5, wz, 44.5, wallT + 0.3);
    // Exterior pilasters & clerestory windows
    for (let px = -600; px <= -564; px += 9.0) {
      addBox(chGrp, M.limestoneTrim, 1.1, wallH - 0.8, 0.45, px, baseY, wz + (wz < cz ? -0.95 : 0.95), false);
      addBox(chGrp, M.baroqueWindow, 2.8, 4.6, 0.25, px + 4.5, baseY + 13.5, wz + (wz < cz ? -0.88 : 0.88), false);
    }
  }

  // NORTH TRANSEPT WALLS (x: -635.5 .. -604.5, z: -278.5 .. -254.0)
  addBox(chGrp, M.siracusaLimestone, wallT, wallH, 25.0, -604.5, baseY, -266.0, false);
  pushWorldAABB(colliders, -604.5, -266.0, wallT + 0.3, 25.0);
  addBox(chGrp, M.siracusaLimestone, wallT, wallH, 28.0, -635.5, baseY, -264.5, false);
  pushWorldAABB(colliders, -635.5, -264.5, wallT + 0.3, 28.0);
  addBox(chGrp, M.siracusaLimestone, 32.0, wallH, wallT, C.domeX, baseY, -278.0, !isSoftwareGl);
  pushWorldAABB(colliders, C.domeX, -278.0, 32.0, wallT + 0.3);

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

  // DEEP WEST APSE / CHOIR WALLS (x: -670.5 .. -635.5, z: -251 .. -221)
  addBox(chGrp, M.siracusaLimestone, 35.0, wallH, wallT, -653.0, baseY, -250.4, false);
  pushWorldAABB(colliders, -653.0, -250.4, 35.0, wallT + 0.3);
  addBox(chGrp, M.siracusaLimestone, 35.0, wallH, wallT, -653.0, baseY, -221.4, false);
  pushWorldAABB(colliders, -653.0, -221.4, 35.0, wallT + 0.3);
  addBox(chGrp, M.siracusaLimestone, wallT, wallH, 30.0, -669.8, baseY, cz, !isSoftwareGl);
  pushWorldAABB(colliders, -669.8, cz, wallT + 0.4, 30.0);

  /* ── 4. Colossal Paired Corinthian Nave Piers, Vaulted Ceiling & Chapels ─ */
  const pierXs = [-569.5, -579.5, -589.5, -599.5, -607.5, -632.5];
  for (const px of pierXs) {
    for (const side of [-1, 1]) {
      const pz = cz + side * 9.8;
      // Monumental compound pier with Corinthian pilasters & molded plinth
      addBox(chGrp, M.basaltStone, 2.7, 1.3, 2.7, px, baseY, pz, false);
      addBox(chGrp, M.interiorStucco, 2.35, 16.5, 2.35, px, baseY + 1.3, pz, false);
      addBox(chGrp, M.limestoneTrim, 2.75, 0.9, 2.75, px, baseY + 17.6, pz, false);
      addBox(chGrp, M.gold, 2.55, 0.32, 2.55, px, baseY + 17.3, pz, false);
      pushWorldAABB(colliders, px, pz, 2.6, 2.6);
    }
    // Transverse coffered stucco arch rib spanning the 18m central nave!
    const navRib = mk(new THREE.TorusGeometry(9.6, 0.55, 8, 22, Math.PI), M.limestoneTrim, px, baseY + 18.0, cz, false, true);
    navRib.rotation.y = Math.PI / 2;
    chGrp.add(navRib);
  }
  // Interior Nave Coffered Barrel Vault + Exterior Terracotta Pitched Roof
  const naveVault = mk(
    new THREE.CylinderGeometry(9.8, 9.8, 46.5, 20, 1, true, 0, Math.PI),
    M.stuccoVaultCoffer,
    -583.5,
    baseY + 18.0,
    cz,
    false,
    true,
  );
  naveVault.rotation.z = Math.PI / 2;
  naveVault.rotation.x = Math.PI / 2;
  chGrp.add(naveVault);
  // Side aisle flat coffered ceilings
  for (const side of [-1, 1]) {
    addBox(chGrp, M.stuccoVaultCoffer, 45.0, 0.8, 8.6, -583.0, baseY + 14.5, cz + side * 14.2, false);
  }
  // Exterior pitched terracotta roofs over Nave, Transept & Apse
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-19.5, 0);
  roofShape.lineTo(19.5, 0);
  roofShape.lineTo(0, 4.6);
  roofShape.closePath();
  const naveRoofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 45.5, bevelEnabled: false });
  naveRoofGeo.rotateY(Math.PI / 2);
  naveRoofGeo.translate(-605.5, baseY + wallH, cz);
  chGrp.add(mk(naveRoofGeo, M.terracottaRoof, 0, 0, 0, false, true));
  addBox(chGrp, M.terracottaRoof, 31.2, 1.6, 79.5, C.domeX, baseY + wallH, -238.25, false);
  addBox(chGrp, M.terracottaRoof, 35.5, 1.5, 30.2, -652.5, baseY + wallH, cz, false);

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

  // Subtle translucent golden noon sunbeam slanting from Southern transept oculus onto the Meridiana!
  const beamLen = 28.0;
  const sunbeam = mk(
    new THREE.ConeGeometry(1.15, beamLen, 14, 1, true),
    M.sunbeamMat,
    C.meridianaX,
    baseY + 11.5,
    meridianaMidZ + 6.5,
    false,
    false,
  );
  sunbeam.rotation.x = -0.46;
  chGrp.add(sunbeam);
  // Bright solar spot where the beam strikes the brass zodiac rule
  const sunSpot = mk(
    new THREE.CircleGeometry(0.65, 16),
    M.lampGlobe,
    C.meridianaX,
    baseY + 0.055,
    meridianaMidZ,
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
  // Sculpted marble cantoria gallery
  addBox(chGrp, M.carraraMarble, 3.6, 3.8, 13.5, orgX + 0.4, BM.presbyteryY, cz, false);
  addBox(chGrp, M.gold, 3.8, 0.35, 13.8, orgX + 0.4, orgY, cz, false);
  // Gilded baroque wooden organ case (3 tall pipe towers!)
  addBox(chGrp, M.walnutWood, 2.4, 11.2, 11.4, orgX, orgY + 0.3, cz, false);
  addBox(chGrp, M.gold, 2.6, 0.8, 12.0, orgX + 0.15, orgY + 11.4, cz, false);
  for (let i = 0; i < 21; i++) {
    const t = (i / 20) * 2 - 1;
    const pz = cz + t * 4.8;
    const pipeH = 5.4 + Math.cos(t * Math.PI * 1.5) * 2.2 + (Math.abs(t) < 0.25 ? 1.8 : 0);
    addCyl(chGrp, M.organPipeMetal, 0.13, 0.11, pipeH, orgX + 1.25, orgY + 1.5, pz, 8, false);
  }
  pushWorldAABB(colliders, orgX + 0.4, cz, 4.0, 13.8);

  /* ── 7. STEFANO ITTAR'S 62m BAROQUE DOME (Interior & Exterior!) ───────── */
  const domeGrp = new THREE.Group();
  domeGrp.position.set(C.domeX, baseY + wallH, cz);
  chGrp.add(domeGrp);

  // Exterior Square Attic Plinth
  addBox(domeGrp, M.siracusaLimestone, 18.8, 3.4, 18.8, 0, 0, 0, false);
  // High Luminous Windowed Drum ringed by 16 paired Corinthian pilasters
  const drumR = 8.4;
  const drumH = 11.2;
  addCyl(domeGrp, M.siracusaLimestone, drumR, drumR + 0.3, drumH, 0, 3.4, 0, 24, !isSoftwareGl);
  // Hollow inner coffered dome visible when looking up from the Meridiana!
  const innerDome = mk(
    new THREE.SphereGeometry(drumR - 0.55, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
    M.stuccoVaultCoffer,
    0,
    3.4 + drumH * 0.72,
    0,
    false,
    false,
  );
  innerDome.scale.set(1, 1.28, 1);
  domeGrp.add(innerDome);

  addCyl(domeGrp, M.limestoneTrim, drumR + 0.62, drumR + 0.62, 0.95, 0, 3.4 + drumH, 0, 24, false);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const pil = mk(
      new THREE.BoxGeometry(0.56, drumH - 0.4, 0.66),
      M.limestoneTrim,
      Math.cos(a) * (drumR + 0.25),
      3.4 + drumH * 0.5,
      Math.sin(a) * (drumR + 0.25),
      false,
      true,
    );
    pil.rotation.y = -a;
    domeGrp.add(pil);
    if (i % 2 === 0) {
      const wa = a + Math.PI / 16;
      const win = mk(
        new THREE.BoxGeometry(0.26, 5.4, 2.0),
        M.baroqueWindow,
        Math.cos(wa) * (drumR + 0.14),
        3.4 + drumH * 0.52,
        Math.sin(wa) * (drumR + 0.14),
        false,
        false,
      );
      win.rotation.y = -wa;
      domeGrp.add(win);
    }
  }

  // Graceful Tall Ribbed Cupola + Colonnaded Lantern + Gilt Cross (total height ~62m!)
  const cupolaY = 3.4 + drumH + 0.65;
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

  // Subtle warm interior chandeliers down the central nave
  for (const lx of [-574.5, -589.5, -604.5, -620.0, -645.0]) {
    addCyl(chGrp, M.wroughtIron, 0.04, 0.04, 8.5, lx, baseY + 10.0, cz, 6, false);
    chGrp.add(mk(new THREE.TorusGeometry(1.15, 0.08, 6, 16), M.gold, lx, baseY + 10.0, cz, false, false));
    chGrp.add(mk(new THREE.SphereGeometry(0.28, 8, 8), M.lampGlobe, lx, baseY + 9.8, cz, false, false));
  }
}
