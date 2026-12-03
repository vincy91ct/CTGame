import * as THREE from 'three';
import { createGroupDisposer, type AssetBuildOptions, type AssetBuildResult, type AssetDescriptor } from '../core/types';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';

/** Bougainvillea rampicante siciliana (fioritura magenta viva su muretti e pergolati). */
export function buildBougainvillea(options: AssetBuildOptions = {}): AssetBuildResult {
  const M = getSharedAssetMaterials();
  const group = new THREE.Group();
  group.name = 'plant_bougainvillea';

  addMesh(group, new THREE.CylinderGeometry(0.06, 0.09, 1.8, 6), M.barkDark, 0, 0.9, 0, false, true);
  addMesh(group, new THREE.SphereGeometry(0.68, 8, 6), M.foliageHedge, 0, 1.45, 0, true, true);
  addMesh(group, new THREE.SphereGeometry(0.55, 8, 6), M.blossomMagenta, 0.25, 1.75, 0.18, false, false);
  addMesh(group, new THREE.SphereGeometry(0.48, 8, 6), M.blossomMagenta, -0.32, 1.35, -0.15, false, false);

  group.scale.setScalar(options.scale ?? 1.0);
  return { id: 'bougainvillea', category: 'plants', group, dispose: createGroupDisposer(group) };
}

export const BOUGAINVILLEA_ASSET: AssetDescriptor = {
  id: 'bougainvillea',
  category: 'plants',
  displayNameIt: 'Bougainvillea Siciliana',
  sourceFile: 'src/assets/plants/bougainvillea.plant.ts',
  build: buildBougainvillea,
};
