import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createFootballMatch,
  damageAmbientFootballPlayer,
  reviveAmbientFootballPlayer,
  stepSuspendedFootballMatch,
} from '../football/footballEngine';
import {
  createEmptyGamepadFrame,
  mapStandardGamepad,
  type GamepadLike,
} from './GamepadManager';
import {
  cycleIndex,
  getGamepadGlyphs,
  stepFocusIndex,
  stepSliderValue,
} from '../ui/gamepadMenuNav';
import {
  computeCurveSpeedLimit,
  computeTrafficSteer,
  createDriverPersonality,
  createRecoveryState,
  evaluateDriverSpeed,
  stepBotRecovery,
} from '../traffic/trafficAiLogic';
import { angleDiff } from '../utils';
import { ArcadeCar } from '../vehicles/ArcadeCar';
import { getCircleGrid } from '../world/colliderGrid';

function makePad(pressedIndices: number[], id = 'Xbox Wireless Controller'): GamepadLike {
  const buttons = Array.from({ length: 16 }, (_, idx) => ({
    pressed: pressedIndices.includes(idx),
    value: pressedIndices.includes(idx) ? 1 : 0,
  }));
  return {
    id,
    index: 0,
    connected: true,
    mapping: 'standard',
    axes: [0, 0, 0, 0],
    buttons,
  };
}

test('pitch invader attack suspends ambient stadium match, causes survivors to flee, and supports 118 revival', () => {
  const match = createFootballMatch({ seed: 2026, aiVsAi: true });
  const target = match.players[0];
  target.x = 0;
  target.z = 0;

  // First non-lethal hit (1 damage out of 2 HP) -> injured + match suspended + survivors flee
  const hit1 = damageAmbientFootballPlayer(match, target.id, 1, 3.0, 0, -4, 0);
  assert.equal(hit1.outcome, 'injured');
  assert.equal(hit1.newlySuspended, true);
  assert.equal(match.suspended, true);
  assert.equal(target.lifeState, 'injured');
  assert.ok(match.events.some((e) => e.kind === 'whistle_fulltime'));

  const fleeingCount = match.players.filter((p) => p.id !== target.id && p.lifeState === 'fleeing').length;
  assert.equal(fleeingCount, match.players.length - 1, 'All surviving footballers must flee in panic');

  // Step suspended match: injured player falls to ground, survivors run away from invader
  const survivor = match.players.find((p) => p.id !== target.id)!;
  survivor.x = 2;
  survivor.z = 0;
  const startDistFromInvader = Math.hypot(survivor.x - (-4), survivor.z - 0);
  for (let i = 0; i < 20; i++) {
    stepSuspendedFootballMatch(match, 0.05, -4, 0);
  }
  assert.ok((target.fallProgress ?? 0) >= 0.99, 'Injured player must collapse onto turf');
  const endDistFromInvader = Math.hypot(survivor.x - (-4), survivor.z - 0);
  assert.ok(endDistFromInvader > startDistFromInvader + 2.0, 'Surviving player must sprint away from pitch invader');

  // 118 paramedic revives the injured footballer on-site
  reviveAmbientFootballPlayer(target);
  assert.equal(target.lifeState, 'fleeing');
  assert.equal(target.hp, 2);
  assert.equal(target.emsAssessed, true);

  // Lethal blow (2 damage) kills the player cleanly without re-triggering newlySuspended
  const hit2 = damageAmbientFootballPlayer(match, target.id, 2, 4.0, 1.0, -4, 0);
  assert.equal(hit2.outcome, 'dead');
  assert.equal(hit2.newlySuspended, false);
  assert.equal(target.lifeState, 'dead');
});

test('gamepadMenuNav helpers step focus, cycle tabs, clamp sliders, and map controller glyphs', () => {
  assert.equal(stepFocusIndex(0, -1, 4, true), 3);
  assert.equal(stepFocusIndex(3, 1, 4, true), 0);
  assert.equal(stepFocusIndex(0, -1, 4, false), 0);
  assert.equal(stepFocusIndex(0, 1, 0, true), -1);

  assert.equal(cycleIndex(4, 1, 5), 0);
  assert.equal(cycleIndex(0, -1, 5), 4);

  // Fine 0..1 audio slider (step 0.01) advances briskly by 0.05 without floating-point drift
  assert.equal(stepSliderValue(0.5, 1, 0, 1, 0.01), 0.55);
  assert.equal(stepSliderValue(0.02, -1, 0, 1, 0.01), 0);
  // Coarser drawDistance slider (180..560, step 20) honors exact 20m step
  assert.equal(stepSliderValue(200, 1, 180, 560, 20), 220);

  assert.equal(getGamepadGlyphs('playstation').confirm, '✕');
  assert.equal(getGamepadGlyphs('playstation').lb, 'L1');
  assert.equal(getGamepadGlyphs('xbox').confirm, 'A');
  assert.equal(getGamepadGlyphs('switch').rb, 'R');
});

