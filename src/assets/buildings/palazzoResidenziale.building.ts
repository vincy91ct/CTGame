import * as THREE from 'three';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';
import { type AssetBuildOptions, type AssetDescriptor, createGroupDisposer } from '../core/types';

/** Palazzo residenziale moderno con balconi a loggia e copertura a terrazzo */
export const palazzoResidenzialeBuildingAsset: AssetDescriptor = {
  id: 'building_palazzo_residenziale',
  category: 'buildings',
  displayNameIt: 'Palazzo Residenziale Moderno',
  sourceFile: 'src/assets/buildings/palazzoResidenziale.building.ts',
  build(options: AssetBuildOptions = {}) {
    const M = getSharedAssetMaterials();
    const g = new THREE.Group();
    g.name = 'building_palazzo_residenziale';

    const w = options.width ?? 15;
    const d = options.depth ?? 11;
    const h = options.height ?? 18;
    const cs = options.castShadow ?? true;
    const rs = options.receiveShadow ?? true;
    const low = options.lod === 'low';

    addMesh(g, new THREE.BoxGeometry(w, h, d), M.modernPlaster, 0, h * 0.5, 0, cs, rs);
    // Roof parapet + elevator penthouse
    addMesh(g, new THREE.BoxGeometry(w + 0.2, 0.55, d + 0.2), M.limestone, 0, h + 0.25, 0, cs, rs);
    addMesh(g, new THREE.BoxGeometry(3.4, 2.2, 3.0), M.modernPlaster, 0, h + 1.1, -1.2, cs, rs);

    if (!low) {
      const floors = Math.max(2, Math.floor((h - 3.2) / 3.2));
      for (let f = 0; f < floors; f++) {
        const fy = 3.4 + f * 3.2;
        addMesh(g, new THREE.BoxGeometry(w - 1.2, 0.22, 1.05), M.limestone, 0, fy, d / 2 + 0.5, cs, rs);
        addMesh(g, new THREE.BoxGeometry(w - 1.3, 0.85, 0.08), M.castIron, 0, fy + 0.52, d / 2 + 0.98, false, rs);
        for (const sx of [-w * 0.28, 0, w * 0.28]) {
          addMesh(g, new THREE.BoxGeometry(2.0, 2.0, 0.12), M.windowGlass, sx, fy + 1.15, d / 2 + 0.04, false, rs);
        }
      }
    }

    if (options.scale && options.scale !== 1) g.scale.setScalar(options.scale);
    return { id: this.id, category: this.category, group: g, dispose: createGroupDisposer(g) };
  },
};
