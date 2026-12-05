/** Intuitive Pause Menu & Settings — two-column sidebar navigation + quick actions */
import {
  applyGraphicsProfileDefaults,
  markGraphicsCustomized,
  type AntiAliasingMode,
  type AoQualityMode,
  type GameSettings,
  type GraphicsProfileMode,
  type ReflectionsQualityMode,
  type ShadowQualityMode,
} from '../game/Settings';
import type { HardwareProfile } from '../graphics/HardwareProbe';
import type {
  EffectiveCataniaEnvironment,
  EnvSeaPreset,
  EnvTimePreset,
  EnvWeatherPreset,
} from '../world/CataniaEnvironmentData';
import type { ControllerFamily, GamepadFrame } from '../game/GamepadManager';
import {
  cycleIndex,
  getGamepadGlyphs,
  stepFocusIndex,
  stepSliderValue,
} from './gamepadMenuNav';

type Tab = 'game' | 'env' | 'audio' | 'graphics' | 'system';

const TABS: { id: Tab; label: string; icon: string }[] = [
  {
    id: 'game',
    label: 'Gioco & Visuale',
    icon: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/></svg>',
  },
  {
    id: 'env',
    label: 'Clima & Ora',
    icon: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/></svg>',
  },
  {
    id: 'audio',
    label: 'Audio',
    icon: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
  },
  {
    id: 'graphics',
    label: 'Grafica',
    icon: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8m-4-4v4"/></svg>',
  },
  {
    id: 'system',
    label: 'Comandi & Aiuto',
    icon: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 12h4m-2-2v4m7-1h.01M18 11h.01"/></svg>',
  },
];

const CAMERA_LABELS: Record<GameSettings['cameraMode'], string> = {
  top: "Dall'alto",
  third: 'Terza persona',
  first: 'Prima persona',
};

const TOUCH_LABELS: Record<GameSettings['touchControls'], string> = {
  auto: 'Auto',
  on: 'Sempre',
  off: 'Off',
};

const TOUCH_STEER_LABELS: Record<GameSettings['touchSteerMode'], string> = {
  buttons: 'Pulsanti',
  stick: 'Stick',
};

export interface PauseRunStats {
  cash: number;
  wanted: number;
  cameraMode: GameSettings['cameraMode'];
}

export interface PauseMenuCallbacks {
  onResume(): void;
  onRestart(): void;
  onResetSettings(): void;
  onRefreshEnv?(): void;
  onRerunHardwareCheck?(): void;
  onOpenMap?(): void;
  onToggleFullscreen?(): void;
  /** fired on every settings mutation (live, unsaved) — Game saves + applies */
  onChange(s: GameSettings): void;
  beep?(): void;
}

export class PauseMenu {
  private root: HTMLDivElement;
  private settings: GameSettings;
  private runStats: PauseRunStats = { cash: 0, wanted: 0, cameraMode: 'top' };
  private envSummary: EffectiveCataniaEnvironment | null = null;
  private hardwareProfile: HardwareProfile | null = null;
  private tab: Tab = 'game';
  private callbacks: PauseMenuCallbacks;
  private panel: HTMLDivElement;
  private statsCashEl: HTMLElement;
  private statsWantedEl: HTMLElement;
  private statsCameraEl: HTMLElement;
  private gpBarEl: HTMLDivElement;
  private resetArmed = false;
  private gpZone: 'rail' | 'panel' = 'rail';
  private gpRailIdx = 0;
  private gpPanelIdx = 0;
  private gpActive = false;
  private gpConnected = false;
  private gpFamily: ControllerFamily = 'generic';
  private gpFocusEl: HTMLElement | null = null;

