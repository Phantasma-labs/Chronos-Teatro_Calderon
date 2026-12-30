// Self-hosted fonts (replaces the render-blocking Google Fonts <link>). Each
// weight CSS carries unicode-range subsets; the browser downloads only the ones
// the visible text needs, and font-display: swap keeps text non-blocking.
import '@fontsource/cinzel/400.css';
import '@fontsource/cinzel/600.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/cinzel/900.css';
import '@fontsource/plus-jakarta-sans/300.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/600.css';

import { ERAS_DATA } from './data/eras.js';
import { FRAME_COUNT, FRAME_SOURCES, FRAME_SOURCES_MOBILE, FRAME_SOURCES_MOBILE_SMALL } from './data/frame-sources.js';
import { FrameStripRenderer } from './modules/frame-strip-renderer.js';
import { ScrollEngine } from './modules/scroll-engine.js';
import { UIController } from './modules/ui-controller.js';
import { LanguageToggle } from './modules/language-toggle.js';
import { initI18n, t, getCurrentLang, setLanguage, onLanguageChange, applyStaticTranslations } from './i18n/index.js';

let heroRenderer = null;
let uiController = null;
let scrollEngine = null;
let languageToggle = null;
let unsubscribeLanguage = null;

/**
 * Keep the document title + meta tags in sync with the active language.
 * (Crawlers don't execute JS, so they will always index the English defaults —
 * a fundamental limitation of client-side i18n on a single URL.)
 */
const applyDocumentMeta = () => {
  document.title = t('meta.title');
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('meta.description'));
  document.querySelector('meta[property="og:title"]')?.setAttribute('content', t('meta.ogTitle'));
  document.querySelector('meta[property="og:description"]')?.setAttribute('content', t('meta.ogDescription'));
  document.querySelector('meta[name="twitter:title"]')?.setAttribute('content', t('meta.twitterTitle'));
  document.querySelector('meta[name="twitter:description"]')?.setAttribute('content', t('meta.twitterDescription'));
};

const handleLanguageChange = () => {
  applyStaticTranslations();
  applyDocumentMeta();
  uiController?.refreshLanguage();
  languageToggle?.refresh();
};

const lifecycle = new AbortController();

const cleanupApp = () => {
  lifecycle.abort();
  delete window.__chronosDebug;
  if (unsubscribeLanguage) {
    unsubscribeLanguage();
    unsubscribeLanguage = null;
  }

  if (languageToggle) {
    languageToggle.destroy();
    languageToggle = null;
  }

  if (uiController) {
    uiController.destroy();
    uiController = null;
  }

  if (scrollEngine) {
    scrollEngine.destroy();
    scrollEngine = null;
  }

  if (heroRenderer) {
    heroRenderer.destroy();
    heroRenderer = null;
  }
};

document.addEventListener('DOMContentLoaded', () => {
  const heroContainer = document.querySelector('#hero-canvas-wrapper');
  if (!heroContainer) {
    console.error('Hero container #hero-canvas-wrapper not found!');
    return;
  }

  // Resolve the active language before anything renders. Prefers the value the
  // inline FOUC script already resolved (window.__chronosLang).
  initI18n();

  heroRenderer = new FrameStripRenderer(heroContainer, {
    frameSources: FRAME_SOURCES,
    mobileSources: FRAME_SOURCES_MOBILE,
    smallMobileSources: FRAME_SOURCES_MOBILE_SMALL,
    frameCount: FRAME_COUNT,
    // Story sections read Present → 1832 while the combined.mp4 frame strip is
    // chronological (1832 → Present); reverse=true keeps visuals in sync with
    // the narrative, exactly like the legacy 5-image crossfade.
    reverse: true
  });

  scrollEngine = new ScrollEngine({
    erasData: ERAS_DATA,
    renderer: heroRenderer,
    onSectionChange: (index, era) => {
      uiController?.updateActiveSectionUI(index, era);
    }
  });

  uiController = new UIController({
    erasData: ERAS_DATA,
    scrollEngine
  });

  // ScrollTrigger may already have resolved a restored position during construction.
  uiController.updateActiveSectionUI(scrollEngine.currentSectionIndex);

  // Language-change orchestration: subscribe once, re-apply everything.
  unsubscribeLanguage = onLanguageChange(handleLanguageChange);
  // Idempotent re-apply — covers the case where the inline FOUC script was
  // stripped (e.g. a build that inlined it away) so the UI still matches.
  applyStaticTranslations();
  applyDocumentMeta();

  languageToggle = new LanguageToggle({
    container: document.querySelector('#language-toggle')
  });

  // Debug/introspection hook (used by automated E2E checks; harmless in prod).
  window.__chronosDebug = {
    scrollEngine,
    heroRenderer,
    uiController,
    i18n: { getCurrentLang, setLanguage, t }
  };

  // Defer the frame-strip preload until the user shows intent to scroll, so
  // first paint doesn't pull ~4MB of frames on a mobile connection.
  const enableHeroPreload = () => heroRenderer?.enablePreload();
  ['wheel', 'touchstart', 'scroll'].forEach((type) => {
    window.addEventListener(type, enableHeroPreload, { once: true, passive: true, signal: lifecycle.signal });
  });

  // A cached page resumes with its renderer, listeners and scroll position intact.
  window.addEventListener('pagehide', (event) => {
    if (!event.persisted) cleanupApp();
  }, { signal: lifecycle.signal });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) scrollEngine?.storyScrollTrigger?.refresh();
  }, { signal: lifecycle.signal });
});
