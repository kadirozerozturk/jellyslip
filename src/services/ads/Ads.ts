export interface IAdsService {
  setAdsRemoved(removed: boolean): void;
  showInterstitial(): Promise<boolean>;
  showRewarded(placement: string): Promise<boolean>;
}
