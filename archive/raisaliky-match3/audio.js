/** Small WebAudio synthesizer — no downloads, no audio assets. */
export class SoundEngine {
  constructor() {
    this.context = null;
    this.enabled = localStorage.getItem('raisaliky-sound') !== 'off';
    this.master = null;
  }

  ensure() {
    if (!this.enabled) return null;
    if (!this.context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.context.destination);
    }
    if (this.context.state === 'suspended') this.context.resume().catch(() => {});
    return this.context;
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    localStorage.setItem('raisaliky-sound', enabled ? 'on' : 'off');
    if (enabled) this.ensure();
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(enabled ? 0.55 : 0, this.context.currentTime, 0.02);
    }
  }

  tone(frequency, duration = 0.12, options = {}) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const {
      type = 'sine', volume = 0.08, delay = 0, endFrequency = frequency,
    } = options;
    const now = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, endFrequency), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + Math.min(0.018, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.03);
  }

  noise(duration = 0.12, volume = 0.025, delay = 0) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    const now = ctx.currentTime + delay;
    source.buffer = buffer;
    filter.type = 'highpass';
    filter.frequency.value = 900;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(now);
  }

  play(name, intensity = 1) {
    if (!this.enabled) return;
    const step = Math.min(5, Math.max(0, intensity - 1));
    switch (name) {
      case 'select':
        this.tone(420, 0.055, { type: 'sine', volume: 0.035, endFrequency: 520 });
        break;
      case 'swap':
        this.tone(260, 0.11, { type: 'triangle', volume: 0.055, endFrequency: 430 });
        this.tone(390, 0.08, { type: 'sine', volume: 0.025, delay: 0.05, endFrequency: 520 });
        break;
      case 'invalid':
        this.tone(170, 0.16, { type: 'sawtooth', volume: 0.035, endFrequency: 105 });
        break;
      case 'match':
        this.tone(440 + step * 65, 0.16, { type: 'triangle', volume: 0.065, endFrequency: 660 + step * 80 });
        this.tone(660 + step * 80, 0.2, { type: 'sine', volume: 0.045, delay: 0.055, endFrequency: 880 + step * 90 });
        this.noise(0.08, 0.012);
        break;
      case 'special':
        this.tone(180, 0.28, { type: 'sawtooth', volume: 0.05, endFrequency: 760 });
        this.tone(720, 0.25, { type: 'sine', volume: 0.05, delay: 0.08, endFrequency: 240 });
        this.noise(0.2, 0.025);
        break;
      case 'star':
        [523, 659, 784, 1047].forEach((note, i) => this.tone(note, 0.25, { type: 'sine', volume: 0.045, delay: i * 0.065, endFrequency: note * 1.02 }));
        break;
      case 'rewind':
        this.tone(680, 0.32, { type: 'triangle', volume: 0.05, endFrequency: 150 });
        break;
      case 'shuffle':
        for (let i = 0; i < 5; i++) this.tone(220 + i * 55, 0.09, { type: 'triangle', volume: 0.025, delay: i * 0.045, endFrequency: 300 + i * 40 });
        break;
      case 'win':
        [392, 523, 659, 784, 1047].forEach((note, i) => this.tone(note, 0.38, { type: 'triangle', volume: 0.055, delay: i * 0.11, endFrequency: note * 1.01 }));
        break;
      case 'lose':
        [330, 277, 220].forEach((note, i) => this.tone(note, 0.32, { type: 'triangle', volume: 0.04, delay: i * 0.14, endFrequency: note * 0.92 }));
        break;
      default:
        break;
    }
  }
}
