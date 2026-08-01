import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export class ScrollEngine {
  constructor({ erasData, canvasRenderer, audioEngine, onSectionChange, onYearChange }) {
    this.eras = erasData;
    this.canvasRenderer = canvasRenderer;
    this.audioEngine = audioEngine;
    this.onSectionChange = onSectionChange;
    this.onYearChange = onYearChange;

    this.lenis = null;
    this.currentSectionIndex = 0;
    this.animatedYear = { value: erasData[0].year };

    this.init();
  }

  init() {
    // 1. Setup Lenis Smooth Scroll
    this.lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), // Smooth exponential ease
      direction: 'vertical',
      smoothWheel: true,
      wheelMultiplier: 1.0,
      touchMultiplier: 1.8
    });

    // Synchronize Lenis and GSAP Ticker
    this.lenis.on('scroll', ScrollTrigger.update);

    gsap.ticker.add((time) => {
      this.lenis.raf(time * 1000);
    });

    gsap.ticker.lagSmoothing(0);

    // 2. Build GSAP ScrollTrigger Timeline for Sticky Canvas Pinning & Scrollytelling
    this.setupScrollTriggers();
  }

  setupScrollTriggers() {
    const storyContainer = document.querySelector('#story-sections-container');
    const sections = document.querySelectorAll('.story-section');
    const totalSections = this.eras.length;

    if (!storyContainer || sections.length === 0) return;

    // Track scroll progress across story container without layout-shifting pin spacers
    ScrollTrigger.create({
      trigger: storyContainer,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onUpdate: (self) => {
        const progress = self.progress; // 0.0 to 1.0
        const rawIndex = progress * (totalSections - 1);
        const activeIdx = Math.floor(rawIndex);
        const inEraProgress = rawIndex - activeIdx;

        const clampedIdx = Math.min(activeIdx, totalSections - 1);

        // Update canvas renderer crossfade state
        if (this.canvasRenderer) {
          this.canvasRenderer.updateScrollState(progress, clampedIdx, inEraProgress);
        }

        // Notify if section changed
        if (clampedIdx !== this.currentSectionIndex) {
          this.currentSectionIndex = clampedIdx;
          this.handleSectionChange(clampedIdx);
        }

        // Smooth Year Counter Interpolation
        const targetYear = this.eras[clampedIdx].year;
        const nextYear = (this.eras[clampedIdx + 1] || this.eras[clampedIdx]).year;
        const currentInterpYear = Math.round(targetYear + (nextYear - targetYear) * inEraProgress);

        if (this.onYearChange) {
          this.onYearChange(currentInterpYear, this.eras[clampedIdx]);
        }

        // Update top progress bar
        const progressBar = document.querySelector('#scroll-progress-bar');
        if (progressBar) {
          progressBar.style.width = `${progress * 100}%`;
        }
      }
    });

    // Animate cards and text reveals for each story section
    sections.forEach((section, idx) => {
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

    // Trigger audio soundscape crossfade if active
    if (this.audioEngine) {
      this.audioEngine.playEraSoundscape(era.id);
    }

    if (this.onSectionChange) {
      this.onSectionChange(newIndex, era);
    }
  }

  scrollToSection(index) {
    const sections = document.querySelectorAll('.story-section');
    if (sections[index]) {
      this.lenis.scrollTo(sections[index], {
        offset: 0,
        duration: 1.2
      });
    }
  }
}
