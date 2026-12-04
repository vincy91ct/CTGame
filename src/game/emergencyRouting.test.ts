import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STADIO_VEHICLE_PORTALS,
  computeVehicleAvoidance,
  findNearestRoadClearPoint,
  isInsideStadioBowl,
  isSegmentClear,
  pickBestStadioPortal,
  planEmergencyRoute,
  sampleObstacleFeelers,
} from './emergencyRouting';
import { STRUCTURE_BY_ID, specLocalToWorld } from '../world/cataniaRegistry';
import { STADIO_PITCH_TELEPORT_POS } from '../world/stadio/stadioLayout';
import type { OrientedAABB } from '../world/orientedFrame';
import { angleDiff, clamp } from '../utils';
import { WantedSystem } from './WantedSystem';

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

test('planEmergencyRoute routes cleanly around circular fountains/monuments and stays on paved streets across multi-block detours', () => {
  // Large circular fountain/monument (radius 9m) centered at (0, 28) on the straight path from (0, 0) to (0, 60)
  const circles = [
    { x: 0, z: 28, r: 9.0 },
    { x: -16, z: 28, r: 2.2 }, // tree/column on left
  ];

  assert.equal(isSegmentClear(0, 0, 0, 60, [], 2.15, circles), false);
  const fountainRoute = planEmergencyRoute(0, 0, 0, 60, {
    colliders: [],
    circles,
    clearance: 2.15,
    allowStadiumPortals: false,
  });

  assert.ok(fountainRoute.length >= 2, 'Route around circular fountain must include detour waypoints');
  let px = 0;
  let pz = 0;
  for (const wp of fountainRoute) {
    assert.equal(
      isSegmentClear(px, pz, wp.x, wp.z, [], 1.6, circles),
      true,
      `Route segment (${px.toFixed(1)},${pz.toFixed(1)})->(${wp.x.toFixed(1)},${wp.z.toFixed(1)}) must not clip fountain/tree circles`,
    );
    px = wp.x;
    pz = wp.z;
  }
  const endPt = fountainRoute[fountainRoute.length - 1];
  assert.ok(Math.hypot(endPt.x - 0, endPt.z - 60) < 5.0, 'Detour route must reach final destination');

  // Long multi-block urban detour (> 300m) with a 200m wide building barrier + paved street detour at x = +125
  const longWall: OrientedAABB = {
    x: 0,
    z: 160,
    hw: 105,
    hd: 2.5, // thin 5m wall to also verify midpoint non-tunneling on coarse cells!
    yaw: 0,
    cos: 1,
    sin: 0,
    minX: -105,
    maxX: 105,
    minZ: 157.5,
    maxZ: 162.5,
    h: 16,
  };
  const onRoad = (x: number, z: number) =>
    Math.abs(x) < 10 || Math.abs(x - 125) < 10 || Math.abs(z) < 10 || Math.abs(z - 320) < 10;

  const longRoute = planEmergencyRoute(0, 0, 0, 320, {
    colliders: [longWall],
    onRoad,
    clearance: 2.15,
    allowStadiumPortals: false,
  });

  assert.ok(longRoute.length >= 3, 'Multi-block detour must generate street waypoints around the 210m barrier');
  let lpx = 0;
  let lpz = 0;
  for (const wp of longRoute) {
    assert.equal(
      isSegmentClear(lpx, lpz, wp.x, wp.z, [longWall], 1.5),
      true,
      `Long-distance route segment (${lpx.toFixed(1)},${lpz.toFixed(1)})->(${wp.x.toFixed(1)},${wp.z.toFixed(1)}) must NEVER tunnel through thin wall`,
    );
    lpx = wp.x;
    lpz = wp.z;
  }
  const longEnd = longRoute[longRoute.length - 1];
  assert.ok(Math.hypot(longEnd.x - 0, longEnd.z - 320) < 8.0, 'Long detour must arrive at destination');
  // Must prefer the paved street on the right (x ≈ +125) rather than off-road left (x ≈ -115)
  assert.ok(longRoute.some((w) => w.x > 105), 'Road-first A* must prefer the paved street corridor at x = +125');
});

test('sampleObstacleFeelers catches bumper-edge circles/walls and findNearestRoadClearPoint escapes buildings onto roads', () => {
  // Tree trunk positioned offset to the +heading (left) bumper edge at (+1.1, +7.0)
  const circles = [{ x: 1.1, z: 7.0, r: 0.7 }];
  const feel = sampleObstacleFeelers(0, 0, 0, 15, [], circles, 1.15);
  assert.equal(feel.hitFront, true, 'Left-bumper ray must detect tree trunk at bumper edge');
  assert.ok(feel.clrF < 7.0, `Expected forward bumper clearance < 7m, got ${feel.clrF}`);

  // Building covering (-10..10, -10..10) with paved road along x = 16
  const bldg: OrientedAABB = {
    x: 0,
    z: 0,
    hw: 10,
    hd: 10,
    yaw: 0,
    cos: 1,
    sin: 0,
    minX: -10,
    maxX: 10,
    minZ: -10,
    maxZ: 10,
    h: 15,
  };
  const safePt = findNearestRoadClearPoint(
    0,
    0,
    [bldg],
    2.2,
    (x) => Math.abs(x - 16) < 4,
    [],
    28,
  );
  assert.ok(Math.abs(safePt.x - 16) < 4.5, `Expected recovery point on paved road x≈16, got (${safePt.x}, ${safePt.z})`);
  assert.equal(isSegmentClear(safePt.x, safePt.z, safePt.x + 0.3, safePt.z, [bldg], 2.0), true);
});

test('WantedSystem scales law enforcement units for Polizia (1★) and Polizia + Carabinieri reinforcements (2★–6★)', () => {
  const w = new WantedSystem();
  assert.equal(w.targetPoliceCount, 0);
  w.crime(1);
  assert.equal(w.level, 1);
  assert.equal(w.targetPoliceCount, 1);
  w.crime(1);
  assert.equal(w.level, 2);
  assert.equal(w.targetPoliceCount, 2);
  w.crime(1);
  assert.equal(w.level, 3);
  assert.equal(w.targetPoliceCount, 3);
  w.crime(2);
  assert.equal(w.level, 5);
  assert.equal(w.targetPoliceCount, 4);
});

