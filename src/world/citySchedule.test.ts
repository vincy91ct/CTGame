import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateCitySchedule } from './citySchedule';

test('evaluateCitySchedule reaches strong rush-hour peaks during daytime', () => {
  const morningRush = evaluateCitySchedule(9.5);
  assert.equal(morningRush.phase, 'morning_rush');
  assert.ok(morningRush.trafficScale >= 1.25, `Expected morning rush traffic >= 1.25, got ${morningRush.trafficScale}`);
  assert.ok(morningRush.pedestrianScale >= 1.2, `Expected morning rush peds >= 1.2, got ${morningRush.pedestrianScale}`);

  const eveningRush = evaluateCitySchedule(18.25);
  assert.equal(eveningRush.phase, 'evening_rush');
  assert.ok(eveningRush.trafficScale >= 1.25, `Expected evening rush traffic >= 1.25, got ${eveningRush.trafficScale}`);
  assert.ok(eveningRush.pedestrianScale >= 1.25, `Expected evening rush peds >= 1.25, got ${eveningRush.pedestrianScale}`);
});

test('evaluateCitySchedule maintains a lively medium traffic & pedestrian floor at night', () => {
  for (const h of [0.5, 3.5, 23.25]) {
    const night = evaluateCitySchedule(h);
    assert.equal(night.phase, 'night');
    assert.ok(
      night.trafficScale >= 0.50 && night.trafficScale <= 0.72,
      `Expected medium night traffic floor at ${h}h, got ${night.trafficScale}`,
    );
    assert.ok(
      night.pedestrianScale >= 0.48 && night.pedestrianScale <= 0.72,
      `Expected night ped floor at ${h}h, got ${night.pedestrianScale}`,
    );
  }
});

test('evaluateCitySchedule activates live Stadio Massimino AI matches in day and evening hours only', () => {
  for (const activeHour of [8.5, 10.0, 13.0, 17.5, 21.5, 22.85]) {
    assert.equal(
      evaluateCitySchedule(activeHour).stadiumMatchActive,
      true,
      `Expected stadium match active at ${activeHour}h`,
    );
  }
  for (const offHour of [1.0, 4.0, 6.5, 23.0]) {
    assert.equal(
      evaluateCitySchedule(offHour).stadiumMatchActive,
      false,
      `Expected stadium match off at ${offHour}h`,
    );
  }
});

test('evaluateCitySchedule wraps negative or >=24h hours cleanly', () => {
  assert.equal(evaluateCitySchedule(27.5).hour, 3.5);
  assert.equal(evaluateCitySchedule(-2.0).hour, 22.0);
});

test('evaluateCitySchedule enables nocturnal waste collection strictly between 22:00 and 05:30', () => {
  for (const activeHour of [22.0, 23.25, 0.0, 2.5, 5.25, 26.5, -1.5]) {
    assert.equal(
      evaluateCitySchedule(activeHour).wasteCollectionActive,
      true,
      `Expected waste collection active at ${activeHour}h`,
    );
  }
  for (const inactiveHour of [5.5, 6.0, 9.5, 13.0, 18.5, 21.9]) {
    assert.equal(
      evaluateCitySchedule(inactiveHour).wasteCollectionActive,
      false,
      `Expected waste collection inactive at ${inactiveHour}h`,
    );
  }
});

