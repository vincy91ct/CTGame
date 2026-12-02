/** Multi-touch mobile & tablet virtual controls (virtual thumbstick, drag-to-look, driving pedals, combat cluster) */
import type { GameSettings } from '../game/Settings';

export type TouchModeSetting = GameSettings['touchControls'];

export interface TouchContext {
  inVehicle: boolean;
  canBoard: boolean;
  cameraMode: GameSettings['cameraMode'];
  paused: boolean;
  gameOver: boolean;
}

export interface TouchFrame {
  active: boolean;
  moveX: number;
  moveY: number;
  steer: number;
  throttle: number;
  brake: number;
  handbrake: boolean;
  fire: boolean;
  aim: boolean;
  sprint: boolean;
  interactPressed: boolean;
  reloadPressed: boolean;
  cameraPressed: boolean;
  mapPressed: boolean;
  pausePressed: boolean;
}

const CAMERA_SHORT: Record<GameSettings['cameraMode'], string> = {
  top: 'Alto',
  third: '3ª',
  first: '1ª',
};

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
  private root: HTMLDivElement;
  private lookZone: HTMLDivElement;
  private joyBase: HTMLDivElement;
  private joyStick: HTMLDivElement;
  private driveLeftCluster: HTMLDivElement;
  private footRightCluster: HTMLDivElement;
  private driveRightCluster: HTMLDivElement;
  private steerPad: HTMLDivElement;
  private steerLeftBtn: HTMLButtonElement;
  private steerRightBtn: HTMLButtonElement;
  private fireBtn: HTMLButtonElement;
  private aimBtn: HTMLButtonElement;
  private sprintBtn: HTMLButtonElement;
  private boardBtn: HTMLButtonElement;
  private cameraLabelEl: HTMLSpanElement;

  private mode: TouchModeSetting = 'auto';
  private deviceHasTouch = detectTouchCapability();
  private userTouched = false;
  private _visible = false;
  private ctx: TouchContext = {
    inVehicle: false,
    canBoard: false,
    cameraMode: 'top',
    paused: false,
    gameOver: false,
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

  // Edge-triggered button queues
  private qInteract = false;
  private qReload = false;
  private qCamera = false;
  private qMap = false;
  private qPause = false;
  private hadActivityThisFrame = false;

  private _frame: TouchFrame = {
    active: false,
    moveX: 0,
    moveY: 0,
    steer: 0,
    throttle: 0,
    brake: 0,
    handbrake: false,
    fire: false,
    aim: false,
    sprint: false,
    interactPressed: false,
    reloadPressed: false,
    cameraPressed: false,
    mapPressed: false,
    pausePressed: false,
  };

  private onTouchActivity?: () => void;

  constructor(container: HTMLElement, mode: TouchModeSetting, onTouchActivity?: () => void) {
    this.mode = mode;
    this.onTouchActivity = onTouchActivity;

    this.root = document.createElement('div');
    this.root.id = 'touchControls';
    this.root.className = 'touch-controls';
    this.root.setAttribute('aria-hidden', 'true');
    this.root.innerHTML = `
      <div class="touch-look-zone" id="touchLookZone" data-hud-interactive="1"></div>

      <div class="touch-top-bar" data-hud-interactive="1">
        <button type="button" class="touch-mini-btn" data-tbtn="camera" aria-label="Cambia visuale">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
          <span class="touch-mini-label" id="touchCamLabel">Alto</span>
        </button>
        <button type="button" class="touch-mini-btn" data-tbtn="map" aria-label="Apri mappa di Catania">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/></svg>
          <span class="touch-mini-label">Mappa</span>
        </button>
        <button type="button" class="touch-mini-btn" data-tbtn="pause" aria-label="Pausa">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1.2"/><rect x="14" y="4" width="4" height="16" rx="1.2"/></svg>
          <span class="touch-mini-label">Pausa</span>
        </button>
      </div>

      <!-- Left thumb zone: on-foot analog joystick -->
      <div class="touch-left-foot" id="touchLeftFoot" data-hud-interactive="1">
        <div class="touch-joy-base" id="touchJoyBase">
          <span class="touch-joy-tick n"></span>
          <span class="touch-joy-tick s"></span>
          <span class="touch-joy-tick w"></span>
          <span class="touch-joy-tick e"></span>
          <div class="touch-joy-stick" id="touchJoyStick"></div>
        </div>
      </div>

      <!-- Left thumb zone: driving steering controls -->
      <div class="touch-left-drive" id="touchLeftDrive" data-hud-interactive="1">
        <div class="touch-steer-pad" id="touchSteerPad">
          <button type="button" class="touch-btn touch-steer-btn" id="touchSteerLeft" aria-label="Sterza a sinistra">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <button type="button" class="touch-btn touch-steer-btn" id="touchSteerRight" aria-label="Sterza a destra">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
          </button>
        </div>
      </div>

      <!-- Right thumb zone: on-foot combat & vehicle boarding -->
      <div class="touch-right-foot" id="touchRightFoot" data-hud-interactive="1">
        <button type="button" class="touch-btn touch-board-btn" id="touchBoardBtn" data-tbtn="interact" aria-label="Sali sul veicolo">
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

      <!-- Right thumb zone: driving pedals & exit -->
      <div class="touch-right-drive" id="touchRightDrive" data-hud-interactive="1">
        <button type="button" class="touch-btn touch-action-sm touch-exit-btn" data-tbtn="interact" aria-label="Scendi dal veicolo">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
          <span>Scendi</span>
        </button>
        <button type="button" class="touch-btn touch-action-sm touch-drift-btn" data-hold="handbrake" aria-label="Freno a mano">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M10 15V9h2.5a2 2 0 0 1 0 4H10"/></svg>
          <span>Drift</span>
        </button>
        <button type="button" class="touch-btn touch-pedal brake" data-hold="brake" aria-label="Freno e retromarcia">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
          <span>Freno</span>
        </button>
        <button type="button" class="touch-btn touch-pedal gas" data-hold="gas" aria-label="Acceleratore">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>
          <span>Gas</span>
        </button>
      </div>
    `;
    container.appendChild(this.root);

    this.lookZone = this.root.querySelector('#touchLookZone')!;
    this.joyBase = this.root.querySelector('#touchJoyBase')!;
    this.joyStick = this.root.querySelector('#touchJoyStick')!;
    this.driveLeftCluster = this.root.querySelector('#touchLeftDrive')!;
    this.footRightCluster = this.root.querySelector('#touchRightFoot')!;
    this.driveRightCluster = this.root.querySelector('#touchRightDrive')!;
    this.steerPad = this.root.querySelector('#touchSteerPad')!;
    this.steerLeftBtn = this.root.querySelector('#touchSteerLeft')!;
    this.steerRightBtn = this.root.querySelector('#touchSteerRight')!;
    this.fireBtn = this.root.querySelector('#touchFireBtn')!;
    this.aimBtn = this.root.querySelector('#touchAimBtn')!;
    this.sprintBtn = this.root.querySelector('#touchSprintBtn')!;
    this.boardBtn = this.root.querySelector('#touchBoardBtn')!;
    this.cameraLabelEl = this.root.querySelector('#touchCamLabel')!;

    this.bindEvents();
    this.syncVisibility();
  }

  private bindEvents() {
    // Auto-detect real physical touch input (mobile/tablet or touching a 2-in-1 screen)
    window.addEventListener('pointerdown', this.onGlobalPointerDown, { passive: true, capture: true });
    window.addEventListener('blur', this.resetAllPointers);

    // 1. Virtual joystick (left thumb on foot)
    this.joyBase.addEventListener('pointerdown', (e) => {
      if (this.joyPointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();
      this.markActivity();
      this.joyPointerId = e.pointerId;
      this.joyBase.setPointerCapture?.(e.pointerId);
      const rect = this.joyBase.getBoundingClientRect();
      this.joyCenterX = rect.left + rect.width * 0.5;
      this.joyCenterY = rect.top + rect.height * 0.5;
      this.joyMaxRadius = Math.max(32, rect.width * 0.36);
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

    // 2. Steering pad (left thumb driving — supports continuous left/right slide without lifting)
    this.steerPad.addEventListener('pointerdown', (e) => {
      if (this.steerPointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();
      this.markActivity();
      this.steerPointerId = e.pointerId;
      this.steerPad.setPointerCapture?.(e.pointerId);
      this.updateSteer(e.clientX);
    });
    this.steerPad.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.steerPointerId) return;
      e.preventDefault();
      this.markActivity();
      this.updateSteer(e.clientX);
    });
    const endSteer = (e: PointerEvent) => {
      if (e.pointerId !== this.steerPointerId) return;
      this.steerPointerId = null;
      this.steerVal = 0;
      this.steerLeftBtn.classList.remove('pressed');
      this.steerRightBtn.classList.remove('pressed');
    };
    this.steerPad.addEventListener('pointerup', endSteer);
    this.steerPad.addEventListener('pointercancel', endSteer);
    this.steerPad.addEventListener('lostpointercapture', endSteer);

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
      this.fireBtn.setPointerCapture?.(e.pointerId);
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

    // 4. Open-canvas look zone (right thumb drag anywhere outside buttons)
    this.lookZone.addEventListener('pointerdown', (e) => {
      if (this.lookPointerId !== null) return;
      e.preventDefault();
      this.markActivity();
      this.lookPointerId = e.pointerId;
      this.lookLastX = e.clientX;
      this.lookLastY = e.clientY;
      this.lookZone.setPointerCapture?.(e.pointerId);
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

    // 5. Holdable pedals (gas, brake, handbrake)
    this.root.querySelectorAll<HTMLButtonElement>('[data-hold]').forEach((btn) => {
      const kind = btn.dataset.hold as 'gas' | 'brake' | 'handbrake';
      let pid: number | null = null;
      const setHeld = (down: boolean) => {
        btn.classList.toggle('pressed', down);
        if (kind === 'gas') this.holdingGas = down;
        else if (kind === 'brake') this.holdingBrake = down;
        else if (kind === 'handbrake') this.holdingHandbrake = down;
      };
      btn.addEventListener('pointerdown', (e) => {
        if (pid !== null) return;
        e.preventDefault();
        e.stopPropagation();
        this.markActivity();
        pid = e.pointerId;
        btn.setPointerCapture?.(e.pointerId);
        setHeld(true);
      });
      const release = (e: PointerEvent) => {
        if (e.pointerId !== pid) return;
        pid = null;
        setHeld(false);
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', release);
    });

    // 6. Tap / toggle buttons (interact, reload, aim, sprint, camera, pause)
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
      this.joyAutoSprint = norm >= 0.86;
    }
    this.joyBase.classList.add('active');
    this.joyBase.classList.toggle('sprinting', this.joyAutoSprint);
  }

  private updateSteer(clientX: number) {
    const rect = this.steerPad.getBoundingClientRect();
    const rel = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1; // -1 left .. +1 right
    const dead = 0.08;
    if (Math.abs(rel) < dead) {
      this.steerVal = 0;
    } else {
      const mag = Math.min(1, (Math.abs(rel) - dead) / (1 - dead));
      // Make outer button zones feel snappy and full-lock
      this.steerVal = Math.sign(rel) * Math.min(1, mag * 1.28);
    }
    this.steerLeftBtn.classList.toggle('pressed', this.steerVal < -0.1);
    this.steerRightBtn.classList.toggle('pressed', this.steerVal > 0.1);
  }

  private resetAllPointers = () => {
    this.joyPointerId = null;
    this.joyX = 0;
    this.joyY = 0;
    this.joyAutoSprint = false;
    this.joyStick.style.transform = 'translate3d(0px, 0px, 0)';
    this.joyBase.classList.remove('active', 'sprinting');

    this.steerPointerId = null;
    this.steerVal = 0;
    this.steerLeftBtn.classList.remove('pressed');
    this.steerRightBtn.classList.remove('pressed');

    this.lookPointerId = null;
    this.firePointerId = null;
    this.holdingFire = false;
    this.holdingGas = false;
    this.holdingBrake = false;
    this.holdingHandbrake = false;
    this.root.querySelectorAll('.pressed').forEach((el) => el.classList.remove('pressed'));
  };

  setMode(mode: TouchModeSetting) {
    if (this.mode === mode) return;
    this.mode = mode;
    this.syncVisibility();
  }

  setContext(next: TouchContext) {
    const vehicleChanged = next.inVehicle !== this.ctx.inVehicle;
    const modalChanged = next.paused !== this.ctx.paused || next.gameOver !== this.ctx.gameOver;
    const boardChanged = next.canBoard !== this.ctx.canBoard;
    const camChanged = next.cameraMode !== this.ctx.cameraMode;
    this.ctx = next;

    if (vehicleChanged || modalChanged) {
      this.resetAllPointers();
      if (next.inVehicle) {
        this.aimToggled = false;
        this.aimBtn.classList.remove('toggled');
      }
      this.root.classList.toggle('in-vehicle', next.inVehicle);
      this.syncVisibility();
    }
    if (boardChanged) {
      this.boardBtn.classList.toggle('ready', next.canBoard);
    }
    if (camChanged) {
      this.cameraLabelEl.textContent = CAMERA_SHORT[next.cameraMode];
      if (next.cameraMode === 'top' && this.aimToggled) {
        this.aimToggled = false;
        this.aimBtn.classList.remove('toggled');
      }
      this.aimBtn.classList.toggle('dim', next.cameraMode === 'top');
    }
  }

  private syncVisibility() {
    const enabled = this.mode === 'on' || (this.mode === 'auto' && (this.deviceHasTouch || this.userTouched));
    const showOverlay = enabled && !this.ctx.paused && !this.ctx.gameOver;
    this._visible = enabled;
    this.root.classList.toggle('show', showOverlay);
    this.root.setAttribute('aria-hidden', String(!showOverlay));
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('touch-active', enabled);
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
      Math.abs(this.steerVal) > 0.05 ||
      this.lookPointerId !== null;
    f.moveX = this.joyX;
    f.moveY = this.joyY;
    f.steer = this.steerVal;
    f.throttle = this.holdingGas ? 1 : 0;
    f.brake = this.holdingBrake ? 1 : 0;
    f.handbrake = this.holdingHandbrake;
    f.fire = this.holdingFire;
    f.aim = this.aimToggled && this.ctx.cameraMode !== 'top';
    f.sprint = this.joyAutoSprint || (this.sprintToggled && moving);
    f.interactPressed = this.qInteract;
    f.reloadPressed = this.qReload;
    f.cameraPressed = this.qCamera;
    f.mapPressed = this.qMap;
    f.pausePressed = this.qPause;

    this.qInteract = false;
    this.qReload = false;
    this.qCamera = false;
    this.qMap = false;
    this.qPause = false;
    this.hadActivityThisFrame = false;
    return f;
  }

  dispose() {
    window.removeEventListener('pointerdown', this.onGlobalPointerDown, { capture: true });
    window.removeEventListener('blur', this.resetAllPointers);
    this.root.remove();
    document.body.classList.remove('touch-active');
  }
}
