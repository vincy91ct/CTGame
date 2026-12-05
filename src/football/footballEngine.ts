import { STADIO_METRICS, isPointInStadion } from '../world/stadio/stadioLayout';
import { STRUCTURE_BY_ID, worldToSpecLocal } from '../world/cataniaRegistry';
import {
  CATANIA_TEAM,
  pickRandomOpponent,
  type FootballTeamSpec,
  type PlayerRole,
} from './footballTeams';

/**
 * Pure Three.js-free FIFA '98 Arcade Football Match Simulation Engine.
 *
 * Operates in Stadio Angelo Massimino local pitch coordinates:
 * - X axis: length of the pitch [-PITCH_HALF_X, +PITCH_HALF_X] (~ ±47.73m)
 * - Z axis: width of the pitch  [-PITCH_HALF_Z, +PITCH_HALF_Z] (~ ±27.16m)
 * - Y axis: height above pitch surface (0 = turf, pitch world elevation = 0.36m)
 *
 * Strictly isolated to stadium match mode — zero impact on open-world Catania gameplay.
 */

export const PITCH_HALF_X = STADIO_METRICS.pitchW * 0.5 * (1 - 2 * STADIO_METRICS.pitchPadXRatio); // ~47.734m
export const PITCH_HALF_Z = STADIO_METRICS.pitchD * 0.5 * (1 - 2 * STADIO_METRICS.pitchPadZRatio); // ~27.164m
export const GOAL_HALF_W = 3.66; // 7.32m official FIFA goal width
export const GOAL_HEIGHT = 2.48; // matches stadioModule.ts goalH
export const GOAL_DEPTH = 2.25;  // matches stadioModule.ts goalD
export const BALL_RADIUS = 0.24;
export const PITCH_WORLD_Y = 0.36;

export const MATCH_DURATION_SEC = 180; // 3 full real-time minutes (90s per half)
export const HALF_DURATION_SEC = 90;

export type TeamSide = 'home' | 'away';

export type MatchPhase =
  | 'kickoff'
  | 'playing'
  | 'goal'
  | 'halftime'
  | 'fulltime';

export type FootballEventKind =
  | 'whistle_kickoff'
  | 'whistle_short'
  | 'whistle_halftime'
  | 'whistle_fulltime'
  | 'kick'
  | 'pass'
  | 'tackle'
  | 'save'
  | 'post'
  | 'goal';

export interface FootballAudioEvent {
  kind: FootballEventKind;
  power: number;
  team?: TeamSide;
}

export type FootballPlayerLifeState = 'active' | 'fleeing' | 'injured' | 'dead' | 'loaded';

export interface FootballPlayer {
  id: number;
  team: TeamSide;
  number: number;
  name: string;
  role: PlayerRole;
  x: number;
  z: number;
  vx: number;
  vz: number;
  facing: number; // radians in pitch XZ: atan2(dx, dz)
  homeX: number;  // canonical anchor assuming attacking +X
  homeZ: number;
  stamina: number; // 0..1
  stridePhase: number;
  kickAnim: number; // 0..1 decays rapidly after kick
  tackleTimer: number; // >0 while executing slide tackle lunge
  tackleDirX: number;
  tackleDirZ: number;
  tackleCooldown: number;
  stunTimer: number; // >0 briefly after being tackled
  diveTimer: number; // goalkeeper dive animation
  diveDirZ: number;
  aiThinkTimer: number;
  /** Ambient pitch-invader combat fields (unused in official FIFA '98 match mode). */
  hp?: number;
  lifeState?: FootballPlayerLifeState;
  fallProgress?: number;
  fallRoll?: number;
  emsClaimed?: boolean;
  emsAssessed?: boolean;
  carryLocalPos?: { x: number; y: number; z: number; facing: number } | null;
}

export interface FootballBall {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spinX: number;
  spinZ: number;
  ownerId: number | null;
  lastTouchTeam: TeamSide;
  lastTouchPlayerId: number | null;
  pickupLockTimer: number;
  pickupLockPlayerId: number | null;
  inGoalNet: TeamSide | null; // which goal net trapped the ball
}

export interface GoalLogEntry {
  team: TeamSide;
  scorerName: string;
  scorerNumber: number;
  matchMinute: number;
}

export interface FootballInput {
  /** Desired movement vector in PITCH LOCAL space (already rotated from active camera) */
  moveX: number;
  moveZ: number;
  sprint: boolean;
  /** Edge-triggered pass (with ball) or switch player (without ball) */
  passPressed: boolean;
  /** Held shoot button (charges FIFA '98 power bar while in possession) */
  shootHeld: boolean;
  /** Edge-triggered shoot press (slide tackle when off the ball) */
  shootPressed: boolean;
  /** Edge-triggered shoot release (fires charged shot) */
  shootReleased: boolean;
  /** Edge-triggered through-ball / lob (with ball) or aggressive press (without ball) */
  lobPressed: boolean;
}

export interface FootballMatchState {
  homeTeam: FootballTeamSpec;
  awayTeam: FootballTeamSpec;
  phase: MatchPhase;
  phaseTimer: number;
  half: 1 | 2;
  /** Home (Catania) attack direction along pitch X: +1 in 1st half, -1 in 2nd half */
  homeAttackDir: 1 | -1;
  elapsedSec: number;
  remainingSec: number;
  homeScore: number;
  awayScore: number;
  homeShots: number;
  awayShots: number;
  homeShotsOnTarget: number;
  awayShotsOnTarget: number;
  homePossessionSec: number;
  awayPossessionSec: number;
  players: FootballPlayer[];
  ball: FootballBall;
  controlledPlayerId: number;
  passTargetPlayerId: number | null;
  shotCharging: boolean;
  shotPower: number; // 0..1
  bannerTitle: string;
  bannerSubtitle: string;
  bannerTeam: TeamSide | 'neutral';
  bannerTimer: number;
  kickoffTeam: TeamSide;
  goals: GoalLogEntry[];
  lastScorerId: number | null;
  crowdExcitement: number; // 0..1
  cameraShake: number;
  events: FootballAudioEvent[];
  rewardCash: number;
  /** Set true when an open-world pitch invader attacks footballers during an ambient stadium match. */
  suspended?: boolean;
  suspendedTimer?: number;
  invaderLocalX?: number;
  invaderLocalZ?: number;
  rngState: number;
  aiVsAi?: boolean;
}

const FORMATION_OFFSETS: Record<PlayerRole, readonly [number, number]> = {
  GK: [-0.94, 0.0],
  LB: [-0.52, -0.44],
  RB: [-0.52, 0.44],
  CM: [-0.18, -0.22],
  AM: [0.06, 0.24],
  LW: [0.34, -0.48],
  ST: [0.40, 0.10],
};

