import * as THREE from 'three';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';
import { type AssetBuildOptions, type AssetDescriptor, createGroupDisposer } from '../core/types';

/** Segmento carreggiata Lungomare di Catania con passeggiata e parapetto vista mare */
export const lungomareCarreggiataStreetAsset: AssetDescriptor = {
  id: 'street_lungomare_carreggiata',
  category: 'streets',
  displayNameIt: 'Carreggiata e Passeggiata Lungomare',
  sourceFile: 'src/assets/streets/lungomareCarreggiata.street.ts',
  build(options: AssetBuildOptions = {}) {
    const M = getSharedAssetMaterials();
    const g = new THREE.Group();
    g.name = 'street_lungomare_carreggiata';

    const width = options.width ?? 14;
    const length = options.length ?? 22;
    const cs = options.castShadow ?? true;
    const rs = options.receiveShadow ?? true;

    // Roadway
    addMesh(g, new THREE.BoxGeometry(width - 4.2, 0.12, length), M.asphalt, -2.1, 0.06, 0, false, rs);
    // Seafront promenade sidewalk
    addMesh(g, new THREE.BoxGeometry(4.2, 0.26, length), M.sidewalkLava, width / 2 - 2.1, 0.13, 0, false, rs);
    // Lava stone sea wall parapet
    addMesh(g, new THREE.BoxGeometry(0.42, 0.92, length), M.lavaStone, width / 2 - 0.21, 0.68, 0, cs, rs);
    addMesh(g, new THREE.BoxGeometry(0.50, 0.10, length), M.limestone, width / 2 - 0.21, 1.16, 0, cs, rs);

    if (options.scale && options.scale !== 1) g.scale.setScalar(options.scale);
    return { id: this.id, category: this.category, group: g, dispose: createGroupDisposer(g) };
  },
};
