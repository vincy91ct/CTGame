import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AABB, CircleCollider } from '../City';
import { createLungomareMaterials } from './materials';
import { buildPiazzaEuropaModule } from './piazzaEuropaModule';
import { buildDepositoLocomotiveModule } from './depositoLocomotiveModule';
import { buildSanGiovanniLiCutiModule } from './sanGiovanniLiCutiModule';
import { buildVialeRuggeroLauriaModule } from './vialeRuggeroLauriaModule';
import { buildOgninaScoglieraModule } from './ogninaScoglieraModule';
import {
  frameGroupPosition,
  localToWorld,
  transformLocalCollider,
} from '../orientedFrame';
import { LUNGOMARE_FRAME } from './lungomareLayout';

export interface LungomareEnsembleHandle {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
}

/**
 * Merges static non-instanced meshes inside a Lungomare module by material
 * (preserving InstancedMeshes and `userData.dynamic` animated meshes) to keep
 * the entire 1.2 km coastal ensemble under ~22 WebGL draw calls at 60 FPS.
 */
function batchStaticMeshes(root: THREE.Group, isSoftwareGl: boolean): void {
  root.updateMatrixWorld(true);
  const buckets = new Map<THREE.Material, { geos: THREE.BufferGeometry[]; cast: boolean; receive: boolean }>();
  const toRemove: THREE.Mesh[] = [];

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj instanceof THREE.InstancedMesh) return;
    if (obj.userData.dynamic) return;
    if (Array.isArray(obj.material)) return;
    if (!obj.geometry) return;

    const baseGeo = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    baseGeo.applyMatrix4(obj.matrixWorld);
    // Keep only position, normal, uv so attributes match cleanly across primitives
    const cleanGeo = new THREE.BufferGeometry();
    const posAttr = baseGeo.getAttribute('position');
    if (!posAttr) return;
    cleanGeo.setAttribute('position', posAttr);
    const normAttr = baseGeo.getAttribute('normal');
    if (normAttr) {
      cleanGeo.setAttribute('normal', normAttr);
    } else {
      cleanGeo.computeVertexNormals();
    }
    const uvAttr = baseGeo.getAttribute('uv');
    if (uvAttr) {
      cleanGeo.setAttribute('uv', uvAttr);
    } else {
      cleanGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(posAttr.count * 2), 2));
    }

    let bucket = buckets.get(obj.material);
    if (!bucket) {
      bucket = { geos: [], cast: false, receive: false };
      buckets.set(obj.material, bucket);
    }
    bucket.geos.push(cleanGeo);
    if (obj.castShadow) bucket.cast = true;
    if (obj.receiveShadow) bucket.receive = true;
    toRemove.push(obj);
  });

  for (const m of toRemove) {
    m.parent?.remove(m);
    m.geometry.dispose();
  }

  for (const [mat, bucket] of buckets.entries()) {
    const merged = mergeGeometries(bucket.geos, false);
    for (const g of bucket.geos) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = !isSoftwareGl && bucket.cast;
    mesh.receiveShadow = bucket.receive;
    root.add(mesh);
  }
}

/**
 * Modular orchestrator for Piazza Europa and the complete 1:1 Lungomare di Catania:
 * 1. Piazza Europa, Borghetto Europa & Belvedere Leonardo Sciascia (`piazzaEuropaModule.ts`, world-space Corso frame)
 * 2. Borgo Marinaro di San Giovanni Li Cuti (`sanGiovanniLiCutiModule.ts`, coastal LUNGOMARE_FRAME)
 * 3. Viale Ruggero di Lauria, Monumento ai Caduti, Piazza Nettuno, Solarium & Chioschi (`vialeRuggeroLauriaModule.ts`)
 * 4. Piazza Mancini Battaglia, Santuario & Porticciolo di Ognina, Scogliera Nord (`ogninaScoglieraModule.ts`)
 */
export function buildCataniaLungomareEnsemble(
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl = false,
): LungomareEnsembleHandle {
  const group = new THREE.Group();
  group.name = 'catania-lungomare-ensemble';

  const mats = createLungomareMaterials();

  // Piazza Europa & Deposito Locomotive build directly in exact 1:1 world coordinates
  const europa = buildPiazzaEuropaModule(mats, colliders, circles, isSoftwareGl);
  const deposito = buildDepositoLocomotiveModule(mats, colliders, circles, isSoftwareGl);
  group.add(europa.group, deposito);

  // Coastal strip modules build in local Lungomare space and mount inside LUNGOMARE_FRAME
  const coastalGroup = new THREE.Group();
  coastalGroup.name = 'catania-lungomare-coastal-frame';
  const fPos = frameGroupPosition(LUNGOMARE_FRAME);
  coastalGroup.position.set(fPos.x, 0, fPos.z);
  coastalGroup.rotation.y = LUNGOMARE_FRAME.yaw;

  const localColliders: AABB[] = [];
  const localCircles: CircleCollider[] = [];

  const liCuti = buildSanGiovanniLiCutiModule(mats, localColliders, localCircles, isSoftwareGl);
  const lauria = buildVialeRuggeroLauriaModule(mats, localColliders, localCircles, isSoftwareGl);
  const ognina = buildOgninaScoglieraModule(mats, localColliders, localCircles, isSoftwareGl);

  coastalGroup.add(liCuti.group, lauria.group, ognina.group);
  group.add(coastalGroup);

  for (const box of localColliders) {
    colliders.push(transformLocalCollider(box, LUNGOMARE_FRAME));
  }
  for (const c of localCircles) {
    const w = localToWorld(c.x, c.z, LUNGOMARE_FRAME);
    circles.push({ x: w.x, z: w.z, r: c.r });
  }

  batchStaticMeshes(group, isSoftwareGl);

  return {
    group,
    update(dt: number, elapsed: number) {
      europa.update(dt, elapsed);
      liCuti.update(dt, elapsed);
      lauria.update(dt, elapsed);
      ognina.update(dt, elapsed);
    },
  };
}

export * from './lungomareLayout';
export * from './piazzaEuropaLayout';
