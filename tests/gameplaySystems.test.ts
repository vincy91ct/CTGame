import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, VEHICLE_PROFILES } from '../src/config.ts';
import { isPedestrianOnlyPoint, routeAllowedForVehicle } from '../src/traffic/TrafficDirector.ts';
import { CATANIA_Z, etneaLocalToWorld } from '../src/world/duomoEtneaLayout.ts';
import { CORSO_PLAZAS, corsoPoint } from '../src/world/corsoItaliaLayout.ts';

describe('Catania Gameplay Systems: Pedestrian Zoning, Emergency 118, Combat & Rush-Hour Config', () => {
  it('keeps Piazza del Duomo and lower Via Etnea pedestrian-only for civilian traffic while allowing 118 ambulances and police', () => {
    // Civilian vehicles must never drive on pedestrian routes
    for (const civ of ['sedan', 'taxi', 'sports', 'van', 'scooter', 'motorcycle', 'bus', 'truck'] as const) {
      assert.equal(routeAllowedForVehicle(civ, 'pedestrian'), false, `${civ} must be blocked from pedestrian zones`);
    }
    // Emergency services are permitted everywhere, including Piazza del Duomo & lower Via Etnea
    assert.equal(routeAllowedForVehicle('ambulance', 'pedestrian'), true);
    assert.equal(routeAllowedForVehicle('police', 'pedestrian'), true);
    assert.equal(routeAllowedForVehicle('ambulance', 'center'), true);
    assert.equal(routeAllowedForVehicle('ambulance', 'bus-corridor'), true);

    // Spatial pedestrian-only core check (1:1 Pure North Via Etnea coordinates)
    const duomoPt = etneaLocalToWorld(-7, CATANIA_Z.duomoCenter);
    const uniPt = etneaLocalToWorld(0, CATANIA_Z.piazzaUniversita);
    const qcPt = etneaLocalToWorld(0, CATANIA_Z.quattroCanti);
    const lowerEtneaPt = etneaLocalToWorld(0, CATANIA_Z.piazzaStesicoro + 60);
    assert.equal(isPedestrianOnlyPoint(duomoPt.x, duomoPt.z), true, 'Piazza del Duomo must be pedestrian-only');
    assert.equal(isPedestrianOnlyPoint(uniPt.x, uniPt.z), true, 'Piazza Università must be pedestrian-only');
    assert.equal(isPedestrianOnlyPoint(qcPt.x, qcPt.z), true, 'Quattro Canti / Via Etnea bassa must be pedestrian-only');
    assert.equal(isPedestrianOnlyPoint(lowerEtneaPt.x, lowerEtneaPt.z), true, 'Lower Via Etnea south of Piazza Stesicoro must be pedestrian-only');

    // Main boulevards must NOT be flagged as pedestrian-only
    const corsoMid = corsoPoint(CORSO_PLAZAS.verga.sCenter + 220, 0);
    const upperEtnea = etneaLocalToWorld(0, CATANIA_Z.piazzaCavourBorgo - 150);
    const corsoSicilia = etneaLocalToWorld(120, CATANIA_Z.piazzaStesicoro);
    assert.equal(isPedestrianOnlyPoint(corsoMid.x, corsoMid.z), false, 'Corso Italia must allow rush-hour traffic');
    assert.equal(isPedestrianOnlyPoint(upperEtnea.x, upperEtnea.z), false, 'Upper Via Etnea must allow traffic');
    assert.equal(isPedestrianOnlyPoint(corsoSicilia.x, corsoSicilia.z), false, 'Corso Sicilia must allow traffic');
  });

  it('defines balanced physics, vehicle fire, police dismount, 118 emergency, and random squad configs', () => {
    assert.ok(VEHICLE_PROFILES.ambulance, 'Ambulance vehicle profile must be defined');
    assert.ok(VEHICLE_PROFILES.ambulance.maxSpeed >= 24, '118 ambulance must reach emergency response speeds');
    assert.ok(VEHICLE_PROFILES.ambulance.mass > VEHICLE_PROFILES.sedan.mass, 'Ambulance van must outweigh a sedan');

    assert.ok(CONFIG.combat.civilianCarBulletDamage > 0);
    assert.ok(CONFIG.combat.carFireThreshold > 0 && CONFIG.combat.carFireThreshold < 60);
    assert.ok(CONFIG.combat.carBurnDuration >= 4 && CONFIG.combat.carBurnDuration <= 8);
    assert.ok(CONFIG.combat.blastRadius >= 10);

    assert.ok(CONFIG.police.maxOfficers >= 6, 'At least 2 dismounted officers per cruiser across 3 cruisers');
    assert.ok(CONFIG.police.dismountDist >= 20 && CONFIG.police.reboardDist > CONFIG.police.dismountDist);
    assert.ok(CONFIG.police.officerRange >= 28, 'Dismounted officers engage across tactical street range');
    assert.ok(CONFIG.police.officerFireCd >= 1.0, 'Balanced police firing cadence');

    assert.ok(CONFIG.emergency.maxAmbulances >= 2);
    assert.equal(CONFIG.emergency.paramedicsPerAmbulance, 2);
    assert.ok(CONFIG.emergency.treatDuration >= 2.5);

    assert.ok(CONFIG.gangs.maxActiveGroups >= 6, 'Multiple randomized urban squads');
    assert.ok(CONFIG.gangs.aggroRange >= 15 && CONFIG.gangs.fireRange >= CONFIG.gangs.aggroRange);
    assert.ok(CONFIG.gangs.fireCd >= 1.1, 'Balanced gang firing cadence');
  });
});
