import * as THREE from 'three';
import { createGroupDisposer, type AssetBuildOptions, type AssetBuildResult, type AssetDescriptor } from '../core/types';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';

/**
 * Arancio Amaro Siciliano (Citrus aurantium) — alberatura storica dei viali catanesi con frutti.
 */
export function buildArancioAmaro(options: AssetBuildOptions = {}): AssetBuildResult {
  const scale = options.scale ?? 1.0;
  const cast = options.castShadow ?? true;
  const recv = options.receiveShadow ?? true;
  const M = getSharedAssetMaterials();

  const group = new THREE.Group();
  group.name = 'tree_arancio_amaro';

  addMesh(group, new THREE.CylinderGeometry(0.11, 0.16, 2.0, 7), M.barkDark, 0, 1.0, 0, cast, recv);
  const crown = addMesh(group, new THREE.SphereGeometry(1.22, 10, 8), M.foliageCitrus, 0, 2.75, 0, cast, recv);
  crown.scale.set(1.06, 0.94, 1.06);

  if (options.lod !== 'low') {
    const offsets: [number, number, number][] = [
      [0.85, 2.6, 0.55],
      [-0.78, 2.95, 0.48],
      [0.45, 3.35, -0.72],
      [-0.62, 2.4, -0.75],
      [0.12, 2.25, 1.02],
      [-0.95, 2.8, -0.2],
    ];
    for (let i = 0; i < offsets.length; i++) {
      const [fx, fy, fz] = offsets[i];
      addMesh(group, new THREE.SphereGeometry(0.095, 6, 5), M.citrusFruit, fx, fy, fz, false, false);
    }
  }

  group.scale.setScalar(scale);
  return { id: 'arancio_amaro', category: 'trees', group, dispose: createGroupDisposer(group) };
}

export const ARANCIO_AMARO_ASSET: AssetDescriptor = {
  id: 'arancio_amaro',
  category: 'trees',
  displayNameIt: 'Arancio Amaro Siciliano',
  sourceFile: 'src/assets/trees/arancioAmaro.tree.ts',
  build: buildArancioAmaro,
};
