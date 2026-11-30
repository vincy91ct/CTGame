/** Game settings — model, defaults, persistence */

export interface GameSettings {
  /** master volume multiplier 0..1 */
  masterVolume: number;
  /** SFX volume multiplier 0..1 (siren included) */
  sfxVolume: number;
  /** mouse sensitivity multiplier 0.4..2.0 — how strongly the camera peeks toward the cursor */
  mouseSensitivity: number;
  /** render quality preset */
  quality: 'low' | 'medium' | 'high';
  /** directional shadows */
  shadows: boolean;
  /** GTAO ambient occlusion pass */
  ambientOcclusion: boolean;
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
}

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.9,
  sfxVolume: 1.0,
  mouseSensitivity: 1.0,
  quality: 'medium',
  shadows: true,
  ambientOcclusion: true,
  screenShake: true,
  fullscreen: false,
  hudHints: true,
  damageFlash: true,
  cameraMode: 'top',
};

const KEY = 'catania-arcane-settings';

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
    merged.shadows = !!merged.shadows;
    merged.ambientOcclusion = !!merged.ambientOcclusion;
    merged.screenShake = !!merged.screenShake;
    merged.fullscreen = !!merged.fullscreen;
    merged.hudHints = !!merged.hudHints;
    merged.damageFlash = !!merged.damageFlash;
    if (!['top', 'third', 'first'].includes(merged.cameraMode as string)) merged.cameraMode = 'top';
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
