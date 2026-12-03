import * as THREE from 'three';
import { createGroupDisposer, type AssetBuildOptions, type AssetBuildResult, type AssetDescriptor } from '../core/types';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';

/**
 * Palma Washingtonia (Lungomare, Corso Italia, Viale Africa).
 * Modifica questo file per variare slancio del fusto o numero/inclinazione delle fronde.
 */
export function buildPalmaWashingtonia(options: AssetBuildOptions = {}): AssetBuildResult {
  const scale = options.scale ?? 1.0;
  const cast = options.castShadow ?? true;
  const recv = options.receiveShadow ?? true;
  const fronds = options.lod === 'low' ? 6 : 10;
  const M = getSharedAssetMaterials();

  const group = new THREE.Group();
  group.name = 'tree_palma_washingtonia';

  addMesh(group, new THREE.CylinderGeometry(0.18, 0.30, 8.2, 8), M.barkPalm, 0, 4.1, 0, cast, recv);
  addMesh(group, new THREE.SphereGeometry(0.42, 8, 6), M.barkPalm, 0, 8.15, 0, cast, recv);

  for (let i = 0; i < fronds; i++) {
    const ang = (i / fronds) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.position.set(0, 8.25, 0);
    pivot.rotation.y = ang;
    const blade = addMesh(pivot, new THREE.BoxGeometry(0.42, 0.08, 2.35), M.foliagePalm, 0, 0.15, 1.15, cast, recv);
    blade.rotation.x = 0.28 + (i % 2) * 0.14;
    group.add(pivot);
  }

  group.scale.setScalar(scale);
  return { id: 'palma_washingtonia', category: 'trees', group, dispose: createGroupDisposer(group) };
}

export const PALMA_WASHINGTONIA_ASSET: AssetDescriptor = {
  id: 'palma_washingtonia',
  category: 'trees',
  displayNameIt: 'Palma Washingtonia',
  sourceFile: 'src/assets/trees/palmaWashingtonia.tree.ts',
  build: buildPalmaWashingtonia,
};
