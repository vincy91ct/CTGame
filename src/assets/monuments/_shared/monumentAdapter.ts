import * as THREE from 'three';
import { STRUCTURE_BY_ID, type StandaloneStructureSpec } from '../../../world/cataniaRegistry';
import { addMesh, getSharedAssetMaterials } from '../../core/sharedMaterials';
import {
  type AssetBuildOptions,
  type AssetBuildResult,
  type AssetDescriptor,
  createGroupDisposer,
} from '../../core/types';

export type MonumentArchetype =
  | 'baroque_church'
  | 'fountain'
  | 'baroque_palace'
  | 'triumphal_arch'
  | 'amphitheater'
  | 'castle'
  | 'theater'
  | 'stadium'
  | 'station'
  | 'industrial_heritage'
  | 'coastal_tower';

export interface MonumentAssetConfig {
  readonly id: string;
  readonly registryStructureId: string;
  readonly displayNameIt: string;
  readonly sourceFile: string;
  /** Primary world builder module containing the full hero geometry */
  readonly worldBuilderModule: string;
  readonly archetype: MonumentArchetype;
  readonly defaultDims: { width: number; height: number; depth: number };
}

export interface MonumentAssetDescriptor extends AssetDescriptor {
  readonly registryStructureId: string;
  readonly worldBuilderModule: string;
  readonly archetype: MonumentArchetype;
  readonly registrySpec: StandaloneStructureSpec | undefined;
}

/**
 * Shared adapter linking each dedicated 1-monument-1-file descriptor to its
 * georeferenced `cataniaRegistry.ts` entry and world builder module, while also
 * providing an instant standalone Three.js build() for inspection, LOD fallback,
 * or asset-viewer spawning.
 */
