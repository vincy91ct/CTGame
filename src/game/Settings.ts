/** Game settings — model, defaults, granular custom graphics options, hardware auto-calibration & persistence */
import type {
  EnvSeaPreset,
  EnvTimePreset,
  EnvWeatherPreset,
} from '../world/CataniaEnvironmentData';
import type {
  HardwareProfile,
  ProbeAntiAliasingMode,
  ProbeAoQuality,
  ProbeReflectionsQuality,
  ProbeShadowQuality,
} from '../graphics/HardwareProbe';

export type GraphicsQualityPreset = 'performance' | 'alto' | 'ultra';
export type GraphicsProfileMode = 'auto' | 'performance' | 'medio' | 'alto' | 'ultra' | 'custom';
export type AntiAliasingMode = ProbeAntiAliasingMode;
export type ShadowQualityMode = ProbeShadowQuality;
export type AoQualityMode = ProbeAoQuality;
export type ReflectionsQualityMode = ProbeReflectionsQuality;
export type TimeOfDayPreset = 'alba' | 'mattina' | 'pomeriggio' | 'tramonto' | 'notte';
export type TouchSteerMode = 'buttons' | 'stick';

export interface GameSettings {
  /** master volume multiplier 0..1 */
  masterVolume: number;
  /** SFX volume multiplier 0..1 (siren included) */
  sfxVolume: number;
  /** mouse sensitivity multiplier 0.4..2.0 — how strongly the camera peeks toward the cursor */
  mouseSensitivity: number;
  /** render quality preset (legacy key kept synchronized with graphicsPreset) */
  quality: 'low' | 'medium' | 'high';
  /** quick-control graphics quality preset (legacy 3-tier key kept synchronized) */
  graphicsPreset: GraphicsQualityPreset;
  /** user-facing graphics profile mode (auto uses pre-boot hardware probe; custom reflects manual menu tweaks) */
  graphicsProfile: GraphicsProfileMode;
  /** true once the user explicitly chooses a non-auto profile or customizes a graphics option */
  userCustomizedGraphics: boolean;
  /** pixel ratio / resolution multiplier 0.5..2.0 */
  resolutionScale: number;
  /** anti-aliasing method (WebGL2 hardware MSAA 2x/4x or post-FX SMAA) */
  aaMode: AntiAliasingMode;
  /** shadow detail (off, 1-cascade low, 2-cascade CSM medium, 3-cascade CSM ultra) */
  shadowQuality: ShadowQualityMode;
  /** OSM streaming & visibility horizon in meters (180..560) */
  drawDistance: number;
  /** GTAO ambient occlusion quality */
  aoQuality: AoQualityMode;
  /** sky IBL and wet road reflections detail */
  reflectionsQuality: ReflectionsQualityMode;
  /** GPU vertex-shader foliage wind animation */
  foliageWind: boolean;
  /** traffic & pedestrian population multiplier (0.5..1.25) */
  populationScale: number;
  /** dynamic resolution scaling when FPS dips below target */
  adaptiveFps: boolean;
  /** quick-control time of day preset */
  timeOfDay: TimeOfDayPreset;
  /** directional shadows (synced with shadowQuality !== 'off') */
  shadows: boolean;
  /** GTAO ambient occlusion pass (synced with aoQuality !== 'off') */
  ambientOcclusion: boolean;
  /** selective HDR bloom pass */
  bloom: boolean;
  /** anti-aliasing enabled (synced with aaMode !== 'off') */
  antiAliasing: boolean;
  /** dynamic sky IBL and wet road reflections (synced with reflectionsQuality !== 'off') */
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
  /** left-thumb driving steering layout on touch devices */
  touchSteerMode: TouchSteerMode;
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
  graphicsProfile: 'auto',
  userCustomizedGraphics: false,
  resolutionScale: 1.0,
  aaMode: 'msaa2',
  shadowQuality: 'medium',
  drawDistance: 360,
  aoQuality: 'off',
  bloom: true,
  reflectionsQuality: 'dynamic',
  foliageWind: true,
  populationScale: 1.0,
  adaptiveFps: false,
  timeOfDay: 'mattina',
  shadows: true,
  ambientOcclusion: false,
  antiAliasing: true,
  reflections: true,
  screenShake: true,
  fullscreen: false,
  hudHints: true,
  damageFlash: true,
  cameraMode: 'first',
  touchControls: 'auto',
  touchSteerMode: 'buttons',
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
const VALID_GRAPHICS_PROFILES: GraphicsProfileMode[] = ['auto', 'performance', 'medio', 'alto', 'ultra', 'custom'];
const VALID_AA_MODES: AntiAliasingMode[] = ['off', 'msaa2', 'msaa4', 'smaa'];
const VALID_SHADOW_QUALITIES: ShadowQualityMode[] = ['off', 'low', 'medium', 'ultra'];
const VALID_AO_QUALITIES: AoQualityMode[] = ['off', 'low', 'high'];
const VALID_REFLECTIONS_QUALITIES: ReflectionsQualityMode[] = ['off', 'static', 'dynamic'];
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

/** Keep legacy booleans & 3-tier preset synchronized with granular custom graphics controls. */
export function syncLegacyGraphicsFlags(s: GameSettings): void {
  s.shadows = s.shadowQuality !== 'off';
  s.ambientOcclusion = s.aoQuality !== 'off';
  s.antiAliasing = s.aaMode !== 'off';
  s.reflections = s.reflectionsQuality !== 'off';

  if (s.shadowQuality === 'ultra' || s.aoQuality === 'high') {
    s.graphicsPreset = 'ultra';
    s.quality = 'high';
  } else if (s.shadowQuality === 'off' || (s.shadowQuality === 'low' && !s.bloom)) {
    s.graphicsPreset = 'performance';
    s.quality = 'low';
  } else {
    s.graphicsPreset = 'alto';
    s.quality = 'medium';
  }
}

/** Apply coherent graphics feature flags when switching between Performance / Alto / Ultra presets. */
export function applyGraphicsPresetDefaults(s: GameSettings, preset: GraphicsQualityPreset): void {
  applyGraphicsProfileDefaults(s, preset, null);
}

/** Apply a full named profile (auto / performance / medio / alto / ultra) to settings. */
export function applyGraphicsProfileDefaults(
  s: GameSettings,
  profile: GraphicsProfileMode,
  hwProfile?: HardwareProfile | null,
): void {
  s.graphicsProfile = profile;
  if (profile === 'auto') {
    s.userCustomizedGraphics = false;
    if (hwProfile) {
      applyHardwareProfileToSettings(s, hwProfile, true);
      return;
    }
    // Sensible balanced fallback if probed profile isn't available yet
    s.resolutionScale = 1.0;
    s.aaMode = 'msaa2';
    s.shadowQuality = 'medium';
    s.drawDistance = 360;
    s.aoQuality = 'off';
    s.bloom = true;
    s.reflectionsQuality = 'dynamic';
    s.foliageWind = true;
    s.populationScale = 1.0;
    s.adaptiveFps = false;
    syncLegacyGraphicsFlags(s);
    return;
  }

  s.userCustomizedGraphics = true;
  if (profile === 'custom') {
    syncLegacyGraphicsFlags(s);
    return;
  }

  if (profile === 'performance') {
    s.resolutionScale = 0.85;
    s.aaMode = 'off';
    s.shadowQuality = 'low';
    s.drawDistance = 260;
    s.aoQuality = 'off';
    s.bloom = false;
    s.reflectionsQuality = 'off';
    s.foliageWind = false;
    s.populationScale = 0.75;
    s.adaptiveFps = true;
  } else if (profile === 'medio') {
    s.resolutionScale = 1.0;
    s.aaMode = 'msaa2';
    s.shadowQuality = 'medium';
    s.drawDistance = 360;
    s.aoQuality = 'off';
    s.bloom = true;
    s.reflectionsQuality = 'static';
    s.foliageWind = true;
    s.populationScale = 1.0;
    s.adaptiveFps = true;
  } else if (profile === 'alto') {
    s.resolutionScale = 1.25;
    s.aaMode = 'msaa4';
    s.shadowQuality = 'medium';
    s.drawDistance = 460;
    s.aoQuality = 'low';
    s.bloom = true;
    s.reflectionsQuality = 'dynamic';
    s.foliageWind = true;
    s.populationScale = 1.0;
    s.adaptiveFps = false;
  } else {
    // ultra
    s.resolutionScale = 1.5;
    s.aaMode = 'smaa';
    s.shadowQuality = 'ultra';
    s.drawDistance = 560;
    s.aoQuality = 'high';
    s.bloom = true;
    s.reflectionsQuality = 'dynamic';
    s.foliageWind = true;
    s.populationScale = 1.25;
    s.adaptiveFps = false;
  }

  syncLegacyGraphicsFlags(s);
}

/**
 * Applies the pre-boot hardware probe recommendation to settings when in 'auto' mode
 * (or whenever forced by the user clicking "Riesegui rilevamento hardware").
 */
export function applyHardwareProfileToSettings(
  s: GameSettings,
  hwProfile: HardwareProfile,
  force = false,
): boolean {
  if (!force && (s.userCustomizedGraphics || s.graphicsProfile !== 'auto')) {
    return false;
  }
  const rec = hwProfile.recommendation;
  s.graphicsProfile = 'auto';
  s.userCustomizedGraphics = false;
  s.resolutionScale = rec.resolutionScale;
  s.aaMode = rec.aaMode;
  s.shadowQuality = rec.shadowQuality;
  s.drawDistance = rec.drawDistance;
  s.aoQuality = rec.aoQuality;
  s.bloom = rec.bloom;
  s.reflectionsQuality = rec.reflectionsQuality;
  s.foliageWind = rec.foliageWind;
  s.populationScale = rec.populationScale;
  s.adaptiveFps = rec.adaptiveFps;
  syncLegacyGraphicsFlags(s);
  return true;
}

/** Mark settings as custom after an individual graphics control was manually edited by the user. */
export function markGraphicsCustomized(s: GameSettings): void {
  s.graphicsProfile = 'custom';
  s.userCustomizedGraphics = true;
  syncLegacyGraphicsFlags(s);
}

export function loadSettings(): GameSettings {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const merged: GameSettings = { ...DEFAULT_SETTINGS, ...parsed };

    // sanity-clamp everything that can arrive from storage
    merged.masterVolume = clamp01(merged.masterVolume);
    merged.sfxVolume = clamp01(merged.sfxVolume);
    merged.mouseSensitivity = clampRange(merged.mouseSensitivity, 0.4, 2.0, 1.0);

    if (!['low', 'medium', 'high'].includes(merged.quality)) merged.quality = 'medium';
    if (parsed.graphicsPreset && VALID_GRAPHICS_PRESETS.includes(parsed.graphicsPreset)) {
      merged.graphicsPreset = parsed.graphicsPreset;
      merged.quality = presetToQuality(parsed.graphicsPreset);
    } else {
      merged.graphicsPreset = qualityToPreset(merged.quality);
    }

    // Migrate legacy v1 saves cleanly: if no new granular fields existed, infer from legacy flags
    const hasGranular = parsed.graphicsProfile !== undefined || parsed.resolutionScale !== undefined;
    if (hasGranular) {
      merged.graphicsProfile = VALID_GRAPHICS_PROFILES.includes(merged.graphicsProfile)
        ? merged.graphicsProfile
        : 'auto';
      merged.userCustomizedGraphics =
        parsed.userCustomizedGraphics !== undefined
          ? Boolean(parsed.userCustomizedGraphics)
          : merged.graphicsProfile !== 'auto';
      merged.resolutionScale = clampRange(merged.resolutionScale, 0.5, 2.0, 1.0);
      merged.aaMode = VALID_AA_MODES.includes(merged.aaMode) ? merged.aaMode : 'msaa2';
      merged.shadowQuality = VALID_SHADOW_QUALITIES.includes(merged.shadowQuality) ? merged.shadowQuality : 'medium';
      merged.drawDistance = Math.round(clampRange(merged.drawDistance, 180, 560, 360));
      merged.aoQuality = VALID_AO_QUALITIES.includes(merged.aoQuality) ? merged.aoQuality : 'off';
      merged.reflectionsQuality = VALID_REFLECTIONS_QUALITIES.includes(merged.reflectionsQuality)
        ? merged.reflectionsQuality
        : 'dynamic';
      merged.foliageWind = parsed.foliageWind === undefined ? true : Boolean(parsed.foliageWind);
      merged.populationScale = clampRange(merged.populationScale, 0.5, 1.25, 1.0);
      merged.adaptiveFps = Boolean(parsed.adaptiveFps);
      merged.bloom = parsed.bloom === undefined ? true : Boolean(parsed.bloom);
      syncLegacyGraphicsFlags(merged);
    } else {
      // Legacy storage without granular keys -> preserve explicit legacy toggles while keeping auto-probe ready if untouched
      merged.graphicsProfile = 'auto';
      merged.userCustomizedGraphics = false;
      merged.shadowQuality = parsed.shadows === false ? 'off' : merged.graphicsPreset === 'ultra' ? 'ultra' : merged.graphicsPreset === 'performance' ? 'low' : 'medium';
      merged.aoQuality = parsed.ambientOcclusion ? (merged.graphicsPreset === 'ultra' ? 'high' : 'low') : 'off';
      merged.aaMode = parsed.antiAliasing === false ? 'off' : merged.graphicsPreset === 'ultra' ? 'smaa' : 'msaa2';
      merged.reflectionsQuality = parsed.reflections === false ? 'off' : 'dynamic';
      merged.bloom = parsed.bloom === undefined ? true : Boolean(parsed.bloom);
      merged.resolutionScale = merged.graphicsPreset === 'performance' ? 0.85 : merged.graphicsPreset === 'ultra' ? 1.5 : 1.0;
      merged.drawDistance = merged.graphicsPreset === 'performance' ? 260 : merged.graphicsPreset === 'ultra' ? 520 : 380;
      merged.foliageWind = merged.graphicsPreset !== 'performance';
      merged.populationScale = 1.0;
      merged.adaptiveFps = false;
      syncLegacyGraphicsFlags(merged);
    }

    if (!VALID_TIME_OF_DAY_PRESETS.includes(merged.timeOfDay)) {
      merged.timeOfDay = 'mattina';
    }
    merged.screenShake = !!merged.screenShake;
    merged.fullscreen = !!merged.fullscreen;
    merged.hudHints = !!merged.hudHints;
    merged.damageFlash = !!merged.damageFlash;
    if (!['top', 'third', 'first'].includes(merged.cameraMode as string)) merged.cameraMode = 'first';
    if (!['auto', 'on', 'off'].includes(merged.touchControls as string)) merged.touchControls = 'auto';
    if (merged.touchSteerMode !== 'buttons' && merged.touchSteerMode !== 'stick') merged.touchSteerMode = 'buttons';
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
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(KEY, JSON.stringify(s));
    }
  } catch { /* private mode etc. */ }
}

function clamp01(v: unknown): number {
  return clampRange(v, 0, 1, 1);
}

function clampRange(v: unknown, min: number, max: number, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/** pixel-ratio caps for the legacy 3-tier presets */
export function qualityPixelRatio(q: GameSettings['quality']): number {
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  if (q === 'low') return Math.min(dpr, 1);
  if (q === 'medium') return Math.min(dpr, 1.5);
  return Math.min(dpr, 2);
}

/** Effective render pixel ratio combining user resolutionScale, hardware DPR, and optional dynamic scale. */
export function computeEffectivePixelRatio(
  s: GameSettings,
  isSoftwareGl: boolean,
  dynamicMultiplier = 1.0,
): number {
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const userScale = clampRange(s.resolutionScale, 0.5, 2.0, 1.0);
  const dyn = clampRange(dynamicMultiplier, 0.6, 1.0, 1.0);
  if (isSoftwareGl) {
    return Math.max(0.5, Math.min(1.0, userScale * dyn));
  }
  return Math.max(0.5, Math.min(Math.max(dpr, 2.0), userScale * dyn));
}
