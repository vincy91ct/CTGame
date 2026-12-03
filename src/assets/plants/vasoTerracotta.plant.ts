import * as THREE from 'three';
import { createGroupDisposer, type AssetBuildOptions, type AssetBuildResult, type AssetDescriptor } from '../core/types';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';

/** Vaso / Fioriera in Terracotta Siciliana con arbusto ornamentale (Via Etnea, piazze, dehors). */
export function buildVasoTerracotta(options: AssetBuildOptions = {}): AssetBuildResult {
  const M = getSharedAssetMaterials();
  const group = new THREE.Group();
  group.name = 'plant_vaso_terracotta';

  addMesh(group, new THREE.CylinderGeometry(0.36, 0.26, 0.56, 10), M.terracotta, 0, 0.28, 0, true, true);
  addMesh(group, new THREE.TorusGeometry(0.36, 0.045, 6, 12), M.terracotta, 0, 0.55, 0, false, true).rotation.x = Math.PI * 0.5;
  addMesh(group, new THREE.SphereGeometry(0.42, 8, 7), M.foliageCitrus, 0, 0.85, 0, true, true);

  group.scale.setScalar(options.scale ?? 1.0);
  return { id: 'vaso_terracotta', category: 'plants', group, dispose: createGroupDisposer(group) };
}

export const VASO_TERRACOTTA_ASSET: AssetDescriptor = {
  id: 'vaso_terracotta',
  category: 'plants',
  displayNameIt: 'Vaso in Terracotta',
  sourceFile: 'src/assets/plants/vasoTerracotta.plant.ts',
  build: buildVasoTerracotta,
};
