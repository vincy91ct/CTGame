/** Multi-touch mobile & tablet virtual controls (on-foot, NFS driving with NOS & selectable steering, FIFA '98 stadium match) */
import type { GameSettings, TouchSteerMode } from '../game/Settings';

export type TouchModeSetting = GameSettings['touchControls'];

export interface TouchContext {
  inVehicle: boolean;
  inFootballMatch?: boolean;
  footballHasBall?: boolean;
  footballShotPower?: number; // 0..1
  footballFulltime?: boolean;
  canBoard: boolean;
  cameraMode: GameSettings['cameraMode'];
  paused: boolean;
  gameOver: boolean;
  nosRatio?: number; // 0..1
  nosActive?: boolean;
}

export interface TouchFrame {
  active: boolean;
  moveX: number;
  moveY: number;
  steer: number;
  throttle: number;
  brake: number;
  handbrake: boolean;
  boost: boolean;
  fire: boolean;
  aim: boolean;
  sprint: boolean;
  interactPressed: boolean;
  reloadPressed: boolean;
  cameraPressed: boolean;
  mapPressed: boolean;
  pausePressed: boolean;
  footballPassPressed: boolean;
  footballShootHeld: boolean;
  footballShootPressed: boolean;
  footballLobPressed: boolean;
  footballSprintHeld: boolean;
}

const CAMERA_SHORT: Record<GameSettings['cameraMode'], string> = {
  top: 'Alto',
  third: '3ª',
  first: '1ª',
};

const FIFA_POWER_RING_CIRCUMFERENCE = 2 * Math.PI * 33; // r = 33 inside 74x74 button SVG

function safeSetPointerCapture(el: Element, pointerId: number): void {
  if (typeof el.setPointerCapture !== 'function') return;
  try {
    el.setPointerCapture(pointerId);
  } catch {
    // Ignore InvalidStateError / NotFoundError for synthetic, inactive, or hidden-element pointers
  }
}

export function detectTouchCapability(): boolean {
  if (typeof window === 'undefined') return false;
  const mm = typeof window.matchMedia === 'function' ? window.matchMedia.bind(window) : null;
  const anyFine = mm ? mm('(any-pointer: fine)').matches : false;
  const primaryCoarse = mm ? mm('(pointer: coarse)').matches : false;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const maxTouch = typeof navigator !== 'undefined' ? (navigator.maxTouchPoints ?? 0) : 0;
  const isMobileUa =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Tablet/i.test(ua) ||
    (/Macintosh/i.test(ua) && maxTouch > 1);

  // Pure mobile/tablet without a fine pointing mouse -> touch-first on startup
  if (isMobileUa && !anyFine) return true;
  if (primaryCoarse && !anyFine) return true;
  return false;
}

export class TouchControls {
  private lookZone: HTMLDivElement;
  private root: HTMLDivElement;
  private joyBase: HTMLDivElement;
  private joyStick: HTMLDivElement;
  private steerPad: HTMLDivElement;
  private steerLeftBtn: HTMLButtonElement;
  private steerRightBtn: HTMLButtonElement;
  private steerStickTrack: HTMLDivElement;
  private steerStickKnob: HTMLDivElement;
  private nitroBtn: HTMLButtonElement;
  private nitroFillEl: HTMLSpanElement;
  private fireBtn: HTMLButtonElement;
  private aimBtn: HTMLButtonElement;
  private sprintBtn: HTMLButtonElement;
  private boardBtn: HTMLButtonElement;
  private cameraLabelEl: HTMLSpanElement;

  // FIFA '98 match button refs
  private fifaShootBtn: HTMLButtonElement;
  private fifaShootLabelEl: HTMLSpanElement;
  private fifaPowerRingEl: SVGCircleElement;
  private fifaPassBtn: HTMLButtonElement;
  private fifaPassLabelEl: HTMLSpanElement;
  private fifaLobBtn: HTMLButtonElement;
  private fifaLobLabelEl: HTMLSpanElement;
  private fifaSprintBtn: HTMLButtonElement;

  private mode: TouchModeSetting = 'auto';
  private steerMode: TouchSteerMode = 'buttons';
  private deviceHasTouch = detectTouchCapability();
  private userTouched = false;
  private _visible = false;
  private ctx: TouchContext = {
    inVehicle: false,
    inFootballMatch: false,
    footballHasBall: false,
    footballShotPower: 0,
    footballFulltime: false,
    canBoard: false,
    cameraMode: 'top',
    paused: false,
    gameOver: false,
    nosRatio: 0.75,
    nosActive: false,
  };

  // Multi-touch pointer tracking
  private joyPointerId: number | null = null;
  private joyCenterX = 0;
  private joyCenterY = 0;
  private joyMaxRadius = 46;
  private joyX = 0;
  private joyY = 0;
  private joyAutoSprint = false;

  private steerPointerId: number | null = null;
  private steerStickPointerId: number | null = null;
  private steerVal = 0;

  private lookPointerId: number | null = null;
  private lookLastX = 0;
  private lookLastY = 0;
  private lookDX = 0;
  private lookDY = 0;
  private _lookOut = { dx: 0, dy: 0 };

  private firePointerId: number | null = null;
  private fireLastX = 0;
  private fireLastY = 0;

  // Held & toggle states
  private holdingFire = false;
  private aimToggled = false;
  private sprintToggled = false;
  private holdingGas = false;
  private holdingBrake = false;
  private holdingHandbrake = false;
  private holdingNitro = false;

