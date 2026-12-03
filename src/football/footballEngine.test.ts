import test from 'node:test';
import assert from 'node:assert/strict';
import { STADIO_PITCH_TELEPORT_POS, STADIO_TELEPORT_POS } from '../world/stadio/stadioLayout';
import { CATANIA_TEAM, OPPONENT_TEAMS, pickRandomOpponent } from './footballTeams';
import {
  BALL_RADIUS,
  HALF_DURATION_SEC,
  MATCH_DURATION_SEC,
  PITCH_HALF_X,
  createFootballMatch,
  executePass,
  executeShot,
  isPointInsideMassiminoStadium,
  stepFootballMatch,
  type FootballInput,
} from './footballEngine';

const IDLE_INPUT: FootballInput = {
  moveX: 0,
  moveZ: 0,
  sprint: false,
  passPressed: false,
  shootHeld: false,
  shootPressed: false,
  shootReleased: false,
  lobPressed: false,
};

test('pickRandomOpponent returns valid rival teams distinct from Catania', () => {
  const seen = new Set<string>();
  for (let i = 0; i < OPPONENT_TEAMS.length; i++) {
    const opp = pickRandomOpponent(() => (i + 0.1) / OPPONENT_TEAMS.length);
    assert.notEqual(opp.id, CATANIA_TEAM.id);
    assert.equal(opp.roster.length, 7);
    seen.add(opp.id);
  }
  assert.equal(seen.size, OPPONENT_TEAMS.length);
});

test('isPointInsideMassiminoStadium detects pitch center and rejects outside Piazza del Duomo & forecourt', () => {
  assert.equal(
    isPointInsideMassiminoStadium(STADIO_PITCH_TELEPORT_POS[0], STADIO_PITCH_TELEPORT_POS[1]),
    true,
  );
  // Piazza Spedini exterior forecourt is outside the inner stadium bowl
  assert.equal(
    isPointInsideMassiminoStadium(STADIO_TELEPORT_POS[0], STADIO_TELEPORT_POS[1]),
    false,
  );
  // Piazza del Duomo (origin) is far outside the stadium
  assert.equal(isPointInsideMassiminoStadium(0, 0), false);
});

test('createFootballMatch initializes 14 players, 3-minute clock, and Catania vs Rival', () => {
  const match = createFootballMatch({ seed: 1946 });
  assert.equal(match.homeTeam.id, 'catania');
  assert.notEqual(match.awayTeam.id, 'catania');
  assert.equal(match.players.length, 14);
  assert.equal(match.remainingSec, MATCH_DURATION_SEC);
  assert.equal(MATCH_DURATION_SEC, 180);
  assert.equal(match.homeScore, 0);
  assert.equal(match.awayScore, 0);
  assert.equal(match.phase, 'kickoff');
});

test('kickoff transitions to playing, dribbling advances ball, and passing switches to receiver', () => {
  const match = createFootballMatch({ seed: 77 });
  for (let i = 0; i < 40; i++) {
    stepFootballMatch(match, IDLE_INPUT, 0.05);
  }
  assert.equal(match.phase, 'playing');
  const startOwnerId = match.ball.ownerId;
  assert.ok(startOwnerId !== null, 'Kickoff striker should hold the ball');

  const startX = match.ball.x;
  for (let i = 0; i < 15; i++) {
    stepFootballMatch(match, { ...IDLE_INPUT, moveX: 1, moveZ: 0, sprint: true }, 0.05);
  }
  assert.ok(match.ball.x > startX + 3.0, 'Dribbling forward must carry the ball toward opponent goal');

  const carrier = match.players.find((p) => p.id === match.ball.ownerId)!;
  const target = executePass(match, carrier, -1, 0, false);
  assert.ok(target !== null, 'Pass should find an open Catania teammate');
  assert.equal(match.ball.ownerId, null);
  assert.equal(match.controlledPlayerId, target!.id);
});

test('shooting into the open net scores a goal for Catania and triggers celebration + kickoff reset', () => {
  const match = createFootballMatch({ seed: 123 });
  match.phase = 'playing';
  // Position Catania striker right in front of the away goal, move away GK aside
  const striker = match.players.find((p) => p.team === 'home' && p.role === 'ST')!;
  const awayGk = match.players.find((p) => p.team === 'away' && p.role === 'GK')!;
  striker.x = PITCH_HALF_X - 9;
  striker.z = 0;
  awayGk.z = 12; // out of the way for deterministic test
  match.ball.ownerId = striker.id;
  match.ball.x = striker.x + 0.6;
  match.ball.z = 0;
  match.ball.y = BALL_RADIUS;

  executeShot(match, striker, 0.72, 1, 0);
  assert.equal(match.homeShots, 1);

  let goalTriggered = false;
  for (let i = 0; i < 40; i++) {
    const ev = stepFootballMatch(match, IDLE_INPUT, 0.04);
    if (ev.some((e) => e.kind === 'goal')) {
      goalTriggered = true;
      break;
    }
  }
  assert.equal(goalTriggered, true, 'Ball crossing into goal frame must trigger a goal event');
  assert.equal(match.homeScore, 1);
  assert.equal(match.phase, 'goal');
  assert.equal(match.goals.length, 1);
  assert.equal(match.goals[0].scorerName, striker.name);

  // Advance past celebration timer -> resets to kickoff at center spot
  for (let i = 0; i < 80; i++) {
    stepFootballMatch(match, IDLE_INPUT, 0.05);
  }
  assert.equal(match.ball.x, 0);
  assert.equal(match.ball.z, 0);
});

