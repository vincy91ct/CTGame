import * as THREE from 'three';
import { createGroupDisposer, type AssetBuildOptions, type AssetBuildResult, type AssetDescriptor } from '../core/types';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';

/** Ulivo Secolare Siciliano (Olea europaea) — chioma argentea e tronco nodoso. */
export function buildUlivoSecolare(options: AssetBuildOptions = {}): AssetBuildResult {
  const scale = options.scale ?? 1.0;
  const cast = options.castShadow ?? true;
  const recv = options.receiveShadow ?? true;
  const M = getSharedAssetMaterials();

  const group = new THREE.Group();
  group.name = 'tree_ulivo_secolare';

  const trunk = addMesh(group, new THREE.CylinderGeometry(0.24, 0.44, 2.2, 8), M.barkOlive, 0, 1.1, 0, cast, recv);
  trunk.rotation.z = 0.08;
  const c1 = addMesh(group, new THREE.SphereGeometry(1.75, 10, 8), M.foliageOlive, 0.1, 3.0, 0, cast, recv);
  c1.scale.set(1.22, 0.72, 1.15);
  addMesh(group, new THREE.SphereGeometry(1.15, 8, 6), M.foliageOlive, -1.0, 2.7, 0.45, cast, recv);

  group.scale.setScalar(scale);
  return { id: 'ulivo_secolare', category: 'trees', group, dispose: createGroupDisposer(group) };
}

export const ULIVO_SECOLARE_ASSET: AssetDescriptor = {
  id: 'ulivo_secolare',
  category: 'trees',
  displayNameIt: 'Ulivo Secolare',
  sourceFile: 'src/assets/trees/ulivoSecolare.tree.ts',
  build: buildUlivoSecolare,
};
