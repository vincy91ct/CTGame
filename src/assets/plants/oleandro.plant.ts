import * as THREE from 'three';
import { createGroupDisposer, type AssetBuildOptions, type AssetBuildResult, type AssetDescriptor } from '../core/types';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';

/** Oleandro Fiorito Siciliano (Nerium oleander) — cespuglio con fiori rosa o bianchi. */
export function buildOleandro(options: AssetBuildOptions = {}): AssetBuildResult {
  const scale = options.scale ?? 1.0;
  const M = getSharedAssetMaterials();
  const blossomMat = (options.variant ?? 0) % 2 === 0 ? M.blossomPink : M.blossomWhite;
  const group = new THREE.Group();
  group.name = 'plant_oleandro';

  const body = addMesh(group, new THREE.SphereGeometry(0.95, 9, 7), M.foliageHedge, 0, 0.72, 0, options.castShadow ?? true, true);
  body.scale.set(1.15, 0.85, 1.08);
  const blooms: [number, number, number][] = [
    [0.52, 1.15, 0.35],
    [-0.48, 1.25, -0.22],
    [0.12, 1.38, -0.45],
    [-0.25, 0.95, 0.68],
  ];
  for (const [bx, by, bz] of blooms) {
    addMesh(group, new THREE.SphereGeometry(0.18, 6, 5), blossomMat, bx, by, bz, false, false);
  }

  group.scale.setScalar(scale);
  return { id: 'oleandro', category: 'plants', group, dispose: createGroupDisposer(group) };
}

export const OLEANDRO_ASSET: AssetDescriptor = {
  id: 'oleandro',
  category: 'plants',
  displayNameIt: 'Oleandro Fiorito',
  sourceFile: 'src/assets/plants/oleandro.plant.ts',
  build: buildOleandro,
};