test('slide tackle steals ball cleanly from an opposing ball carrier', () => {
  const match = createFootballMatch({ seed: 99 });
  match.phase = 'playing';
  const opp = match.players.find((p) => p.team === 'away' && p.role === 'ST')!;
  const defender = match.players.find((p) => p.team === 'home' && p.role === 'CM')!;
  opp.x = 0;
  opp.z = 0;
  defender.x = -1.8;
  defender.z = 0;
  match.controlledPlayerId = defender.id;
  match.ball.ownerId = opp.id;
  match.ball.x = 0.4;
  match.ball.z = 0;

  stepFootballMatch(match, { ...IDLE_INPUT, moveX: 1, moveZ: 0, shootPressed: true }, 0.04);
  for (let i = 0; i < 8; i++) {
    stepFootballMatch(match, IDLE_INPUT, 0.04);
  }
  assert.equal(match.ball.ownerId, defender.id, 'Slide tackle lunge should dispossess opponent');
  assert.ok(opp.stunTimer > 0, 'Tackled opponent should briefly stumble');
});

test('3-minute match progresses through halftime side-swap at 90s to fulltime at 180s with reward cash', () => {
  const match = createFootballMatch({ seed: 2026 });
  match.phase = 'playing';
  match.elapsedSec = HALF_DURATION_SEC - 0.08;
  match.remainingSec = MATCH_DURATION_SEC - match.elapsedSec;

  // Cross halftime
  let hitHalftime = false;
  for (let i = 0; i < 5; i++) {
    const ev = stepFootballMatch(match, IDLE_INPUT, 0.04);
    if (ev.some((e) => e.kind === 'whistle_halftime')) hitHalftime = true;
  }
  assert.equal(hitHalftime, true);
  assert.equal(match.phase, 'halftime');

  // Wait through halftime interval -> switches to half 2 & flips Catania attack direction
  for (let i = 0; i < 70; i++) {
    stepFootballMatch(match, IDLE_INPUT, 0.05);
  }
  assert.equal(match.half, 2);
  assert.equal(match.homeAttackDir, -1);

  // Advance to 3:00 full-time
  match.phase = 'playing';
  match.homeScore = 2;
  match.awayScore = 1;
  match.elapsedSec = MATCH_DURATION_SEC - 0.06;
  let hitFulltime = false;
  for (let i = 0; i < 5; i++) {
    const ev = stepFootballMatch(match, IDLE_INPUT, 0.04);
    if (ev.some((e) => e.kind === 'whistle_fulltime')) hitFulltime = true;
  }
  assert.equal(hitFulltime, true);
  assert.equal(match.phase, 'fulltime');
  assert.equal(match.remainingSec, 0);
  assert.ok(match.rewardCash >= 1500, 'Winning match should grant Rossazzurri victory prize cash');
});

test('aiVsAi stadium mode advances autonomously with idle input and loops cleanly from fulltime to new kickoff', () => {
  const match = createFootballMatch({ seed: 3030, aiVsAi: true, warmupSec: 4.0 });
  assert.equal(match.aiVsAi, true);
  assert.equal(match.phase, 'playing');

  let maxBallTravel = 0;
  for (let i = 0; i < 140; i++) {
    stepFootballMatch(match, IDLE_INPUT, 0.05);
    maxBallTravel = Math.max(maxBallTravel, Math.hypot(match.ball.x, match.ball.z));
  }
  assert.ok(maxBallTravel > 4.0, `Expected AI-vs-AI players to dribble/pass ball across pitch, traveled ${maxBallTravel.toFixed(2)}m`);
  assert.ok(match.homePossessionSec + match.awayPossessionSec > 5.0);

  // Trigger fulltime from 2nd half and ensure aiVsAi restarts into a fresh kickoff automatically after intermission
  match.phase = 'playing';
  match.half = 2;
  match.elapsedSec = MATCH_DURATION_SEC - 0.02;
  match.homeScore = 2;
  match.awayScore = 1;
  stepFootballMatch(match, IDLE_INPUT, 0.05);
  assert.equal(match.phase, 'fulltime');

  for (let i = 0; i < 120; i++) {
    stepFootballMatch(match, IDLE_INPUT, 0.05);
  }
  assert.notEqual(match.phase, 'fulltime', 'aiVsAi match should restart cleanly after fulltime pause');
  assert.equal(match.homeScore, 0);
  assert.equal(match.awayScore, 0);
  assert.equal(match.half, 1);
});
