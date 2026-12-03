import * as THREE from 'three';
import { createGroupDisposer, type AssetBuildOptions, type AssetBuildResult, type AssetDescriptor } from '../core/types';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';

/**
 * Pino Marittimo Mediterraneo (Pinus pinea) — tipico di Piazza Duomo, Villa Bellini e Giardino Pacini.
 * Modifica questo file per cambiare altezza tronco, inclinazione o chioma ad ombrello dei pini.
 */
export function buildPinoMarittimo(options: AssetBuildOptions = {}): AssetBuildResult {
  const scale = options.scale ?? 1.0;
  const cast = options.castShadow ?? true;
  const recv = options.receiveShadow ?? true;
  const seg = options.lod === 'low' ? 6 : 10;
  const M = getSharedAssetMaterials();

  const group = new THREE.Group();
  group.name = 'tree_pino_marittimo';

  // Tronco slanciato con leggera curvatura mediterranea
  const trunk = addMesh(group, new THREE.CylinderGeometry(0.24, 0.38, 6.4, seg), M.barkDark, 0, 3.2, 0, cast, recv);
  trunk.rotation.z = 0.04;

  // Chioma ad ombrello a 3 livelli
  const mainCrown = addMesh(group, new THREE.SphereGeometry(2.85, seg + 2, 7), M.foliagePine, 0.15, 7.1, 0, cast, recv);
  mainCrown.scale.set(1.25, 0.44, 1.15);

  const upperCrown = addMesh(group, new THREE.SphereGeometry(2.15, seg, 6), M.foliagePine, -0.35, 7.8, 0.25, cast, recv);
  upperCrown.scale.set(1.18, 0.42, 1.08);

  if (options.lod !== 'low') {
    const sideCrown = addMesh(group, new THREE.SphereGeometry(1.7, 8, 6), M.foliagePine, 1.15, 6.5, -0.45, cast, recv);
    sideCrown.scale.set(1.15, 0.4, 1.1);
  }

  group.scale.setScalar(scale);
  return { id: 'pino_marittimo', category: 'trees', group, dispose: createGroupDisposer(group) };
}

export const PINO_MARITTIMO_ASSET: AssetDescriptor = {
  id: 'pino_marittimo',
  category: 'trees',
  displayNameIt: 'Pino Marittimo (Pinus pinea)',
  sourceFile: 'src/assets/trees/pinoMarittimo.tree.ts',
  build: buildPinoMarittimo,
};
