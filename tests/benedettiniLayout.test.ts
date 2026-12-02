import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { LANDMARK_BY_ID } from '../src/world/cataniaMasks';
import { STRUCTURE_BY_ID, specLocalToWorld } from '../src/world/cataniaRegistry';
import {
  BENEDETTINI_CAMERA_PRESETS,
  BENEDETTINI_METRICS,
  BENEDETTINI_ORIGIN,
  benedettiniGroundHeight,
  benedettiniLocationName,
  isInBenedettiniZone,
} from '../src/world/benedettini/benedettiniLayout';
import { getGroundHeight, getLocationName } from '../src/world/City';

const BEN_SPEC = STRUCTURE_BY_ID.benedettini;
const bp = (lx: number, lz: number) => specLocalToWorld(lx, lz, BEN_SPEC);

describe('Piazza Dante & Monastero dei Benedettini modular layout', () => {
  it('anchors cleanly to LANDMARK_BY_ID.benedettini', () => {
    const lm = LANDMARK_BY_ID.benedettini;
    assert.equal(BENEDETTINI_ORIGIN.x, lm.x);
    assert.equal(BENEDETTINI_ORIGIN.z, lm.z);
    assert.equal(isInBenedettiniZone(lm.x, lm.z), true);
    assert.equal(isInBenedettiniZone(-7, -31.125), false); // Piazza del Duomo outside
  });

  it('computes smooth walkable heights across Piazza Dante, Sagrato stairs, Cloisters, Giardino dei Novizi, and Giardino Pensile', () => {
    const M = BENEDETTINI_METRICS;

    // Lower Piazza Dante semicircle
    const pDante = bp(38, 6);
    assert.equal(benedettiniGroundHeight(pDante.x, pDante.z), M.piazzaY);

    // Monotonic climb up the sweeping monumental Sagrato staircase (lx = 28.5 -> 22.5)
    const sBot = bp(28.5, 9);
    const sMid = bp(25.5, 9);
    const sTop = bp(22.4, 9);
    const yBottom = benedettiniGroundHeight(sBot.x, sBot.z)!;
    const yMid = benedettiniGroundHeight(sMid.x, sMid.z)!;
    const yTop = benedettiniGroundHeight(sTop.x, sTop.z)!;
    assert.ok(yBottom < yMid && yMid < yTop, `Expected monotonic stair climb (${yBottom} < ${yMid} < ${yTop})`);
    assert.ok(Math.abs(yTop - M.sagratoY) < 0.05);

    // Walkable Chiostro di Levante, Chiostro di Ponente & Giardino dei Novizi
    const pLev = bp(M.chiostroLevante.cx, M.chiostroLevante.cz);
    const pPon = bp(M.chiostroPonente.cx, M.chiostroPonente.cz);
    const pNov = bp(M.giardinoNovizi.cx, M.giardinoNovizi.cz);
    assert.equal(benedettiniGroundHeight(pLev.x, pLev.z), M.cloisterY);
    assert.equal(benedettiniGroundHeight(pPon.x, pPon.z), M.cloisterY);
    assert.equal(benedettiniGroundHeight(pNov.x, pNov.z), M.cloisterY);

    // Smooth climb up West staircase from Chiostro di Ponente (1.65) -> Giardino Pensile (2.65)
    const pPenBot = bp(-38.6, -27);
    const pPenMid = bp(-40.75, -27);
    const pPenTop = bp(-51.5, -33.5);
    const yPenBot = benedettiniGroundHeight(pPenBot.x, pPenBot.z)!;
    const yPenMid = benedettiniGroundHeight(pPenMid.x, pPenMid.z)!;
    const yPenTop = benedettiniGroundHeight(pPenTop.x, pPenTop.z)!;
    assert.ok(yPenBot < yPenMid && yPenMid < yPenTop, `Expected monotonic Giardino Pensile climb (${yPenBot} < ${yPenMid} < ${yPenTop})`);
    assert.equal(yPenTop, M.giardinoPensileY);

    // Strictly null outside precinct so Hero Zones are never overwritten
    assert.equal(benedettiniGroundHeight(-7, -31.125), null);
    assert.equal(benedettiniLocationName(-7, -31.125), null);
  });

  it('resolves authentic Italian toponymy across every monument, cloister, and garden sub-zone', () => {
    const M = BENEDETTINI_METRICS;

    const pDante = bp(38, 4);
    const pEsedra = bp(61, 4);
    const pSagrato = bp(21, 9);
    const pChiesa = bp(2, 9);
    const pLev = bp(M.chiostroLevante.cx, M.chiostroLevante.cz);
    const pPon = bp(M.chiostroPonente.cx, M.chiostroPonente.cz);
    const pNov = bp(M.giardinoNovizi.cx, M.giardinoNovizi.cz);
    const pPen = bp(M.giardinoPensile.cx, M.giardinoPensile.cz);

    assert.equal(benedettiniLocationName(pDante.x, pDante.z), 'Piazza Dante Alighieri');
    assert.ok((benedettiniLocationName(pEsedra.x, pEsedra.z) ?? '').includes('Esedra'));
    assert.ok((benedettiniLocationName(pSagrato.x, pSagrato.z) ?? '').includes('Sagrato'));
    assert.ok((benedettiniLocationName(pChiesa.x, pChiesa.z) ?? '').includes("San Nicolò l'Arena"));
    assert.ok((benedettiniLocationName(pLev.x, pLev.z) ?? '').includes('Chiostro di Levante'));
    assert.ok((benedettiniLocationName(pPon.x, pPon.z) ?? '').includes('Chiostro di Ponente'));
    assert.ok((benedettiniLocationName(pNov.x, pNov.z) ?? '').includes('Giardino dei Novizi'));
    assert.ok((benedettiniLocationName(pPen.x, pPen.z) ?? '').includes('Giardino Pensile'));

    // City.ts delegates seamlessly to Benedettini groundHeight & locationName
    assert.equal(getGroundHeight(pPen.x, pPen.z), M.giardinoPensileY);
    assert.ok(getLocationName(pLev.x, pLev.z).includes('Chiostro di Levante'));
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
