/**
 * High-Performance 60fps HTML5 2D Canvas Engine
 * Pure visual crossfade morphing between historical era compositions.
 */

export class CanvasRenderer {
  constructor(canvasElement, erasData) {
    this.canvas = canvasElement;
    this.ctx = canvasElement.getContext('2d');
    this.eras = erasData;
    this.loadedImages = {};
    this.imagesReady = false;

    // State
    this.activeEraIndex = 0;
    this.progressInEra = 0; // 0 to 1 between current and next
    this.globalProgress = 0; // 0 to 1 overall scroll progress
    this.mouse = { x: 0, y: 0, targetX: 0, targetY: 0 };

    // Canvas size
    this.width = window.innerWidth;
    this.height = window.innerHeight;

    this.init();
  }

  async init() {
    this.resize();
    window.addEventListener('resize', () => this.resize());

    await this.loadAllImages();
    this.startLoop();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const parent = this.canvas.parentElement;
    this.width = parent && parent.clientWidth > 0 ? parent.clientWidth : window.innerWidth;
    this.height = parent && parent.clientHeight > 0 ? parent.clientHeight : window.innerHeight;

    this.canvas.width = this.width * dpr;
    this.canvas.height = this.height * dpr;
    this.ctx.scale(dpr, dpr);
  }

  loadAllImages() {
    return new Promise((resolve) => {
      let loadedCount = 0;
      const total = this.eras.length;

      this.eras.forEach((era, idx) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = era.imageSrc;
        img.onload = () => {
          this.loadedImages[idx] = img;
          loadedCount++;
          if (loadedCount === total) {
            this.imagesReady = true;
            resolve();
          }
        };
        img.onerror = () => {
          loadedCount++;
          if (loadedCount === total) {
            this.imagesReady = true;
            resolve();
          }
        };
      });
    });
  }

  updateScrollState(globalProgress, activeIndex, progressInEra) {
    this.globalProgress = globalProgress;
    this.activeEraIndex = Math.min(Math.max(activeIndex, 0), this.eras.length - 1);
    this.progressInEra = Math.min(Math.max(progressInEra, 0), 1);
  }

  startLoop() {
    const render = () => {
      this.update();
      this.draw();
      requestAnimationFrame(render);
    };
    requestAnimationFrame(render);
  }

  update() {
  }

  draw() {
    this.ctx.clearRect(0, 0, this.width, this.height);

    if (!this.imagesReady) {
      this.ctx.fillStyle = '#050505';
      this.ctx.fillRect(0, 0, this.width, this.height);
      this.ctx.fillStyle = '#f27d26';
      this.ctx.font = '16px "Cinzel", serif, sans-serif';
      this.ctx.textAlign = 'center';
      this.ctx.fillText('Loading Era Archives...', this.width / 2, this.height / 2);
      return;
    }

    const currentImg = this.loadedImages[this.activeEraIndex];
    const nextImgIndex = Math.min(this.activeEraIndex + 1, this.eras.length - 1);
    const nextImg = this.loadedImages[nextImgIndex];

    // Deep dark background
    this.ctx.fillStyle = '#050505';
    this.ctx.fillRect(0, 0, this.width, this.height);

    this.ctx.save();

    // Render current image layer
    if (currentImg) {
      this.drawImageCover(currentImg);
    }

    // Morph/Crossfade next image layer as user scrolls
    if (nextImg && nextImgIndex !== this.activeEraIndex && this.progressInEra > 0) {
      this.ctx.save();
      this.ctx.globalAlpha = this.progressInEra;
      this.drawImageCover(nextImg);
      this.ctx.restore();
    }

    // Subtle atmospheric dark vignette for contrast
    const grad = this.ctx.createRadialGradient(
      this.width / 2, this.height / 2, Math.min(this.width, this.height) * 0.4,
      this.width / 2, this.height / 2, Math.max(this.width, this.height) * 0.95
    );
    grad.addColorStop(0, 'rgba(5, 5, 5, 0.1)');
    grad.addColorStop(0.7, 'rgba(5, 5, 5, 0.45)');
    grad.addColorStop(1, 'rgba(5, 5, 5, 0.85)');
    this.ctx.fillStyle = grad;
    this.ctx.fillRect(-30, -30, this.width + 60, this.height + 60);

    this.ctx.restore();
  }

  drawImageCover(img) {
    if (!img || !img.width || !img.height) return;

    // Responsive fitting: scales image to fit maximum available width and height without cropping composition
    const scale = Math.min(this.width / img.width, this.height / img.height);
    const renderW = img.width * scale;
    const renderH = img.height * scale;

    const offsetX = (this.width - renderW) / 2;
    const offsetY = (this.height - renderH) / 2;

    this.ctx.drawImage(img, offsetX, offsetY, renderW, renderH);
  }
}
