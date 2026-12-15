export interface IapProduct {
  id: string;
  titleKey: string;
  descKey: string;
  priceDisplay: string;
  coins?: number;
  removesAds?: boolean;
  powerupBundle?: boolean;
}

export interface PurchaseResult {
  success: boolean;
  productId: string;
}

export interface IIapService {
  getProducts(): readonly IapProduct[];
  purchase(productId: string): Promise<PurchaseResult>;
  restorePurchases(): Promise<string[]>;
}
