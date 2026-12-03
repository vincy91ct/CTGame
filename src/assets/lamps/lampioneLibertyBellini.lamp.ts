import * as THREE from 'three';
import { createGroupDisposer, type AssetBuildOptions, type AssetBuildResult, type AssetDescriptor } from '../core/types';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';

/** Lampione Liberty da Parco — Villa Bellini e Giardino Pacini (globo opalescente). */
export function buildLampioneLibertyBellini(options: AssetBuildOptions = {}): AssetBuildResult {
  const M = getSharedAssetMaterials();
  const group = new THREE.Group();
  group.name = 'lamp_liberty_bellini';

  addMesh(group, new THREE.CylinderGeometry(0.14, 0.22, 0.65, 8), M.castIron, 0, 0.325, 0, true, true);
  addMesh(group, new THREE.CylinderGeometry(0.055, 0.085, 3.1, 8), M.castIron, 0, 2.2, 0, true, true);
  addMesh(group, new THREE.SphereGeometry(0.22, 10, 8), M.lampGlassWarm, 0, 3.92, 0, false, false);

  group.scale.setScalar(options.scale ?? 1.0);
  return { id: 'lampione_liberty_bellini', category: 'lamps', group, dispose: createGroupDisposer(group) };
}

export const LAMPIONE_LIBERTY_BELLINI_ASSET: AssetDescriptor = {
  id: 'lampione_liberty_bellini',
  category: 'lamps',
  displayNameIt: 'Lampione Liberty Villa Bellini',
  sourceFile: 'src/assets/lamps/lampioneLibertyBellini.lamp.ts',
  build: buildLampioneLibertyBellini,
};
