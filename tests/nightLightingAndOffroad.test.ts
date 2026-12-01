import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CATANIA_MONUMENT_FLOODLIGHTS,
  CataniaNightLighting,
  computeUrbanNightFactor,
  type StreetlampAnchor,
} from '../src/graphics/CataniaNightLighting';
import { CATANIA_Z, etneaLocalToWorld } from '../src/world/duomoEtneaLayout';
import { LUNGOMARE_METRICS, LUNGOMARE_STATIONS, lungomareLocalToWorld } from '../src/world/lungomare/lungomareLayout';
import { LANDMARK_BY_ID } from '../src/world/cataniaMasks';
import { CONFIG, VEHICLE_PROFILES } from '../src/config';

describe('Catania Night Lighting & Minimal Off-Road Speed Loss', () => {
  it('illuminates Piazza del Duomo, historic streets, and iconic monuments brightly at night while keeping coast & large unlit green parks dark', () => {
    const duomo = etneaLocalToWorld(0, CATANIA_Z.duomoCenter);
    const universita = etneaLocalToWorld(0, CATANIA_Z.piazzaUniversita);
    const ursino = LANDMARK_BY_ID.castello_ursino;

    // Naturally dark areas: Ionian volcanic coast / sea, inner Villa Bellini green lawn, Parco Gioeni, unlit outer green
    const darkCoast = lungomareLocalToWorld(
      LUNGOMARE_METRICS.coastX + 18,
      LUNGOMARE_STATIONS.piazzaNettuno.zCenter,
    );
    const innerVillaBellini = etneaLocalToWorld(-68, CATANIA_Z.villaBelliniCenter - 40);
    const parcoGioeni = etneaLocalToWorld(-36, -2640);
    const unlitOuterGreen = { x: -1750, z: -1850 };

    const fDuomo = computeUrbanNightFactor(duomo.x, duomo.z, 6, 8);
    const fUni = computeUrbanNightFactor(universita.x, universita.z, 5, 10);
    const fUrsino = computeUrbanNightFactor(ursino.x, ursino.z, 4, 14);

    const fCoast = computeUrbanNightFactor(darkCoast.x, darkCoast.z, 0, 200);
    const fBelliniPark = computeUrbanNightFactor(innerVillaBellini.x, innerVillaBellini.z, 0, 80);
    const fParcoGioeni = computeUrbanNightFactor(parcoGioeni.x, parcoGioeni.z, 0, 260);
    const fOuterGreen = computeUrbanNightFactor(unlitOuterGreen.x, unlitOuterGreen.z, 0, 900);

    assert.ok(fDuomo >= 0.9, `Piazza del Duomo should be brightly lit at night (got ${fDuomo.toFixed(2)})`);
    assert.ok(fUni >= 0.9, `Piazza Università should be brightly lit at night (got ${fUni.toFixed(2)})`);
    assert.ok(fUrsino >= 0.85, `Castello Ursino should be well lit at night (got ${fUrsino.toFixed(2)})`);

    assert.ok(fCoast <= 0.18, `Ionian coast/sea should remain dark at night (got ${fCoast.toFixed(2)})`);
    assert.ok(fBelliniPark <= 0.22, `Inner Villa Bellini green park should stay dark at night (got ${fBelliniPark.toFixed(2)})`);
    assert.ok(fParcoGioeni <= 0.20, `Parco Gioeni should stay dark at night (got ${fParcoGioeni.toFixed(2)})`);
    assert.ok(fOuterGreen <= 0.22, `Unlit outer green areas should stay dark at night (got ${fOuterGreen.toFixed(2)})`);
  });

  it('activates dynamic pooled streetlamp & monument floodlights in the city and powers them down on the dark coast', () => {
    assert.ok(
      CATANIA_MONUMENT_FLOODLIGHTS.length >= 16,
      `Expected >= 16 monument floodlight anchors, got ${CATANIA_MONUMENT_FLOODLIGHTS.length}`,
    );

    const duomo = etneaLocalToWorld(0, CATANIA_Z.duomoCenter);
    const sampleLamps: StreetlampAnchor[] = [
      { x: duomo.x - 8, y: 0.42, z: duomo.z - 6, lampY: 5.6, isModern: false },
      { x: duomo.x + 12, y: 0.42, z: duomo.z - 8, lampY: 5.6, isModern: false },
      { x: duomo.x - 10, y: 0.42, z: duomo.z + 14, lampY: 5.6, isModern: false },
      { x: duomo.x + 14, y: 0.42, z: duomo.z + 12, lampY: 5.6, isModern: false },
    ];

    const rig = new CataniaNightLighting(sampleLamps);

    // At Piazza del Duomo at full night: strong active streetlamp + monument PointLights
    const cityFactor = rig.update(0.016, 1.0, duomo.x, 0.5, duomo.z, true);
    assert.ok(cityFactor >= 0.9, `Expected high cityFactor at Duomo, got ${cityFactor.toFixed(2)}`);

    const activeLightsInCity = rig.group.children.filter(
      (c) => (c as { intensity?: number }).intensity && (c as { intensity: number }).intensity > 15,
    );
    assert.ok(
      activeLightsInCity.length >= 6,
      `Expected >= 6 bright PointLights (streetlamps + monument floodlights) at Duomo, got ${activeLightsInCity.length}`,
    );

    // Far out on the dark coast with no lamps or monuments: lights drop to 0
    const darkCoast = lungomareLocalToWorld(
      LUNGOMARE_METRICS.coastX + 26,
      LUNGOMARE_STATIONS.sanGiovanniLiCuti.zCenter - 180,
    );
    const coastFactor = rig.update(0.016, 1.0, darkCoast.x, 0.0, darkCoast.z, true);
    assert.ok(coastFactor <= 0.16, `Expected low urbanFactor on dark coast, got ${coastFactor.toFixed(2)}`);

    const activeLightsOnCoast = rig.group.children.filter(
      (c) => (c as { intensity?: number }).intensity && (c as { intensity: number }).intensity > 1.0,
    );
    assert.equal(
      activeLightsOnCoast.length,
      0,
      `Expected 0 active streetlamp/monument PointLights on unlit dark coast, got ${activeLightsOnCoast.length}`,
    );

    rig.dispose();
  });

  it('keeps vehicle off-road speed loss minimal (>= 88% of road maxSpeed and smooth drag)', () => {
    for (const [type, profile] of Object.entries(VEHICLE_PROFILES)) {
      const ratio = profile.grassMaxSpeed / profile.maxSpeed;
      assert.ok(
        ratio >= 0.88 && ratio <= 1.0,
        `${type}: expected minimal off-road speed loss (grassMaxSpeed/maxSpeed >= 0.88), got ${ratio.toFixed(2)}`,
      );
      assert.ok(
        profile.grassAccelMul >= 0.88,
        `${type}: expected smooth off-road acceleration (grassAccelMul >= 0.88), got ${profile.grassAccelMul}`,
      );
      assert.ok(
        profile.grassDrag <= profile.drag * 1.45,
        `${type}: expected minimal off-road drag (<= 1.45x road drag), got ${profile.grassDrag} vs ${profile.drag}`,
      );
    }

    assert.ok(CONFIG.car.grassMaxSpeed / CONFIG.car.maxSpeed >= 0.88);
    assert.ok(CONFIG.car.grassAccelMul >= 0.88);
  });
});
