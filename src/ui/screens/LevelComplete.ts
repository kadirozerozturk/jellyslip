import { JellyDef, renderJellySvg } from '../../data/jellies';
import { I18n } from '../../i18n/i18n';
import { AudioManager } from '../../services/audio';
import { createEl, icon } from '../dom';
import { Screen } from '../router';

export interface LevelCompleteCallbacks {
  onNext: () => void;
  onReplay: () => void;
  onHome: () => void;
}

export class LevelCompleteScreen implements Screen {
  readonly root: HTMLElement;

  constructor(
    parent: HTMLElement,
    private readonly i18n: I18n,
    private readonly audio: AudioManager,
    private readonly callbacks: LevelCompleteCallbacks,
  ) {
    this.root = createEl(
      'div',
      'fixed inset-0 z-25 bg-gradient-to-b from-lemon-tint/45 via-surface to-mint-tint/40 flex justify-center',
    );
    this.root.hidden = true;
    parent.appendChild(this.root);
  }

  show(params?: Record<string, unknown>): void {
    const levelNumber = (params?.levelNumber as number) ?? 1;
    const stars = (params?.stars as 1 | 2 | 3) ?? 3;
    const coinsEarned = (params?.coinsEarned as number) ?? 20;
    const unlockedJelly = (params?.unlockedJelly as JellyDef | null) ?? null;

    const starHtml = [0, 1, 2]
      .map((i) => {
        const filled = i < stars;
        const size = i === 1 ? 'w-14 h-14 -translate-y-2' : 'w-11 h-11';
        const tilt = i === 0 ? '-rotate-12' : i === 2 ? 'rotate-12' : '';
        return `<span data-pop-star="${i}" class="inline-flex transition-transform duration-300 scale-0 ${size} ${tilt} ${filled ? 'text-accent-edge' : 'text-outline'}">${icon('star', 'w-full h-full')}</span>`;
      })
      .join('');

    const unlockHtml = unlockedJelly
      ? `<div class="mt-2 p-3 rounded-lg bg-mint-tint/70 border-2 border-outline-strong flex items-center gap-3 w-full">
           ${renderJellySvg(unlockedJelly.color, 46)}
           <div class="text-left">
             <p class="font-label text-label-sm text-on-surface-variant">${this.i18n.t('complete.unlocked')}</p>
             <p class="font-headline text-title-md text-on-surface">${this.i18n.t(unlockedJelly.nameKey)}</p>
           </div>
         </div>`
      : '';

    this.root.innerHTML = `
      <main class="safe-gameplay-shell h-full w-full max-w-[390px] mx-auto relative overflow-hidden flex flex-col justify-between px-page-margin">
        <div class="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div class="absolute top-16 left-8 w-3.5 h-3.5 rounded-full bg-coral"></div>
          <div class="absolute top-24 right-10 w-4 h-2 rounded-full bg-mint rotate-45"></div>
          <div class="absolute top-36 left-14 w-3 h-3 rounded-full bg-lavender"></div>
          <div class="absolute top-28 right-24 w-3 h-3 rounded-full bg-sky-blue"></div>
        </div>

        <header class="relative z-10 flex flex-col items-center gap-3 pt-4">
          <div class="flex items-end justify-center gap-3">${starHtml}</div>
          <p class="font-label text-label-sm text-on-surface-variant">${this.i18n.t('complete.level', { n: levelNumber })}</p>
          <h1 class="font-headline text-headline-lg-mobile text-on-surface">${this.i18n.t('complete.title')}</h1>
        </header>

        <section class="relative z-10 my-auto flex flex-col items-center gap-4 p-6 rounded-xl bg-surface-container-low border-2 border-outline-strong shadow-[0_14px_32px_rgba(59,42,77,0.12),inset_0_2px_0_rgba(255,255,255,0.9)]">
          ${renderJellySvg('mint', 88)}
          <div class="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-lemon-tint border-2 border-outline-strong">
            ${icon('monetization_on', 'w-5 h-5 text-accent-edge')}
            <span class="font-headline text-title-md text-on-surface tabular-nums">+${coinsEarned}</span>
          </div>
          ${unlockHtml}
        </section>

        <footer class="relative z-10 flex flex-col gap-3 w-full">
          <button data-action="next" type="button"
            class="w-full py-4 rounded-full bg-primary text-on-primary border-2 border-outline-strong border-b-[5px] border-b-primary-edge shadow-[0_6px_16px_rgba(59,42,77,0.14),inset_0_2px_0_rgba(255,255,255,0.6)] active:translate-y-[3px] transition-transform duration-button-press">
            <span class="font-headline text-label-lg">${this.i18n.t('complete.next')}</span>
          </button>
          <div class="flex gap-3">
            <button data-action="replay" type="button"
              class="flex-1 py-3 rounded-full bg-surface-container-low text-on-surface border-2 border-outline-strong border-b-4 flex items-center justify-center gap-1.5 active:translate-y-[2px] transition-transform duration-button-press">
              ${icon('refresh', 'w-5 h-5')}
              <span class="font-headline text-label-lg">${this.i18n.t('complete.replay')}</span>
            </button>
            <button data-action="home" type="button"
              class="flex-1 py-3 rounded-full bg-surface-container-low text-on-surface border-2 border-outline-strong border-b-4 flex items-center justify-center gap-1.5 active:translate-y-[2px] transition-transform duration-button-press">
              ${icon('home', 'w-5 h-5')}
              <span class="font-headline text-label-lg">${this.i18n.t('complete.home')}</span>
            </button>
          </div>
        </footer>
      </main>
    `;

    this.root.hidden = false;

    // Staggered star pop
    for (let i = 0; i < 3; i++) {
      const el = this.root.querySelector(`[data-pop-star="${i}"]`) as HTMLElement | null;
      window.setTimeout(() => {
        if (el) {
          el.classList.remove('scale-0');
          el.classList.add('scale-100');
          if (i < stars) this.audio.playStarPop(i);
        }
      }, 120 + i * 160);
    }

    this.root.querySelector('[data-action="next"]')?.addEventListener('click', () => {
      this.audio.playButton();
      this.callbacks.onNext();
    });
    this.root.querySelector('[data-action="replay"]')?.addEventListener('click', () => {
      this.audio.playButton();
      this.callbacks.onReplay();
    });
    this.root.querySelector('[data-action="home"]')?.addEventListener('click', () => {
      this.audio.playButton();
      this.callbacks.onHome();
    });
  }

  hide(): void {
    this.root.hidden = true;
    this.root.innerHTML = '';
  }
}
