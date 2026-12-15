export class HapticsManager {
  private enabled = true;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  private pulse(pattern: number | number[]): void {
    if (!this.enabled || typeof navigator === 'undefined' || !navigator.vibrate) return;
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore unsupported environments
    }
  }

  tap(): void {
    this.pulse(10);
  }

  gulp(): void {
    this.pulse(18);
  }

  blocked(): void {
    this.pulse([14, 35, 14]);
  }

  win(): void {
    this.pulse([20, 40, 30, 40, 50]);
  }
}
