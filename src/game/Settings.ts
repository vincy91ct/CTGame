/** Game settings — model, defaults, persistence */
import type {
  EnvSeaPreset,
  EnvTimePreset,
  EnvWeatherPreset,
} from '../world/CataniaEnvironmentData';

export type GraphicsQualityPreset = 'performance' | 'alto' | 'ultra';
export type TimeOfDayPreset = 'alba' | 'mattina' | 'pomeriggio' | 'tramonto' | 'notte';

export interface GameSettings {
  /** master volume multiplier 0..1 */
  masterVolume: number;
  /** SFX volume multiplier 0..1 (siren included) */
  sfxVolume: number;
  /** mouse sensitivity multiplier 0.4..2.0 — how strongly the camera peeks toward the cursor */
  mouseSensitivity: number;
  /** render quality preset (legacy key kept synchronized with graphicsPreset) */
  quality: 'low' | 'medium' | 'high';
  /** quick-control graphics quality preset */
  graphicsPreset: GraphicsQualityPreset;
  /** quick-control time of day preset */
  timeOfDay: TimeOfDayPreset;
  /** directional shadows */
  shadows: boolean;
  /** GTAO ambient occlusion pass */
  ambientOcclusion: boolean;
  /** selective HDR bloom pass */
  bloom: boolean;
  /** SMAA anti-aliasing pass */
  antiAliasing: boolean;
  /** dynamic sky IBL and wet road reflections */
  reflections: boolean;
  /** camera shake feedback */
  screenShake: boolean;
  /** fullscreen canvas */
  fullscreen: boolean;
  /** bottom-left hint bar */
  hudHints: boolean;
  /** red damage vignette flash on hit */
  damageFlash: boolean;
  /** camera framing: GTA2 top-down, third-person or first-person shooter (on foot) */
  cameraMode: 'top' | 'third' | 'first';
  /** on-screen touch controls visibility mode */
  touchControls: 'auto' | 'on' | 'off';
  /** dual-motor haptic vibration for connected gamepads */
  gamepadVibration: boolean;
  /** synchronize time-of-day, lunar phase, weather & Ionian Sea waves with real-time Catania */
  envSyncLive: boolean;
  /** optional manual time-of-day preview override when envSyncLive is false */
  envTimePreset: EnvTimePreset;
  /** optional manual weather preview override when envSyncLive is false */
  envWeatherPreset: EnvWeatherPreset;
  /** optional manual Ionian Sea state preview override when envSyncLive is false */
  envSeaPreset: EnvSeaPreset;
}

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.9,
  sfxVolume: 1.0,
  mouseSensitivity: 1.0,
  quality: 'medium',
  graphicsPreset: 'alto',
  timeOfDay: 'mattina',
  shadows: true,
  ambientOcclusion: false,
  bloom: true,
  antiAliasing: true,
  reflections: true,
  screenShake: true,
  fullscreen: false,
  hudHints: true,
  damageFlash: true,
  cameraMode: 'first',
  touchControls: 'auto',
  gamepadVibration: true,
  envSyncLive: true,
  envTimePreset: 'live',
  envWeatherPreset: 'live',
  envSeaPreset: 'live',
};

const KEY = 'catania-arcane-settings-fps-v1';

const VALID_TIME_PRESETS: EnvTimePreset[] = ['live', 'dawn', 'morning', 'afternoon', 'day', 'sunset', 'night'];
const VALID_WEATHER_PRESETS: EnvWeatherPreset[] = ['live', 'clear', 'partly_cloudy', 'overcast', 'fog', 'drizzle', 'rain', 'storm'];
const VALID_SEA_PRESETS: EnvSeaPreset[] = ['live', 'calm', 'slight', 'moderate', 'rough', 'very_rough'];
const VALID_GRAPHICS_PRESETS: GraphicsQualityPreset[] = ['performance', 'alto', 'ultra'];
const VALID_TIME_OF_DAY_PRESETS: TimeOfDayPreset[] = ['alba', 'mattina', 'pomeriggio', 'tramonto', 'notte'];

