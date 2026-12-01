import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { LANDMARK_BY_ID } from '../src/world/cataniaMasks';
import {
  BENEDETTINI_CAMERA_PRESETS,
  BENEDETTINI_METRICS,
  BENEDETTINI_ORIGIN,
  benedettiniGroundHeight,
  benedettiniLocationName,
  isInBenedettiniZone,
} from '../src/world/benedettini/benedettiniLayout';
import { getGroundHeight, getLocationName } from '../src/world/City';

describe('Piazza Dante & Monastero dei Benedettini modular layout', () => {
  it('anchors cleanly to LANDMARK_BY_ID.benedettini', () => {
    const lm = LANDMARK_BY_ID.benedettini;
    assert.equal(BENEDETTINI_ORIGIN.x, lm.x);
    assert.equal(BENEDETTINI_ORIGIN.z, lm.z);
    assert.equal(isInBenedettiniZone(lm.x, lm.z), true);
    assert.equal(isInBenedettiniZone(-7, -31.125), false); // Piazza del Duomo outside
  });

  it('computes smooth walkable heights across Piazza Dante, Sagrato stairs, Cloisters, Giardino dei Novizi, and Giardino Pensile', () => {
    const ox = BENEDETTINI_ORIGIN.x;
    const oz = BENEDETTINI_ORIGIN.z;
    const M = BENEDETTINI_METRICS;

    // Lower Piazza Dante semicircle
    assert.equal(benedettiniGroundHeight(ox + 38, oz + 6), M.piazzaY);

    // Monotonic climb up the sweeping monumental Sagrato staircase (lx = 28.5 -> 22.5)
    const yBottom = benedettiniGroundHeight(ox + 28.5, oz + 9)!;
    const yMid = benedettiniGroundHeight(ox + 25.5, oz + 9)!;
    const yTop = benedettiniGroundHeight(ox + 22.4, oz + 9)!;
    assert.ok(yBottom < yMid && yMid < yTop, `Expected monotonic stair climb (${yBottom} < ${yMid} < ${yTop})`);
    assert.ok(Math.abs(yTop - M.sagratoY) < 0.05);

    // Walkable Chiostro di Levante, Chiostro di Ponente & Giardino dei Novizi
    assert.equal(benedettiniGroundHeight(ox + M.chiostroLevante.cx, oz + M.chiostroLevante.cz), M.cloisterY);
    assert.equal(benedettiniGroundHeight(ox + M.chiostroPonente.cx, oz + M.chiostroPonente.cz), M.cloisterY);
    assert.equal(benedettiniGroundHeight(ox + M.giardinoNovizi.cx, oz + M.giardinoNovizi.cz), M.cloisterY);

    // Smooth climb up West staircase from Chiostro di Ponente (1.65) -> Giardino Pensile (2.65)
    const yPenBot = benedettiniGroundHeight(ox - 38.6, oz - 27)!;
    const yPenMid = benedettiniGroundHeight(ox - 40.75, oz - 27)!;
    const yPenTop = benedettiniGroundHeight(ox - 51.5, oz - 33.5)!;
    assert.ok(yPenBot < yPenMid && yPenMid < yPenTop, `Expected monotonic Giardino Pensile climb (${yPenBot} < ${yPenMid} < ${yPenTop})`);
    assert.equal(yPenTop, M.giardinoPensileY);

    // Strictly null outside precinct so Hero Zones are never overwritten
    assert.equal(benedettiniGroundHeight(-7, -31.125), null);
    assert.equal(benedettiniLocationName(-7, -31.125), null);
  });

  it('resolves authentic Italian toponymy across every monument, cloister, and garden sub-zone', () => {
    const ox = BENEDETTINI_ORIGIN.x;
    const oz = BENEDETTINI_ORIGIN.z;
    const M = BENEDETTINI_METRICS;

    assert.equal(benedettiniLocationName(ox + 38, oz + 4), 'Piazza Dante Alighieri');
    assert.ok((benedettiniLocationName(ox + 61, oz + 4) ?? '').includes('Esedra'));
    assert.ok((benedettiniLocationName(ox + 21, oz + 9) ?? '').includes('Sagrato'));
    assert.ok((benedettiniLocationName(ox + 2, oz + 9) ?? '').includes("San Nicolò l'Arena"));
    assert.ok((benedettiniLocationName(ox + M.chiostroLevante.cx, oz + M.chiostroLevante.cz) ?? '').includes('Chiostro di Levante'));
    assert.ok((benedettiniLocationName(ox + M.chiostroPonente.cx, oz + M.chiostroPonente.cz) ?? '').includes('Chiostro di Ponente'));
    assert.ok((benedettiniLocationName(ox + M.giardinoNovizi.cx, oz + M.giardinoNovizi.cz) ?? '').includes('Giardino dei Novizi'));
    assert.ok((benedettiniLocationName(ox + M.giardinoPensile.cx, oz + M.giardinoPensile.cz) ?? '').includes('Giardino Pensile'));

    // City.ts delegates seamlessly to Benedettini groundHeight & locationName
    assert.equal(getGroundHeight(ox + M.giardinoPensile.cx, oz + M.giardinoPensile.cz), M.giardinoPensileY);
    assert.ok(getLocationName(ox + M.chiostroLevante.cx, oz + M.chiostroLevante.cz).includes('Chiostro di Levante'));
  });

  it('exposes valid camera & fast-travel presets inside Piazza Dante, Cloisters, and Gardens', () => {
    assert.equal(BENEDETTINI_CAMERA_PRESETS.length, 3);
    for (const p of BENEDETTINI_CAMERA_PRESETS) {
      const [tx, tz] = p.teleportPos;
      assert.equal(isInBenedettiniZone(tx, tz), true, `${p.id} teleport must lie inside Benedettini zone`);
      assert.ok(benedettiniGroundHeight(tx, tz) !== null, `${p.id} teleport must resolve walkable ground`);
    }
  });
});
