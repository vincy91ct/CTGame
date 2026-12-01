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

  /** Italian 118 bitonal emergency ambulance siren (distinct 660Hz / 880Hz alternating cadence) */
  private ambSiren: { osc: OscillatorNode; gain: GainNode; timer: number } | null = null;
  ambulanceSirenStart() {
    this.ensure();
    if (!this.ctx || !this.sfxBus || this.ambSiren) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 660;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1450;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.048, ctx.currentTime + 0.45);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.sfxBus);
    osc.start();
    let high = false;
    const timer = window.setInterval(() => {
      if (!this.ctx || !this.ambSiren) return;
      high = !high;
      this.ambSiren.osc.frequency.setTargetAtTime(high ? 880 : 660, this.ctx.currentTime, 0.025);
    }, 460);
    this.ambSiren = { osc, gain, timer };
  }
  ambulanceSirenStop() {
    if (!this.ctx || !this.ambSiren) return;
    const ctx = this.ctx;
    const { osc, gain, timer } = this.ambSiren;
    this.ambSiren = null;
    window.clearInterval(timer);
    gain.gain.cancelScheduledValues(ctx.currentTime);
    gain.gain.setValueAtTime(Math.max(0.001, gain.gain.value), ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
    setTimeout(() => { try { osc.stop(); } catch { /* already stopped */ } }, 500);
  }

  /** distance-attenuated NPC gunshot (police officers / hostile enemies) */
  enemyShot(distance: number) {
    this.ensure();
    if (!this.ctx || !this.sfxBus) return;
    const att = Math.max(0.12, 1 - Math.min(distance, 60) / 65);
    const t = this.now();
    const dur = 0.085;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1250;
    bp.Q.value = 1.1;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.28 * att, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.sfxBus);
    noise.start(t);

    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(145, t);
    o.frequency.exponentialRampToValueAtTime(52, t + 0.11);
    g.gain.setValueAtTime(0.32 * att, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    o.connect(g);
    g.connect(this.sfxBus);
    o.start(t);
    o.stop(t + 0.16);
  }

  /** warm subtle chime when 118 paramedics stabilize and revive an injured citizen */
  reviveChime() {
    this.ensure();
    if (!this.ctx || !this.sfxBus) return;
    const t = this.now();
    for (const [f, off, dur] of [[523, 0, 0.12], [659, 0.08, 0.14], [784, 0.16, 0.2]] as const) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.001, t + off);
      g.gain.exponentialRampToValueAtTime(0.11, t + off + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + dur);
      o.connect(g);
      g.connect(this.sfxBus);
      o.start(t + off);
      o.stop(t + off + dur + 0.04);
    }
  }

  /** procedural distant thunderstorm rumble (zero external audio files) */
  thunder(strength = 0.8) {
    if (!this.ctx || !this.sfxBus) return;
    const ctx = this.ctx;
    const t = this.now() + 0.25 + Math.random() * 0.55;
    const dur = 2.6 + Math.random() * 1.4;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      const env = Math.pow(1 - i / data.length, 1.35) * (0.7 + 0.3 * Math.sin(i / (ctx.sampleRate * 0.14)));
      data[i] = last * 3.6 * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(210, t);
    lp.frequency.exponentialRampToValueAtTime(75, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.32 * Math.min(1.2, strength), t + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.sfxBus);
    src.start(t);
  }

  private ambience: {
    rainGain: GainNode;
    seaGain: GainNode;
    seaFilter: BiquadFilterNode;
  } | null = null;

  /** subtle procedural rain patter & Ionian breaking surf ambience (starts only after user gesture) */
  setWeatherAmbience(rainIntensity: number, seaRoughness: number, coastProximity: number) {
    if (!this.ctx || !this.sfxBus || this.ctx.state !== 'running') return;
    const wantRain = rainIntensity > 0.05;
    const wantSea = coastProximity > 0.05 && seaRoughness > 0.05;
    if (!this.ambience && !wantRain && !wantSea) return;

    const ctx = this.ctx;
    if (!this.ambience) {
      const len = ctx.sampleRate * 3;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        data[i] = (b0 + b1 + b2 + w * 0.14) * 0.42;
      }

      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = buf;
      rainSrc.loop = true;
      const rainBp = ctx.createBiquadFilter();
      rainBp.type = 'bandpass';
      rainBp.frequency.value = 1850;
      rainBp.Q.value = 0.55;
      const rainGain = ctx.createGain();
      rainGain.gain.value = 0.0001;
      rainSrc.connect(rainBp);
      rainBp.connect(rainGain);
      rainGain.connect(this.sfxBus);
      rainSrc.start();

      const seaSrc = ctx.createBufferSource();
      seaSrc.buffer = buf;
      seaSrc.loop = true;
      const seaFilter = ctx.createBiquadFilter();
      seaFilter.type = 'lowpass';
      seaFilter.frequency.value = 340;
      const seaGain = ctx.createGain();
      seaGain.gain.value = 0.0001;
      seaSrc.connect(seaFilter);
      seaFilter.connect(seaGain);
      seaGain.connect(this.sfxBus);
      seaSrc.start();

      this.ambience = { rainGain, seaGain, seaFilter };
    }

    const t = ctx.currentTime;
    const rTarget = Math.max(0.0001, Math.min(1, rainIntensity) * 0.085);
    const sTarget = Math.max(0.0001, Math.min(1, coastProximity) * (0.02 + Math.min(1, seaRoughness) * 0.09));
    this.ambience.rainGain.gain.setTargetAtTime(rTarget, t, 0.25);
    this.ambience.seaGain.gain.setTargetAtTime(sTarget, t, 0.35);
    this.ambience.seaFilter.frequency.setTargetAtTime(240 + Math.min(1, seaRoughness) * 320, t, 0.35);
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
