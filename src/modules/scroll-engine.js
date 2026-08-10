import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export class ScrollEngine {
  constructor({ erasData, renderer, onSectionChange, onYearChange, onAutoPlayChange }) {
    this.eras = erasData;
    this.renderer = renderer;
    this.onSectionChange = onSectionChange;
    this.onYearChange = onYearChange;
    this.onAutoPlayChange = onAutoPlayChange;

    this.lenis = null;
    this.currentSectionIndex = 0;
    this.animatedYear = { value: erasData[0].year };
    this.storyContainer = null;
    this.storySections = [];
    this.progressBar = null;
    this.autoPlayActive = false;
    this.autoPlayDuration = 16;
    this.autoPlayTimeout = null;
    this.onAutoPlayChange = null;
    this.rafTick = null;
    this.initialized = false;

    this.init();
  }

  init() {
    if (this.initialized) return;
    this.initialized = true;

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

        const targetYear = this.eras[clampedIdx].year;
        const nextYear = (this.eras[clampedIdx + 1] || this.eras[clampedIdx]).year;
        const currentInterpYear = Math.round(targetYear + (nextYear - targetYear) * inEraProgress);

        if (this.onYearChange) {
          this.onYearChange(currentInterpYear, this.eras[clampedIdx]);
        }

        if (this.progressBar) {
          this.progressBar.style.width = `${progress * 100}%`;
        }
      }
    });

    this.storySections.forEach((section) => {
      const card = section.querySelector('.glass-story-card');
      if (!card) return;

      gsap.fromTo(
        card,
        {
          opacity: 0,
          y: 60,
          scale: 0.95,
          filter: 'blur(8px)'
        },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          filter: 'blur(0px)',
          ease: 'power2.out',
          scrollTrigger: {
            trigger: section,
            start: 'top 65%',
            end: 'top 20%',
            scrub: 0.5,
            toggleActions: 'play reverse play reverse'
          }
        }
      );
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
    if (!this.lenis) return;

    const last = this.eras.length - 1;
    const idx = Math.min(Math.max(index, 0), last);

    if (this.storySections[idx]) {
      const target = this.getProgressScrollPosition(last > 0 ? idx / last : 0);
      if (target !== null) {
        // Nudge a single pixel past the boundary so floating-point rounding at
        // an exact era boundary can never leave activeIdx one era behind.
        // The Present dot (idx 0) must land exactly on progress=0 (the trigger
        // start) — scrolling to literal 0 would put us BEFORE the trigger and
        // yield negative progress, unfilling every dot.
        const y = idx === 0
          ? target
          : Math.min(target + 1, this.storyScrollTrigger?.end ?? target);
        this.lenis.scrollTo(y, {
          duration: 1.2,
          // Lenis' eased animation can stop a pixel or two short of the exact
          // boundary (which would keep the previous dot active). Snap the
          // final position deterministically to land exactly on the era.
          onComplete: () => {
            window.scrollTo(0, y);
            if (window.ScrollTrigger) window.ScrollTrigger.update();
          }
        });
        return;
      }
      this.lenis.scrollTo(this.storySections[idx], { offset: 0, duration: 1.2 });
    }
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

  startAutoPlay() {
    if (!this.lenis || this.autoPlayActive) return;
    this.autoPlayActive = true;
    if (typeof this.onAutoPlayChange === 'function') {
      this.onAutoPlayChange(this.autoPlayActive);
    }
    const endPosition = document.documentElement.scrollHeight - window.innerHeight;
    if (typeof this.lenis.stop === 'function') {
      this.lenis.stop();
    }
    this.lenis.scrollTo(endPosition, {
      duration: this.autoPlayDuration,
      easing: (t) => t
    });

    if (this.autoPlayTimeout !== null) {
      window.clearTimeout(this.autoPlayTimeout);
    }
    this.autoPlayTimeout = window.setTimeout(() => {
      this.stopAutoPlay();
    }, this.autoPlayDuration * 1000);
  }

  stopAutoPlay() {
    if (!this.lenis || !this.autoPlayActive) return;
    this.autoPlayActive = false;
    if (typeof this.lenis.stop === 'function') {
      this.lenis.stop();
    }
    if (this.autoPlayTimeout !== null) {
      window.clearTimeout(this.autoPlayTimeout);
      this.autoPlayTimeout = null;
    }
    if (typeof this.onAutoPlayChange === 'function') {
      this.onAutoPlayChange(this.autoPlayActive);
    }
  }

  toggleAutoPlay() {
    if (this.autoPlayActive) {
      this.stopAutoPlay();
    } else {
      this.startAutoPlay();
    }
  }

  destroy() {
    if (this.autoPlayActive) {
      this.stopAutoPlay();
    }
    if (this.lenis) {
      this.lenis.destroy();
      this.lenis = null;
    }

    if (this.rafTick) {
      gsap.ticker.remove(this.rafTick);
      this.rafTick = null;
    }

    ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
    this.storySections = [];
    this.storyContainer = null;
    this.progressBar = null;
  }
}
