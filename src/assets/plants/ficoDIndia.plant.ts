import * as THREE from 'three';
import { createGroupDisposer, type AssetBuildOptions, type AssetBuildResult, type AssetDescriptor } from '../core/types';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';

/** Fico d'India Siciliano (Opuntia ficus-indica) — tipico della scogliera lavica di Ognina e Li Cuti. */
export function buildFicoDIndia(options: AssetBuildOptions = {}): AssetBuildResult {
  const M = getSharedAssetMaterials();
  const group = new THREE.Group();
  group.name = 'plant_fico_d_india';

  const pads: [number, number, number, number, number][] = [
    [0, 0.42, 0, 0, 0],
    [0.32, 0.98, 0.08, 0.25, -0.3],
    [-0.3, 0.94, -0.05, -0.2, 0.28],
    [0.52, 1.48, 0.14, 0.12, -0.18],
    [-0.12, 1.45, -0.12, -0.15, 0.12],
  ];
  for (const [px, py, pz, ry, rz] of pads) {
    const pad = addMesh(group, new THREE.CylinderGeometry(0.28, 0.24, 0.12, 8), M.foliageCactus, px, py, pz, options.castShadow ?? true, true);
    pad.rotation.set(Math.PI * 0.5, ry, rz);
    pad.scale.set(1.0, 1.0, 1.38);
  }
  addMesh(group, new THREE.SphereGeometry(0.075, 6, 5), M.citrusFruit, 0.55, 1.85, 0.14, false, false);
  addMesh(group, new THREE.SphereGeometry(0.075, 6, 5), M.citrusFruit, -0.15, 1.82, -0.12, false, false);

  group.scale.setScalar(options.scale ?? 1.0);
  return { id: 'fico_d_india', category: 'plants', group, dispose: createGroupDisposer(group) };
}

export const FICO_D_INDIA_ASSET: AssetDescriptor = {
  id: 'fico_d_india',
  category: 'plants',
  displayNameIt: "Fico d'India",
  sourceFile: 'src/assets/plants/ficoDIndia.plant.ts',
  build: buildFicoDIndia,
};
