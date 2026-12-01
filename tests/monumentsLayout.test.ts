import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isPointInPortaGaribaldiArch,
  isPointInUrsinoCourtyard,
  MONUMENT_CAMERA_PRESETS,
  MONUMENT_METRICS,
  MONUMENT_ORIGINS,
  monumentsGroundHeight,
  monumentsLocationName,
} from '../src/world/monuments/monumentsLayout';

describe('monumentsLayout — 4 High-Detail Catania Monument Plazas', () => {
  it('resolves Castello Ursino walkable north bridge, inner courtyard, moat, and plaza elevations', () => {
    const u = MONUMENT_ORIGINS.castelloUrsino;
    const m = MONUMENT_METRICS.ursino;

    // Inner Swabian courtyard is walkable and elevated
    assert.equal(isPointInUrsinoCourtyard(u.x, u.z), true);
    assert.equal(monumentsGroundHeight(u.x, u.z), m.courtyardY);
    assert.equal(monumentsLocationName(u.x, u.z), 'Castello Ursino · Corte Interna');

    // North stone drawbridge spans the moat cleanly
    assert.equal(isPointInUrsinoCourtyard(u.x, u.z - 14.0), true);
    assert.equal(monumentsGroundHeight(u.x, u.z - 14.0), m.bridgeY);
    assert.equal(monumentsLocationName(u.x, u.z - 14.0), 'Castello Ursino · Ponte Nord');

    // Dry volcanic moat outside bridge & keep is sunken
    assert.equal(isPointInUrsinoCourtyard(u.x + 16.5, u.z), false);
    assert.equal(monumentsGroundHeight(u.x + 16.5, u.z), m.moatY);

    // Outer Piazza Federico di Svevia promenade
    assert.equal(monumentsGroundHeight(u.x, u.z - 25.0), m.plazaY);
    assert.equal(monumentsLocationName(u.x, u.z - 25.0), 'Piazza Federico di Svevia · Castello Ursino');
  });

  it('resolves Teatro Massimo Bellini grand staircase ramp, plinth, and Piazza Vincenzo Bellini', () => {
    const t = MONUMENT_ORIGINS.teatroMassimo;
    const m = MONUMENT_METRICS.teatro;

    assert.equal(monumentsGroundHeight(t.x, t.z), m.plinthY);
    assert.equal(monumentsLocationName(t.x, t.z), 'Teatro Massimo Bellini');

    // Midpoint on south entrance stairs smoothly ramps between plazaY and plinthY
    const stairY = monumentsGroundHeight(t.x, t.z + 17.8);
    assert.ok(stairY !== null && stairY > m.plazaY && stairY < m.plinthY);

    // South piazza salon
    assert.equal(monumentsGroundHeight(t.x, t.z + 24.5), m.plazaY);
    assert.equal(monumentsLocationName(t.x, t.z + 24.5), 'Piazza Vincenzo Bellini · Teatro Massimo');
  });

  it('keeps Porta Garibaldi central triumphal arch open at road asphalt height (0.066m)', () => {
    const p = MONUMENT_ORIGINS.portaGaribaldi;

    // Center of Via Garibaldi passing through the arch
    assert.equal(isPointInPortaGaribaldiArch(p.x, p.z), true);
    assert.equal(monumentsGroundHeight(p.x, p.z), 0.066);
    assert.equal(monumentsLocationName(p.x, p.z), 'Porta Garibaldi (Il Fortino)');

    // Side zebra-striped masonry wings sit on raised stone aprons outside the arch
    assert.equal(isPointInPortaGaribaldiArch(p.x, p.z + 8.0), false);
    assert.equal(monumentsGroundHeight(p.x, p.z + 8.0), 0.22);

    // Piazza Palestro to the west (1:1 georeferenced coordinates)
    const pg = MONUMENT_METRICS.portaGaribaldi;
    assert.equal(monumentsLocationName(pg.palestroGardenCenterX, pg.palestroGardenCenterZ), 'Piazza Palestro · Il Fortino');
  });

  it('resolves Stazione Centrale, Fontana del Ratto di Proserpina, Metro Catania, and Le Ciminiere', () => {
    const s = MONUMENT_ORIGINS.stazioneCentrale;
    const m = MONUMENT_METRICS.stazione;
    const c = MONUMENT_ORIGINS.leCiminiere;

    // Fontana del Ratto di Proserpina centerpiece
    assert.equal(monumentsGroundHeight(m.proserpinaWorldX, m.proserpinaWorldZ), 0.46);
    assert.equal(
      monumentsLocationName(m.proserpinaWorldX, m.proserpinaWorldZ),
      'Fontana del Ratto di Proserpina · Piazza Papa Giovanni XXIII',
    );

    // Metro Catania wave canopies
    assert.equal(
      monumentsLocationName(m.metroWorldX, m.metroWorldZ),
      'Metro Catania · Stazione Centrale',
    );

    // Rear railway platforms inside terminal
    assert.equal(monumentsGroundHeight(s.x, s.z + 12), m.platformY);
    assert.equal(monumentsLocationName(s.x, s.z + 12), 'Stazione Centrale di Catania');

    // Le Ciminiere exhibition complex
    assert.equal(monumentsGroundHeight(c.x, c.z), MONUMENT_METRICS.ciminiere.plazaY);
    assert.equal(monumentsLocationName(c.x, c.z), 'Le Ciminiere · Viale Africa');

    // Far away outside all monument footprints returns null
    assert.equal(monumentsGroundHeight(0, 0), null);
    assert.equal(monumentsLocationName(0, 0), null);
  });

  it('exposes 5 valid, distinct Director camera presets with safe ground-level teleport positions', () => {
    assert.equal(MONUMENT_CAMERA_PRESETS.length, 5);
    const ids = new Set(MONUMENT_CAMERA_PRESETS.map((p) => p.id));
    assert.equal(ids.size, 5);

    for (const preset of MONUMENT_CAMERA_PRESETS) {
      assert.ok(preset.name.length > 0 && preset.shortName.length > 0);
      for (const n of [...preset.pos, ...preset.target, ...preset.teleportPos]) {
        assert.equal(Number.isFinite(n), true, `Non-finite coordinate in preset ${preset.id}`);
      }
      assert.ok(preset.pos[1] >= 10 && preset.pos[1] <= 35, `Camera height out of framing range for ${preset.id}`);
    }
  });
});
