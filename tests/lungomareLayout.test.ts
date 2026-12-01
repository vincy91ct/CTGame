import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LUNGOMARE_CAMERA_PRESETS,
  LUNGOMARE_EXCLUSION_BOXES,
  LUNGOMARE_METRICS,
  LUNGOMARE_SOLARIUMS,
  LUNGOMARE_STATIONS,
  lungomareGroundHeight,
  lungomareLocalToWorld,
  lungomareLocationName,
} from '../src/world/lungomare/lungomareLayout';

test('Lungomare coastal stations are ordered monotonically south to north along the Ionian coast', () => {
  const zs = [
    LUNGOMARE_STATIONS.sanGiovanniLiCuti.zCenter,
    LUNGOMARE_STATIONS.piazzaEuropa.belvedereZ,
    LUNGOMARE_STATIONS.monumentoCaduti.zCenter,
    LUNGOMARE_SOLARIUMS[0].zCenter,
    LUNGOMARE_STATIONS.piazzaNettuno.zCenter,
    LUNGOMARE_SOLARIUMS[1].zCenter,
    LUNGOMARE_STATIONS.porticcioloOgnina.zCenter,
  ];
  for (let i = 1; i < zs.length; i++) {
    assert.ok(zs[i] < zs[i - 1], `Expected station ${i} (z=${zs[i]}) to lie north of station ${i - 1} (z=${zs[i - 1]})`);
  }
});

test('lungomareGroundHeight returns accurate elevations across road, bike lane, promenade, beach, solarium, and Ognina harbor', () => {
  const h = (lx: number, lz: number) => {
    const w = lungomareLocalToWorld(lx, lz);
    return lungomareGroundHeight(w.x, w.z);
  };

  // Coastal avenue & bike lane
  assert.equal(h(LUNGOMARE_METRICS.roadX, -710), LUNGOMARE_METRICS.roadY);
  assert.equal(h(LUNGOMARE_METRICS.cycleLaneX, -710), LUNGOMARE_METRICS.cycleY);
  assert.equal(h(LUNGOMARE_METRICS.promenadeX, -710), LUNGOMARE_METRICS.promenadeY);

  // San Giovanni Li Cuti volcanic black-sand beach slopes downward toward sea
  const lc = LUNGOMARE_STATIONS.sanGiovanniLiCuti;
  const beachNear = h(953, lc.zCenter);
  const beachSeaward = h(970, lc.zCenter);
  assert.ok(beachNear !== null && beachSeaward !== null && beachSeaward < beachNear);

  // Solarium wooden decks sit safely above Ionian sea mean level
  for (const sol of LUNGOMARE_SOLARIUMS) {
    const y = h((sol.deckX0 + sol.deckX1) * 0.5, sol.zCenter);
    assert.equal(y, sol.deckY);
    assert.ok(y! > 0.3, 'Solarium deck must remain above wave crests');
  }

  // Ognina protective breakwater pier sits safely above sea level
  const og = LUNGOMARE_STATIONS.porticcioloOgnina;
  assert.equal(h(og.harborOuterX - 4, og.zCenter), og.breakwaterY);

  // Inland Hero Zones (Piazza Duomo, Piazza Trento) return null so Hero Zones remain untouched
  assert.equal(lungomareGroundHeight(0, 0), null);
  assert.equal(lungomareGroundHeight(370, -1330), null);
});

test('lungomareLocationName resolves exact Italian toponymy for each coastal district', () => {
  const loc = (lx: number, lz: number) => {
    const w = lungomareLocalToWorld(lx, lz);
    return lungomareLocationName(w.x, w.z) ?? '';
  };

  const lc = LUNGOMARE_STATIONS.sanGiovanniLiCuti;
  const eu = LUNGOMARE_STATIONS.piazzaEuropa;
  const mc = LUNGOMARE_STATIONS.monumentoCaduti;
  const pn = LUNGOMARE_STATIONS.piazzaNettuno;
  const og = LUNGOMARE_STATIONS.porticcioloOgnina;

  assert.match(loc(922, lc.zCenter), /San Giovanni Li Cuti/i);
  assert.match(loc(962, lc.zCenter), /Spiaggia Nera/i);
  assert.match(loc(942, eu.belvedereZ), /Belvedere Leonardo Sciascia/i);
  assert.match(loc(922, mc.zCenter), /Monumento ai Caduti/i);
  assert.match(loc(962, LUNGOMARE_SOLARIUMS[0].zCenter), /Solarium/i);
  assert.match(loc(920, pn.zCenter), /Piazza Nettuno/i);
  assert.match(loc(944, -1400), /Viale Artale Alagona/i);
  assert.match(loc(985, og.zCenter), /Porticciolo di Ognina/i);
  assert.match(loc(922, og.manciniZ), /Piazza Mancini Battaglia/i);
  assert.match(loc(946, og.zMin - 90), /Scogliera/i);

  // Inland Hero Zones return null
  assert.equal(lungomareLocationName(0, -100), null);
  assert.equal(lungomareLocationName(420, -600), null);
});

test('exclusion boxes and camera presets are valid and non-empty', () => {
  assert.ok(LUNGOMARE_EXCLUSION_BOXES.length >= 4);
  assert.ok(LUNGOMARE_CAMERA_PRESETS.length >= 4);
  for (const box of LUNGOMARE_EXCLUSION_BOXES) {
    assert.ok(box.maxX > box.minX && box.maxZ > box.minZ);
  }
});
