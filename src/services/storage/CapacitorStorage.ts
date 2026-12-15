import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { LocalStorageAdapter } from './LocalStorage';
import { IStorage } from './Storage';

/**
 * Native Capacitor storage adapter backed by @capacitor/preferences.
 * Hydrates an in-memory cache on boot so synchronous IStorage reads work seamlessly,
 * while persisting writes asynchronously to native Preferences.
 */
export class CapacitorStorageAdapter implements IStorage {
  private readonly cache = new Map<string, string>();
  private readonly fallback = new LocalStorageAdapter();

  async init(keys: readonly string[]): Promise<void> {
    if (!Capacitor.isNativePlatform()) return;
    for (const key of keys) {
      const { value } = await Preferences.get({ key });
      if (value !== null) {
        this.cache.set(key, value);
      }
    }
  }

  get(key: string): string | null {
    if (!Capacitor.isNativePlatform()) {
      return this.fallback.get(key);
    }
    return this.cache.get(key) ?? null;
  }

  set(key: string, value: string): void {
    if (!Capacitor.isNativePlatform()) {
      this.fallback.set(key, value);
      return;
    }
    this.cache.set(key, value);
    void Preferences.set({ key, value });
  }

  remove(key: string): void {
    if (!Capacitor.isNativePlatform()) {
      this.fallback.remove(key);
      return;
    }
    this.cache.delete(key);
    void Preferences.remove({ key });
  }
}
