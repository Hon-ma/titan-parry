export const Sound = {
  ctx: null as AudioContext | null,
  muted: false,

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  },

  playTone(freq: number, endFreq: number, dur: number, type: OscillatorType = 'sine', vol = 0.2, delay = 0) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    }
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  },

  playNoise(dur: number, filterFreq = 1000, vol = 0.2, filterType: BiquadFilterType = 'bandpass') {
    if (this.muted || !this.ctx) return;
    const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, this.ctx.currentTime);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start();
  },

  select() {
    this.playTone(540, 810, 0.08, 'triangle', 0.14);
  },
  confirm() {
    this.playTone(660, 1120, 0.14, 'sine', 0.18);
  },
  slash(combo = 1) {
    this.playNoise(0.11, 1700 + combo * 400, 0.16, 'bandpass');
    this.playTone(460 + combo * 90, 120, 0.09, 'triangle', 0.14);
  },
  hit(isCrit = false) {
    this.playNoise(0.08, isCrit ? 3000 : 1200, 0.22, 'lowpass');
    this.playTone(isCrit ? 340 : 160, 45, 0.13, 'sawtooth', 0.2);
    if (isCrit) this.playTone(1040, 1480, 0.12, 'sine', 0.12);
  },
  parry() {
    this.playTone(1320, 1280, 0.45, 'sine', 0.28);
    this.playTone(1980, 1920, 0.35, 'triangle', 0.22);
    this.playTone(2640, 2600, 0.5, 'sine', 0.15, 0.02);
    this.playNoise(0.08, 4200, 0.25, 'highpass');
  },
  guard() {
    this.playTone(240, 90, 0.12, 'square', 0.15);
    this.playNoise(0.1, 800, 0.2, 'lowpass');
  },
  dash() {
    this.playNoise(0.13, 950, 0.13, 'bandpass');
    this.playTone(320, 90, 0.1, 'sine', 0.09);
  },
  wire() {
    this.playTone(620, 1560, 0.09, 'triangle', 0.13);
    this.playNoise(0.07, 2300, 0.09, 'highpass');
  },
  bossWarn(isUnblockable: boolean) {
    if (isUnblockable) {
      this.playTone(185, 130, 0.36, 'sawtooth', 0.22);
      this.playTone(277, 195, 0.36, 'sawtooth', 0.14);
    } else {
      this.playTone(660, 990, 0.22, 'sine', 0.18);
    }
  },
  bossSlam() {
    this.playNoise(0.45, 210, 0.44, 'lowpass');
    this.playTone(90, 24, 0.5, 'sawtooth', 0.36);
  },
  bossStep() {
    this.playNoise(0.14, 150, 0.14, 'lowpass');
    this.playTone(68, 26, 0.18, 'triangle', 0.18);
  },
  bossRoar() {
    this.playNoise(0.95, 320, 0.35, 'lowpass');
    this.playTone(120, 42, 0.9, 'sawtooth', 0.32);
    this.playTone(180, 58, 0.85, 'triangle', 0.2, 0.05);
  },
  eyeFlash() {
    this.playTone(880, 1760, 0.22, 'sine', 0.22);
    this.playTone(1320, 2640, 0.3, 'triangle', 0.14, 0.03);
  },
  swordSwing() {
    this.playNoise(0.24, 650, 0.28, 'bandpass');
    this.playTone(210, 75, 0.24, 'sawtooth', 0.2);
  },
  slimeSquish() {
    this.playTone(220, 480, 0.18, 'sine', 0.2);
    this.playNoise(0.16, 600, 0.16, 'bandpass');
  },
  magicCast() {
    this.playTone(440, 980, 0.26, 'sine', 0.18);
    this.playTone(660, 1320, 0.26, 'triangle', 0.12, 0.04);
  },
  ultimate(isTrue: boolean) {
    this.playNoise(0.5, 1800, 0.35, 'bandpass');
    this.playTone(220, 880, 0.25, 'sawtooth', 0.25);
    this.playTone(440, 110, 0.5, 'triangle', 0.3, 0.12);
    if (isTrue) this.playTone(1320, 1760, 0.6, 'sine', 0.22, 0.05);
  },
  damage() {
    this.playTone(150, 50, 0.25, 'sawtooth', 0.3);
    this.playNoise(0.2, 500, 0.3, 'lowpass');
  },
  forgeCraft() {
    this.playNoise(0.08, 2800, 0.22, 'highpass');
    this.playTone(520, 260, 0.14, 'triangle', 0.22);
    this.playTone(1040, 1560, 0.28, 'sine', 0.16, 0.08);
    this.playTone(1320, 1320, 0.36, 'triangle', 0.1, 0.11);
  },
  forgeEnhance() {
    this.playNoise(0.07, 3400, 0.2, 'highpass');
    this.playTone(660, 990, 0.16, 'triangle', 0.18);
    this.playTone(990, 1320, 0.26, 'sine', 0.16, 0.09);
    this.playTone(1480, 1980, 0.32, 'sine', 0.11, 0.16);
  },
  forgeEvolve() {
    this.playNoise(0.14, 2400, 0.24, 'bandpass');
    this.playTone(440, 880, 0.26, 'triangle', 0.2);
    this.playTone(660, 1320, 0.34, 'sine', 0.16, 0.08);
    this.playTone(880, 1760, 0.42, 'sine', 0.15, 0.16);
    this.playTone(1320, 2090, 0.52, 'triangle', 0.12, 0.24);
  },
};
