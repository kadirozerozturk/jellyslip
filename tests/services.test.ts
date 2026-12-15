import { describe, expect, it } from 'vitest';
import { I18n } from '../src/i18n/i18n';
import { SaveService } from '../src/services/save';
import { IStorage } from '../src/services/storage/Storage';

class MemoryStorage implements IStorage {
  private map = new Map<string, string>();
  get(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  set(key: string, value: string): void {
    this.map.set(key, value);
  }
  remove(key: string): void {
    this.map.delete(key);
  }
}

describe('SaveService and I18n', () => {
  it('records level wins, stars, coins, and jelly unlocks', () => {
    const save = new SaveService(new MemoryStorage());
    const startCoins = save.state.coins;

    const r1 = save.recordLevelWin(1, 3);
    expect(r1.coinsEarned).toBeGreaterThan(0);
    expect(save.state.coins).toBe(startCoins + r1.coinsEarned);
    expect(save.totalStars()).toBe(3);

    const r2 = save.recordLevelWin(2, 2);
    expect(r2.newlyUnlockedJelly?.id).toBe('peachy');
    expect(save.state.unlockedJellies).toContain('peachy');
    expect(save.totalStars()).toBe(5);
  });

  it('handles daily reward claims once per day', () => {
    const save = new SaveService(new MemoryStorage());
    expect(save.canClaimDaily('2026-12-15')).toBe(true);
    const reward = save.claimDaily('2026-12-15');
    expect(reward?.day).toBe(1);
    expect(save.canClaimDaily('2026-12-15')).toBe(false);
    expect(save.claimDaily('2026-12-15')).toBeNull();
    expect(save.canClaimDaily('2026-12-16')).toBe(true);
  });

  it('translates keys in English and Turkish', () => {
    const i18n = new I18n('en');
    expect(i18n.t('home.play')).toBe('Play');
    i18n.setLanguage('tr');
    expect(i18n.t('home.play')).toBe('Oyna');
    expect(i18n.t('complete.level', { n: 5 })).toBe('SEVİYE 5');
  });
});
