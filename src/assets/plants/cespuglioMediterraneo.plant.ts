import * as THREE from 'three';
import { createGroupDisposer, type AssetBuildOptions, type AssetBuildResult, type AssetDescriptor } from '../core/types';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';

/** Cespuglio di Macchia Mediterranea (rosmarino, lentisco, mirto). */
export function buildCespuglioMediterraneo(options: AssetBuildOptions = {}): AssetBuildResult {
  const M = getSharedAssetMaterials();
  const group = new THREE.Group();
  group.name = 'plant_cespuglio_mediterraneo';

  const m1 = addMesh(group, new THREE.SphereGeometry(0.65, 8, 6), M.foliageHedge, 0, 0.42, 0, options.castShadow ?? false, true);
  m1.scale.set(1.25, 0.72, 1.15);
  addMesh(group, new THREE.SphereGeometry(0.46, 7, 5), M.foliageOlive, 0.42, 0.34, 0.24, false, true);

  group.scale.setScalar(options.scale ?? 1.0);
  return { id: 'cespuglio_mediterraneo', category: 'plants', group, dispose: createGroupDisposer(group) };
}

export const CESPUGLIO_MEDITERRANEO_ASSET: AssetDescriptor = {
  id: 'cespuglio_mediterraneo',
  category: 'plants',
  displayNameIt: 'Cespuglio Mediterraneo',
  sourceFile: 'src/assets/plants/cespuglioMediterraneo.plant.ts',
  build: buildCespuglioMediterraneo,
};
