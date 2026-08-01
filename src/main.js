import { ERAS_DATA } from './data/eras.js';
import { CanvasRenderer } from './modules/canvas-renderer.js';
import { AudioEngine } from './modules/audio-engine.js';
import { ScrollEngine } from './modules/scroll-engine.js';
import { UIController } from './modules/ui-controller.js';

document.addEventListener('DOMContentLoaded', async () => {
  console.log('🏛️ Initializing Chronos: Teatro Calderón Scrollytelling Engine...');

  const canvasElement = document.querySelector('#hero-canvas');
  if (!canvasElement) {
    console.error('Canvas element #hero-canvas not found!');
    return;
  }

  // 1. Initialize Canvas Renderer
  const canvasRenderer = new CanvasRenderer(canvasElement, ERAS_DATA);

  // 2. Initialize Audio Engine (Howler + Web Audio)
  const audioEngine = new AudioEngine(ERAS_DATA);

  // 3. Initialize UI Controller
  let uiController;

  // 4. Initialize Scroll Engine (Lenis + GSAP ScrollTrigger)
  const scrollEngine = new ScrollEngine({
    erasData: ERAS_DATA,
    canvasRenderer,
    audioEngine,
    onSectionChange: (index, era) => {
      if (uiController) {
        uiController.updateActiveSectionUI(index, era);
      }
    },
    onYearChange: (interpolatedYear, activeEra) => {
      if (uiController) {
        uiController.updateYearTicker(interpolatedYear, activeEra);
      }
    }
  });

  // Attach UI Controller
  uiController = new UIController({
    erasData: ERAS_DATA,
    canvasRenderer,
    audioEngine,
    scrollEngine
  });

  // Initial UI state setup
  uiController.updateActiveSectionUI(0, ERAS_DATA[0]);

  // Handle device orientation changes on mobile & tablet
  const handleOrientation = () => {
    canvasRenderer.resize();
    if (window.ScrollTrigger) {
      window.ScrollTrigger.refresh();
    }
  };

  window.addEventListener('orientationchange', () => {
    setTimeout(handleOrientation, 250);
  });
  window.addEventListener('resize', handleOrientation);

  // Attempt screen orientation lock on user interaction if supported
  const tryLockLandscape = () => {
    if (window.screen && window.screen.orientation && window.screen.orientation.lock) {
      window.screen.orientation.lock('landscape').catch(() => {
        // Fallback gracefully if browser policy restricts orientation locking without full screen
      });
    }
  };
  window.addEventListener('touchstart', tryLockLandscape, { once: true });
  window.addEventListener('click', tryLockLandscape, { once: true });

  console.log('✅ Chronos Scrollytelling Engine operational!');
});

