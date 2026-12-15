import { renderJellySvg } from '../../data/jellies';
import { I18n } from '../../i18n/i18n';
import { createEl } from '../dom';
import { Screen } from '../router';

export class SplashScreen implements Screen {
  readonly root: HTMLElement;
  private barEl!: HTMLElement;
  private pctEl!: HTMLElement;
  private rafId?: number;
  private doneTimer?: number;

  constructor(
    parent: HTMLElement,
    private readonly i18n: I18n,
    private readonly onDone: () => void,
  ) {
    this.root = createEl(
      'div',
      'fixed inset-0 z-30 bg-gradient-to-b from-surface via-lemon-tint/40 to-mint-tint/50 flex justify-center',
    );
    this.root.hidden = true;
    parent.appendChild(this.root);
  }

  show(): void {
    this.root.innerHTML = `
      <main class="safe-gameplay-shell h-full w-full max-w-[390px] mx-auto relative overflow-hidden flex flex-col justify-between px-page-margin">
        <div class="pointer-events-none absolute -top-12 -left-10 w-44 h-44 rounded-full bg-peach-tint/70"></div>
        <div class="pointer-events-none absolute top-1/3 -right-14 w-48 h-48 rounded-full bg-lavender-tint/70"></div>

        <div class="relative z-10 flex justify-end pr-4 pt-2">
          ${renderJellySvg('sky', 54, { gaze: 'left' })}
        </div>

        <section class="relative z-10 flex flex-col items-center text-center gap-5 my-auto">
          <div class="animate-float">
            ${renderJellySvg('mint', 104, { gaze: 'center' })}
          </div>
          <div class="px-7 py-4 rounded-xl bg-surface-container-low border-2 border-outline-strong border-b-[6px] border-b-outline shadow-[0_12px_28px_rgba(59,42,77,0.12),inset_0_3px_0_rgba(255,255,255,0.9)]">
            <h1 class="font-display text-display-lg-mobile text-on-surface tracking-tight">${this.i18n.t('app.title')}</h1>
          </div>
        </section>

        <div class="pointer-events-none absolute left-[-16px] top-[56%] z-10">
          ${renderJellySvg('coral', 58, { gaze: 'right' })}
        </div>
        <div class="pointer-events-none absolute right-[-16px] top-[64%] z-10">
          ${renderJellySvg('lavender', 58, { gaze: 'left' })}
        </div>

        <footer class="relative z-10 flex flex-col items-center gap-2 w-full px-4">
          <div class="w-full h-7 rounded-full bg-surface-container-low border-2 border-outline-strong p-1 shadow-[0_6px_14px_rgba(59,42,77,0.1)]">
            <div data-role="bar" class="h-full w-0 rounded-full bg-gradient-to-r from-mint via-lemon to-coral"></div>
          </div>
          <span data-role="pct" class="font-mono text-mono-sm text-on-surface-variant tabular-nums">0%</span>
        </footer>
      </main>
    `;
    this.root.hidden = false;
    this.barEl = this.root.querySelector('[data-role="bar"]')!;
    this.pctEl = this.root.querySelector('[data-role="pct"]')!;

    this.cancelTimers();
    const totalMs = 1700 + Math.random() * 700; // ~1.7s to 2.4s randomized loading
    const start = performance.now();

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / totalMs);
      // Playful milestone curve: quick start, slight pause near 40% and 78%, smooth finish
      let p: number;
      if (t < 0.28) {
        p = (t / 0.28) * 0.4;
      } else if (t < 0.45) {
        p = 0.4 + ((t - 0.28) / 0.17) * 0.06;
      } else if (t < 0.72) {
        p = 0.46 + ((t - 0.45) / 0.27) * 0.32;
      } else if (t < 0.84) {
        p = 0.78 + ((t - 0.72) / 0.12) * 0.05;
      } else {
        p = 0.83 + ((t - 0.84) / 0.16) * 0.17;
      }

      const pct = Math.min(100, Math.round(p * 100));
      this.barEl.style.width = `${pct}%`;
      this.pctEl.textContent = `${pct}%`;

      if (t < 1) {
        this.rafId = window.requestAnimationFrame(tick);
      } else {
        this.barEl.style.width = '100%';
        this.pctEl.textContent = '100%';
        this.doneTimer = window.setTimeout(() => this.onDone(), 180);
      }
    };

    this.rafId = window.requestAnimationFrame(tick);
  }

  private cancelTimers(): void {
    if (this.rafId !== undefined) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = undefined;
    }
    if (this.doneTimer !== undefined) {
      window.clearTimeout(this.doneTimer);
      this.doneTimer = undefined;
    }
  }

  hide(): void {
    this.cancelTimers();
    this.root.hidden = true;
    this.root.innerHTML = '';
  }
}
