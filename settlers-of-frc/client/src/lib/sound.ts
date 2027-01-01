import type { SoundEvent } from '@settlers-frc/shared';

/**
 * Procedural Web Audio API sound engine with zero external asset dependency.
 * Also supports optional /sounds/<event>.mp3 overrides if you add audio files later.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 0.65;
  private audioCache = new Map<string, HTMLAudioElement>();

  constructor() {
    try {
      const savedMute = localStorage.getItem('settlers_frc_muted');
      const savedVol = localStorage.getItem('settlers_frc_volume');
      if (savedMute === 'true') this.muted = true;
      if (savedVol !== null) this.volume = Math.max(0, Math.min(1, Number(savedVol)));
    } catch {
      // ignore
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getVolume(): number {
    return this.volume;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem('settlers_frc_muted', String(muted));
    } catch {
      // ignore
    }
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    try {
      localStorage.setItem('settlers_frc_volume', String(this.volume));
    } catch {
      // ignore
    }
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainLevel = 0.2,
    delay = 0,
    slideTo?: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    const now = ctx.currentTime + delay;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainLevel * this.volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public play(event: SoundEvent): void {
    if (this.muted || this.volume <= 0) return;

    // Optional custom audio file override if present in /public/sounds/<event>.mp3
    const cached = this.audioCache.get(event);
    if (cached) {
      cached.volume = this.volume;
      cached.currentTime = 0;
      cached.play().catch(() => this.synthesize(event));
      return;
    }

    this.synthesize(event);
  }

  /** Pneumatic hiss: a short burst of filtered noise. */
  private air(duration: number, freq: number, delay = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    src.buffer = buf;
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    gain.gain.value = 0.35 * this.volume;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(ctx.currentTime + delay);
  }

  private synthesize(event: SoundEvent): void {
    const servo = (from: number, to: number, d = 0.18, delay = 0) => this.tone(from, d, 'sawtooth', 0.09, delay, to);
    const beeps = (...f: number[]) => f.forEach((hz, i) => this.tone(hz, 0.09, 'square', 0.08, i * 0.1));
    const clank = (delay = 0) => {
      this.air(0.05, 3200, delay);
      this.tone(190, 0.08, 'square', 0.1, delay, 90);
    };
    switch (event) {
      case 'dice': for (let i = 0; i < 6; i++) clank(i * 0.06); this.air(0.25, 1800, 0.38); break;
      case 'resources': beeps(880, 1320); break;
      case 'build_road':
      case 'build_ship': servo(220, 520); clank(0.18); break;
      case 'build_settlement': servo(160, 640, 0.3); clank(0.3); break;
      case 'build_city': servo(120, 480, 0.25); servo(300, 900, 0.25, 0.25); this.air(0.3, 2400, 0.5); break;
      case 'trade_offer': beeps(660, 990); break;
      case 'trade_counter': beeps(990, 660); break;
      case 'trade_accept': beeps(660, 880, 1320); break;
      case 'dev_card': servo(400, 1200); beeps(1568); break;
      case 'robber':
      case 'barbarian': for (let i = 0; i < 3; i++) this.tone(220, 0.16, 'square', 0.12, i * 0.22); break;
      case 'knight': this.air(0.2, 900); clank(0.15); break;
      case 'fog_discover': servo(300, 1500, 0.4); break;
      case 'your_turn': beeps(784, 784, 1175); break;
      case 'victory': beeps(523, 659, 784, 1047, 784, 1047); this.air(0.6, 2000, 0.6); break;
    }
  }
}

export const soundEngine = new SoundEngine();
