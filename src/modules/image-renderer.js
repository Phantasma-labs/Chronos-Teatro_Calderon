/**
 * Cross-fading image renderer for the hero canvas.
 * Exposes `updateScrollState(progress, activeIndex, progressInEra)`, `resize()` and `destroy()`.
 */
export class ImageRenderer {
  constructor(containerElement, erasData) {
    this.container = containerElement;
    this.eras = erasData || [];
    this.currentIndex = 0;

    if (!this.container) return;

    this.imgA = document.createElement('img');
    this.imgB = document.createElement('img');

    [this.imgA, this.imgB].forEach((img, i) => {
      img.alt = '';
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      img.className = 'absolute inset-0 w-full h-full object-contain';
      img.style.position = 'absolute';
      img.style.top = '0';
      img.style.left = '0';
      img.style.width = '100%';
      img.style.height = '100%';
      img.style.objectFit = 'contain';
      img.style.opacity = i === 0 ? '1' : '0';
      img.style.pointerEvents = 'none';
      img.style.willChange = 'opacity';
      this.container.appendChild(img);
    });

    this.front = this.imgA;
    this.back = this.imgB;

    this.preloadImages();
    this.setInitialSources();
  }

  updateScrollState(globalProgress, activeIndex, progressInEra) {
    if (!this.container) return;

    const idx = typeof activeIndex === 'number' ? activeIndex : 0;
    const nextIdx = Math.min(idx + 1, this.eras.length - 1);

    const currentSrc = (this.eras[idx] && this.eras[idx].imageSrc) || '';
    const nextSrc = (this.eras[nextIdx] && this.eras[nextIdx].imageSrc) || currentSrc;

    if (this.front.dataset.src !== currentSrc) {
      this.front.src = currentSrc;
      this.front.dataset.src = currentSrc;
    }
    if (this.back.dataset.src !== nextSrc) {
      this.back.src = nextSrc;
      this.back.dataset.src = nextSrc;
    }

    const t = typeof progressInEra === 'number' ? progressInEra : 0;
    this.front.style.opacity = String(1 - t);
    this.back.style.opacity = String(t);

    // swap when fully transitioned to avoid repeated src changes
    if (t >= 0.999) {
      // ensure front holds the currently visible image for next transition
      const temp = this.front;
      this.front = this.back;
      this.back = temp;
    }
  }

  resize() {
    // No-op: images are responsive via CSS styles above.
  }

  preloadImages() {
    this.eras.forEach((era) => {
      const img = new Image();
      img.src = era.imageSrc;
    });
  }

  setInitialSources() {
    if (this.eras.length > 0) {
      this.front.src = this.eras[0].imageSrc;
      this.front.dataset.src = this.eras[0].imageSrc;
    }
    if (this.eras.length > 1) {
      this.back.src = this.eras[1].imageSrc;
      this.back.dataset.src = this.eras[1].imageSrc;
    }
  }

  destroy() {
    if (this.imgA && this.imgA.parentNode) this.imgA.parentNode.removeChild(this.imgA);
    if (this.imgB && this.imgB.parentNode) this.imgB.parentNode.removeChild(this.imgB);
    this.imgA = null;
    this.imgB = null;
    this.front = null;
    this.back = null;
    this.container = null;
  }
}
