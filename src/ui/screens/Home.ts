import { renderJellySvg } from '../../data/jellies';
import { I18n } from '../../i18n/i18n';
import { AudioManager } from '../../services/audio';
import { SaveService } from '../../services/save';
import { createEl, icon } from '../dom';
import { Screen } from '../router';

export interface HomeCallbacks {
  onPlay: () => void;
  onOpenSettings: () => void;
  onOpenCollection: () => void;
  onOpenDaily: () => void;
  onOpenShop: () => void;
}

export class HomeScreen implements Screen {
  readonly root: HTMLElement;

  constructor(
    parent: HTMLElement,
    private readonly save: SaveService,
    private readonly i18n: I18n,
    private readonly audio: AudioManager,
    private readonly callbacks: HomeCallbacks,
  ) {
    this.root = createEl(
      'div',
      'fixed inset-0 z-20 bg-gradient-to-b from-surface via-surface to-peach-tint/45 flex justify-center',
    );
    this.root.hidden = true;
    parent.appendChild(this.root);
  }

  show(): void {
    const stars = this.save.totalStars();
    const coins = this.save.state.coins;
    const lv = this.save.state.currentLevel;
    const dailyReady = this.save.canClaimDaily();

    this.root.innerHTML = `
      <main class="safe-gameplay-shell h-full w-full max-w-[390px] mx-auto relative overflow-hidden flex flex-col justify-between px-page-margin">
        <header class="flex items-center justify-between w-full gap-2">
          <div class="flex items-center gap-2">
            <div class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface-container-low border-2 border-outline-strong shadow-[0_4px_10px_rgba(59,42,77,0.08)]">
              ${icon('star', 'w-5 h-5 text-accent-edge')}
              <span class="font-headline text-label-lg text-on-surface tabular-nums">${stars}</span>
            </div>
            <div class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface-container-low border-2 border-outline-strong shadow-[0_4px_10px_rgba(59,42,77,0.08)]">
              ${icon('monetization_on', 'w-5 h-5 text-accent-edge')}
              <span class="font-headline text-label-lg text-on-surface tabular-nums">${coins}</span>
            </div>
          </div>

          <button data-action="settings" type="button" aria-label="Settings"
            class="inline-flex items-center justify-center w-12 h-12 rounded-full bg-surface-container-low text-on-surface border-2 border-outline-strong border-b-4 shadow-[0_4px_10px_rgba(59,42,77,0.1),inset_0_2px_0_rgba(255,255,255,0.85)] active:translate-y-[2px] transition-transform duration-button-press ease-button-press">
            ${icon('settings', 'w-6 h-6')}
          </button>
        </header>

        <section class="flex flex-col items-center text-center gap-5 my-auto">
          <div class="px-7 py-3 rounded-xl bg-surface-container-low border-2 border-outline-strong border-b-[5px] border-b-outline shadow-[0_8px_20px_rgba(59,42,77,0.1),inset_0_2px_0_rgba(255,255,255,0.9)]">
            <h1 class="font-display text-display-lg-mobile text-on-surface">${this.i18n.t('app.title')}</h1>
          </div>

          <!-- Hero Jelly Trio -->
          <div class="flex items-end justify-center gap-2 py-2">
            <div class="-rotate-6 translate-y-2">${renderJellySvg('peach', 68, { gaze: 'right' })}</div>
            <div class="z-10">${renderJellySvg('mint', 96, { gaze: 'center' })}</div>
            <div class="rotate-6 translate-y-2">${renderJellySvg('lavender', 68, { gaze: 'left' })}</div>
          </div>

          <button data-action="play" type="button"
            class="w-full max-w-[260px] py-4 px-8 rounded-full bg-primary text-on-primary border-2 border-outline-strong border-b-[6px] border-b-primary-edge shadow-[0_8px_20px_rgba(59,42,77,0.16),inset_0_2px_0_rgba(255,255,255,0.65)] active:translate-y-[3px] transition-transform duration-button-press ease-button-press flex items-center justify-center gap-3">
            ${icon('play_arrow', 'w-7 h-7')}
            <span class="font-headline text-headline-md">${this.i18n.t('home.play')}</span>
            <span class="px-2.5 py-0.5 rounded-full bg-surface-container-low/80 border border-outline-strong font-headline text-label-sm">${this.i18n.t('home.level', { n: lv })}</span>
          </button>
        </section>

        <footer class="flex items-center justify-center gap-4 w-full">
          <button data-action="collection" type="button" aria-label="${this.i18n.t('collection.title')}"
            class="flex-1 h-14 rounded-full bg-mint-tint border-2 border-outline-strong border-b-4 border-b-secondary-edge shadow-[0_6px_12px_rgba(59,42,77,0.1)] flex items-center justify-center active:translate-y-[2px] transition-transform duration-button-press">
            ${icon('collections', 'w-6 h-6 text-on-surface')}
          </button>

          <button data-action="daily" type="button" aria-label="${this.i18n.t('daily.title')}"
            class="relative flex-1 h-14 rounded-full bg-lemon-tint border-2 border-outline-strong border-b-4 border-b-accent-edge shadow-[0_6px_12px_rgba(59,42,77,0.1)] flex items-center justify-center active:translate-y-[2px] transition-transform duration-button-press">
            ${icon('calendar_today', 'w-6 h-6 text-on-surface')}
            ${dailyReady ? '<span class="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-primary border-2 border-outline-strong"></span>' : ''}
          </button>

          <button data-action="shop" type="button" aria-label="${this.i18n.t('shop.title')}"
            class="flex-1 h-14 rounded-full bg-lavender-tint border-2 border-outline-strong border-b-4 border-b-tertiary-edge shadow-[0_6px_12px_rgba(59,42,77,0.1)] flex items-center justify-center active:translate-y-[2px] transition-transform duration-button-press">
            ${icon('shopping_bag', 'w-6 h-6 text-on-surface')}
          </button>
        </footer>
      </main>
    `;

    this.root.hidden = false;
    const bind = (sel: string, fn: () => void) => {
      this.root.querySelector(sel)?.addEventListener('click', () => {
        this.audio.playButton();
        fn();
      });
    };
    bind('[data-action="play"]', this.callbacks.onPlay);
    bind('[data-action="settings"]', this.callbacks.onOpenSettings);
    bind('[data-action="collection"]', this.callbacks.onOpenCollection);
    bind('[data-action="daily"]', this.callbacks.onOpenDaily);
    bind('[data-action="shop"]', this.callbacks.onOpenShop);
  }

  hide(): void {
    this.root.hidden = true;
    this.root.innerHTML = '';
  }
}
