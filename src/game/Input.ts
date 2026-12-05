/** Keyboard + mouse state tracker (Pointer Lock + virtual cursor + strict mouse priority) */
export class Input {
  private keys = new Set<string>();
  private pressSet = new Set<string>();

  /** cursore: reale se sbloccato, virtuale (accumulato dai delta) se il pointer lock è attivo */
  mouseX = 0;
  mouseY = 0;
  mouseIn = false;
  leftMouseDown = false;
  rightMouseDown = false;

  /** true quando il pointer lock è attivo */
  locked = false;
  /** true se l'ultima richiesta di lock è fallita (es. iframe senza allow-pointer-lock) */
  lockFailed = false;
  /** consente di ruotare la visuale col mouse anche prima/senza Pointer Lock (quando enabled=true) */
  allowUnlockedLook = true;
  /** se false, il pointer lock viene richiesto esplicitamente da Game.ts sul canvas */
  autoLock = false;
  /** finestra (ms) in cui il mouse mantiene priorità esclusiva su gamepad/touch dopo un movimento */
  mousePriorityMs = 800;
  /** chiamato quando il lock cambia */
  onLockChange?: (locked: boolean) => void;

  private _enabled = true;
  private leftClickQueued = false;
  private suppressedButtonsMask = 0;
  private lookDX = 0;
  private lookDY = 0;
  private wheelDeltaY = 0;
  private _look = { dx: 0, dy: 0 };
  private _hadKeyboardMouseActivity = false;
  private _mouseMovedThisFrame = false;
  private _lastMouseMoveTime = -1e9;
  private lastTouchTime = -1e9;
  private lastMouseX: number | null = null;
  private lastMouseY: number | null = null;
  private lockGraceUntil = 0;
  private unadjustedUnsupported = false;
  private lockTarget: HTMLElement | null = null;
  private readonly lockSupported =
    typeof document !== 'undefined' && 'requestPointerLock' in document.documentElement;

  /** True if left mouse button is held OR was clicked rapidly since the previous frame */
  get leftTriggerActive(): boolean {
    return this.leftMouseDown || this.leftClickQueued;
  }

  /** quando false (menu di pausa) non si registra nulla; uscire dal lock è automatico */
  get enabled() { return this._enabled; }
  set enabled(v: boolean) {
    this._enabled = v;
    if (!v) {
      this.exitLock();
      this.lookDX = 0;
      this.lookDY = 0;
      this.lastMouseX = null;
      this.lastMouseY = null;
    }
  }

  /** true se il mouse si è mosso nel frame corrente */
  get mouseMovedThisFrame() { return this._mouseMovedThisFrame; }

  /** timestamp (performance.now) dell'ultimo movimento valido del mouse */
  get lastMouseMoveTime() { return this._lastMouseMoveTime; }

  constructor() {
    window.addEventListener('touchstart', this.onTouchStart, { passive: true, capture: true });
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('pointerlockerror', this.onPointerLockError);
    window.addEventListener('pointermove', this.onPointerMove);
    document.addEventListener('mousemove', this.onLockedMouseMove);
    window.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('contextmenu', this.onContextMenu);
  }

  private onWheel = (e: WheelEvent) => {
    if (!this._enabled) return;
    if (Math.abs(e.deltaY) >= 1) {
      this.wheelDeltaY += e.deltaY;
      this._hadKeyboardMouseActivity = true;
    }
  };

