import * as THREE from 'three';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';
import { type AssetBuildOptions, type AssetDescriptor, createGroupDisposer } from '../core/types';

/** Pavimentazione geometrica di piazza monumentale (basolato lavico + cornici calcaree bianche) */
export const piazzaBasolatoStreetAsset: AssetDescriptor = {
  id: 'street_piazza_basolato',
  category: 'streets',
  displayNameIt: 'Pavimentazione Piazza in Basolato',
  sourceFile: 'src/assets/streets/piazzaBasolato.street.ts',
  build(options: AssetBuildOptions = {}) {
    const M = getSharedAssetMaterials();
    const g = new THREE.Group();
    g.name = 'street_piazza_basolato';

    const width = options.width ?? 24;
    const depth = options.depth ?? 24;
    const rs = options.receiveShadow ?? true;

    addMesh(g, new THREE.BoxGeometry(width, 0.16, depth), M.lavaStone, 0, 0.08, 0, false, rs);
    // Ornamental white limestone geometric inlay bands
    addMesh(g, new THREE.BoxGeometry(width - 2, 0.02, 0.45), M.limestone, 0, 0.165, 0, false, rs);
    addMesh(g, new THREE.BoxGeometry(0.45, 0.02, depth - 2), M.limestone, 0, 0.165, 0, false, rs);

    if (options.scale && options.scale !== 1) g.scale.setScalar(options.scale);
    return { id: this.id, category: this.category, group: g, dispose: createGroupDisposer(g) };
  },
};
