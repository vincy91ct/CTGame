import * as THREE from 'three';
import { createGroupDisposer, type AssetBuildOptions, type AssetBuildResult, type AssetDescriptor } from '../core/types';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';

/**
 * Palma Phoenix canariensis (chioma monumentale a fontana — Villa Bellini, Piazza Roma, Lungomare).
 */
export function buildPalmaPhoenix(options: AssetBuildOptions = {}): AssetBuildResult {
  const scale = options.scale ?? 1.0;
  const cast = options.castShadow ?? true;
  const recv = options.receiveShadow ?? true;
  const fronds = options.lod === 'low' ? 7 : 12;
  const M = getSharedAssetMaterials();

  const group = new THREE.Group();
  group.name = 'tree_palma_phoenix';

  addMesh(group, new THREE.CylinderGeometry(0.38, 0.48, 5.2, 8), M.barkPalm, 0, 2.6, 0, cast, recv);
  addMesh(group, new THREE.SphereGeometry(0.62, 8, 6), M.barkPalm, 0, 5.25, 0, cast, recv);

  for (let i = 0; i < fronds; i++) {
    const ang = (i / fronds) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.position.set(0, 5.3, 0);
    pivot.rotation.y = ang;
    const blade = addMesh(pivot, new THREE.BoxGeometry(0.55, 0.09, 2.85), M.foliagePalm, 0, 0.25, 1.38, cast, recv);
    blade.rotation.x = 0.22 + (i % 3) * 0.12;
    group.add(pivot);
  }

  group.scale.setScalar(scale);
  return { id: 'palma_phoenix', category: 'trees', group, dispose: createGroupDisposer(group) };
}

export const PALMA_PHOENIX_ASSET: AssetDescriptor = {
  id: 'palma_phoenix',
  category: 'trees',
  displayNameIt: 'Palma Phoenix Monumentale',
  sourceFile: 'src/assets/trees/palmaPhoenix.tree.ts',
  build: buildPalmaPhoenix,
};
