/**
 * Original procedural jungle score and sound effects. No audio files, samples,
 * network requests or copyrighted melodies are used.
 */
export class JungleAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.musicBus = null;
    this.sfxBus = null;
    this.noiseBuffer = null;
    this.timer = null;
    this.step = 0;
    this.nextStepAt = 0;
    this.intensity = 0.25;
    this.musicEnabled = readFlag('khet-music', true);
    this.soundEnabled = readFlag('khet-sound', true);
  }

  ensure() {
    if (!this.context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = 0.48;
      this.master.connect(this.context.destination);
      this.musicBus = this.context.createGain();
      this.musicBus.gain.value = this.musicEnabled ? 0.16 + this.intensity * 0.08 : 0;
      this.musicBus.connect(this.master);
      this.sfxBus = this.context.createGain();
      this.sfxBus.gain.value = this.soundEnabled ? 0.62 : 0;
      this.sfxBus.connect(this.master);
      this.noiseBuffer = this.makeNoiseBuffer(2);
    }
    if (this.context.state === 'suspended') this.context.resume().catch(() => {});
    if (this.musicEnabled) this.startMusic();
    return this.context;
  }

  makeNoiseBuffer(seconds) {
    const length = Math.max(1, Math.floor(this.context.sampleRate * seconds));
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.82 + white * 0.18;
      data[i] = last;
    }
    return buffer;
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = Boolean(enabled);
    writeFlag('khet-music', this.musicEnabled);
    if (this.musicEnabled) {
      this.ensure();
      if (this.musicBus && this.context) this.musicBus.gain.setTargetAtTime(0.16 + this.intensity * 0.08, this.context.currentTime, 0.08);
      this.startMusic();
    } else {
      this.stopMusic();
      if (this.musicBus && this.context) this.musicBus.gain.setTargetAtTime(0, this.context.currentTime, 0.04);
    }
  }

  setSoundEnabled(enabled) {
    this.soundEnabled = Boolean(enabled);
    writeFlag('khet-sound', this.soundEnabled);
    if (this.soundEnabled) this.ensure();
    if (this.sfxBus && this.context) this.sfxBus.gain.setTargetAtTime(this.soundEnabled ? 0.62 : 0, this.context.currentTime, 0.025);
  }

  setIntensity(value) {
    this.intensity = Math.max(0, Math.min(1, value));
    if (this.musicBus && this.context && this.musicEnabled) {
      this.musicBus.gain.setTargetAtTime(0.16 + this.intensity * 0.08, this.context.currentTime, 0.2);
    }
  }

  startMusic() {
    if (!this.context || !this.musicEnabled || this.timer) return;
    this.nextStepAt = this.context.currentTime + 0.08;
    this.timer = window.setInterval(() => this.schedule(), 90);
    this.schedule();
  }

  stopMusic() {
    if (this.timer) window.clearInterval(this.timer);
    this.timer = null;
  }

  schedule() {
    if (!this.context || !this.musicEnabled) return;
    const stepDuration = 60 / 74 / 4;
    while (this.nextStepAt < this.context.currentTime + 0.38) {
      this.scheduleStep(this.step, this.nextStepAt, stepDuration);
      this.nextStepAt += stepDuration;
      this.step = (this.step + 1) % 64;
    }
  }

  scheduleStep(step, at, stepDuration) {
    const chords = [
      [146.83, 174.61, 220.00], // D minor
      [116.54, 146.83, 174.61], // B flat
      [130.81, 164.81, 196.00], // C
      [110.00, 130.81, 164.81], // A suspended color
    ];
    const scale = [293.66, 349.23, 392.00, 440.00, 523.25, 587.33, 698.46, 783.99];
    const melody = [0, 2, 4, 3, 1, 4, 5, 2, 0, 3, 6, 4, 2, 5, 3, 1];

    if (step % 16 === 0) {
      const chord = chords[Math.floor(step / 16) % chords.length];
      chord.forEach((frequency, index) => {
        this.musicTone(frequency, stepDuration * 15.5, at, {
          type: index === 1 ? 'triangle' : 'sine',
          volume: 0.028,
          attack: 0.45,
          release: 1.1,
          detune: index * 4 - 4,
          filter: 720,
        });
        this.musicTone(frequency / 2, stepDuration * 15.5, at, {
          type: 'sine', volume: 0.018, attack: 0.6, release: 1.2, filter: 420,
        });
      });
    }

    if (step % 2 === 0) {
      const note = scale[melody[(step / 2) % melody.length] % scale.length];
      this.musicTone(note, stepDuration * 1.7, at, {
        type: 'triangle', volume: 0.032 + this.intensity * 0.012, attack: 0.008, release: 0.22, filter: 1800,
      });
      if (step % 8 === 6) this.musicTone(note * 2, stepDuration * 1.2, at + stepDuration * 0.5, {
        type: 'sine', volume: 0.014, attack: 0.005, release: 0.18, filter: 2400,
      });
    }

    if (step % 8 === 0 || step % 16 === 11) this.musicDrum(at, step % 16 === 11 ? 0.65 : 1);
    if (step % 4 === 2) this.musicNoise(0.055, at, 0.012 + this.intensity * 0.006, 4200);
    if (step % 16 === 14) this.musicNoise(0.13, at, 0.018, 1200);
    if (step === 29 || step === 61) {
      this.musicTone(1320, 0.12, at, { type: 'sine', volume: 0.012, endFrequency: 2100, attack: 0.01, release: 0.1, filter: 3000 });
      this.musicTone(1760, 0.16, at + 0.14, { type: 'sine', volume: 0.009, endFrequency: 1180, attack: 0.01, release: 0.14, filter: 3000 });
    }
  }

  musicTone(frequency, duration, at, options = {}) {
    if (!this.context || !this.musicBus) return;
    const {
      type = 'sine', volume = 0.03, attack = 0.02, release = 0.2,
      endFrequency = frequency, detune = 0, filter = 1600,
    } = options;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    const biquad = this.context.createBiquadFilter();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(30, frequency), at);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, endFrequency), at + duration);
    oscillator.detune.value = detune;
    biquad.type = 'lowpass';
    biquad.frequency.value = filter;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), at + Math.min(attack, duration * 0.35));
    gain.gain.setValueAtTime(Math.max(0.0002, volume), at + Math.max(attack, duration - release));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    oscillator.connect(biquad);
    biquad.connect(gain);
    gain.connect(this.musicBus);
    oscillator.start(at);
    oscillator.stop(at + duration + 0.03);
  }

  musicDrum(at, strength = 1) {
    this.musicTone(115 * strength, 0.24, at, {
      type: 'sine', volume: 0.075 * strength, endFrequency: 42, attack: 0.004, release: 0.2, filter: 500,
    });
    this.musicNoise(0.08, at, 0.018 * strength, 480);
  }

  musicNoise(duration, at, volume, frequency) {
    if (!this.context || !this.musicBus || !this.noiseBuffer) return;
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = this.noiseBuffer;
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 0.7;
    gain.gain.setValueAtTime(Math.max(0.0002, volume), at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);
    source.start(at);
    source.stop(at + duration + 0.02);
  }

  tone(frequency, duration = 0.12, options = {}) {
    const ctx = this.ensure();
    if (!ctx || !this.sfxBus || !this.soundEnabled) return;
    const { type = 'sine', volume = 0.08, delay = 0, endFrequency = frequency } = options;
    const at = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(30, frequency), at);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, endFrequency), at + duration);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), at + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    oscillator.connect(gain);
    gain.connect(this.sfxBus);
    oscillator.start(at);
    oscillator.stop(at + duration + 0.025);
  }

  noise(duration = 0.12, volume = 0.025, delay = 0, frequency = 1200) {
    const ctx = this.ensure();
    if (!ctx || !this.sfxBus || !this.soundEnabled || !this.noiseBuffer) return;
    const at = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    source.buffer = this.noiseBuffer;
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    gain.gain.setValueAtTime(Math.max(0.0002, volume), at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    source.start(at);
    source.stop(at + duration + 0.02);
  }

  play(name) {
    if (!this.soundEnabled) return;
    switch (name) {
      case 'select': this.tone(480, 0.055, { volume: 0.035, endFrequency: 620 }); break;
      case 'move': this.tone(240, 0.12, { type: 'triangle', volume: 0.055, endFrequency: 390 }); break;
      case 'rotate': this.tone(360, 0.14, { type: 'triangle', volume: 0.045, endFrequency: 520 }); this.tone(540, 0.1, { volume: 0.025, delay: 0.06, endFrequency: 420 }); break;
      case 'deploy': [392, 523, 659].forEach((note, i) => this.tone(note, 0.2, { type: 'sine', volume: 0.04, delay: i * 0.055, endFrequency: note * 1.03 })); break;
      case 'fly': this.tone(420, 0.28, { type: 'sine', volume: 0.045, endFrequency: 1260 }); this.noise(0.18, 0.012, 0.03, 2600); break;
      case 'laser': this.tone(130, 0.42, { type: 'sawtooth', volume: 0.055, endFrequency: 1450 }); this.tone(920, 0.34, { type: 'square', volume: 0.018, delay: 0.04, endFrequency: 180 }); this.noise(0.28, 0.022, 0, 1800); break;
      case 'piercing': this.tone(90, 0.55, { type: 'sawtooth', volume: 0.07, endFrequency: 1800 }); this.tone(1400, 0.4, { type: 'square', volume: 0.025, delay: 0.06, endFrequency: 240 }); this.noise(0.4, 0.035, 0, 2400); break;
      case 'hit': this.tone(95, 0.25, { type: 'sawtooth', volume: 0.07, endFrequency: 38 }); this.noise(0.2, 0.05, 0, 700); break;
      case 'error': this.tone(150, 0.16, { type: 'square', volume: 0.035, endFrequency: 105 }); break;
      case 'win': [392, 523, 659, 784, 1047].forEach((note, i) => this.tone(note, 0.42, { type: 'triangle', volume: 0.06, delay: i * 0.1, endFrequency: note * 1.02 })); break;
      case 'lose': [330, 277, 220, 165].forEach((note, i) => this.tone(note, 0.36, { type: 'triangle', volume: 0.045, delay: i * 0.12, endFrequency: note * 0.9 })); break;
      case 'ui': this.tone(660, 0.045, { volume: 0.022, endFrequency: 760 }); break;
      default: break;
    }
  }
}

function readFlag(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value === 'on';
  } catch { return fallback; }
}

function writeFlag(key, value) {
  try { localStorage.setItem(key, value ? 'on' : 'off'); } catch { /* private mode */ }
}
