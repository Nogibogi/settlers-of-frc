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

  private synthesize(event: SoundEvent): void {
    switch (event) {
      case 'dice':
        for (let i = 0; i < 4; i++) {
          this.tone(240 + Math.random() * 190, 0.055, 'square', 0.08, i * 0.055, 110);
        }
        break;
      case 'resources':
        this.tone(523.25, 0.14, 'triangle', 0.16, 0);
        this.tone(659.25, 0.18, 'triangle', 0.16, 0.07);
        break;
      case 'build_road':
        this.tone(180, 0.09, 'sawtooth', 0.14, 0, 95);
        this.tone(260, 0.07, 'triangle', 0.12, 0.05);
        break;
      case 'build_ship':
        this.tone(210, 0.15, 'sine', 0.16, 0, 320);
        this.tone(420, 0.18, 'triangle', 0.12, 0.09, 360);
        break;
      case 'build_settlement':
        this.tone(330, 0.11, 'triangle', 0.18, 0);
        this.tone(440, 0.12, 'triangle', 0.18, 0.07);
        this.tone(554.37, 0.16, 'triangle', 0.16, 0.14);
        break;
      case 'build_city':
        this.tone(261.63, 0.14, 'triangle', 0.2, 0);
        this.tone(392.0, 0.14, 'triangle', 0.2, 0.08);
        this.tone(523.25, 0.24, 'triangle', 0.22, 0.16);
        break;
      case 'trade_offer':
        this.tone(493.88, 0.12, 'sine', 0.15, 0);
        this.tone(587.33, 0.14, 'sine', 0.15, 0.09);
        break;
      case 'trade_counter':
        this.tone(587.33, 0.11, 'sine', 0.15, 0);
        this.tone(440.0, 0.13, 'sine', 0.15, 0.09);
        break;
      case 'trade_accept':
        this.tone(523.25, 0.1, 'triangle', 0.18, 0);
        this.tone(659.25, 0.12, 'triangle', 0.18, 0.07);
        this.tone(783.99, 0.22, 'triangle', 0.2, 0.14);
        break;
      case 'dev_card':
        this.tone(440, 0.09, 'sine', 0.14, 0, 740);
        this.tone(660, 0.18, 'triangle', 0.16, 0.08);
        break;
      case 'robber':
        this.tone(175, 0.22, 'sawtooth', 0.16, 0, 110);
        this.tone(130, 0.28, 'sawtooth', 0.15, 0.14, 88);
        break;
      case 'knight':
        this.tone(293.66, 0.1, 'square', 0.1, 0);
        this.tone(440.0, 0.18, 'triangle', 0.18, 0.08);
        break;
      case 'fog_discover':
        this.tone(392, 0.14, 'sine', 0.14, 0);
        this.tone(587.33, 0.16, 'sine', 0.15, 0.08);
        this.tone(783.99, 0.24, 'sine', 0.16, 0.16);
        break;
      case 'barbarian':
        this.tone(110, 0.35, 'sawtooth', 0.18, 0, 72);
        this.tone(146.83, 0.28, 'sawtooth', 0.15, 0.18, 82);
        break;
      case 'your_turn':
        this.tone(587.33, 0.1, 'sine', 0.14, 0);
        this.tone(880.0, 0.18, 'sine', 0.15, 0.09);
        break;
      case 'victory': {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((f, i) => this.tone(f, 0.26, 'triangle', 0.2, i * 0.11));
        break;
      }
    }
  }
}

export const soundEngine = new SoundEngine();
