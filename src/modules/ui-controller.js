export class UIController {
  constructor({ erasData, canvasRenderer, audioEngine, scrollEngine }) {
    this.eras = erasData;
    this.canvasRenderer = canvasRenderer;
    this.audioEngine = audioEngine;
    this.scrollEngine = scrollEngine;

    this.activeEraIndex = 0;
    this.isModalOpen = false;

    this.init();
  }

  init() {
    this.setupEventListeners();
    this.renderTimelineDots();
    this.setupKeyboardShortcuts();
  }

  setupEventListeners() {
    // Audio Mute Toggle
    const audioBtn = document.querySelector('#audio-toggle-btn');
    if (audioBtn) {
      audioBtn.addEventListener('click', () => {
        const isMuted = this.audioEngine.toggleMute();
        this.updateAudioButtonState(isMuted);
      });
    }

    // Modal close button & overlay click
    const modalClose = document.querySelector('#modal-close-btn');
    const modalOverlay = document.querySelector('#detail-modal');
    if (modalClose) {
      modalClose.addEventListener('click', () => this.closeModal());
    }
    if (modalOverlay) {
      modalOverlay.addEventListener('click', (e) => {
        if (e.target === modalOverlay) this.closeModal();
      });
    }

    // Scroll Down Arrow Button - scrolls to next section
    const scrollArrowBtn = document.querySelector('#scroll-arrow-btn');
    if (scrollArrowBtn) {
      scrollArrowBtn.addEventListener('click', () => {
        this.scrollEngine.scrollToSection(1);
      });
    }

    // Hide scroll arrow immediately on scroll
    window.addEventListener('scroll', () => {
      const scrollArrow = document.querySelector('#scroll-arrow-btn');
      if (scrollArrow) {
        if (window.scrollY > 20) {
          scrollArrow.classList.add('opacity-0', 'pointer-events-none');
        } else {
          scrollArrow.classList.remove('opacity-0', 'pointer-events-none');
        }
      }
    }, { passive: true });

    // Quick Era Jump buttons in header or hero
    document.querySelectorAll('[data-jump-era]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const targetIdx = parseInt(e.currentTarget.getAttribute('data-jump-era'), 10);
        if (!isNaN(targetIdx)) {
          this.scrollEngine.scrollToSection(targetIdx);
        }
      });
    });
  }

  renderTimelineDots() {
    const timelineContainer = document.querySelector('#timeline-nav-dots');
    if (!timelineContainer) return;

    timelineContainer.innerHTML = '';
    this.eras.forEach((era, idx) => {
      const dotWrapper = document.createElement('div');
      dotWrapper.className = `group relative flex items-center justify-center cursor-pointer p-1.5 ${idx === 0 ? 'active' : ''}`;
      dotWrapper.setAttribute('data-era-index', idx);
      dotWrapper.setAttribute('title', `${era.yearDisplay} — ${era.title}`);

      dotWrapper.innerHTML = `
        <div class="timeline-dot w-3 h-3 rounded-full border border-white/30 bg-black/80 group-hover:scale-150 group-hover:border-[#f27d26] transition-all duration-300 shadow-md"></div>
      `;

      dotWrapper.addEventListener('click', () => {
        this.scrollEngine.scrollToSection(idx);
      });

      timelineContainer.appendChild(dotWrapper);
    });
  }

  updateActiveSectionUI(index, era) {
    this.activeEraIndex = index;
    const currentEra = era || this.eras[index];

    // Update side timeline active dot
    const dots = document.querySelectorAll('#timeline-nav-dots > div');
    dots.forEach((dot, idx) => {
      const dotEl = dot.querySelector('.timeline-dot');
      if (idx === index) {
        if (dotEl) {
          dotEl.classList.add('bg-[#f27d26]', 'scale-150', 'border-[#f27d26]', 'shadow-[0_0_14px_#f27d26]');
          dotEl.classList.remove('bg-black/80', 'border-white/30');
        }
      } else {
        if (dotEl) {
          dotEl.classList.remove('bg-[#f27d26]', 'scale-150', 'border-[#f27d26]', 'shadow-[0_0_14px_#f27d26]');
          dotEl.classList.add('bg-black/80', 'border-white/30');
        }
      }
    });

    // Update Header Active Era display (shows ONLY the active year and era title)
    if (currentEra) {
      const yearEl = document.querySelector('#header-active-year');
      const titleEl = document.querySelector('#header-active-title');
      if (yearEl) yearEl.textContent = currentEra.yearDisplay;
      if (titleEl) titleEl.textContent = currentEra.title;
    }

    // Hide scroll arrow when scrolled past section 0
    const scrollArrow = document.querySelector('#scroll-arrow-btn');
    if (scrollArrow) {
      if (index > 0 || window.scrollY > 20) {
        scrollArrow.classList.add('opacity-0', 'pointer-events-none');
      } else {
        scrollArrow.classList.remove('opacity-0', 'pointer-events-none');
      }
    }
  }

  updateYearTicker(year, era) {
    const yearEl = document.querySelector('#hud-year-ticker');
    if (yearEl) {
      yearEl.textContent = year;
    }
  }

  updateAudioButtonState(isMuted) {
    const audioBtn = document.querySelector('#audio-toggle-btn');
    const audioWave = document.querySelector('#audio-wave-bars');

    if (audioBtn) {
      if (isMuted) {
        audioBtn.classList.remove('border-[#f27d26]', 'text-[#f27d26]');
        audioBtn.classList.add('border-white/10', 'text-white/70');
        if (audioWave) audioWave.style.display = 'none';
      } else {
        audioBtn.classList.add('border-[#f27d26]', 'text-[#f27d26]');
        audioBtn.classList.remove('border-white/10', 'text-white/70');
        if (audioWave) audioWave.style.display = 'flex';
      }
    }
  }

  setupKeyboardShortcuts() {
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      switch (e.key.toLowerCase()) {
        case 'm':
          const isMuted = this.audioEngine.toggleMute();
          this.updateAudioButtonState(isMuted);
          break;

        case 'escape':
          if (this.isModalOpen) this.closeModal();
          break;
      }
    });
  }

  openModal(eraIndex) {
    const era = this.eras[eraIndex] || this.eras[this.activeEraIndex];
    const modal = document.querySelector('#detail-modal');
    const modalBody = document.querySelector('#modal-content-body');

    if (!modal || !modalBody) return;

    this.isModalOpen = true;

    modalBody.innerHTML = `
      <div class="space-y-6 text-slate-200">
        <!-- Modal Header -->
        <div class="border-b border-white/10 pb-4">
          <div class="flex items-center gap-3 mb-2">
            <span class="px-3 py-1 rounded-full text-[10px] uppercase font-mono font-bold tracking-widest bg-[#f27d26]/10 border border-[#f27d26]/30 text-[#f27d26]">
              ${era.badge}
            </span>
            <span class="text-xs font-mono text-white/50">${era.yearDisplay}</span>
          </div>
          <h2 class="text-2xl md:text-3xl font-serif font-bold text-white">${era.title}</h2>
          <p class="text-white/60 text-sm font-sans mt-1">${era.subtitle}</p>
        </div>

        <!-- Featured Era Image -->
        <div class="relative rounded-2xl overflow-hidden border border-white/10 shadow-2xl group">
          <img src="${era.imageSrc}" alt="${era.title}" class="w-full h-64 md:h-80 object-cover transform group-hover:scale-105 transition-transform duration-700" referrerPolicy="no-referrer" />
          <div class="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-80"></div>
          <div class="absolute bottom-3 left-4 right-4 text-[10px] font-mono text-white/50 flex justify-between uppercase tracking-widest">
            <span>Historical Visual Archive</span>
            <span>${era.yearDisplay}</span>
          </div>
        </div>

        <!-- Narrative Deep Dive -->
        <div>
          <h3 class="text-sm font-mono uppercase tracking-widest text-white/40 mb-2">Chronicle & Legacy</h3>
          <p class="text-white/80 leading-relaxed text-sm md:text-base font-light">${era.description}</p>
          <div class="mt-4 p-4 rounded-xl bg-white/[0.03] border border-white/10 text-xs md:text-sm text-white/90 italic font-serif">
            "${era.narrative}"
          </div>
        </div>

        <!-- Key Facts Grid -->
        <div>
          <h3 class="text-sm font-mono uppercase tracking-widest text-white/40 mb-3">Historical Context</h3>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${era.historicalFacts.map(fact => `
              <div class="p-3.5 rounded-xl bg-white/[0.02] border border-white/5">
                <div class="text-[10px] uppercase tracking-wider text-white/40 font-mono">${fact.label}</div>
                <div class="text-sm font-medium text-white/90 mt-1">${fact.value}</div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    document.body.style.overflow = 'hidden';
  }

  closeModal() {
    const modal = document.querySelector('#detail-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
      document.body.style.overflow = '';
      this.isModalOpen = false;
    }
  }
}
