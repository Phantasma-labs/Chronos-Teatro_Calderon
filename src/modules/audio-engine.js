import { Howl, Howler } from 'howler';

/**
 * Howler.js + Web Audio API Procedural Spatial Audio Engine
 * Generates rich, atmospheric soundscapes and sound effects for each historical era.
 */
export class AudioEngine {
  constructor(erasData) {
    this.eras = erasData;
    this.isMuted = true; // Default muted for web audio browser safety
    this.isInitialized = false;
    this.activeTrack = null;
    this.audioContext = null;
    this.nodes = {};
    this.currentEraId = null;

    this.volume = 0.6;
  }

  init() {
    if (this.isInitialized) return;

    try {
      // Create Web Audio Context for procedural soundscapes
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.audioContext = new AudioCtx();
      }
      this.isInitialized = true;
    } catch (err) {
      console.warn('Web Audio API initialized with limited context support:', err);
    }
  }

  toggleMute() {
    this.init();

    if (this.audioContext && this.audioContext.state === 'suspended') {
      this.audioContext.resume();
    }

    this.isMuted = !this.isMuted;
    Howler.mute(this.isMuted);

    if (!this.isMuted && this.currentEraId) {
      this.playEraSoundscape(this.currentEraId);
    } else {
      this.stopAll();
    }

    return this.isMuted;
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, vol));
    Howler.volume(this.volume);
    if (this.nodes.masterGain) {
      this.nodes.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.volume, this.audioContext.currentTime);
    }
  }

  playEraSoundscape(eraId) {
    this.currentEraId = eraId;
    if (this.isMuted || !this.audioContext) return;

    this.stopAll();

    const ctx = this.audioContext;
    const now = ctx.currentTime;

    // Master Gain
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.01, now);
    master.gain.exponentialRampToValueAtTime(this.volume, now + 1.2);
    master.connect(ctx.destination);
    this.nodes.masterGain = master;

    // Synthesize unique procedural soundscape per era
    switch (eraId) {
      case 'era-present':
        this.createAmbientPad(ctx, master, [220, 277.18, 329.63, 440], 'sine'); // A Major warmth
        this.createChimeOscillator(ctx, master, 880);
        break;

      case 'era-1914':
        this.createWindNoise(ctx, master, 0.4);
        this.createBattleDrumPulse(ctx, master);
        break;

      case 'era-1897':
        this.createAmbientPad(ctx, master, [261.63, 329.63, 392.00, 523.25], 'triangle'); // C Major Opera Harmonies
        this.createChandelierShimmer(ctx, master);
        break;

      case 'era-1889':
        this.createFireCrackleNoise(ctx, master);
        this.createWindNoise(ctx, master, 0.7);
        break;

      case 'era-1830s':
        this.createDungeonEchoes(ctx, master);
        this.createWaterDrops(ctx, master);
        break;

      default:
        this.createAmbientPad(ctx, master, [220, 330, 440], 'sine');
    }
  }

  stopAll() {
    if (this.nodes.activeOscillators) {
      this.nodes.activeOscillators.forEach((osc) => {
        try { osc.stop(); } catch (e) {}
      });
    }
    this.nodes.activeOscillators = [];

    if (this.nodes.activeIntervals) {
      this.nodes.activeIntervals.forEach((id) => clearInterval(id));
    }
    this.nodes.activeIntervals = [];
  }

  // --- PROCEDURAL AUDIO GENERATORS --- //

  createAmbientPad(ctx, destination, freqs, type = 'sine') {
    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.15, ctx.currentTime);
    padGain.connect(destination);

    freqs.forEach((f) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(f, ctx.currentTime);

      // Subtle LFO modulation
      const lfo = ctx.createOscillator();
      lfo.frequency.setValueAtTime(0.2, ctx.currentTime);
      const lfoGain = ctx.createGain();
      lfoGain.gain.setValueAtTime(2, ctx.currentTime);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      lfo.start();
      osc.connect(padGain);
      osc.start();

      this.nodes.activeOscillators.push(osc, lfo);
    });
  }

  createChimeOscillator(ctx, destination, freq) {
    const chimeGain = ctx.createGain();
    chimeGain.gain.setValueAtTime(0.05, ctx.currentTime);
    chimeGain.connect(destination);

    const interval = setInterval(() => {
      if (this.isMuted) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq + (Math.random() - 0.5) * 200, ctx.currentTime);

      g.gain.setValueAtTime(0.08, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.8);

      osc.connect(g);
      g.connect(chimeGain);
      osc.start();
      osc.stop(ctx.currentTime + 2.0);
    }, 3200);

    this.nodes.activeIntervals.push(interval);
  }

  createWindNoise(ctx, destination, intensity = 0.5) {
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(300, ctx.currentTime);
    filter.Q.setValueAtTime(3.0, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08 * intensity, ctx.currentTime);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    noise.start();

    this.nodes.activeOscillators.push(noise);
  }

  createBattleDrumPulse(ctx, destination) {
    const interval = setInterval(() => {
      if (this.isMuted) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(120, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(30, ctx.currentTime + 0.3);

      g.gain.setValueAtTime(0.3, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);

      osc.connect(g);
      g.connect(destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.4);
    }, 1800);

    this.nodes.activeIntervals.push(interval);
  }

  createChandelierShimmer(ctx, destination) {
    const interval = setInterval(() => {
      if (this.isMuted) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(1200 + Math.random() * 800, ctx.currentTime);

      g.gain.setValueAtTime(0.04, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);

      osc.connect(g);
      g.connect(destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.7);
    }, 1200);

    this.nodes.activeIntervals.push(interval);
  }

  createFireCrackleNoise(ctx, destination) {
    const interval = setInterval(() => {
      if (this.isMuted) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(200 + Math.random() * 1500, ctx.currentTime);

      g.gain.setValueAtTime(0.05 + Math.random() * 0.05, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);

      osc.connect(g);
      g.connect(destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.09);
    }, 120);

    this.nodes.activeIntervals.push(interval);
  }

  createDungeonEchoes(ctx, destination) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(65, ctx.currentTime); // Low deep cellar drone

    g.gain.setValueAtTime(0.12, ctx.currentTime);

    osc.connect(g);
    g.connect(destination);
    osc.start();

    this.nodes.activeOscillators.push(osc);
  }

  createWaterDrops(ctx, destination) {
    const interval = setInterval(() => {
      if (this.isMuted) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();

      osc.type = 'sine';
      const startFreq = 800 + Math.random() * 400;
      osc.frequency.setValueAtTime(startFreq, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(startFreq + 300, ctx.currentTime + 0.06);

      g.gain.setValueAtTime(0.08, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);

      osc.connect(g);
      g.connect(destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    }, 2400);

    this.nodes.activeIntervals.push(interval);
  }
}
