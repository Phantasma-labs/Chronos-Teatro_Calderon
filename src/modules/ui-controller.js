export class UIController {
  constructor({ erasData, scrollEngine }) {
    this.eras = erasData;
    this.scrollEngine = scrollEngine;

    this.activeEraIndex = 0;
    this.isModalOpen = false;
    this.elements = this.cacheElements();
    this.eventHandlers = {};
    this.jumpEraButtons = [];

    this.init();
  }

  cacheElements() {
    return {
      modalClose: document.querySelector('#modal-close-btn'),
      modalOverlay: document.querySelector('#detail-modal'),
      scrollArrowBtn: document.querySelector('#scroll-arrow-btn'),
      timelineContainer: document.querySelector('#timeline-nav-dots'),
      headerYear: document.querySelector('#header-active-year'),
      headerTitle: document.querySelector('#header-active-title'),
      hudYearTicker: document.querySelector('#hud-year-ticker'),
      modal: document.querySelector('#detail-modal'),
      modalBody: document.querySelector('#modal-content-body')
    };
  }

  init() {
    this.setupEventListeners();
    this.renderTimelineDots();
    this.setupKeyboardShortcuts();
  }

  setupEventListeners() {
    this.eventHandlers.handleModalClose = () => this.closeModal();
    this.eventHandlers.handleOverlayClick = (event) => {
      if (event.target === this.elements.modalOverlay) {
        this.closeModal();
      }
    };
    this.eventHandlers.handleScrollArrowClick = () => {
      this.scrollEngine?.scrollToSection(1);
    };
    this.eventHandlers.handleScroll = () => {
      if (!this.elements.scrollArrowBtn) return;
      if (window.scrollY > 20) {
        this.elements.scrollArrowBtn.classList.add('opacity-0', 'pointer-events-none');
      } else {
        this.elements.scrollArrowBtn.classList.remove('opacity-0', 'pointer-events-none');
      }
    };
    this.eventHandlers.handleJumpEraClick = (event) => {
      const targetIdx = parseInt(event.currentTarget.getAttribute('data-jump-era'), 10);
      if (!Number.isNaN(targetIdx)) {
        this.scrollEngine?.scrollToSection(targetIdx);
      }
    };
    this.eventHandlers.handleKeydown = (event) => {
      if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') return;

      if (event.key.toLowerCase() === 'escape' && this.isModalOpen) {
        this.closeModal();
      }
    };

    if (this.elements.modalClose) {
      this.elements.modalClose.addEventListener('click', this.eventHandlers.handleModalClose);
    }
    if (this.elements.modalOverlay) {
      this.elements.modalOverlay.addEventListener('click', this.eventHandlers.handleOverlayClick);
    }
    if (this.elements.scrollArrowBtn) {
      this.elements.scrollArrowBtn.addEventListener('click', this.eventHandlers.handleScrollArrowClick);
    }

    window.addEventListener('scroll', this.eventHandlers.handleScroll, { passive: true });
    window.addEventListener('keydown', this.eventHandlers.handleKeydown);

    this.jumpEraButtons = Array.from(document.querySelectorAll('[data-jump-era]'));
    this.jumpEraButtons.forEach((button) => {
      button.addEventListener('click', this.eventHandlers.handleJumpEraClick);
    });
  }

  renderTimelineDots() {
    const timelineContainer = this.elements.timelineContainer;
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
        this.scrollEngine?.scrollToSection(idx);
      });

      timelineContainer.appendChild(dotWrapper);
    });
  }

  updateActiveSectionUI(index, era) {
    this.activeEraIndex = index;
    const currentEra = era || this.eras[index];

    const dots = Array.from(this.elements.timelineContainer?.children || []);
    dots.forEach((dot, idx) => {
      const dotEl = dot.querySelector('.timeline-dot');
      if (idx === index) {
        if (dotEl) {
          dotEl.classList.add('bg-[#f27d26]', 'scale-150', 'border-[#f27d26]', 'shadow-[0_0_14px_#f27d26]');
          dotEl.classList.remove('bg-black/80', 'border-white/30');
        }
      } else if (dotEl) {
        dotEl.classList.remove('bg-[#f27d26]', 'scale-150', 'border-[#f27d26]', 'shadow-[0_0_14px_#f27d26]');
        dotEl.classList.add('bg-black/80', 'border-white/30');
      }
    });

    if (currentEra) {
      if (this.elements.headerYear) this.elements.headerYear.textContent = currentEra.yearDisplay;
      if (this.elements.headerTitle) this.elements.headerTitle.textContent = currentEra.title;
    }

    if (this.elements.scrollArrowBtn) {
      if (index > 0 || window.scrollY > 20) {
        this.elements.scrollArrowBtn.classList.add('opacity-0', 'pointer-events-none');
      } else {
        this.elements.scrollArrowBtn.classList.remove('opacity-0', 'pointer-events-none');
      }
    }
  }

  updateYearTicker(year) {
    if (this.elements.hudYearTicker) {
      this.elements.hudYearTicker.textContent = year;
    }
  }

  setupKeyboardShortcuts() {
    // Keyboard support is registered in setupEventListeners.
  }

  openModal(eraIndex) {
    const era = this.eras[eraIndex] || this.eras[this.activeEraIndex];
    const modal = this.elements.modal;
    const modalBody = this.elements.modalBody;

    if (!modal || !modalBody) return;

    this.isModalOpen = true;

    modalBody.innerHTML = `
      <div class="space-y-6 text-slate-200">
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

        <div class="relative rounded-2xl overflow-hidden border border-white/10 shadow-2xl group">
          <img src="${era.imageSrc}" alt="${era.title}" class="w-full h-64 md:h-80 object-cover transform group-hover:scale-105 transition-transform duration-700" referrerPolicy="no-referrer" />
          <div class="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-80"></div>
          <div class="absolute bottom-3 left-4 right-4 text-[10px] font-mono text-white/50 flex justify-between uppercase tracking-widest">
            <span>Historical Visual Archive</span>
            <span>${era.yearDisplay}</span>
          </div>
        </div>

        <div>
          <h3 class="text-sm font-mono uppercase tracking-widest text-white/40 mb-2">Chronicle & Legacy</h3>
          <p class="text-white/80 leading-relaxed text-sm md:text-base font-light">${era.description}</p>
          <div class="mt-4 p-4 rounded-xl bg-white/[0.03] border border-white/10 text-xs md:text-sm text-white/90 italic font-serif">
            "${era.narrative}"
          </div>
        </div>

        <div>
          <h3 class="text-sm font-mono uppercase tracking-widest text-white/40 mb-3">Historical Context</h3>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${era.historicalFacts.map((fact) => `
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
    if (this.elements.modal) {
      this.elements.modal.classList.add('hidden');
      this.elements.modal.classList.remove('flex');
      document.body.style.overflow = '';
      this.isModalOpen = false;
    }
  }

  destroy() {
    if (this.elements.modalClose) {
      this.elements.modalClose.removeEventListener('click', this.eventHandlers.handleModalClose);
    }
    if (this.elements.modalOverlay) {
      this.elements.modalOverlay.removeEventListener('click', this.eventHandlers.handleOverlayClick);
    }
    if (this.elements.scrollArrowBtn) {
      this.elements.scrollArrowBtn.removeEventListener('click', this.eventHandlers.handleScrollArrowClick);
    }

    window.removeEventListener('scroll', this.eventHandlers.handleScroll);
    window.removeEventListener('keydown', this.eventHandlers.handleKeydown);

    this.jumpEraButtons.forEach((button) => {
      button.removeEventListener('click', this.eventHandlers.handleJumpEraClick);
    });
    this.jumpEraButtons = [];
  }
}
