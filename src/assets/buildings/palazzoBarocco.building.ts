import * as THREE from 'three';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';
import { type AssetBuildOptions, type AssetDescriptor, createGroupDisposer } from '../core/types';

/** Palazzo Barocco Catanese con basamento in pietra lavica, cornici calcaree e balconi in ferro battuto */
export const palazzoBaroccoBuildingAsset: AssetDescriptor = {
  id: 'building_palazzo_barocco',
  category: 'buildings',
  displayNameIt: 'Palazzo Barocco Catanese',
  sourceFile: 'src/assets/buildings/palazzoBarocco.building.ts',
  build(options: AssetBuildOptions = {}) {
    const M = getSharedAssetMaterials();
    const g = new THREE.Group();
    g.name = 'building_palazzo_barocco';

    const w = options.width ?? 14;
    const d = options.depth ?? 10;
    const h = options.height ?? 13.5;
    const cs = options.castShadow ?? true;
    const rs = options.receiveShadow ?? true;
    const low = options.lod === 'low';

    // Lava stone rusticated ground plinth
    addMesh(g, new THREE.BoxGeometry(w + 0.16, 3.2, d + 0.16), M.lavaStone, 0, 1.6, 0, cs, rs);
    // Main baroque plaster volume
    addMesh(g, new THREE.BoxGeometry(w, h - 3.2, d), M.baroquePlaster, 0, 3.2 + (h - 3.2) * 0.5, 0, cs, rs);
    // Limestone stringcourse & top cornice
    addMesh(g, new THREE.BoxGeometry(w + 0.32, 0.34, d + 0.32), M.limestone, 0, 3.32, 0, cs, rs);
    addMesh(g, new THREE.BoxGeometry(w + 0.65, 0.52, d + 0.65), M.limestone, 0, h + 0.15, 0, cs, rs);
    // Terracotta pitched roof
    addMesh(g, new THREE.BoxGeometry(w - 0.6, 0.85, d - 0.6), M.roofTile, 0, h + 0.80, 0, cs, rs);

    if (!low) {
      const bays = Math.max(2, Math.floor(w / 3.4));
      const span = w - 2.4;
      for (const floorY of [4.8, 8.8]) {
        if (floorY + 2.2 > h) continue;
        for (let i = 0; i < bays; i++) {
          const x = bays === 1 ? 0 : -span / 2 + (span * i) / (bays - 1);
          // Limestone surround + dark window glass
          addMesh(g, new THREE.BoxGeometry(1.45, 2.35, 0.18), M.limestone, x, floorY + 1.1, d / 2 + 0.05, false, rs);
          addMesh(g, new THREE.BoxGeometry(1.05, 1.95, 0.12), M.windowGlass, x, floorY + 1.05, d / 2 + 0.10, false, rs);
          // Baroque balcony slab + wrought iron railing
          addMesh(g, new THREE.BoxGeometry(1.95, 0.18, 0.78), M.limestone, x, floorY - 0.06, d / 2 + 0.38, cs, rs);
          addMesh(g, new THREE.BoxGeometry(1.88, 0.78, 0.06), M.castIron, x, floorY + 0.38, d / 2 + 0.72, false, rs);
        }
      }
      // Ground entrance portal
      addMesh(g, new THREE.BoxGeometry(2.3, 3.0, 0.28), M.limestone, 0, 1.5, d / 2 + 0.12, cs, rs);
      addMesh(g, new THREE.BoxGeometry(1.65, 2.6, 0.16), M.barkDark, 0, 1.3, d / 2 + 0.22, false, rs);
    }

    if (options.scale && options.scale !== 1) g.scale.setScalar(options.scale);
    return { id: this.id, category: this.category, group: g, dispose: createGroupDisposer(g) };
  },
};
