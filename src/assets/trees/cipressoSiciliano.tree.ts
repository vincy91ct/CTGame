import * as THREE from 'three';
import { createGroupDisposer, type AssetBuildOptions, type AssetBuildResult, type AssetDescriptor } from '../core/types';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';

/** Cipresso Siciliano colonnare (Cupressus sempervirens) — giardini storici e viali monumentali. */
export function buildCipressoSiciliano(options: AssetBuildOptions = {}): AssetBuildResult {
  const scale = options.scale ?? 1.0;
  const cast = options.castShadow ?? true;
  const recv = options.receiveShadow ?? true;
  const M = getSharedAssetMaterials();

  const group = new THREE.Group();
  group.name = 'tree_cipresso_siciliano';

  addMesh(group, new THREE.CylinderGeometry(0.10, 0.16, 1.5, 6), M.barkDark, 0, 0.75, 0, cast, recv);
  const cone = addMesh(group, new THREE.ConeGeometry(0.82, 6.2, 8), M.foliageCypress, 0, 4.3, 0, cast, recv);
  cone.scale.set(1.0, 1.0, 1.0);
  addMesh(group, new THREE.SphereGeometry(0.76, 8, 6), M.foliageCypress, 0, 1.75, 0, cast, recv);

  group.scale.setScalar(scale);
  return { id: 'cipresso_siciliano', category: 'trees', group, dispose: createGroupDisposer(group) };
}

export const CIPRESSO_SICILIANO_ASSET: AssetDescriptor = {
  id: 'cipresso_siciliano',
  category: 'trees',
  displayNameIt: 'Cipresso Siciliano',
  sourceFile: 'src/assets/trees/cipressoSiciliano.tree.ts',
  build: buildCipressoSiciliano,
};
