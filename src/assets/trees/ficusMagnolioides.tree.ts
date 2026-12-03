import * as THREE from 'three';
import { createGroupDisposer, type AssetBuildOptions, type AssetBuildResult, type AssetDescriptor } from '../core/types';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';

/** Ficus Magnolioides monumentale (Villa Bellini, Piazza Verga, Corso Italia) con radici aeree. */
export function buildFicusMagnolioides(options: AssetBuildOptions = {}): AssetBuildResult {
  const scale = options.scale ?? 1.0;
  const cast = options.castShadow ?? true;
  const recv = options.receiveShadow ?? true;
  const M = getSharedAssetMaterials();

  const group = new THREE.Group();
  group.name = 'tree_ficus_magnolioides';

  addMesh(group, new THREE.CylinderGeometry(0.45, 0.72, 3.6, 10), M.barkDark, 0, 1.8, 0, cast, recv);
  // Radici aeree tipiche del Ficus siciliano
  if (options.lod !== 'low') {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const root = addMesh(
        group,
        new THREE.CylinderGeometry(0.08, 0.16, 2.8, 6),
        M.barkDark,
        Math.cos(a) * 0.78,
        1.35,
        Math.sin(a) * 0.78,
        cast,
        recv,
      );
      root.rotation.z = -Math.cos(a) * 0.22;
      root.rotation.x = Math.sin(a) * 0.22;
    }
  }
  const crown = addMesh(group, new THREE.SphereGeometry(3.4, 12, 8), M.foliageHolm, 0, 5.2, 0, cast, recv);
  crown.scale.set(1.25, 0.72, 1.2);
  addMesh(group, new THREE.SphereGeometry(2.1, 8, 6), M.foliageHolm, 1.75, 4.4, 0.9, cast, recv);
  addMesh(group, new THREE.SphereGeometry(2.0, 8, 6), M.foliageHolm, -1.65, 4.6, -0.8, cast, recv);

  group.scale.setScalar(scale);
  return { id: 'ficus_magnolioides', category: 'trees', group, dispose: createGroupDisposer(group) };
}

export const FICUS_MAGNOLIOIDES_ASSET: AssetDescriptor = {
  id: 'ficus_magnolioides',
  category: 'trees',
  displayNameIt: 'Ficus Magnolioides Monumentale',
  sourceFile: 'src/assets/trees/ficusMagnolioides.tree.ts',
  build: buildFicusMagnolioides,
};
