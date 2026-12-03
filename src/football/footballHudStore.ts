import type { GoalLogEntry, MatchPhase, TeamSide } from './footballEngine';

export type FootballCameraPreset = 'broadcast' | 'wide' | 'action';

export interface RadarDot {
  xNorm: number; // -1..+1 along pitch X
  zNorm: number; // -1..+1 along pitch Z
  team: TeamSide;
  controlled: boolean;
  isGk: boolean;
}

export interface FootballHudSnapshot {
  active: boolean;
  paused: boolean;
  phase: MatchPhase;
  half: 1 | 2;
  remainingSec: number;
  matchMinute: number;
  homeName: string;
  homeCode: string;
  homePrimary: string;
  homeSecondary: string;
  homeScore: number;
  awayName: string;
  awayCode: string;
  awayPrimary: string;
  awaySecondary: string;
  awayScore: number;
  homeShots: number;
  awayShots: number;
  homeShotsOnTarget: number;
  awayShotsOnTarget: number;
  homePossessionPct: number;
  controlledName: string;
  controlledNumber: number;
  controlledStamina: number; // 0..1
  humanHasBall: boolean;
  shotCharging: boolean;
  shotPower: number; // 0..1
  cameraPreset: FootballCameraPreset;
  bannerTitle: string;
  bannerSubtitle: string;
  bannerTeam: TeamSide | 'neutral';
  bannerVisible: boolean;
  goals: readonly GoalLogEntry[];
  rewardCash: number;
  radarPlayers: readonly RadarDot[];
  radarBallX: number; // -1..+1
  radarBallZ: number; // -1..+1
}

export const INITIAL_FOOTBALL_HUD: FootballHudSnapshot = {
  active: false,
  paused: false,
  phase: 'kickoff',
  half: 1,
  remainingSec: 180,
  matchMinute: 0,
  homeName: 'Catania FC',
  homeCode: 'CAT',
  homePrimary: '#e11d38',
  homeSecondary: '#2cb5f5',
  homeScore: 0,
  awayName: 'Palermo',
  awayCode: 'PAL',
  awayPrimary: '#f472b6',
  awaySecondary: '#111827',
  awayScore: 0,
  homeShots: 0,
  awayShots: 0,
  homeShotsOnTarget: 0,
  awayShotsOnTarget: 0,
  homePossessionPct: 50,
  controlledName: 'MASCARA',
  controlledNumber: 9,
  controlledStamina: 1,
  humanHasBall: false,
  shotCharging: false,
  shotPower: 0,
  cameraPreset: 'broadcast',
  bannerTitle: '',
  bannerSubtitle: '',
  bannerTeam: 'neutral',
  bannerVisible: false,
  goals: [],
  rewardCash: 0,
  radarPlayers: [],
  radarBallX: 0,
  radarBallZ: 0,
};

let snapshot: FootballHudSnapshot = INITIAL_FOOTBALL_HUD;
const listeners = new Set<() => void>();

export interface FootballHudActions {
  onRematch?: () => void;
  onExit?: () => void;
  onCycleCamera?: () => void;
}

export const footballHudActions: FootballHudActions = {};

export function getFootballHudSnapshot(): FootballHudSnapshot {
  return snapshot;
}

export function subscribeFootballHud(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function publishFootballHudSnapshot(next: FootballHudSnapshot): void {
  snapshot = next;
  listeners.forEach((cb) => cb());
}

export function resetFootballHudSnapshot(): void {
  if (!snapshot.active) return;
  snapshot = INITIAL_FOOTBALL_HUD;
  listeners.forEach((cb) => cb());
}
