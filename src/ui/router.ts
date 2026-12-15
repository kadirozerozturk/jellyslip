export type ScreenId =
  | 'splash'
  | 'home'
  | 'gameplay'
  | 'level-complete'
  | 'collection'
  | 'daily-reward'
  | 'shop';

export interface Screen {
  show(params?: Record<string, unknown>): void;
  hide(): void;
}

export class ScreenRouter {
  private readonly screens = new Map<ScreenId, Screen>();
  private activeId: ScreenId | null = null;
  private onRouteChange?: (next: ScreenId, prev: ScreenId | null) => void;

  setOnRouteChange(cb: (next: ScreenId, prev: ScreenId | null) => void): void {
    this.onRouteChange = cb;
  }

  register(id: ScreenId, screen: Screen): void {
    this.screens.set(id, screen);
  }

  go(id: ScreenId, params?: Record<string, unknown>): void {
    const prev = this.activeId;
    if (prev && prev !== id) {
      this.screens.get(prev)?.hide();
    }
    this.activeId = id;
    this.screens.get(id)?.show(params);
    this.onRouteChange?.(id, prev);
  }

  current(): ScreenId | null {
    return this.activeId;
  }
}
