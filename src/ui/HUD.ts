import {
  CATANIA_Z,
  ETNEA_CORRIDOR_FRAME,
  etneaLocalToWorld,
  etneaWorldToLocal,
} from '../world/duomoEtneaLayout';
import { VILLA_BELLINI_LAYOUT } from '../world/sectors/villaBelliniLayout';
import { CORSO_ANGLE_RAD, CORSO_PLAZAS, corsoPoint } from '../world/corsoItaliaLayout';
import { LUNGOMARE_METRICS, lungomareLocalToWorld } from '../world/lungomare/lungomareLayout';
import { LANDMARK_BY_ID } from '../world/cataniaMasks';
import { getPolylineBounds, type StreetPolyline } from '../world/streetPolylines';

export interface MinimapStreetNS {
  x: number;
  w: number;
  name: string;
  spans?: [number, number][];
}

export interface MinimapStreetEW {
  z: number;
  w: number;
  name: string;
  xs?: [number, number][];
}

export interface MinimapStreetPolyline {
  name: string;
  width: number;
  points: [number, number][];
  major?: boolean;
}

export interface MinimapBlock {
  x: number;
  z: number;
  w: number;
  d: number;
  type: string;
  name: string;
}

export interface MinimapCityData {
  bounds: { xMin: number; xMax: number; zMin: number; zMax: number };
  blocks: MinimapBlock[];
  streetsNS: MinimapStreetNS[];
  streetsEW: MinimapStreetEW[];
  streetPolylines?: MinimapStreetPolyline[];
  landmarks: { name: string; x: number; z: number }[];
  forEachOsmRoadInAABB?: (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    visitor: (road: { c: string; w: number; pts: [number, number][] }) => void,
  ) => void;
}

export interface MinimapState {
  x: number;
  z: number;
  heading: number;
  camYaw: number;
  streetName: string;
  wantedLevel: number;
  police: { x: number; z: number }[];
  officers?: { x: number; z: number }[];
  ambulances?: { x: number; z: number }[];
  enemies?: { x: number; z: number; combat: boolean }[];
  objective: { x: number; z: number } | null;
}

const MINIMAP_MAJOR_ROAD_KEYS = [
  'Via Etnea',
  "Sant'Euplio",
  'Circonvallazione',
  'Corso Sicilia',
  'Corso Italia',
  'Dusmet',
  'Umberto',
  'Regina Margherita',
  'XX Settembre',
  'Lungomare',
  'Ruggero di Lauria',
  'Vittorio Veneto',
  'Caronda',
  'Passo Gravina',
  'Giuffrida',
  'Vittorio Emanuele',
  'Sangiuliano',
] as const;

function isMinimapMajorRoad(name: string): boolean {
  for (let i = 0; i < MINIMAP_MAJOR_ROAD_KEYS.length; i++) {
    if (name.includes(MINIMAP_MAJOR_ROAD_KEYS[i])) return true;
  }
  return false;
}

const MINIMAP_CORSO_PLAZAS = [
  CORSO_PLAZAS.trento,
  CORSO_PLAZAS.verga,
  CORSO_PLAZAS.europa,
] as const;

const MINIMAP_LANDMARK_IDS = [
  'castello_ursino',
  'teatro_massimo',
  'benedettini',
  'porta_garibaldi',
  'stazione_centrale',
  'le_ciminiere',
  'stadio_massimino',
  'ognina',
  'porto_catania',
] as const;

const MINIMAP_COAST_N = lungomareLocalToWorld(LUNGOMARE_METRICS.coastX, LUNGOMARE_METRICS.zNorthEnd - 400);
const MINIMAP_COAST_MID = lungomareLocalToWorld(LUNGOMARE_METRICS.coastX, 0);
const MINIMAP_COAST_S = lungomareLocalToWorld(LUNGOMARE_METRICS.coastX, LUNGOMARE_METRICS.zSouthEnd + 220);
const MINIMAP_CORSO_LABEL_PTS = [
  { pt: corsoPoint(320, 0), text: 'V.le XX Settembre', color: '#f2d98b' },
  { pt: corsoPoint(CORSO_PLAZAS.trento.sCenter, 0), text: 'P. Trento', color: '#ffe3a8' },
  { pt: corsoPoint(CORSO_PLAZAS.verga.sCenter, -20), text: 'P. Giovanni Verga', color: '#ffe3a8' },
  { pt: corsoPoint(1500, 0), text: 'Corso Italia', color: '#f2d98b' },
  { pt: corsoPoint(CORSO_PLAZAS.europa.sCenter, 0), text: 'Piazza Europa', color: '#ffe3a8' },
  { pt: lungomareLocalToWorld(LUNGOMARE_METRICS.roadX, 0), text: 'Lungomare', color: '#9cd4f5' },
] as const;

