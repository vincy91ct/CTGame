import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createNfsDriveState,
  registerNfsNearMiss,
  resolveArcadeWallImpact,
  stepNfsDriving,
  type NfsVehicleSpec,
} from './nfsDrivingPhysics';

const SPORTS_SPEC: NfsVehicleSpec = {
  type: 'sports',
  maxSpeed: 48,
  reverseSpeed: 12,
  accel: 30,
  brakeForce: 40,
  drag: 0.42,
  grassDrag: 1.05,
  grassMaxSpeed: 30,
  grassAccelMul: 0.72,
  steerMaxLow: 2.3,
  steerMaxHigh: 0.85,
  steerSpeedRef: 42,
  yawResponse: 1.15,
  grip: 8.0,
  handbrakeGrip: 1.5,
  isMoto: false,
  isHeavy: false,
};

function simulate(
  steps: number,
  dt: number,
  init: { vx: number; vz: number; heading: number },
  inputFn: (i: number) => { throttle: number; steer: number; handbrake: boolean; boost: boolean },
  initialNos = 75,
) {
  const state = createNfsDriveState(initialNos);
  let { vx, vz, heading } = init;
  let upshifts = 0;
  let peakSpeed = 0;
  let maxDriftAngle = 0;
  let bankedTotal = 0;

  for (let i = 0; i < steps; i++) {
    const res = stepNfsDriving(vx, vz, heading, state, inputFn(i), SPORTS_SPEC, dt);
    vx = res.vx;
    vz = res.vz;
    heading = res.heading;
    if (res.justShifted) upshifts++;
    peakSpeed = Math.max(peakSpeed, Math.hypot(vx, vz));
    maxDriftAngle = Math.max(maxDriftAngle, Math.abs(state.driftAngleRad));
    bankedTotal += res.bankedDriftScore;
  }

  return { state, vx, vz, heading, upshifts, peakSpeed, maxDriftAngle, bankedTotal };
}

describe('NFS Arcade Driving Physics Engine', () => {
  it('accelerates briskly through 6 forward gears with upshift events', () => {
    const res = simulate(
      240,
      1 / 60,
      { vx: 0, vz: 0, heading: 0 },
      () => ({ throttle: 1, steer: 0, handbrake: false, boost: false }),
    );
    assert.ok(res.peakSpeed > 38, `Expected strong top speed, got ${res.peakSpeed.toFixed(2)}`);
    assert.ok(res.state.gear >= 4, `Expected gear >= 4 at speed, got ${res.state.gear}`);
    assert.ok(res.upshifts >= 3, `Expected at least 3 upshifts, got ${res.upshifts}`);
    assert.ok(res.state.rpmNorm > 0.45 && res.state.rpmNorm <= 1.0);
  });

  it('activates Nitrous (NOS) for higher acceleration and higher top speed while draining NOS', () => {
    const base = simulate(
      150,
      1 / 60,
      { vx: 0, vz: 18, heading: 0 },
      () => ({ throttle: 1, steer: 0, handbrake: false, boost: false }),
    );
    const boosted = simulate(
      150,
      1 / 60,
      { vx: 0, vz: 18, heading: 0 },
      () => ({ throttle: 1, steer: 0, handbrake: false, boost: true }),
      100,
    );
    assert.ok(
      boosted.peakSpeed > base.peakSpeed + 8,
      `Expected NOS peak speed (${boosted.peakSpeed.toFixed(1)}) >> base (${base.peakSpeed.toFixed(1)})`,
    );
    assert.ok(boosted.state.nos < 60, `Expected NOS to drain while boosting, remaining=${boosted.state.nos.toFixed(1)}`);
  });

  it('initiates Brake-to-Drift cleanly, accumulates drift score, refills NOS, and grants exit boost', () => {
    const res = simulate(
      210,
      1 / 60,
      { vx: 0, vz: 26, heading: 0 },
      (i) => {
        if (i < 12) return { throttle: -1, steer: 1, handbrake: false, boost: false }; // Brake-to-drift tap
        if (i < 110) return { throttle: 1, steer: 0.7, handbrake: false, boost: false }; // Hold power-slide
        return { throttle: 1, steer: 0, handbrake: false, boost: false }; // Straighten out & bank
      },
      30,
    );
    assert.ok(res.maxDriftAngle > 0.22, `Expected noticeable drift slip angle, got ${res.maxDriftAngle.toFixed(3)} rad`);
    assert.ok(res.maxDriftAngle < 1.15, `Expected anti-spin stabilization to cap slip angle, got ${res.maxDriftAngle.toFixed(3)}`);
    assert.ok(res.state.nos > 35, `Expected drifting to refill NOS from 30, got ${res.state.nos.toFixed(1)}`);
    assert.ok(res.bankedTotal >= 50 || res.state.driftScore >= 50, 'Expected drift points accumulated/banked');
  });

  it('supports handbrake drift and prevents spinout under sustained steering', () => {
    const res = simulate(
      120,
      1 / 60,
      { vx: 0, vz: 24, heading: 0 },
      (i) => ({ throttle: 1, steer: 1, handbrake: i < 22, boost: false }),
      40,
    );
    assert.ok(res.maxDriftAngle > 0.25, 'Expected handbrake to kick out rear');
    assert.ok(Math.hypot(res.vx, res.vz) > 10, 'Expected drift drive retention to preserve cornering speed');
  });

  it('shifts cleanly into Reverse gear when braking below standstill', () => {
    const res = simulate(
      90,
      1 / 60,
      { vx: 0, vz: 0, heading: 0 },
      () => ({ throttle: -1, steer: 0, handbrake: false, boost: false }),
    );
    assert.equal(res.state.gear, -1);
    assert.ok(res.vz < -4, `Expected reverse motion, got vz=${res.vz.toFixed(2)}`);
  });

  it('recharges NOS on high-speed near-miss with traffic', () => {
    const state = createNfsDriveState(40);
    const added = registerNfsNearMiss(state, 28);
    assert.ok(added >= 10);
    assert.ok(state.nos > 50);
    assert.equal(state.nearMissFlash, 1.0);
  });

  it('glides along walls on glancing impacts without killing tangential speed', () => {
    // Driving fast along +Z (vz=30) with slight inward glance toward wall at +X (vx=6, wall normal (-1, 0))
    const res = resolveArcadeWallImpact(6, 30, -1, 0, 0.35);
    assert.ok(res.vz > 26, `Expected glancing wall-slide to preserve tangential speed, got vz=${res.vz.toFixed(2)}`);
    assert.ok(res.wallScrape > 0.5, 'Expected wall scrape signal for sparks');
    assert.ok(res.impactImpulse < 6, 'Expected reduced damage impulse on glancing scrape');
  });
});
