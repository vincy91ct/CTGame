import * as THREE from 'three';
import type { CircleCollider } from './City';
import { getActiveCityNatureCollector } from './natureGlbLoader';

export type MedianPostSpec = readonly [x: number, z: number, yaw: number];

/**
 * Shared 1:1 Circonvallazione dual-carriageway boulevard builder.
 * Renders raised basalt-curbed spartitraffico planter islands, trimmed Mediterranean shrubs,
 * instanced coastal/umbrella pines, and twin-arm LED cobra streetlamps cleanly along
 * OSM-verified median coordinates (zero roadway or building intrusion).
 */
export function buildCirconvallazioneMedianStrip(
  parent: THREE.Group,
  circles: CircleCollider[],
  posts: readonly MedianPostSpec[],
  isSoftwareGl = false,
): THREE.MeshStandardMaterial[] {
  if (posts.length === 0) return [];

  const n = posts.length;
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x62666e, roughness: 0.88 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x453b2e, roughness: 0.96 });
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x2f6839, roughness: 0.88 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b424d, roughness: 0.44, metalness: 0.62 });
  const lampLedMat = new THREE.MeshStandardMaterial({
    color: 0xf4f8ff,
    roughness: 0.25,
    emissive: 0xffe9c2,
    emissiveIntensity: 1.48,
  });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6d503a, roughness: 0.94 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x2c6036, roughness: 0.88 });

  const curbGeo = new THREE.BoxGeometry(2.2, 0.24, 15.6);
  const soilGeo = new THREE.BoxGeometry(1.75, 0.27, 14.8);
  const hedgeGeo = new THREE.BoxGeometry(1.15, 0.56, 12.6);
  const poleGeo = new THREE.CylinderGeometry(0.09, 0.14, 6.8, 7);
  const armGeo = new THREE.BoxGeometry(2.9, 0.11, 0.14);
  const lampHeadGeo = new THREE.BoxGeometry(0.55, 0.12, 0.26);
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.26, 4.4, 7);
  const crownGeo = new THREE.DodecahedronGeometry(2.35, 1);
  crownGeo.scale(1.18, 0.68, 1.18);

  const curbInst = new THREE.InstancedMesh(curbGeo, curbMat, n);
  const soilInst = new THREE.InstancedMesh(soilGeo, soilMat, n);
  const hedgeInst = new THREE.InstancedMesh(hedgeGeo, hedgeMat, n);
  const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, n);
  const armInst = new THREE.InstancedMesh(armGeo, poleMat, n);
  const lampHeadLInst = new THREE.InstancedMesh(lampHeadGeo, lampLedMat, n);
  const lampHeadRInst = new THREE.InstancedMesh(lampHeadGeo, lampLedMat, n);

  const natureCollector = getActiveCityNatureCollector();
  const treeIndices: number[] = [];
  for (let i = 0; i < n; i++) {
    if (!isSoftwareGl || i % 2 === 0) treeIndices.push(i);
  }
  const treeCount = treeIndices.length;
  const trunkInst = !natureCollector && treeCount > 0 ? new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount) : null;
  const crownInst = !natureCollector && treeCount > 0 ? new THREE.InstancedMesh(crownGeo, pineMat, treeCount) : null;

  const m4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3(1, 1, 1);
  const euler = new THREE.Euler();

  for (let i = 0; i < n; i++) {
    const [x, z, yaw] = posts[i];
    euler.set(0, yaw, 0);
    quat.setFromEuler(euler);

    pos.set(x, 0.12, z);
    m4.compose(pos, quat, scale);
    curbInst.setMatrixAt(i, m4);

    pos.set(x, 0.145, z);
    m4.compose(pos, quat, scale);
    soilInst.setMatrixAt(i, m4);

    pos.set(x, 0.44, z);
    m4.compose(pos, quat, scale);
    hedgeInst.setMatrixAt(i, m4);

    pos.set(x, 3.4, z);
    m4.compose(pos, quat, scale);
    poleInst.setMatrixAt(i, m4);

    pos.set(x, 6.76, z);
    m4.compose(pos, quat, scale);
    armInst.setMatrixAt(i, m4);

    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    pos.set(x + cosY * 1.25, 6.68, z - sinY * 1.25);
    m4.compose(pos, quat, scale);
    lampHeadLInst.setMatrixAt(i, m4);

    pos.set(x - cosY * 1.25, 6.68, z + sinY * 1.25);
    m4.compose(pos, quat, scale);
    lampHeadRInst.setMatrixAt(i, m4);

    circles.push({ x, z, r: 0.36 });
  }

  for (let ti = 0; ti < treeCount; ti++) {
    const idx = treeIndices[ti];
    const [x, z, yaw] = posts[idx];
    const cosY = Math.sin(yaw);
    const sinY = Math.cos(yaw);
    const tx = x + cosY * 4.4;
    const tz = z + sinY * 4.4;
    const sc = 0.92 + ((idx * 37) % 100) * 0.0024;
    if (natureCollector) {
      natureCollector.addTreeByHeight('pine', tx, 0.22, tz, 8.8 * sc, yaw + idx * 0.7, idx + 19);
      if (ti % 2 === 0) {
        natureCollector.add({
          key: idx % 3 === 0 ? 'bush_flowers' : 'bush',
          x: x - cosY * 2.2,
          y: 0.26,
          z: z - sinY * 2.2,
          yaw: yaw + idx,
          scale: 0.85,
        });
      }
    } else {
      euler.set(0, yaw + idx * 0.7, 0);
      quat.setFromEuler(euler);
      scale.set(sc, sc, sc);

      pos.set(tx, 0.22 + 2.2 * sc, tz);
      m4.compose(pos, quat, scale);
      trunkInst!.setMatrixAt(ti, m4);

      pos.set(tx, 0.22 + 4.7 * sc, tz);
      m4.compose(pos, quat, scale);
      crownInst!.setMatrixAt(ti, m4);
    }

    circles.push({ x: tx, z: tz, r: 0.38 });
  }

  for (const im of [
    curbInst,
    soilInst,
    hedgeInst,
    poleInst,
    armInst,
    lampHeadLInst,
    lampHeadRInst,
    ...(trunkInst ? [trunkInst] : []),
    ...(crownInst ? [crownInst] : []),
  ]) {
    im.frustumCulled = false;
    im.receiveShadow = true;
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    parent.add(im);
  }

  return [lampLedMat];
}
