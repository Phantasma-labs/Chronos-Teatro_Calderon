import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export class ScrollEngine {
  constructor({ erasData, canvasRenderer, onSectionChange, onYearChange }) {
    this.eras = erasData;
    this.canvasRenderer = canvasRenderer;
    this.onSectionChange = onSectionChange;
    this.onYearChange = onYearChange;

    this.lenis = null;
    this.currentSectionIndex = 0;
    this.animatedYear = { value: erasData[0].year };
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

    ScrollTrigger.create({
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

        if (this.canvasRenderer) {
          this.canvasRenderer.updateScrollState(progress, clampedIdx, inEraProgress);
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

  scrollToSection(index) {
    const targetSection = this.storySections[index];
    if (targetSection && this.lenis) {
      this.lenis.scrollTo(targetSection, {
        offset: 0,
        duration: 1.2
      });
    }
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

    ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
    this.storySections = [];
    this.storyContainer = null;
    this.progressBar = null;
  }
}
