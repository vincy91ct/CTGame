/** Pure helpers + W3C Gamepad API poller for standard controllers (Xbox, PlayStation, Switch Pro, generic) */

export interface GamepadButtonLike {
  pressed: boolean;
  value?: number;
}

export interface GamepadActuatorLike {
  playEffect?: (
    type: string,
    params: {
      startDelay?: number;
      duration: number;
      weakMagnitude: number;
      strongMagnitude: number;
    }
  ) => Promise<string> | void;
  reset?: () => Promise<string> | void;
  /** Legacy Firefox / Safari haptic API fallback */
  pulse?: (value: number, duration: number) => Promise<boolean> | void;
}

export interface GamepadLike {
  id: string;
  index: number;
  connected: boolean;
  mapping?: string;
  axes: readonly number[];
  buttons: readonly GamepadButtonLike[];
  vibrationActuator?: GamepadActuatorLike | null;
  hapticActuators?: readonly GamepadActuatorLike[] | null;
}

export type ControllerFamily = 'xbox' | 'playstation' | 'switch' | 'generic';

export type BufferedAction =
  | 'interact'
  | 'reload'
  | 'camera'
  | 'map'
  | 'pause'
  | 'back'
  | 'restart'
  | 'confirm'
  | 'fire'
  | 'aim';

export type RumblePreset = 'ui' | 'light' | 'shot' | 'impact' | 'explosion';

export interface StickVector {
  x: number;
  y: number;
  mag: number;
}

export interface GamepadConfig {
  leftDeadzone: number;
  rightDeadzone: number;
  outerDeadzone: number;
  leftExponent: number;
  rightExponent: number;
  lookSensitivityX: number;
  lookSensitivityY: number;
  invertLookY: boolean;
  triggerDeadzone: number;
  triggerOuterDeadzone: number;
  triggerPressThreshold: number;
  triggerReleaseThreshold: number;
  inputBufferSec: number;
  navInitialDelaySec: number;
  navRepeatIntervalSec: number;
  rumbleScale: number;
}

export interface GamepadFrame {
  connected: boolean;
  active: boolean;
  id: string;
  family: ControllerFamily;
  /** Left stick / D-pad movement (-1..1, +X right, +Y down/backward, diagonally normalized) */
  moveX: number;
  moveY: number;
  /** Right stick camera / twin-stick aim (+X right, +Y down unless inverted) */
  lookX: number;
  lookY: number;
  /** Vehicle throttle (RT 0..1) and brake/reverse (LT 0..1) */
  throttle: number;
  brake: number;
  /** Vehicle steering (-1..1, +1 right) */
  steer: number;
  /** Held actions */
  handbrake: boolean;
  fire: boolean;
  aim: boolean;
  sprint: boolean;
  /** Edge-triggered presses (true only on the frame the button/trigger goes down) */
  interactPressed: boolean;
  reloadPressed: boolean;
  cameraPressed: boolean;
  mapPressed: boolean;
  pausePressed: boolean;
  backPressed: boolean;
  restartPressed: boolean;
  confirmPressed: boolean;
  firePressed: boolean;
  aimPressed: boolean;
  lbPressed: boolean;
  rbPressed: boolean;
  /** Frame-rate independent menu navigation pulses (-1, 0, 1) */
  navX: -1 | 0 | 1;
  navY: -1 | 0 | 1;
}

export interface MapGamepadOptions {
  config?: Partial<GamepadConfig>;
  /** Suppress edge-triggered presses on the first frame after connect/switch/focus */
  suppressEdges?: boolean;
  /** Previous hysteresis states for triggers */
  prevRtEngaged?: boolean;
  prevLtEngaged?: boolean;
  prevFire?: boolean;
  prevAim?: boolean;
  /** Per-axis calibration flags (false = axis started stuck/uncentered at ±1, treat as 0) */
  axisCentered?: readonly boolean[];
  /** Override right-stick Y axis index (e.g. 5 on DirectInput/DualShock non-standard mappings) */
  rightYAxisIndex?: number;
}

export const DEFAULT_DEADZONE = 0.16;
export const TRIGGER_THRESHOLD = 0.25;

export const DEFAULT_GAMEPAD_CONFIG: Readonly<GamepadConfig> = {
  leftDeadzone: DEFAULT_DEADZONE,
  rightDeadzone: 0.18,
  outerDeadzone: 0.06,
  leftExponent: 1.2,
  rightExponent: 1.6,
  lookSensitivityX: 1.0,
  lookSensitivityY: 1.0,
  invertLookY: false,
  triggerDeadzone: 0.06,
  triggerOuterDeadzone: 0.04,
  triggerPressThreshold: TRIGGER_THRESHOLD,
  triggerReleaseThreshold: 0.14,
  inputBufferSec: 0.14,
  navInitialDelaySec: 0.38,
  navRepeatIntervalSec: 0.11,
  rumbleScale: 1.0,
};

