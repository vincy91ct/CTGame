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
 * Chiesa di San Nicolò l'Arena — Piazza Dante Alighieri (Catania).
 * Dedicated monument descriptor separated from the Monastery cloisters, linked to
 * `src/world/benedettini/benedettiniModule.ts` & `sanNicoloChurchBuilder.ts`:
 * unfinished 8-column facade with twin dark basalt bell-tower stubs, 3-nave Latin-cross
 * walkable interior, 1841 Meridiana Solare (40 m), Donato Del Piano 1767 organ, and
 * Stefano Ittar's 62 m crossing dome.
 */
export const chiesaSanNicoloArenaMonumentAsset: MonumentAssetDescriptor = {
  id: 'monument_chiesa_san_nicolo_arena',
  category: 'monuments',
  displayNameIt: "Chiesa di San Nicolò l'Arena (Piazza Dante)",
  sourceFile: 'src/assets/monuments/chiesaSanNicoloArena.monument.ts',
  registryStructureId: 'san_nicolo_arena',
  worldBuilderModule: 'src/world/benedettini/benedettiniModule.ts',
  archetype: 'baroque_church',
  registrySpec: STRUCTURE_BY_ID.san_nicolo_arena,

  build(options: AssetBuildOptions = {}): AssetBuildResult {
    const M = getSharedAssetMaterials();
    const g = new THREE.Group();
    g.name = this.id;

    const w = options.width ?? 110; // E-W length (105m + sagrato)
    const h = options.height ?? 62; // Peak dome cross height
    const d = options.depth ?? 80; // Transept N-S span
    const cs = options.castShadow ?? true;
    const rs = options.receiveShadow ?? true;
    const seg = options.lod === 'low' ? 12 : 20;

    const bodyH = h * 0.42;
    const naveW = w * 0.88;
    const naveD = d * 0.46;

    // Sagrato basalt podium
    addMesh(g, new THREE.BoxGeometry(w, 1.6, d * 0.52), M.lavaStone, 0, 0.8, 0, cs, rs);

    // Main 3-nave Latin-cross body + wide N-S transept
    addMesh(g, new THREE.BoxGeometry(naveW, bodyH, naveD), M.limestone, -w * 0.03, 1.6 + bodyH * 0.5, 0, cs, rs);
    addMesh(g, new THREE.BoxGeometry(w * 0.28, bodyH * 0.98, d), M.limestone, -w * 0.06, 1.6 + bodyH * 0.49, 0, cs, rs);

    // Terracotta roofs
    addMesh(g, new THREE.BoxGeometry(naveW + 0.8, 1.4, naveD + 0.8), M.roofTile, -w * 0.03, 1.6 + bodyH + 0.7, 0, cs, rs);
    addMesh(g, new THREE.BoxGeometry(w * 0.28 + 0.8, 1.4, d + 0.8), M.roofTile, -w * 0.06, 1.6 + bodyH + 0.5, 0, cs, rs);

    // Iconic unfinished East facade (+X): 8 truncated paired columns on massive plinths + twin dark basalt bell-tower stubs
    const facX = w * 0.44;
    addMesh(g, new THREE.BoxGeometry(3.2, bodyH * 0.96, naveD + 1.2), M.limestone, facX, 1.6 + bodyH * 0.48, 0, cs, rs);
    const colZs = [-0.42, -0.32, -0.17, -0.09, 0.09, 0.17, 0.32, 0.42];
    for (const fz of colZs) {
      const z = fz * naveD;
      addMesh(g, new THREE.BoxGeometry(2.4, 5.2, 2.4), M.limestone, facX + 2.2, 4.2, z, cs, rs);
      addMesh(g, new THREE.CylinderGeometry(0.75, 0.84, 7.6, 10), M.limestone, facX + 2.2, 10.6, z, cs, rs);
    }
    // Twin unfinished dark Etna lava-stone bell-tower stubs flanking the unfinished top
    for (const sz of [-1, 1]) {
      addMesh(
        g,
        new THREE.BoxGeometry(5.6, bodyH * 0.34, 6.2),
        M.lavaStone,
        facX - 0.6,
        1.6 + bodyH + bodyH * 0.15,
        sz * (naveD * 0.34),
        cs,
        rs,
      );
    }

    // Stefano Ittar's towering 62m octagonal drum, ribbed dome & lantern over crossing
    const domeX = -w * 0.06;
    const domeR = Math.min(w, d) * 0.14;
    const drumY = 1.6 + bodyH;
    addMesh(g, new THREE.CylinderGeometry(domeR * 1.05, domeR * 1.12, h * 0.20, 8), M.limestone, domeX, drumY + h * 0.10, 0, cs, rs);
    addMesh(
      g,
      new THREE.SphereGeometry(domeR * 1.02, seg, Math.max(8, seg >> 1), 0, Math.PI * 2, 0, Math.PI * 0.5),
      M.terracotta,
      domeX,
      drumY + h * 0.20,
      0,
      cs,
      rs,
    );
    const lanternBaseY = drumY + h * 0.20 + domeR * 0.96;
    addMesh(g, new THREE.CylinderGeometry(domeR * 0.28, domeR * 0.32, h * 0.11, 8), M.limestone, domeX, lanternBaseY + h * 0.055, 0, cs, rs);
    addMesh(g, new THREE.ConeGeometry(domeR * 0.30, h * 0.06, 8), M.roofTile, domeX, lanternBaseY + h * 0.14, 0, cs, rs);

    if (options.scale && options.scale !== 1) g.scale.setScalar(options.scale);
    return { id: this.id, category: this.category, group: g, dispose: createGroupDisposer(g) };
  },
};
