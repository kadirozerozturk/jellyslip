import { IAdsService } from './Ads';

export class MockAds implements IAdsService {
  private adsRemoved = false;

  setAdsRemoved(removed: boolean): void {
    this.adsRemoved = removed;
  }

  async showInterstitial(): Promise<boolean> {
    if (this.adsRemoved) return false;
    return this.showOverlay('Interstitial Ad (Mock)');
  }

  async showRewarded(placement: string): Promise<boolean> {
    return this.showOverlay(`Rewarded Video (${placement})`);
  }

  private showOverlay(label: string): Promise<boolean> {
    if (typeof document === 'undefined') {
      return Promise.resolve(true);
    }

    return new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.className =
        'fixed inset-0 z-50 bg-plum/50 backdrop-blur-sm flex items-center justify-center p-6';
      overlay.innerHTML = `
        <div class="p-6 rounded-xl bg-surface-container-low border-2 border-outline-strong shadow-[0_18px_40px_rgba(59,42,77,0.22)] max-w-[300px] w-full text-center">
          <p class="font-headline text-title-md text-on-surface mb-2">${label}</p>
          <div class="w-full h-2.5 rounded-full bg-surface-container-high overflow-hidden">
            <div class="h-full w-full bg-secondary animate-pulse rounded-full"></div>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);
      window.setTimeout(() => {
        overlay.remove();
        resolve(true);
      }, 600);
    });
  }
}
