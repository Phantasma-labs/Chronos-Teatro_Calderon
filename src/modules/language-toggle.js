import { getCurrentLang, setLanguage } from '../i18n/index.js';

/**
 * LanguageToggle — the footer "English | Español" switcher.
 *
 * The buttons are static HTML in index.html (language names are conventionally
 * never translated). This class wires clicks to `setLanguage` (which persists
 * to localStorage and notifies subscribers) and reflects the active language
 * with `aria-pressed` + the brand-orange tint.
 */
export class LanguageToggle {
  constructor({ container }) {
    this.container = container;
    this.buttons = [];
    this.handleClick = (event) => {
      const lang = event.currentTarget.dataset.lang;
      if (lang) setLanguage(lang, { persist: true });
    };
    this.init();
  }

  init() {
    if (!this.container) return;
    this.buttons = Array.from(this.container.querySelectorAll('[data-lang]'));
    this.buttons.forEach((btn) => btn.addEventListener('click', this.handleClick));
    this.refresh();
  }

  refresh() {
    const current = getCurrentLang();
    this.buttons.forEach((btn) => {
      const active = btn.dataset.lang === current;
      btn.setAttribute('aria-pressed', String(active));
      btn.classList.toggle('text-[#f27d26]', active);
      btn.classList.toggle('text-white/40', !active);
      btn.classList.toggle('hover:text-white/70', !active);
    });
  }

  destroy() {
    this.buttons.forEach((btn) => btn.removeEventListener('click', this.handleClick));
    this.buttons = [];
  }
}
