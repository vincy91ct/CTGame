import * as THREE from 'three';
import { createGroupDisposer, type AssetBuildOptions, type AssetBuildResult, type AssetDescriptor } from '../core/types';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';

/** Leccio Mediterraneo (Quercus ilex) — chioma scura compatta per viali e parchi storici. */
export function buildLeccioMediterraneo(options: AssetBuildOptions = {}): AssetBuildResult {
  const scale = options.scale ?? 1.0;
  const cast = options.castShadow ?? true;
  const recv = options.receiveShadow ?? true;
  const M = getSharedAssetMaterials();

  const group = new THREE.Group();
  group.name = 'tree_leccio_mediterraneo';

  addMesh(group, new THREE.CylinderGeometry(0.18, 0.28, 3.0, 8), M.barkDark, 0, 1.5, 0, cast, recv);
  const c1 = addMesh(group, new THREE.SphereGeometry(2.05, 10, 8), M.foliageHolm, 0, 4.15, 0, cast, recv);
  c1.scale.set(1.12, 0.88, 1.05);
  if (options.lod !== 'low') {
    addMesh(group, new THREE.SphereGeometry(1.35, 8, 6), M.foliageHolm, 0.95, 3.75, 0.45, cast, recv);
    addMesh(group, new THREE.SphereGeometry(1.25, 8, 6), M.foliageHolm, -0.85, 3.9, -0.55, cast, recv);
  }

  group.scale.setScalar(scale);
  return { id: 'leccio_mediterraneo', category: 'trees', group, dispose: createGroupDisposer(group) };
}

export const LECCIO_MEDITERRANEO_ASSET: AssetDescriptor = {
  id: 'leccio_mediterraneo',
  category: 'trees',
  displayNameIt: 'Leccio Mediterraneo',
  sourceFile: 'src/assets/trees/leccioMediterraneo.tree.ts',
  build: buildLeccioMediterraneo,
};
