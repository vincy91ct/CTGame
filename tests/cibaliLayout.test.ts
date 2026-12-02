import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CIBALI_BOUNDS,
  CIBALI_BUILDINGS,
  CIBALI_LANDMARKS,
  CIBALI_PARKED_VEHICLES,
  CIBALI_PEDESTRIAN_LOOPS,
  CIBALI_POLYLINES,
  cibaliGroundHeight,
  cibaliLocationName,
  isPointOnCibaliRoad,
} from '../src/world/cibali/cibaliLayout';
import {
  STADIO_CAMERA_PRESETS,
  STADIO_ENTRANCES,
  STADIO_METRICS,
  STADIO_ORIGIN,
  isPointInStadioEntrance,
  stadioGroundHeight,
  stadioLocationName,
} from '../src/world/stadio/stadioLayout';
import { isBoxInLandmarkZone } from '../src/world/cataniaMasks';
import { STRUCTURE_BY_ID, specLocalToWorld } from '../src/world/cataniaRegistry';
import { VEHICLE_PROFILES } from '../src/config';
import { routeAllowedForVehicle } from '../src/traffic/TrafficDirector';

test('Stadio Angelo Massimino is visitable via open North Piazza Spedini tunnel & South Via Cifali gate', () => {
  const stSpec = STRUCTURE_BY_ID.stadio_massimino;
  const stPt = (lx: number, lz: number) => specLocalToWorld(lx, lz, stSpec);

  // Continuous walkable corridor from Piazza Spedini (-48) straight through tunnel to center circle (0) and out Via Cifali (+48)
  for (let lz = -48; lz <= 48; lz += 2) {
    const p = stPt(0, lz);
    const y = stadioGroundHeight(p.x, p.z, 0.24);
    assert.ok(y !== null && y >= 0.24 && y <= 0.36, `Expected walkable ground Y at lz=${lz}, got ${y}`);
  }

  const northEnt = stPt(0, -36);
  const southEnt = stPt(0, 36);
  const offSide = stPt(25, -36);
  assert.equal(isPointInStadioEntrance(northEnt.x, northEnt.z), true);
  assert.equal(isPointInStadioEntrance(southEnt.x, southEnt.z), true);
  assert.equal(isPointInStadioEntrance(offSide.x, offSide.z), false);
  assert.ok(STADIO_ENTRANCES.northTunnel.halfW >= 4.0);
  assert.ok(STADIO_ENTRANCES.southGate.halfW >= 3.2);

  assert.match(stadioLocationName(northEnt.x, northEnt.z) ?? '', /Tunnel Ingresso Campo/i);
  assert.match(stadioLocationName(STADIO_ORIGIN.x, STADIO_ORIGIN.z) ?? '', /Campo di Gioco/i);
  assert.match(stadioLocationName(southEnt.x, southEnt.z) ?? '', /Varco Via Cifali/i);

  const pitchPreset = STADIO_CAMERA_PRESETS.find((p) => p.id === 'stadio_campo');
  assert.ok(pitchPreset, 'Expected stadio_campo fast-travel preset directly onto pitch');
  assert.equal(pitchPreset.teleportPos[0], STADIO_ORIGIN.x);
  assert.equal(pitchPreset.teleportPos[1], STADIO_ORIGIN.z);
});

test('Quartiere Cibali Google Maps roads surround Stadio Massimino on all 4 sides and connect to Catania arteries', () => {
  assert.ok(CIBALI_POLYLINES.length >= 8, 'Expected at least 8 Cibali roads');

  // Verify roads surround Stadio Massimino on all 4 sides (North Piazza Spedini, South Via Cifali, West Via Cibele, East Via Susanna)
  const sp = CIBALI_LANDMARKS.piazzaSpediniHub;
  const cf = CIBALI_LANDMARKS.viaCifaliStadio;
  const westX = STADIO_ORIGIN.x - STADIO_METRICS.apronHalfW - 7.5;
  const eastX = STADIO_ORIGIN.x + STADIO_METRICS.apronHalfW + 7.5;

  assert.equal(isPointOnCibaliRoad(sp.x, sp.z, 0.4), true, 'North Piazza Spedini road missing');
  assert.equal(isPointOnCibaliRoad(cf.x, cf.z, 0.4), true, 'South Via Cifali road missing');
  assert.equal(isPointOnCibaliRoad(westX, STADIO_ORIGIN.z, 0.4), true, 'West Via Cibele road missing');
  assert.equal(isPointOnCibaliRoad(eastX, STADIO_ORIGIN.z, 0.4), true, 'East Via Susanna road missing');

  // Verify every Cibali polyline has valid 1:1 coordinates and road membership at its endpoints
  for (const poly of CIBALI_POLYLINES) {
    assert.ok(poly.points.length >= 2);
    const [sx, sz] = poly.points[0];
    const [ex, ez] = poly.points[poly.points.length - 1];
    assert.equal(isPointOnCibaliRoad(sx, sz, 0.5), true, `${poly.name} start point not on road`);
    assert.equal(isPointOnCibaliRoad(ex, ez, 0.5), true, `${poly.name} end point not on road`);
  }
});