  constructor(container: HTMLElement, settings: GameSettings, callbacks: PauseMenuCallbacks) {
    this.settings = { ...settings };
    this.runStats.cameraMode = settings.cameraMode;
    this.callbacks = callbacks;

    this.root = document.createElement('div');
    this.root.id = 'pauseMenu';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', 'Menu di pausa e impostazioni');
    this.root.innerHTML = `
      <div class="pause-scrim" data-action="resume"></div>
      <div class="pause-card" role="document">
        <aside class="pause-rail">
          <div class="pause-brand">
            <span class="pause-logo" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1.4"/><rect x="14" y="4" width="4" height="16" rx="1.4"/></svg>
            </span>
            <div class="pause-titles">
              <div class="pause-title">PAUSA</div>
              <div class="pause-subtitle">Catania 3D · Menu</div>
            </div>
          </div>

          <div class="pause-quick-actions" aria-label="Azioni rapide">
            <button type="button" class="pause-btn primary full" data-action="resume">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>
              <span>Riprendi</span>
              <span class="pause-btn-sub">ESC</span>
            </button>
            <button type="button" class="pause-btn map-cta full" data-action="open-map">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/></svg>
              <span>Mappa di Catania</span>
              <span class="pause-btn-sub">M</span>
            </button>
            <button type="button" class="pause-btn ghost full" data-action="toggle-fullscreen" aria-pressed="false">
              <svg class="pause-fs-enter" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>
              <svg class="pause-fs-exit" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14h4v4M20 10h-4V6M14 20v-4h4M10 4v4H6"/></svg>
              <span data-fs-label>Schermo intero</span>
              <span class="pause-btn-sub" data-fs-state>OFF</span>
            </button>
          </div>

          <div class="pause-nav-label">Impostazioni</div>
          <nav class="pause-tabs" role="tablist" aria-label="Sezioni impostazioni"></nav>

          <div class="pause-rail-foot">
            <button type="button" class="pause-btn danger full" data-action="restart">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
              <span>Ricomincia partita</span>
            </button>
            <span class="pause-foot-note">Impostazioni salvate in automatico</span>
          </div>
        </aside>

        <section class="pause-main">
          <header class="pause-main-head">
            <div class="pause-stats" aria-label="Riepilogo partita">
              <div class="pause-stat">
                <span class="pause-stat-label">Denaro</span>
                <span class="pause-stat-val gold" data-stat="cash">€0</span>
              </div>
              <div class="pause-stat">
                <span class="pause-stat-label">Ricercato</span>
                <span class="pause-stat-val" data-stat="wanted">0 / 6</span>
              </div>
              <div class="pause-stat">
                <span class="pause-stat-label">Visuale</span>
                <span class="pause-stat-val" data-stat="camera">Dall'alto</span>
              </div>
            </div>
            <button type="button" class="pause-close-btn" data-action="resume" aria-label="Chiudi menu di pausa">
              <span class="key">ESC</span>
              <span>Chiudi</span>
            </button>
          </header>
          <div class="pause-panel" role="tabpanel"></div>
          <div class="pause-gp-bar" aria-live="off"></div>
        </section>
      </div>
    `;
    container.appendChild(this.root);

    this.panel = this.root.querySelector('.pause-panel')!;
    this.gpBarEl = this.root.querySelector('.pause-gp-bar')!;
    this.statsCashEl = this.root.querySelector('[data-stat="cash"]')!;
    this.statsWantedEl = this.root.querySelector('[data-stat="wanted"]')!;
    this.statsCameraEl = this.root.querySelector('[data-stat="camera"]')!;

    const tabsEl = this.root.querySelector('.pause-tabs')!;
    for (const t of TABS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pause-tab';
      b.innerHTML = `${t.icon}<span>${t.label}</span>`;
      b.setAttribute('role', 'tab');
      b.dataset.tab = t.id;
      tabsEl.appendChild(b);
    }

    this.root.addEventListener('click', (e) => this.onClick(e));
    this.root.addEventListener('keydown', (e) => this.onKeydown(e));
    this.root.addEventListener('input', (e) => this.onInput(e));
    this.root.addEventListener('change', (e) => this.onChangeEvent(e));
    this.root.addEventListener('pointermove', () => {
      if (this.gpActive) {
        this.gpActive = false;
        this.clearGamepadFocus();
      }
    });

    // Focus trap inside pause dialog
    this.root.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const card = this.root.querySelector('.pause-card')!;
      const focusable = [...card.querySelectorAll<HTMLElement>('button, input, [tabindex]:not([tabindex="-1"])')]
        .filter((el) => !el.hasAttribute('disabled') && el.getAttribute('aria-disabled') !== 'true');
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    });

    this.renderTabs();
    this.renderStats();
    this.renderPanel();
  }

  /** replace the settings object (e.g. after a reset) and re-render */
  setSettings(s: GameSettings) {
    this.settings = { ...s };
    this.runStats.cameraMode = s.cameraMode;
    this.resetArmed = false;
    this.renderStats();
    this.renderPanel();
  }

  /** update live run summary shown in the pause strip */
  setRunStats(stats: PauseRunStats) {
    this.runStats = stats;
    this.renderStats();
  }

  /** update real-time Catania environment telemetry displayed in the Clima & Ora tab */
  setEnvironmentSummary(env: EffectiveCataniaEnvironment) {
    this.envSummary = env;
    if (this.visible && this.tab === 'env') {
      this.paintEnvSummary();
    }
  }

  /** update detected hardware profile shown in the Grafica tab */
  setHardwareProfile(profile: HardwareProfile | null) {
    this.hardwareProfile = profile;
    if (this.visible && this.tab === 'graphics') {
      this.renderPanel();
    }
  }

  /** jump directly to a specific tab (e.g. 'graphics' from the start screen) */
  openTab(tab: Tab) {
    this.tab = tab;
    this.gpPanelIdx = 0;
    this.renderTabs();
    this.renderPanel();
    if (this.gpActive) this.syncGamepadFocus(false);
  }

  /** sync both the fullscreen switch and the quick-action button in the sidebar */
  syncFullscreenSwitch(on: boolean) {
    this.settings.fullscreen = on;
    const el = this.root.querySelector('[data-bind="fullscreen"]') as HTMLButtonElement | null;
    if (el) this.paintSwitch(el, on);
    const fsBtn = this.root.querySelector('[data-action="toggle-fullscreen"]') as HTMLButtonElement | null;
    if (fsBtn) {
      fsBtn.classList.toggle('is-fs', on);
      fsBtn.setAttribute('aria-pressed', String(on));
      const labelEl = fsBtn.querySelector('[data-fs-label]');
      const stateEl = fsBtn.querySelector('[data-fs-state]');
      if (labelEl) labelEl.textContent = on ? 'Esci da schermo intero' : 'Schermo intero';
      if (stateEl) stateEl.textContent = on ? 'ON' : 'OFF';
    }
  }

  show() {
    this.root.classList.add('show');
    this.syncFullscreenSwitch(this.settings.fullscreen);
    this.renderStats();
    this.renderPanel();
    this.gpZone = 'rail';
    this.gpRailIdx = 0;
    this.gpPanelIdx = 0;
    if (this.gpConnected) {
      this.gpActive = true;
      this.syncGamepadFocus(false);
    } else {
      this.gpActive = false;
      this.clearGamepadFocus();
    }
    const primary = this.root.querySelector<HTMLButtonElement>('.pause-btn.primary');
    primary?.focus();
  }

  hide() {
    this.root.classList.remove('show');
    this.clearGamepadFocus();
    (document.activeElement as HTMLElement | null)?.blur?.();
  }

  get visible() {
    return this.root.classList.contains('show');
  }

  /** Process gamepad menu navigation while pause menu is visible */
  handleGamepad(frame: GamepadFrame) {
    if (frame.connected !== this.gpConnected || frame.family !== this.gpFamily) {
      this.gpConnected = frame.connected;
      this.gpFamily = frame.family;
      this.renderGamepadBar();
      if (!frame.connected) {
        this.gpActive = false;
        this.clearGamepadFocus();
      } else if (this.visible && !this.gpActive) {
        this.gpActive = true;
        this.syncGamepadFocus(false);
      }
    }

    if (!this.visible || !frame.connected) return;

    // LB / RB switches active settings tab immediately
    if (frame.lbPressed || frame.rbPressed) {
      const curTabIdx = TABS.findIndex((t) => t.id === this.tab);
      const nextTabIdx = cycleIndex(curTabIdx < 0 ? 0 : curTabIdx, frame.rbPressed ? 1 : -1, TABS.length);
      this.tab = TABS[nextTabIdx].id;
      this.callbacks.beep?.();
      this.gpPanelIdx = 0;
      this.renderTabs();
      this.renderPanel();
      const panelItems = this.getPanelItems();
      this.gpZone = panelItems.length > 0 ? 'panel' : 'rail';
      if (this.gpZone === 'rail') {
        this.focusActiveTabInRail();
      }
      this.gpActive = true;
      this.syncGamepadFocus(true);
      return;
    }

    // D-Pad / Left Stick Vertical navigation
    if (frame.navY !== 0) {
      this.gpActive = true;
      if (this.gpZone === 'rail') {
        const items = this.getRailItems();
        this.gpRailIdx = stepFocusIndex(this.gpRailIdx, frame.navY, items.length, true);
      } else {
        const items = this.getPanelItems();
        if (items.length === 0) {
          this.gpZone = 'rail';
        } else {
          this.gpPanelIdx = stepFocusIndex(this.gpPanelIdx, frame.navY, items.length, true);
        }
      }
      this.callbacks.beep?.();
      this.syncGamepadFocus(true);
    }

    // D-Pad / Left Stick Horizontal navigation (zone transfer, sliders, segmented controls)
    if (frame.navX !== 0) {
      this.gpActive = true;
      if (this.gpZone === 'rail') {
        if (frame.navX > 0) {
          const panelItems = this.getPanelItems();
          if (panelItems.length > 0) {
            this.gpZone = 'panel';
            this.gpPanelIdx = Math.max(0, Math.min(panelItems.length - 1, this.gpPanelIdx));
            this.callbacks.beep?.();
            this.syncGamepadFocus(true);
          }
        }
      } else {
        const target = this.getCurrentFocusTarget();
        if (target instanceof HTMLInputElement && target.type === 'range') {
          const min = parseFloat(target.min);
          const max = parseFloat(target.max);
          const step = parseFloat(target.step) || 0.05;
          const cur = parseFloat(target.value);
          const next = stepSliderValue(cur, frame.navX, min, max, step);
          if (next !== cur) {
            target.value = String(next);
            target.dispatchEvent(new Event('input', { bubbles: true }));
            this.callbacks.beep?.();
          }
          this.syncGamepadFocus(false);
        } else if (target?.dataset.segGroup) {
          this.stepSegmentedGroup(target, frame.navX);
        } else if (frame.navX < 0) {
          this.gpZone = 'rail';
          this.focusActiveTabInRail();
          this.callbacks.beep?.();
          this.syncGamepadFocus(true);
        }
      }
    }

    // Confirm (A / Cross)
    if (frame.confirmPressed) {
      this.gpActive = true;
      const target = this.getCurrentFocusTarget();
      if (!target) {
        this.syncGamepadFocus(false);
        return;
      }
      if (target.dataset.segGroup) {
        this.stepSegmentedGroup(target, 1);
      } else if (target instanceof HTMLInputElement && target.type === 'range') {
        const min = parseFloat(target.min);
        const max = parseFloat(target.max);
        const step = parseFloat(target.step) || 0.05;
        const cur = parseFloat(target.value);
        const next = stepSliderValue(cur, 1, min, max, step);
        if (next !== cur) {
          target.value = String(next);
          target.dispatchEvent(new Event('input', { bubbles: true }));
          this.callbacks.beep?.();
        }
      } else if (target instanceof HTMLButtonElement) {
        const wasTabBtn = Boolean(target.dataset.tab);
        target.click();
        if (wasTabBtn) {
          const panelItems = this.getPanelItems();
          if (panelItems.length > 0) {
            this.gpZone = 'panel';
            this.gpPanelIdx = 0;
            this.syncGamepadFocus(true);
          }
        } else if (this.visible) {
          this.syncGamepadFocus(false);
        }
      }
    }
  }

  private getRailItems(): HTMLElement[] {
    const rail = this.root.querySelector('.pause-rail');
    if (!rail) return [];
    return [...rail.querySelectorAll<HTMLElement>('button')].filter(
      (el) => !el.hasAttribute('disabled') && el.offsetParent !== null,
    );
  }

  private getPanelItems(): HTMLElement[] {
    const out: HTMLElement[] = [];
    const nodes = this.panel.querySelectorAll<HTMLElement>(
      '.pause-hw-banner button, [data-seg-group], input[type="range"], button.switch, .pause-row button[data-action]',
    );
    nodes.forEach((el) => {
      if (!el.hasAttribute('disabled')) out.push(el);
    });
    return out;
  }

  private focusActiveTabInRail() {
    const railItems = this.getRailItems();
    const tabIdx = railItems.findIndex((el) => el.dataset.tab === this.tab);
    if (tabIdx >= 0) this.gpRailIdx = tabIdx;
  }

  private getCurrentFocusTarget(): HTMLElement | null {
    if (this.gpZone === 'rail') {
      const items = this.getRailItems();
      if (items.length === 0) return null;
      this.gpRailIdx = Math.max(0, Math.min(items.length - 1, this.gpRailIdx));
      return items[this.gpRailIdx];
    }
    const items = this.getPanelItems();
    if (items.length === 0) {
      this.gpZone = 'rail';
      return this.getCurrentFocusTarget();
    }
    this.gpPanelIdx = Math.max(0, Math.min(items.length - 1, this.gpPanelIdx));
    return items[this.gpPanelIdx];
  }

  private clearGamepadFocus() {
    if (this.gpFocusEl) {
      this.gpFocusEl.classList.remove('gp-focus');
      this.gpFocusEl = null;
    }
    this.root.querySelectorAll('.gp-focus').forEach((el) => el.classList.remove('gp-focus'));
  }

  private syncGamepadFocus(scrollIntoView: boolean) {
    this.clearGamepadFocus();
    if (!this.gpActive || !this.visible) return;
    const target = this.getCurrentFocusTarget();
    if (!target) return;
    const highlightEl =
      target instanceof HTMLInputElement && target.type === 'range'
        ? target.closest<HTMLElement>('.pause-row') ?? target
        : target.dataset.segGroup
          ? target.closest<HTMLElement>('.pause-row') ?? target
          : target;
    highlightEl.classList.add('gp-focus');
    this.gpFocusEl = highlightEl;
    if (scrollIntoView) {
      highlightEl.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    }
  }

  private stepSegmentedGroup(group: HTMLElement, delta: -1 | 1) {
    const btns = [...group.querySelectorAll<HTMLButtonElement>('[data-seg]')];
    if (btns.length === 0) return;
    const curIdx = btns.findIndex((b) => b.classList.contains('active'));
    const nextIdx = stepFocusIndex(curIdx < 0 ? 0 : curIdx, delta, btns.length, true);
    btns[nextIdx]?.click();
  }

  private renderGamepadBar() {
    if (!this.gpConnected) {
      this.gpBarEl.classList.remove('show');
      this.gpBarEl.innerHTML = '';
      return;
    }
    const g = getGamepadGlyphs(this.gpFamily);
    this.gpBarEl.classList.add('show');
    this.gpBarEl.innerHTML = `
      <span><kbd>D-Pad / Stick</kbd> Naviga</span>
      <span><kbd>${g.confirm}</kbd> Conferma</span>
      <span><kbd>${g.lb}</kbd><kbd>${g.rb}</kbd> Schede</span>
      <span><kbd>${g.back}</kbd> Riprendi</span>
    `;
  }

  // ————— internals —————

  private renderStats() {
    this.statsCashEl.textContent = '€' + (this.runStats.cash ?? 0).toLocaleString('it-IT');
    this.statsWantedEl.textContent = `${this.runStats.wanted} / 6 stelle`;
    this.statsWantedEl.classList.toggle('alert', this.runStats.wanted > 0);
    this.statsCameraEl.textContent = CAMERA_LABELS[this.settings.cameraMode];
  }

  private onClick(e: MouseEvent) {
    const segBtn = (e.target as HTMLElement).closest('[data-seg]') as HTMLElement | null;
    if (segBtn) {
      const group = segBtn.closest('[data-seg-group]') as HTMLElement | null;
      const key = group?.dataset.segGroup as
        | 'graphicsProfile'
        | 'aaMode'
        | 'shadowQuality'
        | 'aoQuality'
        | 'reflectionsQuality'
        | 'cameraMode'
        | 'touchControls'
        | 'touchSteerMode'
        | 'envTimePreset'
        | 'envWeatherPreset'
        | 'envSeaPreset'
        | undefined;
      if (!key) return;
      this.callbacks.beep?.();
      const val = segBtn.dataset.seg!;
      if (key === 'graphicsProfile') {
        const profile = val as GraphicsProfileMode;
        applyGraphicsProfileDefaults(this.settings, profile, this.hardwareProfile);
        this.renderPanel();
        this.callbacks.onChange({ ...this.settings });
        return;
      } else if (key === 'aaMode') {
        this.settings.aaMode = val as AntiAliasingMode;
        markGraphicsCustomized(this.settings);
        this.renderPanel();
        this.callbacks.onChange({ ...this.settings });
        return;
      } else if (key === 'shadowQuality') {
        this.settings.shadowQuality = val as ShadowQualityMode;
        markGraphicsCustomized(this.settings);
        this.renderPanel();
        this.callbacks.onChange({ ...this.settings });
        return;
      } else if (key === 'aoQuality') {
        this.settings.aoQuality = val as AoQualityMode;
        markGraphicsCustomized(this.settings);
        this.renderPanel();
        this.callbacks.onChange({ ...this.settings });
        return;
      } else if (key === 'reflectionsQuality') {
        this.settings.reflectionsQuality = val as ReflectionsQualityMode;
        markGraphicsCustomized(this.settings);
        this.renderPanel();
        this.callbacks.onChange({ ...this.settings });
        return;
      } else if (key === 'touchControls') this.settings.touchControls = val as GameSettings['touchControls'];
      else if (key === 'touchSteerMode') this.settings.touchSteerMode = val as GameSettings['touchSteerMode'];
      else if (key === 'cameraMode') {
        this.settings.cameraMode = val as GameSettings['cameraMode'];
        this.runStats.cameraMode = this.settings.cameraMode;
        this.renderStats();
      } else if (key === 'envTimePreset' || key === 'envWeatherPreset' || key === 'envSeaPreset') {
        // When exiting full live-sync for the first time, keep the other two channels on 'live' instead of reviving stale overrides
        if (this.settings.envSyncLive && val !== 'live') {
          this.settings.envSyncLive = false;
          this.settings.envTimePreset = 'live';
          this.settings.envWeatherPreset = 'live';
          this.settings.envSeaPreset = 'live';
        }
        if (key === 'envTimePreset') this.settings.envTimePreset = val as EnvTimePreset;
        else if (key === 'envWeatherPreset') this.settings.envWeatherPreset = val as EnvWeatherPreset;
        else this.settings.envSeaPreset = val as EnvSeaPreset;

        const allLive =
          this.settings.envTimePreset === 'live' &&
          this.settings.envWeatherPreset === 'live' &&
          this.settings.envSeaPreset === 'live';
        this.settings.envSyncLive = allLive;

        const liveBtn = this.panel.querySelector('[data-bind="envSyncLive"]') as HTMLButtonElement | null;
        if (liveBtn) this.paintSwitch(liveBtn, this.settings.envSyncLive);
        this.panel.querySelectorAll<HTMLElement>('[data-seg-group]').forEach((g) => this.paintSegments(g));
        this.callbacks.onChange({ ...this.settings });
        return;
      }
      if (group) this.paintSegments(group);
      this.callbacks.onChange({ ...this.settings });
      return;
    }

    const target = (e.target as HTMLElement).closest('[data-action],[data-tab],[data-bind]') as HTMLElement | null;
    if (!target) return;
    this.callbacks.beep?.();

    if (target.dataset.action === 'resume') return this.callbacks.onResume();
    if (target.dataset.action === 'restart') return this.callbacks.onRestart();
    if (target.dataset.action === 'open-map') {
      this.callbacks.onOpenMap?.();
      return;
    }
    if (target.dataset.action === 'toggle-fullscreen') {
      this.callbacks.onToggleFullscreen?.();
      return;
    }
    if (target.dataset.action === 'refresh-env') {
      this.callbacks.onRefreshEnv?.();
      return;
    }
    if (target.dataset.action === 'rerun-hw-probe') {
      this.callbacks.onRerunHardwareCheck?.();
      return;
    }
    if (target.dataset.action === 'reset-settings') {
      if (this.resetArmed) {
        this.resetArmed = false;
        this.callbacks.onResetSettings();
      } else {
        this.resetArmed = true;
        target.textContent = 'Clicca ancora per confermare';
        if (this.resetTimer) clearTimeout(this.resetTimer);
        this.resetTimer = setTimeout(() => {
          this.resetTimer = null;
          this.resetArmed = false;
          const b = this.root.querySelector('[data-action="reset-settings"]');
          if (b) b.textContent = 'Ripristina predefinite';
        }, 2600);
      }
      return;
    }
    if (target.dataset.tab) {
      this.tab = target.dataset.tab as Tab;
      this.renderTabs();
      this.renderPanel();
      return;
    }
    if (target.dataset.bind) {
      const key = target.dataset.bind as
        | 'fullscreen'
        | 'bloom'
        | 'foliageWind'
        | 'adaptiveFps'
        | 'screenShake'
        | 'hudHints'
        | 'damageFlash'
        | 'gamepadVibration'
        | 'envSyncLive';
      this.settings[key] = !this.settings[key];
      if (key === 'bloom' || key === 'foliageWind' || key === 'adaptiveFps') {
        markGraphicsCustomized(this.settings);
        this.renderPanel();
        this.callbacks.onChange({ ...this.settings });
        return;
      }
      if (key === 'envSyncLive' && this.settings.envSyncLive) {
        this.settings.envTimePreset = 'live';
        this.settings.envWeatherPreset = 'live';
        this.settings.envSeaPreset = 'live';
        this.callbacks.onChange({ ...this.settings });
        this.renderPanel();
        return;
      }
      this.paintSwitch(target as HTMLButtonElement, this.settings[key]);
      this.callbacks.onChange({ ...this.settings });
    }
  }

  private onInput(e: Event) {
    const el = e.target as HTMLElement;
    if (el instanceof HTMLInputElement && el.type === 'range' && el.dataset.bind) {
      const key = el.dataset.bind as
        | 'masterVolume'
        | 'sfxVolume'
        | 'mouseSensitivity'
        | 'resolutionScale'
        | 'drawDistance'
        | 'populationScale';
      const v = parseFloat(el.value);
      this.settings[key] = v;
      if (key === 'resolutionScale' || key === 'drawDistance' || key === 'populationScale') {
        markGraphicsCustomized(this.settings);
        const profileGroup = this.panel.querySelector<HTMLElement>('[data-seg-group="graphicsProfile"]');
        if (profileGroup) this.paintSegments(profileGroup);
      }
      this.paintRangeValue(el);
      this.callbacks.onChange({ ...this.settings });
    }
  }

  private onChangeEvent(e: Event) {
    const el = e.target as HTMLElement;
    if (el instanceof HTMLInputElement && el.type === 'range' && el.dataset.bind) this.paintRangeValue(el);
  }

  private onKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' || e.key === 'Enter') return;
    if (/^[1-5]$/.test(e.key)) {
      const idx = parseInt(e.key, 10) - 1;
      const t = TABS[idx];
      if (t) {
        e.preventDefault();
        this.tab = t.id;
        this.renderTabs();
        this.renderPanel();
      }
    }
  }

  // ————— rendering —————

  private renderTabs() {
    this.root.querySelectorAll<HTMLButtonElement>('.pause-tab').forEach((btn) => {
      const active = btn.dataset.tab === this.tab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
      btn.setAttribute('tabindex', active ? '0' : '-1');
    });
  }

  private itemRow(label: string, controlHtml: string, hint?: string) {
    return `
      <div class="pause-row">
        <div class="pause-row-head">
          <div class="pause-row-label">${label}${hint ? `<span class="pause-row-hint">${hint}</span>` : ''}</div>
          ${controlHtml}
        </div>
      </div>`;
  }

  private toggleHtml(bind: string, label: string, hint?: string) {
    const on = this.settings[bind as keyof GameSettings] as boolean;
    return this.itemRow(
      label,
      `<button type="button" class="switch ${on ? 'on' : ''}" role="switch" aria-checked="${on}" data-bind="${bind}" aria-label="${label}">
        <span class="switch-knob"></span>
      </button>`,
      hint,
    );
  }

  private sliderHtml(bind: string, label: string, min: number, max: number, step: number, hint?: string) {
    const v = this.settings[bind as keyof GameSettings] as number;
    const pct = ((v - min) / (max - min)) * 100;
    return this.itemRow(
      label,
      `<div class="slider-wrap">
        <input type="range" min="${min}" max="${max}" step="${step}" value="${v}" data-bind="${bind}" style="--pct:${pct}%" aria-label="${label}" />
        <span class="slider-value" data-value-for="${bind}">${this.formatRange(bind, v)}</span>
      </div>`,
      hint,
    );
  }

  private formatRange(bind: string, v: number) {
    if (bind === 'mouseSensitivity') return '×' + v.toFixed(2);
    if (bind === 'resolutionScale') return Math.round(v * 100) + '%';
    if (bind === 'drawDistance') return Math.round(v) + ' m';
    if (bind === 'populationScale') return Math.round(v * 100) + '%';
    return Math.round(v * 100) + '%';
  }

  private renderPanel() {
    const s = this.settings;
    let html = '';

    if (this.tab === 'game') {
      html = `
        <div class="pause-section-title">Gioco &amp; Visuale</div>
        <p class="pause-note">Personalizza la telecamera, la sensibilità e i feedback. Per aprire la mappa a tutto schermo e teletrasportarti in città premi <strong>M</strong> (o <strong>Select</strong> su gamepad) oppure usa <strong>Mappa di Catania</strong> a sinistra.</p>

        <div class="pause-group-label">Visuale &amp; Controllo</div>
        <div class="pause-row">
          <div class="pause-row-head">
            <div class="pause-row-label">Modalità visuale<span class="pause-row-hint">A piedi e alla guida · scorciatoia tasto V (1ª / 3ª persona)</span></div>
            <div class="seg-group" data-seg-group="cameraMode" role="radiogroup" aria-label="Modalità visuale">
              ${([['top', "Dall'alto"], ['third', '3ª Persona'], ['first', '1ª Persona']] as const)
                .map(([v, label]) => `<button type="button" class="seg-btn ${s.cameraMode === v ? 'active' : ''}" data-seg="${v}" role="radio" aria-checked="${s.cameraMode === v}">${label}</button>`)
                .join('')}
            </div>
          </div>
        </div>
        ${this.sliderHtml('mouseSensitivity', 'Sensibilità visuale', 0.4, 2.0, 0.05, 'Velocità di rotazione con mouse, touch o stick destro')}
        <div class="pause-row">
          <div class="pause-row-head">
            <div class="pause-row-label">Controlli touch<span class="pause-row-hint">Joystick, pedali guida e comandi FIFA su smartphone e tablet</span></div>
            <div class="seg-group" data-seg-group="touchControls" role="radiogroup" aria-label="Controlli touch">
              ${(['auto', 'on', 'off'] as const)
                .map((m) => `<button type="button" class="seg-btn ${s.touchControls === m ? 'active' : ''}" data-seg="${m}" role="radio" aria-checked="${s.touchControls === m}">${TOUCH_LABELS[m]}</button>`)
                .join('')}
            </div>
          </div>
        </div>
        <div class="pause-row">
          <div class="pause-row-head">
            <div class="pause-row-label">Sterzo guida touch<span class="pause-row-hint">Scegli tra frecce Sinistra/Destra o stick analogico alla guida</span></div>
            <div class="seg-group" data-seg-group="touchSteerMode" role="radiogroup" aria-label="Sterzo guida touch">
              ${(['buttons', 'stick'] as const)
                .map((m) => `<button type="button" class="seg-btn ${s.touchSteerMode === m ? 'active' : ''}" data-seg="${m}" role="radio" aria-checked="${s.touchSteerMode === m}">${TOUCH_STEER_LABELS[m]}</button>`)
                .join('')}
            </div>
          </div>
        </div>

        <div class="pause-group-label">Feedback &amp; Interfaccia</div>
        ${this.toggleHtml('screenShake', 'Vibrazione telecamera', 'Scosse durante urti, spari ed esplosioni')}
        ${this.toggleHtml('damageFlash', 'Lampo danni', 'Alone rosso ai bordi quando subisci danni')}
        ${this.toggleHtml('gamepadVibration', 'Vibrazione controller', 'Feedback aptico per gamepad collegati')}
      `;
    } else if (this.tab === 'env') {
      const timeOpts: Array<[EnvTimePreset, string]> = [
        ['live', 'Reale'],
        ['dawn', 'Alba'],
        ['morning', 'Mattina'],
        ['afternoon', 'Pomeriggio'],
        ['sunset', 'Tramonto'],
        ['night', 'Notte'],
      ];
      const weatherOpts: Array<[EnvWeatherPreset, string]> = [
        ['live', 'Reale'],
        ['clear', 'Sereno'],
        ['overcast', 'Nuvoloso'],
        ['fog', 'Foschia'],
        ['rain', 'Pioggia'],
        ['storm', 'Temporale'],
      ];
      const seaOpts: Array<[EnvSeaPreset, string]> = [
        ['live', 'Reale'],
        ['calm', 'Calmo'],
        ['slight', 'Poco mosso'],
        ['moderate', 'Mosso'],
        ['very_rough', 'Agitato'],
      ];
      const normalizedTime = s.envTimePreset === 'day' ? 'morning' : s.envTimePreset;
      const effTime = s.envSyncLive ? 'live' : normalizedTime;
      const effWeather = s.envSyncLive ? 'live' : s.envWeatherPreset;
      const effSea = s.envSyncLive ? 'live' : s.envSeaPreset;
      html = `
        <div class="pause-section-title">Clima, Ora &amp; Mar Ionio</div>
        <p class="pause-note">Sincronizzato dal vivo con Catania (37.51°N, 15.08°E) oppure personalizzabile a piacere.</p>
        <div class="pause-env-grid" aria-label="Condizioni Catania">
          <div class="pause-env-cell"><span class="pause-env-k">Ora Catania</span><span class="pause-env-v gold" data-env="time">--:--</span></div>
          <div class="pause-env-cell"><span class="pause-env-k">Meteo · Vento</span><span class="pause-env-v" data-env="weather">--</span></div>
          <div class="pause-env-cell"><span class="pause-env-k">Fase Lunare</span><span class="pause-env-v" data-env="moon">--</span></div>
          <div class="pause-env-cell"><span class="pause-env-k">Mar Ionio</span><span class="pause-env-v sea" data-env="sea">--</span></div>
        </div>
        ${this.toggleHtml('envSyncLive', 'Sincronizza con Catania reale', 'Aggiorna automaticamente ora, meteo e onde dal vivo')}
        <div class="pause-row">
          <div class="pause-row-head">
            <div class="pause-row-label">Aggiornamento meteo<span class="pause-row-hint">Ricarica subito i dati reali per la costa ionica</span></div>
            <button type="button" class="pause-btn ghost" data-action="refresh-env">Aggiorna ora</button>
          </div>
        </div>
        <div class="pause-row">
          <div class="pause-row-head">
            <div class="pause-row-label">Ora del giorno<span class="pause-row-hint">Luce solare e illuminazione stradale</span></div>
            <div class="seg-group wrap" data-seg-group="envTimePreset" role="radiogroup" aria-label="Ora del giorno">
              ${timeOpts.map(([v, label]) => `<button type="button" class="seg-btn ${effTime === v ? 'active' : ''}" data-seg="${v}" role="radio" aria-checked="${effTime === v}">${label}</button>`).join('')}
            </div>
          </div>
        </div>
        <div class="pause-row">
          <div class="pause-row-head">
            <div class="pause-row-label">Condizioni meteo<span class="pause-row-hint">Cielo, pioggia e temporali</span></div>
            <div class="seg-group wrap" data-seg-group="envWeatherPreset" role="radiogroup" aria-label="Condizioni meteo">
              ${weatherOpts.map(([v, label]) => `<button type="button" class="seg-btn ${effWeather === v ? 'active' : ''}" data-seg="${v}" role="radio" aria-checked="${effWeather === v}">${label}</button>`).join('')}
            </div>
          </div>
        </div>
        <div class="pause-row">
          <div class="pause-row-head">
            <div class="pause-row-label">Stato del mare<span class="pause-row-hint">Onde sul Lungomare, Li Cuti e Porto</span></div>
            <div class="seg-group wrap" data-seg-group="envSeaPreset" role="radiogroup" aria-label="Stato del mare">
              ${seaOpts.map(([v, label]) => `<button type="button" class="seg-btn ${effSea === v ? 'active' : ''}" data-seg="${v}" role="radio" aria-checked="${effSea === v}">${label}</button>`).join('')}
            </div>
          </div>
        </div>
      `;
    } else if (this.tab === 'audio') {
      html = `
        <div class="pause-section-title">Audio</div>
        <p class="pause-note">Regola i livelli audio in tempo reale. Le sirene e i suoni ambientali seguono il volume effetti.</p>
        ${this.sliderHtml('masterVolume', 'Volume generale', 0, 1, 0.01, 'Livello sonoro complessivo')}
        ${this.sliderHtml('sfxVolume', 'Volume effetti', 0, 1, 0.01, 'Motori, sirene, spari e clic interfaccia')}
      `;
    } else if (this.tab === 'graphics') {
      const profileOpts: Array<[GraphicsProfileMode, string]> = [
        ['auto', 'Auto'],
        ['performance', 'Performance'],
        ['medio', 'Medio'],
        ['alto', 'Alto'],
        ['ultra', 'Ultra'],
        ['custom', 'Personalizzato'],
      ];
      const aaOpts: Array<[AntiAliasingMode, string]> = [
        ['off', 'Off'],
        ['msaa2', 'MSAA 2×'],
        ['msaa4', 'MSAA 4×'],
        ['smaa', 'SMAA'],
      ];
      const shadowOpts: Array<[ShadowQualityMode, string]> = [
        ['off', 'Off'],
        ['low', 'Base'],
        ['medium', 'CSM 2×'],
        ['ultra', 'CSM 3×'],
      ];
      const aoOpts: Array<[AoQualityMode, string]> = [
        ['off', 'Off'],
        ['low', 'Media'],
        ['high', 'Alta'],
      ];
      const reflOpts: Array<[ReflectionsQualityMode, string]> = [
        ['off', 'Off'],
        ['static', 'Statici'],
        ['dynamic', 'Dinamici'],
      ];
      const hw = this.hardwareProfile;
      const hwTitle = hw ? hw.summaryLabelIt : 'WebGL2 Hardware · Rilevamento automatico attivo';
      const hwMeta = hw
        ? `CPU ${hw.hardwareConcurrency} thread · Max Texture ${hw.maxTextureSize}px · MSAA fino a ${hw.maxSamples}×`
        : 'Premi Riesegui test per ricalibrare i parametri sulla tua GPU';

      html = `
        <div class="pause-section-title">Grafica &amp; Accelerazione WebGL2</div>
        <p class="pause-note">Personalizza ogni parametro grafico dal vivo senza riavviare la partita, oppure usa la calibrazione automatica hardware.</p>

        <div class="pause-hw-banner" data-testid="pause-hw-banner">
          <div class="pause-hw-info">
            <div class="pause-hw-title">${hwTitle}</div>
            <div class="pause-hw-meta">${hwMeta}</div>
          </div>
          <button type="button" class="pause-btn ghost" data-action="rerun-hw-probe">Riesegui test hardware</button>
        </div>

        <div class="pause-row">
          <div class="pause-row-head">
            <div class="pause-row-label">Profilo grafico<span class="pause-row-hint">Auto usa il check pre-avvio; ogni modifica passa a Personalizzato</span></div>
            <div class="seg-group wrap" data-seg-group="graphicsProfile" role="radiogroup" aria-label="Profilo grafico">
              ${profileOpts
                .map(([v, label]) => `<button type="button" class="seg-btn ${s.graphicsProfile === v ? 'active' : ''}" data-seg="${v}" role="radio" aria-checked="${s.graphicsProfile === v}">${label}</button>`)
                .join('')}
            </div>
          </div>
        </div>

        ${this.sliderHtml('resolutionScale', 'Scala di risoluzione (DPR)', 0.5, 2.0, 0.05, 'Nitidezza di rendering nativa GPU (100% = 1× DPR)')}

        <div class="pause-row">
          <div class="pause-row-head">
            <div class="pause-row-label">Anti-Aliasing<span class="pause-row-hint">MSAA 2×/4× usa accelerazione hardware WebGL2; SMAA post-FX</span></div>
            <div class="seg-group wrap" data-seg-group="aaMode" role="radiogroup" aria-label="Anti-Aliasing">
              ${aaOpts
                .map(([v, label]) => `<button type="button" class="seg-btn ${s.aaMode === v ? 'active' : ''}" data-seg="${v}" role="radio" aria-checked="${s.aaMode === v}">${label}</button>`)
                .join('')}
            </div>
          </div>
        </div>

        <div class="pause-row">
          <div class="pause-row-head">
            <div class="pause-row-label">Ombre dinamiche<span class="pause-row-hint">Ombre solari Base o Cascaded Shadow Maps (2× / 3×)</span></div>
            <div class="seg-group wrap" data-seg-group="shadowQuality" role="radiogroup" aria-label="Ombre dinamiche">
              ${shadowOpts
                .map(([v, label]) => `<button type="button" class="seg-btn ${s.shadowQuality === v ? 'active' : ''}" data-seg="${v}" role="radio" aria-checked="${s.shadowQuality === v}">${label}</button>`)
                .join('')}
            </div>
          </div>
        </div>

        ${this.sliderHtml('drawDistance', 'Distanza visiva & Chunk OSM', 180, 560, 20, 'Raggio di caricamento edifici, strade e orizzonte')}

        <div class="pause-row">
          <div class="pause-row-head">
            <div class="pause-row-label">Occlusione Ambientale (GTAO)<span class="pause-row-hint">Ombreggiatura morbida di contatto su edifici e marciapiedi</span></div>
            <div class="seg-group" data-seg-group="aoQuality" role="radiogroup" aria-label="Occlusione Ambientale">
              ${aoOpts
                .map(([v, label]) => `<button type="button" class="seg-btn ${s.aoQuality === v ? 'active' : ''}" data-seg="${v}" role="radio" aria-checked="${s.aoQuality === v}">${label}</button>`)
                .join('')}
            </div>
          </div>
        </div>

        <div class="pause-row">
          <div class="pause-row-head">
            <div class="pause-row-label">Riflessi &amp; IBL cielo<span class="pause-row-hint">Illuminazione ambientale PMREM e riflessi su asfalto bagnato</span></div>
            <div class="seg-group" data-seg-group="reflectionsQuality" role="radiogroup" aria-label="Riflessi e IBL cielo">
              ${reflOpts
                .map(([v, label]) => `<button type="button" class="seg-btn ${s.reflectionsQuality === v ? 'active' : ''}" data-seg="${v}" role="radio" aria-checked="${s.reflectionsQuality === v}">${label}</button>`)
                .join('')}
            </div>
          </div>
        </div>

        ${this.sliderHtml('populationScale', 'Densità traffico & pedoni', 0.5, 1.25, 0.05, 'Moltiplicatore su auto e passanti in tutte le fasce orarie')}
        ${this.toggleHtml('bloom', 'Bloom luminoso HDR', 'Bagliore selettivo su lampioni, fari, sirene e fiamme')}
        ${this.toggleHtml('foliageWind', 'Vento vegetazione GPU', 'Animazione foglie su alberi e palme via vertex shader')}
        ${this.toggleHtml('adaptiveFps', 'Scala dinamica FPS (Auto-DPR)', 'Riduce leggermente il DPR nei momenti pesanti per mantenere fluidità')}
        ${this.toggleHtml('fullscreen', 'Schermo intero', 'Attiva modalità a tutto schermo (anche tasto F11)')}
      `;
    } else {
      html = `
        <div class="pause-section-title">Comandi &amp; Ripristino</div>
        <p class="pause-note">Supporto completo per Tastiera/Mouse, Gamepad e Touch.</p>
        <div class="pause-row">
          <div class="pause-row-head">
            <div class="pause-row-label">Ripristina impostazioni<span class="pause-row-hint">Riporta tutte le preferenze ai valori predefiniti</span></div>
            <div class="slider-wrap reset">
              <button type="button" class="pause-btn ghost" data-action="reset-settings">Ripristina predefinite</button>
            </div>
          </div>
        </div>
        <div class="pause-cheat-title">Tastiera e Mouse</div>
        <dl class="pause-cheat">
          <div><dt>Muovi / Guida</dt><dd>W A S D / Frecce</dd></div>
          <div><dt>Spara / Mira (Zoom)</dt><dd>Clic SX / DX</dd></div>
          <div><dt>Salta / Freno a mano</dt><dd>Spazio</dd></div>
          <div><dt>Accovacciati (Riparo)</dt><dd>Ctrl / C</dd></div>
          <div><dt>Cambio arma (MA5 / M6)</dt><dd>Q / Rotella / 1-2</dd></div>
          <div><dt>Visuale 1ª / 3ª persona</dt><dd>V</dd></div>
          <div><dt>Mappa a tutto schermo</dt><dd>M</dd></div>
          <div><dt>Corri / Sali-Scendi auto</dt><dd>Shift / E</dd></div>
          <div><dt>Ricarica / Pausa</dt><dd>R / Esc</dd></div>
        </dl>
        <div class="pause-cheat-title">Gamepad / Controller</div>
        <dl class="pause-cheat">
          <div><dt>Muovi / Sterza</dt><dd>Stick SX / D-Pad</dd></div>
          <div><dt>Ruota visuale</dt><dd>Stick DX</dd></div>
          <div><dt>Spara / Gas</dt><dd>RT / R2</dd></div>
          <div><dt>Mira / Freno-Retro</dt><dd>LT / L2</dd></div>
          <div><dt>Sali / Scendi veicolo</dt><dd>Y (△)</dd></div>
          <div><dt>Mappa a tutto schermo</dt><dd>Select / View / Share</dd></div>
          <div><dt>Visuale 1ª / 3ª persona</dt><dd>R3</dd></div>
          <div><dt>Pausa</dt><dd>Start / Options</dd></div>
          <div><dt>Menu &amp; Impostazioni</dt><dd>D-Pad/Stick · A Conferma · B Indietro · LB/RB Schede</dd></div>
          <div><dt>Mappa (Gamepad)</dt><dd>Stick Muovi · RT/LT Zoom · LB/RB Categorie · X Lista</dd></div>
        </dl>
        <div class="pause-cheat-title">Controlli Touch</div>
        <dl class="pause-cheat">
          <div><dt>Mappa completa</dt><dd>Tocca la minimappa in alto a SX</dd></div>
          <div><dt>Guida — Sterzo</dt><dd>Frecce SX/DX o Stick (Impostazioni)</dd></div>
          <div><dt>Guida — Gas / Nitro</dt><dd>Pedale Gas + tasto Nitro (NOS)</dd></div>
          <div><dt>Guida — Freno / Drift / Scendi</dt><dd>Pedale Freno, Drift e Scendi separati</dd></div>
          <div><dt>FIFA — Movimento</dt><dd>Stick analogico sinistro</dd></div>
          <div><dt>FIFA — Tira / Scivolata</dt><dd>Tieni premuto per caricare, rilascia</dd></div>
          <div><dt>FIFA — Passa / Lancio / Scatto</dt><dd>Tasti rapidi a destra</dd></div>
        </dl>
      `;
    }

    this.panel.innerHTML = html;
    this.panel.querySelectorAll<HTMLElement>('[data-value-for]').forEach((el) => {
      const bind = el.dataset.valueFor!;
      el.textContent = this.formatRange(bind, this.settings[bind as keyof GameSettings] as number);
    });
    if (this.tab === 'env') {
      this.paintEnvSummary();
    }
    if (this.gpActive && this.gpZone === 'panel') {
      this.syncGamepadFocus(false);
    }
  }

  private paintEnvSummary() {
    if (!this.envSummary) return;
    const a = this.envSummary.astronomy;
    const w = this.envSummary.weather;
    const set = (k: string, txt: string) => {
      const el = this.panel.querySelector<HTMLElement>(`[data-env="${k}"]`);
      if (el) el.textContent = txt;
    };
    set('time', `${a.local.timeStr} · ${a.phaseLabelIt} (${a.local.dateStr})`);
    set('weather', `${Math.round(w.temperatureC)}°C · ${w.weatherLabelIt} · ${Math.round(w.windSpeedKmh)} km/h`);
    set('moon', `${a.moon.nameIt} (${Math.round(a.moon.illumination * 100)}%)`);
    set('sea', `${w.seaLabelIt} · onde ${w.waveHeightM.toFixed(1)} m (${w.wavePeriodS.toFixed(1)}s)`);
  }

  private paintSwitch(el: HTMLButtonElement, on: boolean) {
    el.classList.toggle('on', on);
    el.setAttribute('aria-checked', String(on));
  }

  private paintSegments(container: HTMLElement) {
    const key = container.dataset.segGroup as
      | 'graphicsProfile'
      | 'aaMode'
      | 'shadowQuality'
      | 'aoQuality'
      | 'reflectionsQuality'
      | 'cameraMode'
      | 'touchControls'
      | 'touchSteerMode'
      | 'envTimePreset'
      | 'envWeatherPreset'
      | 'envSeaPreset';
    const rawVal =
      key === 'envTimePreset' && this.settings.envTimePreset === 'day'
        ? 'morning'
        : String(this.settings[key]);
    const current =
      this.settings.envSyncLive && (key === 'envTimePreset' || key === 'envWeatherPreset' || key === 'envSeaPreset')
        ? 'live'
        : rawVal;
    container.querySelectorAll<HTMLButtonElement>('[data-seg]').forEach((b) => {
      const active = b.dataset.seg === current;
      b.classList.toggle('active', active);
      b.setAttribute('aria-checked', String(active));
    });
  }

  private resetTimer: ReturnType<typeof setTimeout> | null = null;

  dispose() {
    if (this.resetTimer) {
      clearTimeout(this.resetTimer);
      this.resetTimer = null;
    }
    this.root.remove();
  }

  private paintRangeValue(el: HTMLInputElement) {
    const bind = el.dataset.bind;
    const v = parseFloat(el.value);
    const pct = ((v - parseFloat(el.min)) / (parseFloat(el.max) - parseFloat(el.min))) * 100;
    el.style.setProperty('--pct', pct + '%');
    const label = this.panel.querySelector(`[data-value-for="${bind}"]`);
    if (label) label.textContent = this.formatRange(bind!, v);
  }
}
