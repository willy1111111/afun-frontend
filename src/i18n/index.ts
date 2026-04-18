import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import en from './locales/en.json';
import zh from './locales/zh.json';
import tl from './locales/tl.json';

/**
 * Supported UI locales.
 *
 *  · en → English (default / fallback)
 *  · zh → 中文 (Simplified Chinese)
 *  · tl → Filipino / Tagalog (tl-PH / fil-PH)
 */
export type SupportedLocale = 'en' | 'zh' | 'tl';

export const SUPPORTED_LOCALES: SupportedLocale[] = ['en', 'zh', 'tl'];

export const LOCALE_STORAGE_KEY = 'afun_locale';

/** Human-readable labels surfaced in the language picker. */
export const LOCALE_LABELS: Record<SupportedLocale, string> = {
  en: 'English',
  zh: '中文',
  tl: 'Filipino',
};

/**
 * Map a browser-provided BCP-47 tag → our supported locale set.
 * Falls back to 'en' for anything we don't explicitly support.
 */
export function normaliseLocale(raw: string | null | undefined): SupportedLocale {
  if (!raw) return 'en';
  const lower = raw.toLowerCase();
  if (lower.startsWith('zh')) return 'zh';
  if (lower.startsWith('tl') || lower.startsWith('fil')) return 'tl';
  // en-US / en-PH / en-GB / plain "en" all collapse to 'en'.
  return 'en';
}

/**
 * Resolve the initial locale from (in priority order):
 *   1. `localStorage.afun_locale`  (user choice)
 *   2. `navigator.language`        (browser detection)
 *   3. 'en'                        (fallback)
 */
export function resolveInitialLocale(): SupportedLocale {
  if (typeof window === 'undefined') return 'en';
  const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
  if (stored && (SUPPORTED_LOCALES as string[]).includes(stored)) {
    return stored as SupportedLocale;
  }
  return normaliseLocale(window.navigator?.language);
}

/** Persist + apply the user's locale choice (updates <html lang>). */
export function applyLocale(code: SupportedLocale): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(LOCALE_STORAGE_KEY, code);
  document.documentElement.setAttribute('lang', code);
  void i18n.changeLanguage(code);
}

const initialLocale = resolveInitialLocale();

// Eagerly sync <html lang> so SSR-style consumers see the right value even
// before React mounts.
if (typeof document !== 'undefined') {
  document.documentElement.setAttribute('lang', initialLocale);
}

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      zh: { translation: zh },
      tl: { translation: tl },
    },
    lng: initialLocale,
    fallbackLng: 'en',
    supportedLngs: SUPPORTED_LOCALES,
    interpolation: {
      escapeValue: false, // React already escapes output.
    },
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: LOCALE_STORAGE_KEY,
      caches: ['localStorage'],
    },
    returnNull: false,
  });

export default i18n;
