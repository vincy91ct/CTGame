import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LANDMARK_BY_ID,
  LANDMARK_ZONES,
  isGenericLotInLandmark,
  isPointInHeroZone,
  isPointInLandmarkZone,
  isPointInMonumentalRoadMask,
  isPolygonExcludedFromOSM,
  verifyNoPrecinctOverlaps,
} from '../src/world/cataniaMasks';
import { STRUCTURE_BY_ID } from '../src/world/cataniaRegistry';
import { corsoPoint, CORSO_PLAZAS } from '../src/world/corsoItaliaLayout';
import { latLonToWorld } from '../src/world/geoProjection';

test('Tight per-structure Hero masks protect standalone Duomo, Università, Stesicoro, Villa Bellini, and Corso Italia plazas', () => {
  const duomo = STRUCTURE_BY_ID.piazza_duomo_plaza;
  const cattedrale = STRUCTURE_BY_ID.cattedrale_sant_agata;
  const uni = STRUCTURE_BY_ID.piazza_universita_plaza;
  const anfiteatro = STRUCTURE_BY_ID.anfiteatro_romano;
  const bellini = STRUCTURE_BY_ID.monumento_bellini_stesicoro;
  const villa = STRUCTURE_BY_ID.villa_bellini;

  assert.equal(isPointInHeroZone(duomo.x, duomo.z), true, 'Piazza del Duomo must be excluded');
  assert.equal(isPointInHeroZone(cattedrale.x, cattedrale.z), true, 'Cattedrale di Sant\'Agata must be excluded');
  assert.equal(isPointInHeroZone(uni.x, uni.z), true, 'Piazza Università must be excluded');
  assert.equal(isPointInHeroZone(anfiteatro.x, anfiteatro.z), true, 'Anfiteatro Romano must be excluded');
  assert.equal(isPointInHeroZone(bellini.x, bellini.z), true, 'Monumento Bellini must be excluded');
  assert.equal(isPointInHeroZone(villa.x, villa.z), true, 'Villa Bellini must be excluded');
  const verga = corsoPoint(CORSO_PLAZAS.verga.sCenter, CORSO_PLAZAS.verga.uCenter);
  assert.equal(isPointInHeroZone(verga.x, verga.z), true, 'Piazza Verga must be excluded');
  const europa = corsoPoint(CORSO_PLAZAS.europa.sCenter, CORSO_PLAZAS.europa.uCenter);
  assert.equal(isPointInHeroZone(europa.x, europa.z), true, 'Piazza Europa must be excluded');

  // Passable arches/plazas keep real OSM through-roads open; solid monuments mask deep interior stubs
  assert.equal(isPointInMonumentalRoadMask(STRUCTURE_BY_ID.porta_garibaldi.x, STRUCTURE_BY_ID.porta_garibaldi.z), false, 'Via Garibaldi must pass through Porta Garibaldi');
  assert.equal(isPointInMonumentalRoadMask(STRUCTURE_BY_ID.porta_uzeda.x, STRUCTURE_BY_ID.porta_uzeda.z), false, 'Via Etnea/Dusmet must pass through Porta Uzeda');
  assert.equal(isPointInMonumentalRoadMask(uni.x, uni.z), false, 'Via Etnea must pass through Piazza Università');
  assert.equal(isPointInMonumentalRoadMask(cattedrale.x, cattedrale.z), true, 'Cathedral solid interior must mask cross-cutting road stubs');

  // Outer OSM Catania districts must NOT be excluded by Hero mask
  const nesima = latLonToWorld(37.5145, 15.0565);
  assert.equal(isPointInHeroZone(nesima.x, nesima.z), false, 'Nesima should be populated by OSM');
  const canalicchio = latLonToWorld(37.535, 15.097);
  assert.equal(isPointInHeroZone(canalicchio.x, canalicchio.z), false, 'Canalicchio should be populated by OSM');
  const librino = latLonToWorld(37.4845, 15.062);
  assert.equal(isPointInHeroZone(librino.x, librino.z), false, 'Librino Nord should be populated by OSM');
});

test('Landmark exclusion masks protect all 10 iconic Catania landmark footprints with zero overlaps', () => {
  assert.equal(LANDMARK_ZONES.length, 10);
  assert.deepEqual(verifyNoPrecinctOverlaps(), []);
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
  // Duomo center is not a LandmarkZone (it is a standalone Hero structure)
  const duomo = STRUCTURE_BY_ID.piazza_duomo_plaza;
  assert.equal(isGenericLotInLandmark(duomo.x, duomo.z, 10, 10), false);
});
