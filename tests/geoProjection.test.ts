import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTIVE_CALIBRATION,
  ACTIVE_CALIBRATION_EVAL,
  CALIBRATION_DUOMO_EUROPA,
  CALIBRATION_ROMA_EUROPA,
  GEO_CONTROL_POINTS,
  NORTH_ROTATION_RAD,
  WORLD_SCALE,
  latLonToWorld,
  metersToWorld,
  worldToLatLon,
  worldToMeters,
} from '../src/world/geoProjection';

test('geoProjection selects the lowest-RMSE anchor pair and calibrates anchors exactly', () => {
  assert.ok(WORLD_SCALE > 0.38 && WORLD_SCALE < 0.55, `Unexpected WORLD_SCALE=${WORLD_SCALE}`);
  assert.ok(
    Math.abs((NORTH_ROTATION_RAD * 180) / Math.PI) < 25,
    `Unexpected NORTH_ROTATION_DEG=${(NORTH_ROTATION_RAD * 180) / Math.PI}`,
  );

  // Selected pair must have <= RMSE of both candidates
  assert.ok(ACTIVE_CALIBRATION_EVAL.rmseMeters <= CALIBRATION_DUOMO_EUROPA.rmseMeters + 1e-9);
  assert.ok(ACTIVE_CALIBRATION_EVAL.rmseMeters <= CALIBRATION_ROMA_EUROPA.rmseMeters + 1e-9);

  // Selected anchors must have zero residual
  for (const res of ACTIVE_CALIBRATION_EVAL.residuals) {
    if (res.id === ACTIVE_CALIBRATION.anchorAId || res.id === ACTIVE_CALIBRATION.anchorBId) {
      assert.ok(res.worldErrorUnits < 1e-6, `Anchor ${res.id} error too large: ${res.worldErrorUnits}`);
    }
  }
});

test('latLonToWorld and worldToLatLon are exact inverses across Catania', () => {
  const samples = [
    { lat: 37.5024, lon: 15.087 },
    { lat: 37.5152, lon: 15.1072 },
    { lat: 37.4989, lon: 15.0846 }, // Castello Ursino
    { lat: 37.5268, lon: 15.1154 }, // Ognina
    { lat: 37.5159, lon: 15.0717 }, // Stadio Massimino
    { lat: 37.751, lon: 14.9934 },  // Mt. Etna summit
  ];

  for (const s of samples) {
    const w = latLonToWorld(s.lat, s.lon);
    const back = worldToLatLon(w.x, w.z);
    assert.ok(Math.abs(back.lat - s.lat) < 1e-8, `lat roundtrip failed for ${s.lat}`);
    assert.ok(Math.abs(back.lon - s.lon) < 1e-8, `lon roundtrip failed for ${s.lon}`);
  }
});

test('metersToWorld and worldToMeters preserve scale and roundtrip cleanly', () => {
  assert.ok(Math.abs(worldToMeters(metersToWorld(100)) - 100) < 1e-9);
  assert.ok(Math.abs(metersToWorld(100) - 100 * WORLD_SCALE) < 1e-9);
});

test('Catania landmarks project into expected geographic quadrants relative to Piazza del Duomo', () => {
  const duomo = latLonToWorld(GEO_CONTROL_POINTS[0].lat, GEO_CONTROL_POINTS[0].lon);
  const ursino = latLonToWorld(37.4989, 15.0846);
  const porto = latLonToWorld(37.4965, 15.0955);
  const benedettini = latLonToWorld(37.5037, 15.0801);
  const teatro = latLonToWorld(37.5042, 15.0933);
  const ognina = latLonToWorld(37.5268, 15.1154);
  const stadio = latLonToWorld(37.5159, 15.0717);

  // Castello Ursino is South of Duomo (+Z)
  assert.ok(ursino.z > duomo.z + 50, 'Castello Ursino should be south of Duomo');
  // Porto is South-East of Duomo (+X, +Z)
  assert.ok(porto.x > duomo.x + 150 && porto.z > duomo.z + 100, 'Porto should be SE of Duomo');
  // Benedettini is West of Duomo (-X)
  assert.ok(benedettini.x < duomo.x - 150, 'Benedettini should be west of Duomo');
  // Teatro Massimo is East of Duomo (+X)
  assert.ok(teatro.x > duomo.x + 150, 'Teatro Massimo should be east of Duomo');
  // Ognina is far North-East (+X, -Z)
  assert.ok(ognina.x > 900 && ognina.z < -900, 'Ognina should be far NE');
  // Stadio Massimino is North-West (-X, -Z)
  assert.ok(stadio.x < -300 && stadio.z < -400, 'Stadio Massimino should be NW');
});
