import * as THREE from 'three';
import { createGroupDisposer, type AssetBuildOptions, type AssetBuildResult, type AssetDescriptor } from '../core/types';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';

/** Platano Ornamentale da Viale (Platanus × acerifolia) — alberatura di grandi viali urbani. */
export function buildPlatanoViale(options: AssetBuildOptions = {}): AssetBuildResult {
  const scale = options.scale ?? 1.0;
  const cast = options.castShadow ?? true;
  const recv = options.receiveShadow ?? true;
  const M = getSharedAssetMaterials();

  const group = new THREE.Group();
  group.name = 'tree_platano_viale';

  addMesh(group, new THREE.CylinderGeometry(0.22, 0.34, 4.0, 8), M.barkOlive, 0, 2.0, 0, cast, recv);
  const c1 = addMesh(group, new THREE.SphereGeometry(2.55, 10, 8), M.foliagePalm, 0, 5.2, 0, cast, recv);
  c1.scale.set(1.15, 0.85, 1.12);
  addMesh(group, new THREE.SphereGeometry(1.55, 8, 6), M.foliagePalm, 1.25, 4.7, -0.65, cast, recv);

  group.scale.setScalar(scale);
  return { id: 'platano_viale', category: 'trees', group, dispose: createGroupDisposer(group) };
}

export const PLATANO_VIALE_ASSET: AssetDescriptor = {
  id: 'platano_viale',
  category: 'trees',
  displayNameIt: 'Platano da Viale',
  sourceFile: 'src/assets/trees/platanoViale.tree.ts',
  build: buildPlatanoViale,
};
