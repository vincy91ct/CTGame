import * as THREE from 'three';
import { createGroupDisposer, type AssetBuildOptions, type AssetBuildResult, type AssetDescriptor } from '../core/types';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';

/** Lampione Stradale Moderno LED a braccio singolo (Corso Italia, Circonvallazione, quartieri). */
export function buildLampioneStradaleLed(options: AssetBuildOptions = {}): AssetBuildResult {
  const M = getSharedAssetMaterials();
  const group = new THREE.Group();
  group.name = 'lamp_stradale_led';

  addMesh(group, new THREE.CylinderGeometry(0.08, 0.14, 7.2, 8), M.modernPole, 0, 3.6, 0, true, true);
  const arm = addMesh(group, new THREE.BoxGeometry(1.5, 0.08, 0.10), M.modernPole, 0.72, 7.12, 0, false, true);
  arm.rotation.z = 0.08;
  addMesh(group, new THREE.BoxGeometry(0.62, 0.08, 0.24), M.modernPole, 1.48, 7.20, 0, false, false);
  addMesh(group, new THREE.BoxGeometry(0.52, 0.05, 0.18), M.lampGlassLed, 1.48, 7.14, 0, false, false);

  group.scale.setScalar(options.scale ?? 1.0);
  return { id: 'lampione_stradale_led', category: 'lamps', group, dispose: createGroupDisposer(group) };
}

export const LAMPIONE_STRADALE_LED_ASSET: AssetDescriptor = {
  id: 'lampione_stradale_led',
  category: 'lamps',
  displayNameIt: 'Lampione Stradale LED',
  sourceFile: 'src/assets/lamps/lampioneStradaleLed.lamp.ts',
  build: buildLampioneStradaleLed,
};
