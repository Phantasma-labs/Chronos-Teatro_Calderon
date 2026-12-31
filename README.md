# Chronos: Teatro Calderón

Chronos is an interactive scrollytelling experience that explores five historical eras of Teatro Fernando Calderón in Zacatecas, Mexico. The experience uses a **build-time-extracted frame strip** (still images derived from the source video, scanned against the scroll position) with two-layer opacity crossfades, GSAP-driven motion, and Lenis-powered smooth scrolling to present the theater’s story as a cinematic timeline.

## Features

- Immersive full-screen **frame-accurate scrubbing**: every scroll position maps to an exact frame index of the rendered cinematic sequence
- Build-time frame extraction — no video decoding in the browser while scrolling (the Apple / NYT scrollytelling pattern)
- Instant response: scrub response is a plain two-layer image-opacity crossfade
- Native wheel and two-finger scrolling with Lenis easing for year jumps
- Connected timeline with five selectable years, vertical in landscape and horizontal in portrait
- English and Spanish with saved language preference and keyboard-accessible chronicles
- Lightweight, modular vanilla JavaScript architecture
- Tailwind CSS v4 styling and Vite-based development workflow

## Tech Stack

- Vite
- Vanilla JavaScript (ES modules)
- Tailwind CSS v4
- GSAP
- Lenis
- ffmpeg / ffprobe (build-time frame extraction)

## Development

Use Node.js 24 or newer for the test runner. The verification workflow runs on pushes and pull requests.

```bash
npm ci
npm test
# No ffmpeg needed to build or deploy — the frame strip is committed to git.
# ffmpeg + ffprobe are only required to REGENERATE the strip from the source video.
# Ubuntu: sudo apt install ffmpeg
```

Start the development server at http://127.0.0.1:3000.

```bash
npm run dev
```

Build for production:

```bash
npm run build
```

## Deployment

Static site — deploy to **Cloudflare Pages** straight from the GitHub repo:

- Build command: `npm run build`
- Output directory: `dist`
- No framework preset or extra config; assets are root-relative, so no `base` is needed.

Keep `public/assets/404.html` inside the assets directory. Cloudflare Pages uses it
to return HTTP 404 for missing bundles, fonts and frames. Other paths retain the
site's normal fallback. On a Pages preview, check that `/assets/missing.js`
returns 404 and the module linked from the homepage returns 200 with a JavaScript
content type. Vite preview does not emulate Pages routing.

`public/_headers` requires browsers to revalidate JavaScript before reuse.
The assets error document has a separate no-store rule. Check the
`Cache-Control` header on the module and on a missing script in the preview.
Repeat on the custom domain after release because its zone can add cache
directives. Existing frames and fonts retain their caching policy.

`public/robots.txt` is copied into the output automatically. After the Pages domain
is live, uncomment the `Sitemap:` line there and add the canonical / `og:image` meta
tags to `index.html` (they're intentionally omitted until a real URL exists).

## The Frame-Extraction Pipeline

The hero visual is a **scrubbable strip of still frames** extracted from a source
video (1832 → Present, chronological) with ffmpeg:

1. `npm run extract-frames` runs `scripts/extract-frames.mjs`, which uses ffmpeg to
   sample frames into `src/assets/images/frames/`.
2. It regenerates `src/data/frame-sources.js` — a module of static image imports
   plus metadata (`FRAME_COUNT`, `FRAME_W/H`, step, source stats), exactly in the
   spirit of `src/data/eras.js`.
3. The app never touches video at runtime. `FrameStripRenderer`
   (`src/modules/frame-strip-renderer.js`) maps scroll progress → exact frame
   index and crossfades two `<img>` layers between adjacent frames, preloading a
   small window around the playhead.

The generated `frames/` and `src/data/frame-sources.js` are **committed to git**
(currently 122 frames @ `STEP=4`) so the app can be built and deployed with no
ffmpeg and no source video. When the source video is absent, the script verifies
all three committed tiers are complete and leaves them untouched. With a video, it stages and validates the new files before swapping them in. Previous outputs stay in the ignored `.frame-work/` directory for recovery. The source video
itself is **not** committed — restore it locally only when you need to
regenerate the strip (e.g. after changing the tuning or the source footage).

Tune the strip with env vars (then re-run `npm run extract-frames`):

```bash
# Only needed locally to regenerate the committed strip (requires source video + ffmpeg)
STEP=4 WIDTH=1242 QUALITY=80 FORMAT=webp npm run extract-frames
```

- `STEP` — keep every Nth source frame (video is 24 fps → 24/STEP fps strip)
- `WIDTH` — max output width (height follows aspect ratio)
- `MOBILE_QUALITY` — WebP quality for the 480px and 768px tiers (default 4). FFmpeg applies Lanczos scaling and mild luma sharpening before encoding. Compare the first frame and total strip bytes before changing it.
- `QUALITY` — desktop WebP quality or JPEG q-scale (2=best…31)
- `FORMAT` — `webp` (default) or `jpg`

> Direction note: the source video is chronological (1832 → Present), while the
> story sections read reverse-chronological (1993 → 1832). The renderer walks
> the strip backwards by default (`reverse: true`) so the visuals match the
> narrative — scroll down = travel back in time.

## Project Structure

- src/main.js — app bootstrap and lifecycle wiring
- src/modules/ — renderer, scroll, and UI modules
- src/modules/frame-strip-renderer.js — scroll→frame crossfade renderer
- src/data/eras.js — era content and metadata
- src/data/frame-sources.js — generated frame-strip sources (do not edit)
- scripts/extract-frames.mjs — build-time ffmpeg frame extraction (idempotent)
- src/index.css — Tailwind entry and theme definitions

## Checking the experience

- Check portrait and landscape in both languages. Keep the whole photograph visible and the year markers connected.
- Select each year from 1993 to 1832. The nearest marker becomes active while scrolling. The last 5% holds the 1832 image.
- Drag the orange slider vertically in landscape or horizontally in portrait. Check that wheel scrolling, keyboard arrows and year jumps keep it aligned with the timeline.
- Open the chronicle from the heading or the link. Tab stays in the dialog and Escape returns focus to the opener.
- With reduced motion enabled, navigation jumps directly and skips the entrance animations.
- When changing the grid, update `src/modules/frame-sizes.js` for the responsive preloads.

The standalone review in `review-chronos.html` and the compression samples in `.tmp-qtest/` are reference material outside the production site.
