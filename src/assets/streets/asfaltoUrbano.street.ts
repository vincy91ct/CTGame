import * as THREE from 'three';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';
import { type AssetBuildOptions, type AssetDescriptor, createGroupDisposer } from '../core/types';

/** Carreggiata asfaltata urbana a doppia corsia con linea tratteggiata centrale */
export const asfaltoUrbanoStreetAsset: AssetDescriptor = {
  id: 'street_asfalto_urbano',
  category: 'streets',
  displayNameIt: 'Carreggiata Asfalto Urbano',
  sourceFile: 'src/assets/streets/asfaltoUrbano.street.ts',
  build(options: AssetBuildOptions = {}) {
    const M = getSharedAssetMaterials();
    const g = new THREE.Group();
    g.name = 'street_asfalto_urbano';

    const width = options.width ?? 10;
    const length = options.length ?? 20;
    const rs = options.receiveShadow ?? true;

    addMesh(g, new THREE.BoxGeometry(width, 0.12, length), M.asphalt, 0, 0.06, 0, false, rs);
    // Side white edge lines
    addMesh(g, new THREE.BoxGeometry(0.14, 0.015, length), M.roadMarkingWhite, -width / 2 + 0.35, 0.125, 0, false, rs);
    addMesh(g, new THREE.BoxGeometry(0.14, 0.015, length), M.roadMarkingWhite, width / 2 - 0.35, 0.125, 0, false, rs);

    // Dashed centerline
    if (options.lod !== 'low') {
      const dashCount = Math.max(1, Math.floor(length / 5));
      for (let i = 0; i < dashCount; i++) {
        const z = -length / 2 + 2.5 + i * 5;
        addMesh(g, new THREE.BoxGeometry(0.14, 0.015, 2.4), M.roadMarkingWhite, 0, 0.125, z, false, rs);
      }
    }

    if (options.scale && options.scale !== 1) g.scale.setScalar(options.scale);
    return { id: this.id, category: this.category, group: g, dispose: createGroupDisposer(g) };
  },
};
