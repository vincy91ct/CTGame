import * as THREE from 'three';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';
import { type AssetBuildOptions, type AssetDescriptor, createGroupDisposer } from '../core/types';

/** Capannone / edificio industriale (zona porto, stazione, depositi) */
export const edificioIndustrialeBuildingAsset: AssetDescriptor = {
  id: 'building_edificio_industriale',
  category: 'buildings',
  displayNameIt: 'Edificio Industriale / Magazzino',
  sourceFile: 'src/assets/buildings/edificioIndustriale.building.ts',
  build(options: AssetBuildOptions = {}) {
    const M = getSharedAssetMaterials();
    const g = new THREE.Group();
    g.name = 'building_edificio_industriale';

    const w = options.width ?? 22;
    const d = options.depth ?? 14;
    const h = options.height ?? 7.5;
    const cs = options.castShadow ?? true;
    const rs = options.receiveShadow ?? true;

    addMesh(g, new THREE.BoxGeometry(w, h, d), M.modernPlaster, 0, h * 0.5, 0, cs, rs);
    addMesh(g, new THREE.BoxGeometry(w + 0.3, 0.4, d + 0.3), M.modernPole, 0, h + 0.2, 0, cs, rs);

    // Sawtooth roof sheds + loading bay roll-up door
    if (options.lod !== 'low') {
      for (const sx of [-w * 0.28, 0, w * 0.28]) {
        addMesh(g, new THREE.BoxGeometry(w * 0.24, 1.1, d - 1.2), M.modernPole, sx, h + 0.9, 0, cs, rs);
      }
      addMesh(g, new THREE.BoxGeometry(4.2, 4.0, 0.22), M.castIron, 0, 2.0, d / 2 + 0.08, false, rs);
    }

    if (options.scale && options.scale !== 1) g.scale.setScalar(options.scale);
    return { id: this.id, category: this.category, group: g, dispose: createGroupDisposer(g) };
  },
};
