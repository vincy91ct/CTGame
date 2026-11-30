/** Flat / vector HUD (GTA2-inspired, modernized) */
export class HUD {
  private root: HTMLDivElement;
  private gangBars: { fill: HTMLDivElement }[] = [];
  private wantedIcons: HTMLDivElement[] = [];
  private cashEl: HTMLDivElement;
  private cashMultEl: HTMLDivElement;
  private heartsEl: HTMLDivElement;
  private weaponAmmoEl: HTMLDivElement;
  private armorEl: HTMLDivElement;
  private promptEl: HTMLDivElement;
  private hintEl: HTMLDivElement;
  private speedoEl: HTMLDivElement;
  private crosshairEl: HTMLDivElement;
  private carHealthEl: HTMLDivElement;
  private carHealthFill: HTMLDivElement;
  private ammoReserveEl: HTMLSpanElement | null = null;
  private reloadPill: HTMLDivElement;
  private reloadFill: HTMLDivElement;
  private toastEl: HTMLDivElement;
  private damageFlashEl: HTMLDivElement;
  private gameOverEl: HTMLDivElement;
  private gameOverCashEl: HTMLSpanElement;
  private lockHintEl: HTMLDivElement;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(container: HTMLElement) {
    this.root = document.createElement('div');
    this.root.id = 'hud';

    this.root.innerHTML = `
      <div class="hud-top">
        <div class="gang-panel" id="gangPanel">
          <div class="gang-row"><span class="gang-dot" style="background:#f0564a"></span><div class="gang-bar"><div class="gang-fill" id="gang0" style="background:linear-gradient(90deg,#ff7a5c,#f0564a)"></div></div><span class="gang-name">Crimson</span></div>
          <div class="gang-row"><span class="gang-dot" style="background:#52c48c"></span><div class="gang-bar"><div class="gang-fill" id="gang1" style="background:linear-gradient(90deg,#6fe0a8,#2ea86c)"></div></div><span class="gang-name">Jade</span></div>
          <div class="gang-row"><span class="gang-dot" style="background:#4aa8ff"></span><div class="gang-bar"><div class="gang-fill" id="gang2" style="background:linear-gradient(90deg,#6fc2ff,#2f86e0)"></div></div><span class="gang-name">Azure</span></div>
        </div>
        <div class="wanted-panel" id="wantedPanel">
          <div class="wanted-stars" id="wantedStars"></div>
        </div>
        <div class="stats-panel">
          <div class="stat-cash">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 17l-2 4M10 7l4-4 2 4M12 20A7 7 0 1 1 12 6a7 7 0 0 1 0 14z"/></svg>
            <span id="cash">$0</span>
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

      <div id="prompt" class="prompt"></div>
      <div id="hint" class="hint"></div>
      <div id="speedo" class="speedo"><span id="speed">0</span><span class="speedo-unit">km/h</span></div>
      <div id="carHealth" class="car-health"><div class="car-health-track"><div id="carHealthFill" class="car-health-fill"></div></div></div>
      <div id="crosshair" class="crosshair"></div>
      <div id="reload" class="reload-pill"><span class="reload-dot"></span><span>RELOADING</span><div class="reload-bar"><div id="reloadFill"></div></div></div>
      <div id="toast" class="toast"></div>
      <div id="damageFlash" class="damage-flash"></div>
      <div id="lockHint" class="lock-hint">CLICK — CAPTURE THE MOUSE · ESC — PAUSE</div>
      <div id="gameOver" class="game-over">
        <div class="game-over-card">
          <div class="game-over-title">FLAT LINED</div>
          <div class="game-over-sub">The police got you.</div>
          <div class="game-over-cash">FINAL CASH&nbsp;&nbsp;<span id="gameOverCash">$0</span></div>
          <div class="game-over-hint"><span class="key">R</span>&nbsp;&nbsp;RESTART</div>
        </div>
      </div>
    `;

    container.appendChild(this.root);

    // gang fills (static levels)
    for (let i = 0; i < 3; i++) {
      const el = this.root.querySelector<HTMLDivElement>(`#gang${i}`)!;
      this.gangBars.push({ fill: el });
      el.style.width = `${[58, 72, 46][i]}%`;
    }

    // wanted stars
    const starsWrap = this.root.querySelector<HTMLDivElement>('#wantedStars')!;
    for (let i = 0; i < 6; i++) {
      const s = document.createElement('div');
      s.className = 'star';
      s.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 2l2.6 5.7 6.2.7-4.6 4.2 1.2 6.1L12 16.3 6.6 18.7l1.2-6.1-4.6-4.2 6.2-.7L12 2z"/></svg>`;
      starsWrap.appendChild(s);
      this.wantedIcons.push(s);
    }

    this.cashEl = this.root.querySelector('#cash')!;
    this.cashMultEl = this.root.querySelector('#cashMult')!;
    this.heartsEl = this.root.querySelector('#hearts')!;
    this.weaponAmmoEl = this.root.querySelector('#ammo')!;
    this.armorEl = this.root.querySelector('#armor')!;
    this.promptEl = this.root.querySelector('#prompt')!;
    this.hintEl = this.root.querySelector('#hint')!;
    this.speedoEl = this.root.querySelector('#speedo')!;
    this.carHealthEl = this.root.querySelector('#carHealth')!;
    this.carHealthFill = this.root.querySelector('#carHealthFill')!;
    this.crosshairEl = this.root.querySelector('#crosshair')!;
    this.ammoReserveEl = this.root.querySelector('#ammoReserve');
    this.reloadPill = this.root.querySelector('#reload')!;
    this.reloadFill = this.root.querySelector('#reloadFill')!;
    this.toastEl = this.root.querySelector('#toast')!;
    this.damageFlashEl = this.root.querySelector('#damageFlash')!;
    this.gameOverEl = this.root.querySelector('#gameOver')!;
    this.gameOverCashEl = this.root.querySelector('#gameOverCash')!;
    this.lockHintEl = this.root.querySelector('#lockHint')!;

    this.updateHearts(3);
  }