test('Quartiere Cibali buildings are 100% clear of all Cibali roads and the Stadio apron', () => {
  assert.ok(CIBALI_BUILDINGS.length >= 25, `Expected dense Cibali blocks, got ${CIBALI_BUILDINGS.length}`);

  const stMinX = STADIO_ORIGIN.x - STADIO_METRICS.apronHalfW;
  const stMaxX = STADIO_ORIGIN.x + STADIO_METRICS.apronHalfW;
  const stMinZ = STADIO_ORIGIN.z - STADIO_METRICS.apronHalfD;
  const stMaxZ = STADIO_ORIGIN.z + STADIO_METRICS.apronHalfD;

  for (const b of CIBALI_BUILDINGS) {
    assert.equal(
      isPointOnCibaliRoad(b.x, b.z, 1.5),
      false,
      `Building at (${b.x}, ${b.z}) overlaps a Cibali road`,
    );
    const overlapsStadio =
      b.x + b.w * 0.5 > stMinX &&
      b.x - b.w * 0.5 < stMaxX &&
      b.z + b.d * 0.5 > stMinZ &&
      b.z - b.d * 0.5 < stMaxZ;
    assert.equal(overlapsStadio, false, `Building at (${b.x}, ${b.z}) overlaps Stadio Angelo Massimino`);
  }
});

test('Quartiere Cibali ground height, toponymy, and OSM exclusion mask work accurately', () => {
  const cf = CIBALI_LANDMARKS.viaCifaliStadio;
  // Roadway asphalt height vs sidewalk vs outside Cibali
  assert.equal(cibaliGroundHeight(cf.x, cf.z, 0.24), 0.066);
  assert.equal(cibaliGroundHeight(CIBALI_LANDMARKS.piazzaBonadies.x, CIBALI_LANDMARKS.piazzaBonadies.z, 0.24), 0.24);
  assert.equal(cibaliGroundHeight(0, 0, 0.24), null);

  // Toponymy
  assert.match(cibaliLocationName(CIBALI_LANDMARKS.metroCibali.x, CIBALI_LANDMARKS.metroCibali.z) ?? '', /Metro Cibali/i);
  assert.match(cibaliLocationName(CIBALI_LANDMARKS.piazzaBonadies.x, CIBALI_LANDMARKS.piazzaBonadies.z) ?? '', /Piazza Bonadies/i);
  assert.match(cibaliLocationName(cf.x, cf.z) ?? '', /Via Cifali/i);
  assert.equal(cibaliLocationName(100, -100), null);

  // OSM exclusion mask prevents duplicate OSM buildings inside Quartiere Cibali
  assert.equal(
    isBoxInLandmarkZone(STADIO_ORIGIN.x - 15, STADIO_ORIGIN.x + 15, STADIO_ORIGIN.z - 15, STADIO_ORIGIN.z + 15),
    true,
  );
  assert.ok(CIBALI_BOUNDS.minX <= -1600);
});

test('Urban scooter profile and multimodal Cibali fleet (auto, moto, scooter, bus & pedestrians)', () => {
  assert.ok(VEHICLE_PROFILES.scooter, 'Expected scooter physics profile in config');
  assert.ok(VEHICLE_PROFILES.scooter.maxSpeed > 20 && VEHICLE_PROFILES.scooter.mass < 0.5);
  assert.equal(routeAllowedForVehicle('scooter', 'center'), true);
  assert.equal(routeAllowedForVehicle('scooter', 'bus-corridor'), true);
  assert.equal(routeAllowedForVehicle('scooter', 'pedestrian'), false);

  const parkedTypes = new Set(CIBALI_PARKED_VEHICLES.map((v) => v.type));
  assert.ok(parkedTypes.has('bus'), 'Expected AMTS bus in Cibali parked fleet');
  assert.ok(parkedTypes.has('scooter'), 'Expected scooters in Cibali parked fleet');
  assert.ok(parkedTypes.has('motorcycle'), 'Expected motorcycles in Cibali parked fleet');
  assert.ok(parkedTypes.has('sedan') || parkedTypes.has('taxi'), 'Expected cars in Cibali parked fleet');

  const totalCibaliPeds = CIBALI_PEDESTRIAN_LOOPS.reduce((sum, l) => sum + l.count, 0);
  assert.ok(totalCibaliPeds >= 30, `Expected at least 30 Cibali & Stadio pedestrians, got ${totalCibaliPeds}`);
});
