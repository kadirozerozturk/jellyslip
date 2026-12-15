import { renderJellySvg } from '../../data/jellies';
import { I18n } from '../../i18n/i18n';
import { AudioManager } from '../../services/audio';
import { DAILY_REWARDS, SaveService } from '../../services/save';
import { createEl, icon } from '../dom';
import { Screen } from '../router';

export class DailyRewardScreen implements Screen {
  readonly root: HTMLElement;

  constructor(
    parent: HTMLElement,
    private readonly save: SaveService,
    private readonly i18n: I18n,
    private readonly audio: AudioManager,
    private readonly onBack: () => void,
  ) {
    this.root = createEl(
      'div',
      'fixed inset-0 z-20 bg-gradient-to-b from-lemon-tint/45 via-surface to-peach-tint/35 flex justify-center',
    );
    this.root.hidden = true;
    parent.appendChild(this.root);
  }

  show(): void {
    this.render();
    this.root.hidden = false;
  }

  private render(): void {
    const canClaim = this.save.canClaimDaily();
    const currentDay = this.save.state.dailyStreak.day;

    const firstSix = DAILY_REWARDS.slice(0, 6)
      .map((r) => {
        const claimed = r.day < currentDay || (!canClaim && r.day === currentDay);
        const active = canClaim && r.day === currentDay;
        const cardStyle = claimed
          ? 'bg-mint-tint/60 border-outline opacity-80'
          : active
            ? 'bg-lemon-tint border-outline-strong shadow-[0_6px_14px_rgba(59,42,77,0.12)]'
            : 'bg-surface-container-low border-outline';
        const middleIcon = claimed
          ? icon('check_circle', 'w-7 h-7 text-secondary-edge')
          : icon('monetization_on', 'w-7 h-7 text-accent-edge');

        return `
          <div class="p-3 rounded-lg border-2 ${cardStyle} flex flex-col items-center gap-1.5">
            <span class="font-label text-label-sm text-on-surface">${this.i18n.t('daily.day', { n: r.day })}</span>
            ${middleIcon}
            <span class="font-label text-label-sm text-on-surface-variant">+${r.coins}</span>
          </div>
        `;
      })
      .join('');

    const day7 = DAILY_REWARDS[6];
    const day7Active = canClaim && currentDay === 7;

    this.root.innerHTML = `
      <main class="safe-gameplay-shell h-full w-full max-w-[390px] mx-auto relative overflow-hidden flex flex-col justify-between px-page-margin">
        <header class="flex items-center justify-between">
          <button data-action="back" type="button" aria-label="Back"
            class="w-11 h-11 rounded-full bg-surface-container-low border-2 border-outline-strong border-b-4 flex items-center justify-center shadow-[0_4px_10px_rgba(59,42,77,0.08)] active:translate-y-[2px]">
            ${icon('chevron_left', 'w-6 h-6')}
          </button>
          <h1 class="font-headline text-headline-lg-mobile text-on-surface">${this.i18n.t('daily.title')}</h1>
          <div class="w-11 h-11"></div>
        </header>

        <section class="my-auto flex flex-col gap-3">
          <div class="grid grid-cols-3 gap-3">
            ${firstSix}
          </div>

          <div class="p-4 rounded-xl border-2 ${day7Active ? 'bg-lemon-tint border-outline-strong' : 'bg-surface-container-low border-outline'} shadow-[0_8px_20px_rgba(59,42,77,0.08)] flex items-center justify-between">
            <div class="flex items-center gap-3">
              ${renderJellySvg('lemon', 48)}
              <div>
                <p class="font-label text-label-sm text-on-surface-variant">${this.i18n.t('daily.day', { n: 7 })}</p>
                <p class="font-headline text-title-md text-on-surface">+${day7.coins} &amp; +1</p>
              </div>
            </div>
            ${icon('auto_awesome', 'w-7 h-7 text-accent-edge')}
          </div>
        </section>

        <footer>
          <button data-action="claim" type="button" ${canClaim ? '' : 'disabled'}
            class="w-full py-4 rounded-full ${
              canClaim
                ? 'bg-accent text-on-accent border-2 border-outline-strong border-b-[5px] border-b-accent-edge shadow-[0_6px_16px_rgba(59,42,77,0.14),inset_0_2px_0_rgba(255,255,255,0.7)] active:translate-y-[3px]'
                : 'bg-surface-container-high text-on-surface-variant border-2 border-outline opacity-60 cursor-not-allowed'
            } transition-transform duration-button-press">
            <span class="font-headline text-label-lg">${this.i18n.t(canClaim ? 'daily.claim' : 'daily.claimed')}</span>
          </button>
        </footer>
      </main>
    `;

    this.root.querySelector('[data-action="back"]')?.addEventListener('click', () => {
      this.audio.playButton();
      this.onBack();
    });

    this.root.querySelector('[data-action="claim"]')?.addEventListener('click', () => {
      const reward = this.save.claimDaily();
      if (reward) {
        this.audio.playClaim();
        this.render();
      }
    });
  }

  hide(): void {
    this.root.hidden = true;
    this.root.innerHTML = '';
  }
}