test('mapStandardGamepad detects LB and RB rising edges only on initial press', () => {
  const prev: boolean[] = [];
  const frame = createEmptyGamepadFrame();

  // Frame 1: LB pressed -> lbPressed true
  mapStandardGamepad(makePad([4]), prev, frame);
  assert.equal(frame.lbPressed, true);
  assert.equal(frame.rbPressed, false);

  // Frame 2: LB still held -> lbPressed false (no repeat spam)
  mapStandardGamepad(makePad([4]), prev, frame);
  assert.equal(frame.lbPressed, false);

  // Frame 3: RB pressed -> rbPressed true
  mapStandardGamepad(makePad([5]), prev, frame);
  assert.equal(frame.rbPressed, true);
  assert.equal(frame.lbPressed, false);
});

test('trafficAiLogic IDM brakes smoothly for closing lead car, pedestrians, and upcoming sharp bends', () => {
  const personality = createDriverPersonality(3, false);

  // 1. Predictive curve slowdown before a 90° bend within 10m
  const straightSpeed = computeCurveSpeedLimit(12, 0.05, 10);
  const sharpTurnSpeed = computeCurveSpeedLimit(12, Math.PI / 2, 10);
  assert.equal(straightSpeed, 12);
  assert.ok(sharpTurnSpeed < 7.5, `Expected corner slowdown < 7.5 m/s, got ${sharpTurnSpeed}`);

  // 2. Smooth proportional braking when closing fast on a slower lead vehicle
  const closingDecision = evaluateDriverSpeed({
    currentSpeed: 12,
    freeSpeed: 12,
    leadGap: 11,
    leadSpeed: 2,
    pedDist: Infinity,
    upcomingTurnRad: 0,
    distToTurn: Infinity,
    yieldForSiren: false,
    emergencyClose: false,
    intersectionBlocked: false,
    intersectionDist: Infinity,
    overtaking: false,
    personality,
  });
  assert.ok(closingDecision.targetSpeed < 8, 'Bot must slow down for slower lead car ahead');
  assert.ok(closingDecision.throttle < 0, 'Bot must apply smooth proportional brake when closing');
  assert.equal(closingDecision.yieldingToPed, false);

  // 3. Full yield & hard brake for pedestrian stepping into forward safety cone
  const pedDecision = evaluateDriverSpeed({
    currentSpeed: 9,
    freeSpeed: 11,
    leadGap: Infinity,
    leadSpeed: 11,
    pedDist: 5.0,
    upcomingTurnRad: 0,
    distToTurn: Infinity,
    yieldForSiren: false,
    emergencyClose: false,
    intersectionBlocked: false,
    intersectionDist: Infinity,
    overtaking: false,
    personality,
  });
  assert.equal(pedDecision.targetSpeed, 0);
  assert.equal(pedDecision.yieldingToPed, true);
  assert.ok(pedDecision.throttle < -0.5, 'Bot must brake firmly for pedestrian in path');
});

test('trafficAiLogic recovery engages lateral lane-change bypass, reverse maneuver, and off-screen respawn', () => {
  const rec = createRecoveryState();

  // 1. Stationary obstacle ahead with clear left passing lane -> smooth lateral bypass (laneBias -> -1)
  for (let i = 0; i < 10; i++) {
    stepBotRecovery(rec, 0.1, 3.0, true, true, true, false, 1);
  }
  assert.ok(rec.laneBias <= -0.95, `Expected full left lane bypass, got ${rec.laneBias}`);

  // 2. Physically wedged with adjacent lane blocked -> triggers reverse-and-countersteer after 4.4s
  const stuckRec = createRecoveryState();
  let reversed = false;
  for (let i = 0; i < 50; i++) {
    const out = stepBotRecovery(stuckRec, 0.1, 0.05, true, true, false, false, -1);
    if (out.reversing) {
      reversed = true;
      assert.ok(out.reverseThrottle < 0, 'Reverse recovery must apply reverse throttle');
      assert.ok(out.reverseSteer < 0, 'Reverse recovery must apply counter-steer');
      break;
    }
  }
  assert.equal(reversed, true, 'Wedged bot must enter reverse recovery maneuver');

  // 3. Sustained hard deadlock (> 9.5s total) eventually requests clean off-screen respawn
  let respawnRequested = false;
  for (let i = 0; i < 80; i++) {
    const out = stepBotRecovery(stuckRec, 0.1, 0.0, true, true, false, false, 1);
    if (out.requestOffscreenRespawn) {
      respawnRequested = true;
      break;
    }
  }
  assert.equal(respawnRequested, true, 'Hard-deadlocked bot must request off-screen respawn');
});

