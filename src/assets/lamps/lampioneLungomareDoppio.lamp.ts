import * as THREE from 'three';
import { createGroupDisposer, type AssetBuildOptions, type AssetBuildResult, type AssetDescriptor } from '../core/types';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';

/** Lampione Doppio da Lungomare — Viale Ruggero di Lauria, Piazza Europa, Piazza Nettuno. */
export function buildLampioneLungomareDoppio(options: AssetBuildOptions = {}): AssetBuildResult {
  const M = getSharedAssetMaterials();
  const group = new THREE.Group();
  group.name = 'lamp_lungomare_doppio';

  addMesh(group, new THREE.CylinderGeometry(0.09, 0.15, 7.6, 8), M.modernPole, 0, 3.8, 0, true, true);
  addMesh(group, new THREE.BoxGeometry(2.6, 0.09, 0.11), M.modernPole, 0, 7.55, 0, false, true);
  for (const sx of [-1.25, 1.25]) {
    addMesh(group, new THREE.BoxGeometry(0.55, 0.08, 0.22), M.modernPole, sx, 7.60, 0, false, false);
    addMesh(group, new THREE.BoxGeometry(0.46, 0.05, 0.16), M.lampGlassLed, sx, 7.54, 0, false, false);
  }

  group.scale.setScalar(options.scale ?? 1.0);
  return { id: 'lampione_lungomare_doppio', category: 'lamps', group, dispose: createGroupDisposer(group) };
}

export const LAMPIONE_LUNGOMARE_DOPPIO_ASSET: AssetDescriptor = {
  id: 'lampione_lungomare_doppio',
  category: 'lamps',
  displayNameIt: 'Lampione Doppio Lungomare',
  sourceFile: 'src/assets/lamps/lampioneLungomareDoppio.lamp.ts',
  build: buildLampioneLungomareDoppio,
};
