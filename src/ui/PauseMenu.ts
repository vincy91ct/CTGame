/** Pause menu + settings — DOM-based, flat/vector style (GTA2-inspired) */
import type { GameSettings } from '../game/Settings';

type Tab = 'game' | 'audio' | 'graphics' | 'system';

const TABS: { id: Tab; label: string }[] = [
  { id: 'game', label: 'Game' },
  { id: 'audio', label: 'Audio' },
  { id: 'graphics', label: 'Graphics' },
  { id: 'system', label: 'System' },
];

export interface PauseMenuCallbacks {
  onResume(): void;
  onRestart(): void;
  onResetSettings(): void;
  /** fired on every settings mutation (live, unsaved) — Game saves + applies */
  onChange(s: GameSettings): void;
  beep?(): void;
}

export class PauseMenu {
  private root: HTMLDivElement;
  private settings: GameSettings;
  private tab: Tab = 'game';
  private callbacks: PauseMenuCallbacks;
  private panel: HTMLDivElement;
  private resetArmed = false;

  constructor(container: HTMLElement, settings: GameSettings, callbacks: PauseMenuCallbacks) {
    this.settings = settings;
    this.callbacks = callbacks;

    this.root = document.createElement('div');
    this.root.id = 'pauseMenu';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', 'Pause menu — settings');
    this.root.innerHTML = `
      <div class="pause-scrim" data-action="resume"></div>
      <div class="pause-card" role="document">
        <header class="pause-head">
          <div class="pause-brand">
            <span class="pause-logo">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1.4"/><rect x="14" y="4" width="4" height="16" rx="1.4"/></svg>
            </span>
            <div class="pause-titles">
              <div class="pause-title">PAUSED</div>
              <div class="pause-subtitle">Catania Arcade Night · settings</div>
            </div>
          </div>
          <div class="pause-esc"><span class="key">ESC</span> RESUME</div>
        </header>
        <nav class="pause-tabs" role="tablist" aria-label="Settings sections"></nav>
        <div class="pause-panel" role="tabpanel"></div>
        <footer class="pause-foot">
          <button type="button" class="pause-btn primary" data-action="resume">Resume</button>
          <button type="button" class="pause-btn danger" data-action="restart">Restart Run</button>
          <span class="pause-foot-note">Settings save automatically</span>
        </footer>
      </div>
    `;
    container.appendChild(this.root);

    this.panel = this.root.querySelector('.pause-panel')!;
    const tabsEl = this.root.querySelector('.pause-tabs')!;
    for (const t of TABS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pause-tab';
      b.textContent = t.label;
      b.setAttribute('role', 'tab');
      b.dataset.tab = t.id;
      tabsEl.appendChild(b);
    }

    this.root.addEventListener('click', (e) => this.onClick(e));
    this.root.addEventListener('keydown', (e) => this.onKeydown(e));
    this.root.addEventListener('input', (e) => this.onInput(e));
    this.root.addEventListener('change', (e) => this.onChangeEvent(e));
    // small focus trap so keyboard users stay inside the card
    this.root.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const card = this.root.querySelector('.pause-card')!;
      const focusable = [...card.querySelectorAll<HTMLElement>('button, input, [tabindex]:not([tabindex="-1"])')]
        .filter((el) => !el.hasAttribute('disabled') && el.getAttribute('aria-disabled') !== 'true');
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (e.shiftKey && active === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
    });