/** Flat / vector HUD (GTA2-inspired, modernized) */
export class HUD {
  private root: HTMLDivElement;
  private wantedPanelEl: HTMLDivElement;
  private wantedIcons: HTMLDivElement[] = [];
  private fullscreenBtnEl: HTMLButtonElement;
  private cashEl: HTMLDivElement;
  private cashMultEl: HTMLDivElement;
  private heartsEl: HTMLDivElement;
  private weaponAmmoEl: HTMLDivElement;
  private armorEl: HTMLDivElement;
  private promptEl: HTMLDivElement;
  private speedoEl: HTMLDivElement;
  private crosshairEl: HTMLDivElement;
  private carHealthEl: HTMLDivElement;
  private carHealthFill: HTMLDivElement;
  private minimapCanvas: HTMLCanvasElement;
  private minimapCtx: CanvasRenderingContext2D;
  private minimapNorthEl: HTMLDivElement;
  private minimapStreetEl: HTMLDivElement;
  private minimapRingEl: HTMLDivElement;
  private minimapData: MinimapCityData | null = null;
  private lastMinimapStreet = '';
  private minimapFrame = 0;
  private minimapRingRadius = 88;
  private lastNorthTransform = '';
  private lastRadarX = Number.NaN;
  private lastRadarZ = Number.NaN;
  private lastRadarYaw = Number.NaN;
  private lastRadarHeading = Number.NaN;
  private ammoReserveEl: HTMLSpanElement | null = null;
  private reloadPill: HTMLDivElement;
  private reloadFill: HTMLDivElement;
  private toastStackEl: HTMLDivElement;
  private damageFlashEl: HTMLDivElement;
  private gameOverEl: HTMLDivElement;
  private gameOverCashEl: HTMLSpanElement;
  private lockHintEl: HTMLDivElement;
  private speedEl: HTMLSpanElement;
  private armorPctEl: HTMLSpanElement;
  private vignetteEl: HTMLDivElement | null = null;
  private cashPopTimer: ReturnType<typeof setTimeout> | null = null;
  private multPopTimer: ReturnType<typeof setTimeout> | null = null;
  private lastHp = -1;
  private lastCash: number | null = null;
  private lastCashMult: number | null = null;
  private lastWantedLevel = -1;
  private lastSpeedVignette = -1;
  private lastWantedGlow = -1;
  private lastAmmo = -1;
  private lastReserve: number | undefined = -999;
  private lastReloadPct: number | null = -1;
  private lastLockHint: boolean | null = null;
  private lastRecoil = -1;
  private lastArmor = -1;
  private lastPrompt: string | null | undefined = undefined;
  private lastSpeed = -1;
  private lastSpeedShow: boolean | null = null;
  private lastCarHealth = -1;
  private lastCarHealthVis: boolean | null = null;
  private lastCrossX = -1;
  private lastCrossY = -1;
  private lastCrossVis: boolean | null = null;
  private lastCrossAim: boolean | null = null;
  private lastCrossTarget: boolean | null = null;
  private lastFullscreen: boolean | null = null;
  private restartHandler: (() => void) | null = null;
  private fullscreenHandler: (() => void) | null = null;

