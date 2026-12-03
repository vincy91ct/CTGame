import * as THREE from 'three';
import { createGroupDisposer, type AssetBuildOptions, type AssetBuildResult, type AssetDescriptor } from '../core/types';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';

/** Candelabro Barocco in Ghisa — Piazza del Duomo e piazze monumentali (3 lanterne). */
export function buildLampioneDuomoBarocco(options: AssetBuildOptions = {}): AssetBuildResult {
  const M = getSharedAssetMaterials();
  const group = new THREE.Group();
  group.name = 'lamp_duomo_barocco';

  addMesh(group, new THREE.CylinderGeometry(0.24, 0.34, 0.9, 8), M.castIron, 0, 0.45, 0, true, true);
  addMesh(group, new THREE.CylinderGeometry(0.08, 0.14, 4.4, 8), M.castIron, 0, 3.0, 0, true, true);
  addMesh(group, new THREE.BoxGeometry(1.35, 0.08, 0.10), M.castIron, 0, 4.85, 0, false, true);

  for (const [lx, ly] of [[0, 5.45], [-0.62, 5.12], [0.62, 5.12]] as const) {
    addMesh(group, new THREE.CylinderGeometry(0.14, 0.10, 0.38, 6), M.lampGlassWarm, lx, ly, 0, false, false);
    addMesh(group, new THREE.ConeGeometry(0.18, 0.16, 6), M.castIron, lx, ly + 0.26, 0, false, false);
  }

  group.scale.setScalar(options.scale ?? 1.0);
  return { id: 'lampione_duomo_barocco', category: 'lamps', group, dispose: createGroupDisposer(group) };
}

export const LAMPIONE_DUOMO_BAROCCO_ASSET: AssetDescriptor = {
  id: 'lampione_duomo_barocco',
  category: 'lamps',
  displayNameIt: 'Lampione Barocco Piazza Duomo',
  sourceFile: 'src/assets/lamps/lampioneDuomoBarocco.lamp.ts',
  build: buildLampioneDuomoBarocco,
};
