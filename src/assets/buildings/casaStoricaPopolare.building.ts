import * as THREE from 'three';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';
import { type AssetBuildOptions, type AssetDescriptor, createGroupDisposer } from '../core/types';

/** Casa storica popolare catanese (2 piani, tetto in coppi siciliani, portale lavico) */
export const casaStoricaPopolareBuildingAsset: AssetDescriptor = {
  id: 'building_casa_storica_popolare',
  category: 'buildings',
  displayNameIt: 'Casa Storica Popolare',
  sourceFile: 'src/assets/buildings/casaStoricaPopolare.building.ts',
  build(options: AssetBuildOptions = {}) {
    const M = getSharedAssetMaterials();
    const g = new THREE.Group();
    g.name = 'building_casa_storica_popolare';

    const w = options.width ?? 8.5;
    const d = options.depth ?? 7.5;
    const h = options.height ?? 6.8;
    const cs = options.castShadow ?? true;
    const rs = options.receiveShadow ?? true;

    addMesh(g, new THREE.BoxGeometry(w, h, d), M.baroquePlaster, 0, h * 0.5, 0, cs, rs);
    // Pitched Sicilian terracotta roof
    const roof = addMesh(g, new THREE.ConeGeometry(Math.max(w, d) * 0.72, 1.8, 4), M.roofTile, 0, h + 0.9, 0, cs, rs);
    roof.rotation.y = Math.PI * 0.25;
    // Lava door frame
    addMesh(g, new THREE.BoxGeometry(1.5, 2.35, 0.2), M.lavaStone, 0, 1.18, d / 2 + 0.06, false, rs);
    addMesh(g, new THREE.BoxGeometry(1.05, 2.05, 0.14), M.barkDark, 0, 1.05, d / 2 + 0.12, false, rs);

    if (options.lod !== 'low') {
      for (const sx of [-w * 0.26, w * 0.26]) {
        addMesh(g, new THREE.BoxGeometry(1.0, 1.45, 0.12), M.windowGlass, sx, 4.5, d / 2 + 0.06, false, rs);
        addMesh(g, new THREE.BoxGeometry(1.3, 0.14, 0.48), M.limestone, sx, 3.7, d / 2 + 0.24, false, rs);
      }
    }

    if (options.scale && options.scale !== 1) g.scale.setScalar(options.scale);
    return { id: this.id, category: this.category, group: g, dispose: createGroupDisposer(g) };
  },
};
