import * as THREE from 'three';
import type { DamageArc, DirectionalEdgeGlow } from './fpsDamageIndicator';
import type { WeaponId } from './fpsWeapons';

export type FpsStance = 'stand' | 'crouch' | 'air';

export interface FpsWeaponSlotHud {
  id: WeaponId;
  name: string;
  shortName: string;
  mag: number;
  magSize: number;
  reserve: number;
}

export interface FpsHudSnapshot {
  hp: number;
  maxHp: number;
  ghostHp: number;
  armor: number;
  isRegenerating: boolean;
  regenCountdownSec: number;
  critical: boolean;
  inCover: boolean;
  activeSlot: 0 | 1;
  slots: [FpsWeaponSlotHud, FpsWeaponSlotHud];
  reloading: boolean;
  reloadPct: number;
  swapping: boolean;
  spreadPx: number;
  aiming: boolean;
  onTarget: boolean;
  hitmarkerAlpha: number;
  hitmarkerKill: boolean;
  stance: FpsStance;
  cameraMode: 'top' | 'third' | 'first';
  onFoot: boolean;
  paused: boolean;
  gameOver: boolean;
  damageFlashEnabled: boolean;
  damageArcs: DamageArc[];
  damageEdges: DirectionalEdgeGlow;
}

/** Mutable high-frequency 60Hz viewmodel state read directly in R3F useFrame (zero React re-renders). */
export interface FpsWeaponViewState {
  visible: boolean;
  weaponId: WeaponId;
  aiming: boolean;
  recoil: number;
  reloading: boolean;
  reloadPct: number;
  swapping: boolean;
  swapPct: number;
  speed: number;
  sprinting: boolean;
  crouchAlpha: number;
  airborne: boolean;
  lookDX: number;
  lookDY: number;
  mag: number;
  magSize: number;
  muzzleFlashT: number;
  landImpulse: number;
  verticalVel: number;
  fireCount: number;
  /** World-space muzzle position written by WeaponViewmodel each frame */
  muzzleWorldPos: THREE.Vector3;
  muzzleWorldValid: boolean;
}

export const fpsWeaponViewState: FpsWeaponViewState = {
  visible: false,
  weaponId: 'assault_rifle',
  aiming: false,
  recoil: 0,
  reloading: false,
  reloadPct: 0,
  swapping: false,
  swapPct: 0,
  speed: 0,
  sprinting: false,
  crouchAlpha: 0,
  airborne: false,
  lookDX: 0,
  lookDY: 0,
  mag: 32,
  magSize: 32,
  muzzleFlashT: 0,
  landImpulse: 0,
  verticalVel: 0,
  fireCount: 0,
  muzzleWorldPos: new THREE.Vector3(),
  muzzleWorldValid: false,
};

const INITIAL_SNAPSHOT: FpsHudSnapshot = {
  hp: 100,
  maxHp: 100,
  ghostHp: 100,
  armor: 0,
  isRegenerating: false,
  regenCountdownSec: 0,
  critical: false,
  inCover: false,
  activeSlot: 0,
  slots: [
    { id: 'assault_rifle', name: "Fucile d'Assalto MA5", shortName: 'MA5', mag: 32, magSize: 32, reserve: 160 },
    { id: 'magnum', name: 'Pistola Magnum M6', shortName: 'M6', mag: 8, magSize: 8, reserve: 48 },
  ],
  reloading: false,
  reloadPct: 0,
  swapping: false,
  spreadPx: 20,
  aiming: false,
  onTarget: false,
  hitmarkerAlpha: 0,
  hitmarkerKill: false,
  stance: 'stand',
  cameraMode: 'first',
  onFoot: true,
  paused: false,
  gameOver: false,
  damageFlashEnabled: true,
  damageArcs: [],
  damageEdges: { top: 0, right: 0, bottom: 0, left: 0, maxIntensity: 0 },
};

let currentSnapshot: FpsHudSnapshot = INITIAL_SNAPSHOT;
const listeners = new Set<() => void>();

export function subscribeFpsHud(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getFpsHudSnapshot(): FpsHudSnapshot {
  return currentSnapshot;
}

export function publishFpsHudSnapshot(next: FpsHudSnapshot): void {
  currentSnapshot = next;
  listeners.forEach((fn) => fn());
}

export function resetFpsHudStore(): void {
  currentSnapshot = INITIAL_SNAPSHOT;
  fpsWeaponViewState.visible = false;
  fpsWeaponViewState.muzzleWorldValid = false;
  fpsWeaponViewState.landImpulse = 0;
  fpsWeaponViewState.verticalVel = 0;
  fpsWeaponViewState.fireCount = 0;
  listeners.forEach((fn) => fn());
}
