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
import { isInViaSantEuplioRoadway, VILLA_BELLINI_POLYGON, PIAZZA_ROMA_PARTERRES } from './sectors/villaBelliniLayout';
import { GIARDINO_PACINI_POLYGON } from './sectors/giardinoPaciniLayout';
import { PIAZZA_CAVOUR_GARDEN_BEDS } from './sectors/piazzaCavourLayout';
import { PIAZZA_VERGA_GARDEN_BEDS } from './sectors/trentoVergaLayout';
import { isPointOnCorsoItaliaRoad } from './corsoItaliaLayout';
import { isPointOnLungomareRoad } from './lungomare/lungomareLayout';
import { isPointOnPolylineRoad } from './streetPolylines';
import { pointInPolygon2D } from './orientedFrame';

test('all curated GLB nature files exist on disk with valid glTF binary headers and required node names', () => {
  assert.ok(NATURE_GLB_KEYS.length >= 47, `Expected >= 47 nature GLB keys (incl. 5 pines, 10 dead trees, 5 palms), got ${NATURE_GLB_KEYS.length}`);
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

  // Low grass, wispy grass & clover must have active wind sway enabled
  assert.equal(NATURE_GLB_SPECS.grass.windSway, true);
  assert.equal(NATURE_GLB_SPECS.grass_wispy.windSway, true);
  assert.equal(NATURE_GLB_SPECS.clover.windSway, true);
  assert.ok(NATURE_GLB_SPECS.grass.windAmp >= 0.25);
});

test('NatureInstancedCollector collects instances (including palms, pines & dead trees) and flushes safely in headless Node', async () => {
  const collector = beginCityNatureCollection(false);
  assert.equal(getActiveCityNatureCollector(), collector);

  collector.addTreeByHeight('palm', 0, 0, -15, 9.6, 0.3, 0);
  collector.addTreeByHeight('broadleaf', 10, 0, -20, 8.0, 0.5, 1);
  collector.addTreeByHeight('pine', 20, 0, -30, 10.5, 1.2, 2);
  collector.addTreeByHeight('twisted', 30, 0, -40, 9.5, 2.0, 3);
  collector.addTreeByHeight('dead', 40, 0, -50, 6.0, 2.5, 4);
  collector.add({ key: 'bush_flowers', x: 5, y: 0, z: -10, yaw: 0.4, scale: 1.0 });
  collector.add({ key: 'grass', x: 5.5, y: 0, z: -10.5, yaw: 0.8, scale: 1.1 });
  collector.add({ key: 'mushroom', x: 6, y: 0, z: -11, yaw: 1.0, scale: 0.9 });
  collector.add({ key: 'rock_path_round_wide', x: 7, y: 0, z: -12, yaw: 0, scale: 1.0 });

  assert.equal(collector.getTotalCount(), 9);
  assert.equal(collector.getGrassTotalCount(), 1);
  assert.ok(collector.getActiveKeys().length >= 9);

  // Headless Node flush & adaptive grass update must resolve cleanly without network errors
  await collector.flushAsync();
  collector.updateAdaptiveGrass(0.016);

  const ended = endCityNatureCollection();
  assert.equal(ended, collector);
  assert.equal(getActiveCityNatureCollector(), null);
});

test('pickNatureVariant deterministically cycles across broadleaf, pine, dead and palm variants', () => {
  const seenBroadleaf = new Set<string>();
  const seenPines = new Set<string>();
  const seenDead = new Set<string>();
  const seenPalms = new Set<string>();
  for (let i = 0; i < 40; i++) {
    seenBroadleaf.add(pickNatureVariant('broadleaf', i));
    seenPines.add(pickNatureVariant('pine', i));
    seenDead.add(pickNatureVariant('dead', i));
    seenPalms.add(pickNatureVariant('palm', i));
  }
  assert.equal(seenBroadleaf.size, 3);
  assert.equal(seenPines.size, 5);
  assert.equal(seenDead.size, 10);
  assert.equal(seenPalms.size, 5);
});

