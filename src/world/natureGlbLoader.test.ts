import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  NATURE_GLB_KEYS,
  NATURE_GLB_SPECS,
  NatureInstancedCollector,
  beginCityNatureCollection,
  endCityNatureCollection,
  getActiveCityNatureCollector,
  pickNatureVariant,
} from './natureGlbLoader';
import { populateCataniaNatureDressing } from './natureCityDressing';

test('all curated GLB nature files exist on disk with valid glTF binary headers and required node names', () => {
  assert.ok(NATURE_GLB_KEYS.length >= 37, `Expected >= 37 nature GLB keys (incl. 5 palms), got ${NATURE_GLB_KEYS.length}`);
  const natureDir = path.resolve(process.cwd(), 'src/assets/nature');
  const jsonCache = new Map<string, { nodes?: Array<{ name?: string }> }>();
  for (const key of NATURE_GLB_KEYS) {
    const spec = NATURE_GLB_SPECS[key];
    assert.ok(spec.targetHeight > 0 && spec.targetHeight < 25, `Invalid targetHeight for ${key}`);
    const fullPath = path.join(natureDir, spec.fileName);
    assert.ok(fs.existsSync(fullPath), `Missing GLB asset for ${key}: ${fullPath}`);
    const buf = fs.readFileSync(fullPath);
    assert.ok(buf.length > 100, `Empty GLB file for ${key}`);
    assert.equal(buf.toString('ascii', 0, 4), 'glTF', `Invalid glTF magic header in ${spec.fileName}`);
    if (spec.nodeName) {
      let gltf = jsonCache.get(spec.fileName);
      if (!gltf) {
        const jsonLen = buf.readUInt32LE(12);
        gltf = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen)) as { nodes?: Array<{ name?: string }> };
        jsonCache.set(spec.fileName, gltf);
      }
      const names = new Set((gltf.nodes ?? []).map((n) => n.name));
      assert.ok(names.has(spec.nodeName), `Expected node "${spec.nodeName}" inside ${spec.fileName}`);
    }
  }
});

test('NatureInstancedCollector collects instances (including palms) and flushes safely in headless Node', async () => {
  const collector = beginCityNatureCollection(false);
  assert.equal(getActiveCityNatureCollector(), collector);

  collector.addTreeByHeight('palm', 0, 0, -15, 9.6, 0.3, 0);
  collector.addTreeByHeight('broadleaf', 10, 0, -20, 8.0, 0.5, 1);
  collector.addTreeByHeight('pine', 20, 0, -30, 10.5, 1.2, 2);
  collector.addTreeByHeight('twisted', 30, 0, -40, 9.5, 2.0, 3);
  collector.addTreeByHeight('dead', 40, 0, -50, 6.0, 2.5, 4);
  collector.add({ key: 'bush_flowers', x: 5, y: 0, z: -10, yaw: 0.4, scale: 1.0 });
  collector.add({ key: 'mushroom', x: 6, y: 0, z: -11, yaw: 1.0, scale: 0.9 });
  collector.add({ key: 'rock_path_round_wide', x: 7, y: 0, z: -12, yaw: 0, scale: 1.0 });

  assert.equal(collector.getTotalCount(), 8);
  assert.ok(collector.getActiveKeys().length >= 8);

  // Headless Node flush must resolve cleanly without network errors
  await collector.flushAsync();

  const ended = endCityNatureCollection();
  assert.equal(ended, collector);
  assert.equal(getActiveCityNatureCollector(), null);
});

test('pickNatureVariant deterministically cycles across broadleaf and palm variants', () => {
  const seenBroadleaf = new Set<string>();
  const seenPalms = new Set<string>();
  for (let i = 0; i < 20; i++) {
    seenBroadleaf.add(pickNatureVariant('broadleaf', i));
    seenPalms.add(pickNatureVariant('palm', i));
  }
  assert.equal(seenBroadleaf.size, 3);
  assert.equal(seenPalms.size, 5);
});

test('populateCataniaNatureDressing enriches parks, plazas and fringes without throwing', () => {
  const collector = new NatureInstancedCollector(false);
  populateCataniaNatureDressing(
    collector,
    [],
    [],
    () => false,
    () => 0.18,
    false,
  );
  assert.ok(collector.getTotalCount() > 350, `Expected >350 dressed nature instances, got ${collector.getTotalCount()}`);
  const active = new Set(collector.getActiveKeys());
  for (const required of [
    'fern',
    'bush_flowers',
    'flower_group_1',
    'tall_grass',
    'mushroom',
    'rock_medium_1',
    'pebble_round',
    'rock_path_round_wide',
    'rock_path_square_wide',
  ] as const) {
    assert.ok(active.has(required), `Expected city dressing to include ${required}`);
  }
});
