/**
 * FrameStripRenderer — scroll-scrubbed cinematic hero renderer.
 *
 * Replaces the 5-era image crossfade with a continuous, frame-accurate
 * sequence: global scroll progress maps directly to an exact frame index in a
 * build-time-extracted strip (`src/data/frame-sources.js`). Scrub response is
 * still a two-layer image-opacity crossfade — exactly like the legacy
 * `ImageRenderer` — so no video decoding ever happens in the browser.
 *
 * Frame direction: the source `combined.mp4` is chronological (1832 → Present),
 * while the story sections read reverse-chronological (Present → 1832). By
 * default `reverse: true` walks the strip backwards so the visuals match the
 * narrative exactly (scroll down = travel back in time), mirroring what the
 * old 5-image crossfade produced. Set `reverse: false` to scrunch forward.
 *
 * Exposes the same surface the ScrollEngine expects:
 *   - updateScrollState(globalProgress)
 *   - destroy()
 */

// Frames kept decoded ahead of the playhead to keep fast scrubbing seamless.
// Generously sized so fast wheel/touch scrubbing rarely hits an uncached frame
// (an uncached frame rendered mid-fade shows up as a flicker / black flash).
const PRELOAD_BACK = 12;
const PRELOAD_FRONT = 24;

// Presentation: the extracted frames are 4:3-ish (1242×936). We use 'contain'
// so the ENTIRE facade is always on screen regardless of viewport size/shape —
// the image scales responsively to fit 100% inside the hero without being
// cropped (object-fit 'cover' cut off the top/bottom of the frame). The hero's
// black background forms the letterbox bars when the viewport aspect differs.
const FRAME_OBJECT_FIT = 'contain';

// The video-derived frames read a touch darker than the legacy keyframe stills
// (especially the mid-scrub fire/transition scenes), so lift them subtly.
// Tunable — this filter applies to both crossfade layers.
const FRAME_FILTER = 'brightness(1.1) contrast(1.05) saturate(1.06)';

export class FrameStripRenderer {
  /**
   * @param {HTMLElement} containerElement parent for the two <img> layers
   * @param {{
   *   frameSources: string[],
   *   frameCount?: number,
   *   reverse?: boolean
   * }} options
   */
  constructor(containerElement, { frameSources = [], frameCount = 0, reverse = true } = {}) {
    this.container = containerElement;
    this.sources = frameSources;
    this.count = frameCount || frameSources.length;
    this.reverse = reverse;

    this.frontIndex = -1;
    this.backIndex = -1;
    this.currentLo = -1;
    this.preloading = new Set();
    // Preload stays off until the user's first scroll/touch (main.js wires
    // enablePreload) so page load doesn't pull the whole preload window.
    this.preloadingEnabled = false;

    if (!this.container) return;
    if (this.count < 1) {
      console.warn(
        'FrameStripRenderer: no frames available. Run `npm run extract-frames`.'
      );
      return;
    }

    this.front = document.createElement('img');
    this.back = document.createElement('img');

    [this.front, this.back].forEach((img) => {
      img.alt = '';
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      img.className = 'absolute inset-0 w-full h-full object-contain';
      img.style.position = 'absolute';
      img.style.top = '0';
      img.style.left = '0';
      img.style.width = '100%';
      img.style.height = '100%';
      img.style.objectFit = FRAME_OBJECT_FIT;
      img.loading = 'eager';
      img.fetchPriority = 'high';
      img.style.filter = FRAME_FILTER;
      img.style.opacity = '0';
      img.style.pointerEvents = 'none';
      img.style.willChange = 'opacity';
      this.container.appendChild(img);
    });

    // Paint frame 0 immediately, then keep the strip warm.
    this.updateScrollState(0, 0, 0);
  }

  /**
   * Map global scroll progress (0…1) to an exact frame strip position and
   * crossfade the two layers between `floor(pos)` and `floor(pos)+1`.
   *
   * @param {number} globalProgress    0…1 across the whole story
   */
  updateScrollState(globalProgress) {
    if (!this.container || this.count < 1) return;

    const last = this.count - 1;
    const p = Math.min(Math.max(typeof globalProgress === 'number' ? globalProgress : 0, 0), 1);
    // Story reads Present → 1832 while the frame strip is 1832 → Present,
    // so walk the strip in reverse unless explicitly disabled.
    const position = (this.reverse ? 1 - p : p) * last;
    const lo = Math.min(Math.max(Math.floor(position), 0), last);
    const hi = Math.min(lo + 1, last);
    const frac = position - lo;

    if (lo !== this.currentLo) {
      this.currentLo = lo;
      this.setSource(this.front, lo, 'frontIndex');
      this.setSource(this.back, hi, 'backIndex');
      if (this.preloadingEnabled) this.preloadAround(lo);
    }

    this.front.style.opacity = String(1 - frac);
    this.back.style.opacity = String(frac);
  }

  /**
   * Start warming the cache around the playhead. Called once, from main.js,
   * on the user's first scroll/touch.
   */
  enablePreload() {
    if (this.preloadingEnabled || !this.container || this.count < 1) return;
    this.preloadingEnabled = true;
    this.preloadAround(this.currentLo);
  }

  setSource(img, index, key) {
    if (this[key] === index) return;
    this[key] = index;
    const src = this.sources[index];
    if (!src) return;
    // Setting the same value is a no-op in browsers, but the guard above
    // keeps the bookkeeping explicit while scrubbing back and forth.
    img.src = src;
  }

  /**
   * Warm the browser cache for a small window of frames around the playhead
   * so mid-scroll src swaps decode from cache instead of popping in blank.
   */
  preloadAround(center) {
    const start = Math.max(0, center - PRELOAD_BACK);
    const end = Math.min(this.count - 1, center + PRELOAD_FRONT);

    for (let i = start; i <= end; i += 1) {
      if (this.preloading.has(i)) continue;
      this.preloading.add(i);
      const img = new Image();
      img.decoding = 'async';
      const done = () => this.preloading.delete(i);
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
      img.src = this.sources[i];
    }
  }

  destroy() {
    if (this.front && this.front.parentNode) this.front.parentNode.removeChild(this.front);
    if (this.back && this.back.parentNode) this.back.parentNode.removeChild(this.back);
    this.front = null;
    this.back = null;
    this.sources = [];
    this.count = 0;
    this.preloading.clear();
    this.container = null;
  }
}