test('populateCataniaNatureDressing carpets Villa Bellini and all green areas with real road masks and exact elevations', () => {
  const realRoadMask = (x: number, z: number) =>
    isInViaSantEuplioRoadway(x, z) ||
    isPointOnCorsoItaliaRoad(x, z, 0.5) ||
    isPointOnLungomareRoad(x, z, 0.5) ||
    isPointOnPolylineRoad(x, z, 0.5);

  const fullCollector = new NatureInstancedCollector(false);
  populateCataniaNatureDressing(
    fullCollector,
    [],
    [],
    realRoadMask,
    () => 0.18,
    false,
  );
  const swCollector = new NatureInstancedCollector(true);
  populateCataniaNatureDressing(
    swCollector,
    [],
    [],
    realRoadMask,
    () => 0.18,
    true,
  );

  assert.ok(
    fullCollector.getGrassTotalCount() >= 10000,
    `Expected dense wind-swaying grass carpet (>=10000 tufts), got ${fullCollector.getGrassTotalCount()}`,
  );
  assert.ok(
    swCollector.getGrassTotalCount() < fullCollector.getGrassTotalCount(),
    `Expected adaptive software-GL grass density (${swCollector.getGrassTotalCount()}) < full (${fullCollector.getGrassTotalCount()})`,
  );

  const allGrass = [
    ...fullCollector.getInstances('grass'),
    ...fullCollector.getInstances('grass_wispy'),
    ...fullCollector.getInstances('clover'),
  ];

  // Villa Bellini must have thousands of tufts sitting on its real elevated hill terrain (y > 2.0)
  const villaGrass = allGrass.filter((it) => pointInPolygon2D(it.x, it.z, VILLA_BELLINI_POLYGON));
  const villaHillGrass = villaGrass.filter((it) => it.y >= 2.0);
  assert.ok(villaGrass.length >= 4000, `Expected >=4000 grass tufts inside Villa Bellini, got ${villaGrass.length}`);
  assert.ok(villaHillGrass.length >= 3000, `Expected Villa Bellini grass grounded on hill elevations (>=2m), got ${villaHillGrass.length}`);

  // Piazza Roma parterres must have grass sitting ON TOP of the raised parterre slabs (y >= 0.50)
  const romaGrass = allGrass.filter((it) =>
    PIAZZA_ROMA_PARTERRES.some((poly) => pointInPolygon2D(it.x, it.z, poly)),
  );
  assert.ok(romaGrass.length >= 250, `Expected >=250 grass tufts in Piazza Roma parterres, got ${romaGrass.length}`);
  assert.ok(romaGrass.every((it) => it.y >= 0.50), 'Piazza Roma parterre grass must sit on top of raised slab');

  // Giardino Pacini must have dense grass across its real polygon
  const paciniGrass = allGrass.filter((it) => pointInPolygon2D(it.x, it.z, GIARDINO_PACINI_POLYGON));
  assert.ok(paciniGrass.length >= 400, `Expected >=400 grass tufts in Giardino Pacini, got ${paciniGrass.length}`);

  // Piazza Cavour 8 beds must have grass sitting ON TOP of the raised lawn slabs (y >= 0.60)
  const cavourGrass = allGrass.filter((it) =>
    PIAZZA_CAVOUR_GARDEN_BEDS.some((poly) => pointInPolygon2D(it.x, it.z, poly)),
  );
  assert.ok(cavourGrass.length >= 450, `Expected >=450 grass tufts in Piazza Cavour beds, got ${cavourGrass.length}`);
  assert.ok(cavourGrass.every((it) => it.y >= 0.60), 'Piazza Cavour grass must sit on top of raised lawn beds');

  // Piazza Verga 4 garden beds must have grass sitting ON TOP of raised beds (y >= 0.68)
  const vergaGrass = allGrass.filter((it) =>
    PIAZZA_VERGA_GARDEN_BEDS.some((poly) => pointInPolygon2D(it.x, it.z, poly)),
  );
  assert.ok(vergaGrass.length >= 450, `Expected >=450 grass tufts in Piazza Verga beds, got ${vergaGrass.length}`);
  assert.ok(vergaGrass.every((it) => it.y >= 0.68), 'Piazza Verga grass must sit on top of raised garden beds');

  const active = new Set(fullCollector.getActiveKeys());
  for (const required of [
    'grass',
    'grass_wispy',
    'clover',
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
