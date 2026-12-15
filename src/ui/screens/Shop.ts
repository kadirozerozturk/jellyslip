import { REWARDS } from '../../config';
import { I18n } from '../../i18n/i18n';
import { IAdsService } from '../../services/ads/Ads';
import { AudioManager } from '../../services/audio';
import { IIapService } from '../../services/iap/Iap';
import { SaveService } from '../../services/save';
import { createEl, icon } from '../dom';
import { Screen } from '../router';

export class ShopScreen implements Screen {
  readonly root: HTMLElement;
  private statusText = '';

  constructor(
    parent: HTMLElement,
    private readonly save: SaveService,
    private readonly iap: IIapService,
    private readonly ads: IAdsService,
    private readonly i18n: I18n,
    private readonly audio: AudioManager,
    private readonly onBack: () => void,
  ) {
    this.root = createEl(
      'div',
      'fixed inset-0 z-20 bg-gradient-to-b from-surface via-mint-tint/25 to-lavender-tint/30 flex justify-center',
    );
    this.root.hidden = true;
    parent.appendChild(this.root);
  }

  show(): void {
    this.statusText = '';
    this.render();
    this.root.hidden = false;
  }

  private render(): void {
    const products = this.iap.getProducts();
    const removeAds = products.find((p) => p.id === 'remove_ads');
    const others = products.filter((p) => p.id !== 'remove_ads');
    const adsRemoved = this.save.state.adsRemoved;

    this.root.innerHTML = `
      <main class="safe-gameplay-shell h-full w-full max-w-[390px] mx-auto relative overflow-y-auto flex flex-col gap-4 px-page-margin">
        <header class="flex items-center justify-between">
          <button data-action="back" type="button" aria-label="Back"
            class="w-11 h-11 rounded-full bg-surface-container-low border-2 border-outline-strong border-b-4 flex items-center justify-center shadow-[0_4px_10px_rgba(59,42,77,0.08)] active:translate-y-[2px]">
            ${icon('chevron_left', 'w-6 h-6')}
          </button>
          <h1 class="font-headline text-headline-lg-mobile text-on-surface">${this.i18n.t('shop.title')}</h1>
          <div class="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface-container-low border-2 border-outline-strong">
            ${icon('monetization_on', 'w-5 h-5 text-accent-edge')}
            <span class="font-headline text-label-lg tabular-nums">${this.save.state.coins}</span>
          </div>
        </header>

        ${
          removeAds
            ? `<article class="p-5 rounded-xl bg-coral-tint border-2 border-outline-strong shadow-[0_10px_24px_rgba(59,42,77,0.1)] flex items-center justify-between gap-3">
                 <div class="flex items-center gap-3.5">
                   <div class="w-14 h-14 rounded-lg bg-surface-container-low border-2 border-outline-strong flex items-center justify-center shrink-0">
                     ${icon('block', 'w-7 h-7 text-primary-edge')}
                   </div>
                   <div>
                     <h2 class="font-headline text-title-md text-on-surface">${this.i18n.t(removeAds.titleKey)}</h2>
                     <p class="font-body text-body-md text-on-surface-variant">${this.i18n.t(removeAds.descKey)}</p>
                   </div>
                 </div>
                 <button data-buy="${removeAds.id}" type="button" ${adsRemoved ? 'disabled' : ''}
                   class="px-4 py-2.5 rounded-full ${
                     adsRemoved
                       ? 'bg-surface-container-high text-on-surface-variant border-2 border-outline opacity-70'
                       : 'bg-accent text-on-accent border-2 border-outline-strong border-b-4 border-b-accent-edge active:translate-y-[2px]'
                   } font-headline text-label-lg shrink-0">
                   ${adsRemoved ? this.i18n.t('shop.owned') : removeAds.priceDisplay}
                 </button>
               </article>`
            : ''
        }

        <!-- Free Rewarded Ad Offer -->
        <article class="p-4 rounded-xl bg-mint-tint/70 border-2 border-outline-strong shadow-[0_6px_16px_rgba(59,42,77,0.08)] flex items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <div class="w-12 h-12 rounded-lg bg-surface-container-low border-2 border-outline-strong flex items-center justify-center shrink-0">
              ${icon('play_circle', 'w-6 h-6 text-secondary-edge')}
            </div>
            <div>
              <h2 class="font-headline text-title-md text-on-surface">${this.i18n.t('shop.freeCoins.title')}</h2>
              <p class="font-body text-body-md text-on-surface-variant">${this.i18n.t('shop.freeCoins.desc')}</p>
            </div>
          </div>
          <button data-action="free-ad" type="button"
            class="px-4 py-2.5 rounded-full bg-secondary text-on-secondary border-2 border-outline-strong border-b-4 border-b-secondary-edge font-headline text-label-lg shrink-0 active:translate-y-[2px]">
            ${this.i18n.t('shop.watch')}
          </button>
        </article>

        <section class="flex flex-col gap-3">
          ${others
            .map(
              (p) => `
              <article class="p-4 rounded-lg bg-surface-container-low border-2 border-outline-strong shadow-[0_6px_16px_rgba(59,42,77,0.08)] flex items-center justify-between gap-3">
                <div>
                  <h3 class="font-headline text-title-md text-on-surface">${this.i18n.t(p.titleKey)}</h3>
                  <p class="font-body text-body-md text-on-surface-variant">${this.i18n.t(p.descKey)}</p>
                </div>
                <button data-buy="${p.id}" type="button"
                  class="px-4 py-2.5 rounded-full bg-primary text-on-primary border-2 border-outline-strong border-b-4 border-b-primary-edge font-headline text-label-lg shrink-0 active:translate-y-[2px]">
                  ${p.priceDisplay}
                </button>
              </article>
            `,
            )
            .join('')}
        </section>

        <footer class="mt-auto pt-2 flex flex-col items-center gap-2">
          ${this.statusText ? `<p class="font-label text-label-sm text-secondary-edge">${this.statusText}</p>` : ''}
          <button data-action="restore" type="button" class="font-label text-label-sm text-on-surface-variant underline py-2">
            ${this.i18n.t('shop.restore')}
          </button>
        </footer>
      </main>
    `;