  // FIFA match held/edge states
  private fifaShootPointerId: number | null = null;
  private holdingFifaShoot = false;
  private fifaSprintPointerId: number | null = null;
  private holdingFifaSprint = false;
  private qFifaShootPressed = false;
  private qFifaPass = false;
  private qFifaLob = false;

  // Edge-triggered button queues
  private qInteract = false;
  private qReload = false;
  private qCamera = false;
  private qMap = false;
  private qPause = false;
  private hadActivityThisFrame = false;

  // Cached visual updates to avoid redundant DOM writes at 60Hz
  private lastNosPct = -1;
  private lastNosActive = false;
  private lastFifaHasBall: boolean | null = null;
  private lastFifaPowerPct = -1;

  private _frame: TouchFrame = {
    active: false,
    moveX: 0,
    moveY: 0,
    steer: 0,
    throttle: 0,
    brake: 0,
    handbrake: false,
    boost: false,
    fire: false,
    aim: false,
    sprint: false,
    interactPressed: false,
    reloadPressed: false,
    cameraPressed: false,
    mapPressed: false,
    pausePressed: false,
    footballPassPressed: false,
    footballShootHeld: false,
    footballShootPressed: false,
    footballLobPressed: false,
    footballSprintHeld: false,
  };

  private onTouchActivity?: () => void;

