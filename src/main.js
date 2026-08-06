import { ERAS_DATA } from './data/eras.js';
import { CanvasRenderer } from './modules/canvas-renderer.js';
import { ScrollEngine } from './modules/scroll-engine.js';
import { UIController } from './modules/ui-controller.js';

let canvasRenderer = null;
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

  if (canvasRenderer) {
    canvasRenderer.destroy();
    canvasRenderer = null;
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

  const canvasElement = document.querySelector('#hero-canvas');
  if (!canvasElement) {
    console.error('Canvas element #hero-canvas not found!');
    return;
  }

  canvasRenderer = new CanvasRenderer(canvasElement, ERAS_DATA);

  scrollEngine = new ScrollEngine({
    erasData: ERAS_DATA,
    canvasRenderer,
    onSectionChange: (index, era) => {
      uiController?.updateActiveSectionUI(index, era);
    },
    onYearChange: (interpolatedYear, activeEra) => {
      uiController?.updateYearTicker(interpolatedYear, activeEra);
    }
  });

  uiController = new UIController({
    erasData: ERAS_DATA,
    scrollEngine
  });

  uiController.updateActiveSectionUI(0, ERAS_DATA[0]);

  const handleOrientation = () => {
    canvasRenderer?.resize();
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