export function qualityToPreset(q: GameSettings['quality']): GraphicsQualityPreset {
  if (q === 'low') return 'performance';
  if (q === 'high') return 'ultra';
  return 'alto';
}

export function presetToQuality(p: GraphicsQualityPreset): GameSettings['quality'] {
  if (p === 'performance') return 'low';
  if (p === 'ultra') return 'high';
  return 'medium';
}

/** Apply coherent graphics feature flags when switching between Performance / Alto / Ultra presets. */
export function applyGraphicsPresetDefaults(s: GameSettings, preset: GraphicsQualityPreset): void {
  s.graphicsPreset = preset;
  s.quality = presetToQuality(preset);
  s.shadows = true;
  s.ambientOcclusion = preset === 'ultra';
  s.bloom = preset !== 'performance';
  s.antiAliasing = preset !== 'performance';
  s.reflections = preset !== 'performance';
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const merged = { ...DEFAULT_SETTINGS, ...parsed };
    // sanity-clamp everything that can arrive from storage
    merged.masterVolume = clamp01(merged.masterVolume);
    merged.sfxVolume = clamp01(merged.sfxVolume);
    merged.mouseSensitivity = Math.min(2, Math.max(0.4, Number(merged.mouseSensitivity) || 1));
    if (!['low', 'medium', 'high'].includes(merged.quality)) merged.quality = 'medium';
    if (parsed.graphicsPreset && VALID_GRAPHICS_PRESETS.includes(parsed.graphicsPreset)) {
      merged.graphicsPreset = parsed.graphicsPreset;
      merged.quality = presetToQuality(parsed.graphicsPreset);
    } else {
      merged.graphicsPreset = qualityToPreset(merged.quality);
    }
    if (!VALID_TIME_OF_DAY_PRESETS.includes(merged.timeOfDay)) {
      merged.timeOfDay = 'mattina';
    }
    merged.shadows = !!merged.shadows;
    merged.ambientOcclusion = !!merged.ambientOcclusion;
    merged.bloom = parsed.bloom === undefined ? true : !!parsed.bloom;
    merged.antiAliasing = parsed.antiAliasing === undefined ? true : !!parsed.antiAliasing;
    merged.reflections = parsed.reflections === undefined ? true : !!parsed.reflections;
    merged.screenShake = !!merged.screenShake;
    merged.fullscreen = !!merged.fullscreen;
    merged.hudHints = !!merged.hudHints;
    merged.damageFlash = !!merged.damageFlash;
    if (!['top', 'third', 'first'].includes(merged.cameraMode as string)) merged.cameraMode = 'first';
    if (!['auto', 'on', 'off'].includes(merged.touchControls as string)) merged.touchControls = 'auto';
    merged.gamepadVibration = parsed.gamepadVibration === undefined ? true : !!merged.gamepadVibration;
    merged.envSyncLive = parsed.envSyncLive === undefined ? true : !!merged.envSyncLive;
    if (!VALID_TIME_PRESETS.includes(merged.envTimePreset)) merged.envTimePreset = 'live';
    if (!VALID_WEATHER_PRESETS.includes(merged.envWeatherPreset)) merged.envWeatherPreset = 'live';
    if (!VALID_SEA_PRESETS.includes(merged.envSeaPreset)) merged.envSeaPreset = 'live';
    return merged;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: GameSettings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch { /* private mode etc. */ }
}

function clamp01(v: unknown): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return 1;
  return Math.min(1, Math.max(0, n));
}

/** pixel-ratio caps for the quality presets */
export function qualityPixelRatio(q: GameSettings['quality']): number {
  const dpr = window.devicePixelRatio || 1;
  if (q === 'low') return Math.min(dpr, 1);
  if (q === 'medium') return Math.min(dpr, 1.5);
  return Math.min(dpr, 2);
}
