import * as THREE from 'three';
import { STRUCTURE_BY_ID } from '../../world/cataniaRegistry';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';
import {
  type AssetBuildOptions,
  type AssetBuildResult,
  createGroupDisposer,
} from '../core/types';
import { type MonumentAssetDescriptor } from './_shared/monumentAdapter';

/**
 * Monastero dei Benedettini di San Nicolò l'Arena — Piazza Dante (Patrimonio UNESCO).
 * Dedicated catalog descriptor linked to `src/world/benedettini/benedettiniModule.ts`
 * (walkable double cloisters, Majolica Cafféhaus, Carrara Fountain, Scalone Monumentale,
 * Corridoio dell'Orologio, Cucine del Vaccarini, 1669 Lava Cantine, Domus Romana,
 * Coro di Notte, Refettorio Grande, Biblioteche Riunite, and Orto dei Novizi).
 */
export const monasteroBenedettiniMonumentAsset: MonumentAssetDescriptor = {
  id: 'monument_monastero_benedettini',
  category: 'monuments',
  displayNameIt: "Monastero dei Benedettini di San Nicolò l'Arena (Visitabile)",
  sourceFile: 'src/assets/monuments/monasteroBenedettini.monument.ts',
  registryStructureId: 'benedettini',
  worldBuilderModule: 'src/world/benedettini/benedettiniModule.ts',
  archetype: 'baroque_palace',
  registrySpec: STRUCTURE_BY_ID.benedettini,

  build(options: AssetBuildOptions = {}): AssetBuildResult {
    const M = getSharedAssetMaterials();
    const g = new THREE.Group();
    g.name = this.id;

    const w = options.width ?? 164;
    const h = options.height ?? 19;
    const d = options.depth ?? 74;
    const cs = options.castShadow ?? true;
    const rs = options.receiveShadow ?? true;
    const seg = options.lod === 'low' ? 10 : 18;

    const wingT = Math.max(8, w * 0.085);
    const halfW = w * 0.5;
    const halfD = d * 0.5;

    // Lava stone ground podium
    addMesh(g, new THREE.BoxGeometry(w, 1.4, d), M.lavaStone, 0, 0.7, 0, cs, rs);

    // 5 perimeter & central spine Baroque wings forming the iconic double cloister (Levante + Ponente)
    // South wing
    addMesh(g, new THREE.BoxGeometry(w, h, wingT), M.baroquePlaster, 0, 1.4 + h * 0.5, halfD - wingT * 0.5, cs, rs);
    addMesh(g, new THREE.BoxGeometry(w + 0.6, 1.2, wingT + 0.6), M.roofTile, 0, 1.4 + h + 0.6, halfD - wingT * 0.5, cs, rs);
    // North wing
    addMesh(g, new THREE.BoxGeometry(w, h, wingT), M.baroquePlaster, 0, 1.4 + h * 0.5, -halfD + wingT * 0.5, cs, rs);
    addMesh(g, new THREE.BoxGeometry(w + 0.6, 1.2, wingT + 0.6), M.roofTile, 0, 1.4 + h + 0.6, -halfD + wingT * 0.5, cs, rs);
    // East, Central (Corridoio dell'Orologio), and West wings
    for (const wx of [-halfW + wingT * 0.5, 0, halfW - wingT * 0.5]) {
      addMesh(g, new THREE.BoxGeometry(wingT, h, d - wingT * 1.6), M.baroquePlaster, wx, 1.4 + h * 0.5, 0, cs, rs);
      addMesh(g, new THREE.BoxGeometry(wingT + 0.6, 1.2, d - wingT * 1.2), M.roofTile, wx, 1.4 + h + 0.6, 0, cs, rs);
    }

    // Chiostro di Levante (+X): lush garden + Neogothic Majolica Cafféhaus pavilion
    const levX = halfW * 0.5;
    addMesh(g, new THREE.BoxGeometry(halfW - wingT * 1.4, 0.2, d - wingT * 2.2), M.foliageHedge, levX, 1.5, 0, false, rs);
    addMesh(g, new THREE.BoxGeometry(7.2, 6.2, 7.2), M.limestone, levX, 4.6, 0, cs, rs);
    addMesh(g, new THREE.SphereGeometry(3.4, seg, Math.max(6, seg >> 1), 0, Math.PI * 2, 0, Math.PI * 0.5), M.terracotta, levX, 7.7, 0, cs, rs);

    // Chiostro di Ponente / dei Marmi (-X): Carrara marble paving + quadrilobed central fountain
    const ponX = -halfW * 0.5;
    addMesh(g, new THREE.BoxGeometry(halfW - wingT * 1.4, 0.16, d - wingT * 2.2), M.limestone, ponX, 1.48, 0, false, rs);
    addMesh(g, new THREE.CylinderGeometry(4.6, 5.1, 1.1, seg), M.limestone, ponX, 2.1, 0, cs, rs);
    addMesh(g, new THREE.CylinderGeometry(1.4, 2.0, 2.8, seg), M.limestone, ponX, 3.6, 0, cs, rs);

    // Anti-Refettorio & Coro di Notte twin rotunda domes along northern spine
    addMesh(g, new THREE.CylinderGeometry(7.5, 7.8, h * 0.72, seg), M.limestone, -10, 1.4 + h * 0.36, -halfD - 10, cs, rs);
    addMesh(g, new THREE.SphereGeometry(7.3, seg, Math.max(6, seg >> 1), 0, Math.PI * 2, 0, Math.PI * 0.5), M.roofTile, -10, 1.4 + h * 0.72, -halfD - 10, cs, rs);

    if (options.scale && options.scale !== 1) g.scale.setScalar(options.scale);
    return { id: this.id, category: this.category, group: g, dispose: createGroupDisposer(g) };
  },
};