    this.root.querySelector('[data-action="back"]')?.addEventListener('click', () => {
      this.audio.playButton();
      this.onBack();
    });

    this.root.querySelector('[data-action="free-ad"]')?.addEventListener('click', async () => {
      this.audio.playButton();
      const ok = await this.ads.showRewarded('shop_coins');
      if (ok) {
        this.save.addCoins(REWARDS.rewardedAdCoins);
        this.audio.playClaim();
        this.render();
      }
    });

    this.root.querySelectorAll('[data-buy]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = (btn as HTMLElement).dataset.buy!;
        this.audio.playButton();
        const res = await this.iap.purchase(id);
        if (res.success) {
          const prod = products.find((p) => p.id === id);
          if (prod?.removesAds) {
            this.save.setAdsRemoved(true);
            this.ads.setAdsRemoved(true);
          }
          if (prod?.coins) {
            this.save.addCoins(prod.coins);
          }
          if (prod?.powerupBundle) {
            this.save.addPowerup('hint', 3);
            this.save.addPowerup('undo', 3);
            this.save.addPowerup('shuffle', 3);
          }
          this.audio.playClaim();
          this.render();
        }
      });
    });

    this.root.querySelector('[data-action="restore"]')?.addEventListener('click', async () => {
      this.audio.playButton();
      const restored = await this.iap.restorePurchases();
      if (restored.includes('remove_ads')) {
        this.save.setAdsRemoved(true);
        this.ads.setAdsRemoved(true);
      }
      this.statusText = this.i18n.t('shop.restored');
      this.render();
    });
  }

  hide(): void {
    this.root.hidden = true;
    this.root.innerHTML = '';
  }
}
