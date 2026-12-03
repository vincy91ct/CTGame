import * as THREE from 'three';
import { createGroupDisposer, type AssetBuildOptions, type AssetBuildResult, type AssetDescriptor } from '../core/types';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';

/** Lanterna a Muro Storica in ferro battuto (facciate barocche di Via Crociferi e centro storico). */
export function buildLanternaMuroStorico(options: AssetBuildOptions = {}): AssetBuildResult {
  const M = getSharedAssetMaterials();
  const group = new THREE.Group();
  group.name = 'lamp_lanterna_muro_storico';

  addMesh(group, new THREE.BoxGeometry(0.10, 0.36, 0.06), M.castIron, 0, 0, 0, false, true);
  addMesh(group, new THREE.BoxGeometry(0.06, 0.06, 0.52), M.castIron, 0, 0.08, 0.26, false, true);
  addMesh(group, new THREE.CylinderGeometry(0.12, 0.08, 0.30, 6), M.lampGlassWarm, 0, -0.05, 0.48, false, false);
  addMesh(group, new THREE.ConeGeometry(0.16, 0.14, 6), M.castIron, 0, 0.16, 0.48, false, false);

  group.scale.setScalar(options.scale ?? 1.0);
  return { id: 'lanterna_muro_storico', category: 'lamps', group, dispose: createGroupDisposer(group) };
}

export const LANTERNA_MURO_STORICO_ASSET: AssetDescriptor = {
  id: 'lanterna_muro_storico',
  category: 'lamps',
  displayNameIt: 'Lanterna a Muro Storica',
  sourceFile: 'src/assets/lamps/lanternaMuroStorico.lamp.ts',
  build: buildLanternaMuroStorico,
};
