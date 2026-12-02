import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { LANDMARK_BY_ID } from '../src/world/cataniaMasks';
import { STRUCTURE_BY_ID, specLocalToWorld } from '../src/world/cataniaRegistry';
import {
  STADIO_ORIGIN,
  STADIO_METRICS,
  STADIO_TELEPORT_POS,
  STADIO_CAMERA_PRESETS,
  stadioGroundHeight,
  stadioLocationName,
} from '../src/world/stadio/stadioLayout';

const STADIO_SPEC = STRUCTURE_BY_ID.stadio_massimino;
const stPt = (lx: number, lz: number) => specLocalToWorld(lx, lz, STADIO_SPEC);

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

    const infieldPt = stPt(38, 0);
    assert.equal(stadioGroundHeight(infieldPt.x, infieldPt.z), 0.33);

    const trackPt = stPt(44.5, 0);
    assert.equal(stadioGroundHeight(trackPt.x, trackPt.z), 0.30);

    const spediniY = stadioGroundHeight(STADIO_TELEPORT_POS[0], STADIO_TELEPORT_POS[1], 0.24);
    assert.equal(spediniY, 0.24);

    const cibalinoPt = stPt(STADIO_METRICS.cibalinoCenterX, STADIO_METRICS.cibalinoCenterZ);
    assert.equal(stadioGroundHeight(cibalinoPt.x, cibalinoPt.z), 0.28);

    // Far away (Piazza Duomo) must return null
    assert.equal(stadioGroundHeight(0, -30), null);
  });

  it('resolves Piazza Spedini, Via Cifali 50 Volti mural, Campo Cibalino, and stadium sectors', () => {
    assert.equal(
      stadioLocationName(STADIO_TELEPORT_POS[0], STADIO_TELEPORT_POS[1]),
      'Piazza Vincenzo Spedini · Stadio Angelo Massimino',
    );
    const cifaliPt = stPt(0, 48);
    assert.equal(
      stadioLocationName(cifaliPt.x, cifaliPt.z),
      'Via Cifali · Murales "50 Volti per il Cibali"',
    );
    const cibalinoPt = stPt(STADIO_METRICS.cibalinoCenterX, STADIO_METRICS.cibalinoCenterZ);
    assert.equal(
      stadioLocationName(cibalinoPt.x, cibalinoPt.z),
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
