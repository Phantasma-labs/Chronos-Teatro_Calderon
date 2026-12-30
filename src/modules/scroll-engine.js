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
        direction: 'vertical',
        smoothWheel: true,
        wheelMultiplier: 1.0,
        touchMultiplier: 1.8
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
    const totalSections = this.eras.length;

    if (!this.storyContainer || this.storySections.length === 0) return;

    this.storyScrollTrigger = ScrollTrigger.create({
      trigger: this.storyContainer,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onUpdate: (self) => {
        const progress = self.progress;
        const rawIndex = progress * (totalSections - 1);
        const activeIdx = Math.floor(rawIndex);
        const inEraProgress = rawIndex - activeIdx;
        const clampedIdx = Math.min(activeIdx, totalSections - 1);

        if (this.renderer) {
          this.renderer.updateScrollState(progress, clampedIdx, inEraProgress);
        }

        if (clampedIdx !== this.currentSectionIndex) {
          this.currentSectionIndex = clampedIdx;
          this.handleSectionChange(clampedIdx);
        }

        if (this.progressBar) {
          this.progressBar.style.setProperty('--progress', progress);
        }
      }
    });

  }

  handleSectionChange(newIndex) {
    const era = this.eras[newIndex];

    if (this.onSectionChange) {
      this.onSectionChange(newIndex, era);
    }
  }

  /**
   * Jump straight to the scroll position whose ScrollTrigger progress equals
   * `index / (totalSections - 1)`.
   *
   * The hero visual is progress-driven (every scroll offset maps to an
   * exact frame) and the active section is `floor(progress * (n-1))`, but the
   * story sections are taller than one viewport (220vh each). Aligning a
   * section's top edge with the viewport top therefore does NOT land on the
   * correct progress — clicking "1914" used to stop at progress ≈ 0.22 and
   * leave the first dot active. We use ScrollTrigger's own start/end geometry
   * instead so the dot fills AND the hero shows the right era's frame.
   *
   * @param {number} index era/section index to jump to
   */
  scrollToSection(index) {
    const last = this.eras.length - 1;
    const idx = Math.min(Math.max(index, 0), last);

    if (!this.storySections[idx]) return;

    const target = this.getProgressScrollPosition(last > 0 ? idx / last : 0);
    if (target !== null) {
      // Nudge a single pixel past the boundary so floating-point rounding at
      // an exact era boundary can never leave activeIdx one era behind. The
      // Present dot (idx 0) must land exactly on progress=0 (the trigger
      // start) — scrolling to literal 0 would put us BEFORE the trigger and
      // yield negative progress, unfilling every dot.
      const y = idx === 0
        ? target
        : Math.min(target + 1, this.storyScrollTrigger?.end ?? target);

      if (this.lenis) {
        this.lenis.scrollTo(y, {
          duration: 1.2,
          // Lenis' eased animation can stop a pixel or two short of the exact
          // boundary (which would keep the previous dot active). Snap the
          // final position deterministically to land exactly on the era.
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
