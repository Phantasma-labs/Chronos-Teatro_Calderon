import gsap from 'gsap';
import { t } from '../i18n/index.js';

export class UIController {
  constructor({ erasData, scrollEngine }) {
    this.eras = erasData;
    this.scrollEngine = scrollEngine;

    this.activeEraIndex = 0;
    this.isModalOpen = false;
    this.elements = this.cacheElements();
    this.eventHandlers = {};
    this.yearNavButtons = [];

    this.init();
  }

  cacheElements() {
    return {
      modalClose: document.querySelector('#modal-close-btn'),
      modal: document.querySelector('#detail-modal'),
      modalBody: document.querySelector('#modal-content-body'),
      scrollArrowBtn: document.querySelector('#scroll-arrow-btn'),
      chronicleBtn: document.querySelector('#chronicle-btn'),
      eraOverlayBtn: document.querySelector('#era-overlay-btn'),
      eraOverlayYear: document.querySelector('#era-overlay-year'),
      eraOverlayTitle: document.querySelector('#era-overlay-title'),
      yearNav: document.querySelector('#era-year-nav')
    };
  }

  init() {
    this.setupEventListeners();
    this.renderYearNav();
    const arrow = this.elements.scrollArrowBtn;
    if (arrow && !this.scrollEngine.reduceMotion && arrow.clientHeight && window.scrollY <= 20) {
      this.arrowTween = gsap.to(arrow.querySelector('svg'), {
        y: 4, duration: .9, ease: 'sine.inOut', yoyo: true, repeat: 3, clearProps: 'transform'
      });
    }
  }

  renderYearNav() {
    const nav = this.elements.yearNav;
    if (!nav) return;

    if (this.yearNavButtons.length) {
      this.yearNavButtons.forEach(({ btn, onClick }) => {
        btn.removeEventListener('click', onClick);
      });
    }
    this.yearNavButtons = [];
    nav.innerHTML = '';

    this.eras.forEach((era, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('aria-label', `${era.yearDisplay} — ${t(era.titleKey)}`);
      btn.textContent = era.yearDisplay;
      const onClick = () => this.scrollEngine?.scrollToSection(idx);
      btn.addEventListener('click', onClick);

      this.yearNavButtons.push({ btn, onClick });
      nav.appendChild(btn);
    });
  }

  setupEventListeners() {
    this.eventHandlers.handleModalClose = () => this.closeModal();
    this.eventHandlers.handleOverlayClick = (event) => {
      if (event.target === this.elements.modal) {
        this.closeModal();
      }
    };
    this.eventHandlers.handleEraOverlayClick = () => {
      this.openModal(this.activeEraIndex);
    };
    this.eventHandlers.handleScrollArrowClick = () => {
      this.scrollEngine?.scrollToSection(1);
    };
    this.eventHandlers.handleScroll = () => {
      this.setScrollArrowVisible(window.scrollY <= 20);
    };
    this.eventHandlers.handleDialogKey = (event) => {
      // The chronicle has one interactive control. Keep Tab and Shift+Tab on it.
      if (event.key === 'Tab') {
        event.preventDefault();
        this.elements.modalClose?.focus({ preventScroll: true });
      }
    };
    this.eventHandlers.handleCancel = (event) => {
      event.preventDefault();
      this.closeModal();
    };

    if (this.elements.modalClose) {
      this.elements.modalClose.addEventListener('click', this.eventHandlers.handleModalClose);
    }
    if (this.elements.modal) {
      this.elements.modal.addEventListener('click', this.eventHandlers.handleOverlayClick);
    }
    if (this.elements.scrollArrowBtn) {
      this.elements.scrollArrowBtn.addEventListener('click', this.eventHandlers.handleScrollArrowClick);
    }
    this.elements.chronicleBtn?.addEventListener('click', this.eventHandlers.handleEraOverlayClick);
    if (this.elements.eraOverlayBtn) {
      this.elements.eraOverlayBtn.addEventListener('click', this.eventHandlers.handleEraOverlayClick);
    }
    window.addEventListener('scroll', this.eventHandlers.handleScroll, { passive: true });
    this.elements.modal?.addEventListener('keydown', this.eventHandlers.handleDialogKey);
    this.elements.modal?.addEventListener('cancel', this.eventHandlers.handleCancel);
  }

  updateActiveSectionUI(index, era) {
    const changed = this.activeEraIndex !== index;
    this.activeEraIndex = index;
    const currentEra = era || this.eras[index];

    this.yearNavButtons.forEach(({ btn }, idx) => {
      if (idx === index) btn.setAttribute('aria-current', 'true');
      else btn.removeAttribute('aria-current');
    });

    if (currentEra) {
      if (this.elements.eraOverlayYear) {
        this.elements.eraOverlayYear.textContent = currentEra.yearDisplay;
      }
      if (this.elements.eraOverlayTitle) {
        this.elements.eraOverlayTitle.textContent = t(currentEra.titleKey);
      }
    }

    if (changed && !this.scrollEngine.reduceMotion) {
      this.eraTween?.kill();
      this.eraTween = gsap.fromTo(this.elements.eraOverlayBtn,
        { opacity: .4, y: 5 },
        { opacity: 1, y: 0, duration: .26, ease: 'power2.out', clearProps: 'transform,opacity' }
      );
    }
    this.setScrollArrowVisible(index === 0 && window.scrollY <= 20);
  }

  setScrollArrowVisible(visible) {
    if (!this.elements.scrollArrowBtn) return;
    this.elements.scrollArrowBtn.inert = !visible;
    this.elements.scrollArrowBtn.classList.toggle('opacity-0', !visible);
    this.elements.scrollArrowBtn.classList.toggle('pointer-events-none', !visible);
  }

