// NOVA SALVAGE — audio.js
// All sound is synthesized live with the Web Audio API: no audio files, no
// network. Each effect is a short oscillator/noise envelope. Audio starts on
// the first user gesture (browsers block it before then) and M toggles mute.

export class SoundBank {
  constructor() {
    this.context = null;
    this.master = null;
    this.muted = false;
    this.noiseBuffer = null;
  }

  // Call from a user gesture (click / key press). Safe to call repeatedly.
  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume();
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.context = new AudioContext();
    this.master = this.context.createGain();
    this.master.gain.value = 0.32;
    this.master.connect(this.context.destination);
    const length = Math.floor(this.context.sampleRate * 0.5);
    this.noiseBuffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.32;
    return this.muted;
  }

  tone({ type = 'square', from = 440, to = 440, duration = 0.08, volume = 0.5, when = 0 }) {
    if (!this.context || this.muted) return;
    const t0 = this.context.currentTime + when;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + duration);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  noise({ duration = 0.25, volume = 0.6, lowpass = 1200, when = 0 }) {
    if (!this.context || this.muted) return;
    const t0 = this.context.currentTime + when;
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(lowpass, t0);
    filter.frequency.exponentialRampToValueAtTime(120, t0 + duration);
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(t0);
    source.stop(t0 + duration + 0.02);
  }

  shoot() {
    this.tone({ type: 'square', from: 880, to: 320, duration: 0.07, volume: 0.16 });
  }

  enemyPop() {
    this.noise({ duration: 0.18, volume: 0.4, lowpass: 2400 });
    this.tone({ type: 'triangle', from: 320, to: 60, duration: 0.16, volume: 0.35 });
  }

  bigPop() {
    this.noise({ duration: 0.45, volume: 0.6, lowpass: 1600 });
    this.tone({ type: 'sawtooth', from: 180, to: 40, duration: 0.4, volume: 0.3 });
  }

  playerHit() {
    this.noise({ duration: 0.5, volume: 0.7, lowpass: 900 });
    this.tone({ type: 'sawtooth', from: 220, to: 30, duration: 0.5, volume: 0.4 });
  }

  pickupCore() {
    this.tone({ type: 'sine', from: 660, to: 660, duration: 0.07, volume: 0.3 });
    this.tone({ type: 'sine', from: 990, to: 990, duration: 0.09, volume: 0.3, when: 0.06 });
  }

  powerup() {
    this.tone({ type: 'sine', from: 523, to: 523, duration: 0.09, volume: 0.3 });
    this.tone({ type: 'sine', from: 659, to: 659, duration: 0.09, volume: 0.3, when: 0.08 });
    this.tone({ type: 'sine', from: 784, to: 784, duration: 0.14, volume: 0.3, when: 0.16 });
  }

  waveStart() {
    this.tone({ type: 'triangle', from: 392, to: 392, duration: 0.12, volume: 0.3 });
    this.tone({ type: 'triangle', from: 523, to: 523, duration: 0.18, volume: 0.3, when: 0.1 });
  }

  waveClear() {
    this.tone({ type: 'triangle', from: 523, to: 523, duration: 0.1, volume: 0.28 });
    this.tone({ type: 'triangle', from: 659, to: 659, duration: 0.1, volume: 0.28, when: 0.09 });
    this.tone({ type: 'triangle', from: 784, to: 784, duration: 0.2, volume: 0.28, when: 0.18 });
  }

  gameOver() {
    this.tone({ type: 'sawtooth', from: 330, to: 330, duration: 0.22, volume: 0.3 });
    this.tone({ type: 'sawtooth', from: 262, to: 262, duration: 0.22, volume: 0.3, when: 0.2 });
    this.tone({ type: 'sawtooth', from: 196, to: 98, duration: 0.5, volume: 0.3, when: 0.4 });
  }
}
