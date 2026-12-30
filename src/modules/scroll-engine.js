import { storyProgress } from './story-progress.js';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export class ScrollEngine {
  constructor({ erasData, renderer, onSectionChange }) {
    this.eras = erasData;
    this.renderer = renderer;
    this.onSectionChange = onSectionChange;

    this.lenis = null;
    this.currentSectionIndex = 0;
    this.storyContainer = null;
    this.storySections = [];
    this.progressBar = null;
    this.rafTick = null;
    this.initialized = false;

    this.init();
  }

  init() {
    if (this.initialized) return;
    this.initialized = true;

    // Respect prefers-reduced-motion: skip Lenis smoothing and use native
    // scrolling instead. ScrollTrigger works with native scroll, so only the
    // easing is lost.
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!this.reduceMotion) {
      this.lenis = new Lenis({
        duration: 1.2,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        // Preserve native trackpad momentum. Only ease explicit year jumps.
        smoothWheel: false
      });

      this.lenis.on('scroll', ScrollTrigger.update);

      this.rafTick = (time) => {
        this.lenis?.raf(time * 1000);
      };

      gsap.ticker.add(this.rafTick);
      gsap.ticker.lagSmoothing(0);
    }

    this.setupScrollTriggers();
  }

  setupScrollTriggers() {
    this.storyContainer = document.querySelector('#story-sections-container');
    this.storySections = Array.from(document.querySelectorAll('.story-section'));
    this.progressBar = document.querySelector('#scroll-progress-bar');
    this.slider = document.querySelector('#timeline-slider');
    const totalSections = this.eras.length;

    if (!this.storyContainer || this.storySections.length === 0) return;

    if (this.slider) {
      this.landscape = window.matchMedia('(orientation: landscape)');
      this.syncOrientation = () => {
        this.slider.setAttribute('aria-orientation', this.landscape.matches ? 'vertical' : 'horizontal');
      };
      this.syncOrientation();
      this.landscape.addEventListener('change', this.syncOrientation);
      this.onScrub = () => {
        const y = this.getProgressScrollPosition(this.slider.valueAsNumber / 100);
        if (y === null) return;
        if (this.lenis) this.lenis.scrollTo(y, { immediate: true });
        else window.scrollTo(0, y);
        ScrollTrigger.update();
      };
      this.slider.addEventListener('input', this.onScrub);
    }

    this.storyScrollTrigger = ScrollTrigger.create({
      trigger: this.storyContainer,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onUpdate: (self) => {
        const { progress, index } = storyProgress(self.progress, totalSections);
        this.renderer?.updateScrollState(progress);

        if (index !== this.currentSectionIndex) {
          this.currentSectionIndex = index;
          this.handleSectionChange(index);
        }

        // Keep the slider moving through the final still frame.
        this.progressBar?.style.setProperty('--progress', self.progress);
        if (this.slider) this.slider.value = self.progress * 100;
      }
    });

  }

  handleSectionChange(newIndex) {
    const era = this.eras[newIndex];

    if (this.onSectionChange) {
      this.onSectionChange(newIndex, era);
    }
  }

  // ScrollTrigger geometry keeps the selected marker aligned with its frame.
  // Section tops differ from these offsets because each section spans 220vh.
  scrollToSection(index) {
    const last = this.eras.length - 1;
    const idx = Math.min(Math.max(index, 0), last);

    if (!this.storySections[idx]) return;

    const y = this.getProgressScrollPosition(last > 0 ? idx / last : 0);
    if (y !== null) {
      if (this.lenis) {
        this.lenis.scrollTo(y, {
          duration: 1.2,
          // Snap to the exact frame after easing.
          onComplete: () => {
            window.scrollTo(0, y);
            ScrollTrigger.update();
          }
        });
      } else {
        // Reduced motion / native scroll: jump straight to the position.
        window.scrollTo(0, y);
        ScrollTrigger.update();
      }
      return;
    }
    this.lenis?.scrollTo(this.storySections[idx], { offset: 0, duration: 1.2 });
  }

  /**
   * Map a 0…1 story progress to the exact scroll offset that drives it.
   * Prefers the registered ScrollTrigger geometry, with a DOM fallback.
   * @param {number} progress
   * @returns {number|null}
   */
  getProgressScrollPosition(progress) {
    const p = Math.min(Math.max(progress, 0), 1);
    const st = this.storyScrollTrigger;
    let start;
    let end;

    if (st && Number.isFinite(st.start) && Number.isFinite(st.end)) {
      start = st.start;
      end = st.end;
    } else if (this.storyContainer) {
      start = this.storyContainer.getBoundingClientRect().top + window.scrollY;
      end = start + this.storyContainer.scrollHeight - window.innerHeight;
    } else {
      return null;
    }

    if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
    return start + (end - start) * p;
  }

  /**
   * Pause Lenis while a modal/overlay is open. The page is locked (body
   * overflow hidden) but Lenis would otherwise keep intercepting wheel
   * events, starving the modal's own scroll container. No-op under reduced
   * motion (no Lenis instance).
   */
  stop() {
    this.lenis?.stop();
  }

  start() {
    this.lenis?.start();
  }

  destroy() {
    this.slider?.removeEventListener('input', this.onScrub);
    this.landscape?.removeEventListener('change', this.syncOrientation);
    if (this.lenis) {
      this.lenis.destroy();
      this.lenis = null;
    }

    if (this.rafTick) {
      gsap.ticker.remove(this.rafTick);
      this.rafTick = null;
    }

    this.storyScrollTrigger?.kill();
    this.storyScrollTrigger = null;
    this.renderer = null;
    this.onSectionChange = null;
    this.storySections = [];
    this.storyContainer = null;
    this.progressBar = null;
  }
}