  openModal(eraIndex) {
    const era = this.eras[eraIndex] || this.eras[this.activeEraIndex];
    const modal = this.elements.modal;

    if (!modal || !this.elements.modalBody) return;

    if (this.isModalOpen) return;
    this.returnFocus = document.activeElement;
    this.isModalOpen = true;
    // Pause Lenis so the modal's own scroll container gets the wheel events
    // (Lenis would otherwise keep scrolling the locked page underneath).
    this.scrollEngine?.stop?.();

    this.renderModalContent(era);

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    this.previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    modal.showModal();
    modal.scrollTop = 0;
    if (!this.scrollEngine.reduceMotion) {
      this.dialogTween = gsap.fromTo(modal.firstElementChild,
        { opacity: 0, scale: .985 },
        { opacity: 1, scale: 1, duration: .25, ease: 'power2.out', clearProps: 'transform,opacity' }
      );
    }
    this.elements.modalClose?.focus({ preventScroll: true });
  }

  /**
   * Re-render the modal body for the given era. Extracted so a language change
   * can re-render an open modal in place (preserving its scroll position).
   */
  renderModalContent(era) {
    if (this.elements.modalBody) {
      this.elements.modalBody.innerHTML = this.buildModalHTML(era);
    }
  }

  buildModalHTML(era) {
    return `
      <div class="space-y-6 text-slate-200">
        <div class="border-b border-white/10 pb-4">
          <div class="flex items-center gap-3 mb-2">
            <span class="px-3 py-1 rounded-full text-[10px] uppercase font-mono font-bold tracking-widest bg-[#f27d26]/10 border border-[#f27d26]/30 text-[#f27d26]">
              ${t(era.badgeKey)}
            </span>
            <span class="text-xs font-mono text-white/50">${era.yearDisplay}</span>
          </div>
          <h2 id="chronicle-title" class="text-2xl md:text-3xl font-serif font-bold text-white">${t(era.titleKey)}</h2>
          <p class="text-white/60 text-sm font-sans mt-1">${t(era.subtitleKey)}</p>
        </div>

        <div class="relative rounded-2xl overflow-hidden border border-white/10 shadow-2xl group">
          <img src="${era.imageSrc}" alt="${t(era.titleKey)}" class="w-full h-64 md:h-80 object-cover transform group-hover:scale-105 transition-transform duration-700" referrerPolicy="no-referrer" />
          <div class="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-80"></div>
        </div>

        <div>
          <h3 class="text-sm font-mono uppercase tracking-widest text-white/40 mb-2">${t('ui.chronicleLegacy')}</h3>
          <p class="text-white/80 leading-relaxed text-sm md:text-base font-light">${t(era.descriptionKey)}</p>
          <div class="mt-4 p-4 rounded-xl bg-white/[0.03] border border-white/10 text-xs md:text-sm text-white/90 italic font-serif">
            "${t(era.narrativeKey)}"
          </div>
        </div>

        <div>
          <h3 class="text-sm font-mono uppercase tracking-widest text-white/40 mb-3">${t('ui.historicalContext')}</h3>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${era.historicalFacts.map((fact) => `
              <div class="p-3.5 rounded-xl bg-white/[0.02] border border-white/5">
                <div class="text-[10px] uppercase tracking-wider text-white/40 font-mono">${t(fact.labelKey)}</div>
                <div class="text-sm font-medium text-white/90 mt-1">${t(fact.valueKey)}</div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Re-render everything that carries translated text after a language change:
   * the year rail (aria-labels), the active overlay, and the modal if open
   * (preserving its scroll position).
   */
  refreshLanguage() {
    this.renderYearNav();
    this.updateActiveSectionUI(this.activeEraIndex);
    if (this.isModalOpen) {
      const modal = this.elements.modal;
      const scrollTop = modal ? modal.scrollTop : 0;
      this.renderModalContent(this.eras[this.activeEraIndex]);
      if (modal) modal.scrollTop = scrollTop;
    }
  }

  closeModal() {
    if (this.elements.modal && this.isModalOpen) {
      this.dialogTween?.kill();
      this.elements.modal.close();
      this.elements.modal.classList.add('hidden');
      this.elements.modal.classList.remove('flex');
      document.body.style.overflow = this.previousOverflow;
      this.returnFocus?.focus({ preventScroll: true });
      this.returnFocus = null;
      this.isModalOpen = false;
      this.scrollEngine?.start?.();
    }
  }

  destroy() {
    this.eraTween?.kill();
    this.arrowTween?.kill();
    this.closeModal();
    if (this.elements.modalClose) {
      this.elements.modalClose.removeEventListener('click', this.eventHandlers.handleModalClose);
    }
    if (this.elements.modal) {
      this.elements.modal.removeEventListener('click', this.eventHandlers.handleOverlayClick);
    }
    if (this.elements.scrollArrowBtn) {
      this.elements.scrollArrowBtn.removeEventListener('click', this.eventHandlers.handleScrollArrowClick);
    }
    this.elements.chronicleBtn?.removeEventListener('click', this.eventHandlers.handleEraOverlayClick);
    if (this.elements.eraOverlayBtn) {
      this.elements.eraOverlayBtn.removeEventListener('click', this.eventHandlers.handleEraOverlayClick);
    }
    this.yearNavButtons.forEach(({ btn, onClick }) => {
      btn.removeEventListener('click', onClick);
    });
    this.yearNavButtons = [];

    window.removeEventListener('scroll', this.eventHandlers.handleScroll);
    this.elements.modal?.removeEventListener('keydown', this.eventHandlers.handleDialogKey);
    this.elements.modal?.removeEventListener('cancel', this.eventHandlers.handleCancel);
  }
}
