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
import {
  AERIAL_VEHICLE_GLB_FILES,
  FONTANAROSSA_SPACESHIPS,
  buildCataniaAerialAndAirport,
} from './aerialAndAirport';
import * as THREE from 'three';
import { buildCar, updateLiveCockpitDisplay, type CarType } from './CarFactory';
import { DASHBOARD_WHEEL_LOCAL, stripCenterScreenPodGeometry } from './dashboardGlbLoader';
import { CATANIA_PARKED_VEHICLES } from './vehicleSpawns';
import { VEHICLE_PROFILES } from '../config';

describe('GLB 3D Vehicle & Aerial Integration (All 19 Custom Models)', () => {
  it('verifies all 19 GLB vehicle, truck, firetruck, van, bus, helicopter, and spaceship binary files exist and have valid glTF 2.0 headers', () => {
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
      'src/assets/vehicles/Bus.glb',
      'src/assets/vehicles/Montreal Bus .glb',
      'src/assets/vehicles/Cargo Truck .glb',
      'src/assets/vehicles/Fire Truck.glb',
      'src/assets/vehicles/Van.glb',
      ...Object.values(AERIAL_VEHICLE_GLB_FILES).map((f) => `src/assets/vehicles/${f}`),
    ];
    assert.equal(files.length, 19);
    for (const file of files) {
      assert.equal(fs.existsSync(file), true, `Missing GLB file: ${file}`);
      const buf = fs.readFileSync(file);
      assert.equal(buf.subarray(0, 4).toString('ascii'), 'glTF', `Invalid GLB magic in ${file}`);
      assert.equal(buf.readUInt32LE(4), 2, `Expected glTF v2 in ${file}`);
    }
  });

  it('maps all 13 GLB-backed vehicle categories with 1:1 metric lengths, dual-model sedans & buses, and paint variants', () => {
    assert.equal(isGlbVehicleType('police'), true);
    assert.equal(isGlbVehicleType('sports'), true);
    assert.equal(isGlbVehicleType('gtr'), true);
    assert.equal(isGlbVehicleType('ambulance'), true);
    assert.equal(isGlbVehicleType('taxi'), true);
    assert.equal(isGlbVehicleType('sedan'), true);
    assert.equal(isGlbVehicleType('lambo'), true);
    assert.equal(isGlbVehicleType('motorcycle'), true);
    assert.equal(isGlbVehicleType('scooter'), true);
    assert.equal(isGlbVehicleType('bus'), true);
    assert.equal(isGlbVehicleType('truck'), true);
    assert.equal(isGlbVehicleType('firetruck'), true);
    assert.equal(isGlbVehicleType('van'), true);
    assert.equal(isGlbVehicleType('carabinieri'), false);
    assert.equal(isGlbVehicleType('garbage'), false);

    // 1:1 realistic metric lengths across all 15 ground GLB models
    assert.ok(GLB_VEHICLE_SPECS.police.targetLength >= 4.4 && GLB_VEHICLE_SPECS.police.targetLength <= 4.8);
    assert.ok(GLB_VEHICLE_SPECS.sports.targetLength >= 4.4 && GLB_VEHICLE_SPECS.sports.targetLength <= 4.8);
    assert.ok(GLB_VEHICLE_SPECS.gtr.targetLength >= 4.5 && GLB_VEHICLE_SPECS.gtr.targetLength <= 4.85);
    assert.ok(GLB_VEHICLE_SPECS.ambulance.targetLength >= 4.9 && GLB_VEHICLE_SPECS.ambulance.targetLength <= 5.3);
    assert.ok(GLB_VEHICLE_SPECS.taxi.targetLength >= 4.4 && GLB_VEHICLE_SPECS.taxi.targetLength <= 4.8);
    assert.ok(GLB_VEHICLE_SPECS.bmw.targetLength >= 4.4 && GLB_VEHICLE_SPECS.bmw.targetLength <= 4.8);
    assert.ok(GLB_VEHICLE_SPECS.chevrolet.targetLength >= 4.4 && GLB_VEHICLE_SPECS.chevrolet.targetLength <= 4.85);
    assert.ok(GLB_VEHICLE_SPECS.lambo.targetLength >= 4.6 && GLB_VEHICLE_SPECS.lambo.targetLength <= 4.9);
    assert.ok(GLB_VEHICLE_SPECS.motorcycle.targetLength * 0.84 >= 2.0 && GLB_VEHICLE_SPECS.motorcycle.targetLength * 0.84 <= 2.35);
    assert.ok(GLB_VEHICLE_SPECS.scooter.targetLength * 0.85 >= 1.75 && GLB_VEHICLE_SPECS.scooter.targetLength * 0.85 <= 2.05);
    assert.ok(GLB_VEHICLE_SPECS.bus_city.targetLength >= 7.9 && GLB_VEHICLE_SPECS.bus_city.targetLength <= 8.4);
    assert.ok(GLB_VEHICLE_SPECS.bus_montreal.targetLength >= 9.8 && GLB_VEHICLE_SPECS.bus_montreal.targetLength <= 10.5);
    assert.ok(GLB_VEHICLE_SPECS.truck.targetLength >= 8.2 && GLB_VEHICLE_SPECS.truck.targetLength <= 8.8);
    assert.ok(GLB_VEHICLE_SPECS.firetruck.targetLength >= 6.5 && GLB_VEHICLE_SPECS.firetruck.targetLength <= 7.1);
    assert.ok(GLB_VEHICLE_SPECS.van.targetLength >= 4.4 && GLB_VEHICLE_SPECS.van.targetLength <= 4.9);
    assert.equal(GLB_VEHICLE_SPECS.motorcycle.preRotateY, Math.PI);
    assert.equal(GLB_VEHICLE_SPECS.scooter.preRotateY, Math.PI / 2);
    assert.equal(GLB_VEHICLE_SPECS.firetruck.preRotateY, -Math.PI / 2);
    assert.ok((GLB_VEHICLE_SPECS.bus_montreal.preRotateY ?? 0) > 0.75);
    assert.equal(GLB_VEHICLE_SPECS.van.texturedBody, true);
    assert.equal(GLB_VEHICLE_SPECS.motorcycle.isTwoWheel, true);
    assert.equal(GLB_VEHICLE_SPECS.scooter.isTwoWheel, true);

    // Dual-model sedan alternates BMW & Chevrolet; dual-model bus alternates Bus.glb & Montreal Bus .glb
    assert.equal(resolveGlbModelKey('sedan'), 'bmw');
    assert.equal(resolveGlbModelKey('sedan'), 'chevrolet');
    assert.equal(resolveGlbModelKey('bus'), 'bus_city');
    assert.equal(resolveGlbModelKey('bus'), 'bus_montreal');
    assert.equal(resolveGlbModelKey('ambulance'), 'ambulance');
    assert.equal(resolveGlbModelKey('taxi'), 'taxi');
    assert.equal(resolveGlbModelKey('lambo'), 'lambo');
    assert.equal(resolveGlbModelKey('motorcycle'), 'motorcycle');
    assert.equal(resolveGlbModelKey('scooter'), 'scooter');
    assert.equal(resolveGlbModelKey('truck'), 'truck');
    assert.equal(resolveGlbModelKey('firetruck'), 'firetruck');
    assert.equal(resolveGlbModelKey('van'), 'van');

    // Livery/texture-locked models keep original textures/finishes (variant 0)
    assert.equal(nextVehiclePaintVariant('police'), 0);
    assert.equal(nextVehiclePaintVariant('police'), 0);
    assert.equal(nextVehiclePaintVariant('ambulance'), 0);
    assert.equal(nextVehiclePaintVariant('taxi'), 0);
    assert.equal(nextVehiclePaintVariant('bmw'), 0);
    assert.equal(nextVehiclePaintVariant('lambo'), 0);
    assert.equal(nextVehiclePaintVariant('motorcycle'), 0);
    assert.equal(nextVehiclePaintVariant('bus_city'), 0);
    assert.equal(nextVehiclePaintVariant('firetruck'), 0);
    assert.equal(nextVehiclePaintVariant('van'), 0);

    // Sports, GT-R, Chevrolet, Vespa, Montreal Bus & Cargo Truck start with original finish (0) then cycle paint variants
    assert.equal(nextVehiclePaintVariant('sports'), 0);
    assert.equal(nextVehiclePaintVariant('sports'), 1);
    assert.equal(nextVehiclePaintVariant('gtr'), 0);
    assert.equal(nextVehiclePaintVariant('gtr'), 1);
    assert.equal(nextVehiclePaintVariant('chevrolet'), 0);
    assert.equal(nextVehiclePaintVariant('chevrolet'), 1);
    assert.equal(nextVehiclePaintVariant('scooter'), 0);
    assert.equal(nextVehiclePaintVariant('scooter'), 1);
    assert.equal(nextVehiclePaintVariant('bus_montreal'), 0);
    assert.equal(nextVehiclePaintVariant('bus_montreal'), 1);
    assert.equal(nextVehiclePaintVariant('truck'), 0);
    assert.equal(nextVehiclePaintVariant('truck'), 1);

    // UV-free taillight materials exist for normal, brake, and off states
    const nMat = getGlbTaillightMaterial('normal');
    const bMat = getGlbTaillightMaterial('brake');
    const oMat = getGlbTaillightMaterial('off');
    assert.ok(bMat.emissiveIntensity > nMat.emissiveIntensity);
    assert.ok(nMat.emissiveIntensity > oMat.emissiveIntensity);
    assert.equal(nMat.map, null);
  });

  it('registers supercar physics, parks all GLB vehicles across Catania, and builds Fontanarossa spaceship apron + helicopter patrol', () => {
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
    const parkedBus = CATANIA_PARKED_VEHICLES.filter((v) => v.type === 'bus');
    const parkedTruck = CATANIA_PARKED_VEHICLES.filter((v) => v.type === 'truck');
    const parkedFiretruck = CATANIA_PARKED_VEHICLES.filter((v) => v.type === 'firetruck');
    const parkedVan = CATANIA_PARKED_VEHICLES.filter((v) => v.type === 'van');

    assert.ok(parkedGtr.length >= 6, `Expected at least 6 parked GT-Rs, got ${parkedGtr.length}`);
    assert.ok(parkedLambo.length >= 6, `Expected at least 6 parked Lamborghinis, got ${parkedLambo.length}`);
    assert.ok(parkedSports.length >= 6, `Expected at least 6 parked Sports cars, got ${parkedSports.length}`);
    assert.ok(parkedPolice.length >= 3, `Expected at least 3 parked Police cars, got ${parkedPolice.length}`);
    assert.ok(parkedSedan.length >= 8, `Expected at least 8 parked BMW/Chevrolet sedans, got ${parkedSedan.length}`);
    assert.ok(parkedTaxi.length >= 8, `Expected at least 8 parked Taxis, got ${parkedTaxi.length}`);
    assert.ok(parkedAmbulance.length >= 2, `Expected at least 2 parked 118 Ambulances, got ${parkedAmbulance.length}`);
    assert.ok(parkedMoto.length >= 5, `Expected at least 5 parked Motorcycles, got ${parkedMoto.length}`);
    assert.ok(parkedScooter.length >= 8, `Expected at least 8 parked Vespas, got ${parkedScooter.length}`);
    assert.ok(parkedBus.length >= 4, `Expected at least 4 parked/terminal Buses, got ${parkedBus.length}`);
    assert.ok(parkedTruck.length >= 2, `Expected at least 2 parked Cargo Trucks, got ${parkedTruck.length}`);
    assert.ok(parkedFiretruck.length >= 2, `Expected at least 2 parked Fire Trucks, got ${parkedFiretruck.length}`);
    assert.ok(parkedVan.length >= 4, `Expected at least 4 parked Vans, got ${parkedVan.length}`);

    // Verify Fontanarossa Airport Spaceship Apron & Helicopter patrol build & update cleanly in headless Node
    const colliders: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }> = [];
    const circles: Array<{ x: number; z: number; r: number }> = [];
    const aerial = buildCataniaAerialAndAirport(colliders, circles, false);
    assert.equal(FONTANAROSSA_SPACESHIPS.length, 3);
    assert.equal(circles.length, 3, 'Expected 3 physics colliders for the 3 parked spaceships');
    assert.doesNotThrow(() => {
      aerial.update(12.0, 12.0, 0.85);
      aerial.update(0.016, 12.016, 0.2);
    });
  });

  it('mounts car-dashboard.glb with live displays, coaxial wheel & driver arms across all 4+ wheel vehicles while keeping 2-wheel handlebars', () => {
    const dashFile = 'src/assets/vehicles/car-dashboard.glb';
    assert.equal(fs.existsSync(dashFile), true);
    const buf = fs.readFileSync(dashFile);
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'glTF');
    assert.equal(buf.readUInt32LE(4), 2);
    const jsonLen = buf.readUInt32LE(12);
    const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8')) as {
      nodes?: Array<{ name?: string }>;
    };
    const nodeNames = new Set((gltf.nodes ?? []).map((n) => n.name));
    assert.equal(nodeNames.has('car-dashboard_body'), true);
    assert.equal(nodeNames.has('car-dashboard_dash_ambient_glow'), true);
    assert.equal(nodeNames.has('car-dashboard_dash_cluster_glow'), true);
    assert.equal(nodeNames.has('car-dashboard_dash_screen_glow'), true);
    assert.equal(nodeNames.has('car-dashboard_steering_wheel'), true);

    const prevDoc = (globalThis as unknown as { document?: unknown }).document;
    if (typeof prevDoc === 'undefined') {
      const fakeCtx = new Proxy(
        {
          createLinearGradient: () => ({ addColorStop: () => {} }),
          createRadialGradient: () => ({ addColorStop: () => {} }),
          getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
          createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
        },
        {
          get(target, prop) {
            if (prop in target) return (target as Record<PropertyKey, unknown>)[prop];
            return () => {};
          },
        },
      );
      (globalThis as unknown as { document: unknown }).document = {
        createElement: () => ({ width: 256, height: 256, getContext: () => fakeCtx }),
      };
    }

    try {
      const fourPlusWheelTypes: CarType[] = [
        'sedan',
        'sports',
        'gtr',
        'lambo',
        'taxi',
        'police',
        'carabinieri',
        'van',
        'ambulance',
        'truck',
        'garbage',
        'firetruck',
        'bus',
      ];
      for (const type of fourPlusWheelTypes) {
        const car = buildCar(type);
        assert.equal(car.cockpit.steerAxis, 'z', `Expected Z steering wheel axis on ${type}`);
        assert.ok(car.cockpit.steeringWheel, `Missing steeringWheel pivot on ${type}`);
        assert.ok(car.cockpit.driverArms, `Missing driverArms rig on ${type}`);
        assert.ok(car.cockpit.seatLocal.x >= DASHBOARD_WHEEL_LOCAL.x, `Seat X misaligned on ${type}`);
        const dashMount = car.cockpit.interiorGroup.getObjectByName('glb_dash_mount');
        assert.ok(dashMount, `Missing glb_dash_mount on ${type}`);
        assert.ok(car.cockpit.interiorGroup.getObjectByName('glb_dash_cluster_lcd'), `Missing live cluster LCD on ${type}`);
        assert.equal(car.cockpit.interiorGroup.getObjectByName('glb_dash_center_lcd'), undefined, `Unexpected protruding center LCD on ${type}`);
      }

      for (const motoType of ['motorcycle', 'scooter'] as const) {
        const bike = buildCar(motoType);
        assert.equal(bike.cockpit.steerAxis, 'y');
        assert.equal(bike.cockpit.interiorGroup.getObjectByName('glb_dash_mount'), undefined);
      }

      assert.doesNotThrow(() => {
        updateLiveCockpitDisplay(128, 4, 82, true, false, 0.88, false);
        updateLiveCockpitDisplay(64, 2, 40, false, true, 0.72, true);
      });

      // Verify stripCenterScreenPodGeometry removes raised center tablet pod while leaving lower cowl intact
      const testGeo = new THREE.BufferGeometry();
      const verts = new Float32Array([
        // Island 0: lower dash cowl (y <= 0.49)
        -0.5, 0.40, 0.0, 0.5, 0.40, 0.0, 0.0, 0.49, 0.1,
        // Island 1: protruding center pod (reaches y = 0.68)
        -0.15, 0.51, 0.0, 0.15, 0.51, 0.0, 0.0, 0.68, 0.02,
      ]);
      testGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      testGeo.setIndex([0, 1, 2, 3, 4, 5]);
      stripCenterScreenPodGeometry(testGeo);
      const remainingIdx = testGeo.getIndex()!;
      assert.equal(remainingIdx.count, 3);
      const testPos = testGeo.getAttribute('position');
      for (let i = 0; i < remainingIdx.count; i++) {
        assert.ok(testPos.getY(remainingIdx.getX(i)) <= 0.50);
      }
    } finally {
      if (typeof prevDoc === 'undefined') {
        delete (globalThis as unknown as { document?: unknown }).document;
      }
    }
  });
});