test('computeTrafficSteer converges heading and lateral lane offset under ArcadeCar kinematics', () => {
  // Verify negative-feedback convergence for all 4 axial headings (+Z, -Z, +X, -X)
  const cases: Array<{ axis: 'x' | 'z'; dir: 1 | -1; angle: number }> = [
    { axis: 'z', dir: 1, angle: 0 },
    { axis: 'z', dir: -1, angle: Math.PI },
    { axis: 'x', dir: 1, angle: Math.PI / 2 },
    { axis: 'x', dir: -1, angle: -Math.PI / 2 },
  ];

  for (const c of cases) {
    let x = c.axis === 'z' ? 2.4 : 0;
    let z = c.axis === 'x' ? 2.4 : 0;
    let heading = c.angle + 0.45;
    const speed = 10;
    const dt = 0.05;
    const steerSign = c.axis === 'x' ? c.dir : -c.dir;

    for (let i = 0; i < 120; i++) {
      const err = c.axis === 'x' ? (0 - z) : (0 - x);
      const steer = computeTrafficSteer(c.angle, heading, 2.85, err, steerSign, 0.24, 0);
      // Exact ArcadeCar forward integration: heading -= steer * turnRate * dt
      heading -= steer * 1.9 * dt;
      x += Math.sin(heading) * speed * dt;
      z += Math.cos(heading) * speed * dt;
    }

    const finalHeadingErr = Math.abs(angleDiff(c.angle, heading));
    const finalLateralErr = Math.abs(c.axis === 'x' ? z : x);
    assert.ok(
      finalHeadingErr < 0.08,
      `Axis ${c.axis} dir ${c.dir}: heading failed to converge (err=${finalHeadingErr.toFixed(3)})`,
    );
    assert.ok(
      finalLateralErr < 0.25,
      `Axis ${c.axis} dir ${c.dir}: lane offset failed to converge (err=${finalLateralErr.toFixed(3)})`,
    );
  }
});

test('ArcadeCar collides solidly with circular world props and CircleSpatialGrid ray traversal finds hit circles', () => {
  const prevDoc = (globalThis as any).document;
  const noopGrad = { addColorStop() {} };
  const fakeCtx = new Proxy(
    {
      createLinearGradient: () => noopGrad,
      createRadialGradient: () => noopGrad,
      measureText: () => ({ width: 10 }),
      getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    },
    {
      get(target, prop) {
        if (prop in target) return (target as any)[prop];
        return () => {};
      },
    },
  );
  (globalThis as any).document = {
    createElement: () => ({ width: 64, height: 64, getContext: () => fakeCtx }),
  };

  try {
    const car = new ArcadeCar('sedan', 0, 0, 0);
    car.vx = 0;
    car.vz = 14;
    car.speed = 14;

    const propCircle = { x: 0, z: 3.1, r: 0.9 };
    const offAxisCircle = { x: 40, z: 40, r: 1.0 };
    const circles = [propCircle, offAxisCircle];
    const info = {
      onRoad: () => true,
      colliders: [],
      circles,
      bounds: { xMin: -200, xMax: 200, zMin: -200, zMax: 200 },
    };

    let maxImpulse = 0;
    for (let i = 0; i < 12; i++) {
      car.update(0.03, { throttle: 1, steer: 0, handbrake: false }, info, 0);
      if (car.impactImpulse > maxImpulse) maxImpulse = car.impactImpulse;
    }

    assert.ok(maxImpulse > 1.0, `Expected non-trivial impactImpulse against circular prop, got ${maxImpulse}`);
    for (const cc of car.collisionCircles) {
      const d = Math.hypot(cc.x - propCircle.x, cc.z - propCircle.z);
      assert.ok(
        d >= cc.r + propCircle.r - 0.12,
        `Car chassis circle penetrated prop circle (dist=${d.toFixed(3)}, min=${(cc.r + propCircle.r).toFixed(3)})`,
      );
    }

    // Verify CircleSpatialGrid.forEachAlongRayXZ visits the aligned prop along +Z ray and skips distant props
    const grid = getCircleGrid(circles);
    const visited: typeof circles = [];
    grid.forEachAlongRayXZ(0, -5, 0, 1, 0, 20, (c) => {
      visited.push(c);
    });
    assert.ok(visited.includes(propCircle), 'Ray traversal must visit aligned circular prop');
    assert.ok(!visited.includes(offAxisCircle), 'Ray traversal must skip distant off-axis props');
  } finally {
    if (prevDoc === undefined) delete (globalThis as any).document;
    else (globalThis as any).document = prevDoc;
  }
});
