import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATANIA_MAP_BOUNDS,
  MAP_MAX_PX_PER_METER,
  MAP_MIN_PX_PER_METER,
  computeDistanceMeters,
  filterMapPlaces,
  findNearestPlaceOnScreen,
  fitBoundsViewport,
  formatDistanceMeters,
  panViewportByPixels,
  screenToWorld,
  worldToScreen,
  zoomViewportAt,
  type MapPlace,
} from './cataniaMapLogic';
import {
  createEmptyGamepadFrame,
  mapStandardGamepad,
  type GamepadLike,
} from '../game/GamepadManager';

const SAMPLE_PLACES: MapPlace[] = [
  { id: 'duomo', name: 'Piazza del Duomo', shortName: 'Duomo', category: 'Centro', x: -17, z: -20, keywords: ['elefante', 'cattedrale'] },
  { id: 'castello', name: 'Castello Ursino', shortName: 'Castello Ursino', category: 'Monumenti', subtitle: 'Piazza Federico di Svevia', x: -195, z: 310 },
  { id: 'teatro', name: 'Teatro Massimo Bellini', shortName: 'Teatro Massimo', category: 'Monumenti', x: 265, z: -205 },
  { id: 'licuti', name: 'San Giovanni Li Cuti', shortName: 'Li Cuti', category: 'Lungomare', x: 1850, z: -1350 },
  { id: 'stadio', name: 'Stadio Angelo Massimino', shortName: 'Stadio', category: 'Nord', x: -1180, z: -1620 },
  { id: 'porto', name: 'Porto di Catania', shortName: 'Porto', category: 'Porto & Sud', x: 640, z: 520 },
];

test('worldToScreen and screenToWorld are exact inverses', () => {
  const vp = { centerX: 120, centerZ: -450, pxPerMeter: 0.55 };
  const w = 1000;
  const h = 720;
  const pt = worldToScreen(-195, 310, vp, w, h);
  const back = screenToWorld(pt.x, pt.y, vp, w, h);
  assert.ok(Math.abs(back.x - -195) < 1e-6);
  assert.ok(Math.abs(back.z - 310) < 1e-6);
});

test('zoomViewportAt preserves world point under cursor anchor and respects min/max bounds', () => {
  const vp = fitBoundsViewport(1000, 760, CATANIA_MAP_BOUNDS);
  const anchorX = 340;
  const anchorY = 260;
  const before = screenToWorld(anchorX, anchorY, vp, 1000, 760);

  const zoomedIn = zoomViewportAt(vp, 2.2, anchorX, anchorY, 1000, 760);
  const after = screenToWorld(anchorX, anchorY, zoomedIn, 1000, 760);
  assert.ok(Math.abs(after.x - before.x) < 1e-4, `X drifted: ${before.x} -> ${after.x}`);
  assert.ok(Math.abs(after.z - before.z) < 1e-4, `Z drifted: ${before.z} -> ${after.z}`);

  const clampedMax = zoomViewportAt(vp, 999, 500, 380, 1000, 760);
  assert.equal(clampedMax.pxPerMeter, MAP_MAX_PX_PER_METER);

  const clampedMin = zoomViewportAt(vp, 0.0001, 500, 380, 1000, 760);
  assert.equal(clampedMin.pxPerMeter, MAP_MIN_PX_PER_METER);
});

test('panViewportByPixels moves center opposite drag delta and clamps within city bounds', () => {
  const vp = { centerX: 0, centerZ: 0, pxPerMeter: 0.5 };
  const panned = panViewportByPixels(vp, 100, -50);
  assert.equal(panned.centerX, -200);
  assert.equal(panned.centerZ, 100);

  const extreme = panViewportByPixels(vp, -99999, 99999);
  assert.ok(extreme.centerX <= CATANIA_MAP_BOUNDS.maxX + 350);
  assert.ok(extreme.centerZ >= CATANIA_MAP_BOUNDS.minZ - 350);
});

test('filterMapPlaces handles category filtering, diacritic/keyword search, and proximity sorting', () => {
  const byCat = filterMapPlaces(SAMPLE_PLACES, '', 'Monumenti', 0, 0);
  assert.deepEqual(byCat.map((p) => p.id), ['teatro', 'castello']);

  const bySearch = filterMapPlaces(SAMPLE_PLACES, 'castello', 'Tutti', 0, 0);
  assert.equal(bySearch.length, 1);
  assert.equal(bySearch[0].id, 'castello');

  const byKeyword = filterMapPlaces(SAMPLE_PLACES, 'elefante', 'Tutti', 0, 0);
  assert.equal(byKeyword.length, 1);
  assert.equal(byKeyword[0].id, 'duomo');

  const bySubtitle = filterMapPlaces(SAMPLE_PLACES, 'federico svevia', 'Tutti', 0, 0);
  assert.equal(bySubtitle.length, 1);
  assert.equal(bySubtitle[0].id, 'castello');
});

test('formatDistanceMeters and computeDistanceMeters format meters and kilometers cleanly', () => {
  assert.equal(computeDistanceMeters(0, 0, 30, 40), 50);
  assert.equal(formatDistanceMeters(84.6), '85 m');
  assert.equal(formatDistanceMeters(1450), '1,5 km');
});

test('findNearestPlaceOnScreen hits close marker and returns null outside radius', () => {
  const vp = { centerX: 0, centerZ: 0, pxPerMeter: 0.5 };
  const duomoScreen = worldToScreen(-17, -20, vp, 900, 700);
  const hit = findNearestPlaceOnScreen(SAMPLE_PLACES, duomoScreen.x + 6, duomoScreen.y - 5, vp, 900, 700, 18);
  assert.equal(hit?.id, 'duomo');

  const miss = findNearestPlaceOnScreen(SAMPLE_PLACES, duomoScreen.x + 40, duomoScreen.y + 40, vp, 900, 700, 18);
  assert.equal(miss, null);
});

test('gamepad button 8 (Select/View/Share) triggers mapPressed exclusively while button 11 (R3) triggers cameraPressed', () => {
  const makePad = (pressedIndices: number[]): GamepadLike => ({
    id: 'Xbox Wireless Controller (STANDARD GAMEPAD)',
    index: 0,
    connected: true,
    mapping: 'standard',
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 16 }, (_, idx) => ({
      pressed: pressedIndices.includes(idx),
      value: pressedIndices.includes(idx) ? 1 : 0,
    })),
  });

  const prev = new Array<boolean>(16).fill(false);
  const out = createEmptyGamepadFrame();

  // Press Select (button 8)
  mapStandardGamepad(makePad([8]), prev, out, { suppressEdges: false });
  assert.equal(out.mapPressed, true);
  assert.equal(out.cameraPressed, false);

  // Release all
  mapStandardGamepad(makePad([]), prev, out, { suppressEdges: false });
  assert.equal(out.mapPressed, false);
  assert.equal(out.cameraPressed, false);

  // Press R3 (button 11)
  mapStandardGamepad(makePad([11]), prev, out, { suppressEdges: false });
  assert.equal(out.mapPressed, false);
  assert.equal(out.cameraPressed, true);
});
