import * as THREE from 'three';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';
import { type AssetBuildOptions, type AssetDescriptor, createGroupDisposer } from '../core/types';

/** Tipico chiosco catanese da piazza (seltz limone e sale, stile Liberty/ghisa) */
export const chioscoCataneseBuildingAsset: AssetDescriptor = {
  id: 'building_chiosco_catanese',
  category: 'buildings',
  displayNameIt: 'Chiosco Catanese di Piazza',
  sourceFile: 'src/assets/buildings/chioscoCatanese.building.ts',
  build(options: AssetBuildOptions = {}) {
    const M = getSharedAssetMaterials();
    const g = new THREE.Group();
    g.name = 'building_chiosco_catanese';

    const cs = options.castShadow ?? true;
    const rs = options.receiveShadow ?? true;
    const seg = options.lod === 'low' ? 6 : 8;

    // Lava stone stepped plinth
    addMesh(g, new THREE.CylinderGeometry(2.35, 2.55, 0.28, seg), M.lavaStone, 0, 0.14, 0, cs, rs);
    // Serving counter body
    addMesh(g, new THREE.CylinderGeometry(1.95, 2.05, 1.15, seg), M.castIron, 0, 0.85, 0, cs, rs);
    addMesh(g, new THREE.CylinderGeometry(2.12, 2.12, 0.12, seg), M.limestone, 0, 1.48, 0, cs, rs);
    // Glass service upper kiosk + Liberty cupola
    addMesh(g, new THREE.CylinderGeometry(1.72, 1.72, 1.45, seg), M.windowGlass, 0, 2.24, 0, false, rs);
    addMesh(g, new THREE.CylinderGeometry(2.45, 2.38, 0.34, seg), M.castIron, 0, 3.12, 0, cs, rs);
    addMesh(g, new THREE.ConeGeometry(2.25, 1.15, seg), M.terracotta, 0, 3.85, 0, cs, rs);
    addMesh(g, new THREE.SphereGeometry(0.18, 8, 8), M.lampGlassWarm, 0, 4.52, 0, false, false);

    if (options.scale && options.scale !== 1) g.scale.setScalar(options.scale);
    return { id: this.id, category: this.category, group: g, dispose: createGroupDisposer(g) };
  },
};
