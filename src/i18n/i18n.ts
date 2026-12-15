import en from './en.json';
import tr from './tr.json';
import { LanguageCode } from '../services/save';

const TABLES: Record<LanguageCode, Record<string, string>> = {
  en,
  tr,
};

export class I18n {
  private lang: LanguageCode;
  private listeners = new Set<() => void>();

  constructor(initialLang: LanguageCode = 'en') {
    this.lang = initialLang;
  }

  get language(): LanguageCode {
    return this.lang;
  }

  setLanguage(lang: LanguageCode): void {
    if (this.lang === lang) return;
    this.lang = lang;
    for (const fn of this.listeners) fn();
  }

  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  t(key: string, params?: Record<string, string | number>): string {
    const table = TABLES[this.lang] ?? TABLES.en;
    let str = table[key] ?? TABLES.en[key] ?? key;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        str = str.replaceAll(`{${k}}`, String(v));
      }
    }
    return str;
  }
}
