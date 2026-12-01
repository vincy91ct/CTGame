import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { LANDMARK_BY_ID } from '../src/world/cataniaMasks';
import {
  STADIO_ORIGIN,
  STADIO_METRICS,
  STADIO_TELEPORT_POS,
  STADIO_CAMERA_PRESETS,
  stadioGroundHeight,
  stadioLocationName,
} from '../src/world/stadio/stadioLayout';

describe('Stadio Angelo Massimino modular layout', () => {
  it('anchors cleanly to LANDMARK_BY_ID.stadio_massimino', () => {
    const lm = LANDMARK_BY_ID.stadio_massimino;
    assert.equal(STADIO_ORIGIN.x, lm.x);
    assert.equal(STADIO_ORIGIN.z, lm.z);
    assert.ok(STADIO_METRICS.apronHalfW <= lm.halfW);
    assert.ok(STADIO_METRICS.apronHalfD <= lm.halfD);
  });

  it('computes accurate ground heights across pitch, track, Piazza Spedini, Cibalino, and returns null outside', () => {
    const pitchY = stadioGroundHeight(STADIO_ORIGIN.x, STADIO_ORIGIN.z);
    assert.equal(pitchY, 0.36);

    const infieldY = stadioGroundHeight(STADIO_ORIGIN.x + 38, STADIO_ORIGIN.z);
    assert.equal(infieldY, 0.33);

    const trackY = stadioGroundHeight(STADIO_ORIGIN.x + 44.5, STADIO_ORIGIN.z);
    assert.equal(trackY, 0.30);

    const spediniY = stadioGroundHeight(STADIO_TELEPORT_POS[0], STADIO_TELEPORT_POS[1], 0.24);
    assert.equal(spediniY, 0.24);

    const cibalinoY = stadioGroundHeight(
      STADIO_ORIGIN.x + STADIO_METRICS.cibalinoCenterX,
      STADIO_ORIGIN.z + STADIO_METRICS.cibalinoCenterZ,
    );
    assert.equal(cibalinoY, 0.28);

    // Far away (Piazza Duomo) must return null
    assert.equal(stadioGroundHeight(0, -30), null);
  });

  it('resolves Piazza Spedini, Via Cifali 50 Volti mural, Campo Cibalino, and stadium sectors', () => {
    assert.equal(
      stadioLocationName(STADIO_TELEPORT_POS[0], STADIO_TELEPORT_POS[1]),
      'Piazza Vincenzo Spedini · Stadio Angelo Massimino',
    );
    assert.equal(
      stadioLocationName(STADIO_ORIGIN.x, STADIO_ORIGIN.z + 48),
      'Via Cifali · Murales "50 Volti per il Cibali"',
    );
    assert.equal(
      stadioLocationName(
        STADIO_ORIGIN.x + STADIO_METRICS.cibalinoCenterX,
        STADIO_ORIGIN.z + STADIO_METRICS.cibalinoCenterZ,
      ),
      'Campo Cibalino · Stadio Angelo Massimino',
    );
    assert.equal(
      stadioLocationName(STADIO_ORIGIN.x, STADIO_ORIGIN.z),
      'Stadio Angelo Massimino · Campo di Gioco',
    );
    assert.equal(stadioLocationName(0, -30), null);
  });

  it('exposes valid aerial & Street View presets with safe fast-travel coordinates', () => {
    assert.ok(STADIO_CAMERA_PRESETS.length >= 2);
    for (const p of STADIO_CAMERA_PRESETS) {
      assert.equal(p.pos.length, 3);
      assert.equal(p.target.length, 3);
      assert.equal(p.teleportPos.length, 2);
      const y = stadioGroundHeight(p.teleportPos[0], p.teleportPos[1]);
      assert.ok(y !== null && y >= 0.2);
    }
  });
});