  updateHearts(hp: number) {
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
    this.cashEl.textContent = '$' + (n ?? 0).toLocaleString('en-US');
    this.cashMultEl.textContent = 'x' + mult;
  }

  setWanted(level: number) {
    this.wantedIcons.forEach((s, i) => {
      const on = i < level;
      s.classList.toggle('on', on);
      s.style.animationDelay = on ? `${i * 0.12}s` : '0s';
    });
  }

  setAmmo(n: number, reserve?: number) {
    this.weaponAmmoEl.textContent = String(n);
    if (this.ammoReserveEl) {
      this.ammoReserveEl.textContent = reserve === undefined ? '' : '/ ' + reserve;
    }
  }

  setReload(pct: number | null) {
    if (pct === null) { this.reloadPill.classList.remove('show'); return; }
    this.reloadPill.classList.add('show');
    this.reloadFill.style.width = Math.round(pct * 100) + '%';
  }

  showToast(text: string) {
    this.toastEl.textContent = text;
    this.toastEl.classList.remove('show');
    // force reflow so the animation restarts
    void this.toastEl.offsetWidth;
    this.toastEl.classList.add('show');
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toastEl.classList.remove('show'), 1900);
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
    this.lockHintEl.classList.toggle('show', !!v);
  }

  setCrosshairRecoil(pct: number) {
    // 0..1 recoil — the crosshair expands after firing
    this.crosshairEl.style.setProperty('--recoil', String(Math.max(0, Math.min(1, pct))));
  }

  setArmor(pct: number) {
    const el = this.armorEl.querySelector('#armorPct');
    if (el) el.textContent = pct + '%';
    this.armorEl.style.opacity = pct > 0 ? '1' : '0.55';
  }

  setPrompt(html: string | null) {
    if (html) { this.promptEl.innerHTML = html; this.promptEl.classList.add('show'); }
    else this.promptEl.classList.remove('show');
  }

  setHint(text: string) { this.hintEl.textContent = text; }

  /** master switch for the bottom-left hint bar (settings) */
  setHintsVisible(v: boolean) {
    this.hintEl.style.display = v ? '' : 'none';
  }

  setSpeed(kmh: number, show: boolean) {
    this.speedoEl.style.opacity = show ? '1' : '0';
    this.speedoEl.querySelector('#speed')!.textContent = String(Math.round(kmh));
  }

  setCarHealth(ratio: number, visible: boolean) {
    this.carHealthEl.style.opacity = visible ? '1' : '0';
    this.carHealthEl.style.transform = visible ? 'none' : 'translateY(8px)';
    const pct = Math.max(0, Math.min(1, ratio));
    this.carHealthFill.style.width = `${pct * 100}%`;
    this.carHealthFill.classList.toggle('critical', pct <= 0.33);
  }

  setCrosshair(x: number, y: number, visible: boolean) {
    this.crosshairEl.style.opacity = visible ? '1' : '0';
    this.crosshairEl.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
  }

  setGang(i: number, pct: number) {
    this.gangBars[i].fill.style.width = `${pct}%`;
  }
}
