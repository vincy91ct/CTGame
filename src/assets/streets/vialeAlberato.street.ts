import * as THREE from 'three';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';
import { type AssetBuildOptions, type AssetDescriptor, createGroupDisposer } from '../core/types';

/** Viale alberato a doppia carreggiata con spartitraffico verde centrale (Corso Italia / Viale Regina Margherita) */
export const vialeAlberatoStreetAsset: AssetDescriptor = {
  id: 'street_viale_alberato',
  category: 'streets',
  displayNameIt: 'Viale Alberato a Doppia Carreggiata',
  sourceFile: 'src/assets/streets/vialeAlberato.street.ts',
  build(options: AssetBuildOptions = {}) {
    const M = getSharedAssetMaterials();
    const g = new THREE.Group();
    g.name = 'street_viale_alberato';

    const width = options.width ?? 18;
    const length = options.length ?? 24;
    const rs = options.receiveShadow ?? true;

    // Dual carriageway asphalt
    addMesh(g, new THREE.BoxGeometry(width, 0.12, length), M.asphalt, 0, 0.06, 0, false, rs);
    // Central raised median curb + planted greenery strip
    addMesh(g, new THREE.BoxGeometry(2.6, 0.24, length), M.limestone, 0, 0.12, 0, false, rs);
    addMesh(g, new THREE.BoxGeometry(2.0, 0.16, length - 0.8), M.foliageHedge, 0, 0.26, 0, false, rs);

    if (options.scale && options.scale !== 1) g.scale.setScalar(options.scale);
    return { id: this.id, category: this.category, group: g, dispose: createGroupDisposer(g) };
  },
};