function nextRand(state: FootballMatchState): number {
  let t = (state.rngState += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function clampVal(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function hypot2(x: number, z: number): number {
  return Math.sqrt(x * x + z * z);
}

/**
 * Checks whether a world coordinate (x, z) is inside Stadio Angelo Massimino
 * (pitch, infield, sky-blue Mondo track, or interior bowl apron) where pressing E starts a match.
 */
export function isPointInsideMassiminoStadium(worldX: number, worldZ: number): boolean {
  const spec = STRUCTURE_BY_ID.stadio_massimino;
  const { lx, lz } = worldToSpecLocal(worldX, worldZ, spec);
  return isPointInStadion(lx, lz, STADIO_METRICS.straightHalf, STADIO_METRICS.bowlInnerR + 2.5);
}

export function getMatchDisplayMinute(elapsedSec: number): number {
  return Math.min(90, Math.floor((clampVal(elapsedSec, 0, MATCH_DURATION_SEC) / MATCH_DURATION_SEC) * 90));
}

export function computeMatchRewardCash(homeScore: number, awayScore: number): number {
  if (homeScore > awayScore) return 1500 + (homeScore - awayScore) * 350;
  if (homeScore === awayScore) return 600 + homeScore * 150;
  return 200 + homeScore * 100;
}

function makeTeamPlayers(team: TeamSide, spec: FootballTeamSpec, startId: number): FootballPlayer[] {
  return spec.roster.map((member, idx) => {
    const [fx, fz] = FORMATION_OFFSETS[member.role];
    return {
      id: startId + idx,
      team,
      number: member.num,
      name: member.name,
      role: member.role,
      x: fx * PITCH_HALF_X,
      z: fz * PITCH_HALF_Z,
      vx: 0,
      vz: 0,
      facing: team === 'home' ? Math.PI * 0.5 : -Math.PI * 0.5,
      homeX: fx * PITCH_HALF_X,
      homeZ: fz * PITCH_HALF_Z,
      stamina: 1,
      stridePhase: idx * 0.9,
      kickAnim: 0,
      tackleTimer: 0,
      tackleDirX: 0,
      tackleDirZ: 0,
      tackleCooldown: 0,
      stunTimer: 0,
      diveTimer: 0,
      diveDirZ: 0,
      aiThinkTimer: 0.25 + idx * 0.07,
    };
  });
}

export function createFootballMatch(
  options?: { opponent?: FootballTeamSpec; seed?: number; aiVsAi?: boolean; warmupSec?: number },
): FootballMatchState {
  const seed = options?.seed ?? ((Date.now() & 0x7fffffff) || 1946);
  let rngS = seed;
  const seededRng = () => {
    rngS = (rngS * 1664525 + 1013904223) >>> 0;
    return rngS / 4294967296;
  };
  const awayTeam = options?.opponent ?? pickRandomOpponent(seededRng);
  const homePlayers = makeTeamPlayers('home', CATANIA_TEAM, 0);
  const awayPlayers = makeTeamPlayers('away', awayTeam, 7);
  const players = [...homePlayers, ...awayPlayers];
  const aiVsAi = !!options?.aiVsAi;

  const state: FootballMatchState = {
    homeTeam: CATANIA_TEAM,
    awayTeam,
    phase: 'kickoff',
    phaseTimer: 1.35,
    half: 1,
    homeAttackDir: 1,
    elapsedSec: 0,
    remainingSec: MATCH_DURATION_SEC,
    homeScore: 0,
    awayScore: 0,
    homeShots: 0,
    awayShots: 0,
    homeShotsOnTarget: 0,
    awayShotsOnTarget: 0,
    homePossessionSec: 0,
    awayPossessionSec: 0,
    players,
    ball: {
      x: 0,
      y: BALL_RADIUS,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      spinX: 0,
      spinZ: 0,
      ownerId: null,
      lastTouchTeam: 'home',
      lastTouchPlayerId: null,
      pickupLockTimer: 0,
      pickupLockPlayerId: null,
      inGoalNet: null,
    },
    controlledPlayerId: 6, // Catania #9 Striker
    passTargetPlayerId: 4,
    shotCharging: false,
    shotPower: 0,
    bannerTitle: "CALCIO D'INIZIO",
    bannerSubtitle: `${CATANIA_TEAM.name.toUpperCase()} vs ${awayTeam.name.toUpperCase()} · MASSIMINO`,
    bannerTeam: 'home',
    bannerTimer: 2.2,
    kickoffTeam: 'home',
    goals: [],
    lastScorerId: null,
    crowdExcitement: 0.45,
    cameraShake: 0,
    events: [{ kind: 'whistle_kickoff', power: 1 }],
    rewardCash: 0,
    rngState: seed ^ 0x51a7c0de,
    aiVsAi,
  };

  arrangeForKickoff(state, 'home');
  if (aiVsAi && (options?.warmupSec ?? 0) > 0) {
    const idleInput: FootballInput = {
      moveX: 0,
      moveZ: 0,
      sprint: false,
      passPressed: false,
      shootHeld: false,
      shootPressed: false,
      shootReleased: false,
      lobPressed: false,
    };
    const steps = Math.min(400, Math.ceil((options!.warmupSec!) / 0.05));
    for (let s = 0; s < steps; s++) {
      stepFootballMatch(state, idleInput, 0.05);
    }
    state.events.length = 0;
  }
  return state;
}

export function getAttackDir(state: FootballMatchState, team: TeamSide): 1 | -1 {
  return team === 'home' ? state.homeAttackDir : (state.homeAttackDir === 1 ? -1 : 1);
}

/** Places all 14 players into their own half for a crisp FIFA '98 center kickoff. */
export function arrangeForKickoff(state: FootballMatchState, kickoffTeam: TeamSide): void {
  state.kickoffTeam = kickoffTeam;
  state.ball.x = 0;
  state.ball.y = BALL_RADIUS;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.spinX = 0;
  state.ball.spinZ = 0;
  state.ball.ownerId = null;
  state.ball.pickupLockTimer = 0;
  state.ball.pickupLockPlayerId = null;
  state.ball.inGoalNet = null;
  state.shotCharging = false;
  state.shotPower = 0;

  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    const atk = getAttackDir(state, p.team);
    p.vx = 0;
    p.vz = 0;
    p.tackleTimer = 0;
    p.stunTimer = 0;
    p.diveTimer = 0;
    p.kickAnim = 0;
    p.facing = atk > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;

    if (p.role === 'GK') {
      p.x = -atk * (PITCH_HALF_X - 2.6);
      p.z = 0;
    } else if (p.role === 'ST' && p.team === kickoffTeam) {
      p.x = -atk * 1.1;
      p.z = 0;
      if (p.team === 'home') state.controlledPlayerId = p.id;
    } else if (p.role === 'AM' && p.team === kickoffTeam) {
      p.x = -atk * 4.5;
      p.z = 5.5;
    } else {
      // Keep every player strictly in their own half outside center circle
      let rx = p.homeX * atk;
      if (rx * atk > -2.5) {
        rx = -atk * (p.role === 'ST' ? 10.5 : p.role === 'LW' ? 11.5 : 8.5);
      }
      p.x = rx;
      p.z = p.homeZ * (atk > 0 ? 1 : -1);
      if (p.team !== kickoffTeam) {
        const d = hypot2(p.x, p.z);
        if (d < 10.5) {
          p.x = -atk * 11.5;
        }
      }
    }
  }

  // Ensure Catania human always controls striker at kickoff
  const homeStriker = state.players.find((p) => p.team === 'home' && p.role === 'ST');
  if (homeStriker) state.controlledPlayerId = homeStriker.id;
}

function findPlayerById(state: FootballMatchState, id: number | null): FootballPlayer | null {
  if (id === null) return null;
  for (let i = 0; i < state.players.length; i++) {
    if (state.players[i].id === id) return state.players[i];
  }
  return null;
}

/** Picks the best teammate to receive a pass given an optional aim direction. */
export function selectBestPassTarget(
  state: FootballMatchState,
  passer: FootballPlayer,
  aimX: number,
  aimZ: number,
): FootballPlayer | null {
  const aimLen = hypot2(aimX, aimZ);
  const dirX = aimLen > 0.15 ? aimX / aimLen : Math.sin(passer.facing);
  const dirZ = aimLen > 0.15 ? aimZ / aimLen : Math.cos(passer.facing);

  let best: FootballPlayer | null = null;
  let bestScore = -1e9;
  const atk = getAttackDir(state, passer.team);

  for (let i = 0; i < state.players.length; i++) {
    const mate = state.players[i];
    if (mate.team !== passer.team || mate.id === passer.id) continue;
    const dx = mate.x - passer.x;
    const dz = mate.z - passer.z;
    const dist = hypot2(dx, dz);
    if (dist < 2.2 || dist > 56) continue;
    const dot = (dx * dirX + dz * dirZ) / dist;
    if (dot < -0.15 && mate.role === 'GK') continue;
    // Prefer aligned teammates at sweet pass distance (8..32m), slight bonus for forward progression
    const distScore = 1 - Math.abs(dist - 17) / 42;
    const fwdBonus = ((mate.x - passer.x) * atk) * 0.012;
    const gkPenalty = mate.role === 'GK' ? -0.45 : 0;
    const score = dot * 2.15 + distScore * 0.75 + fwdBonus + gkPenalty;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** Switches human control to the best Catania outfielder near the ball (excluding current if requested). */
export function switchControlledPlayer(
  state: FootballMatchState,
  excludeCurrent = false,
): FootballPlayer {
  const bx = state.ball.x + state.ball.vx * 0.18;
  const bz = state.ball.z + state.ball.vz * 0.18;
  let best: FootballPlayer | null = null;
  let bestDist = Infinity;

  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    if (p.team !== 'home' || p.role === 'GK') continue;
    if (excludeCurrent && p.id === state.controlledPlayerId) continue;
    const d = hypot2(p.x - bx, p.z - bz);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  if (!best) {
    best = state.players.find((p) => p.team === 'home' && p.role !== 'GK') ?? state.players[0];
  }
  state.controlledPlayerId = best.id;
  return best;
}

function releaseBallKick(
  state: FootballMatchState,
  kicker: FootballPlayer,
  vx: number,
  vy: number,
  vz: number,
  eventKind: 'kick' | 'pass',
  power: number,
): void {
  const b = state.ball;
  b.ownerId = null;
  b.lastTouchTeam = kicker.team;
  b.lastTouchPlayerId = kicker.id;
  b.pickupLockPlayerId = kicker.id;
  b.pickupLockTimer = 0.24;
  b.vx = vx;
  b.vy = vy;
  b.vz = vz;
  const spd = hypot2(vx, vz);
  if (spd > 0.1) {
    b.x = kicker.x + (vx / spd) * 0.78;
    b.z = kicker.z + (vz / spd) * 0.78;
    kicker.facing = Math.atan2(vx, vz);
  }
  b.y = Math.max(BALL_RADIUS, b.y);
  kicker.kickAnim = 1.0;
  state.events.push({ kind: eventKind, power, team: kicker.team });
}

export function executePass(
  state: FootballMatchState,
  passer: FootballPlayer,
  aimX: number,
  aimZ: number,
  isLob = false,
): FootballPlayer | null {
  const target = selectBestPassTarget(state, passer, aimX, aimZ);
  let dx: number;
  let dz: number;
  let dist: number;
  if (target) {
    // Lead the receiver slightly based on their current velocity + attack direction
    const leadT = isLob ? 0.55 : 0.28;
    const atk = getAttackDir(state, passer.team);
    const tx = clampVal(target.x + target.vx * leadT + (isLob ? atk * 4.5 : 0), -PITCH_HALF_X + 2, PITCH_HALF_X - 2);
    const tz = clampVal(target.z + target.vz * leadT, -PITCH_HALF_Z + 2, PITCH_HALF_Z - 2);
    dx = tx - passer.x;
    dz = tz - passer.z;
    dist = Math.max(0.5, hypot2(dx, dz));
  } else {
    const aimLen = hypot2(aimX, aimZ);
    dx = aimLen > 0.1 ? aimX : Math.sin(passer.facing);
    dz = aimLen > 0.1 ? aimZ : Math.cos(passer.facing);
    dist = Math.max(0.5, hypot2(dx, dz));
  }

  const nx = dx / dist;
  const nz = dz / dist;
  const speed = isLob
    ? clampVal(16.5 + dist * 0.34, 18.5, 29.0)
    : clampVal(15.5 + dist * 0.44, 17.5, 29.5);
  const vy = isLob ? clampVal(5.8 + dist * 0.14, 6.2, 10.5) : 0.9;

  releaseBallKick(state, passer, nx * speed, vy, nz * speed, 'pass', isLob ? 0.72 : 0.45);

  if (passer.team === 'home' && target && target.role !== 'GK') {
    state.controlledPlayerId = target.id;
  }
  return target;
}

export function executeShot(
  state: FootballMatchState,
  shooter: FootballPlayer,
  power01: number,
  aimX: number,
  aimZ: number,
): void {
  const pwr = clampVal(power01, 0.18, 1.0);
  const atk = getAttackDir(state, shooter.team);
  const targetGoalX = atk * PITCH_HALF_X;

  // FIFA '98 arcade aim assist: player steers left/right corner with aimZ while aiming toward the goal
  let targetZ = clampVal(aimZ * (GOAL_HALF_W * 0.88), -GOAL_HALF_W * 0.92, GOAL_HALF_W * 0.92);
  const aimLen = hypot2(aimX, aimZ);
  // If shooting strongly away from opponent goal (e.g. clearing), respect manual direction
  const facingOppGoal = aimLen < 0.15 || (aimX * atk) > -0.35;

  let nx: number;
  let nz: number;
  if (facingOppGoal) {
    // Slightly favor open corner if aimZ is neutral
    if (Math.abs(aimZ) < 0.15) {
      targetZ = (shooter.z > 0 ? -1 : 1) * (GOAL_HALF_W * 0.56);
    }
    const dx = targetGoalX - shooter.x;
    const dz = targetZ - shooter.z;
    const dist = Math.max(1.0, hypot2(dx, dz));
    nx = dx / dist;
    nz = dz / dist;
  } else {
    nx = aimX / aimLen;
    nz = aimZ / aimLen;
  }

  // Booming FIFA '98 shot velocity + sweet lofted curve
  const shotSpeed = 24.5 + pwr * 16.5; // 24.5..41 m/s
  const loftVy = 2.4 + pwr * 6.8 + (pwr > 0.88 ? (pwr - 0.88) * 14 : 0);

  releaseBallKick(state, shooter, nx * shotSpeed, loftVy, nz * shotSpeed, 'kick', pwr);

  if (shooter.team === 'home') {
    state.homeShots++;
    if (facingOppGoal && Math.abs(targetZ) <= GOAL_HALF_W) state.homeShotsOnTarget++;
  } else {
    state.awayShots++;
    if (facingOppGoal && Math.abs(targetZ) <= GOAL_HALF_W) state.awayShotsOnTarget++;
  }
  state.crowdExcitement = Math.min(1, state.crowdExcitement + 0.22);
}

function triggerBanner(
  state: FootballMatchState,
  title: string,
  subtitle: string,
  team: TeamSide | 'neutral',
  duration = 2.1,
): void {
  state.bannerTitle = title;
  state.bannerSubtitle = subtitle;
  state.bannerTeam = team;
  state.bannerTimer = duration;
}

function handleGoalScored(state: FootballMatchState, scoringTeam: TeamSide): void {
  if (state.phase !== 'playing') return;

  if (scoringTeam === 'home') state.homeScore++;
  else state.awayScore++;

  const minute = Math.max(1, getMatchDisplayMinute(state.elapsedSec));
  const scorer = findPlayerById(state.ball.lastTouchPlayerId !== null ? state : state, state.ball.lastTouchPlayerId);
  const actualScorer =
    scorer && scorer.team === scoringTeam
      ? scorer
      : state.players.find((p) => p.team === scoringTeam && p.role === 'ST') ?? state.players[0];

  state.goals.push({
    team: scoringTeam,
    scorerName: actualScorer.name,
    scorerNumber: actualScorer.number,
    matchMinute: minute,
  });
  state.lastScorerId = actualScorer.id;
  state.phase = 'goal';
  state.phaseTimer = 3.1;
  state.shotCharging = false;
  state.shotPower = 0;
  state.crowdExcitement = 1.0;
  state.cameraShake = 0.72;

  const teamName = scoringTeam === 'home' ? state.homeTeam.name.toUpperCase() : state.awayTeam.name.toUpperCase();
  triggerBanner(
    state,
    scoringTeam === 'home' ? 'GOOOOL DEL CATANIA!' : `GOL ${teamName}!`,
    `${actualScorer.number} ${actualScorer.name} · ${minute}'`,
    scoringTeam,
    3.0,
  );
  state.events.push({ kind: 'goal', power: 1.0, team: scoringTeam });
}

function stepBallPhysics(state: FootballMatchState, dt: number): void {
  const b = state.ball;
  if (b.pickupLockTimer > 0) {
    b.pickupLockTimer = Math.max(0, b.pickupLockTimer - dt);
    if (b.pickupLockTimer <= 0) b.pickupLockPlayerId = null;
  }

  const owner = findPlayerById(state, b.ownerId);
  if (owner && state.phase === 'playing') {
    // Magnetized arcade dribble directly in front of owner's feet
    const lead = 0.72;
    const fx = Math.sin(owner.facing);
    const fz = Math.cos(owner.facing);
    const targetX = owner.x + fx * lead;
    const targetZ = owner.z + fz * lead;
    const blend = 1 - Math.exp(-26 * dt);
    b.x += (targetX - b.x) * blend;
    b.z += (targetZ - b.z) * blend;
    b.y = BALL_RADIUS + Math.abs(Math.sin(owner.stridePhase * 1.4)) * 0.06;
    b.vx = owner.vx;
    b.vy = 0;
    b.vz = owner.vz;
    b.spinX = b.vz / BALL_RADIUS;
    b.spinZ = -b.vx / BALL_RADIUS;
    return;
  }

  // Free-flight 3D ball physics
  const prevX = b.x;
  const gravity = 19.6;
  b.vy -= gravity * dt;

  // Air drag + turf rolling friction
  const onGround = b.y <= BALL_RADIUS + 0.03;
  const drag = onGround ? Math.exp(-1.55 * dt) : Math.exp(-0.34 * dt);
  b.vx *= drag;
  b.vz *= drag;

  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;

  // Bounce on Massimino hybrid turf
  if (b.y < BALL_RADIUS) {
    b.y = BALL_RADIUS;
    if (b.vy < -1.1) {
      b.vy = -b.vy * 0.56;
    } else {
      b.vy = 0;
    }
  }

  b.spinX = b.vz / BALL_RADIUS;
  b.spinZ = -b.vx / BALL_RADIUS;

  // If ball already scored and is inside goal net, keep it softly damped inside the net
  if (b.inGoalNet) {
    const dir = b.inGoalNet === 'away' ? state.homeAttackDir : -state.homeAttackDir;
    const minX = dir > 0 ? PITCH_HALF_X + 0.2 : -PITCH_HALF_X - GOAL_DEPTH + 0.35;
    const maxX = dir > 0 ? PITCH_HALF_X + GOAL_DEPTH - 0.35 : -PITCH_HALF_X - 0.2;
    b.x = clampVal(b.x, minX, maxX);
    b.z = clampVal(b.z, -GOAL_HALF_W + 0.3, GOAL_HALF_W - 0.3);
    b.y = clampVal(b.y, BALL_RADIUS, GOAL_HEIGHT - 0.2);
    b.vx *= Math.exp(-5.5 * dt);
    b.vz *= Math.exp(-5.5 * dt);
    return;
  }

  if (state.phase !== 'playing') return;

  // Check goals & goalposts on BOTH ends (+PITCH_HALF_X and -PITCH_HALF_X)
  for (const goalSign of [-1, 1] as const) {
    const goalLine = goalSign * PITCH_HALF_X;
    const crossedLine = goalSign > 0
      ? (prevX <= goalLine + 0.15 && b.x > goalLine)
      : (prevX >= goalLine - 0.15 && b.x < goalLine);

    if (crossedLine) {
      const absZ = Math.abs(b.z);
      // Goalpost or crossbar clang!
      const hitPost = Math.abs(absZ - GOAL_HALF_W) < 0.34 && b.y <= GOAL_HEIGHT + 0.22;
      const hitCrossbar = absZ <= GOAL_HALF_W + 0.22 && Math.abs(b.y - GOAL_HEIGHT) < 0.28;
      if (hitPost || hitCrossbar) {
        b.x = goalLine - goalSign * 0.25;
        b.vx = -b.vx * 0.62;
        b.vz = b.vz * 0.7 + (b.z >= 0 ? 1 : -1) * 2.4;
        b.vy = Math.max(2.2, Math.abs(b.vy) * 0.55);
        state.cameraShake = Math.max(state.cameraShake, 0.38);
        state.events.push({ kind: 'post', power: 0.9 });
        triggerBanner(
          state,
          hitCrossbar ? 'TRAVERSA!' : 'PALO!',
          'CLAMOROSO AL MASSIMINO!',
          'neutral',
          1.4,
        );
        return;
      }

      // Clean goal inside the frame!
      if (absZ < GOAL_HALF_W - 0.12 && b.y < GOAL_HEIGHT - 0.08) {
        const scoringTeam: TeamSide = goalSign === state.homeAttackDir ? 'home' : 'away';
        const defendingTeam: TeamSide = scoringTeam === 'home' ? 'away' : 'home';
        b.inGoalNet = defendingTeam;
        handleGoalScored(state, scoringTeam);
        return;
      }

      // Goal kick / Corner fast arcade bounce-in
      const defendingTeam: TeamSide = goalSign === state.homeAttackDir ? 'away' : 'home';
      const isCorner = b.lastTouchTeam === defendingTeam;
      if (isCorner) {
        b.x = goalSign * (PITCH_HALF_X - 1.6);
        b.z = (b.z >= 0 ? 1 : -1) * (PITCH_HALF_Z - 1.6);
        b.y = BALL_RADIUS;
        b.vx = -goalSign * 4.5;
        b.vy = 2.6;
        b.vz = (b.z >= 0 ? -1 : 1) * 9.5;
        triggerBanner(state, 'CALCIO D\'ANGOLO', defendingTeam === 'away' ? 'CATANIA FC' : state.awayTeam.name.toUpperCase(), defendingTeam === 'away' ? 'home' : 'away', 1.2);
      } else {
        // Fast goalkeeper clearance restart
        const gk = state.players.find((p) => p.team === defendingTeam && p.role === 'GK');
        b.x = goalSign * (PITCH_HALF_X - 6.0);
        b.z = clampVal(b.z * 0.25, -4, 4);
        b.y = BALL_RADIUS;
        b.vx = 0;
        b.vy = 0;
        b.vz = 0;
        if (gk) {
          gk.x = b.x + goalSign * 0.7;
          gk.z = b.z;
          b.ownerId = gk.id;
          b.lastTouchTeam = defendingTeam;
          b.lastTouchPlayerId = gk.id;
          gk.aiThinkTimer = 0.55;
        }
        triggerBanner(state, 'RIMESSA DAL FONDO', defendingTeam === 'home' ? 'CATANIA FC' : state.awayTeam.name.toUpperCase(), defendingTeam, 1.0);
      }
      state.events.push({ kind: 'whistle_short', power: 0.65 });
      return;
    }
  }

  // Sidelines (fast arcade throw-in bounce back onto pitch so play stays ultra-fluid like FIFA '98 Indoor/Arcade)
  if (Math.abs(b.z) > PITCH_HALF_Z) {
    const signZ = b.z > 0 ? 1 : -1;
    b.z = signZ * (PITCH_HALF_Z - 0.65);
    b.vz = -signZ * Math.max(4.8, Math.abs(b.vz) * 0.55);
    b.vx *= 0.65;
    b.y = BALL_RADIUS + 0.15;
    b.ownerId = null;
    state.events.push({ kind: 'whistle_short', power: 0.45 });
  }
}

function getTacticalTarget(
  state: FootballMatchState,
  p: FootballPlayer,
  ballOwner: FootballPlayer | null,
): { tx: number; tz: number } {
  const atk = getAttackDir(state, p.team);
  const bx = state.ball.x;
  const bz = state.ball.z;
  const teamHasBall = ballOwner?.team === p.team;

  if (p.role === 'GK') {
    const goalX = -atk * (PITCH_HALF_X - 2.4);
    const trackZ = clampVal(bz * 0.34, -GOAL_HALF_W + 0.55, GOAL_HALF_W - 0.55);
    // Step slightly forward if ball is close to penalty box
    const ballDistToGoal = Math.abs(bx - (-atk * PITCH_HALF_X));
    const stepOut = ballDistToGoal < 18 ? atk * 2.2 : 0;
    return { tx: goalX + stepOut, tz: trackZ };
  }

  // Dynamic push-up / drop-back anchored to ball position
  const baseX = p.homeX * atk;
  const baseZ = p.homeZ * (atk > 0 ? 1 : -1);
  const shiftX = bx * 0.52 + (teamHasBall ? atk * 11.5 : -atk * 7.5);
  const shiftZ = bz * 0.34;
  return {
    tx: clampVal(baseX * 0.55 + shiftX, -PITCH_HALF_X + 4.5, PITCH_HALF_X - 4.5),
    tz: clampVal(baseZ * 0.75 + shiftZ, -PITCH_HALF_Z + 3.0, PITCH_HALF_Z - 3.0),
  };
}

function movePlayerToward(
  p: FootballPlayer,
  dx: number,
  dz: number,
  maxSpeed: number,
  dt: number,
): void {
  const dist = hypot2(dx, dz);
  if (dist > 0.12) {
    const nx = dx / dist;
    const nz = dz / dist;
    const targetVx = nx * maxSpeed;
    const targetVz = nz * maxSpeed;
    const accel = 1 - Math.exp(-12.5 * dt);
    p.vx += (targetVx - p.vx) * accel;
    p.vz += (targetVz - p.vz) * accel;
    p.facing = Math.atan2(nx, nz);
  } else {
    const stop = Math.exp(-10 * dt);
    p.vx *= stop;
    p.vz *= stop;
  }
}

function stepGoalkeeperSave(state: FootballMatchState, gk: FootballPlayer): boolean {
  const b = state.ball;
  if (b.ownerId !== null) return false;
  const atk = getAttackDir(state, gk.team);
  // Only intercept shots heading toward this GK's goal
  const headingTowardGoal = b.vx * (-atk) > 3.0;
  const dx = b.x - gk.x;
  const dz = b.z - gk.z;
  const dist = hypot2(dx, dz);

  if (dist < 1.95 && b.y <= 2.35 && (headingTowardGoal || hypot2(b.vx, b.vz) < 12)) {
    const ballSpeed = hypot2(b.vx, b.vz);
    gk.diveTimer = 0.55;
    gk.diveDirZ = dz >= 0 ? 1 : -1;
    if (ballSpeed > 26 && nextRand(state) < 0.42) {
      // Dramatic fingertip parry out wide!
      b.vx = atk * (10 + nextRand(state) * 6);
      b.vz = (dz >= 0 ? 1 : -1) * (9 + nextRand(state) * 5);
      b.vy = 3.5;
      b.lastTouchTeam = gk.team;
      b.lastTouchPlayerId = gk.id;
      b.pickupLockPlayerId = gk.id;
      b.pickupLockTimer = 0.3;
    } else {
      // Clean catch!
      b.ownerId = gk.id;
      b.lastTouchTeam = gk.team;
      b.lastTouchPlayerId = gk.id;
      gk.aiThinkTimer = 0.65;
    }
    state.events.push({ kind: 'save', power: 0.85, team: gk.team });
    triggerBanner(state, 'GRAN PARATA!', `${gk.name} SALVA LA PORTA!`, gk.team, 1.35);
    return true;
  }
  return false;
}

function stepPlayersAndAI(
  state: FootballMatchState,
  input: FootballInput,
  dt: number,
): void {
  const b = state.ball;
  const ballOwner = findPlayerById(state, b.ownerId);

  // Pick one nearest pressing AI defender per team (prevents swarm clumping!)
  const findNearestPresser = (team: TeamSide): number => {
    let bestId = -1;
    let bestD = Infinity;
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (p.team !== team || p.role === 'GK') continue;
      if (!state.aiVsAi && team === 'home' && p.id === state.controlledPlayerId) continue;
      const d = hypot2(p.x - b.x, p.z - b.z);
      if (d < bestD) {
        bestD = d;
        bestId = p.id;
      }
    }
    return bestId;
  };
  const awayPresserId = findNearestPresser('away');
  const homeHelperPresserId =
    state.aiVsAi
      ? (ballOwner?.team !== 'home' ? findNearestPresser('home') : -1)
      : (ballOwner?.team === 'away' ? findNearestPresser('home') : -1);

  // Human player controls (disabled during ambient AI-vs-AI stadium matches)
  const controlled = findPlayerById(state, state.controlledPlayerId) ?? state.players[6];
  const humanHasBall = !state.aiVsAi && b.ownerId === controlled.id;

  // Update pass target preview for HUD/3D indicator
  if (humanHasBall) {
    const mate = selectBestPassTarget(state, controlled, input.moveX, input.moveZ);
    state.passTargetPlayerId = mate ? mate.id : null;
  } else {
    state.passTargetPlayerId = null;
  }

  // Handle human actions
  if (!state.aiVsAi) {
    if (humanHasBall) {
      if (input.passPressed) {
        state.shotCharging = false;
        state.shotPower = 0;
        executePass(state, controlled, input.moveX, input.moveZ, false);
      } else if (input.lobPressed) {
        state.shotCharging = false;
        state.shotPower = 0;
        executePass(state, controlled, input.moveX, input.moveZ, true);
      } else if (input.shootHeld) {
        state.shotCharging = true;
        state.shotPower = clampVal(state.shotPower + dt * 1.55, 0, 1);
        if (state.shotPower >= 0.999) {
          executeShot(state, controlled, 1.0, input.moveX, input.moveZ);
          state.shotCharging = false;
          state.shotPower = 0;
        }
      } else if (input.shootReleased || (state.shotCharging && !input.shootHeld)) {
        executeShot(state, controlled, Math.max(0.24, state.shotPower), input.moveX, input.moveZ);
        state.shotCharging = false;
        state.shotPower = 0;
      }
    } else {
      state.shotCharging = false;
      state.shotPower = 0;
      if (input.passPressed) {
        switchControlledPlayer(state, true);
      } else if (input.shootPressed && controlled.tackleCooldown <= 0 && controlled.stunTimer <= 0) {
        // FIFA '98 Slide Tackle!
        const moveLen = hypot2(input.moveX, input.moveZ);
        let tx = moveLen > 0.15 ? input.moveX / moveLen : b.x - controlled.x;
        let tz = moveLen > 0.15 ? input.moveZ / moveLen : b.z - controlled.z;
        const tLen = Math.max(0.01, hypot2(tx, tz));
        tx /= tLen;
        tz /= tLen;
        controlled.tackleTimer = 0.34;
        controlled.tackleCooldown = 0.85;
        controlled.tackleDirX = tx;
        controlled.tackleDirZ = tz;
        controlled.facing = Math.atan2(tx, tz);
        state.events.push({ kind: 'tackle', power: 0.7, team: 'home' });
      }
    }
  } else {
    state.shotCharging = false;
    state.shotPower = 0;
  }

  // Re-fetch controlled player in case pass/switch changed it
  const activeHumanId = state.controlledPlayerId;
  const awaySkill = (state.awayTeam.rating - 72) / 14; // 0..1

  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    p.kickAnim = Math.max(0, p.kickAnim - dt * 4.2);
    p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
    p.stunTimer = Math.max(0, p.stunTimer - dt);
    p.diveTimer = Math.max(0, p.diveTimer - dt);

    if (p.tackleTimer > 0) {
      p.tackleTimer = Math.max(0, p.tackleTimer - dt);
      const slideSpd = 14.2 * (0.45 + 0.55 * (p.tackleTimer / 0.34));
      p.vx = p.tackleDirX * slideSpd;
      p.vz = p.tackleDirZ * slideSpd;
      p.x = clampVal(p.x + p.vx * dt, -PITCH_HALF_X + 0.8, PITCH_HALF_X - 0.8);
      p.z = clampVal(p.z + p.vz * dt, -PITCH_HALF_Z + 0.8, PITCH_HALF_Z - 0.8);
      // Slide tackle steals ball cleanly within 1.55m!
      if (hypot2(b.x - p.x, b.z - p.z) < 1.55 && b.y < 1.1) {
        const prevOwner = findPlayerById(state, b.ownerId);
        if (prevOwner && prevOwner.team !== p.team) {
          prevOwner.stunTimer = 0.55;
        }
        b.ownerId = p.id;
        b.lastTouchTeam = p.team;
        b.lastTouchPlayerId = p.id;
        b.pickupLockTimer = 0;
        b.pickupLockPlayerId = null;
        if (p.team === 'home') state.controlledPlayerId = p.id;
      }
      continue;
    }

    if (p.stunTimer > 0) {
      p.vx *= Math.exp(-8 * dt);
      p.vz *= Math.exp(-8 * dt);
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      continue;
    }

    const isHuman = !state.aiVsAi && p.id === activeHumanId && p.team === 'home' && p.role !== 'GK';
    const hasBall = b.ownerId === p.id;

    if (isHuman) {
      const mLen = hypot2(input.moveX, input.moveZ);
      const sprinting = input.sprint && mLen > 0.15 && p.stamina > 0.05;
      if (sprinting) {
        p.stamina = Math.max(0, p.stamina - dt * 0.24);
      } else {
        p.stamina = Math.min(1, p.stamina + dt * 0.18);
      }
      const baseSpeed = hasBall ? 9.4 : 10.1;
      const sprintBonus = sprinting ? 2.5 : 0;
      const maxSpd = baseSpeed + sprintBonus;
      if (mLen > 0.08) {
        const mag = Math.min(1, mLen);
        movePlayerToward(p, input.moveX, input.moveZ, maxSpd * mag, dt);
      } else {
        movePlayerToward(p, 0, 0, 0, dt);
      }
    } else if (p.role === 'GK') {
      p.stamina = 1;
      if (hasBall) {
        p.aiThinkTimer -= dt;
        movePlayerToward(p, 0, 0, 0, dt);
        if (p.aiThinkTimer <= 0) {
          const atk = getAttackDir(state, p.team);
          executePass(state, p, atk, (nextRand(state) - 0.5) * 0.9, true);
        }
      } else {
        const { tx, tz } = getTacticalTarget(state, p, ballOwner);
        movePlayerToward(p, tx - p.x, tz - p.z, 8.6, dt);
        stepGoalkeeperSave(state, p);
      }
    } else if (hasBall) {
      // AI ball carrier (opponent team or brief home AI carrier)
      const atk = getAttackDir(state, p.team);
      const goalX = atk * PITCH_HALF_X;
      const distToGoal = hypot2(goalX - p.x, -p.z);
      p.aiThinkTimer -= dt;

      // Shoot if within dangerous range!
      if (distToGoal < 23.5 && p.aiThinkTimer <= 0) {
        const aimZ = (nextRand(state) - 0.5) * 1.4;
        executeShot(state, p, 0.52 + awaySkill * 0.28 + nextRand(state) * 0.18, atk, aimZ);
        p.aiThinkTimer = 0.55;
      } else if (p.aiThinkTimer <= 0 && nextRand(state) < 0.42) {
        // Look for an open forward pass
        const mate = selectBestPassTarget(state, p, atk, (nextRand(state) - 0.5) * 1.1);
        if (mate && (mate.x - p.x) * atk > 4.0) {
          executePass(state, p, mate.x - p.x, mate.z - p.z, false);
        }
        p.aiThinkTimer = 0.55 + nextRand(state) * 0.55;
      } else {
        // Dribble toward opponent goal weaving slightly away from nearest opponent
        let avoidZ = 0;
        for (let j = 0; j < state.players.length; j++) {
          const opp = state.players[j];
          if (opp.team === p.team) continue;
          const od = hypot2(opp.x - p.x, opp.z - p.z);
          if (od < 5.5) {
            avoidZ += (p.z - opp.z) * 1.4;
          }
        }
        const dx = goalX - p.x;
        const dz = clampVal(-p.z * 0.35 + avoidZ, -12, 12);
        const spd = 7.9 + awaySkill * 1.45;
        movePlayerToward(p, dx, dz, spd, dt);
      }
    } else {
      // Off-ball AI (teammates & opponents)
      p.stamina = Math.min(1, p.stamina + dt * 0.16);
      const isPresser =
        (p.team === 'away' && p.id === awayPresserId) ||
        (p.team === 'home' && p.id === homeHelperPresserId && (state.aiVsAi || input.lobPressed));

      if (isPresser) {
        const dx = b.x - p.x;
        const dz = b.z - p.z;
        const skillMul = p.team === 'away' ? awaySkill : 0.65;
        const pressSpd = (p.team === 'away' || state.aiVsAi) ? (7.8 + skillMul * 1.65) : 9.4;
        movePlayerToward(p, dx, dz, pressSpd, dt);
        // AI tackle chance when closing on opposing carrier
        if (
          (p.team === 'away' || state.aiVsAi) &&
          ballOwner &&
          ballOwner.team !== p.team &&
          hypot2(dx, dz) < 1.85 &&
          p.tackleCooldown <= 0 &&
          nextRand(state) < dt * (1.2 + skillMul * 1.1)
        ) {
          const d = Math.max(0.01, hypot2(dx, dz));
          p.tackleTimer = 0.28;
          p.tackleCooldown = 1.65;
          p.tackleDirX = dx / d;
          p.tackleDirZ = dz / d;
          state.events.push({ kind: 'tackle', power: 0.55, team: p.team });
        }
      } else {
        const { tx, tz } = getTacticalTarget(state, p, ballOwner);
        const distT = hypot2(tx - p.x, tz - p.z);
        const spd = distT > 8 ? 8.6 : 6.4;
        movePlayerToward(p, tx - p.x, tz - p.z, spd, dt);
      }
    }

    // Integrate position & stay inside pitch boundaries
    p.x = clampVal(p.x + p.vx * dt, -PITCH_HALF_X + 0.6, PITCH_HALF_X - 0.6);
    p.z = clampVal(p.z + p.vz * dt, -PITCH_HALF_Z + 0.6, PITCH_HALF_Z - 0.6);
    const speed = hypot2(p.vx, p.vz);
    p.stridePhase += speed * dt * 1.55;

    // Automatic ball pickup / interception when close to loose ball (or stealing cleanly on close contact)
    const lockBlocked = b.pickupLockTimer > 0 && b.pickupLockPlayerId === p.id;
    if (!lockBlocked && b.y < 1.28) {
      const distBall = hypot2(b.x - p.x, b.z - p.z);
      if (b.ownerId === null && distBall < 1.25) {
        b.ownerId = p.id;
        b.lastTouchTeam = p.team;
        b.lastTouchPlayerId = p.id;
        if (p.team === 'home' && p.role !== 'GK') {
          state.controlledPlayerId = p.id;
        }
        if (p.team === 'away' || state.aiVsAi) {
          p.aiThinkTimer = 0.45 + nextRand(state) * 0.4;
        }
      } else if (
        b.ownerId !== null &&
        b.ownerId !== p.id &&
        distBall < 0.92 &&
        p.tackleCooldown <= 0
      ) {
        const currOwner = findPlayerById(state, b.ownerId);
        if (currOwner && currOwner.team !== p.team) {
          // Standing shoulder challenge
          const stealChance = p.team === 'home' && !state.aiVsAi ? 0.55 : 0.25 + awaySkill * 0.2;
          if (nextRand(state) < stealChance * dt * 6.5) {
            currOwner.stunTimer = 0.28;
            b.ownerId = p.id;
            b.lastTouchTeam = p.team;
            b.lastTouchPlayerId = p.id;
            p.tackleCooldown = 0.65;
            if (p.team === 'home' && p.role !== 'GK') {
              state.controlledPlayerId = p.id;
            }
            state.events.push({ kind: 'tackle', power: 0.4, team: p.team });
          }
        }
      }
    }
  }

  // Soft player-to-player body separation so players never merge into one spot
  for (let i = 0; i < state.players.length; i++) {
    const a = state.players[i];
    for (let j = i + 1; j < state.players.length; j++) {
      const c = state.players[j];
      const dx = c.x - a.x;
      const dz = c.z - a.z;
      const d2 = dx * dx + dz * dz;
      const minD = 0.95;
      if (d2 > 1e-5 && d2 < minD * minD) {
        const d = Math.sqrt(d2);
        const push = (minD - d) * 0.5;
        const nx = dx / d;
        const nz = dz / d;
        a.x -= nx * push;
        a.z -= nz * push;
        c.x += nx * push;
        c.z += nz * push;
      }
    }
  }

  // Auto-switch human control to closest Catania player when defending against loose ball
  if (!state.aiVsAi && b.ownerId === null && b.lastTouchTeam === 'away') {
    const ctrl = findPlayerById(state, state.controlledPlayerId);
    if (ctrl && hypot2(ctrl.x - b.x, ctrl.z - b.z) > 16) {
      switchControlledPlayer(state, false);
    }
  }
}

/**
 * Advances the FIFA '98 football match by `dt` seconds (clamped <= 0.05s).
 * Returns any audio/feedback events emitted during this frame.
 */
export function stepFootballMatch(
  state: FootballMatchState,
  input: FootballInput,
  rawDt: number,
): FootballAudioEvent[] {
  const dt = clampVal(rawDt, 0, 0.05);
  state.events.length = 0;
  state.cameraShake = Math.max(0, state.cameraShake - dt * 1.8);
  state.crowdExcitement = Math.max(0.28, state.crowdExcitement - dt * 0.14);

  if (state.bannerTimer > 0) {
    state.bannerTimer = Math.max(0, state.bannerTimer - dt);
  }

  if (state.phase === 'fulltime') {
    stepBallPhysics(state, dt);
    if (state.aiVsAi) {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.homeScore = 0;
        state.awayScore = 0;
        state.homeShots = 0;
        state.awayShots = 0;
        state.homeShotsOnTarget = 0;
        state.awayShotsOnTarget = 0;
        state.homePossessionSec = 0;
        state.awayPossessionSec = 0;
        state.goals = [];
        state.lastScorerId = null;
        state.elapsedSec = 0;
        state.remainingSec = MATCH_DURATION_SEC;
        state.half = 1;
        state.homeAttackDir = 1;
        state.rewardCash = 0;
        arrangeForKickoff(state, 'home');
        state.phase = 'kickoff';
        state.phaseTimer = 1.25;
        triggerBanner(
          state,
          "CALCIO D'INIZIO",
          `${state.homeTeam.name.toUpperCase()} vs ${state.awayTeam.name.toUpperCase()} · MASSIMINO`,
          'home',
          2.0,
        );
        state.events.push({ kind: 'whistle_kickoff', power: 0.9 });
      }
    }
    return state.events;
  }

  if (state.phase === 'kickoff') {
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) {
      state.phase = 'playing';
      // Award kickoff touch immediately to kickoff striker
      const kicker = state.players.find((p) => p.team === state.kickoffTeam && p.role === 'ST');
      if (kicker) {
        state.ball.ownerId = kicker.id;
        state.ball.lastTouchTeam = kicker.team;
        state.ball.lastTouchPlayerId = kicker.id;
        if (kicker.team === 'home') state.controlledPlayerId = kicker.id;
        else kicker.aiThinkTimer = 0.35;
      }
      state.events.push({ kind: 'whistle_short', power: 0.75 });
    }
    return state.events;
  }

  if (state.phase === 'goal') {
    state.phaseTimer -= dt;
    stepBallPhysics(state, dt);
    // Scorer celebration run!
    const scorer = findPlayerById(state, state.lastScorerId);
    if (scorer) {
      scorer.stridePhase += dt * 13;
      scorer.x = clampVal(scorer.x + Math.sin(scorer.facing) * 3.8 * dt, -PITCH_HALF_X + 2, PITCH_HALF_X - 2);
      scorer.z = clampVal(scorer.z + Math.cos(scorer.facing) * 3.8 * dt, -PITCH_HALF_Z + 2, PITCH_HALF_Z - 2);
    }
    if (state.phaseTimer <= 0) {
      const concedingTeam: TeamSide = state.bannerTeam === 'home' ? 'away' : 'home';
      arrangeForKickoff(state, concedingTeam);
      state.phase = 'kickoff';
      state.phaseTimer = 1.0;
    }
    return state.events;
  }

  if (state.phase === 'halftime') {
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) {
      state.half = 2;
      state.homeAttackDir = -1; // Swap ends for the 2nd half!
      arrangeForKickoff(state, 'away');
      state.phase = 'kickoff';
      state.phaseTimer = 1.15;
      triggerBanner(state, 'SECONDO TEMPO', 'SI RIPARTE AL MASSIMINO!', 'home', 1.6);
      state.events.push({ kind: 'whistle_kickoff', power: 0.9 });
    }
    return state.events;
  }

  // ---- PLAYING PHASE ----
  state.elapsedSec = Math.min(MATCH_DURATION_SEC, state.elapsedSec + dt);
  state.remainingSec = Math.max(0, MATCH_DURATION_SEC - state.elapsedSec);

  // Track live possession time
  const owner = findPlayerById(state, state.ball.ownerId);
  if (owner) {
    if (owner.team === 'home') state.homePossessionSec += dt;
    else state.awayPossessionSec += dt;
  } else {
    if (state.ball.lastTouchTeam === 'home') state.homePossessionSec += dt * 0.5;
    else state.awayPossessionSec += dt * 0.5;
  }

  stepPlayersAndAI(state, input, dt);
  stepBallPhysics(state, dt);

  // Check Halftime (at 90s = 1:30 remaining)
  if (state.phase === 'playing' && state.half === 1 && state.elapsedSec >= HALF_DURATION_SEC) {
    state.phase = 'halftime';
    state.phaseTimer = 2.6;
    state.shotCharging = false;
    state.shotPower = 0;
    triggerBanner(
      state,
      'FINE PRIMO TEMPO',
      `${state.homeTeam.shortCode} ${state.homeScore} - ${state.awayScore} ${state.awayTeam.shortCode}`,
      'neutral',
      2.5,
    );
    state.events.push({ kind: 'whistle_halftime', power: 1.0 });
    return state.events;
  }

  // Check Full-Time (at 180s = 3:00 elapsed)
  if (state.phase === 'playing' && state.elapsedSec >= MATCH_DURATION_SEC) {
    state.phase = 'fulltime';
    state.phaseTimer = state.aiVsAi ? 5.0 : 0;
    state.remainingSec = 0;
    state.shotCharging = false;
    state.shotPower = 0;
    state.rewardCash = computeMatchRewardCash(state.homeScore, state.awayScore);
    const title =
      state.homeScore > state.awayScore
        ? 'VITTORIA ROSSAZZURRA!'
        : state.homeScore === state.awayScore
          ? 'PAREGGIO AL MASSIMINO'
          : 'FISCHIO FINALE';
    triggerBanner(
      state,
      title,
      `${state.homeTeam.name.toUpperCase()} ${state.homeScore} - ${state.awayScore} ${state.awayTeam.name.toUpperCase()}`,
      state.homeScore >= state.awayScore ? 'home' : 'away',
      99,
    );
    state.events.push({ kind: 'whistle_fulltime', power: 1.0 });
    return state.events;
  }

  return state.events;
}