  constructor(
    container: HTMLElement,
    mode: TouchModeSetting,
    onTouchActivity?: () => void,
    steerMode: TouchSteerMode = 'buttons',
  ) {
    this.mode = mode;
    this.steerMode = steerMode;
    this.onTouchActivity = onTouchActivity;

    // Dedicated look-drag backdrop mounted BELOW #hud (z-index: 9) so minimap & HUD buttons are always tappable
    this.lookZone = document.createElement('div');
    this.lookZone.id = 'touchLookZone';
    this.lookZone.className = 'touch-look-zone';
    this.lookZone.setAttribute('data-hud-interactive', '1');
    this.lookZone.setAttribute('aria-hidden', 'true');
    container.appendChild(this.lookZone);

    this.root = document.createElement('div');
    this.root.id = 'touchControls';
    this.root.className = 'touch-controls';
    this.root.setAttribute('aria-hidden', 'true');
    this.root.innerHTML = `
      <div class="touch-map-side-bar" data-hud-interactive="1">
        <button type="button" class="touch-mini-btn touch-icon-btn" data-tbtn="pause" aria-label="Pausa" title="Pausa">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1.2"/><rect x="14" y="4" width="4" height="16" rx="1.2"/></svg>
        </button>
        <button type="button" class="touch-mini-btn touch-icon-btn touch-cam-btn" id="touchCamBtn" data-tbtn="camera" aria-label="Cambia visuale: Alto" title="Cambia visuale">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
          <span class="touch-sr-only" id="touchCamLabel">Alto</span>
        </button>
      </div>

      <button type="button" class="touch-mini-btn touch-icon-btn touch-top-exit-btn" data-tbtn="interact" data-hud-interactive="1" aria-label="Scendi dal veicolo" title="Scendi dal veicolo">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
      </button>

      <!-- Left thumb zone: on-foot & FIFA analog joystick -->
      <div class="touch-left-foot" id="touchLeftFoot" data-hud-interactive="1">
        <div class="touch-joy-base" id="touchJoyBase">
          <span class="touch-joy-tick n"></span>
          <span class="touch-joy-tick s"></span>
          <span class="touch-joy-tick w"></span>
          <span class="touch-joy-tick e"></span>
          <div class="touch-joy-stick" id="touchJoyStick"></div>
        </div>
      </div>

      <!-- Left thumb zone: driving steering (buttons mode or analog stick mode) -->
      <div class="touch-left-drive" id="touchLeftDrive" data-hud-interactive="1">
        <div class="touch-steer-pad" id="touchSteerPad" aria-label="Sterzo a pulsanti">
          <button type="button" class="touch-btn touch-steer-btn" id="touchSteerLeft" aria-label="Sterza a sinistra">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <button type="button" class="touch-btn touch-steer-btn" id="touchSteerRight" aria-label="Sterza a destra">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
          </button>
        </div>

        <div class="touch-steer-stick-track" id="touchSteerStickTrack" aria-label="Sterzo a stick analogico">
          <span class="touch-steer-stick-arrow left" aria-hidden="true">‹</span>
          <span class="touch-steer-stick-center" aria-hidden="true"></span>
          <span class="touch-steer-stick-arrow right" aria-hidden="true">›</span>
          <div class="touch-steer-stick-knob" id="touchSteerStickKnob"></div>
        </div>
      </div>

      <!-- Right thumb zone: on-foot combat & vehicle/stadium interact -->
      <div class="touch-right-foot" id="touchRightFoot" data-hud-interactive="1">
        <button type="button" class="touch-btn touch-board-btn" id="touchBoardBtn" data-tbtn="interact" aria-label="Interagisci o sali sul veicolo">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17h14v-5l-2-5H7l-2 5v5z"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="16.5" cy="17.5" r="1.5"/></svg>
          <span>Sali</span>
        </button>
        <button type="button" class="touch-btn touch-action-sm" id="touchReloadBtn" data-tbtn="reload" aria-label="Ricarica">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
          <span>Ricar.</span>
        </button>
        <button type="button" class="touch-btn touch-action-sm" id="touchSprintBtn" data-tbtn="sprint" aria-label="Corsa">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="13 17 18 12 13 7"/><polyline points="6 17 11 12 6 7"/></svg>
          <span>Corri</span>
        </button>
        <button type="button" class="touch-btn touch-action-md" id="touchAimBtn" data-tbtn="aim" aria-label="Mira">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/></svg>
          <span>Mira</span>
        </button>
        <button type="button" class="touch-btn touch-fire-btn" id="touchFireBtn" aria-label="Spara">
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/></svg>
          <span>Spara</span>
        </button>
      </div>

      <!-- Right thumb zone: NFS driving pedals, dedicated Nitro (NOS) & Drift (Scendi is cleanly isolated in top bar) -->
      <div class="touch-right-drive" id="touchRightDrive" data-hud-interactive="1">
        <button type="button" class="touch-btn touch-nitro-btn" id="touchNitroBtn" data-hold="nitro" aria-label="Nitro NOS">
          <span class="touch-nitro-fill" id="touchNitroFill" aria-hidden="true"></span>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M13 2L4.5 13.5H11L10 22l8.5-11.5H12L13 2z"/></svg>
          <span>Nitro</span>
        </button>
        <button type="button" class="touch-btn touch-drift-btn" data-hold="handbrake" aria-label="Drift freno a mano">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M10 15V9h2.5a2 2 0 0 1 0 4H10"/></svg>
          <span>Drift</span>
        </button>
        <button type="button" class="touch-btn touch-pedal brake" data-hold="brake" aria-label="Freno e retromarcia">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
          <span>Freno</span>
        </button>
        <button type="button" class="touch-btn touch-pedal gas" data-hold="gas" aria-label="Acceleratore">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>
          <span>Gas</span>
        </button>
      </div>

      <!-- Right thumb zone: FIFA '98 Stadium Match 4-button arcade cluster -->
      <div class="touch-right-football" id="touchRightFootball" data-hud-interactive="1">
        <button type="button" class="touch-btn touch-fifa-btn touch-fifa-lob" id="touchFifaLob" aria-label="Lancio o pressing">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17c4-8 10-10 16-10"/><polyline points="15 3 20 7 15 11"/></svg>
          <span id="touchFifaLobLabel">Lancio</span>
        </button>
        <button type="button" class="touch-btn touch-fifa-btn touch-fifa-sprint" id="touchFifaSprint" aria-label="Scatto">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polyline points="13 17 18 12 13 7"/><polyline points="6 17 11 12 6 7"/></svg>
          <span>Scatto</span>
        </button>
        <button type="button" class="touch-btn touch-fifa-btn touch-fifa-pass" id="touchFifaPass" aria-label="Passa o cambia giocatore">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="13 6 19 12 13 18"/></svg>
          <span id="touchFifaPassLabel">Passa</span>
        </button>
        <button type="button" class="touch-btn touch-fifa-btn touch-fifa-shoot" id="touchFifaShoot" aria-label="Tira o scivolata">
          <svg class="touch-fifa-power-svg" viewBox="0 0 74 74" width="74" height="74" aria-hidden="true">
            <circle cx="37" cy="37" r="33" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="3.5" />
            <circle
              id="touchFifaPowerRing"
              cx="37"
              cy="37"
              r="33"
              fill="none"
              stroke="#facc15"
              stroke-width="4"
              stroke-linecap="round"
              stroke-dasharray="${FIFA_POWER_RING_CIRCUMFERENCE.toFixed(1)}"
              stroke-dashoffset="${FIFA_POWER_RING_CIRCUMFERENCE.toFixed(1)}"
              transform="rotate(-90 37 37)"
            />
          </svg>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M12 7l3 2.5-1.2 3.8h-3.6L9 9.5 12 7z"/></svg>
          <span id="touchFifaShootLabel">Tira</span>
        </button>
      </div>
    `;
    container.appendChild(this.root);

    this.joyBase = this.root.querySelector('#touchJoyBase')!;
    this.joyStick = this.root.querySelector('#touchJoyStick')!;
    this.steerPad = this.root.querySelector('#touchSteerPad')!;
    this.steerLeftBtn = this.root.querySelector('#touchSteerLeft')!;
    this.steerRightBtn = this.root.querySelector('#touchSteerRight')!;
    this.steerStickTrack = this.root.querySelector('#touchSteerStickTrack')!;
    this.steerStickKnob = this.root.querySelector('#touchSteerStickKnob')!;
    this.nitroBtn = this.root.querySelector('#touchNitroBtn')!;
    this.nitroFillEl = this.root.querySelector('#touchNitroFill')!;
    this.fireBtn = this.root.querySelector('#touchFireBtn')!;
    this.aimBtn = this.root.querySelector('#touchAimBtn')!;
    this.sprintBtn = this.root.querySelector('#touchSprintBtn')!;
    this.boardBtn = this.root.querySelector('#touchBoardBtn')!;
    this.cameraLabelEl = this.root.querySelector('#touchCamLabel')!;

    this.fifaShootBtn = this.root.querySelector('#touchFifaShoot')!;
    this.fifaShootLabelEl = this.root.querySelector('#touchFifaShootLabel')!;
    this.fifaPowerRingEl = this.root.querySelector('#touchFifaPowerRing')!;
    this.fifaPassBtn = this.root.querySelector('#touchFifaPass')!;
    this.fifaPassLabelEl = this.root.querySelector('#touchFifaPassLabel')!;
    this.fifaLobBtn = this.root.querySelector('#touchFifaLob')!;
    this.fifaLobLabelEl = this.root.querySelector('#touchFifaLobLabel')!;
    this.fifaSprintBtn = this.root.querySelector('#touchFifaSprint')!;

    this.root.classList.toggle('steer-mode-stick', this.steerMode === 'stick');
    this.bindEvents();
    this.syncVisibility();
  }

