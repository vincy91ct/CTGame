import * as THREE from 'three';
import { createGroupDisposer, type AssetBuildOptions, type AssetBuildResult, type AssetDescriptor } from '../core/types';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';

/** Siepe di Bosso sagomata (Villa Bellini, Piazza Roma, aiuole storiche). */
export function buildSiepeBosso(options: AssetBuildOptions = {}): AssetBuildResult {
  const w = options.width ?? 2.4;
  const h = options.height ?? 0.95;
  const d = options.depth ?? 0.72;
  const M = getSharedAssetMaterials();
  const group = new THREE.Group();
  group.name = 'plant_siepe_bosso';

  addMesh(group, new THREE.BoxGeometry(w, h, d), M.foliageHedge, 0, h * 0.5, 0, options.castShadow ?? true, true);
  addMesh(group, new THREE.BoxGeometry(w + 0.08, 0.12, d + 0.08), M.foliageHedge, 0, h - 0.04, 0, false, true);

  group.scale.setScalar(options.scale ?? 1.0);
  return { id: 'siepe_bosso', category: 'plants', group, dispose: createGroupDisposer(group) };
}

export const SIEPE_BOSSO_ASSET: AssetDescriptor = {
  id: 'siepe_bosso',
  category: 'plants',
  displayNameIt: 'Siepe di Bosso',
  sourceFile: 'src/assets/plants/siepeBosso.plant.ts',
  build: buildSiepeBosso,
};
