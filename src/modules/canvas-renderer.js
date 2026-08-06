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
    this.loadingImages = new Map();
    this.imagesReady = false;
    this.renderFrame = null;
    this.isRendering = false;
    this.initialized = false;
    this.lastRequestedIndex = -1;

    this.activeEraIndex = 0;
    this.progressInEra = 0;
    this.globalProgress = 0;
    this.mouse = { x: 0, y: 0, targetX: 0, targetY: 0 };

    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.resizeHandler = () => this.resize();
    this.visibilityHandler = () => {
      if (document.hidden) {
        this.stopLoop();
      } else {
        this.startLoop();
      }
    };

    this.init();
  }

  async init() {
    if (this.initialized) return;
    this.initialized = true;

    this.resize();
    window.addEventListener('resize', this.resizeHandler);
    document.addEventListener('visibilitychange', this.visibilityHandler);

    await this.ensureImagesReady(0);
    this.startLoop();
  }

  resize() {
    if (!this.canvas || !this.ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const parent = this.canvas.parentElement;
    this.width = parent && parent.clientWidth > 0 ? parent.clientWidth : window.innerWidth;
    this.height = parent && parent.clientHeight > 0 ? parent.clientHeight : window.innerHeight;

    this.canvas.width = this.width * dpr;
    this.canvas.height = this.height * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  loadImage(index) {
    if (this.loadedImages[index] !== undefined) {
      return Promise.resolve(this.loadedImages[index]);
    }

    if (this.loadingImages.has(index)) {
      return this.loadingImages.get(index);
    }

    const promise = new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.crossOrigin = 'anonymous';
      img.src = this.eras[index].imageSrc;
      img.onload = () => {
        this.loadedImages[index] = img;
        this.loadingImages.delete(index);
        this.imagesReady = this.activeEraIndex === index || this.imagesReady;
        resolve(img);
      };
      img.onerror = () => {
        this.loadedImages[index] = null;
        this.loadingImages.delete(index);
        resolve(null);
      };
    });

    this.loadingImages.set(index, promise);
    return promise;
  }

  async ensureImagesReady(index) {
    const targets = [index, Math.min(index + 1, this.eras.length - 1), Math.max(index - 1, 0)];
    const uniqueTargets = [...new Set(targets)];
    await Promise.all(uniqueTargets.map((targetIndex) => this.loadImage(targetIndex)));
    this.imagesReady = this.loadedImages[this.activeEraIndex] !== undefined && this.loadedImages[this.activeEraIndex] !== null;
  }

  updateScrollState(globalProgress, activeIndex, progressInEra) {
    this.globalProgress = globalProgress;
    this.activeEraIndex = Math.min(Math.max(activeIndex, 0), this.eras.length - 1);
    this.progressInEra = Math.min(Math.max(progressInEra, 0), 1);
    this.imagesReady = this.loadedImages[this.activeEraIndex] !== undefined && this.loadedImages[this.activeEraIndex] !== null;

    if (this.activeEraIndex !== this.lastRequestedIndex) {
      this.lastRequestedIndex = this.activeEraIndex;
      void this.ensureImagesReady(this.activeEraIndex);
    }
  }

  startLoop() {
    if (this.isRendering) return;

    this.isRendering = true;
    const render = () => {
      if (!this.isRendering) return;
      this.update();
      this.draw();
      this.renderFrame = requestAnimationFrame(render);
    };
    this.renderFrame = requestAnimationFrame(render);
  }

  stopLoop() {
    this.isRendering = false;
    if (this.renderFrame) {
      cancelAnimationFrame(this.renderFrame);
      this.renderFrame = null;
    }
  }

  update() {
  }

  draw() {
    if (!this.ctx) return;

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

    this.ctx.fillStyle = '#050505';
    this.ctx.fillRect(0, 0, this.width, this.height);

    this.ctx.save();

    if (currentImg) {
      this.drawImageCover(currentImg);
    }

    if (nextImg && nextImgIndex !== this.activeEraIndex && this.progressInEra > 0) {
      this.ctx.save();
      this.ctx.globalAlpha = this.progressInEra;
      this.drawImageCover(nextImg);
      this.ctx.restore();
    }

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

    const scale = Math.min(this.width / img.width, this.height / img.height);
    const renderW = img.width * scale;
    const renderH = img.height * scale;

    const offsetX = (this.width - renderW) / 2;
    const offsetY = (this.height - renderH) / 2;

    this.ctx.drawImage(img, offsetX, offsetY, renderW, renderH);
  }

  destroy() {
    this.stopLoop();
    window.removeEventListener('resize', this.resizeHandler);
    document.removeEventListener('visibilitychange', this.visibilityHandler);
    this.loadedImages = {};
    this.loadingImages.clear();
    this.ctx = null;
  }
}
