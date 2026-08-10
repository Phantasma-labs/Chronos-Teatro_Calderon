import { ERAS_DATA } from './data/eras.js';
import { FRAME_COUNT, FRAME_SOURCES } from './data/frame-sources.js';
import { FrameStripRenderer } from './modules/frame-strip-renderer.js';
import { ScrollEngine } from './modules/scroll-engine.js';
import { UIController } from './modules/ui-controller.js';

let heroRenderer = null;
let uiController = null;
let scrollEngine = null;
let orientationChangeHandler = null;
let resizeHandler = null;
let landscapeLockAttempted = false;

const cleanupApp = () => {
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

  if (orientationChangeHandler) {
    window.removeEventListener('orientationchange', orientationChangeHandler);
  }

  if (resizeHandler) {
    window.removeEventListener('resize', resizeHandler);
  }
};

const tryLockLandscape = () => {
  if (landscapeLockAttempted) return;
  landscapeLockAttempted = true;

  if (window.screen?.orientation?.lock) {
    window.screen.orientation.lock('landscape').catch(() => {
      // Ignore policy restrictions and fall back gracefully.
    });
  }
};

document.addEventListener('DOMContentLoaded', async () => {
  console.log('🏛️ Initializing Chronos: Teatro Calderón Scrollytelling Engine...');

  const heroContainer = document.querySelector('#hero-canvas-wrapper');
  if (!heroContainer) {
    console.error('Hero container #hero-canvas-wrapper not found!');
    return;
  }

  heroRenderer = new FrameStripRenderer(heroContainer, {
    frameSources: FRAME_SOURCES,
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
    },
    onYearChange: (interpolatedYear, activeEra) => {
      uiController?.updateYearTicker(interpolatedYear, activeEra);
    },
    onAutoPlayChange: (isActive) => {
      uiController?.updateAutoPlayButton();
    }
  });

  uiController = new UIController({
    erasData: ERAS_DATA,
    scrollEngine
  });

  uiController.updateActiveSectionUI(0, ERAS_DATA[0]);

  // Debug/introspection hook (used by automated E2E checks; harmless in prod).
  window.__chronosDebug = { scrollEngine, heroRenderer, uiController };

  const handleOrientation = () => {
    heroRenderer?.resize();
    if (window.ScrollTrigger) {
      window.ScrollTrigger.refresh();
    }
  };

  orientationChangeHandler = () => {
    window.setTimeout(handleOrientation, 250);
  };
  resizeHandler = handleOrientation;

  window.addEventListener('orientationchange', orientationChangeHandler);
  window.addEventListener('resize', resizeHandler);
  window.addEventListener('beforeunload', cleanupApp);
  window.addEventListener('pagehide', cleanupApp);

  window.addEventListener('touchstart', tryLockLandscape, { once: true });
  window.addEventListener('click', tryLockLandscape, { once: true });

  console.log('✅ Chronos Scrollytelling Engine operational!');
});

