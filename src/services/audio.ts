export class AudioManager {
  private ctx: AudioContext | null = null;
  private enabled = true;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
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
