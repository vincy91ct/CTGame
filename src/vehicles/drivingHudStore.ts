export interface DrivingHudSnapshot {
  active: boolean;
  paused: boolean;
  gameOver: boolean;
  vehicleLabel: string;
  cameraMode: 'first' | 'third' | 'top';
  speedKmh: number;
  rpmNorm: number; // 0..1
  gear: number; // -1 = R, 0 = N, 1..6
  nos: number; // 0..100
  nosActive: boolean;
  nosLockout: boolean;
  drifting: boolean;
  driftScore: number;
  driftCombo: number;
  driftAngleDeg: number;
  lastBankedScore: number;
  bankedFlash: number; // 0..1
  nearMissFlash: number; // 0..1
  exitBoostActive: boolean;
  healthPct: number; // 0..1
  lookingBehind: boolean;
}

const DEFAULT_SNAPSHOT: DrivingHudSnapshot = {
  active: false,
  paused: false,
  gameOver: false,
  vehicleLabel: '',
  cameraMode: 'third',
  speedKmh: 0,
  rpmNorm: 0.14,
  gear: 0,
  nos: 75,
  nosActive: false,
  nosLockout: false,
  drifting: false,
  driftScore: 0,
  driftCombo: 1,
  driftAngleDeg: 0,
  lastBankedScore: 0,
  bankedFlash: 0,
  nearMissFlash: 0,
  exitBoostActive: false,
  healthPct: 1,
  lookingBehind: false,
};

let currentSnapshot: DrivingHudSnapshot = DEFAULT_SNAPSHOT;
const listeners = new Set<() => void>();

export function getDrivingHudSnapshot(): DrivingHudSnapshot {
  return currentSnapshot;
}

export function subscribeDrivingHud(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function publishDrivingHudSnapshot(next: DrivingHudSnapshot): void {
  currentSnapshot = next;
  listeners.forEach((fn) => fn());
}

export function resetDrivingHudSnapshot(): void {
  if (!currentSnapshot.active) return;
  currentSnapshot = DEFAULT_SNAPSHOT;
  listeners.forEach((fn) => fn());
}
