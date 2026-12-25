import { SoundKind } from '../types/world';

class WorldAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playGlow() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.35);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  public playBloom() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392, 493.88, 587.33, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      gain.gain.setValueAtTime(0.001, now + idx * 0.055);
      gain.gain.linearRampToValueAtTime(0.045, now + idx * 0.055 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.38);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.42);
    });
  }

  public playErase() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.14);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playEventFanfare() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.09);
      gain.gain.setValueAtTime(0.001, now + i * 0.09);
      gain.gain.linearRampToValueAtTime(0.05, now + i * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.55);
    });
  }

  public playEntity(kind: SoundKind, pitchSeed = 1) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const p = 0.85 + (pitchSeed % 10) * 0.03;

    const tone = (
      type: OscillatorType,
      f1: number,
      f2: number,
      dur: number,
      vol = 0.06,
      delay = 0
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(40, f1 * p), now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(35, f2 * p), now + delay + dur);
      gain.gain.setValueAtTime(0.001, now + delay);
      gain.gain.linearRampToValueAtTime(vol, now + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.04);
    };

    switch (kind) {
      case 'roar':
        tone('sawtooth', 145, 72, 0.45, 0.05);
        tone('triangle', 95, 58, 0.48, 0.06, 0.04);
        break;
      case 'growl':
        tone('sawtooth', 120, 80, 0.3, 0.04);
        break;
      case 'howl':
        tone('sine', 260, 440, 0.25, 0.05);
        tone('sine', 440, 310, 0.45, 0.045, 0.24);
        break;
      case 'bark':
        tone('square', 300, 170, 0.09, 0.035);
        tone('square', 320, 160, 0.1, 0.035, 0.13);
        break;
      case 'meow':
        tone('triangle', 520, 740, 0.14, 0.045);
        tone('triangle', 740, 420, 0.24, 0.04, 0.14);
        break;
      case 'squeak':
        tone('sine', 950, 1450, 0.09, 0.035);
        break;
      case 'trumpet':
        tone('sawtooth', 260, 520, 0.35, 0.045);
        tone('sawtooth', 520, 420, 0.22, 0.03, 0.32);
        break;
      case 'neigh':
        tone('sawtooth', 620, 840, 0.12, 0.03);
        tone('sawtooth', 840, 460, 0.28, 0.03, 0.12);
        break;
      case 'bray':
        tone('sawtooth', 390, 520, 0.15, 0.03);
        tone('sawtooth', 240, 190, 0.2, 0.035, 0.18);
        break;
      case 'moo':
        tone('sawtooth', 140, 115, 0.45, 0.04);
        break;
      case 'baa':
        tone('triangle', 320, 290, 0.1, 0.04);
        tone('triangle', 305, 275, 0.12, 0.04, 0.11);
        break;
      case 'chirp':
      case 'trill':
        tone('sine', 1100, 1650, 0.08, 0.035);
        tone('sine', 1400, 1900, 0.09, 0.03, 0.1);
        break;
      case 'hoot':
        tone('sine', 340, 295, 0.25, 0.05);
        tone('sine', 320, 270, 0.3, 0.045, 0.3);
        break;
      case 'crow':
        tone('square', 460, 720, 0.12, 0.028);
        tone('square', 720, 920, 0.22, 0.028, 0.12);
        break;
      case 'caw':
      case 'squawk':
        tone('sawtooth', 680, 420, 0.18, 0.028);
        break;
      case 'whistle':
        tone('sine', 780, 1220, 0.24, 0.04);
        break;
      case 'quack':
        tone('sawtooth', 420, 240, 0.1, 0.035);
        tone('sawtooth', 400, 230, 0.11, 0.035, 0.13);
        break;
      case 'splash':
      case 'bubble':
        tone('sine', 240, 620, 0.11, 0.04);
        tone('sine', 360, 820, 0.12, 0.03, 0.08);
        break;
      case 'whale':
        tone('sine', 190, 320, 0.5, 0.05);
        tone('sine', 320, 140, 0.55, 0.04, 0.45);
        break;
      case 'sonar':
        tone('sine', 1100, 1080, 0.32, 0.045);
        break;
      case 'buzz':
        tone('sawtooth', 180, 200, 0.22, 0.025);
        break;
      case 'croak':
        tone('triangle', 160, 120, 0.11, 0.05);
        tone('triangle', 180, 130, 0.12, 0.05, 0.14);
        break;
      case 'hiss':
        tone('sawtooth', 1800, 1200, 0.2, 0.015);
        break;
      case 'magic':
      case 'chime':
        tone('sine', 660, 990, 0.28, 0.04);
        tone('sine', 990, 1320, 0.32, 0.035, 0.08);
        break;
      case 'thunder':
        tone('sawtooth', 95, 42, 0.6, 0.06);
        break;
      case 'wind':
      case 'rustle':
        tone('triangle', 320, 480, 0.3, 0.025);
        break;
      case 'bell':
        tone('sine', 880, 875, 0.42, 0.045);
        tone('sine', 1320, 1315, 0.28, 0.025);
        break;
      case 'engine':
      case 'train':
        tone('sawtooth', 110, 145, 0.25, 0.035);
        break;
      case 'horn':
        tone('triangle', 311, 311, 0.24, 0.045);
        tone('triangle', 392, 392, 0.24, 0.04, 0.02);
        break;
      case 'rocket':
        tone('sawtooth', 120, 460, 0.45, 0.045);
        break;
      case 'music':
        tone('triangle', 523.25, 523.25, 0.14, 0.045);
        tone('triangle', 659.25, 659.25, 0.14, 0.045, 0.12);
        tone('triangle', 783.99, 783.99, 0.22, 0.04, 0.24);
        break;
      case 'drum':
        tone('sine', 165, 62, 0.18, 0.08);
        break;
      case 'mystery':
        tone('sine', 420, 680, 0.2, 0.04);
        tone('triangle', 680, 390, 0.24, 0.04, 0.16);
        break;
      default:
        tone('sine', 520, 740, 0.12, 0.04);
        break;
    }
  }
}

export const worldAudio = new WorldAudioEngine();
