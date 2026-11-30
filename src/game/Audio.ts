/** Tiny WebAudio SFX (no assets — oscillators & noise) */
export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private lastHonk = 0;
  private masterVolume = 0.9;
  private sfxVolume = 1.0;

  /** created lazily on first user gesture */
  ensure() {
    if (this.ctx) return;
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.masterVolume;
    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = this.sfxVolume;
    this.sfxBus.connect(this.master);
    this.master.connect(this.ctx.destination);
  }

  private now() { return this.ctx ? this.ctx.currentTime : 0; }

  /** classic two-tone horn */
  honk(rate = 1) {
    this.ensure();
    if (!this.ctx || !this.sfxBus) return;
    const t = this.now();
    if (t - this.lastHonk < 1.3) return;
    this.lastHonk = t;
    for (const [f, d] of [[720, 0.28], [920, 0.28]] as const) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.22 * rate, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(this.sfxBus!);
      o.start(t); o.stop(t + d + 0.05);
    }
  }

  /** low thud for impacts */
  impact(strength = 1) {
    this.ensure();
    if (!this.ctx || !this.sfxBus) return;
    const t = this.now();
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.22);
    g.gain.setValueAtTime(0.5 * Math.min(1.4, strength), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    o.connect(g); g.connect(this.sfxBus!);
    o.start(t); o.stop(t + 0.3);
  }

  /** explosion — noise burst + low bomb */
  explosion() {
    this.ensure();
    if (!this.ctx || !this.sfxBus) return;
    const t = this.now();

    // noise burst
    const dur = 0.5;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const noise = this.ctx.createBufferSource(); noise.buffer = buf;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.55, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    noise.connect(lp); lp.connect(nGain); nGain.connect(this.sfxBus!);
    noise.start(t);

    // low bomb
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(70, t);
    o.frequency.exponentialRampToValueAtTime(32, t + 0.7);
    g.gain.setValueAtTime(0.6, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
    o.connect(g); g.connect(this.sfxBus!);
    o.start(t); o.stop(t + 1.0);
  }

  /** dramatic gunshot — crackle burst + low thud */
  shot() {
    this.ensure();
    if (!this.ctx || !this.sfxBus) return;
    const t = this.now();

    // crackle
    const dur = 0.1;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const noise = this.ctx.createBufferSource(); noise.buffer = buf;
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 0.9;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.42, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    noise.connect(bp); bp.connect(nGain); nGain.connect(this.sfxBus!);
    noise.start(t);

    // thump
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(160, t);
    o.frequency.exponentialRampToValueAtTime(55, t + 0.13);
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(g); g.connect(this.sfxBus!);
    o.start(t); o.stop(t + 0.2);
  }

  /** reload click-clack */
  reload() {
    this.ensure();
    if (!this.ctx || !this.sfxBus) return;
    const t = this.now();
    for (const off of [0, 0.22]) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'square'; o.frequency.value = off === 0 ? 320 : 460;
      g.gain.setValueAtTime(0.001, t + off);
      g.gain.exponentialRampToValueAtTime(0.18, t + off + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.07);
      o.connect(g); g.connect(this.sfxBus!);
      o.start(t + off); o.stop(t + off + 0.09);
    }
  }

  /** confirming kill beep */
  kill() {
    this.ensure();
    if (!this.ctx || !this.sfxBus) return;
    const t = this.now();
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'square';
    o.frequency.setValueAtTime(620, t);
    o.frequency.exponentialRampToValueAtTime(240, t + 0.16);
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g); g.connect(this.sfxBus!);
    o.start(t); o.stop(t + 0.22);
  }

  /** player hurt buzz */
  hurt() {
    this.ensure();
    if (!this.ctx || !this.sfxBus) return;
    const t = this.now();
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(58, t + 0.2);
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
    g.gain.setValueAtTime(0.26, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    o.connect(lp); lp.connect(g); g.connect(this.sfxBus!);
    o.start(t); o.stop(t + 0.3);
  }

  /** pickup two-tone */
  pickup() {
    this.ensure();
    if (!this.ctx || !this.sfxBus) return;
    const t = this.now();
    for (const [f, off, dur] of [[660, 0, 0.1], [990, 0.09, 0.14]] as const) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.001, t + off);
      g.gain.exponentialRampToValueAtTime(0.16, t + off + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + dur);
      o.connect(g); g.connect(this.sfxBus!);
      o.start(t + off); o.stop(t + off + dur + 0.03);
    }
  }

  /** continuous siren loop — starts/stops with the wanted level */
  private siren: { osc: OscillatorNode; lfo: OscillatorNode; gain: GainNode } | null = null;
  sirenStart() {
    this.ensure();
    if (!this.ctx || !this.sfxBus || this.siren) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 640;
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 1.5;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 200;
    lfo.connect(lfoGain); lfoGain.connect(osc.frequency);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 950;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 0.7);
    osc.connect(lp); lp.connect(g); g.connect(this.sfxBus!);
    osc.start(); lfo.start();
    this.siren = { osc, lfo, gain: g };
  }
  sirenStop() {
    if (!this.ctx || !this.siren) return;
    const ctx = this.ctx;
    const { osc, lfo, gain } = this.siren;
    this.siren = null;
    gain.gain.cancelScheduledValues(ctx.currentTime);
    gain.gain.setValueAtTime(Math.max(0.001, gain.gain.value), ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
    setTimeout(() => { try { osc.stop(); lfo.stop(); } catch { /* already stopped */ } }, 600);
  }

  /** short UI beep */
  beep() {
    this.ensure();
    if (!this.ctx || !this.sfxBus) return;
    const t = this.now();
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'square'; o.frequency.value = 780;
    g.gain.setValueAtTime(0.07, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g); g.connect(this.sfxBus!);
    o.start(t); o.stop(t + 0.12);
  }

  /** master volume (0..1) — applied immediately and remembered pre-gesture */
  setMasterVolume(v: number) {
    this.masterVolume = Math.min(1, Math.max(0, v));
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.03);
  }

  /** SFX volume (0..1) — applied immediately and remembered pre-gesture */
  setSfxVolume(v: number) {
    this.sfxVolume = Math.min(1, Math.max(0, v));
    if (this.ctx && this.sfxBus) this.sfxBus.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.03);
  }

  /** pause the whole audio graph (menu open) */
  suspend() {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }

  /** resume the whole audio graph (menu closed) */
  resume() {
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }
}
