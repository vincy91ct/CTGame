import * as THREE from 'three';
import type { CircleCollider } from '../City';
import { StaticMeshBatcher, type MonumentMaterialPalette } from './monumentsMaterials';
import {
  PIAZZA_GALATEA_ROUNDABOUT,
  VIALE_AFRICA_CROSSWALKS,
  VIALE_AFRICA_EAST_PINES,
  VIALE_AFRICA_MEDIAN_SEGMENTS,
} from './vialeAfricaLayout';
import { getActiveCityNatureCollector } from '../natureGlbLoader';

/**
 * High-detail 1:1 Boulevard Module for Viale Africa (SS114) from Piazza Papa Giovanni XXIII
 * past Le Ciminiere & Piazza Galatea all the way north to Piazza Europa & Deposito Locomotive FS:
 *  - Continuous lava-kerbed central green hedge median (spartitraffico verde), interrupted at
 *    every crosswalk and intersection so all drivable lanes remain 100% open & free of clutter cars
 *  - Crisp white zebra pedestrian crosswalks across both carriageways
 *  - Composite Mediterranean umbrella pines (Pinus pinea) lining the east sidewalk (InstancedMesh)
 *  - Landscaped Piazza Galatea roundabout center island
 *  - Modern double-arm urban streetlamps running the full ~1.05 km boulevard
 */
