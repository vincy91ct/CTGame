import * as THREE from 'three';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';
import { type AssetBuildOptions, type AssetDescriptor, createGroupDisposer } from '../core/types';

/** Segmento di basolato lavico storico stile Via Etnea con cordoli in pietra chiara */
export const viaEtneaBasolatoStreetAsset: AssetDescriptor = {
  id: 'street_via_etnea_basolato',
  category: 'streets',
  displayNameIt: 'Basolato Lavico Via Etnea',
  sourceFile: 'src/assets/streets/viaEtneaBasolato.street.ts',
  build(options: AssetBuildOptions = {}) {
    const M = getSharedAssetMaterials();
    const g = new THREE.Group();
    g.name = 'street_via_etnea_basolato';

    const width = options.width ?? 12;
    const length = options.length ?? 20;
    const rs = options.receiveShadow ?? true;

    // Main lava paving slab
    addMesh(g, new THREE.BoxGeometry(width, 0.14, length), M.lavaStone, 0, 0.07, 0, false, rs);
    // Flanking limestone curb strips
    addMesh(g, new THREE.BoxGeometry(0.45, 0.18, length), M.limestone, -width / 2 + 0.22, 0.09, 0, false, rs);
    addMesh(g, new THREE.BoxGeometry(0.45, 0.18, length), M.limestone, width / 2 - 0.22, 0.09, 0, false, rs);

    if (options.scale && options.scale !== 1) g.scale.setScalar(options.scale);
    return { id: this.id, category: this.category, group: g, dispose: createGroupDisposer(g) };
  },
};
