import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LANDMARK_BY_ID,
  LANDMARK_ZONES,
  isGenericLotInLandmark,
  isPointInHeroZone,
  isPointInLandmarkZone,
  isPolygonExcludedFromOSM,
} from '../src/world/cataniaMasks';
import { corsoPoint, CORSO_PLAZAS } from '../src/world/corsoItaliaLayout';
import { latLonToWorld } from '../src/world/geoProjection';

test('Hero Zone exclusion mask protects Duomo, Via Etnea, Stesicoro, Villa Bellini, Corso Italia, and Piazza Europa', () => {
  assert.equal(isPointInHeroZone(-7, -31.125), true, 'Piazza del Duomo must be excluded');
  assert.equal(isPointInHeroZone(0, -425), true, 'Piazza Stesicoro must be excluded');
  assert.equal(isPointInHeroZone(-35, -626), true, 'Villa Bellini must be excluded');
  const verga = corsoPoint(CORSO_PLAZAS.verga.sCenter, 0);
  assert.equal(isPointInHeroZone(verga.x, verga.z), true, 'Piazza Verga must be excluded');
  const europa = corsoPoint(CORSO_PLAZAS.europa.sCenter, 0);
  assert.equal(isPointInHeroZone(europa.x, europa.z), true, 'Piazza Europa must be excluded');

  // Outer OSM Catania districts must NOT be excluded by Hero mask
  const nesima = latLonToWorld(37.5145, 15.0565);
  assert.equal(isPointInHeroZone(nesima.x, nesima.z), false, 'Nesima should be populated by OSM');
  const canalicchio = latLonToWorld(37.535, 15.097);
  assert.equal(isPointInHeroZone(canalicchio.x, canalicchio.z), false, 'Canalicchio should be populated by OSM');
  const librino = latLonToWorld(37.4845, 15.062);
  assert.equal(isPointInHeroZone(librino.x, librino.z), false, 'Librino Nord should be populated by OSM');
});

test('Landmark exclusion masks protect all 9 iconic Catania landmark footprints', () => {
  assert.equal(LANDMARK_ZONES.length, 9);
  for (const lm of LANDMARK_ZONES) {
    assert.equal(isPointInLandmarkZone(lm.x, lm.z), true, `${lm.id} center must be excluded`);
    const poly: [number, number][] = [
      [lm.x - 4, lm.z - 4],
      [lm.x + 4, lm.z - 4],
      [lm.x + 4, lm.z + 4],
      [lm.x - 4, lm.z + 4],
    ];
    assert.equal(isPolygonExcludedFromOSM(poly), true, `OSM polygon inside ${lm.id} must be excluded`);
  }

  // Generic City.ts lots overlapping Teatro Massimo, Castello Ursino, or Porta Garibaldi are suppressed
  const tm = LANDMARK_BY_ID.teatro_massimo;
  assert.equal(isGenericLotInLandmark(tm.x, tm.z, 12, 12), true);
  const cu = LANDMARK_BY_ID.castello_ursino;
  assert.equal(isGenericLotInLandmark(cu.x, cu.z, 12, 12), true);
  const pg = LANDMARK_BY_ID.porta_garibaldi;
  assert.equal(isGenericLotInLandmark(pg.x, pg.z, 12, 12), true);
  // Duomo center is not a Phase 3 landmark (it is an existing Hero Zone)
  assert.equal(isGenericLotInLandmark(-7, -31.125, 10, 10), false);
});