const INV_SQRT2 = Math.SQRT1_2;
const SWITCH_AXIS_THRESHOLD = 0.42;
const AXIS_INITIAL_CENTER_LIMIT = 0.45;
const AXIS_RECENTER_LIMIT = 0.28;

// Reusable scratch vectors to avoid per-frame allocations inside mapStandardGamepad
const _leftScratch: StickVector = { x: 0, y: 0, mag: 0 };
const _rightScratch: StickVector = { x: 0, y: 0, mag: 0 };

function finite(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/** Reset a GamepadFrame in place (zero allocations) */
export function resetGamepadFrame(out: GamepadFrame): GamepadFrame {
  out.connected = false;
  out.active = false;
  out.id = '';
  out.family = 'generic';
  out.moveX = 0;
  out.moveY = 0;
  out.lookX = 0;
  out.lookY = 0;
  out.throttle = 0;
  out.brake = 0;
  out.steer = 0;
  out.handbrake = false;
  out.fire = false;
  out.aim = false;
  out.sprint = false;
  out.interactPressed = false;
  out.reloadPressed = false;
  out.cameraPressed = false;
  out.mapPressed = false;
  out.pausePressed = false;
  out.backPressed = false;
  out.restartPressed = false;
  out.confirmPressed = false;
  out.firePressed = false;
  out.aimPressed = false;
  out.lbPressed = false;
  out.rbPressed = false;
  out.navX = 0;
  out.navY = 0;
  return out;
}

/** Create an empty/neutral GamepadFrame */
export function createEmptyGamepadFrame(): GamepadFrame {
  return resetGamepadFrame({} as GamepadFrame);
}

/** Detect controller family for accurate HUD button glyphs */
export function detectControllerFamily(id: string): ControllerFamily {
  const lower = id.toLowerCase();
  if (/dualshock|dualsense|playstation|sony|054c|wireless controller/.test(lower)) {
    return 'playstation';
  }
  if (/nintendo|switch|pro controller|joy-con|057e/.test(lower)) {
    return 'switch';
  }
  if (/xbox|xinput|microsoft|045e/.test(lower)) {
    return 'xbox';
  }
  return 'generic';
}

/** 1D deadzone with inner/outer rescaling and non-linear response curve */
export function applyAxisDeadzone(
  value: number,
  deadzone = DEFAULT_DEADZONE,
  exponent = 1.25,
  outerDeadzone = 0.06
): number {
  const v = finite(value);
  const abs = Math.abs(v);
  if (abs <= deadzone) return 0;
  const max = Math.max(deadzone + 0.01, 1 - outerDeadzone);
  const clamped = Math.min(1, (abs - deadzone) / (max - deadzone));
  const curved = Math.pow(clamped, exponent);
  return v < 0 ? -curved : curved;
}

/** 2D radial deadzone with inner/outer rescaling; pass `out` for zero allocations */
export function applyRadialDeadzone(
  x: number,
  y: number,
  deadzone = DEFAULT_DEADZONE,
  exponent = 1.25,
  outerDeadzone = 0.06,
  out: StickVector = { x: 0, y: 0, mag: 0 }
): StickVector {
  const fx = finite(x);
  const fy = finite(y);
  const rawMag = Math.hypot(fx, fy);
  if (rawMag <= deadzone) {
    out.x = 0;
    out.y = 0;
    out.mag = 0;
    return out;
  }
  const max = Math.max(deadzone + 0.01, 1 - outerDeadzone);
  const clampedMag = Math.min(1, (rawMag - deadzone) / (max - deadzone));
  const curvedMag = Math.pow(clampedMag, exponent);
  const scale = curvedMag / rawMag;
  out.x = fx * scale;
  out.y = fy * scale;
  out.mag = curvedMag;
  return out;
}

/** Safely read an analog trigger or digital button in 0..1 */
export function readTriggerValue(btn?: GamepadButtonLike | null): number {
  if (!btn) return 0;
  if (typeof btn.value === 'number' && Number.isFinite(btn.value)) {
    return Math.max(0, Math.min(1, btn.value));
  }
  return btn.pressed ? 1 : 0;
}

/** Rescale analog trigger from [deadzone .. 1 - outerDeadzone] to [0 .. 1] */
export function applyTriggerDeadzone(
  value: number,
  deadzone = DEFAULT_GAMEPAD_CONFIG.triggerDeadzone,
  outerDeadzone = DEFAULT_GAMEPAD_CONFIG.triggerOuterDeadzone
): number {
  const v = finite(value);
  if (v <= deadzone) return 0;
  const max = Math.max(deadzone + 0.01, 1 - outerDeadzone);
  return Math.min(1, (v - deadzone) / (max - deadzone));
}

function isBtnDown(gp: GamepadLike, index: number): boolean {
  const b = gp.buttons[index];
  if (!b) return false;
  return !!b.pressed || (typeof b.value === 'number' && Number.isFinite(b.value) && b.value > 0.5);
}

/**
 * Pure mapper from a W3C standard Gamepad snapshot into GamepadFrame.
 * Standard mapping indices:
 * 0: A/Cross, 1: B/Circle, 2: X/Square, 3: Y/Triangle,
 * 4: LB/L1, 5: RB/R1, 6: LT/L2, 7: RT/R2,
 * 8: Back/Select/Share, 9: Start/Options, 10: L3, 11: R3,
 * 12: D-Up, 13: D-Down, 14: D-Left, 15: D-Right.
 */
export function mapStandardGamepad(
  gp: GamepadLike | null,
  prevButtons: boolean[],
  out: GamepadFrame = createEmptyGamepadFrame(),
  options?: MapGamepadOptions
): GamepadFrame {
  if (!gp || !gp.connected) {
    resetGamepadFrame(out);
    prevButtons.fill(false);
    return out;
  }

  const cfg = options?.config;
  const leftDeadzone = cfg?.leftDeadzone ?? DEFAULT_GAMEPAD_CONFIG.leftDeadzone;
  const rightDeadzone = cfg?.rightDeadzone ?? DEFAULT_GAMEPAD_CONFIG.rightDeadzone;
  const outerDeadzone = cfg?.outerDeadzone ?? DEFAULT_GAMEPAD_CONFIG.outerDeadzone;
  const leftExponent = cfg?.leftExponent ?? DEFAULT_GAMEPAD_CONFIG.leftExponent;
  const rightExponent = cfg?.rightExponent ?? DEFAULT_GAMEPAD_CONFIG.rightExponent;
  const lookSensX = cfg?.lookSensitivityX ?? DEFAULT_GAMEPAD_CONFIG.lookSensitivityX;
  const lookSensY = cfg?.lookSensitivityY ?? DEFAULT_GAMEPAD_CONFIG.lookSensitivityY;
  const invertLookY = cfg?.invertLookY ?? DEFAULT_GAMEPAD_CONFIG.invertLookY;
  const trigDeadzone = cfg?.triggerDeadzone ?? DEFAULT_GAMEPAD_CONFIG.triggerDeadzone;
  const trigOuter = cfg?.triggerOuterDeadzone ?? DEFAULT_GAMEPAD_CONFIG.triggerOuterDeadzone;
  const pressT = cfg?.triggerPressThreshold ?? DEFAULT_GAMEPAD_CONFIG.triggerPressThreshold;
  const releaseT = Math.min(
    pressT,
    cfg?.triggerReleaseThreshold ?? DEFAULT_GAMEPAD_CONFIG.triggerReleaseThreshold
  );
  const suppressEdges = options?.suppressEdges ?? false;
  const axisCentered = options?.axisCentered;
  const rightYIdx = options?.rightYAxisIndex ?? 3;

  const readCenteredAxis = (idx: number): number => {
    if (axisCentered && axisCentered[idx] === false) return 0;
    return finite(gp.axes[idx]);
  };

  const left = applyRadialDeadzone(
    readCenteredAxis(0),
    readCenteredAxis(1),
    leftDeadzone,
    leftExponent,
    outerDeadzone,
    _leftScratch
  );
  const right = applyRadialDeadzone(
    readCenteredAxis(2),
    readCenteredAxis(rightYIdx),
    rightDeadzone,
    rightExponent,
    outerDeadzone,
    _rightScratch
  );

  const dUp = isBtnDown(gp, 12);
  const dDown = isBtnDown(gp, 13);
  const dLeft = isBtnDown(gp, 14);
  const dRight = isBtnDown(gp, 15);
  const rawDX = (dRight ? 1 : 0) - (dLeft ? 1 : 0);
  const rawDY = (dDown ? 1 : 0) - (dUp ? 1 : 0);

  // Normalize diagonal D-pad for on-foot movement, keep full steering authority on rawDX
  const isDiagonalDpad = rawDX !== 0 && rawDY !== 0;
  const dMoveX = isDiagonalDpad ? rawDX * INV_SQRT2 : rawDX;
  const dMoveY = isDiagonalDpad ? rawDY * INV_SQRT2 : rawDY;

  const useStickMove = left.mag > 0;
  const moveX = useStickMove ? left.x : dMoveX;
  const moveY = useStickMove ? left.y : dMoveY;
  const steer = Math.abs(left.x) >= Math.abs(rawDX) ? left.x : rawDX;

  const lt = applyTriggerDeadzone(readTriggerValue(gp.buttons[6]), trigDeadzone, trigOuter);
  const rt = applyTriggerDeadzone(readTriggerValue(gp.buttons[7]), trigDeadzone, trigOuter);
  const throttle = rt > 0 ? rt : (dUp ? 1 : 0);
  const brake = lt > 0 ? lt : (dDown ? 1 : 0);

  // Schmitt trigger hysteresis prevents flickering around the threshold
  const prevRt = options?.prevRtEngaged ?? out.fire;
  const prevLt = options?.prevLtEngaged ?? out.aim;
  const rtEngaged = prevRt ? rt > releaseT : rt >= pressT;
  const ltEngaged = prevLt ? lt > releaseT : lt >= pressT;

  const prevFire = options?.prevFire ?? out.fire;
  const prevAim = options?.prevAim ?? out.aim;

  const aDown = isBtnDown(gp, 0);
  const bDown = isBtnDown(gp, 1);
  const xDown = isBtnDown(gp, 2);
  const yDown = isBtnDown(gp, 3);
  const lbDown = isBtnDown(gp, 4);
  const rbDown = isBtnDown(gp, 5);
  const l3Down = isBtnDown(gp, 10);

  const edge = (idx: number): boolean => {
    if (suppressEdges) return false;
    return isBtnDown(gp, idx) && !(prevButtons[idx] ?? false);
  };

  const fire = rtEngaged || rbDown;
  const aim = ltEngaged;

  out.connected = true;
  out.id = gp.id || 'Controller';
  out.family = detectControllerFamily(out.id);
  out.moveX = moveX;
  out.moveY = moveY;
  out.lookX = right.x * lookSensX;
  out.lookY = (invertLookY ? -right.y : right.y) * lookSensY;
  out.throttle = throttle;
  out.brake = brake;
  out.steer = steer;
  out.handbrake = aDown || rbDown;
  out.fire = fire;
  out.aim = aim;
  out.sprint = l3Down || lbDown || aDown;

  out.interactPressed = edge(3); // Y / Triangle
  out.reloadPressed = edge(2);   // X / Square
  out.mapPressed = edge(8);      // Back / Select / View / Share
  out.cameraPressed = edge(11);  // R3
  out.pausePressed = edge(9);    // Start / Options
  out.backPressed = edge(1);     // B / Circle
  out.confirmPressed = edge(0);  // A / Cross
  out.restartPressed = edge(0) || edge(2) || edge(9);
  out.firePressed = !suppressEdges && fire && !prevFire;
  out.aimPressed = !suppressEdges && aim && !prevAim;
  out.lbPressed = edge(4);       // LB / L1
  out.rbPressed = edge(5);       // RB / R1
  out.navX = 0;
  out.navY = 0;

  const btnCount = Math.max(gp.buttons.length, 16);
  let anyButton = aDown || bDown || xDown || yDown || lbDown || rbDown || l3Down || dUp || dDown || dLeft || dRight;
  if (!anyButton) {
    for (let i = 0; i < btnCount; i++) {
      if (i === 6 || i === 7) continue; // Handled via analog trigger thresholds below
      if (isBtnDown(gp, i)) {
        anyButton = true;
        break;
      }
    }
  }

  out.active =
    anyButton ||
    left.mag > 0 ||
    right.mag > 0 ||
    rt >= pressT ||
    lt >= pressT;

  // Snapshot current button state for next frame edge detection
  if (prevButtons.length < btnCount) {
    prevButtons.length = btnCount;
  }
  for (let i = 0; i < btnCount; i++) {
    prevButtons[i] = isBtnDown(gp, i);
  }
  for (let i = btnCount; i < prevButtons.length; i++) {
    prevButtons[i] = false;
  }

  return out;
}

/** Friendly short controller label for HUD notifications */
export function formatGamepadLabel(id: string): string {
  const clean = id.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return 'Controller';
  return clean.length > 26 ? clean.slice(0, 25).trimEnd() + '…' : clean;
}

const RUMBLE_PRESETS: Record<RumblePreset, { duration: number; weak: number; strong: number; priority: number }> = {
  ui:        { duration: 35,  weak: 0.18, strong: 0.0,  priority: 0 },
  light:     { duration: 70,  weak: 0.3,  strong: 0.12, priority: 1 },
  shot:      { duration: 90,  weak: 0.45, strong: 0.35, priority: 2 },
  impact:    { duration: 180, weak: 0.65, strong: 0.75, priority: 3 },
  explosion: { duration: 380, weak: 0.9,  strong: 1.0,  priority: 4 },
};

export class GamepadManager {
  private prevButtons: boolean[] = [];
  private frame: GamepadFrame = createEmptyGamepadFrame();
  private config: GamepadConfig;
  private activeIndex: number | null = null;
  private onConnectionChange?: (connected: boolean, label: string, family: ControllerFamily) => void;
  private wasConnected = false;
  private suppressEdges = true;
  private windowFocused = true;

  // Per-pad axis centering latch to stop resting -1/+1 trigger axes from pitching camera upward
  private axisCenteredByPad = new Map<number, boolean[]>();

  // Hysteresis state
  private prevRtEngaged = false;
  private prevLtEngaged = false;
  private prevFire = false;
  private prevAim = false;

  // Timing & Menu auto-repeat state
  private lastPollTime = 0;
  private navHeldX: -1 | 0 | 1 = 0;
  private navHeldY: -1 | 0 | 1 = 0;
  private navTimerX = 0;
  private navTimerY = 0;

  // Input buffer timers (seconds remaining)
  private bufferTimers: Record<BufferedAction, number> = {
    interact: 0,
    reload: 0,
    camera: 0,
    map: 0,
    pause: 0,
    back: 0,
    restart: 0,
    confirm: 0,
    fire: 0,
    aim: 0,
  };

  // Rumble priority tracking
  private rumblePriority = -1;
  private rumbleEndTime = 0;

  // Reusable options object to keep poll() allocation-free
  private readonly mapOpts: MapGamepadOptions;

  constructor(
    onConnectionChange?: (connected: boolean, label: string, family: ControllerFamily) => void,
    config?: Partial<GamepadConfig>
  ) {
    this.onConnectionChange = onConnectionChange;
    this.config = { ...DEFAULT_GAMEPAD_CONFIG, ...config };
    this.mapOpts = { config: this.config };

    if (typeof window !== 'undefined') {
      window.addEventListener('gamepadconnected', this.onConnect);
      window.addEventListener('gamepaddisconnected', this.onDisconnect);
      window.addEventListener('blur', this.onBlur);
      window.addEventListener('focus', this.onFocus);
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', this.onVisibilityChange);
      }
    }
  }

  /** Update deadzones, sensitivity, invertY, or rumble scale at runtime (e.g. from Settings menu) */
  updateConfig(patch: Partial<GamepadConfig>) {
    Object.assign(this.config, patch);
  }

  getConfig(): Readonly<GamepadConfig> {
    return this.config;
  }

  private updateAxisCalibration(gp: GamepadLike): { centered: boolean[]; rightYIdx: number } {
    let centered = this.axisCenteredByPad.get(gp.index);
    const len = gp.axes.length;

    if (!centered) {
      centered = new Array<boolean>(len);
      for (let i = 0; i < len; i++) {
        centered[i] = Math.abs(finite(gp.axes[i])) <= AXIS_INITIAL_CENTER_LIMIT;
      }
      this.axisCenteredByPad.set(gp.index, centered);
    } else {
      if (centered.length < len) {
        for (let i = centered.length; i < len; i++) {
          centered[i] = Math.abs(finite(gp.axes[i])) <= AXIS_INITIAL_CENTER_LIMIT;
        }
      }
      for (let i = 0; i < len; i++) {
        if (!centered[i] && Math.abs(finite(gp.axes[i])) <= AXIS_RECENTER_LIMIT) {
          centered[i] = true;
        }
      }
    }

    // On DirectInput / non-standard mappings (e.g. DualShock/DualSense without XInput),
    // axes[3] is often L2 resting at -1 while axes[5] is Right Stick Y.
    let rightYIdx = 3;
    if (gp.mapping !== 'standard' && !centered[3] && len >= 6 && centered[5]) {
      rightYIdx = 5;
    }

    return { centered, rightYIdx };
  }

  private onConnect = (e: GamepadEvent) => {
    if (!e.gamepad) return;
    const gp = e.gamepad as unknown as GamepadLike;
    if (!this.isUsableGamepad(gp)) return;
    this.axisCenteredByPad.delete(gp.index);
    this.updateAxisCalibration(gp);
    if (this.activeIndex === null) {
      this.activeIndex = gp.index;
      this.suppressEdges = true;
    }
    this.wasConnected = true;
    this.onConnectionChange?.(
      true,
      formatGamepadLabel(gp.id),
      detectControllerFamily(gp.id)
    );
  };

  private onDisconnect = (e: GamepadEvent) => {
    if (!e.gamepad) return;
    this.axisCenteredByPad.delete(e.gamepad.index);
    const wasActive = this.activeIndex === e.gamepad.index;
    if (wasActive) {
      this.activeIndex = null;
      this.resetTransientState();
    }
    const next = this.pickConnectedGamepad();
    if (!next) {
      this.wasConnected = false;
      this.onConnectionChange?.(
        false,
        formatGamepadLabel(e.gamepad.id),
        detectControllerFamily(e.gamepad.id)
      );
    } else if (wasActive) {
      this.onConnectionChange?.(true, formatGamepadLabel(next.id), detectControllerFamily(next.id));
    }
  };

  private onBlur = () => {
    this.windowFocused = false;
    this.stopRumble();
    this.resetTransientState();
  };

  private onFocus = () => {
    this.windowFocused = true;
    this.suppressEdges = true;
  };

  private onVisibilityChange = () => {
    if (typeof document !== 'undefined' && document.hidden) {
      this.onBlur();
    } else {
      this.onFocus();
    }
  };

  private resetTransientState() {
    this.suppressEdges = true;
    this.prevRtEngaged = false;
    this.prevLtEngaged = false;
    this.prevFire = false;
    this.prevAim = false;
    this.navHeldX = 0;
    this.navHeldY = 0;
    this.navTimerX = 0;
    this.navTimerY = 0;
    this.clearBuffers();
  }

  private isUsableGamepad(gp: GamepadLike | null | undefined): gp is GamepadLike {
    if (!gp || !gp.connected) return false;
    if (gp.mapping === 'standard') return true;
    // Filter out ghost HID devices (keyboards/sensors exposing few buttons)
    return gp.buttons.length >= 8;
  }

  private hasDeliberateInput(gp: GamepadLike): boolean {
    for (let i = 0; i < gp.buttons.length; i++) {
      if (isBtnDown(gp, i)) return true;
    }
    const { centered, rightYIdx } = this.updateAxisCalibration(gp);
    const checkIndices = [0, 1, 2, rightYIdx];
    for (let k = 0; k < checkIndices.length; k++) {
      const idx = checkIndices[k];
      if (!centered[idx]) continue;
      if (Math.abs(finite(gp.axes[idx])) >= SWITCH_AXIS_THRESHOLD) return true;
    }
    return false;
  }

  private getNativeGamepads(): (Gamepad | null)[] | null {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return null;
    }
    try {
      const pads = navigator.getGamepads();
      return pads ? (pads as unknown as (Gamepad | null)[]) : null;
    } catch {
      return null;
    }
  }

  private pickConnectedGamepad(): GamepadLike | null {
    const pads = this.getNativeGamepads();
    if (!pads) return null;

    let current: GamepadLike | null = null;
    if (this.activeIndex !== null) {
      const candidate = pads[this.activeIndex] as unknown as GamepadLike | null;
      if (this.isUsableGamepad(candidate)) {
        current = candidate;
      } else {
        this.activeIndex = null;
      }
    }

    // Auto-switch if another connected controller receives deliberate input while current is idle
    if (current && !this.hasDeliberateInput(current)) {
      for (let i = 0; i < pads.length; i++) {
        const p = pads[i] as unknown as GamepadLike | null;
        if (!p || p.index === current.index || !this.isUsableGamepad(p)) continue;
        if (this.hasDeliberateInput(p)) {
          this.activeIndex = p.index;
          this.resetTransientState();
          this.onConnectionChange?.(true, formatGamepadLabel(p.id), detectControllerFamily(p.id));
          return p;
        }
      }
    }

    if (current) return current;

    let fallback: GamepadLike | null = null;
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i] as unknown as GamepadLike | null;
      if (!this.isUsableGamepad(p)) continue;
      if (p.mapping === 'standard') {
        this.activeIndex = p.index;
        this.suppressEdges = true;
        return p;
      }
      if (!fallback) fallback = p;
    }
    if (fallback) {
      this.activeIndex = fallback.index;
      this.suppressEdges = true;
    }
    return fallback;
  }

  private computeDeltaTime(dtSec?: number): number {
    if (typeof dtSec === 'number' && Number.isFinite(dtSec) && dtSec >= 0) {
      return Math.min(0.1, dtSec);
    }
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (this.lastPollTime === 0) {
      this.lastPollTime = now;
      return 1 / 60;
    }
    const dt = Math.max(0, Math.min(0.1, (now - this.lastPollTime) / 1000));
    this.lastPollTime = now;
    return dt;
  }

  private updateNavAxis(rawDir: -1 | 0 | 1, held: -1 | 0 | 1, timer: number, dt: number): {
    pulse: -1 | 0 | 1;
    held: -1 | 0 | 1;
    timer: number;
  } {
    if (rawDir === 0) {
      return { pulse: 0, held: 0, timer: 0 };
    }
    if (rawDir !== held) {
      return { pulse: rawDir, held: rawDir, timer: this.config.navInitialDelaySec };
    }
    const nextTimer = timer - dt;
    if (nextTimer <= 0) {
      return { pulse: rawDir, held: rawDir, timer: this.config.navRepeatIntervalSec };
    }
    return { pulse: 0, held, timer: nextTimer };
  }

  private updateBuffers(dt: number) {
    const b = this.bufferTimers;
    const windowSec = this.config.inputBufferSec;

    b.interact = this.frame.interactPressed ? windowSec : Math.max(0, b.interact - dt);
    b.reload   = this.frame.reloadPressed   ? windowSec : Math.max(0, b.reload - dt);
    b.camera   = this.frame.cameraPressed   ? windowSec : Math.max(0, b.camera - dt);
    b.map      = this.frame.mapPressed      ? windowSec : Math.max(0, b.map - dt);
    b.pause    = this.frame.pausePressed    ? windowSec : Math.max(0, b.pause - dt);
    b.back     = this.frame.backPressed     ? windowSec : Math.max(0, b.back - dt);
    b.restart  = this.frame.restartPressed  ? windowSec : Math.max(0, b.restart - dt);
    b.confirm  = this.frame.confirmPressed  ? windowSec : Math.max(0, b.confirm - dt);
    b.fire     = this.frame.firePressed     ? windowSec : Math.max(0, b.fire - dt);
    b.aim      = this.frame.aimPressed      ? windowSec : Math.max(0, b.aim - dt);
  }

  /**
   * Poll current gamepad state once per animation frame (zero allocations).
   * Pass `dtSec` from your game loop for synchronized timers, or omit to auto-compute.
   */
  poll(dtSec?: number): GamepadFrame {
    const dt = this.computeDeltaTime(dtSec);

    if (!this.windowFocused) {
      resetGamepadFrame(this.frame);
      this.frame.connected = this.wasConnected;
      return this.frame;
    }

    const gp = this.pickConnectedGamepad();
    if (gp && !this.wasConnected) {
      this.wasConnected = true;
      this.suppressEdges = true;
      this.onConnectionChange?.(true, formatGamepadLabel(gp.id), detectControllerFamily(gp.id));
    } else if (!gp && this.wasConnected) {
      this.wasConnected = false;
      this.resetTransientState();
      this.onConnectionChange?.(false, 'Controller', 'generic');
    }

    this.mapOpts.suppressEdges = this.suppressEdges;
    this.mapOpts.prevRtEngaged = this.prevRtEngaged;
    this.mapOpts.prevLtEngaged = this.prevLtEngaged;
    this.mapOpts.prevFire = this.prevFire;
    this.mapOpts.prevAim = this.prevAim;

    if (gp && gp.connected) {
      const { centered, rightYIdx } = this.updateAxisCalibration(gp);
      this.mapOpts.axisCentered = centered;
      this.mapOpts.rightYAxisIndex = rightYIdx;
    } else {
      this.mapOpts.axisCentered = undefined;
      this.mapOpts.rightYAxisIndex = 3;
    }

    mapStandardGamepad(gp, this.prevButtons, this.frame, this.mapOpts);

    if (gp && gp.connected) {
      // Update trigger hysteresis state
      const rt = applyTriggerDeadzone(
        readTriggerValue(gp.buttons[7]),
        this.config.triggerDeadzone,
        this.config.triggerOuterDeadzone
      );
      const lt = applyTriggerDeadzone(
        readTriggerValue(gp.buttons[6]),
        this.config.triggerDeadzone,
        this.config.triggerOuterDeadzone
      );
      const pressT = this.config.triggerPressThreshold;
      const releaseT = Math.min(pressT, this.config.triggerReleaseThreshold);

      this.prevRtEngaged = this.prevRtEngaged ? rt > releaseT : rt >= pressT;
      this.prevLtEngaged = this.prevLtEngaged ? lt > releaseT : lt >= pressT;
      this.prevFire = this.frame.fire;
      this.prevAim = this.frame.aim;

      // Menu auto-repeat pulses (from D-pad or Left stick > 0.55)
      if (!this.suppressEdges) {
        const rawNavX: -1 | 0 | 1 =
          this.frame.moveX > 0.55 ? 1 : this.frame.moveX < -0.55 ? -1 : 0;
        const rawNavY: -1 | 0 | 1 =
          this.frame.moveY > 0.55 ? 1 : this.frame.moveY < -0.55 ? -1 : 0;

        const nx = this.updateNavAxis(rawNavX, this.navHeldX, this.navTimerX, dt);
        this.navHeldX = nx.held;
        this.navTimerX = nx.timer;
        this.frame.navX = nx.pulse;

        const ny = this.updateNavAxis(rawNavY, this.navHeldY, this.navTimerY, dt);
        this.navHeldY = ny.held;
        this.navTimerY = ny.timer;
        this.frame.navY = ny.pulse;
      }

      this.suppressEdges = false;
      this.updateBuffers(dt);
    }

    return this.frame;
  }

  /** Consume a recently buffered button press (e.g. player pressed Reload 100ms before animation ended) */
  consumeBuffered(action: BufferedAction): boolean {
    if (this.bufferTimers[action] > 0) {
      this.bufferTimers[action] = 0;
      return true;
    }
    return false;
  }

  /** Clear all pending input buffers (useful on scene transitions / pause) */
  clearBuffers() {
    for (const k in this.bufferTimers) {
      this.bufferTimers[k as BufferedAction] = 0;
    }
  }

  /** Trigger dual-motor haptic feedback with priority control and legacy fallback */
  rumble(
    durationMs: number,
    weakMagnitude: number,
    strongMagnitude: number,
    enabled = true,
    priority = 1
  ) {
    if (!enabled || !this.windowFocused || this.config.rumbleScale <= 0) return;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now < this.rumbleEndTime && priority < this.rumblePriority) {
      return; // Do not let low-priority rumble override an active stronger effect
    }

    const gp = this.pickConnectedGamepad();
    if (!gp) return;

    const duration = Math.max(20, Math.min(1000, durationMs));
    const scale = Math.max(0, Math.min(1, this.config.rumbleScale));
    const weak = Math.max(0, Math.min(1, weakMagnitude * scale));
    const strong = Math.max(0, Math.min(1, strongMagnitude * scale));

    const act = gp.vibrationActuator;
    if (act && typeof act.playEffect === 'function') {
      try {
        const res = act.playEffect('dual-rumble', {
          startDelay: 0,
          duration,
          weakMagnitude: weak,
          strongMagnitude: strong,
        });
        if (res && typeof (res as Promise<string>).catch === 'function') {
          (res as Promise<string>).catch(() => {});
        }
        this.rumblePriority = priority;
        this.rumbleEndTime = now + duration;
        return;
      } catch {
        /* fallback below */
      }
    }

    // Legacy Firefox / Safari hapticActuators fallback
    const legacy = gp.hapticActuators?.[0];
    if (legacy && typeof legacy.pulse === 'function') {
      try {
        const res = legacy.pulse(Math.max(weak, strong), duration);
        if (res && typeof (res as Promise<boolean>).catch === 'function') {
          (res as Promise<boolean>).catch(() => {});
        }
        this.rumblePriority = priority;
        this.rumbleEndTime = now + duration;
      } catch {
        /* ignore unsupported browsers */
      }
    }
  }

  /** Convenience helper for consistent game-feel haptic patterns */
  rumblePreset(preset: RumblePreset, enabled = true) {
    const p = RUMBLE_PRESETS[preset];
    this.rumble(p.duration, p.weak, p.strong, enabled, p.priority);
  }

  /** Immediately stop any active vibration (useful on Pause / Game Over / Cutscenes) */
  stopRumble() {
    this.rumblePriority = -1;
    this.rumbleEndTime = 0;
    const gp = this.pickConnectedGamepad();
    const act = gp?.vibrationActuator;
    if (!act) return;
    try {
      if (typeof act.reset === 'function') {
        const res = act.reset();
        if (res && typeof (res as Promise<string>).catch === 'function') {
          (res as Promise<string>).catch(() => {});
        }
      } else if (typeof act.playEffect === 'function') {
        const res = act.playEffect('dual-rumble', {
          startDelay: 0,
          duration: 1,
          weakMagnitude: 0,
          strongMagnitude: 0,
        });
        if (res && typeof (res as Promise<string>).catch === 'function') {
          (res as Promise<string>).catch(() => {});
        }
      }
    } catch {
      /* ignore */
    }
  }

  get connected(): boolean {
    return this.frame.connected;
  }

  get family(): ControllerFamily {
    return this.frame.family;
  }

  dispose() {
    this.stopRumble();
    this.axisCenteredByPad.clear();
    if (typeof window !== 'undefined') {
      window.removeEventListener('gamepadconnected', this.onConnect);
      window.removeEventListener('gamepaddisconnected', this.onDisconnect);
      window.removeEventListener('blur', this.onBlur);
      window.removeEventListener('focus', this.onFocus);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', this.onVisibilityChange);
      }
    }
  }
}