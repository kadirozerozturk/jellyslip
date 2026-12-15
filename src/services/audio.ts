// C-major pentatonic / warm cozy progression (Hz)
const MELODY_STEPS: readonly (number | null)[] = [
  523.25, 659.25, 783.99, null, 659.25, 587.33, 523.25, null,
  440.0, 523.25, 659.25, null, 587.33, 523.25, 440.0, null,
  349.23, 440.0, 523.25, null, 659.25, 587.33, 523.25, null,
  392.0, 493.88, 587.33, null, 659.25, 587.33, 493.88, null,
];

const CHORD_ROOTS: readonly number[] = [
  130.81, // C3
  110.0, // A2
  87.31, // F2
  98.0, // G2
];

export class AudioManager {
  private ctx: AudioContext | null = null;
  private bgmGain: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmUnlocked = false;
  private bgmPaused = false;
  private enabled = true;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.stopMusic();
    } else if (this.bgmUnlocked && !this.bgmPaused) {
      this.startMusic();
    }
  }

  unlockAndStartMusic(): void {
    this.bgmUnlocked = true;
    if (this.enabled && !this.bgmPaused) {
      this.startMusic();
    }
  }

  setPaused(paused: boolean): void {
    this.bgmPaused = paused;
    if (paused) {
      this.stopMusic();
      if (this.ctx && this.ctx.state === 'running') {
        void this.ctx.suspend();
      }
    } else if (this.enabled && this.bgmUnlocked) {
      this.startMusic();
    }
  }

  startMusic(): void {
    if (!this.enabled || this.bgmPaused || this.bgmTimer !== null) return;
    const ctx = this.getContext();
    if (!ctx) return;

    this.ensureBgmBus(ctx);
    if (this.bgmGain) {
      this.bgmGain.gain.setTargetAtTime(0.055, ctx.currentTime, 0.25);
    }

    const stepMs = 325;
    this.scheduleBgmStep();
    this.bgmTimer = window.setInterval(() => {
      this.scheduleBgmStep();
    }, stepMs);
  }

  stopMusic(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.ctx && this.bgmGain) {
      this.bgmGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.12);
    }
  }

  private ensureBgmBus(ctx: AudioContext): void {
    if (this.bgmGain && this.bgmFilter) return;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);

    filter.connect(gain);
    gain.connect(ctx.destination);
    this.bgmFilter = filter;
    this.bgmGain = gain;
  }

  private scheduleBgmStep(): void {
    if (!this.enabled || this.bgmPaused || !this.ctx || !this.bgmFilter) return;
    if (this.ctx.state !== 'running') return;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const step = this.bgmStep % MELODY_STEPS.length;
    this.bgmStep += 1;

    // Warm pad/bass note at the start of every 8-step bar
    if (step % 8 === 0) {
      const root = CHORD_ROOTS[(step / 8) % CHORD_ROOTS.length];
      this.playBgmNote(ctx, root, 2.3, 'triangle', 0.45, now);
      this.playBgmNote(ctx, root * 1.5, 2.1, 'sine', 0.22, now);
    }

    // Soft kalimba-like melody note
    const freq = MELODY_STEPS[step];
    if (freq !== null) {
      this.playBgmNote(ctx, freq, 0.42, 'sine', 0.35, now);
    }
  }

  private playBgmNote(
    ctx: AudioContext,
    freq: number,
    durationSec: number,
    type: OscillatorType,
    peak: number,
    startTime: number,
  ): void {
    if (!this.bgmFilter) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(peak, startTime + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    osc.connect(g);
    g.connect(this.bgmFilter);
    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.03);
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.08,
    delaySec = 0,
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + durationSec);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  playTap(): void {
    this.tone(420, 560, 0.07, 'sine', 0.06);
  }

  playSlide(): void {
    this.tone(360, 720, 0.16, 'sine', 0.07);
  }

  playGulp(): void {
    this.tone(520, 240, 0.11, 'triangle', 0.09);
    this.tone(280, 620, 0.09, 'sine', 0.06, 0.05);
  }

  playBlocked(): void {
    this.tone(240, 170, 0.12, 'triangle', 0.07);
    this.tone(210, 160, 0.1, 'triangle', 0.05, 0.08);
  }

  playButton(): void {
    this.tone(480, 620, 0.06, 'sine', 0.05);
  }

  playStarPop(index: number): void {
    const notes = [523.25, 659.25, 783.99];
    this.tone(notes[index % 3], notes[index % 3] * 1.12, 0.14, 'triangle', 0.08);
  }

  playWin(): void {
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((n, idx) => {
      this.tone(n, n * 1.02, 0.22, 'triangle', 0.08, idx * 0.07);
    });
  }

  playClaim(): void {
    this.tone(587.33, 880, 0.18, 'sine', 0.08);
  }
}
