import * as THREE from 'three';
import { createGroupDisposer, type AssetBuildOptions, type AssetBuildResult, type AssetDescriptor } from '../core/types';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';

/** Aiuola Fiorita ornamentale con cordolo in pietra lavica (Villa Bellini, Piazza Europa, piazze). */
export function buildAiuolaFiorita(options: AssetBuildOptions = {}): AssetBuildResult {
  const w = options.width ?? 2.2;
  const d = options.depth ?? 1.4;
  const M = getSharedAssetMaterials();
  const group = new THREE.Group();
  group.name = 'plant_aiuola_fiorita';

  addMesh(group, new THREE.BoxGeometry(w, 0.24, d), M.lavaStone, 0, 0.12, 0, false, true);
  addMesh(group, new THREE.BoxGeometry(w - 0.18, 0.28, d - 0.18), M.foliageHedge, 0, 0.24, 0, false, true);

  const flowerMats = [M.blossomPink, M.blossomWhite, M.blossomMagenta];
  for (let i = 0; i < 6; i++) {
    const fx = ((i % 3) - 1) * (w * 0.28);
    const fz = (i < 3 ? -1 : 1) * (d * 0.2);
    addMesh(group, new THREE.SphereGeometry(0.16, 6, 5), flowerMats[i % flowerMats.length], fx, 0.44, fz, false, false);
  }

  group.scale.setScalar(options.scale ?? 1.0);
  return { id: 'aiuola_fiorita', category: 'plants', group, dispose: createGroupDisposer(group) };
}

export const AIUOLA_FIORITA_ASSET: AssetDescriptor = {
  id: 'aiuola_fiorita',
  category: 'plants',
  displayNameIt: 'Aiuola Fiorita',
  sourceFile: 'src/assets/plants/aiuolaFiorita.plant.ts',
  build: buildAiuolaFiorita,
};
