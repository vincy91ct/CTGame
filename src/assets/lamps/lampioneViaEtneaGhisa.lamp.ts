import * as THREE from 'three';
import { createGroupDisposer, type AssetBuildOptions, type AssetBuildResult, type AssetDescriptor } from '../core/types';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';

/** Lampione Storico in Ghisa — Via Etnea, Via Crociferi, Via Garibaldi e centro storico. */
export function buildLampioneViaEtneaGhisa(options: AssetBuildOptions = {}): AssetBuildResult {
  const M = getSharedAssetMaterials();
  const group = new THREE.Group();
  group.name = 'lamp_via_etnea_ghisa';

  addMesh(group, new THREE.CylinderGeometry(0.16, 0.24, 0.72, 8), M.castIron, 0, 0.36, 0, true, true);
  addMesh(group, new THREE.CylinderGeometry(0.06, 0.10, 4.2, 8), M.castIron, 0, 2.8, 0, true, true);
  addMesh(group, new THREE.CylinderGeometry(0.16, 0.11, 0.42, 6), M.lampGlassWarm, 0, 5.12, 0, false, false);
  addMesh(group, new THREE.ConeGeometry(0.22, 0.18, 6), M.castIron, 0, 5.42, 0, false, false);

  group.scale.setScalar(options.scale ?? 1.0);
  return { id: 'lampione_via_etnea_ghisa', category: 'lamps', group, dispose: createGroupDisposer(group) };
}

export const LAMPIONE_VIA_ETNEA_GHISA_ASSET: AssetDescriptor = {
  id: 'lampione_via_etnea_ghisa',
  category: 'lamps',
  displayNameIt: 'Lampione Via Etnea in Ghisa',
  sourceFile: 'src/assets/lamps/lampioneViaEtneaGhisa.lamp.ts',
  build: buildLampioneViaEtneaGhisa,
};
