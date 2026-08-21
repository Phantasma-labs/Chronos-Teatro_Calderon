/**
 * i18n — lightweight English/Spanish localization for Chronos.
 *
 * Vanilla-JS translation core (no i18next/React — the project is ES-module
 * vanilla JS). Detection order: saved localStorage preference → browser
 * `navigator.languages` order (first 'en'/'es' match wins) → English fallback.
 *
 * The inline FOUC script in index.html resolves the language before first
 * paint and stores it on `window.__chronosLang`; `initI18n()` prefers that
 * value so detection never diverges between the script and the module.
 */

import en from './locales/en.json';
import es from './locales/es.json';

const LOCALES = { en, es };
const STORAGE_KEY = 'preferred_language';
const SUPPORTED = ['en', 'es'];
const FALLBACK = 'en';

let currentLang = FALLBACK;
let listeners = [];

/**
 * Resolve the language to use: saved preference first, then the highest-ranked
 * supported browser language (order-respecting), else English.
 * @returns {'en'|'es'}
 */
export function detectLanguage() {
  // 1. Saved user preference wins.
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'es' || saved === 'en') return saved;
  } catch {
    // Safari private mode throws on localStorage access — fall through.
  }

  // 2. Browser preferences, respecting order. Find the first language that is
  //    English or Spanish; Spanish only wins if it ranks above English.
  const languages = navigator.languages || [navigator.language];
  const preferred = languages.find((lang) => {
    const l = String(lang).toLowerCase();
    return l.startsWith('es') || l.startsWith('en');
  });

  // 3. Universal fallback: English.
  return preferred?.startsWith('es') ? 'es' : 'en';
}

/**
 * Initialize the active language. Prefers the value the inline FOUC script
 * already resolved (deterministic — no double-detection divergence).
 * @returns {'en'|'es'}
 */
export function initI18n() {
  currentLang =
    window.__chronosLang && SUPPORTED.includes(window.__chronosLang)
      ? window.__chronosLang
      : detectLanguage();
  document.documentElement.lang = currentLang;
  return currentLang;
}

export function getCurrentLang() {
  return currentLang;
}

/**
 * Translate a dot-path key in the active locale, with `{{var}}` interpolation.
 * Falls back to English, then to the raw key (visible in dev when missing).
 * @param {string} key e.g. 'eras.unesco.title'
 * @param {Record<string, string|number>} [params]
 * @returns {string}
 */
export function t(key, params = {}) {
  const resolve = (dict) => key.split('.').reduce((o, k) => (o == null ? o : o[k]), dict);
  let str = resolve(LOCALES[currentLang]);
  if (str == null) str = resolve(LOCALES[FALLBACK]);
  if (str == null) return key;
  return String(str).replace(/\{\{(\w+)\}\}/g, (m, name) =>
    name in params ? String(params[name]) : m
  );
}

/**
 * Switch the active language, persist it, and notify subscribers.
 * No-op when the target equals the current language.
 * @param {'en'|'es'} lang
 * @param {{ persist?: boolean }} [opts]
 */
export function setLanguage(lang, { persist = true } = {}) {
  const next = lang === 'es' ? 'es' : 'en';
  if (next === currentLang) return;
  currentLang = next;
  document.documentElement.lang = next;
  if (persist) {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore — private mode */
    }
  }
  listeners.forEach((fn) => fn(next));
}

/**
 * Subscribe to language changes. Returns an unsubscribe function.
 * @param {(lang: 'en'|'es') => void} fn
 * @returns {() => void}
 */
export function onLanguageChange(fn) {
  listeners.push(fn);
  return () => {
    listeners = listeners.filter((f) => f !== fn);
  };
}

/**
 * Apply translations to static DOM elements marked with data-i18n attributes.
 * `data-i18n` sets textContent (leaf elements only — it wipes child nodes),
 * `data-i18n-title` / `data-i18n-aria-label` / `data-i18n-alt` set attributes.
 * @param {ParentNode} [root]
 */
export function applyStaticTranslations(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => {
    el.setAttribute('title', t(el.dataset.i18nTitle));
  });
  root.querySelectorAll('[data-i18n-aria-label]').forEach((el) => {
    el.setAttribute('aria-label', t(el.dataset.i18nAriaLabel));
  });
  root.querySelectorAll('[data-i18n-alt]').forEach((el) => {
    el.setAttribute('alt', t(el.dataset.i18nAlt));
  });
}

/**
 * Intl helpers (requirement). Years render identically in en/es, so nothing
 * currently needs them — provided for future dynamic dates/numbers. Years must
 * use `{ useGrouping: false }` (en-US would otherwise render 1993 as "1,993").
 */
export function formatNumber(value, options) {
  return new Intl.NumberFormat(currentLang, { useGrouping: false, ...options }).format(value);
}

export function formatDate(value, options) {
  return new Intl.DateTimeFormat(currentLang, options).format(value);
}
