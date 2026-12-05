/** Tiny WebAudio SFX (no assets — oscillators & noise) */
export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private lastHonk = 0;
  private masterVolume = 0.9;
  private sfxVolume = 1.0;
  private userSuspended = false;

  /** created lazily on first user gesture */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !this.userSuspended) {
        void this.ctx.resume().catch(() => {});
      }
      return;
    }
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
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.22 * rate), t + 0.03);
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
    g.gain.setValueAtTime(Math.max(0.002, 0.5 * Math.min(1.4, strength)), t);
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

  private vehicleSynth: {
    osc1: OscillatorNode;
    osc2: OscillatorNode;
    engineFilter: BiquadFilterNode;
    engineGain: GainNode;
    turboOsc: OscillatorNode;
    turboGain: GainNode;
    screechFilter: BiquadFilterNode;
    screechGain: GainNode;
    nosFilter: BiquadFilterNode;
    nosGain: GainNode;
  } | null = null;

  /**
   * Procedural NFS-style engine, turbo, tire-screech, and NOS audio.
   * Strictly active while the player is driving a vehicle (silenced immediately on foot).
   */
  updateVehicleDriveAudio(
    active: boolean,
    opts?: {
      rpmNorm: number;
      throttle: number;
      speedNorm: number;
      driftIntensity: number;
      nosActive: boolean;
      justShifted: boolean;
      isMoto: boolean;
      isHeavy: boolean;
      inCockpit: boolean;
    },
  ) {
    if (!this.ctx || !this.sfxBus || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    if (!active || !opts) {
      if (this.vehicleSynth) {
        this.vehicleSynth.engineGain.gain.setTargetAtTime(0.0001, t, 0.045);
        this.vehicleSynth.turboGain.gain.setTargetAtTime(0.0001, t, 0.045);
        this.vehicleSynth.screechGain.gain.setTargetAtTime(0.0001, t, 0.045);
        this.vehicleSynth.nosGain.gain.setTargetAtTime(0.0001, t, 0.045);
      }
      return;
    }

    if (!this.vehicleSynth) {
      // Dual-oscillator harmonic engine (sawtooth + triangle sub-octave)
      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 65;

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 32.5;

      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 380;
      engineFilter.Q.value = 2.4;

      const engineGain = ctx.createGain();
      engineGain.gain.value = 0.0001;

      osc1.connect(engineFilter);
      osc2.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(this.sfxBus);
      osc1.start();
      osc2.start();

      // Subtle turbocharger spool whistle
      const turboOsc = ctx.createOscillator();
      turboOsc.type = 'sine';
      turboOsc.frequency.value = 1100;
      const turboGain = ctx.createGain();
      turboGain.gain.value = 0.0001;
      turboOsc.connect(turboGain);
      turboGain.connect(this.sfxBus);
      turboOsc.start();

      // Shared white-noise buffer for tire screech & NOS turbine jet
      const nLen = ctx.sampleRate * 2;
      const nBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
      const nData = nBuf.getChannelData(0);
      for (let i = 0; i < nLen; i++) nData[i] = Math.random() * 2 - 1;

      const screechSrc = ctx.createBufferSource();
      screechSrc.buffer = nBuf;
      screechSrc.loop = true;
      const screechFilter = ctx.createBiquadFilter();
      screechFilter.type = 'bandpass';
      screechFilter.frequency.value = 1480;
      screechFilter.Q.value = 5.5;
      const screechGain = ctx.createGain();
      screechGain.gain.value = 0.0001;
      screechSrc.connect(screechFilter);
      screechFilter.connect(screechGain);
      screechGain.connect(this.sfxBus);
      screechSrc.start();

      const nosSrc = ctx.createBufferSource();
      nosSrc.buffer = nBuf;
      nosSrc.loop = true;
      const nosFilter = ctx.createBiquadFilter();
      nosFilter.type = 'bandpass';
      nosFilter.frequency.value = 520;
      nosFilter.Q.value = 1.2;
      const nosGain = ctx.createGain();
      nosGain.gain.value = 0.0001;
      nosSrc.connect(nosFilter);
      nosFilter.connect(nosGain);
      nosGain.connect(this.sfxBus);
      nosSrc.start();

      this.vehicleSynth = {
        osc1,
        osc2,
        engineFilter,
        engineGain,
        turboOsc,
        turboGain,
        screechFilter,
        screechGain,
        nosFilter,
        nosGain,
      };
    }

    const v = this.vehicleSynth;
    const rpm = Math.max(0.1, Math.min(1, opts.rpmNorm));
    const load = Math.max(0, Math.min(1, Math.abs(opts.throttle)));

    // Engine fundamental pitch tailored per vehicle class
    const baseHz = opts.isMoto ? 92 : opts.isHeavy ? 42 : 58;
    const topHz = opts.isMoto ? 340 : opts.isHeavy ? 145 : 225;
    const f1 = baseHz + rpm * (topHz - baseHz) + (opts.nosActive ? 28 : 0);
    v.osc1.frequency.setTargetAtTime(f1, t, 0.035);
    v.osc2.frequency.setTargetAtTime(f1 * (opts.isMoto ? 1.5 : 0.5), t, 0.035);

    // Cabin damping: slightly warmer, richer filter inside cockpit vs crisper outside
    const cutoffBase = opts.inCockpit ? 280 : 380;
    const cutoffTop = opts.inCockpit ? 1250 : 1850;
    v.engineFilter.frequency.setTargetAtTime(
      cutoffBase + rpm * (cutoffTop - cutoffBase) * (0.55 + load * 0.45) + (opts.nosActive ? 450 : 0),
      t,
      0.04,
    );
    const engVol = (0.045 + rpm * 0.055 + load * 0.035) * (opts.inCockpit ? 0.85 : 1.0);
    v.engineGain.gain.setTargetAtTime(engVol, t, 0.05);

    // Turbo spool whine at high RPM under throttle
    const turboLevel = !opts.isHeavy && load > 0.25 && rpm > 0.48
      ? (rpm - 0.48) * 0.028 * (opts.nosActive ? 1.8 : 1.0)
      : 0.0001;
    v.turboOsc.frequency.setTargetAtTime(980 + rpm * 1650 + (opts.nosActive ? 520 : 0), t, 0.06);
    v.turboGain.gain.setTargetAtTime(Math.max(0.0001, turboLevel), t, 0.06);

    // Tire screech when drifting / power-sliding
    const screechAmt = opts.driftIntensity > 0.14 ? Math.min(1, (opts.driftIntensity - 0.14) / 0.72) : 0;
    v.screechFilter.frequency.setTargetAtTime(1250 + opts.speedNorm * 580 + screechAmt * 220, t, 0.05);
    v.screechGain.gain.setTargetAtTime(Math.max(0.0001, screechAmt * 0.095), t, 0.04);

    // NOS turbine jet roar
    v.nosFilter.frequency.setTargetAtTime(opts.nosActive ? 640 + opts.speedNorm * 480 : 320, t, 0.05);
    v.nosGain.gain.setTargetAtTime(opts.nosActive ? 0.145 : 0.0001, t, 0.05);

    // Crisp upshift turbo blow-off hiss & exhaust pop
    if (opts.justShifted) {
      this.playShiftPop(opts.isHeavy);
    }
  }

  /** Crisp upshift turbo blow-off valve flutter + exhaust pop */
  playShiftPop(isHeavy = false) {
    if (!this.ctx || !this.sfxBus || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    // Short exhaust pop thump
    const pop = ctx.createOscillator();
    pop.type = 'triangle';
    pop.frequency.setValueAtTime(isHeavy ? 95 : 155, t);
    pop.frequency.exponentialRampToValueAtTime(42, t + 0.09);
    const popG = ctx.createGain();
    popG.gain.setValueAtTime(0.11, t);
    popG.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    pop.connect(popG);
    popG.connect(this.sfxBus);
    pop.start(t);
    pop.stop(t + 0.12);

    // Subtle blow-off hiss
    if (!isHeavy) {
      const len = Math.floor(ctx.sampleRate * 0.14);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(2800, t);
      hp.frequency.exponentialRampToValueAtTime(1400, t + 0.13);
      hp.Q.value = 2.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.055, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.sfxBus);
      src.start(t);
    }
  }

  private stadiumCrowd: { gain: GainNode; filter: BiquadFilterNode } | null = null;

  /** Procedural stadium crowd roar bed (strictly active during a football match at Massimino). */
  updateStadiumCrowd(active: boolean, excitement = 0.35) {
    if (!this.ctx || !this.sfxBus || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    if (!active) {
      if (this.stadiumCrowd) {
        this.stadiumCrowd.gain.gain.setTargetAtTime(0.0001, t, 0.08);
      }
      return;
    }
    if (!this.stadiumCrowd) {
      const len = ctx.sampleRate * 3;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.992 * b0 + w * 0.04;
        b1 = 0.965 * b1 + w * 0.05;
        b2 = 0.890 * b2 + w * 0.07;
        data[i] = (b0 + b1 + b2) * 0.45;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 540;
      filter.Q.value = 0.65;
      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxBus);
      src.start();
      this.stadiumCrowd = { gain, filter };
    }
    const ex = Math.max(0, Math.min(1, excitement));
    this.stadiumCrowd.gain.gain.setTargetAtTime(0.032 + ex * 0.095, t, 0.14);
    this.stadiumCrowd.filter.frequency.setTargetAtTime(460 + ex * 620, t, 0.16);
  }

  /** Dual-frequency modulated referee pea-whistle */
  playRefereeWhistle(pattern: 'short' | 'kickoff' | 'halftime' | 'fulltime' = 'short') {
    this.ensure();
    if (!this.ctx || !this.sfxBus) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const notes: readonly [number, number][] =
      pattern === 'fulltime'
        ? [[0, 0.14], [0.20, 0.14], [0.40, 0.42]]
        : pattern === 'halftime'
          ? [[0, 0.16], [0.22, 0.34]]
          : pattern === 'kickoff'
            ? [[0, 0.28]]
            : [[0, 0.14]];

    for (const [off, dur] of notes) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(2720, t0 + off);
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 34;
      const lfoG = ctx.createGain();
      lfoG.gain.value = 95;
      lfo.connect(lfoG);
      lfoG.connect(o.frequency);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0 + off);
      g.gain.exponentialRampToValueAtTime(0.14, t0 + off + 0.018);
      g.gain.setValueAtTime(0.13, t0 + off + Math.max(0.03, dur - 0.03));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + off + dur);

      o.connect(g);
      g.connect(this.sfxBus);
      o.start(t0 + off);
      lfo.start(t0 + off);
      o.stop(t0 + off + dur + 0.04);
      lfo.stop(t0 + off + dur + 0.04);
    }
  }

  /** Crisp leather football kick thud */
  playBallKick(power = 0.65) {
    this.ensure();
    if (!this.ctx || !this.sfxBus) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const p = Math.max(0.25, Math.min(1.2, power));

    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(165 + p * 55, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.11);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.32 * p, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    o.connect(g);
    g.connect(this.sfxBus);
    o.start(t);
    o.stop(t + 0.14);
  }

  /** Metallic goalpost / crossbar clang */
  playPostHit() {
    this.ensure();
    if (!this.ctx || !this.sfxBus) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    for (const freq of [440, 695, 1120]) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      o.connect(g);
      g.connect(this.sfxBus);
      o.start(t);
      o.stop(t + 0.46);
    }
  }

  /** Explosive Massimino crowd roar + brass FIFA '98 goal fanfare */
  playGoalRoar(isHome = true) {
    this.ensure();
    if (!this.ctx || !this.sfxBus) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    // Crowd cheer burst
    const dur = 1.9;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const env = Math.sin(Math.min(1, i / (ctx.sampleRate * 0.25)) * Math.PI * 0.5) * Math.pow(1 - i / data.length, 0.6);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(920, t);
    bp.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxBus);
    src.start(t);

    // Classic FIFA '98 celebratory stadium horn triad for Catania goals
    if (isHome) {
      for (const [f, off, d] of [[392, 0.05, 0.18], [494, 0.22, 0.18], [587, 0.40, 0.45]] as const) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 1400;
        const hg = ctx.createGain();
        hg.gain.setValueAtTime(0.0001, t + off);
        hg.gain.exponentialRampToValueAtTime(0.09, t + off + 0.03);
        hg.gain.exponentialRampToValueAtTime(0.0001, t + off + d);
        o.connect(lp);
        lp.connect(hg);
        hg.connect(this.sfxBus);
        o.start(t + off);
        o.stop(t + off + d + 0.04);
      }
    }
  }

  /** short UI beep (skips when AudioContext is suspended so queued pause beeps never blast on resume!) */
  beep() {
    if (this.userSuspended) return;
    this.ensure();
    if (!this.ctx || !this.sfxBus || this.ctx.state !== 'running') return;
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
    this.userSuspended = true;
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend().catch(() => {});
  }

  /** resume the whole audio graph (menu closed) */
  resume() {
    this.userSuspended = false;
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
  }

  /** stop all active loops/timers and close the AudioContext on unmount */
  dispose() {
    if (this.ambSiren) {
      window.clearInterval(this.ambSiren.timer);
      try { this.ambSiren.osc.stop(); } catch { /* ignore */ }
      this.ambSiren = null;
    }
    if (this.siren) {
      try { this.siren.osc.stop(); this.siren.lfo.stop(); } catch { /* ignore */ }
      this.siren = null;
    }
    this.ambience = null;
    this.vehicleSynth = null;
    this.stadiumCrowd = null;
    if (this.ctx) {
      const ctx = this.ctx;
      this.ctx = null;
      this.master = null;
      this.sfxBus = null;
      if (ctx.state !== 'closed') {
        void ctx.close().catch(() => { /* ignore */ });
      }
    }
  }
}