/**
 * Inflicts gunfire, explosion, or vehicle damage onto a footballer in an ambient Stadio Massimino match.
 * Suspends the match immediately and sends all surviving footballers fleeing toward the dugouts/tunnels.
 */
export function damageAmbientFootballPlayer(
  state: FootballMatchState,
  playerId: number,
  damage: number,
  impulseLocalX: number,
  impulseLocalZ: number,
  invaderLocalX: number,
  invaderLocalZ: number,
): { outcome: 'injured' | 'dead'; newlySuspended: boolean } {
  const p = findPlayerById(state, playerId);
  if (!p || p.lifeState === 'loaded') {
    return { outcome: 'dead', newlySuspended: false };
  }

  const prevHp = p.hp ?? 2;
  const nextHp = Math.max(0, prevHp - damage);
  p.hp = nextHp;

  const outcome: 'injured' | 'dead' = nextHp <= 0 ? 'dead' : 'injured';
  p.lifeState = outcome;
  p.fallProgress = p.fallProgress ?? 0;
  p.fallRoll = p.fallRoll ?? (((p.id * 37) % 10) / 10 - 0.5) * 0.65;
  p.vx = impulseLocalX;
  p.vz = impulseLocalZ;
  p.emsAssessed = false;
  p.carryLocalPos = null;
  if (Math.hypot(impulseLocalX, impulseLocalZ) > 0.25) {
    p.facing = Math.atan2(impulseLocalX, impulseLocalZ);
  }
  if (state.ball.ownerId === p.id) {
    state.ball.ownerId = null;
    state.ball.vx = impulseLocalX * 0.5;
    state.ball.vz = impulseLocalZ * 0.5;
  }

  const newlySuspended = !state.suspended;
  state.suspended = true;
  state.suspendedTimer = 0;
  state.invaderLocalX = invaderLocalX;
  state.invaderLocalZ = invaderLocalZ;
  state.crowdExcitement = 1.0;

  if (newlySuspended) {
    state.events.push({ kind: 'whistle_fulltime', power: 1.0 });
    triggerBanner(state, 'PARTITA SOSPESA', 'INVASIONE DI CAMPO AL MASSIMINO!', 'neutral', 6.0);
  }

  // Every surviving footballer panics and flees away from the pitch invader
  for (let i = 0; i < state.players.length; i++) {
    const other = state.players[i];
    if (other.id === p.id) continue;
    if (other.lifeState === 'dead' || other.lifeState === 'injured' || other.lifeState === 'loaded') continue;
    other.lifeState = 'fleeing';
    other.tackleTimer = 0;
    other.diveTimer = 0;
    if (state.ball.ownerId === other.id) {
      state.ball.ownerId = null;
    }
  }

  return { outcome, newlySuspended };
}