  private onTouchStart = () => {
    this.lastTouchTime = performance.now();
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (!this._enabled) return;
    if (e.repeat) return;
    this._hadKeyboardMouseActivity = true;
    this.keys.add(e.code);
    this.pressSet.add(e.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  // ---- Pointer lock lifecycle ----
  private onPointerLockChange = () => {
    const target = this.lockTarget;
    this.locked = target ? document.pointerLockElement === target : !!document.pointerLockElement;
    this.lockGraceUntil = performance.now() + 60; // filtra solo spike nei primi 60ms
    this.lookDX = 0;
    this.lookDY = 0;
    this.lastMouseX = null;
    this.lastMouseY = null;
    if (this.locked) {
      this.lockFailed = false;
      this.suppressedButtonsMask = 0;
      if (!this.mouseIn) {
        this.mouseX = window.innerWidth / 2;
        this.mouseY = window.innerHeight / 2;
      }
      this.mouseIn = true;
    } else {
      this.leftMouseDown = false;
      this.rightMouseDown = false;
      this.suppressedButtonsMask = 0;
    }
    this.onLockChange?.(this.locked);
  };

  private onPointerLockError = () => {
    this.lockFailed = true;
  };

  private static buttonBit(button: number): number {
    if (button === 0) return 1;
    if (button === 2) return 2;
    return 0;
  }

  private isInteractiveTarget(target: EventTarget | null): boolean {
    if (document.pointerLockElement) return false;
    const el = target as HTMLElement | null;
    return !!el?.closest?.('button, [data-hud-interactive]');
  }

  private syncMouseButtonsFromMask(buttons: number, clearReleased = false) {
    if (typeof buttons !== 'number' || !Number.isFinite(buttons)) return;
    // Clear suppressed flags once the physical button is released
    this.suppressedButtonsMask &= buttons;

    const leftBitDown = (buttons & 1) !== 0 && (this.suppressedButtonsMask & 1) === 0;
    const rightBitDown = (buttons & 2) !== 0 && (this.suppressedButtonsMask & 2) === 0;

    if (leftBitDown) {
      if (!this.leftMouseDown) this.leftClickQueued = true;
      this.leftMouseDown = true;
    } else if (clearReleased) {
      this.leftMouseDown = false;
    }

    if (rightBitDown) {
      this.rightMouseDown = true;
    } else if (clearReleased) {
      this.rightMouseDown = false;
    }
  }

  private applyMouseDownEvent(e: { button: number; buttons?: number; clientX: number; clientY: number; target: EventTarget | null }) {
    if (!this._enabled) return;
    const bit = Input.buttonBit(e.button);
    if (this.isInteractiveTarget(e.target)) {
      if (bit) this.suppressedButtonsMask |= bit;
      return;
    }
    if (bit) this.suppressedButtonsMask &= ~bit;

    this._hadKeyboardMouseActivity = true;
    this._mouseMovedThisFrame = true;
    this._lastMouseMoveTime = performance.now();

    if (!document.pointerLockElement) {
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.mouseIn = true;
      if (this.autoLock) this.requestLock();
    }

    if (e.button === 0) {
      this.leftMouseDown = true;
      this.leftClickQueued = true;
    } else if (e.button === 2) {
      this.rightMouseDown = true;
    }

    if (typeof e.buttons === 'number') {
      this.syncMouseButtonsFromMask(e.buttons, false);
    }
  }

  private applyMouseUpEvent(e: { button: number; buttons?: number }) {
    const bit = Input.buttonBit(e.button);
    if (bit) this.suppressedButtonsMask &= ~bit;
    if (e.button === 0) this.leftMouseDown = false;
    else if (e.button === 2) this.rightMouseDown = false;

    if (typeof e.buttons === 'number') {
      this.suppressedButtonsMask &= e.buttons;
      if ((e.buttons & 1) === 0 && e.button === 0) this.leftMouseDown = false;
      if ((e.buttons & 2) === 0 && e.button === 2) this.rightMouseDown = false;
    }
  }

  // ---- Mouse sbloccato: delta puliti da clientX/clientY ----
  private onPointerMove = (e: PointerEvent) => {
    if (!this._enabled || e.pointerType === 'touch') return;
    if (document.pointerLockElement) return; // gestito da onLockedMouseMove
    if (performance.now() - this.lastTouchTime < 450) return;

    // Never clear held buttons on synthetic move events (buttons===0 can fire during lock transitions)
    if (e.buttons) this.syncMouseButtonsFromMask(e.buttons, false);

    const dx = this.lastMouseX !== null ? e.clientX - this.lastMouseX : 0;
    const dy = this.lastMouseY !== null ? e.clientY - this.lastMouseY : 0;

    this.mouseX = e.clientX;
    this.mouseY = e.clientY;
    this.mouseIn = true;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;

    if (dx === 0 && dy === 0) return;

    this.markMouseActivity(dx, dy);

    if (this.allowUnlockedLook || !this.lockSupported || this.lockFailed) {
      this.addLook(dx, dy);
    }
  };

  // ---- Mouse bloccato: delta relativi hardware + cursore virtuale ----
  private onLockedMouseMove = (e: MouseEvent) => {
    if (!this._enabled || !document.pointerLockElement) return;
    // Chromium fires synthetic mousemove with e.buttons===0 after pointer lock re-centering; never clear held buttons here
    if (e.buttons) this.syncMouseButtonsFromMask(e.buttons, false);

    const dx = Number.isFinite(e.movementX) ? e.movementX : 0;
    const dy = Number.isFinite(e.movementY) ? e.movementY : 0;
    if (dx === 0 && dy === 0) return;

    this.markMouseActivity(dx, dy);

    if (this.addLook(dx, dy)) {
      this.mouseX = Math.min(window.innerWidth, Math.max(0, this.mouseX + dx));
      this.mouseY = Math.min(window.innerHeight, Math.max(0, this.mouseY + dy));
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'touch') {
      this.lastTouchTime = performance.now();
      return;
    }
    this.applyMouseDownEvent(e);
  };

  private onPointerUp = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    this.applyMouseUpEvent(e);
  };

  // Chorded mouse buttons (e.g. pressing LMB while holding RMB) fire mousedown/mouseup without pointerdown/pointerup per W3C Pointer Events spec
  private onMouseDown = (e: MouseEvent) => {
    if (performance.now() - this.lastTouchTime < 450) return;
    this.applyMouseDownEvent(e);
  };

  private onMouseUp = (e: MouseEvent) => {
    if (performance.now() - this.lastTouchTime < 450) return;
    this.applyMouseUpEvent(e);
  };

  private onBlur = () => {
    this.keys.clear();
    this.pressSet.clear();
    this.leftMouseDown = false;
    this.rightMouseDown = false;
    this.leftClickQueued = false;
    this.suppressedButtonsMask = 0;
    this.lookDX = 0;
    this.lookDY = 0;
    this.wheelDeltaY = 0;
    this.lastMouseX = null;
    this.lastMouseY = null;
  };

  private onContextMenu = (e: MouseEvent) => {
    if (!this._enabled) return;
    e.preventDefault();
  };

  private markMouseActivity(dx: number, dy: number) {
    if (Math.abs(dx) >= 0.5 || Math.abs(dy) >= 0.5) {
      this._hadKeyboardMouseActivity = true;
      this._mouseMovedThisFrame = true;
      this._lastMouseMoveTime = performance.now();
    }
  }

  /** Accumula i delta di sguardo filtrando i salti spuri. Ritorna true se accettato. */
  private addLook(dx: number, dy: number): boolean {
    const maxSpike = performance.now() < this.lockGraceUntil ? 120 : 500;
    if (Math.abs(dx) > maxSpike || Math.abs(dy) > maxSpike) return false;
    this.lookDX += dx;
    this.lookDY += dy;
    return true;
  }

  /** true se il mouse ha priorità attiva su tutti gli altri dispositivi di controllo */
  isMousePriorityActive(now = performance.now()): boolean {
    return this._mouseMovedThisFrame || (now - this._lastMouseMoveTime < this.mousePriorityMs);
  }

  /** Imposta l'elemento da bloccare (es. renderer.domElement) */
  attach(el: HTMLElement) { this.lockTarget = el; }

  /** Richiede il pointer lock (va chiamato da un gesto utente: click/tasto) */
  requestLock(el?: HTMLElement) {
    if (!this._enabled || !this.lockSupported || document.pointerLockElement) return;
    const target = el ?? this.lockTarget ?? document.documentElement;
    const requestStandard = () => {
      try {
        const r2: any = target.requestPointerLock();
        r2?.catch?.(() => { this.lockFailed = true; });
      } catch {
        this.lockFailed = true;
      }
    };

    if (this.unadjustedUnsupported) {
      requestStandard();
      return;
    }

    try {
      const r: any = (target as any).requestPointerLock({ unadjustedMovement: true });
      if (r && typeof r.catch === 'function') {
        r.catch((err: any) => {
          if (err?.name === 'NotSupportedError') {
            this.unadjustedUnsupported = true;
            requestStandard();
          } else {
            this.lockFailed = true;
          }
        });
      }
    } catch {
      this.unadjustedUnsupported = true;
      requestStandard();
    }
  }

  exitLock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  down(code: string) { return this.keys.has(code); }

  /** returns true exactly once per press (per frame) */
  pressed(code: string) {
    if (this.pressSet.has(code)) { this.pressSet.delete(code); return true; }
    return false;
  }

  /** whether genuine keyboard or mouse activity happened since the last frame */
  consumeKeyboardMouseActivity(): boolean {
    const v = this._hadKeyboardMouseActivity;
    this._hadKeyboardMouseActivity = false;
    return v;
  }

  /** called once per frame at the end of the update loop */
  frameEnd() {
    this.pressSet.clear();
    this.leftClickQueued = false;
    this._mouseMovedThisFrame = false;
  }

  /** drop all pressed state — used when the pause menu opens/closes */
  clear() {
    this.keys.clear();
    this.pressSet.clear();
    this.leftMouseDown = false;
    this.rightMouseDown = false;
    this.leftClickQueued = false;
    this.suppressedButtonsMask = 0;
    this.lookDX = 0;
    this.lookDY = 0;
    this.wheelDeltaY = 0;
    this.lastMouseX = null;
    this.lastMouseY = null;
    this._hadKeyboardMouseActivity = false;
    this._mouseMovedThisFrame = false;
    if (!this.locked) this.mouseIn = false;
  }

  /** accumulated mouse-look deltas — consumed once per frame */
  drainLook(): { dx: number; dy: number } {
    this._look.dx = this.lookDX;
    this._look.dy = this.lookDY;
    this.lookDX = 0;
    this.lookDY = 0;
    return this._look;
  }

  /** accumulated mouse wheel deltaY — consumed once per frame for weapon switching */
  drainWheel(): number {
    const w = this.wheelDeltaY;
    this.wheelDeltaY = 0;
    return w;
  }

  get anyDown() { return this.keys.size > 0; }

  /** Rimuove tutti i listener (chiamare in cleanup/unmount) */
  dispose() {
    this.exitLock();
    window.removeEventListener('touchstart', this.onTouchStart, { capture: true });
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('pointerlockerror', this.onPointerLockError);
    window.removeEventListener('pointermove', this.onPointerMove);
    document.removeEventListener('mousemove', this.onLockedMouseMove);
    window.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('contextmenu', this.onContextMenu);
  }
}