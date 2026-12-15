export interface IAnalyticsService {
  track(event: string, props?: Record<string, string | number | boolean>): void;
}
