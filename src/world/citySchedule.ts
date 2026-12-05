export type CitySchedulePhase =
  | 'night'
  | 'dawn'
  | 'morning_rush'
  | 'midday'
  | 'afternoon'
  | 'evening_rush'
  | 'late_evening';

export interface CitySchedule {
  /** Normalized Catania local clock hour [0, 24) */
  hour: number;
  phase: CitySchedulePhase;
  /** Traffic density multiplier vs baseline (~0.55 late night -> ~1.35 rush hours) */
  trafficScale: number;
  /** Pedestrian density multiplier vs baseline (~0.52 late night -> ~1.35 peak strolls) */
  pedestrianScale: number;
  /** True when Stadio Angelo Massimino hosts live scheduled AI matches (daytime & evening) */
  stadiumMatchActive: boolean;
  /** True during Catania's nocturnal municipal waste collection shift (22:00–05:30) */
  wasteCollectionActive: boolean;
}

interface ScheduleKeyframe {
  hour: number;
  traffic: number;
  pedestrian: number;
}

const KEYFRAMES: readonly ScheduleKeyframe[] = [
  { hour: 0.0,  traffic: 0.58, pedestrian: 0.54 },
  { hour: 3.5,  traffic: 0.55, pedestrian: 0.50 },
  { hour: 6.0,  traffic: 0.78, pedestrian: 0.72 },
  { hour: 8.5,  traffic: 1.32, pedestrian: 1.22 },
  { hour: 9.5,  traffic: 1.35, pedestrian: 1.28 },
  { hour: 13.0, traffic: 1.24, pedestrian: 1.32 },
  { hour: 15.5, traffic: 1.08, pedestrian: 1.15 },
  { hour: 18.25, traffic: 1.35, pedestrian: 1.35 },
  { hour: 20.5, traffic: 1.05, pedestrian: 1.20 },
  { hour: 22.5, traffic: 0.68, pedestrian: 0.72 },
  { hour: 23.0, traffic: 0.60, pedestrian: 0.58 },
  { hour: 24.0, traffic: 0.58, pedestrian: 0.54 },
];

function smoothstep01(t: number): number {
  const x = t < 0 ? 0 : t > 1 ? 1 : t;
  return x * x * (3 - 2 * x);
}

/**
 * Pure Catania daily urban activity & stadium schedule evaluator.
 * Peak daytime rush hours reach ~1.35x; night retains a lively medium flow (~0.55x–0.65x).
 * Live AI matches at Stadio Angelo Massimino run from 08:30 to 22:50 (all day & evening presets).
 */
export function evaluateCitySchedule(localHourDecimal: number): CitySchedule {
  const raw = Number.isFinite(localHourDecimal) ? localHourDecimal : 12;
  const hour = ((raw % 24) + 24) % 24;

  let trafficScale = 1.0;
  let pedestrianScale = 1.0;

  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    const a = KEYFRAMES[i];
    const b = KEYFRAMES[i + 1];
    if (hour >= a.hour && hour <= b.hour) {
      const span = Math.max(1e-4, b.hour - a.hour);
      const t = smoothstep01((hour - a.hour) / span);
      trafficScale = a.traffic + (b.traffic - a.traffic) * t;
      pedestrianScale = a.pedestrian + (b.pedestrian - a.pedestrian) * t;
      break;
    }
  }

  let phase: CitySchedulePhase;
  if (hour >= 22.5 || hour < 5.5) phase = 'night';
  else if (hour < 7.5) phase = 'dawn';
  else if (hour < 10.75) phase = 'morning_rush';
  else if (hour < 14.5) phase = 'midday';
  else if (hour < 17.0) phase = 'afternoon';
  else if (hour < 20.25) phase = 'evening_rush';
  else phase = 'late_evening';

  const stadiumMatchActive = hour >= 8.5 && hour < 22.9;
  const wasteCollectionActive = hour >= 22.0 || hour < 5.5;

  return {
    hour,
    phase,
    trafficScale,
    pedestrianScale,
    stadiumMatchActive,
    wasteCollectionActive,
  };
}
