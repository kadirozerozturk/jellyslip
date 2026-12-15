import { IAnalyticsService } from './Analytics';

export class ConsoleAnalytics implements IAnalyticsService {
  track(event: string, props?: Record<string, string | number | boolean>): void {
    console.debug(`[analytics] ${event}`, props ?? {});
  }
}
