import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STADIO_VEHICLE_PORTALS,
  computeVehicleAvoidance,
  isInsideStadioBowl,
  isSegmentClear,
  pickBestStadioPortal,
  planEmergencyRoute,
} from './emergencyRouting';
import { STRUCTURE_BY_ID, specLocalToWorld } from '../world/cataniaRegistry';
import { STADIO_PITCH_TELEPORT_POS } from '../world/stadio/stadioLayout';
import type { OrientedAABB } from '../world/orientedFrame';
import { angleDiff, clamp } from '../utils';

test('planEmergencyRoute routes cleanly around an urban wall collider', () => {
  // Put a 24m wide building wall squarely across the straight line from (0, 0) to (0, 40)
  const wall: OrientedAABB = {
    x: 0,
    z: 20,
    hw: 12,
    hd: 3,
    yaw: 0,
    cos: 1,
    sin: 0,
    minX: -12,
    maxX: 12,
    minZ: 17,
    maxZ: 23,
    h: 14,
  };
  const colliders = [wall];
  assert.equal(isSegmentClear(0, 0, 0, 40, colliders, 2.0), false);

  const route = planEmergencyRoute(0, 0, 0, 40, {
    colliders,
    clearance: 2.0,
    allowStadiumPortals: false,
  });

  assert.ok(route.length >= 2, 'Detour route around building must have intermediate waypoints');
  const last = route[route.length - 1];
  assert.ok(Math.hypot(last.x - 0, last.z - 40) < 5.0, 'Final waypoint must reach destination');

  // Every segment of the planned path must clear the wall collider
  let px = 0;
  let pz = 0;
  for (const wp of route) {
    assert.equal(
      isSegmentClear(px, pz, wp.x, wp.z, colliders, 1.5),
      true,
      `Route segment (${px},${pz})->(${wp.x},${wp.z}) must not clip the wall`,
    );
    px = wp.x;
    pz = wp.z;
  }
});

test('planEmergencyRoute splices North and South Stadio Massimino tunnels to enter and exit the pitch', () => {
  const stadio = STRUCTURE_BY_ID.stadio_massimino;
  const pitchX = STADIO_PITCH_TELEPORT_POS[0];
  const pitchZ = STADIO_PITCH_TELEPORT_POS[1];
  assert.equal(isInsideStadioBowl(pitchX, pitchZ), true);

  // North approach from Piazza Spedini
  const northStart = specLocalToWorld(0, -125, stadio);
  assert.equal(isInsideStadioBowl(northStart.x, northStart.z), false);
  assert.equal(pickBestStadioPortal(northStart.x, northStart.z, pitchX, pitchZ, true), 'north');

  const routeNorthIn = planEmergencyRoute(northStart.x, northStart.z, pitchX, pitchZ, {
    colliders: [],
    allowStadiumPortals: true,
  });
  assert.ok(
    routeNorthIn.some((w) => w.isPortal && Math.hypot(w.x - STADIO_VEHICLE_PORTALS.north.tunnelMid.x, w.z - STADIO_VEHICLE_PORTALS.north.tunnelMid.z) < 0.5),
    'Route from Piazza Spedini must pass through North tunnel midpoint',
  );

  // South approach from Via Cifali
  const southStart = specLocalToWorld(0, 120, stadio);
  assert.equal(pickBestStadioPortal(southStart.x, southStart.z, pitchX, pitchZ, true), 'south');
  const routeSouthIn = planEmergencyRoute(southStart.x, southStart.z, pitchX, pitchZ, {
    colliders: [],
    allowStadiumPortals: true,
  });
  assert.ok(
    routeSouthIn.some((w) => w.isPortal && Math.hypot(w.x - STADIO_VEHICLE_PORTALS.south.tunnelMid.x, w.z - STADIO_VEHICLE_PORTALS.south.tunnelMid.z) < 0.5),
    'Route from Via Cifali must pass through South gate midpoint',
  );

  // Exiting the pitch back out to Piazza Spedini
  const routeOut = planEmergencyRoute(pitchX, pitchZ, northStart.x, northStart.z, {
    colliders: [],
    allowStadiumPortals: true,
  });
  assert.equal(routeOut[0].isPortal, true, 'Exit route from stadium pitch must lead through inner tunnel exit first');
  assert.ok(
    Math.hypot(routeOut[0].x - STADIO_VEHICLE_PORTALS.north.innerExit.x, routeOut[0].z - STADIO_VEHICLE_PORTALS.north.innerExit.z) < 0.5,
  );
});

test('computeVehicleAvoidance steers away from obstacles ahead and flags close blockage', () => {
  // Heading = 0 -> forward is (0, +1), right-hand lateral is (+1, 0)
  const rightObstacle = [{ x: 1.4, z: 8.0, bodyRadius: 2.0 }];
  const avRight = computeVehicleAvoidance(0, 0, 0, 12, rightObstacle);
  assert.ok(avRight.steerBias < 0, 'Obstacle on right must produce negative (left) steerBias');
  assert.ok(avRight.speedCapFactor < 1.0, 'Close obstacle must cap speed');

  const leftObstacle = [{ x: -1.4, z: 8.0, bodyRadius: 2.0 }];
  const avLeft = computeVehicleAvoidance(0, 0, 0, 12, leftObstacle);
  assert.ok(avLeft.steerBias > 0, 'Obstacle on left must produce positive (right) steerBias');

  const deadAhead = [{ x: 0.1, z: 3.5, bodyRadius: 2.0 }];
  const avBlocked = computeVehicleAvoidance(0, 0, 0, 8, deadAhead);
  assert.equal(avBlocked.blockedAhead, true, 'Vehicle 3.5m straight ahead must set blockedAhead');
});

test('ArcadeCar steering polarity converges heading monotonically toward target waypoint', () => {
  // Mirrors ArcadeCar.ts line 551: heading -= steer * steerRate * dt
  // With AI steering law: steer = clamp(-err * 2.35, -1, 1)
  for (const initialErr of [1.05, -1.05]) {
    let heading = 0;
    const desired = initialErr;
    let prevAbsErr = Math.abs(angleDiff(desired, heading));
    for (let step = 0; step < 30; step++) {
      const err = angleDiff(desired, heading);
      const steer = clamp(-err * 2.35, -1, 1);
      heading -= steer * 2.1 * (1 / 30);
      const nextAbsErr = Math.abs(angleDiff(desired, heading));
      assert.ok(
        nextAbsErr <= prevAbsErr + 1e-6,
        `Heading error must monotonically decrease (step ${step}: ${prevAbsErr} -> ${nextAbsErr})`,
      );
      prevAbsErr = nextAbsErr;
    }
    assert.ok(prevAbsErr < 0.08, `Heading must converge close to target (remaining err=${prevAbsErr})`);
  }
});
