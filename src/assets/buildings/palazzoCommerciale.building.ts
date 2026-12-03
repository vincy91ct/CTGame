import * as THREE from 'three';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';
import { type AssetBuildOptions, type AssetDescriptor, createGroupDisposer } from '../core/types';

/** Edificio commerciale urbano con vetrine su strada al piano terra */
export const palazzoCommercialeBuildingAsset: AssetDescriptor = {
  id: 'building_palazzo_commerciale',
  category: 'buildings',
  displayNameIt: 'Palazzo Commerciale con Vetrine',
  sourceFile: 'src/assets/buildings/palazzoCommerciale.building.ts',
  build(options: AssetBuildOptions = {}) {
    const M = getSharedAssetMaterials();
    const g = new THREE.Group();
    g.name = 'building_palazzo_commerciale';

    const w = options.width ?? 14;
    const d = options.depth ?? 10;
    const h = options.height ?? 11;
    const cs = options.castShadow ?? true;
    const rs = options.receiveShadow ?? true;
    const low = options.lod === 'low';

    // Ground storefront band
    addMesh(g, new THREE.BoxGeometry(w, 3.6, d), M.lavaStone, 0, 1.8, 0, cs, rs);
    // Upper commercial/office volume
    addMesh(g, new THREE.BoxGeometry(w, h - 3.6, d), M.modernPlaster, 0, 3.6 + (h - 3.6) * 0.5, 0, cs, rs);
    addMesh(g, new THREE.BoxGeometry(w + 0.35, 0.35, d + 0.35), M.limestone, 0, h + 0.12, 0, cs, rs);

    if (!low) {
      // Wide ground-floor shopfront glazing + awning
      addMesh(g, new THREE.BoxGeometry(w - 1.6, 2.5, 0.14), M.windowGlass, 0, 1.55, d / 2 + 0.06, false, rs);
      addMesh(g, new THREE.BoxGeometry(w - 1.0, 0.32, 0.95), M.terracotta, 0, 3.15, d / 2 + 0.45, cs, rs);
      // Upper ribbon windows
      for (const fy of [5.5, 8.6]) {
        if (fy + 1.4 > h) continue;
        addMesh(g, new THREE.BoxGeometry(w - 2.0, 1.65, 0.12), M.windowGlass, 0, fy, d / 2 + 0.05, false, rs);
      }
    }

    if (options.scale && options.scale !== 1) g.scale.setScalar(options.scale);
    return { id: this.id, category: this.category, group: g, dispose: createGroupDisposer(g) };
  },
};
