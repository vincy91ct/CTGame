import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LUNGOMARE_CAMERA_PRESETS,
  LUNGOMARE_EXCLUSION_BOXES,
  LUNGOMARE_METRICS,
  LUNGOMARE_SOLARIUMS,
  LUNGOMARE_STATIONS,
  lungomareGroundHeight,
  lungomareLocationName,
} from '../src/world/lungomare/lungomareLayout';

test('Lungomare coastal stations are ordered monotonically south to north along the Ionian coast', () => {
  const zs = [
    LUNGOMARE_STATIONS.sanGiovanniLiCuti.zCenter,
    LUNGOMARE_STATIONS.piazzaEuropa.centerZ,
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
  // Coastal avenue & bike lane
  assert.equal(lungomareGroundHeight(LUNGOMARE_METRICS.roadX, -710), LUNGOMARE_METRICS.roadY);
  assert.equal(lungomareGroundHeight(LUNGOMARE_METRICS.cycleLaneX, -710), LUNGOMARE_METRICS.cycleY);
  assert.equal(lungomareGroundHeight(LUNGOMARE_METRICS.promenadeX, -710), LUNGOMARE_METRICS.promenadeY);

  // San Giovanni Li Cuti volcanic black-sand beach slopes downward toward sea
  const beachNear = lungomareGroundHeight(953, -424);
  const beachSeaward = lungomareGroundHeight(970, -424);
  assert.ok(beachNear !== null && beachSeaward !== null && beachSeaward < beachNear);

  // Solarium wooden decks sit safely above Ionian sea mean level
  for (const sol of LUNGOMARE_SOLARIUMS) {
    const y = lungomareGroundHeight((sol.deckX0 + sol.deckX1) * 0.5, sol.zCenter);
    assert.equal(y, sol.deckY);
    assert.ok(y! > 0.3, 'Solarium deck must remain above wave crests');
  }

  // Ognina protective breakwater pier sits safely above sea level
  const og = LUNGOMARE_STATIONS.porticcioloOgnina;
  assert.equal(lungomareGroundHeight(og.harborOuterX - 4, og.zCenter), og.breakwaterY);

  // Inland Hero Zones (Piazza Duomo, Piazza Trento) return null so Hero Zones remain untouched
  assert.equal(lungomareGroundHeight(0, 0), null);
  assert.equal(lungomareGroundHeight(190, -645), null);
});

test('lungomareLocationName resolves exact Italian toponymy for each coastal district', () => {
  assert.match(lungomareLocationName(922, -424) ?? '', /San Giovanni Li Cuti/i);
  assert.match(lungomareLocationName(962, -424) ?? '', /Spiaggia Nera/i);
  assert.match(lungomareLocationName(942, -546) ?? '', /Belvedere Leonardo Sciascia/i);
  assert.match(lungomareLocationName(922, -666) ?? '', /Monumento ai Caduti/i);
  assert.match(lungomareLocationName(962, -748) ?? '', /Solarium/i);
  assert.match(lungomareLocationName(920, -864) ?? '', /Piazza Nettuno/i);
  assert.match(lungomareLocationName(944, -960) ?? '', /Viale Artale Alagona/i);
  assert.match(lungomareLocationName(985, -1178) ?? '', /Porticciolo di Ognina/i);
  assert.match(lungomareLocationName(922, -1245) ?? '', /Piazza Mancini Battaglia/i);
  assert.match(lungomareLocationName(946, -1380) ?? '', /Scogliera/i);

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