/** Revives an injured ambient footballer on-site after 118 paramedic treatment. */
export function reviveAmbientFootballPlayer(p: FootballPlayer): void {
  if (p.lifeState !== 'injured') return;
  p.hp = 2;
  p.lifeState = 'fleeing';
  p.fallProgress = 0;
  p.emsClaimed = false;
  p.emsAssessed = true;
  p.carryLocalPos = null;
}

/** Steps a suspended ambient stadium match: ball settles, casualties collapse on turf, survivors flee to safety. */
export function stepSuspendedFootballMatch(
  state: FootballMatchState,
  dt: number,
  invaderLocalX: number,
  invaderLocalZ: number,
): void {
  const safeDt = Math.min(dt, 0.05);
  state.suspendedTimer = (state.suspendedTimer ?? 0) + safeDt;
  state.invaderLocalX = invaderLocalX;
  state.invaderLocalZ = invaderLocalZ;
  state.events.length = 0;

  // Let the ball roll naturally to a halt
  stepBallPhysics(state, safeDt);

  const bowlMaxR = STADIO_METRICS.bowlInnerR - 2.2;
  const straightHalf = STADIO_METRICS.straightHalf;

  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    const ls = p.lifeState ?? 'fleeing';

    if (ls === 'loaded' || p.carryLocalPos) {
      p.vx = 0;
      p.vz = 0;
      continue;
    }

    if (ls === 'dead' || ls === 'injured') {
      p.fallProgress = Math.min(1, (p.fallProgress ?? 0) + safeDt * 3.8);
      p.x += p.vx * safeDt;
      p.z += p.vz * safeDt;
      const drag = Math.exp(-4.2 * safeDt);
      p.vx *= drag;
      p.vz *= drag;
      // Keep bodies inside inner stadium bowl
      if (!isPointInStadion(p.x, p.z, straightHalf, bowlMaxR)) {
        p.x *= 0.96;
        p.z *= 0.96;
      }
      continue;
    }

    // Surviving players sprint in panic away from the invader toward the North/South tunnels & dugouts
    const awayX = p.x - invaderLocalX;
    const awayZ = p.z - invaderLocalZ;
    const awayD = Math.hypot(awayX, awayZ) || 1;

    // Pick whichever dugout/exit corner is farther from the invader
    const northTargetX = (p.id % 5 - 2) * 4.5;
    const northTargetZ = -34.2;
    const southTargetX = (p.id % 5 - 2) * 4.5;
    const southTargetZ = 34.2;
    const northInvDist = Math.hypot(northTargetX - invaderLocalX, northTargetZ - invaderLocalZ);
    const southInvDist = Math.hypot(southTargetX - invaderLocalX, southTargetZ - invaderLocalZ);
    const exitX = northInvDist >= southInvDist ? northTargetX : southTargetX;
    const exitZ = northInvDist >= southInvDist ? northTargetZ : southTargetZ;

    const toExitX = exitX - p.x;
    const toExitZ = exitZ - p.z;
    const toExitD = Math.hypot(toExitX, toExitZ);

    let dirX = toExitD > 2.2 ? toExitX / toExitD : 0;
    let dirZ = toExitD > 2.2 ? toExitZ / toExitD : 0;

    // Strong repulsion if invader gets close
    if (awayD < 26) {
      const w = (1 - awayD / 26) * 1.85;
      dirX += (awayX / awayD) * w;
      dirZ += (awayZ / awayD) * w;
    }

    const dLen = Math.hypot(dirX, dirZ);
    if (dLen > 0.08) {
      const speed = awayD < 18 ? 7.6 : 5.8;
      const vx = (dirX / dLen) * speed;
      const vz = (dirZ / dLen) * speed;
      const nx = p.x + vx * safeDt;
      const nz = p.z + vz * safeDt;
      if (isPointInStadion(nx, nz, straightHalf, bowlMaxR)) {
        p.x = nx;
        p.z = nz;
        p.vx = vx;
        p.vz = vz;
      } else {
        // Slide tangentially along the running track perimeter
        p.vx *= 0.7;
        p.vz *= 0.7;
      }
      p.facing = Math.atan2(dirX, dirZ);
      p.stridePhase += safeDt * (9.5 + speed * 0.9);
    } else {
      // Crouched/panting at the tunnel edge watching the invader
      p.vx *= Math.exp(-8 * safeDt);
      p.vz *= Math.exp(-8 * safeDt);
      p.facing = Math.atan2(invaderLocalX - p.x, invaderLocalZ - p.z);
    }
  }
}