  private bindEvents() {
    // Auto-detect real physical touch input (mobile/tablet or touching a 2-in-1 screen)
    window.addEventListener('pointerdown', this.onGlobalPointerDown, { passive: true, capture: true });
    window.addEventListener('pointerup', this.onGlobalPointerEnd, { passive: true });
    window.addEventListener('pointercancel', this.onGlobalPointerEnd, { passive: true });
    window.addEventListener('blur', this.resetAllPointers);

    // 1. Virtual joystick (left thumb on foot & FIFA match)
    this.joyBase.addEventListener('pointerdown', (e) => {
      if (this.joyPointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();
      this.markActivity();
      this.joyPointerId = e.pointerId;
      safeSetPointerCapture(this.joyBase, e.pointerId);
      const rect = this.joyBase.getBoundingClientRect();
      this.joyCenterX = rect.left + rect.width * 0.5;
      this.joyCenterY = rect.top + rect.height * 0.5;
      this.joyMaxRadius = Math.max(26, rect.width * 0.36);
      this.updateJoystick(e.clientX, e.clientY);
    });
    this.joyBase.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      e.preventDefault();
      this.markActivity();
      this.updateJoystick(e.clientX, e.clientY);
    });
    const endJoy = (e: PointerEvent) => {
      if (e.pointerId !== this.joyPointerId) return;
      this.joyPointerId = null;
      this.joyX = 0;
      this.joyY = 0;
      this.joyAutoSprint = false;
      this.joyStick.style.transform = 'translate3d(0px, 0px, 0)';
      this.joyBase.classList.remove('active', 'sprinting');
    };
    this.joyBase.addEventListener('pointerup', endJoy);
    this.joyBase.addEventListener('pointercancel', endJoy);
    this.joyBase.addEventListener('lostpointercapture', endJoy);

