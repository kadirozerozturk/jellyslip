import { renderJellySvg } from '../../data/jellies';
import { I18n } from '../../i18n/i18n';
import { createEl } from '../dom';
import { Screen } from '../router';

export class SplashScreen implements Screen {
  readonly root: HTMLElement;
  private barEl!: HTMLElement;
  private timer?: number;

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

        <footer class="relative z-10 flex flex-col items-center gap-3 w-full px-4">
          <div class="w-full h-7 rounded-full bg-surface-container-low border-2 border-outline-strong p-1 shadow-[0_6px_14px_rgba(59,42,77,0.1)]">
            <div data-role="bar" class="h-full w-1/5 rounded-full bg-gradient-to-r from-mint via-lemon to-coral transition-all duration-700 ease-out"></div>
          </div>
        </footer>
      </main>
    `;
    this.root.hidden = false;
    this.barEl = this.root.querySelector('[data-role="bar"]')!;
    window.requestAnimationFrame(() => {
      if (this.barEl) this.barEl.style.width = '100%';
    });
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.onDone(), 950);
  }

  hide(): void {
    window.clearTimeout(this.timer);
    this.root.hidden = true;
    this.root.innerHTML = '';
  }
}
