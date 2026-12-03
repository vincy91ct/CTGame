import * as THREE from 'three';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';
import { type AssetBuildOptions, type AssetDescriptor, createGroupDisposer } from '../core/types';

/** Rotonda stradale urbana con aiuola centrale e bordo in pietra lavica */
export const rotondaIncrocioStreetAsset: AssetDescriptor = {
  id: 'street_rotonda_incrocio',
  category: 'streets',
  displayNameIt: 'Rotonda / Incrocio Stradale',
  sourceFile: 'src/assets/streets/rotondaIncrocio.street.ts',
  build(options: AssetBuildOptions = {}) {
    const M = getSharedAssetMaterials();
    const g = new THREE.Group();
    g.name = 'street_rotonda_incrocio';

    const radius = (options.width ?? 18) * 0.5;
    const seg = options.lod === 'low' ? 12 : 24;
    const rs = options.receiveShadow ?? true;

    // Circular asphalt apron
    addMesh(g, new THREE.CylinderGeometry(radius, radius, 0.12, seg), M.asphalt, 0, 0.06, 0, false, rs);
    // Central island curb + greenery
    const innerR = radius * 0.42;
    addMesh(g, new THREE.CylinderGeometry(innerR, innerR + 0.18, 0.34, seg), M.limestone, 0, 0.17, 0, false, rs);
    addMesh(g, new THREE.CylinderGeometry(innerR - 0.25, innerR - 0.2, 0.18, seg), M.foliageHedge, 0, 0.38, 0, false, rs);

    if (options.scale && options.scale !== 1) g.scale.setScalar(options.scale);
    return { id: this.id, category: this.category, group: g, dispose: createGroupDisposer(g) };
  },
};
