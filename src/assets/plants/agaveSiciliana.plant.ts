import * as THREE from 'three';
import { createGroupDisposer, type AssetBuildOptions, type AssetBuildResult, type AssetDescriptor } from '../core/types';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';

/** Agave Siciliana a rosetta (scogliera ionica, parchi e aiuole rocciose). */
export function buildAgaveSiciliana(options: AssetBuildOptions = {}): AssetBuildResult {
  const M = getSharedAssetMaterials();
  const group = new THREE.Group();
  group.name = 'plant_agave_siciliana';

  const leaves = options.lod === 'low' ? 7 : 11;
  for (let i = 0; i < leaves; i++) {
    const a = (i / leaves) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.rotation.y = a;
    const blade = addMesh(pivot, new THREE.ConeGeometry(0.16, 1.25, 5), M.foliageCactus, 0, 0.52, 0.36, options.castShadow ?? true, true);
    blade.rotation.x = 0.62 + (i % 2) * 0.24;
    blade.scale.set(1.0, 1.0, 0.32);
    group.add(pivot);
  }

  group.scale.setScalar(options.scale ?? 1.0);
  return { id: 'agave_siciliana', category: 'plants', group, dispose: createGroupDisposer(group) };
}

export const AGAVE_SICILIANA_ASSET: AssetDescriptor = {
  id: 'agave_siciliana',
  category: 'plants',
  displayNameIt: 'Agave Siciliana',
  sourceFile: 'src/assets/plants/agaveSiciliana.plant.ts',
  build: buildAgaveSiciliana,
};
