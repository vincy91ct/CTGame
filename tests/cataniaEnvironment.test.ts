import test from 'node:test';
import assert from 'node:assert/strict';
import {
  altAzToWorldDir,
  buildFallbackCataniaWeather,
  classifySeaState,
  classifyWmoWeather,
  computeCataniaAstronomy,
  computeMoonPhase,
  getCataniaLocalTime,
  resolveEffectiveEnvironment,
} from '../src/world/CataniaEnvironmentData';

test('altAzToWorldDir aligns with Catania world axes (-Z North/Etna, +X East/Ionio, +Z South/Porto)', () => {
  const north = altAzToWorldDir(0, 0);
  assert.ok(Math.abs(north.x) < 1e-6 && Math.abs(north.y) < 1e-6 && Math.abs(north.z + 1) < 1e-6);

  const east = altAzToWorldDir(0, Math.PI / 2);
  assert.ok(Math.abs(east.x - 1) < 1e-6 && Math.abs(east.y) < 1e-6 && Math.abs(east.z) < 1e-6);

  const south = altAzToWorldDir(0, Math.PI);
  assert.ok(Math.abs(south.x) < 1e-6 && Math.abs(south.y) < 1e-6 && Math.abs(south.z - 1) < 1e-6);

  const zenith = altAzToWorldDir(Math.PI / 2, 0);
  assert.ok(Math.abs(zenith.y - 1) < 1e-6);
});

test('getCataniaLocalTime formats Europe/Rome winter (CET) and summer (CEST) hours accurately', () => {
  const winterUtc = new Date('2025-01-15T12:30:00Z'); // CET = UTC+1 -> 13:30
  const localW = getCataniaLocalTime(winterUtc);
  assert.equal(localW.hour, 13);
  assert.equal(localW.minute, 30);
  assert.equal(localW.timeStr, '13:30');

  const summerUtc = new Date('2025-07-15T12:30:00Z'); // CEST = UTC+2 -> 14:30
  const localS = getCataniaLocalTime(summerUtc);
  assert.equal(localS.hour, 14);
  assert.equal(localS.minute, 30);
  assert.equal(localS.timeStr, '14:30');
});

test('computeMoonPhase matches known astronomical Full Moon and New Moon dates', () => {
  // Exact astronomical Full Moon: 2025-01-13 22:27 UTC
  const full = computeMoonPhase(new Date('2025-01-13T22:27:00Z'));
  assert.ok(full.illumination > 0.98, `expected >0.98 illumination, got ${full.illumination}`);
  assert.equal(full.nameIt, 'Luna Piena');

  // Exact astronomical New Moon: 2025-01-29 12:36 UTC
  const newMoon = computeMoonPhase(new Date('2025-01-29T12:36:00Z'));
  assert.ok(newMoon.illumination < 0.03, `expected <0.03 illumination, got ${newMoon.illumination}`);
  assert.equal(newMoon.nameIt, 'Luna Nuova');

  // First Quarter: ~7.4 days after New Moon -> waxing, ~50% illuminated
  const firstQ = computeMoonPhase(new Date('2025-02-05T08:02:00Z'));
  assert.equal(firstQ.waxing, true);
  assert.ok(firstQ.illumination > 0.4 && firstQ.illumination < 0.6);
});

test('computeCataniaAstronomy yields high southern sun at noon and deep night at midnight', () => {
  const summerNoonUtc = new Date('2025-06-21T11:00:00Z'); // ~13:00 CEST (Catania solar noon)
  const noon = computeCataniaAstronomy(summerNoonUtc);
  assert.ok(noon.sunAltitudeRad > 1.15, `expected high summer noon sun, got ${noon.sunAltitudeRad} rad`);
  assert.ok(noon.dayFactor > 0.99);
  assert.equal(noon.nightFactor, 0);
  assert.ok(noon.sunDir.z > 0, 'Catania noon sun should shine from the South (+Z)');

  const midnightUtc = new Date('2025-06-21T23:00:00Z'); // 01:00 CEST
  const night = computeCataniaAstronomy(midnightUtc);
  assert.ok(night.sunAltitudeRad < -0.25);
  assert.equal(night.dayFactor, 0);
  assert.equal(night.nightFactor, 1);
  assert.equal(night.phaseLabelIt, 'Notte');
});

test('classifyWmoWeather and classifySeaState map meteorological codes and Ionian swell heights', () => {
  assert.equal(classifyWmoWeather(0).kind, 'clear');
  assert.equal(classifyWmoWeather(45).kind, 'fog');
  assert.equal(classifyWmoWeather(63).kind, 'rain');
  assert.equal(classifyWmoWeather(95).kind, 'storm');

  assert.equal(classifySeaState(0.15).kind, 'calm');
  assert.equal(classifySeaState(0.55).kind, 'slight');
  assert.equal(classifySeaState(1.4).kind, 'moderate');
  assert.equal(classifySeaState(2.3).kind, 'rough');
  assert.equal(classifySeaState(3.4).kind, 'very_rough');
});

test('resolveEffectiveEnvironment respects liveSync vs manual preview overrides', () => {
  const refDate = new Date('2025-04-12T12:00:00Z');
  const live = buildFallbackCataniaWeather(refDate);

  const liveEnv = resolveEffectiveEnvironment(refDate, live, {
    liveSync: true,
    timePreset: 'night',
    weatherPreset: 'storm',
    seaPreset: 'very_rough',
  });
  assert.equal(liveEnv.isLive, true);
  assert.equal(liveEnv.weather.weatherKind, live.weatherKind);
  assert.ok(liveEnv.astronomy.dayFactor > 0.95);

  const simEnv = resolveEffectiveEnvironment(refDate, live, {
    liveSync: false,
    timePreset: 'night',
    weatherPreset: 'storm',
    seaPreset: 'very_rough',
  });
  assert.equal(simEnv.isLive, false);
  assert.equal(simEnv.weather.weatherKind, 'storm');
  assert.equal(simEnv.weather.seaState, 'very_rough');
  assert.ok(simEnv.weather.waveHeightM >= 3.0);
  assert.equal(simEnv.astronomy.nightFactor, 1);
});