    this.renderTabs();
    this.renderPanel();
  }

  /** replace the settings object (e.g. after a reset) and re-render */
  setSettings(s: GameSettings) {
    this.settings = s;
    this.resetArmed = false;
    this.renderPanel();
  }

  /** sync just the fullscreen switch (e.g. after F11 or the native toggle) */
  syncFullscreenSwitch(on: boolean) {
    this.settings.fullscreen = on;
    const el = this.root.querySelector('[data-bind="fullscreen"]') as HTMLButtonElement | null;
    if (el) this.paintSwitch(el, on);
  }

  show() {
    this.root.classList.add('show');
    this.renderPanel();
    const primary = this.root.querySelector<HTMLButtonElement>('.pause-btn.primary');
    primary?.focus();
  }

  hide() {
    this.root.classList.remove('show');
    (document.activeElement as HTMLElement | null)?.blur?.();
  }

  get visible() { return this.root.classList.contains('show'); }

  // ————— internals —————

  private onClick(e: MouseEvent) {
    // segmented groups (quality, camera mode) — resolve before the target guard
    const segBtn = (e.target as HTMLElement).closest('[data-seg]') as HTMLElement | null;
    if (segBtn) {
      const group = segBtn.closest('[data-seg-group]') as HTMLElement | null;
      const key = group?.dataset.segGroup as 'quality' | 'cameraMode' | undefined;
      if (!key) return;
      this.callbacks.beep?.();
      if (key === 'quality') this.settings.quality = segBtn.dataset.seg as GameSettings['quality'];
      else if (key === 'cameraMode') this.settings.cameraMode = segBtn.dataset.seg as GameSettings['cameraMode'];
      if (group) this.paintSegments(group);
      this.callbacks.onChange({ ...this.settings });
      return;
    }
    const target = (e.target as HTMLElement).closest('[data-action],[data-tab],[data-bind]') as HTMLElement | null;
    if (!target) return;
    this.callbacks.beep?.();

    if (target.dataset.action === 'resume') return this.callbacks.onResume();
    if (target.dataset.action === 'restart') return this.callbacks.onRestart();
    if (target.dataset.action === 'reset-settings') {
      if (this.resetArmed) {
        this.resetArmed = false;
        this.callbacks.onResetSettings();
      } else {
        this.resetArmed = true;
        target.textContent = 'Click again to confirm';
        setTimeout(() => {
          this.resetArmed = false;
          const b = this.root.querySelector('[data-action="reset-settings"]');
          if (b) b.textContent = 'Reset settings to defaults';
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
      // toggle switch
      const key = target.dataset.bind as 'fullscreen' | 'shadows' | 'ambientOcclusion' | 'screenShake' | 'hudHints' | 'damageFlash';
      this.settings[key] = !this.settings[key];
      this.paintSwitch(target as HTMLButtonElement, this.settings[key]);
      this.callbacks.onChange({ ...this.settings });
      return;
    }
  }

  private onInput(e: Event) {
    const el = e.target as HTMLElement;
    if (el instanceof HTMLInputElement && el.type === 'range' && el.dataset.bind) {
      const key = el.dataset.bind as 'masterVolume' | 'sfxVolume' | 'mouseSensitivity';
      const v = parseFloat(el.value);
      this.settings[key] = v;
      this.paintRangeValue(el);
      this.callbacks.onChange({ ...this.settings });
    }
  }

  private onChangeEvent(e: Event) {
    // range inputs committed by keyboard also fire change — re-sync labels (no-op for already-synced input events)
    const el = e.target as HTMLElement;
    if (el instanceof HTMLInputElement && el.type === 'range' && el.dataset.bind) this.paintRangeValue(el);
  }

  private onKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' || e.key === 'Enter') return; // let the Game loop handle Escape
    if (/^[1-4]$/.test(e.key)) {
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
    return this.itemRow(label, `
      <button type="button" class="switch ${on ? 'on' : ''}" role="switch" aria-checked="${on}" data-bind="${bind}" aria-label="${label}">
        <span class="switch-knob"></span>
      </button>`, hint);
  }

  private sliderHtml(bind: string, label: string, min: number, max: number, step: number, hint?: string) {
    const v = this.settings[bind as keyof GameSettings] as number;
    const pct = ((v - min) / (max - min)) * 100;
    return this.itemRow(label, `
      <div class="slider-wrap">
        <input type="range" min="${min}" max="${max}" step="${step}" value="${v}" data-bind="${bind}" style="--pct:${pct}%" aria-label="${label}" />
        <span class="slider-value" data-value-for="${bind}">${this.formatRange(bind, v)}</span>
      </div>`, hint);
  }

  private formatRange(bind: string, v: number) {
    if (bind === 'mouseSensitivity') return '×' + v.toFixed(2);
    return Math.round(v * 100) + '%';
  }

  private renderPanel() {
    const s = this.settings;
    let html = '';

    if (this.tab === 'game') {
      html = `
        <p class="pause-note">How the world feels while you play. Changes apply instantly and are saved.</p>
        <div class="pause-row">
          <div class="pause-row-head">
            <div class="pause-row-label">Camera<span class="pause-row-hint">GTA2 top-down or shooter framing (on foot — glide in and out) · key C</span></div>
            <div class="seg-group" data-seg-group="cameraMode" role="radiogroup" aria-label="Camera mode">
              ${([['top', 'Top-down'], ['third', 'Third-person'], ['first', 'First-person']] as const).map(([v, label]) => `<button type="button" class="seg-btn ${s.cameraMode === v ? 'active' : ''}" data-seg="${v}" role="radio" aria-checked="${s.cameraMode === v}">${label}</button>`).join('')}
            </div>
          </div>
        </div>
        ${this.sliderHtml('mouseSensitivity', 'Mouse sensitivity', 0.4, 2.0, 0.05, 'how strongly the camera leans toward your crosshair (top-down)')}
        ${this.toggleHtml('screenShake', 'Screen shake', 'camera impulses when you drive, hit things or take damage')}
        ${this.toggleHtml('hudHints', 'HUD hints', 'bottom-left hint bar showing controls')}
        ${this.toggleHtml('damageFlash', 'Damage flash', 'red vignette when you take a hit')}
      `;
    } else if (this.tab === 'audio') {
      html = `
        <p class="pause-note">Sound is synthesized live — no audio files. The police siren counts as SFX.</p>
        ${this.sliderHtml('masterVolume', 'Master volume', 0, 1, 0.01, 'overall output level')}
        ${this.sliderHtml('sfxVolume', 'SFX volume', 0, 1, 0.01, 'gunfire, impacts, siren, UI cues')}
      `;
    } else if (this.tab === 'graphics') {
      html = `
        <p class="pause-note">Graphics quality is picked for your machine. Everything applies live.</p>
        <div class="pause-row">
          <div class="pause-row-head">
            <div class="pause-row-label">Quality<span class="pause-row-hint">resolution, shadows and post-processing</span></div>
            <div class="seg-group" data-seg-group="quality" role="radiogroup" aria-label="Quality">
              ${(['low', 'medium', 'high'] as const).map(q => `<button type="button" class="seg-btn ${s.quality === q ? 'active' : ''}" data-seg="${q}" role="radio" aria-checked="${s.quality === q}">${q[0].toUpperCase() + q.slice(1)}</button>`).join('')}
            </div>
          </div>
        </div>
        ${this.toggleHtml('shadows', 'Shadows', 'directional sun shadows — the diorama feel')}
        ${this.toggleHtml('ambientOcclusion', 'Ambient occlusion', 'GTAO pass for soft contact shading')}
        ${this.toggleHtml('fullscreen', 'Fullscreen', 'borderless window — toggled with F11 as well')}
      `;
    } else {
      html = `
        <p class="pause-note">System — maintenance and the control cheat sheet.</p>
        <div class="pause-row">
          <div class="pause-row-head">
            <div class="pause-row-label">Reset settings<span class="pause-row-hint">restore the factory defaults</span></div>
            <div class="slider-wrap reset">
              <button type="button" class="pause-btn ghost" data-action="reset-settings">Reset settings to defaults</button>
            </div>
          </div>
        </div>
        <dl class="pause-cheat">
          <div><dt>Move</dt><dd>W A S D / arrows</dd></div>
          <div><dt>Aim</dt><dd>Mouse · click to shoot</dd></div>
          <div><dt>Sprint</dt><dd>Shift</dd></div>
          <div><dt>Enter / exit car</dt><dd>E / Enter</dd></div>
          <div><dt>Handbrake</dt><dd>Space</dd></div>
          <div><dt>Reload</dt><dd>R</dd></div>
          <div><dt>Pause</dt><dd>Esc or P</dd></div>
          <div><dt>Camera</dt><dd>C</dd></div>
        </dl>
        <p class="pause-credits">Catania Arcade Night · v0.1.0 — Vite · TypeScript · Three.js</p>
      `;
    }

    this.panel.innerHTML = html;
    this.panel.querySelectorAll<HTMLElement>('[data-value-for]').forEach((el) => {
      const bind = el.dataset.valueFor!;
      el.textContent = this.formatRange(bind, this.settings[bind as keyof GameSettings] as number);
    });
  }

  private paintSwitch(el: HTMLButtonElement, on: boolean) {
    el.classList.toggle('on', on);
    el.setAttribute('aria-checked', String(on));
  }

  private paintSegments(container: HTMLElement) {
    const key = container.dataset.segGroup as 'quality' | 'cameraMode';
    container.querySelectorAll<HTMLButtonElement>('[data-seg]').forEach((b) => {
      const active = b.dataset.seg === String(this.settings[key]);
      b.classList.toggle('active', active);
      b.setAttribute('aria-checked', String(active));
    });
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
