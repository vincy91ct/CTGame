import * as THREE from 'three';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';
import { type AssetBuildOptions, type AssetDescriptor, createGroupDisposer } from '../core/types';

/** Marciapiede catanese rialzato in pietra lavica con cordolo sagomato */
export const marciapiedeLavicoStreetAsset: AssetDescriptor = {
  id: 'street_marciapiede_lavico',
  category: 'streets',
  displayNameIt: 'Marciapiede Lavico Catanese',
  sourceFile: 'src/assets/streets/marciapiedeLavico.street.ts',
  build(options: AssetBuildOptions = {}) {
    const M = getSharedAssetMaterials();
    const g = new THREE.Group();
    g.name = 'street_marciapiede_lavico';

    const width = options.width ?? 3.2;
    const length = options.length ?? 20;
    const cs = options.castShadow ?? false;
    const rs = options.receiveShadow ?? true;

    addMesh(g, new THREE.BoxGeometry(width, 0.24, length), M.sidewalkLava, 0, 0.12, 0, cs, rs);
    addMesh(g, new THREE.BoxGeometry(0.28, 0.26, length), M.lavaStone, width / 2 - 0.14, 0.13, 0, cs, rs);

    if (options.scale && options.scale !== 1) g.scale.setScalar(options.scale);
    return { id: this.id, category: this.category, group: g, dispose: createGroupDisposer(g) };
  },
};
