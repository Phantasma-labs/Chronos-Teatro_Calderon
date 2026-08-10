/**
 * Single continuous video hero renderer.
 * Scroll progress is mapped directly to the video playback position.
 */
import combinedVideoSrc from '../assets/videos/combined.mp4';

export class VideoRenderer {
  constructor(videoElement, erasData, onTimeUpdate) {
    this.video = videoElement;
    this.eras = erasData;
    this.onTimeUpdate = typeof onTimeUpdate === 'function' ? onTimeUpdate : null;
    this.duration = 1;
    this.ready = false;
    this.pendingTime = null;
    this.nextSeekTime = null;
    this.scheduledFrame = null;
    this.eventHandlers = {
      loadedmetadata: this.handleLoadedMetadata.bind(this),
      canplay: this.handleCanPlay.bind(this),
      error: this.handleError.bind(this)
    };

    this.init();
  }

  init() {
    if (!this.video) return;

    this.video.muted = true;
    this.video.playsInline = true;
    this.video.setAttribute('playsinline', '');
    this.video.setAttribute('webkit-playsinline', '');
    this.video.preload = 'auto';
    this.video.loop = false;
    this.video.setAttribute('aria-hidden', 'true');
    this.video.style.objectFit = 'contain';
    this.video.style.backgroundColor = '#000';
    this.video.style.width = '100%';
    this.video.style.height = '100%';
    this.video.style.minWidth = '100%';
    this.video.style.minHeight = '100%';
    this.video.style.pointerEvents = 'none';

    this.video.src = combinedVideoSrc;

    this.video.addEventListener('loadedmetadata', this.eventHandlers.loadedmetadata);
    this.video.addEventListener('canplay', this.eventHandlers.canplay);
    this.video.addEventListener('error', this.eventHandlers.error);

    this.video.load();
  }

  handleLoadedMetadata() {
    this.duration = this.video.duration || 1;
    this.ready = true;
    if (this.pendingTime !== null) {
      this.scheduleSeek(this.pendingTime);
      this.pendingTime = null;
    } else {
      this.scheduleSeek(0);
    }
    this.video.pause();
  }

  handleCanPlay() {
    this.video.pause();
  }

  handleError(event) {
    console.error('VideoRenderer failed to load combined video', event);
  }

  scheduleSeek(time) {
    this.nextSeekTime = time;
    if (this.scheduledFrame !== null) return;

    this.scheduledFrame = requestAnimationFrame(() => {
      this.scheduledFrame = null;
      if (this.nextSeekTime === null || !this.video) return;
      this.applySeek(this.nextSeekTime);
      this.nextSeekTime = null;
    });
  }

  applySeek(time) {
    if (!this.video || !this.ready) return;

    const clampedTime = Math.min(Math.max(time, 0), this.duration);
    if (Math.abs(this.video.currentTime - clampedTime) <= 0.04) return;

    if (typeof this.video.fastSeek === 'function') {
      this.video.fastSeek(clampedTime);
    } else {
      this.video.currentTime = clampedTime;
    }
    // Notify listener about normalized progress
    if (this.onTimeUpdate && this.duration > 0) {
      try {
        const normalized = Math.min(Math.max(clampedTime / this.duration, 0), 1);
        this.onTimeUpdate(normalized);
      } catch (e) {
        // swallow callback errors
      }
    }
  }

  setVideoTime(time) {
    if (!this.video) return;
    if (!this.ready) {
      this.pendingTime = time;
      return;
    }

    this.scheduleSeek(time);
  }

  updateScrollState(globalProgress, activeIndex, progressInEra) {
    if (!this.video) return;
    const targetTime = Math.min(Math.max(globalProgress, 0), 1) * this.duration;
    this.setVideoTime(targetTime);
  }

  resize() {
    // No-op. Video fill is handled by CSS.
  }

  destroy() {
    if (!this.video) return;
    this.video.pause();
    this.video.removeEventListener('loadedmetadata', this.eventHandlers.loadedmetadata);
    this.video.removeEventListener('canplay', this.eventHandlers.canplay);
    this.video.removeEventListener('error', this.eventHandlers.error);
    if (this.scheduledFrame !== null) {
      cancelAnimationFrame(this.scheduledFrame);
      this.scheduledFrame = null;
    }
    this.video.src = '';
    this.video.load();
    this.video = null;
  }
}
