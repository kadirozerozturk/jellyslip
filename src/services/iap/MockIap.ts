import { IIapService, IapProduct, PurchaseResult } from './Iap';

const MOCK_PRODUCTS: readonly IapProduct[] = [
  {
    id: 'remove_ads',
    titleKey: 'shop.removeAds.title',
    descKey: 'shop.removeAds.desc',
    priceDisplay: '$2.99',
    removesAds: true,
  },
  {
    id: 'coins_pack_s',
    titleKey: 'shop.coinsSmall.title',
    descKey: 'shop.coinsSmall.desc',
    priceDisplay: '$0.99',
    coins: 150,
  },
  {
    id: 'coins_pack_m',
    titleKey: 'shop.coinsMedium.title',
    descKey: 'shop.coinsMedium.desc',
    priceDisplay: '$2.99',
    coins: 500,
  },
  {
    id: 'powerup_bundle',
    titleKey: 'shop.bundle.title',
    descKey: 'shop.bundle.desc',
    priceDisplay: '$1.99',
    powerupBundle: true,
  },
];

export class MockIap implements IIapService {
  private readonly owned = new Set<string>();

  getProducts(): readonly IapProduct[] {
    return MOCK_PRODUCTS;
  }

  async purchase(productId: string): Promise<PurchaseResult> {
    const exists = MOCK_PRODUCTS.some((p) => p.id === productId);
    if (!exists) return { success: false, productId };
    if (productId === 'remove_ads') {
      this.owned.add(productId);
    }
    return { success: true, productId };
  }

  async restorePurchases(): Promise<string[]> {
    return Array.from(this.owned);
  }
}