    // 2a. Steering pad (left thumb driving — buttons mode with continuous left/right slide)
    this.steerPad.addEventListener('pointerdown', (e) => {
      if (this.steerPointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();
      this.markActivity();
      this.steerPointerId = e.pointerId;
      safeSetPointerCapture(this.steerPad, e.pointerId);
      this.updateSteerButtons(e.clientX);
    });
    this.steerPad.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.steerPointerId) return;
      e.preventDefault();
      this.markActivity();
      this.updateSteerButtons(e.clientX);
    });
    const endSteerButtons = (e: PointerEvent) => {
      if (e.pointerId !== this.steerPointerId) return;
      this.steerPointerId = null;
      this.steerVal = 0;
      this.steerLeftBtn.classList.remove('pressed');
      this.steerRightBtn.classList.remove('pressed');
    };
    this.steerPad.addEventListener('pointerup', endSteerButtons);
    this.steerPad.addEventListener('pointercancel', endSteerButtons);
    this.steerPad.addEventListener('lostpointercapture', endSteerButtons);

    // 2b. Steering analog stick (left thumb driving — stick mode)
    this.steerStickTrack.addEventListener('pointerdown', (e) => {
      if (this.steerStickPointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();
      this.markActivity();
      this.steerStickPointerId = e.pointerId;
      safeSetPointerCapture(this.steerStickTrack, e.pointerId);
      this.steerStickTrack.classList.add('active');
      this.updateSteerStick(e.clientX);
    });
    this.steerStickTrack.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.steerStickPointerId) return;
      e.preventDefault();
      this.markActivity();
      this.updateSteerStick(e.clientX);
    });
    const endSteerStick = (e: PointerEvent) => {
      if (e.pointerId !== this.steerStickPointerId) return;
      this.steerStickPointerId = null;
      this.steerVal = 0;
      this.steerStickTrack.classList.remove('active');
      this.steerStickKnob.style.transform = 'translate3d(0px, 0px, 0)';
    };
    this.steerStickTrack.addEventListener('pointerup', endSteerStick);
    this.steerStickTrack.addEventListener('pointercancel', endSteerStick);
    this.steerStickTrack.addEventListener('lostpointercapture', endSteerStick);

    // 3. Fire button (supports drag-to-aim while holding fire!)
    this.fireBtn.addEventListener('pointerdown', (e) => {
      if (this.firePointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();
      this.markActivity();
      this.firePointerId = e.pointerId;
      this.fireLastX = e.clientX;
      this.fireLastY = e.clientY;
      this.holdingFire = true;
      this.fireBtn.classList.add('pressed');
      safeSetPointerCapture(this.fireBtn, e.pointerId);
    });
    this.fireBtn.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.firePointerId) return;
      e.preventDefault();
      const dx = e.clientX - this.fireLastX;
      const dy = e.clientY - this.fireLastY;
      this.fireLastX = e.clientX;
      this.fireLastY = e.clientY;
      this.lookDX += dx * 1.45;
      this.lookDY += dy * 1.35;
      this.markActivity();
    });
    const endFire = (e: PointerEvent) => {
      if (e.pointerId !== this.firePointerId) return;
      this.firePointerId = null;
      this.holdingFire = false;
      this.fireBtn.classList.remove('pressed');
    };
    this.fireBtn.addEventListener('pointerup', endFire);
    this.fireBtn.addEventListener('pointercancel', endFire);
    this.fireBtn.addEventListener('lostpointercapture', endFire);

    // 4. Open-canvas look zone (right thumb drag anywhere outside HUD & buttons)
    this.lookZone.addEventListener('pointerdown', (e) => {
      if (this.lookPointerId !== null) return;
      e.preventDefault();
      this.markActivity();
      this.lookPointerId = e.pointerId;
      this.lookLastX = e.clientX;
      this.lookLastY = e.clientY;
      safeSetPointerCapture(this.lookZone, e.pointerId);
    });
    this.lookZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.lookPointerId) return;
      e.preventDefault();
      const dx = e.clientX - this.lookLastX;
      const dy = e.clientY - this.lookLastY;
      this.lookLastX = e.clientX;
      this.lookLastY = e.clientY;
      this.lookDX += dx * 1.55;
      this.lookDY += dy * 1.35;
      this.markActivity();
    });
    const endLook = (e: PointerEvent) => {
      if (e.pointerId !== this.lookPointerId) return;
      this.lookPointerId = null;
    };
    this.lookZone.addEventListener('pointerup', endLook);
    this.lookZone.addEventListener('pointercancel', endLook);
    this.lookZone.addEventListener('lostpointercapture', endLook);

    // 5. Holdable driving pedals & controls (gas, brake, handbrake, nitro)
    this.root.querySelectorAll<HTMLButtonElement>('[data-hold]').forEach((btn) => {
      const kind = btn.dataset.hold as 'gas' | 'brake' | 'handbrake' | 'nitro';
      let pid: number | null = null;
      const setHeld = (down: boolean) => {
        btn.classList.toggle('pressed', down);
        if (kind === 'gas') this.holdingGas = down;
        else if (kind === 'brake') this.holdingBrake = down;
        else if (kind === 'handbrake') this.holdingHandbrake = down;
        else if (kind === 'nitro') this.holdingNitro = down;
      };
      btn.addEventListener('pointerdown', (e) => {
        if (pid !== null) return;
        e.preventDefault();
        e.stopPropagation();
        this.markActivity();
        pid = e.pointerId;
        safeSetPointerCapture(btn, e.pointerId);
        setHeld(true);
      });
      const release = (e: PointerEvent) => {
        if (e.pointerId !== pid) return;
        pid = null;
        setHeld(false);
      };
      const forceReset = () => {
        pid = null;
        setHeld(false);
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', release);
      this.holdPointerCleanup.set(btn, forceReset as unknown as (e: PointerEvent) => void);
    });

    // 6. FIFA '98 Stadium Match 4-button arcade cluster
    // 6a. Shoot / Tackle (hold to charge shot power, release to fire; immediate edge press for slide tackle)
    this.fifaShootBtn.addEventListener('pointerdown', (e) => {
      if (this.fifaShootPointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();
      this.markActivity();
      this.fifaShootPointerId = e.pointerId;
      safeSetPointerCapture(this.fifaShootBtn, e.pointerId);
      this.holdingFifaShoot = true;
      this.qFifaShootPressed = true;
      this.fifaShootBtn.classList.add('pressed');
    });
    const endFifaShoot = (e: PointerEvent) => {
      if (e.pointerId !== this.fifaShootPointerId) return;
      this.fifaShootPointerId = null;
      this.holdingFifaShoot = false;
      this.fifaShootBtn.classList.remove('pressed');
    };
    this.fifaShootBtn.addEventListener('pointerup', endFifaShoot);
    this.fifaShootBtn.addEventListener('pointercancel', endFifaShoot);
    this.fifaShootBtn.addEventListener('lostpointercapture', endFifaShoot);

    // 6b. Pass / Switch Player (edge-triggered tap)
    this.fifaPassBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.markActivity();
      this.qFifaPass = true;
      this.fifaPassBtn.classList.add('pressed');
    });
    const endFifaPass = () => this.fifaPassBtn.classList.remove('pressed');
    this.fifaPassBtn.addEventListener('pointerup', endFifaPass);
    this.fifaPassBtn.addEventListener('pointercancel', endFifaPass);

    // 6c. Lob / Through-ball / Press (edge-triggered tap)
    this.fifaLobBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.markActivity();
      this.qFifaLob = true;
      this.fifaLobBtn.classList.add('pressed');
    });
    const endFifaLob = () => this.fifaLobBtn.classList.remove('pressed');
    this.fifaLobBtn.addEventListener('pointerup', endFifaLob);
    this.fifaLobBtn.addEventListener('pointercancel', endFifaLob);

    // 6d. FIFA Sprint (holdable multi-touch)
    this.fifaSprintBtn.addEventListener('pointerdown', (e) => {
      if (this.fifaSprintPointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();
      this.markActivity();
      this.fifaSprintPointerId = e.pointerId;
      safeSetPointerCapture(this.fifaSprintBtn, e.pointerId);
      this.holdingFifaSprint = true;
      this.fifaSprintBtn.classList.add('pressed');
    });
    const endFifaSprint = (e: PointerEvent) => {
      if (e.pointerId !== this.fifaSprintPointerId) return;
      this.fifaSprintPointerId = null;
      this.holdingFifaSprint = false;
      this.fifaSprintBtn.classList.remove('pressed');
    };
    this.fifaSprintBtn.addEventListener('pointerup', endFifaSprint);
    this.fifaSprintBtn.addEventListener('pointercancel', endFifaSprint);
    this.fifaSprintBtn.addEventListener('lostpointercapture', endFifaSprint);

    // 7. Tap / toggle buttons (interact, reload, aim, sprint, camera, pause)
    this.root.querySelectorAll<HTMLButtonElement>('[data-tbtn]').forEach((btn) => {
      const kind = btn.dataset.tbtn!;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.markActivity();
        btn.classList.add('pressed');
        if (kind === 'interact') this.qInteract = true;
        else if (kind === 'reload') this.qReload = true;
        else if (kind === 'camera') this.qCamera = true;
        else if (kind === 'map') this.qMap = true;
        else if (kind === 'pause') this.qPause = true;
        else if (kind === 'aim') {
          this.aimToggled = !this.aimToggled;
          this.aimBtn.classList.toggle('toggled', this.aimToggled);
        } else if (kind === 'sprint') {
          this.sprintToggled = !this.sprintToggled;
          this.sprintBtn.classList.toggle('toggled', this.sprintToggled);
        }
      });
      const up = () => btn.classList.remove('pressed');
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
    });
  }

  private holdPointerCleanup = new Map<HTMLElement, (e: PointerEvent) => void>();

  private onGlobalPointerEnd = (e: PointerEvent) => {
    if (e.pointerId === this.joyPointerId) {
      this.joyPointerId = null;
      this.joyX = 0;
      this.joyY = 0;
      this.joyAutoSprint = false;
      this.joyStick.style.transform = 'translate3d(0px, 0px, 0)';
      this.joyBase.classList.remove('active', 'sprinting');
    }
    if (e.pointerId === this.steerPointerId) {
      this.steerPointerId = null;
      this.steerVal = 0;
      this.steerLeftBtn.classList.remove('pressed');
      this.steerRightBtn.classList.remove('pressed');
    }
    if (e.pointerId === this.steerStickPointerId) {
      this.steerStickPointerId = null;
      this.steerVal = 0;
      this.steerStickTrack.classList.remove('active');
      this.steerStickKnob.style.transform = 'translate3d(0px, 0px, 0)';
    }
    if (e.pointerId === this.firePointerId) {
      this.firePointerId = null;
      this.holdingFire = false;
      this.fireBtn.classList.remove('pressed');
    }
    if (e.pointerId === this.lookPointerId) {
      this.lookPointerId = null;
    }
    if (e.pointerId === this.fifaShootPointerId) {
      this.fifaShootPointerId = null;
      this.holdingFifaShoot = false;
      this.fifaShootBtn.classList.remove('pressed');
    }
    if (e.pointerId === this.fifaSprintPointerId) {
      this.fifaSprintPointerId = null;
      this.holdingFifaSprint = false;
      this.fifaSprintBtn.classList.remove('pressed');
    }
    this.holdPointerCleanup.forEach((release) => release(e));
  };

  private onGlobalPointerDown = (e: PointerEvent) => {
    if (e.pointerType !== 'touch') return;
    this.hadActivityThisFrame = true;
    if (!this.userTouched) {
      this.userTouched = true;
      this.syncVisibility();
    }
    this.onTouchActivity?.();
  };

  /** Called when genuine PC keyboard or mouse activity occurs in auto mode */
  setDesktopActive() {
    if (this.mode !== 'auto') return;
    const wasEnabled = this._visible;
    this.deviceHasTouch = false;
    this.userTouched = false;
    if (wasEnabled) {
      this.resetAllPointers();
      this.syncVisibility();
    }
  }

  private markActivity() {
    this.hadActivityThisFrame = true;
    this.onTouchActivity?.();
  }

  private updateJoystick(clientX: number, clientY: number) {
    const dx = clientX - this.joyCenterX;
    const dy = clientY - this.joyCenterY;
    const dist = Math.hypot(dx, dy);
    const maxR = this.joyMaxRadius;
    const clamped = Math.min(dist, maxR);
    const angle = dist > 0.001 ? Math.atan2(dy, dx) : 0;
    const tx = Math.cos(angle) * clamped;
    const ty = Math.sin(angle) * clamped;
    this.joyStick.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;

    const norm = clamped / maxR;
    if (norm < 0.1) {
      this.joyX = 0;
      this.joyY = 0;
      this.joyAutoSprint = false;
    } else {
      const scaled = (norm - 0.1) / 0.9;
      this.joyX = Math.cos(angle) * scaled;
      this.joyY = Math.sin(angle) * scaled;
      // Auto-sprint on outer rim only on foot (FIFA has its own dedicated Scatto button for stamina control)
      this.joyAutoSprint = !this.ctx.inFootballMatch && norm >= 0.86;
    }
    this.joyBase.classList.add('active');
    this.joyBase.classList.toggle('sprinting', this.joyAutoSprint);
  }

  private updateSteerButtons(clientX: number) {
    const rect = this.steerPad.getBoundingClientRect();
    const rel = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1; // -1 left .. +1 right
    const dead = 0.06;
    if (Math.abs(rel) < dead) {
      this.steerVal = 0;
    } else {
      const mag = Math.min(1, (Math.abs(rel) - dead) / (1 - dead));
      // Outer button halves feel snappy and reach full lock cleanly
      this.steerVal = Math.sign(rel) * Math.min(1, mag * 1.32);
    }
    this.steerLeftBtn.classList.toggle('pressed', this.steerVal < -0.1);
    this.steerRightBtn.classList.toggle('pressed', this.steerVal > 0.1);
  }

  private updateSteerStick(clientX: number) {
    const rect = this.steerStickTrack.getBoundingClientRect();
    const halfTravel = Math.max(24, rect.width * 0.5 - 30);
    const center = rect.left + rect.width * 0.5;
    const rawDx = clientX - center;
    const clampedDx = Math.max(-halfTravel, Math.min(halfTravel, rawDx));
    this.steerStickKnob.style.transform = `translate3d(${clampedDx.toFixed(1)}px, 0px, 0)`;

    const norm = clampedDx / halfTravel;
    const dead = 0.06;
    if (Math.abs(norm) < dead) {
      this.steerVal = 0;
    } else {
      const scaled = (Math.abs(norm) - dead) / (1 - dead);
      // Slight gentle curve for fine highway steering + full authority at lock
      this.steerVal = Math.sign(norm) * Math.min(1, Math.pow(scaled, 1.15));
    }
  }

  private resetAllPointers = () => {
    this.joyPointerId = null;
    this.joyX = 0;
    this.joyY = 0;
    this.joyAutoSprint = false;
    this.joyStick.style.transform = 'translate3d(0px, 0px, 0)';
    this.joyBase.classList.remove('active', 'sprinting');

    this.steerPointerId = null;
    this.steerStickPointerId = null;
    this.steerVal = 0;
    this.steerLeftBtn.classList.remove('pressed');
    this.steerRightBtn.classList.remove('pressed');
    this.steerStickTrack.classList.remove('active');
    this.steerStickKnob.style.transform = 'translate3d(0px, 0px, 0)';

    this.lookPointerId = null;
    this.firePointerId = null;
    this.holdingFire = false;
    this.holdingGas = false;
    this.holdingBrake = false;
    this.holdingHandbrake = false;
    this.holdingNitro = false;
    this.holdPointerCleanup.forEach((resetFn) => (resetFn as unknown as () => void)());

    this.fifaShootPointerId = null;
    this.holdingFifaShoot = false;
    this.fifaSprintPointerId = null;
    this.holdingFifaSprint = false;
    this.qFifaShootPressed = false;
    this.qFifaPass = false;
    this.qFifaLob = false;

    this.root.querySelectorAll('.pressed').forEach((el) => el.classList.remove('pressed'));
  };

  setMode(mode: TouchModeSetting) {
    if (this.mode === mode) return;
    this.mode = mode;
    this.syncVisibility();
  }

  setSteerMode(steerMode: TouchSteerMode) {
    if (this.steerMode === steerMode) return;
    this.steerMode = steerMode;
    this.steerPointerId = null;
    this.steerStickPointerId = null;
    this.steerVal = 0;
    this.steerLeftBtn.classList.remove('pressed');
    this.steerRightBtn.classList.remove('pressed');
    this.steerStickTrack.classList.remove('active');
    this.steerStickKnob.style.transform = 'translate3d(0px, 0px, 0)';
    this.root.classList.toggle('steer-mode-stick', steerMode === 'stick');
  }

  setContext(next: TouchContext) {
    const nextFootball = !!next.inFootballMatch;
    const prevFootball = !!this.ctx.inFootballMatch;
    const nextFulltime = !!next.footballFulltime;
    const prevFulltime = !!this.ctx.footballFulltime;

    const vehicleChanged = next.inVehicle !== this.ctx.inVehicle;
    const footballChanged = nextFootball !== prevFootball;
    const modalChanged =
      next.paused !== this.ctx.paused ||
      next.gameOver !== this.ctx.gameOver ||
      nextFulltime !== prevFulltime;
    const boardChanged = next.canBoard !== this.ctx.canBoard;
    const camChanged = next.cameraMode !== this.ctx.cameraMode;
    this.ctx = next;

    if (vehicleChanged || footballChanged || modalChanged) {
      this.resetAllPointers();
      if (next.inVehicle || nextFootball) {
        this.aimToggled = false;
        this.aimBtn.classList.remove('toggled');
      }
      this.root.classList.toggle('in-vehicle', next.inVehicle && !nextFootball);
      this.root.classList.toggle('in-football', nextFootball);
      this.syncVisibility();
    }
    if (boardChanged) {
      this.boardBtn.classList.toggle('ready', next.canBoard);
    }
    if (camChanged) {
      const camLabel = CAMERA_SHORT[next.cameraMode];
      this.cameraLabelEl.textContent = camLabel;
      this.cameraLabelEl.parentElement?.setAttribute('aria-label', `Cambia visuale: ${camLabel}`);
      if (next.cameraMode === 'top' && this.aimToggled) {
        this.aimToggled = false;
        this.aimBtn.classList.remove('toggled');
      }
      this.aimBtn.classList.toggle('dim', next.cameraMode === 'top');
    }

    // Update live Nitro (NOS) charge indicator in vehicle mode
    if (next.inVehicle && !nextFootball) {
      const nosPct = Math.round(Math.max(0, Math.min(1, next.nosRatio ?? 0)) * 100);
      const nosActive = !!next.nosActive;
      if (nosPct !== this.lastNosPct) {
        this.lastNosPct = nosPct;
        this.nitroFillEl.style.height = `${nosPct}%`;
        this.nitroBtn.classList.toggle('depleted', nosPct < 6);
      }
      if (nosActive !== this.lastNosActive) {
        this.lastNosActive = nosActive;
        this.nitroBtn.classList.toggle('active-nos', nosActive);
      }
    }

    // Update FIFA '98 contextual button labels & shot power charge ring
    if (nextFootball && !nextFulltime) {
      const hasBall = !!next.footballHasBall;
      if (hasBall !== this.lastFifaHasBall) {
        this.lastFifaHasBall = hasBall;
        this.fifaShootLabelEl.textContent = hasBall ? 'Tira' : 'Scivol.';
        this.fifaPassLabelEl.textContent = hasBall ? 'Passa' : 'Cambia';
        this.fifaLobLabelEl.textContent = hasBall ? 'Lancio' : 'Press';
        this.fifaShootBtn.classList.toggle('has-ball', hasBall);
      }
      const pwrPct = Math.round(Math.max(0, Math.min(1, next.footballShotPower ?? 0)) * 100);
      if (pwrPct !== this.lastFifaPowerPct) {
        this.lastFifaPowerPct = pwrPct;
        const offset = FIFA_POWER_RING_CIRCUMFERENCE * (1 - pwrPct / 100);
        this.fifaPowerRingEl.style.strokeDashoffset = offset.toFixed(1);
        this.fifaPowerRingEl.style.stroke =
          pwrPct > 78 ? '#ef4444' : pwrPct > 45 ? '#facc15' : '#4ade80';
      }
    }
  }

  private syncVisibility() {
    const enabled = this.mode === 'on' || (this.mode === 'auto' && (this.deviceHasTouch || this.userTouched));
    const inFootball = !!this.ctx.inFootballMatch;
    const hideForFulltime = inFootball && !!this.ctx.footballFulltime;
    const showOverlay = enabled && !this.ctx.paused && !this.ctx.gameOver && !hideForFulltime;
    const showLookZone = showOverlay && !inFootball;

    this._visible = enabled;
    this.root.classList.toggle('show', showOverlay);
    this.root.setAttribute('aria-hidden', String(!showOverlay));
    this.lookZone.classList.toggle('show', showLookZone);
    this.lookZone.setAttribute('aria-hidden', String(!showLookZone));

    if (typeof document !== 'undefined') {
      document.body.classList.toggle('touch-active', enabled);
      document.body.classList.toggle('touch-in-vehicle', enabled && !!this.ctx.inVehicle && !inFootball);
      document.body.classList.toggle('touch-in-football', enabled && inFootball);
    }
  }

  /** Whether touch mode is enabled (even if temporarily hidden behind pause menu) */
  get enabled(): boolean {
    return this._visible;
  }

  /** Whether touch controls are currently shown on screen */
  get visible(): boolean {
    return this.root.classList.contains('show');
  }

  /** Consume accumulated drag-to-look pixel deltas for this frame */
  drainLook(): { dx: number; dy: number } {
    this._lookOut.dx = this.lookDX;
    this._lookOut.dy = this.lookDY;
    this.lookDX = 0;
    this.lookDY = 0;
    return this._lookOut;
  }

  /** Poll current touch state & consume one-shot button taps */
  poll(): TouchFrame {
    const f = this._frame;
    const moving = Math.hypot(this.joyX, this.joyY) > 0.05;
    f.active =
      this.hadActivityThisFrame ||
      moving ||
      this.holdingFire ||
      this.holdingGas ||
      this.holdingBrake ||
      this.holdingHandbrake ||
      this.holdingNitro ||
      this.holdingFifaShoot ||
      this.holdingFifaSprint ||
      Math.abs(this.steerVal) > 0.05 ||
      this.lookPointerId !== null;
    f.moveX = this.joyX;
    f.moveY = this.joyY;
    f.steer = this.steerVal;
    f.throttle = this.holdingGas ? 1 : 0;
    f.brake = this.holdingBrake ? 1 : 0;
    f.handbrake = this.holdingHandbrake;
    f.boost = this.holdingNitro;
    f.fire = this.holdingFire;
    f.aim = this.aimToggled && this.ctx.cameraMode !== 'top';
    f.sprint = this.joyAutoSprint || (this.sprintToggled && moving);
    f.interactPressed = this.qInteract;
    f.reloadPressed = this.qReload;
    f.cameraPressed = this.qCamera;
    f.mapPressed = this.qMap;
    f.pausePressed = this.qPause;
    f.footballPassPressed = this.qFifaPass;
    f.footballShootHeld = this.holdingFifaShoot;
    f.footballShootPressed = this.qFifaShootPressed;
    f.footballLobPressed = this.qFifaLob;
    f.footballSprintHeld = this.holdingFifaSprint;

    this.qInteract = false;
    this.qReload = false;
    this.qCamera = false;
    this.qMap = false;
    this.qPause = false;
    this.qFifaPass = false;
    this.qFifaShootPressed = false;
    this.qFifaLob = false;
    this.hadActivityThisFrame = false;
    return f;
  }

  dispose() {
    window.removeEventListener('pointerdown', this.onGlobalPointerDown, { capture: true });
    window.removeEventListener('pointerup', this.onGlobalPointerEnd);
    window.removeEventListener('pointercancel', this.onGlobalPointerEnd);
    window.removeEventListener('blur', this.resetAllPointers);
    this.holdPointerCleanup.clear();
    this.lookZone.remove();
    this.root.remove();
    document.body.classList.remove('touch-active', 'touch-in-vehicle', 'touch-in-football');
  }
}
