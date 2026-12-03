import * as THREE from 'three';
import { createGroupDisposer, type AssetBuildOptions, type AssetBuildResult, type AssetDescriptor } from '../core/types';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';

/** Torre Faro Stadio Angelo Massimino — proiettori ad alta potenza per partite notturne. */
export function buildFaroStadioTorre(options: AssetBuildOptions = {}): AssetBuildResult {
  const M = getSharedAssetMaterials();
  const group = new THREE.Group();
  group.name = 'lamp_faro_stadio_torre';

  addMesh(group, new THREE.CylinderGeometry(0.32, 0.55, 24.0, 8), M.modernPole, 0, 12.0, 0, true, true);
  addMesh(group, new THREE.BoxGeometry(4.8, 2.2, 0.45), M.castIron, 0, 24.4, 0.3, false, false);
  addMesh(group, new THREE.BoxGeometry(4.4, 1.8, 0.12), M.lampGlassLed, 0, 24.4, 0.56, false, false);

  group.scale.setScalar(options.scale ?? 1.0);
  return { id: 'faro_stadio_torre', category: 'lamps', group, dispose: createGroupDisposer(group) };
}

export const FARO_STADIO_TORRE_ASSET: AssetDescriptor = {
  id: 'faro_stadio_torre',
  category: 'lamps',
  displayNameIt: 'Torre Faro Stadio',
  sourceFile: 'src/assets/lamps/faroStadioTorre.lamp.ts',
  build: buildFaroStadioTorre,
};
