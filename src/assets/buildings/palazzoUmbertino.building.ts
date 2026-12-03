import * as THREE from 'three';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';
import { type AssetBuildOptions, type AssetDescriptor, createGroupDisposer } from '../core/types';

/** Palazzo Umbertino di fine Ottocento (Corso Italia / Viale XX Settembre) */
export const palazzoUmbertinoBuildingAsset: AssetDescriptor = {
  id: 'building_palazzo_umbertino',
  category: 'buildings',
  displayNameIt: 'Palazzo Umbertino',
  sourceFile: 'src/assets/buildings/palazzoUmbertino.building.ts',
  build(options: AssetBuildOptions = {}) {
    const M = getSharedAssetMaterials();
    const g = new THREE.Group();
    g.name = 'building_palazzo_umbertino';

    const w = options.width ?? 16;
    const d = options.depth ?? 11;
    const h = options.height ?? 16;
    const cs = options.castShadow ?? true;
    const rs = options.receiveShadow ?? true;
    const low = options.lod === 'low';

    addMesh(g, new THREE.BoxGeometry(w + 0.14, 3.6, d + 0.14), M.limestone, 0, 1.8, 0, cs, rs);
    addMesh(g, new THREE.BoxGeometry(w, h - 3.6, d), M.umbertinoPlaster, 0, 3.6 + (h - 3.6) * 0.5, 0, cs, rs);
    addMesh(g, new THREE.BoxGeometry(w + 0.48, 0.45, d + 0.48), M.limestone, 0, h + 0.1, 0, cs, rs);
    addMesh(g, new THREE.BoxGeometry(w - 1.2, 0.7, d - 1.2), M.limestone, 0, h + 0.65, 0, cs, rs);

    if (!low) {
      for (const fy of [3.65, 7.6, 11.6]) {
        if (fy < h - 1) {
          addMesh(g, new THREE.BoxGeometry(w + 0.24, 0.22, d + 0.24), M.limestone, 0, fy, 0, false, rs);
        }
      }
      const bays = Math.max(3, Math.floor(w / 3.2));
      const span = w - 2.6;
      for (const fy of [5.3, 9.3, 13.3]) {
        if (fy + 1.8 > h) continue;
        for (let i = 0; i < bays; i++) {
          const x = -span / 2 + (span * i) / (bays - 1);
          addMesh(g, new THREE.BoxGeometry(1.15, 2.05, 0.14), M.windowGlass, x, fy, d / 2 + 0.06, false, rs);
          addMesh(g, new THREE.BoxGeometry(1.42, 0.22, 0.22), M.limestone, x, fy + 1.15, d / 2 + 0.10, false, rs);
        }
      }
    }

    if (options.scale && options.scale !== 1) g.scale.setScalar(options.scale);
    return { id: this.id, category: this.category, group: g, dispose: createGroupDisposer(g) };
  },
};
