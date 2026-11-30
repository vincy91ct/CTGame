/** Keyboard + mouse state tracker */
export class Input {
  private keys = new Set<string>();
  private pressSet = new Set<string>();
  mouseX = 0;
  mouseY = 0;
  mouseIn = false;
  leftMouseDown = false;
  /** when false (pause menu open) no events are recorded and nothing is preventDefault'd */
  enabled = true;
  /** pointer-lock mouse deltas — accumulated since last frame */
  private lookDX = 0;
  private lookDY = 0;

  constructor() {
    window.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (e.repeat) return;
      this.keys.add(e.code);
      this.pressSet.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => this.keys.clear());
    window.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
      this.mouseIn = true;
      this.lookDX += e.movementX;
      this.lookDY += e.movementY;
    });
    window.addEventListener('mousedown', (e) => {
      if (!this.enabled || e.button !== 0) return;
      this.leftMouseDown = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (!this.enabled || e.button !== 0) return;
      this.leftMouseDown = false;
    });
    window.addEventListener('blur', () => { this.leftMouseDown = false; });
    window.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  down(code: string) { return this.keys.has(code); }
  /** returns true exactly once per press (per frame) */
  pressed(code: string) {
    if (this.pressSet.has(code)) { this.pressSet.delete(code); return true; }
    return false;
  }
  /** called once per frame at the end of the update loop */
  frameEnd() {
    this.pressSet = new Set();
  }
  /** drop all pressed state — used when the pause menu opens/closes */
  clear() {
    this.keys.clear();
    this.pressSet.clear();
    this.leftMouseDown = false;
    this.mouseIn = false;
    this.lookDX = 0; this.lookDY = 0;
  }
  /** accumulated pointer-lock mouse deltas — consumed once per frame */
  drainLook(): { dx: number; dy: number } {
    const d = { dx: this.lookDX, dy: this.lookDY };
    this.lookDX = 0; this.lookDY = 0;
    return d;
  }
  get anyDown() { return this.keys.size > 0; }
}
