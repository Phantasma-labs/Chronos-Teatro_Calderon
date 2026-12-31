# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Chronos is a scrollytelling site (Vite, vanilla JS, Tailwind CSS v4, GSAP + Lenis) presenting five historical eras of Teatro Fernando Calderón in Zacatecas, Mexico. The hero visual is a **build-time-extracted strip of ~122 still frames** scrubbed against scroll position — no video decoding happens in the browser.

## Commands

```bash
npm run dev        # Vite at http://127.0.0.1:3000
npm test           # Node 24+ regression tests
npm run build      # Production build
npm run preview    # Preview production build
npm run extract-frames  # Verify committed frames or regenerate with FFmpeg and the source video
```

Deploy as a static site to **Cloudflare Pages** (build `npm run build`, output `dist`; `public/robots.txt` is copied in). Assets are root-relative — no `base` path.

Regenerate with the source video and `STEP=4 WIDTH=1242 QUALITY=80 FORMAT=webp npm run extract-frames`. Without the video the command only verifies committed tiers. `MOBILE_WIDTH=768` (default) and `MOBILE_SMALL_WIDTH=480` (default) control the two responsive mobile tiers. See `scripts/extract-frames.mjs` header. Extraction is manual only — there are no `predev`/`prebuild` hooks.

## Core architecture

1. **ScrollEngine** drives Lenis with the GSAP ticker. ScrollTrigger measures five 220vh sections. Compute navigation offsets with the trigger's start and end positions. The anchors are equally spaced from 0 to 1. The mapping in `src/modules/story-progress.js` selects the nearest marker and holds the last frame for the final 5% of travel.

2. **FrameStripRenderer** keeps an opaque base and blends the upper image over it. The reverse strip moves from the contemporary facade to 1832. Preloading follows motion, with up to 24 frames ahead and 12 behind. Keep `src/modules/frame-sizes.js` in sync with the grid in `src/index.css` so the HTML preloads and picture sources agree.

3. **UIController** updates the connected timeline, the era heading, and the native chronicle dialog. The year and title and the separate chronicle button open the same dialog. EN / ES stays visible in both orientations.

4. **Content** lives in `src/data/eras.js` and `src/i18n/locales/`. The five story years are 1993, 1914, 1897, 1889 and 1832. **Never edit the generated frame-sources.js by hand.**

## Frame-strip pipeline

`scripts/extract-frames.mjs` samples `src/assets/videos/combined.mp4` (source video intentionally not committed) with ffmpeg into `src/assets/images/frames/`, writes a `frame-manifest.json` fingerprint, and regenerates `frame-sources.js`. It is idempotent (skips when fingerprint + count match) and skips cleanly when the video is absent but the committed strip is complete. The frames/, manifest, and generated module are committed to git so builds/deploys need no ffmpeg.

## Coding standards (from .github/instructions/calderon.instructions.md)

- **Vanilla JavaScript ES modules only.** Do not introduce React, Vue, or TypeScript in `src/`.
- **Tailwind CSS v4**: no `tailwind.config.js` — theme tokens (fonts, brand colors like `--color-brand: #f27d26`) live in `src/index.css` under `@theme`.
- **GSAP over CSS animations**; animate only GPU-friendly properties (`x/y/scale/rotation/opacity`), never layout properties.
- **Lenis + ScrollTrigger must stay synchronized** (`lenis.on('scroll', ScrollTrigger.update)`, Lenis RAF on `gsap.ticker`).
- **Lifecycle cleanup is a first-class concern**: every class has `destroy()` — kill ScrollTriggers, remove gsap.ticker callbacks, remove event listeners, detach DOM nodes. `main.js` runs cleanup on non-persisted `pagehide` and refreshes the trigger after a cached restore. Match this pattern for any new module.
- `window.__chronosDebug` in `main.js` exposes the renderer/engine/UI for automated E2E checks — keep it alive.

## Working notes

- Design accent: orange `#f27d26` on near-black `#050505`; fonts Cinzel (serif), Plus Jakarta Sans, JetBrains Mono.
- Keep the whole facade visible with object-fit contain. Landscape uses a right-hand rail. Portrait uses a horizontal timeline below the photo.
- `prefers-reduced-motion: reduce` skips Lenis smoothing in `ScrollEngine` (native scroll + ScrollTrigger instead). Frame preloading stays off until the first scroll/touch/wheel (`FrameStripRenderer.enablePreload`), keeping first paint light.
