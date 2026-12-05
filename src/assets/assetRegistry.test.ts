import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  ALL_CATANIA_ASSETS,
  ASSET_BY_ID,
  ASSET_CATEGORIES,
  ASSETS_BY_CATEGORY,
  MONUMENT_ASSETS,
  buildAssetById,
  getAssetCatalogSummary,
} from './registry';
import { STRUCTURE_BY_ID } from '../world/cataniaRegistry';

describe('Modular 1-element-1-file Catania Asset Registry', () => {
  it('registers all 7 categories with active procedural TS assets and GLB-migrated categories cleanly tracked', () => {
    const summary = getAssetCatalogSummary();
    assert.equal(ASSET_CATEGORIES.length, 7);
    // Vehicles migrated 100% to real GLB assets via vehicleGlbLoader.ts & aerialAndAirport.ts
    assert.equal(summary.vehicles, 0);
    // Nature migrated 100% to real GLB assets via natureGlbLoader.ts
    assert.equal(summary.nature, 0);
    for (const cat of ['people', 'monuments', 'streets', 'buildings', 'lamps'] as const) {
      assert.ok(summary[cat] >= 7, `Category "${cat}" should have at least 7 individual assets, got ${summary[cat]}`);
      assert.equal(ASSETS_BY_CATEGORY[cat].length, summary[cat]);
    }
    assert.ok(ALL_CATANIA_ASSETS.length >= 43);
  });

  it('enforces unique IDs and unique dedicated sourceFile per element', () => {
    const ids = new Set<string>();
    const files = new Set<string>();

    for (const asset of ALL_CATANIA_ASSETS) {
      assert.ok(asset.id.length > 0);
      assert.ok(!ids.has(asset.id), `Duplicate asset ID: ${asset.id}`);
      ids.add(asset.id);

      assert.ok(asset.sourceFile.startsWith('src/assets/'), `Invalid sourceFile: ${asset.sourceFile}`);
      assert.ok(!files.has(asset.sourceFile), `Duplicate sourceFile (must be 1 file per element): ${asset.sourceFile}`);
      files.add(asset.sourceFile);

      assert.equal(ASSET_BY_ID[asset.id], asset);
    }
  });

  it('links every monument file to a valid georeferenced entry in cataniaRegistry.ts', () => {
    for (const mon of MONUMENT_ASSETS) {
      assert.ok(
        STRUCTURE_BY_ID[mon.registryStructureId],
        `Monument "${mon.id}" references missing registryStructureId "${mon.registryStructureId}"`,
      );
      assert.ok(mon.worldBuilderModule.startsWith('src/world/'));
    }
  });

  it('builds valid Three.js Groups and safely disposes assets from every active procedural category', () => {
    const prevDoc = (globalThis as unknown as { document?: unknown }).document;
    if (typeof prevDoc === 'undefined') {
      const fakeCtx = new Proxy(
        {
          createLinearGradient: () => ({ addColorStop: () => {} }),
          createRadialGradient: () => ({ addColorStop: () => {} }),
          getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
          createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
        },
        {
          get(target, prop) {
            if (prop in target) return (target as Record<PropertyKey, unknown>)[prop];
            return () => {};
          },
        },
      );
      (globalThis as unknown as { document: unknown }).document = {
        createElement: () => ({ width: 256, height: 256, getContext: () => fakeCtx }),
      };
    }

    try {
      for (const cat of ASSET_CATEGORIES) {
        const list = ASSETS_BY_CATEGORY[cat];
        if (list.length === 0) continue;
        const sample = list[0];
        const built = buildAssetById(sample.id, { lod: 'high' });
        assert.equal(built.id, sample.id);
        assert.equal(built.category, cat);
        assert.ok(built.group instanceof THREE.Group);

        let meshCount = 0;
        built.group.traverse((obj) => {
          if (obj instanceof THREE.Mesh) meshCount++;
        });
        assert.ok(meshCount >= 1, `Asset "${sample.id}" produced no meshes`);
        assert.doesNotThrow(() => built.dispose());
      }
    } finally {
      if (typeof prevDoc === 'undefined') {
        delete (globalThis as unknown as { document?: unknown }).document;
      }
    }
  });
});