export function createMonumentAssetDescriptor(
  config: MonumentAssetConfig,
): MonumentAssetDescriptor {
  const registrySpec = STRUCTURE_BY_ID[config.registryStructureId];

  return {
    id: config.id,
    category: 'monuments',
    displayNameIt: config.displayNameIt,
    sourceFile: config.sourceFile,
    registryStructureId: config.registryStructureId,
    worldBuilderModule: config.worldBuilderModule,
    archetype: config.archetype,
    registrySpec,
    build(options: AssetBuildOptions = {}): AssetBuildResult {
      const M = getSharedAssetMaterials();
      const g = new THREE.Group();
      g.name = config.id;

      const w = options.width ?? config.defaultDims.width;
      const h = options.height ?? config.defaultDims.height;
      const d = options.depth ?? config.defaultDims.depth;
      const cs = options.castShadow ?? true;
      const rs = options.receiveShadow ?? true;
      const seg = options.lod === 'low' ? 10 : 18;

      switch (config.archetype) {
        case 'baroque_church':
          addMesh(g, new THREE.BoxGeometry(w, h * 0.72, d), M.baroquePlaster, 0, h * 0.36, 0, cs, rs);
          addMesh(g, new THREE.BoxGeometry(w * 0.92, h * 0.92, 1.4), M.limestone, 0, h * 0.46, d * 0.5, cs, rs);
          addMesh(g, new THREE.CylinderGeometry(w * 0.22, w * 0.24, h * 0.28, seg), M.limestone, 0, h * 0.80, -d * 0.12, cs, rs);
          addMesh(g, new THREE.SphereGeometry(w * 0.22, seg, Math.max(6, seg >> 1), 0, Math.PI * 2, 0, Math.PI * 0.5), M.roofTile, 0, h * 0.94, -d * 0.12, cs, rs);
          break;
        case 'fountain':
          addMesh(g, new THREE.CylinderGeometry(w * 0.5, w * 0.56, 0.7, seg), M.limestone, 0, 0.35, 0, cs, rs);
          addMesh(g, new THREE.BoxGeometry(w * 0.28, h * 0.42, d * 0.28), M.limestone, 0, 0.7 + h * 0.21, 0, cs, rs);
          addMesh(g, new THREE.ConeGeometry(w * 0.10, h * 0.5, 4), M.lavaStone, 0, 0.7 + h * 0.65, 0, cs, rs);
          break;
        case 'triumphal_arch':
          addMesh(g, new THREE.BoxGeometry(w * 0.28, h * 0.82, d), M.lavaStone, -w * 0.36, h * 0.41, 0, cs, rs);
          addMesh(g, new THREE.BoxGeometry(w * 0.28, h * 0.82, d), M.lavaStone, w * 0.36, h * 0.41, 0, cs, rs);
          addMesh(g, new THREE.BoxGeometry(w, h * 0.28, d * 1.05), M.limestone, 0, h * 0.88, 0, cs, rs);
          break;
        case 'amphitheater':
          addMesh(g, new THREE.CylinderGeometry(w * 0.5, w * 0.54, h, seg, 1, true), M.lavaStone, 0, h * 0.5, 0, cs, rs);
          addMesh(g, new THREE.CylinderGeometry(w * 0.34, w * 0.34, 0.3, seg), M.limestone, 0, 0.15, 0, false, rs);
          break;
        case 'castle':
          addMesh(g, new THREE.BoxGeometry(w, h, d), M.lavaStone, 0, h * 0.5, 0, cs, rs);
          for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            addMesh(g, new THREE.CylinderGeometry(w * 0.12, w * 0.13, h * 1.18, seg), M.lavaStone, sx * w * 0.48, h * 0.59, sz * d * 0.48, cs, rs);
          }
          break;
        case 'theater':
          addMesh(g, new THREE.BoxGeometry(w, h, d), M.limestone, 0, h * 0.5, 0, cs, rs);
          addMesh(g, new THREE.BoxGeometry(w * 0.96, 1.0, d * 0.96), M.baroquePlaster, 0, h + 0.5, 0, cs, rs);
          break;
        case 'stadium':
          addMesh(g, new THREE.CylinderGeometry(w * 0.5, w * 0.46, h, seg, 1, true), M.modernPlaster, 0, h * 0.5, 0, cs, rs);
          addMesh(g, new THREE.BoxGeometry(w * 0.65, 0.2, d * 0.65), M.foliageHedge, 0, 0.1, 0, false, rs);
          break;
        case 'station':
          addMesh(g, new THREE.BoxGeometry(w, h * 0.78, d), M.umbertinoPlaster, 0, h * 0.39, 0, cs, rs);
          addMesh(g, new THREE.BoxGeometry(w * 0.32, h, d * 1.08), M.limestone, 0, h * 0.5, 0, cs, rs);
          break;
        case 'industrial_heritage':
          addMesh(g, new THREE.BoxGeometry(w, h * 0.55, d), M.terracotta, 0, h * 0.275, 0, cs, rs);
          addMesh(g, new THREE.CylinderGeometry(1.1, 1.8, h * 1.15, seg), M.terracotta, w * 0.3, h * 0.575, 0, cs, rs);
          break;
        case 'coastal_tower':
          addMesh(g, new THREE.CylinderGeometry(w * 0.46, w * 0.52, h, seg), M.lavaStone, 0, h * 0.5, 0, cs, rs);
          addMesh(g, new THREE.CylinderGeometry(w * 0.52, w * 0.48, 0.9, seg), M.limestone, 0, h + 0.45, 0, cs, rs);
          break;
        case 'baroque_palace':
        default:
          addMesh(g, new THREE.BoxGeometry(w, h * 0.26, d), M.lavaStone, 0, h * 0.13, 0, cs, rs);
          addMesh(g, new THREE.BoxGeometry(w, h * 0.74, d), M.baroquePlaster, 0, h * 0.63, 0, cs, rs);
          addMesh(g, new THREE.BoxGeometry(w + 0.6, 0.6, d + 0.6), M.limestone, 0, h + 0.2, 0, cs, rs);
          break;
      }

      if (options.scale && options.scale !== 1) g.scale.setScalar(options.scale);
      return { id: this.id, category: this.category, group: g, dispose: createGroupDisposer(g) };
    },
  };
}
