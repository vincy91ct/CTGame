import * as THREE from 'three';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';
import { type AssetBuildOptions, type AssetDescriptor, createGroupDisposer } from '../core/types';

/** Palo segnaletica stradale urbana con cartello circolare */
export const segnaleticaStradaleStreetAsset: AssetDescriptor = {
  id: 'street_segnaletica_stradale',
  category: 'streets',
  displayNameIt: 'Segnaletica Stradale Urbana',
  sourceFile: 'src/assets/streets/segnaleticaStradale.street.ts',
  build(options: AssetBuildOptions = {}) {
    const M = getSharedAssetMaterials();
    const g = new THREE.Group();
    g.name = 'street_segnaletica_stradale';

    const cs = options.castShadow ?? true;
    const rs = options.receiveShadow ?? true;
    const seg = options.lod === 'low' ? 6 : 10;

    addMesh(g, new THREE.CylinderGeometry(0.036, 0.04, 2.75, seg), M.modernPole, 0, 1.375, 0, cs, rs);
    const signBoard = addMesh(g, new THREE.CylinderGeometry(0.34, 0.34, 0.04, seg + 4), M.roadMarkingWhite, 0, 2.55, 0.04, cs, rs);
    signBoard.rotation.x = Math.PI * 0.5;

    if (options.scale && options.scale !== 1) g.scale.setScalar(options.scale);
    return { id: this.id, category: this.category, group: g, dispose: createGroupDisposer(g) };
  },
};
