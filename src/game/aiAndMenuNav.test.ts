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
  createDriverPersonality,
  createRecoveryState,
  evaluateDriverSpeed,
  stepBotRecovery,
} from '../traffic/trafficAiLogic';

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