export function buildVialeAfricaBoulevardModule(
  mats: MonumentMaterialPalette,
  circles: CircleCollider[],
  isSoftwareGl: boolean,
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'viale-africa-boulevard-1to1';

  const kerbMat = mats.lavaAshlar;
  const hedgeMat = new THREE.MeshStandardMaterial({
    color: 0x2e6432,
    roughness: 0.92,
    metalness: 0.02,
  });
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x3b723b,
    roughness: 0.94,
    metalness: 0.02,
  });
  const pineBarkMat = new THREE.MeshStandardMaterial({
    color: 0x6f4d35,
    roughness: 0.93,
    metalness: 0.02,
  });
  const pineCanopyMat = new THREE.MeshStandardMaterial({
    color: 0x2f5e34,
    roughness: 0.88,
    metalness: 0.02,
  });
  const zebraWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf1efe8,
    roughness: 0.72,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const modernPoleMat = new THREE.MeshStandardMaterial({
    color: 0x4b535e,
    roughness: 0.36,
    metalness: 0.78,
  });

  const batch = new StaticMeshBatcher();
  const hedgePositions: { x: number; z: number; yaw: number; scaleX: number; scaleY: number; tint: number }[] = [];
  const lampPositions: { x: number; z: number; yaw: number }[] = [];

  // 1. Segmented Central Green Hedge Median (Spartitraffico Verde) along Viale Africa
  for (const seg of VIALE_AFRICA_MEDIAN_SEGMENTS) {
    let segAccum = 0;
    for (let i = 0; i < seg.length - 1; i++) {
      const [x0, z0] = seg[i];
      const [x1, z1] = seg[i + 1];
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      if (len < 2.0) continue;
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;
      const yaw = Math.atan2(dx, dz);

      // Lava-stone kerbed median strip (1.6 m wide, 0.24 m high — clean separation between carriageways)
      batch.addBox(kerbMat, 1.65, 0.24, len, mx, 0.02, mz, false, yaw);
      batch.addBox(grassMat, 1.25, 0.08, Math.max(0.5, len - 0.5), mx, 0.22, mz, false, yaw);

      // Rounded basalt kerb endcaps
      if (i === 0) batch.addCyl(kerbMat, 0.82, 0.84, 0.24, x0, 0.02, z0, 10);
      if (i === seg.length - 2) batch.addCyl(kerbMat, 0.82, 0.84, 0.24, x1, 0.02, z1, 10);

      // Populate dense manicured evergreen hedge bushes along the median
      const step = 1.65;
      const count = Math.max(1, Math.floor((len - 1.2) / step));
      for (let k = 0; k < count; k++) {
        const t = (k + 0.5) / count;
        const hx = x0 + dx * t;
        const hz = z0 + dz * t;
        const seed = Math.sin(hx * 0.37 + hz * 0.53) * 0.5 + 0.5;
        hedgePositions.push({
          x: hx,
          z: hz,
          yaw,
          scaleX: 0.92 + seed * 0.18,
          scaleY: 0.86 + (1 - seed) * 0.22,
          tint: 0.88 + seed * 0.22,
        });
      }

      // Place modern double-arm streetlamps every ~32 m along the median spine
      const lampStep = 32.0;
      let dWalk = 12.0 - (segAccum % lampStep);
      if (dWalk < 4.0) dWalk += lampStep;
      while (dWalk < len - 4.0) {
        const t = dWalk / len;
        lampPositions.push({ x: x0 + dx * t, z: z0 + dz * t, yaw });
        dWalk += lampStep;
      }
      segAccum += len;
    }
  }

  // 2. White Zebra Pedestrian Crosswalks (Attraversamenti Pedonali) across both carriageways
  for (const cw of VIALE_AFRICA_CROSSWALKS) {
    const stripeW = 0.55;
    const stripePitch = 1.15;
    const nStripes = Math.floor(cw.span / stripePitch);
    const cosY = Math.cos(cw.yaw);
    const sinY = Math.sin(cw.yaw);
    for (let i = 0; i < nStripes; i++) {
      const off = -cw.span * 0.5 + (i + 0.5) * stripePitch;
      // Leave tiny gap over central hedge median if centered
      if (Math.abs(off) < 1.05) continue;
      const sx = cw.x + off * cosY;
      const sz = cw.z - off * sinY;
      batch.addBox(zebraWhiteMat, stripeW, 0.03, cw.width, sx, 0.06, sz, false, cw.yaw);
    }
  }

  // 3. Piazza Galatea / Viale Jonio Roundabout Center Island (OSM way 402302329)
  {
    const g = PIAZZA_GALATEA_ROUNDABOUT;
    const kerbGeo = new THREE.CylinderGeometry(1, 1, 0.28, 28);
    kerbGeo.scale(g.rx * 0.72, 1, g.rz * 0.72);
    batch.add(kerbGeo, kerbMat, g.cx, 0.14, g.cz);

    const lawnGeo = new THREE.CylinderGeometry(1, 1, 0.12, 28);
    lawnGeo.scale(g.rx * 0.68, 1, g.rz * 0.68);
    batch.add(lawnGeo, grassMat, g.cx, 0.28, g.cz);

    // Central ornamental low shrub ring inside Piazza Galatea island
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      hedgePositions.push({
        x: g.cx + Math.cos(a) * 8.5,
        z: g.cz + Math.sin(a) * 7.2,
        yaw: a,
        scaleX: 1.25,
        scaleY: 1.1,
        tint: 0.94 + (i % 3) * 0.05,
      });
    }
    circles.push({ x: g.cx, z: g.cz, r: Math.min(g.rx, g.rz) * 0.68 });
  }

  batch.flush(root, isSoftwareGl, 'viale-africa-boulevard-static');

  const natureCollector = getActiveCityNatureCollector();

  // 4. Instanced Evergreen Hedge Bushes along the Viale Africa Central Median
  if (hedgePositions.length > 0) {
    if (natureCollector) {
      for (let i = 0; i < hedgePositions.length; i++) {
        const h = hedgePositions[i];
        natureCollector.add({
          key: i % 3 === 0 ? 'bush_flowers' : 'bush',
          x: h.x,
          y: 0.26,
          z: h.z,
          yaw: h.yaw + i * 0.7,
          scale: 0.72 * h.scaleY,
        });
      }
    } else {
      const bushGeo = new THREE.BoxGeometry(1.15, 0.92, 1.52);
      const bushInst = new THREE.InstancedMesh(bushGeo, hedgeMat, hedgePositions.length);
      bushInst.name = 'viale-africa-median-hedges';
      bushInst.receiveShadow = true;
      const dummy = new THREE.Object3D();
      const color = new THREE.Color();
      for (let i = 0; i < hedgePositions.length; i++) {
        const h = hedgePositions[i];
        dummy.position.set(h.x, 0.26 + 0.46 * h.scaleY, h.z);
        dummy.rotation.set(0, h.yaw, 0);
        dummy.scale.set(h.scaleX, h.scaleY, 1.0);
        dummy.updateMatrix();
        bushInst.setMatrixAt(i, dummy.matrix);
        color.setRGB(0.18 * h.tint, 0.4 * h.tint, 0.2 * h.tint);
        bushInst.setColorAt(i, color);
      }
      bushInst.instanceMatrix.needsUpdate = true;
      if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
      bushInst.computeBoundingSphere();
      root.add(bushInst);
    }
  }

  // 5. Instanced Composite Mediterranean Umbrella Pines (Pinus pinea) along East Sidewalk + Piazza Galatea
  const pineList: [number, number, number][] = [
    ...VIALE_AFRICA_EAST_PINES,
    [PIAZZA_GALATEA_ROUNDABOUT.cx - 4.0, PIAZZA_GALATEA_ROUNDABOUT.cz - 3.5, 1.18],
    [PIAZZA_GALATEA_ROUNDABOUT.cx + 4.5, PIAZZA_GALATEA_ROUNDABOUT.cz + 3.0, 1.12],
  ];
  if (pineList.length > 0) {
    if (natureCollector) {
      for (let i = 0; i < pineList.length; i++) {
        const [px, pz, sc] = pineList[i];
        const yaw = (i * 1.618) % (Math.PI * 2);
        natureCollector.addTreeByHeight('pine', px, 0.14, pz, 10.6 * sc, yaw, i + 13);
        circles.push({ x: px, z: pz, r: 0.55 });
      }
    } else {
      const trunkGeo = new THREE.CylinderGeometry(0.24, 0.42, 6.8, 8);
      trunkGeo.translate(0, 3.4, 0);
      const crownLowerGeo = new THREE.SphereGeometry(3.4, 12, 8);
      crownLowerGeo.scale(1.22, 0.44, 1.22);
      crownLowerGeo.translate(0, 7.6, 0);
      const crownUpperGeo = new THREE.SphereGeometry(2.6, 12, 8);
      crownUpperGeo.scale(1.18, 0.42, 1.18);
      crownUpperGeo.translate(0, 8.75, 0);

      const trunks = new THREE.InstancedMesh(trunkGeo, pineBarkMat, pineList.length);
      const lowerCrowns = new THREE.InstancedMesh(crownLowerGeo, pineCanopyMat, pineList.length);
      const upperCrowns = new THREE.InstancedMesh(crownUpperGeo, pineCanopyMat, pineList.length);
      trunks.name = 'viale-africa-pine-trunks';
      lowerCrowns.name = 'viale-africa-pine-crowns-lower';
      upperCrowns.name = 'viale-africa-pine-crowns-upper';
      trunks.castShadow = !isSoftwareGl;
      lowerCrowns.castShadow = !isSoftwareGl;
      lowerCrowns.receiveShadow = true;

      const dummy = new THREE.Object3D();
      const color = new THREE.Color();
      for (let i = 0; i < pineList.length; i++) {
        const [px, pz, sc] = pineList[i];
        const yaw = (i * 1.618) % (Math.PI * 2);
        dummy.position.set(px, 0.14, pz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        trunks.setMatrixAt(i, dummy.matrix);
        lowerCrowns.setMatrixAt(i, dummy.matrix);
        upperCrowns.setMatrixAt(i, dummy.matrix);

        const shade = 0.88 + ((i * 37) % 10) * 0.025;
        color.setRGB(0.19 * shade, 0.38 * shade, 0.21 * shade);
        lowerCrowns.setColorAt(i, color);
        color.setRGB(0.22 * shade, 0.44 * shade, 0.24 * shade);
        upperCrowns.setColorAt(i, color);

        circles.push({ x: px, z: pz, r: 0.55 });
      }
      trunks.instanceMatrix.needsUpdate = true;
      lowerCrowns.instanceMatrix.needsUpdate = true;
      upperCrowns.instanceMatrix.needsUpdate = true;
      if (lowerCrowns.instanceColor) lowerCrowns.instanceColor.needsUpdate = true;
      if (upperCrowns.instanceColor) upperCrowns.instanceColor.needsUpdate = true;
      trunks.computeBoundingSphere();
      lowerCrowns.computeBoundingSphere();
      upperCrowns.computeBoundingSphere();
      root.add(trunks, lowerCrowns, upperCrowns);
    }
  }

  // 6. Instanced Modern Double-Arm Urban Streetlamps along Viale Africa Median
  if (lampPositions.length > 0) {
    const poleGeo = new THREE.CylinderGeometry(0.09, 0.16, 8.6, 8);
    poleGeo.translate(0, 4.3, 0);
    const armGeo = new THREE.BoxGeometry(3.4, 0.12, 0.14);
    armGeo.translate(0, 8.55, 0);
    const headGeo = new THREE.BoxGeometry(0.62, 0.16, 0.34);

    const poleInst = new THREE.InstancedMesh(poleGeo, modernPoleMat, lampPositions.length);
    const armInst = new THREE.InstancedMesh(armGeo, modernPoleMat, lampPositions.length);
    const headInst = new THREE.InstancedMesh(headGeo, mats.lampGlow, lampPositions.length * 2);
    poleInst.name = 'viale-africa-lamp-poles';
    armInst.name = 'viale-africa-lamp-arms';
    headInst.name = 'viale-africa-lamp-heads';

    const dummy = new THREE.Object3D();
    for (let i = 0; i < lampPositions.length; i++) {
      const lp = lampPositions[i];
      dummy.position.set(lp.x, 0.24, lp.z);
      dummy.rotation.set(0, lp.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);
      armInst.setMatrixAt(i, dummy.matrix);

      const nx = Math.cos(lp.yaw);
      const nz = -Math.sin(lp.yaw);
      for (let side = 0; side < 2; side++) {
        const sign = side === 0 ? -1 : 1;
        dummy.position.set(lp.x + nx * sign * 1.55, 8.68, lp.z + nz * sign * 1.55);
        dummy.rotation.set(0, lp.yaw, 0);
        dummy.updateMatrix();
        headInst.setMatrixAt(i * 2 + side, dummy.matrix);
      }
    }
    poleInst.instanceMatrix.needsUpdate = true;
    armInst.instanceMatrix.needsUpdate = true;
    headInst.instanceMatrix.needsUpdate = true;
    poleInst.computeBoundingSphere();
    armInst.computeBoundingSphere();
    headInst.computeBoundingSphere();
    root.add(poleInst, armInst, headInst);
  }

  return root;
}