  constructor(container: HTMLElement) {
    this.root = document.createElement('div');
    this.root.id = 'hud';

    this.root.innerHTML = `
      <div class="hud-top">
        <div class="hud-top-left">
          <button
            type="button"
            id="fullscreenBtn"
            class="hud-fs-btn"
            data-hud-interactive="true"
            title="Schermo intero"
            aria-label="Attiva schermo intero"
            aria-pressed="false"
          >
            <svg class="fs-icon-enter" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>
            </svg>
            <svg class="fs-icon-exit" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M4 14h4v4M20 10h-4V6M14 20v-4h4M10 4v4H6"/>
            </svg>
          </button>
          <div class="wanted-panel" id="wantedPanel" aria-label="Livello ricercato">
            <div class="wanted-stars" id="wantedStars"></div>
          </div>
        </div>
        <div class="hud-top-right">
          <div class="stats-panel">
            <div class="stat-cash">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 17l-2 4M10 7l4-4 2 4M12 20A7 7 0 1 1 12 6a7 7 0 0 1 0 14z"/></svg>
              <span id="cash">€0</span>
              <span class="cash-mult" id="cashMult">x1</span>
            </div>
            <div class="stat-line">
              <span class="hearts" id="hearts"></span>
              <span class="weapon">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M20.7 3.1a2 2 0 0 0-2.5 0L11 8.9l-2.6-.5a1 1 0 0 0-.9.4l-2.6 5.5 2 .02c.5 0 .9-.2 1.1-.64l1.6-4h6.4l3.4-2.4a2 2 0 0 0 0-.8zm-9.9 9.6c-.3.9-.4 1.7-.3 2.5a3 3 0 0 0 5.8-1c-.05-.7-.1-1.4-.2-2.1h-5.3z"/></svg>
                <span id="ammo">12</span><span class="ammo-reserve" id="ammoReserve">/ 36</span>
              </span>
              <span class="armor" id="armor">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3z"/></svg>
                <span id="armorPct">0%</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      <div class="hud-bottom-left" id="hudBottomLeft">
        <div id="toastStack" class="toast-stack" aria-live="polite"></div>
        <div id="prompt" class="prompt"></div>
        <div id="lockHint" class="lock-hint">CLICCA PER AGGANCIARE IL MOUSE · ESC — PAUSA</div>
      </div>

      <div id="speedo" class="speedo"><span id="speed">0</span><span class="speedo-unit">km/h</span></div>
      <div id="carHealth" class="car-health"><div class="car-health-track"><div id="carHealthFill" class="car-health-fill"></div></div></div>
      <div id="minimapWrap" class="minimap-wrap">
        <div class="minimap-legend">
          <div id="minimapStreet" class="minimap-street">Piazza del Duomo</div>
          <div class="minimap-keys">
            <span class="minimap-key"><i class="minimap-swatch main"></i>Corso</span>
            <span class="minimap-key"><i class="minimap-swatch road"></i>Via</span>
            <span class="minimap-key"><i class="minimap-swatch park"></i>Parco</span>
          </div>
        </div>
        <div id="minimapRing" class="minimap-ring">
          <canvas id="minimapCanvas" width="352" height="352"></canvas>
          <div id="minimapNorth" class="minimap-north">N</div>
        </div>
      </div>
      <div id="crosshair" class="crosshair"></div>
      <div id="reload" class="reload-pill"><span>RICARICA</span><div class="reload-bar"><div id="reloadFill"></div></div></div>
      <div id="damageFlash" class="damage-flash"></div>
      <div id="gameOver" class="game-over">
        <div class="game-over-card">
          <div class="game-over-title">SEI STATO ELIMINATO</div>
          <div class="game-over-sub">La polizia ti ha fermato.</div>
          <div class="game-over-cash">DENARO FINALE&nbsp;&nbsp;<span id="gameOverCash">€0</span></div>
          <div class="game-over-hint"><span class="key">R</span> / <span class="key">A</span>&nbsp;&nbsp;RICOMINCIA</div>
          <button type="button" id="gameOverRestartBtn" class="game-over-btn">Ricomincia partita</button>
        </div>
      </div>
    `;

    container.appendChild(this.root);

    // wanted stars (frameless, top-left, visible only when wanted >= 1)
    const starsWrap = this.root.querySelector<HTMLDivElement>('#wantedStars')!;
    for (let i = 0; i < 6; i++) {
      const s = document.createElement('div');
      s.className = 'star';
      s.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M12 2l2.6 5.7 6.2.7-4.6 4.2 1.2 6.1L12 16.3 6.6 18.7l1.2-6.1-4.6-4.2 6.2-.7L12 2z"/></svg>`;
      starsWrap.appendChild(s);
      this.wantedIcons.push(s);
    }

    this.wantedPanelEl = this.root.querySelector('#wantedPanel')!;
    this.fullscreenBtnEl = this.root.querySelector('#fullscreenBtn')!;
    this.cashEl = this.root.querySelector('#cash')!;
    this.cashMultEl = this.root.querySelector('#cashMult')!;
    this.heartsEl = this.root.querySelector('#hearts')!;
    this.weaponAmmoEl = this.root.querySelector('#ammo')!;
    this.armorEl = this.root.querySelector('#armor')!;
    this.promptEl = this.root.querySelector('#prompt')!;
    this.speedoEl = this.root.querySelector('#speedo')!;
    this.carHealthEl = this.root.querySelector('#carHealth')!;
    this.carHealthFill = this.root.querySelector('#carHealthFill')!;
    this.minimapCanvas = this.root.querySelector('#minimapCanvas')!;
    this.minimapCtx = this.minimapCanvas.getContext('2d')!;
    this.minimapNorthEl = this.root.querySelector('#minimapNorth')!;
    this.minimapStreetEl = this.root.querySelector('#minimapStreet')!;
    this.minimapRingEl = this.root.querySelector('#minimapRing')!;
    this.syncMinimapRingRadius();
    window.addEventListener('resize', () => this.syncMinimapRingRadius(), { passive: true });
    this.crosshairEl = this.root.querySelector('#crosshair')!;
    this.ammoReserveEl = this.root.querySelector('#ammoReserve');
    this.reloadPill = this.root.querySelector('#reload')!;
    this.reloadFill = this.root.querySelector('#reloadFill')!;
    this.toastStackEl = this.root.querySelector('#toastStack')!;
    this.damageFlashEl = this.root.querySelector('#damageFlash')!;
    this.gameOverEl = this.root.querySelector('#gameOver')!;
    this.gameOverCashEl = this.root.querySelector('#gameOverCash')!;
    this.lockHintEl = this.root.querySelector('#lockHint')!;
    this.speedEl = this.speedoEl.querySelector('#speed')!;
    this.armorPctEl = this.armorEl.querySelector('#armorPct')!;
    this.vignetteEl =
      container.querySelector<HTMLDivElement>('.hud-vignette') ??
      document.querySelector<HTMLDivElement>('.hud-vignette');
    if (this.vignetteEl) {
      this.vignetteEl.style.setProperty('--speed-vignette', '0');
      this.vignetteEl.style.setProperty('--wanted-glow', '0');
      this.lastSpeedVignette = 0;
      this.lastWantedGlow = 0;
    }

    // Isolate fullscreen button clicks from canvas pointer-lock and weapon firing
    this.fullscreenBtnEl.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });
    this.fullscreenBtnEl.addEventListener('mousedown', (e) => {
      e.stopPropagation();
    });
    this.fullscreenBtnEl.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      this.fullscreenBtnEl.blur();
      this.fullscreenHandler?.();
    });

    const restartBtn = this.root.querySelector<HTMLButtonElement>('#gameOverRestartBtn');
    restartBtn?.addEventListener('click', () => this.restartHandler?.());

    this.setFullscreen(false);
    this.updateHearts(3);
  }

  private triggerPop(el: HTMLElement, timerKey: 'cashPopTimer' | 'multPopTimer') {
    const prevTimer = this[timerKey];
    if (prevTimer) clearTimeout(prevTimer);
    el.classList.add('pop');
    this[timerKey] = setTimeout(() => {
      el.classList.remove('pop');
      this[timerKey] = null;
    }, 180);
  }

  setGameOverRestartHandler(fn: () => void) {
    this.restartHandler = fn;
  }

  setFullscreenHandler(fn: () => void) {
    this.fullscreenHandler = fn;
  }

  setFullscreen(active: boolean) {
    if (active === this.lastFullscreen) return;
    this.lastFullscreen = active;
    this.fullscreenBtnEl.classList.toggle('is-fs', active);
    this.fullscreenBtnEl.setAttribute('aria-pressed', String(active));
    const label = active ? 'Esci da schermo intero' : 'Schermo intero';
    this.fullscreenBtnEl.title = label;
    this.fullscreenBtnEl.setAttribute('aria-label', label);
  }

  updateHearts(hp: number) {
    if (hp === this.lastHp) return;
    this.lastHp = hp;
    this.heartsEl.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const full = i < hp;
      const h = document.createElement('span');
      h.className = 'heart' + (full ? ' full' : '');
      h.innerHTML = `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M12 21s-7.2-4.6-9.8-9.2C.4 8.6 2.2 4.6 6 4.3c2-.1 3.7.9 4.6 2.4.9-1.5 2.6-2.5 4.6-2.4 3.8.3 5.6 4.3 3.8 7.5C17.2 16.4 12 21 12 21z"/></svg>`;
      this.heartsEl.appendChild(h);
    }
  }

  setCash(n: number, mult = 1) {
    const safeCash = n ?? 0;
    const cashChanged = safeCash !== this.lastCash;
    const multChanged = mult !== this.lastCashMult;
    if (!cashChanged && !multChanged) return;

    if (cashChanged) {
      const prevCash = this.lastCash;
      this.lastCash = safeCash;
      this.cashEl.textContent = '€' + safeCash.toLocaleString('it-IT');
      if (prevCash !== null) {
        this.triggerPop(this.cashEl, 'cashPopTimer');
      }
    }

    if (multChanged) {
      const prevMult = this.lastCashMult;
      this.lastCashMult = mult;
      this.cashMultEl.textContent = 'x' + mult;
      this.cashMultEl.classList.toggle('boosted', mult > 1);
      if (prevMult !== null && mult > prevMult) {
        this.triggerPop(this.cashMultEl, 'multPopTimer');
      }
    }
  }

  setWanted(level: number) {
    const clamped = Math.max(0, Math.min(this.wantedIcons.length, Math.round(level)));
    if (clamped === this.lastWantedLevel) return;
    this.lastWantedLevel = clamped;
    this.wantedPanelEl.classList.toggle('active', clamped > 0);
    this.wantedIcons.forEach((s, i) => {
      const on = i < clamped;
      s.classList.toggle('on', on);
      s.style.animationDelay = on ? `${i * 0.14}s` : '0s';
    });
    if (this.vignetteEl) {
      const glow = clamped === 0 ? 0 : Math.min(1, Math.round((0.25 + (clamped - 1) * 0.15) * 100) / 100);
      if (glow !== this.lastWantedGlow) {
        this.lastWantedGlow = glow;
        this.vignetteEl.style.setProperty('--wanted-glow', String(glow));
      }
    }
  }

  setAmmo(n: number, reserve?: number) {
    if (n === this.lastAmmo && reserve === this.lastReserve) return;
    this.lastAmmo = n;
    this.lastReserve = reserve;
    this.weaponAmmoEl.textContent = String(n);
    if (this.ammoReserveEl) {
      this.ammoReserveEl.textContent = reserve === undefined ? '' : '/ ' + reserve;
    }
  }

  setReload(pct: number | null) {
    const rounded = pct === null ? null : Math.round(pct * 100);
    if (rounded === this.lastReloadPct) return;
    this.lastReloadPct = rounded;
    if (rounded === null) { this.reloadPill.classList.remove('show'); return; }
    this.reloadPill.classList.add('show');
    this.reloadFill.style.width = rounded + '%';
  }

  showToast(text: string) {
    const upper = text.toUpperCase();
    const item = document.createElement('div');
    let variant = '';
    if (upper.includes('118')) variant = ' toast-ems';
    else if (upper.includes('POLIZIA') || upper.includes('AGENTE') || upper.includes('STELLE')) variant = ' toast-police';
    else if (upper.includes('FIAMME')) variant = ' toast-alert';
    item.className = 'toast-item' + variant;
    item.textContent = text;
    this.toastStackEl.appendChild(item);

    // Keep at most 3 simultaneous notifications in the bottom-left stack
    while (this.toastStackEl.children.length > 3) {
      this.toastStackEl.firstElementChild?.remove();
    }

    requestAnimationFrame(() => item.classList.add('show'));
    setTimeout(() => {
      item.classList.remove('show');
      setTimeout(() => item.remove(), 220);
    }, 2600);
  }

  flashDamage() {
    this.damageFlashEl.classList.remove('on');
    void this.damageFlashEl.offsetWidth;
    this.damageFlashEl.classList.add('on');
  }

  showGameOver(cash: string) {
    this.gameOverCashEl.textContent = cash;
    this.gameOverEl.classList.add('show');
  }

  hideGameOver() {
    this.gameOverEl.classList.remove('show');
  }

  /** "click to capture the mouse" hint — shown in shooter modes when the capture is down */
  setLockHint(v: boolean) {
    const b = !!v;
    if (b === this.lastLockHint) return;
    this.lastLockHint = b;
    this.lockHintEl.classList.toggle('show', b);
  }

  setCrosshairRecoil(pct: number) {
    const clamped = Math.round(Math.max(0, Math.min(1, pct)) * 100) / 100;
    if (clamped === this.lastRecoil) return;
    this.lastRecoil = clamped;
    this.crosshairEl.style.setProperty('--recoil', String(clamped));
  }

  setCrosshairState(aiming: boolean, onTarget: boolean) {
    if (aiming !== this.lastCrossAim) {
      this.lastCrossAim = aiming;
      this.crosshairEl.classList.toggle('aim', aiming);
    }
    if (onTarget !== this.lastCrossTarget) {
      this.lastCrossTarget = onTarget;
      this.crosshairEl.classList.toggle('target', onTarget);
    }
  }

  setArmor(pct: number) {
    if (pct === this.lastArmor) return;
    this.lastArmor = pct;
    this.armorPctEl.textContent = pct + '%';
    this.armorEl.style.opacity = pct > 0 ? '1' : '0.72';
  }

  setPrompt(html: string | null) {
    if (html === this.lastPrompt) return;
    this.lastPrompt = html;
    if (html) { this.promptEl.innerHTML = html; this.promptEl.classList.add('show'); }
    else this.promptEl.classList.remove('show');
  }

  setHint(_text: string) {
    // Persistent bottom-left controls bar intentionally removed
  }

  /** master switch kept as no-op for settings compatibility */
  setHintsVisible(_v: boolean) {
    // Persistent bottom-left controls bar intentionally removed
  }

  setSpeed(kmh: number, show: boolean) {
    const rounded = Math.round(kmh);
    if (show !== this.lastSpeedShow) {
      this.lastSpeedShow = show;
      this.speedoEl.classList.toggle('show', show);
    }
    if (rounded !== this.lastSpeed) {
      this.lastSpeed = rounded;
      this.speedEl.textContent = String(rounded);
    }
    if (this.vignetteEl) {
      const vig = show ? Math.round(Math.max(0, Math.min(1, (kmh - 25) / 95)) * 50) / 50 : 0;
      if (vig !== this.lastSpeedVignette) {
        this.lastSpeedVignette = vig;
        this.vignetteEl.style.setProperty('--speed-vignette', String(vig));
      }
    }
  }

  setCarHealth(ratio: number, visible: boolean) {
    const pct = Math.round(Math.max(0, Math.min(1, ratio)) * 1000);
    if (visible !== this.lastCarHealthVis) {
      this.lastCarHealthVis = visible;
      this.carHealthEl.style.opacity = visible ? '1' : '0';
      this.carHealthEl.style.transform = visible ? 'none' : 'translateY(8px)';
    }
    if (pct !== this.lastCarHealth) {
      this.lastCarHealth = pct;
      this.carHealthFill.style.width = `${pct * 0.1}%`;
      this.carHealthFill.classList.toggle('critical', pct <= 330);
    }
  }

  setCrosshair(x: number, y: number, visible: boolean) {
    const rx = Math.round(x * 2) * 0.5;
    const ry = Math.round(y * 2) * 0.5;
    if (visible !== this.lastCrossVis) {
      this.lastCrossVis = visible;
      this.crosshairEl.style.opacity = visible ? '1' : '0';
    }
    if (visible && (rx !== this.lastCrossX || ry !== this.lastCrossY)) {
      this.lastCrossX = rx;
      this.lastCrossY = ry;
      this.crosshairEl.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%)`;
    }
  }

  private syncMinimapRingRadius() {
    this.minimapRingRadius = (this.minimapRingEl.clientWidth || 176) * 0.5;
  }

  initMinimap(data: MinimapCityData) {
    this.minimapData = data;
    this.syncMinimapRingRadius();
  }

  updateMinimap(state: MinimapState) {
    if (!this.minimapData) return;

    if (state.streetName !== this.lastMinimapStreet) {
      this.lastMinimapStreet = state.streetName;
      this.minimapStreetEl.textContent = state.streetName;
    }

    // Orbit North 'N' badge smoothly around the circular radar border (cached radius avoids per-frame layout reflow)
    const ringRadius = this.minimapRingRadius;
    const nx = Math.sin(state.camYaw) * ringRadius;
    const ny = ringRadius - Math.cos(state.camYaw) * ringRadius;
    const nextTransform = `translate(${nx.toFixed(1)}px, ${ny.toFixed(1)}px)`;
    if (nextTransform !== this.lastNorthTransform) {
      this.lastNorthTransform = nextTransform;
      this.minimapNorthEl.style.transform = nextTransform;
    }

    // Render radar at ~20Hz on 60fps screens and skip redundant redraws when stationary with no pulsing alerts
    this.minimapFrame++;
    if (this.minimapFrame > 2 && this.minimapFrame % 3 !== 0) return;
    const hasPulsing = state.wantedLevel > 0 || (state.ambulances !== undefined && state.ambulances.length > 0);
    if (
      !hasPulsing &&
      this.minimapFrame > 4 &&
      Math.abs(state.x - this.lastRadarX) < 0.25 &&
      Math.abs(state.z - this.lastRadarZ) < 0.25 &&
      Math.abs(state.camYaw - this.lastRadarYaw) < 0.015 &&
      Math.abs(state.heading - this.lastRadarHeading) < 0.02
    ) {
      return;
    }
    this.lastRadarX = state.x;
    this.lastRadarZ = state.z;
    this.lastRadarYaw = state.camYaw;
    this.lastRadarHeading = state.heading;

    const ctx = this.minimapCtx;
    const W = this.minimapCanvas.width;
    const H = this.minimapCanvas.height;
    const cx = W * 0.5;
    const cy = H * 0.5;
    const pxPerMeter = 1.38; // ~255m diameter across the circular radar for 1:1 readability
    const visRadiusM = (cx / pxPerMeter) + 95;
    const data = this.minimapData;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#151a22';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, cx - 2, 0, Math.PI * 2);
    ctx.clip();

    ctx.translate(cx, cy);
    ctx.rotate(state.camYaw);
    ctx.scale(pxPerMeter, pxPerMeter);
    ctx.translate(-state.x, -state.z);

    // Ionian Sea & Porto di Catania water polygon (precomputed 1:1 angled Lungomare coastline)
    ctx.fillStyle = '#1b3e57';
    ctx.beginPath();
    ctx.moveTo(MINIMAP_COAST_N.x, MINIMAP_COAST_N.z);
    ctx.lineTo(MINIMAP_COAST_MID.x, MINIMAP_COAST_MID.z);
    ctx.lineTo(MINIMAP_COAST_S.x, MINIMAP_COAST_S.z);
    ctx.lineTo(680, 740);
    ctx.lineTo(240, 760);
    ctx.lineTo(240, 2200);
    ctx.lineTo(5200, 2200);
    ctx.lineTo(5200, -4500);
    ctx.closePath();
    ctx.fill();

    // Etnea Hero Corridor local coordinates for rotated blocks, streets & Villa Bellini Cavalcavia
    const etLocal = etneaWorldToLocal(state.x, state.z);

    ctx.save();
    ctx.translate(ETNEA_CORRIDOR_FRAME.originX, ETNEA_CORRIDOR_FRAME.originZ);
    ctx.rotate(-ETNEA_CORRIDOR_FRAME.yaw);

    // Urban blocks, plazas & parks along Via Etnea corridor
    for (let i = 0; i < data.blocks.length; i++) {
      const b = data.blocks[i];
      if (Math.abs(b.x - etLocal.x) > visRadiusM + b.w * 0.5 || Math.abs(b.z - etLocal.z) > visRadiusM + b.d * 0.5) continue;
      if (b.type === 'park') {
        ctx.fillStyle = '#2b6140';
      } else if (b.type === 'plaza' || b.type === 'docks') {
        ctx.fillStyle = '#534f47';
      } else {
        ctx.fillStyle = '#282f3a';
      }
      ctx.fillRect(b.x - b.w * 0.5 + 0.6, b.z - b.d * 0.5 + 0.6, Math.max(1, b.w - 1.2), Math.max(1, b.d - 1.2));
    }

    // Etnea-local East-West streets
    for (let i = 0; i < data.streetsEW.length; i++) {
      const s = data.streetsEW[i];
      if (Math.abs(s.z - etLocal.z) > visRadiusM + s.w) continue;
      const major = isMinimapMajorRoad(s.name);
      ctx.fillStyle = major ? '#bfa05a' : '#656e7d';
      const spans = s.xs ?? [[-100, 100]];
      for (let j = 0; j < spans.length; j++) {
        const x0 = spans[j][0];
        const x1 = spans[j][1];
        if (x1 <= x0) continue;
        ctx.fillRect(x0, s.z - s.w * 0.5, x1 - x0, s.w);
      }
    }

    // Etnea-local North-South streets
    for (let i = 0; i < data.streetsNS.length; i++) {
      const s = data.streetsNS[i];
      if (Math.abs(s.x - etLocal.x) > visRadiusM + s.w) continue;
      const major = isMinimapMajorRoad(s.name);
      ctx.fillStyle = major ? '#c9a85c' : '#656e7d';
      const spans = s.spans ?? [[CATANIA_Z.circonvallazione - 30, 92]];
      for (let j = 0; j < spans.length; j++) {
        const z0 = spans[j][0];
        const z1 = spans[j][1];
        if (z1 <= z0) continue;
        ctx.fillRect(s.x - s.w * 0.5, z0, s.w, z1 - z0);
      }
    }

    // Villa Bellini Cavalcavia Monumentale passing OVER Via Sant'Euplio tunnel
    const se = VILLA_BELLINI_LAYOUT.santEuplio;
    const vbCz = VILLA_BELLINI_LAYOUT.cz;
    if (Math.hypot(se.x - etLocal.x, vbCz - etLocal.z) < visRadiusM + 80) {
      ctx.fillStyle = 'rgba(43, 97, 64, 0.72)';
      ctx.fillRect(se.minX, se.tunnelMinZ, se.w, se.tunnelMaxZ - se.tunnelMinZ);
      ctx.strokeStyle = 'rgba(225, 200, 128, 0.9)';
      ctx.lineWidth = 0.85;
      ctx.setLineDash([2.4, 2.0]);
      ctx.beginPath();
      ctx.moveTo(se.minX + 0.5, se.tunnelMinZ);
      ctx.lineTo(se.minX + 0.5, se.tunnelMaxZ);
      ctx.moveTo(se.maxX - 0.5, se.tunnelMinZ);
      ctx.lineTo(se.maxX - 0.5, se.tunnelMaxZ);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    // Full-city OSM2World street network in visible radar AABB
    if (data.forEachOsmRoadInAABB) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const minVisX = state.x - visRadiusM;
      const maxVisX = state.x + visRadiusM;
      const minVisZ = state.z - visRadiusM;
      const maxVisZ = state.z + visRadiusM;
      data.forEachOsmRoadInAABB(minVisX, maxVisX, minVisZ, maxVisZ, (rd) => {
        const pts = rd.pts;
        if (pts.length < 2) return;
        const major = rd.c === 'primary' || rd.c === 'secondary' || rd.c === 'trunk' || rd.c === 'motorway';
        ctx.strokeStyle = major ? '#b89b58' : '#535b68';
        ctx.lineWidth = Math.max(2.5, rd.w * 0.75);
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let p = 1; p < pts.length; p++) {
          ctx.lineTo(pts[p][0], pts[p][1]);
        }
        ctx.stroke();
      });
      ctx.restore();
    }

    // World-space 1:1 Catania street polylines (Corso Italia, Lungomare, Circonvallazione, Plebiscito, Cibali, Borgo, Picanello, Porto)
    if (data.streetPolylines && data.streetPolylines.length > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const minVisX = state.x - visRadiusM;
      const maxVisX = state.x + visRadiusM;
      const minVisZ = state.z - visRadiusM;
      const maxVisZ = state.z + visRadiusM;
      for (let i = 0; i < data.streetPolylines.length; i++) {
        const poly = data.streetPolylines[i];
        const pts = poly.points;
        if (pts.length < 2) continue;
        const b = getPolylineBounds(poly as StreetPolyline);
        if (b.maxX < minVisX || b.minX > maxVisX || b.maxZ < minVisZ || b.minZ > maxVisZ) continue;
        ctx.strokeStyle = poly.major ? '#c9a85c' : '#656e7d';
        ctx.lineWidth = poly.width;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let p = 1; p < pts.length; p++) {
          ctx.lineTo(pts[p][0], pts[p][1]);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Oriented plaza footprints for Piazza Trento, Piazza Giovanni Verga & Piazza Europa on the minimap
    for (let pi = 0; pi < MINIMAP_CORSO_PLAZAS.length; pi++) {
      const pz = MINIMAP_CORSO_PLAZAS[pi];
      const center = corsoPoint(pz.sCenter, (pz.uMin + pz.uMax) * 0.5);
      if (Math.hypot(center.x - state.x, center.z - state.z) > visRadiusM + 90) continue;
      ctx.save();
      ctx.translate(center.x, center.z);
      ctx.rotate(CORSO_ANGLE_RAD);
      ctx.fillStyle = '#5a564c';
      ctx.fillRect(-pz.halfS, -(pz.uMax - pz.uMin) * 0.5, pz.halfS * 2, pz.uMax - pz.uMin);
      ctx.restore();
    }

    // Upright micro street/landmark labels inside radar (exact 1:1 Pure Geographic North)
    const drawUprightLabel = (lx: number, lz: number, text: string, color = 'rgba(244,246,248,0.78)') => {
      if (Math.hypot(lx - state.x, lz - state.z) > visRadiusM * 0.78) return;
      ctx.save();
      ctx.translate(lx, lz);
      ctx.rotate(-state.camYaw);
      ctx.scale(1 / pxPerMeter, 1 / pxPerMeter);
      ctx.font = '700 17px "Avenir Next", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(12, 16, 22, 0.88)';
      ctx.strokeText(text, 0, 0);
      ctx.fillStyle = color;
      ctx.fillText(text, 0, 0);
      ctx.restore();
    };
    const drawEtneaLabel = (lx: number, lz: number, text: string, color?: string) => {
      const w = etneaLocalToWorld(lx, lz);
      drawUprightLabel(w.x, w.z, text, color);
    };

    drawEtneaLabel(-7, CATANIA_Z.duomoCenter, 'P. Duomo');
    drawEtneaLabel(0, CATANIA_Z.piazzaUniversita, 'P. Università');
    drawEtneaLabel(0, CATANIA_Z.quattroCanti, 'Q. Canti');
    drawEtneaLabel(-54, CATANIA_Z.quattroCanti, 'Salita S. Giuliano');
    drawEtneaLabel(0, CATANIA_Z.piazzaStesicoro, 'P. Stesicoro');
    drawEtneaLabel(75, CATANIA_Z.piazzaStesicoro, 'Corso Sicilia');
    drawEtneaLabel(-48, CATANIA_Z.villaBelliniCenter, 'Villa Bellini', '#9be3b4');
    drawEtneaLabel(se.x, CATANIA_Z.viaPaciniUmberto + 8, 'Via S. Euplio', '#f2d98b');
    drawEtneaLabel(-31.5, CATANIA_Z.piazzaRomaCenter, 'Piazza Roma', '#ffe3a8');
    drawEtneaLabel(0, CATANIA_Z.piazzaCavourBorgo, 'P. Cavour · Borgo', '#ffe3a8');
    drawEtneaLabel(0, CATANIA_Z.circonvallazione, 'Tondo Gioeni · Circonv.');
    drawEtneaLabel(22, 22, 'Via Dusmet');

    // Major 1:1 Iconic Landmarks
    for (let li = 0; li < MINIMAP_LANDMARK_IDS.length; li++) {
      const lm = LANDMARK_BY_ID[MINIMAP_LANDMARK_IDS[li]];
      if (lm) drawUprightLabel(lm.x, lm.z, lm.name.split('·')[0].trim(), '#ffe3a8');
    }

    // Viale XX Settembre -> Piazza Trento -> Corso Italia -> Piazza Giovanni Verga -> Piazza Europa -> Lungomare
    for (let ci = 0; ci < MINIMAP_CORSO_LABEL_PTS.length; ci++) {
      const item = MINIMAP_CORSO_LABEL_PTS[ci];
      drawUprightLabel(item.pt.x, item.pt.z, item.text, item.color);
    }

    // Nearby hostile / alerted gang members (subtle crimson indicators)
    if (state.enemies && state.enemies.length > 0) {
      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (Math.hypot(e.x - state.x, e.z - state.z) > visRadiusM) continue;
        ctx.fillStyle = e.combat ? '#ff3b47' : 'rgba(255, 118, 92, 0.78)';
        ctx.beginPath();
        ctx.arc(e.x, e.z, e.combat ? 2.7 : 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 0.9;
        ctx.strokeStyle = '#181c24';
        ctx.stroke();
      }
    }

    // Emergency 118 ambulances (crisp pulsing white/red medical cross icons)
    if (state.ambulances && state.ambulances.length > 0) {
      const emsPulse = Math.floor(performance.now() / 420) % 2 === 0;
      for (let i = 0; i < state.ambulances.length; i++) {
        const a = state.ambulances[i];
        ctx.save();
        ctx.translate(a.x, a.z);
        ctx.rotate(-state.camYaw);
        ctx.fillStyle = emsPulse ? '#ffffff' : '#ffecec';
        ctx.beginPath();
        ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = emsPulse ? '#e62e3d' : '#ff6b73';
        ctx.stroke();
        // Red medical cross inside badge
        ctx.fillStyle = '#e62e3d';
        ctx.fillRect(-2.5, -0.85, 5.0, 1.7);
        ctx.fillRect(-0.85, -2.5, 1.7, 5.0);
        ctx.restore();
      }
    }

    // Police cruisers & dismounted foot officers (red/blue pulsing dots <= 2 Hz when wanted)
    if (state.wantedLevel > 0) {
      const pulse = Math.floor(performance.now() / 360) % 2 === 0;
      for (let i = 0; i < state.police.length; i++) {
        const p = state.police[i];
        ctx.fillStyle = pulse ? '#ff4f5a' : '#4da6ff';
        ctx.beginPath();
        ctx.arc(p.x, p.z, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }
      if (state.officers && state.officers.length > 0) {
        for (let i = 0; i < state.officers.length; i++) {
          const o = state.officers[i];
          ctx.fillStyle = pulse ? '#4da6ff' : '#ff4f5a';
          ctx.beginPath();
          ctx.arc(o.x, o.z, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 0.9;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
        }
      }
    }

    // Player chevron arrow at current position
    ctx.save();
    ctx.translate(state.x, state.z);
    ctx.rotate(Math.PI - state.heading);
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#12161d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -6.2);
    ctx.lineTo(4.4, 4.6);
    ctx.lineTo(0, 2.3);
    ctx.lineTo(-4.4, 4.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    // Objective target indicator (clamped neatly inside circular rim if far away)
    if (state.objective) {
      const dx = state.objective.x - state.x;
      const dz = state.objective.z - state.z;
      const rx = (dx * Math.cos(state.camYaw) - dz * Math.sin(state.camYaw)) * pxPerMeter;
      const ry = (dx * Math.sin(state.camYaw) + dz * Math.cos(state.camYaw)) * pxPerMeter;
      const distPx = Math.hypot(rx, ry);
      const maxRim = cx - 14;
      const k = distPx > maxRim ? maxRim / distPx : 1;
      const bx = cx + rx * k;
      const by = cy + ry * k;

      ctx.save();
      ctx.beginPath();
      ctx.translate(bx, by);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = state.wantedLevel > 0 ? '#ff5b64' : '#ffe07a';
      ctx.strokeStyle = '#12161d';
      ctx.lineWidth = 2.4;
      ctx.rect(-6, -6, 12, 12);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}
