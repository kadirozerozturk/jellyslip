import { IStorage } from './Storage';

export class LocalStorageAdapter implements IStorage {
  private readonly memory = new Map<string, string>();

  get(key: string): string | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
    } catch {
      // Fallback to in-memory map if storage is unavailable
    }
    return this.memory.get(key) ?? null;
  }

  set(key: string, value: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
        return;
      }
    } catch {
      // Fallback
    }
    this.memory.set(key, value);
  }

  remove(key: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
        return;
      }
    } catch {
      // Fallback
    }
    this.memory.delete(key);
  }
}
