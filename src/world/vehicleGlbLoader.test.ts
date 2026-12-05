import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  GLB_VEHICLE_SPECS,
  getGlbTaillightMaterial,
  isGlbVehicleType,
  nextVehiclePaintVariant,
  resolveGlbModelKey,
} from './vehicleGlbLoader';
import { CATANIA_PARKED_VEHICLES } from './vehicleSpawns';
import { VEHICLE_PROFILES } from '../config';

describe('GLB 3D Vehicle Integration (All 10 Custom Models)', () => {
  it('verifies all ten GLB binary files exist and have valid glTF 2.0 headers', () => {
    const files = [
      'src/assets/vehicles/Police Car by Quaternius - BwwnUrWGmV.glb',
      'src/assets/vehicles/Sports Car by Quaternius - 1mkmFkAz5v.glb',
      'src/assets/vehicles/Nissan GTR by David Sirera - a_HKCtYAv2W.glb',
      'src/assets/vehicles/Ambulance.glb',
      'src/assets/vehicles/Taxi.glb',
      'src/assets/vehicles/BMW.glb',
      'src/assets/vehicles/Chevrolet.glb',
      'src/assets/vehicles/Lambo.glb',
      'src/assets/vehicles/Motorcycle.glb',
      'src/assets/vehicles/Vespa.glb',
    ];
    for (const file of files) {
      assert.equal(fs.existsSync(file), true, `Missing GLB file: ${file}`);
      const buf = fs.readFileSync(file);
      assert.equal(buf.subarray(0, 4).toString('ascii'), 'glTF', `Invalid GLB magic in ${file}`);
      assert.equal(buf.readUInt32LE(4), 2, `Expected glTF v2 in ${file}`);
    }
  });

  it('maps all 9 GLB-backed vehicle categories with 1:1 metric lengths, dual-model sedans, and paint variants', () => {
    assert.equal(isGlbVehicleType('police'), true);
    assert.equal(isGlbVehicleType('sports'), true);
    assert.equal(isGlbVehicleType('gtr'), true);
    assert.equal(isGlbVehicleType('ambulance'), true);
    assert.equal(isGlbVehicleType('taxi'), true);
    assert.equal(isGlbVehicleType('sedan'), true);
    assert.equal(isGlbVehicleType('lambo'), true);
    assert.equal(isGlbVehicleType('motorcycle'), true);
    assert.equal(isGlbVehicleType('scooter'), true);
    assert.equal(isGlbVehicleType('carabinieri'), false);
    assert.equal(isGlbVehicleType('bus'), false);

    // 1:1 realistic metric lengths across all 10 models (2-wheelers scaled by 0.82 / 0.84 visualScale)
    assert.ok(GLB_VEHICLE_SPECS.police.targetLength >= 4.2 && GLB_VEHICLE_SPECS.police.targetLength <= 4.6);
    assert.ok(GLB_VEHICLE_SPECS.sports.targetLength >= 4.2 && GLB_VEHICLE_SPECS.sports.targetLength <= 4.6);
    assert.ok(GLB_VEHICLE_SPECS.gtr.targetLength >= 4.5 && GLB_VEHICLE_SPECS.gtr.targetLength <= 4.8);
    assert.ok(GLB_VEHICLE_SPECS.ambulance.targetLength >= 5.1 && GLB_VEHICLE_SPECS.ambulance.targetLength <= 5.6);
    assert.ok(GLB_VEHICLE_SPECS.taxi.targetLength >= 4.2 && GLB_VEHICLE_SPECS.taxi.targetLength <= 4.6);
    assert.ok(GLB_VEHICLE_SPECS.bmw.targetLength >= 4.3 && GLB_VEHICLE_SPECS.bmw.targetLength <= 4.6);
    assert.ok(GLB_VEHICLE_SPECS.chevrolet.targetLength >= 4.4 && GLB_VEHICLE_SPECS.chevrolet.targetLength <= 4.8);
    assert.ok(GLB_VEHICLE_SPECS.lambo.targetLength >= 4.6 && GLB_VEHICLE_SPECS.lambo.targetLength <= 4.9);
    assert.ok(GLB_VEHICLE_SPECS.motorcycle.targetLength * 0.82 >= 2.0 && GLB_VEHICLE_SPECS.motorcycle.targetLength * 0.82 <= 2.3);
    assert.ok(GLB_VEHICLE_SPECS.scooter.targetLength * 0.84 >= 1.75 && GLB_VEHICLE_SPECS.scooter.targetLength * 0.84 <= 2.0);
    assert.equal(GLB_VEHICLE_SPECS.motorcycle.preRotateY, Math.PI);
    assert.equal(GLB_VEHICLE_SPECS.scooter.preRotateY, Math.PI / 2);
    assert.equal(GLB_VEHICLE_SPECS.motorcycle.isTwoWheel, true);
    assert.equal(GLB_VEHICLE_SPECS.scooter.isTwoWheel, true);

    // Dual-model sedan alternates cleanly between BMW Cabrio and Chevrolet Coupé
    const firstSedan = resolveGlbModelKey('sedan');
    const secondSedan = resolveGlbModelKey('sedan');
    assert.equal(firstSedan, 'bmw');
    assert.equal(secondSedan, 'chevrolet');
    assert.equal(resolveGlbModelKey('ambulance'), 'ambulance');
    assert.equal(resolveGlbModelKey('taxi'), 'taxi');
    assert.equal(resolveGlbModelKey('lambo'), 'lambo');
    assert.equal(resolveGlbModelKey('motorcycle'), 'motorcycle');
    assert.equal(resolveGlbModelKey('scooter'), 'scooter');

    // Livery/texture-locked models keep original textures/finishes (variant 0)
    assert.equal(nextVehiclePaintVariant('police'), 0);
    assert.equal(nextVehiclePaintVariant('police'), 0);
    assert.equal(nextVehiclePaintVariant('ambulance'), 0);
    assert.equal(nextVehiclePaintVariant('taxi'), 0);
    assert.equal(nextVehiclePaintVariant('bmw'), 0);
    assert.equal(nextVehiclePaintVariant('lambo'), 0);
    assert.equal(nextVehiclePaintVariant('motorcycle'), 0);
    assert.equal(nextVehiclePaintVariant('motorcycle'), 0);

    // Sports, GT-R, Chevrolet & Vespa start with original GLB finish (0) then cycle paint variants
    assert.equal(nextVehiclePaintVariant('sports'), 0);
    assert.equal(nextVehiclePaintVariant('sports'), 1);
    assert.equal(nextVehiclePaintVariant('gtr'), 0);
    assert.equal(nextVehiclePaintVariant('gtr'), 1);
    assert.equal(nextVehiclePaintVariant('chevrolet'), 0);
    assert.equal(nextVehiclePaintVariant('chevrolet'), 1);
    assert.equal(nextVehiclePaintVariant('scooter'), 0);
    assert.equal(nextVehiclePaintVariant('scooter'), 1);

    // UV-free taillight materials exist for normal, brake, and off states
    const nMat = getGlbTaillightMaterial('normal');
    const bMat = getGlbTaillightMaterial('brake');
    const oMat = getGlbTaillightMaterial('off');
    assert.ok(bMat.emissiveIntensity > nMat.emissiveIntensity);
    assert.ok(nMat.emissiveIntensity > oMat.emissiveIntensity);
    assert.equal(nMat.map, null);
  });

  it('registers supercar physics and parks all new GLB vehicles across Catania', () => {
    assert.ok(VEHICLE_PROFILES.gtr.maxSpeed > VEHICLE_PROFILES.sports.maxSpeed);
    assert.ok(VEHICLE_PROFILES.gtr.accel > VEHICLE_PROFILES.sports.accel);
    assert.ok(VEHICLE_PROFILES.lambo.maxSpeed > VEHICLE_PROFILES.gtr.maxSpeed);
    assert.ok(VEHICLE_PROFILES.lambo.accel > VEHICLE_PROFILES.gtr.accel);

    const parkedGtr = CATANIA_PARKED_VEHICLES.filter((v) => v.type === 'gtr');
    const parkedLambo = CATANIA_PARKED_VEHICLES.filter((v) => v.type === 'lambo');
    const parkedSports = CATANIA_PARKED_VEHICLES.filter((v) => v.type === 'sports');
    const parkedPolice = CATANIA_PARKED_VEHICLES.filter((v) => v.type === 'police');
    const parkedSedan = CATANIA_PARKED_VEHICLES.filter((v) => v.type === 'sedan');
    const parkedTaxi = CATANIA_PARKED_VEHICLES.filter((v) => v.type === 'taxi');
    const parkedAmbulance = CATANIA_PARKED_VEHICLES.filter((v) => v.type === 'ambulance');
    const parkedMoto = CATANIA_PARKED_VEHICLES.filter((v) => v.type === 'motorcycle');
    const parkedScooter = CATANIA_PARKED_VEHICLES.filter((v) => v.type === 'scooter');

    assert.ok(parkedGtr.length >= 6, `Expected at least 6 parked GT-Rs, got ${parkedGtr.length}`);
    assert.ok(parkedLambo.length >= 6, `Expected at least 6 parked Lamborghinis, got ${parkedLambo.length}`);
    assert.ok(parkedSports.length >= 6, `Expected at least 6 parked Sports cars, got ${parkedSports.length}`);
    assert.ok(parkedPolice.length >= 3, `Expected at least 3 parked Police cars, got ${parkedPolice.length}`);
    assert.ok(parkedSedan.length >= 8, `Expected at least 8 parked BMW/Chevrolet sedans, got ${parkedSedan.length}`);
    assert.ok(parkedTaxi.length >= 8, `Expected at least 8 parked Taxis, got ${parkedTaxi.length}`);
    assert.ok(parkedAmbulance.length >= 2, `Expected at least 2 parked 118 Ambulances, got ${parkedAmbulance.length}`);
    assert.ok(parkedMoto.length >= 5, `Expected at least 5 parked Motorcycles, got ${parkedMoto.length}`);
    assert.ok(parkedScooter.length >= 8, `Expected at least 8 parked Vespas, got ${parkedScooter.length}`);
  });
});
