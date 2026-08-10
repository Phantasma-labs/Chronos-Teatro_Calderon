# Chronos: Teatro Calderón

Chronos is an interactive scrollytelling experience that explores five historical eras of Teatro Fernando Calderón in Zacatecas, Mexico. The experience uses a **build-time-extracted frame strip** (still images derived from the source video, scanned against the scroll position) with two-layer opacity crossfades, GSAP-driven motion, and Lenis-powered smooth scrolling to present the theater’s story as a cinematic timeline.

## Features

- Immersive full-screen **frame-accurate scrubbing**: every scroll position maps to an exact frame index of the rendered cinematic sequence
- Build-time frame extraction — no video decoding in the browser while scrolling (the Apple / NYT scrollytelling pattern)
- Instant response: scrub response is a plain two-layer image-opacity crossfade
- Scroll-driven storytelling with animated section reveals
- Responsive timeline UI and era navigation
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

Install dependencies:

```bash
npm install
# Requires ffmpeg + ffprobe on PATH (used by the build-time frame extraction).
# Ubuntu: sudo apt install ffmpeg
```

Start the development server:

```bash
npm run dev
```

Build for production:

```bash
npm run build
```

## The Frame-Extraction Pipeline

The hero visual is a **scrubbable strip of still frames** extracted from
`src/assets/videos/combined.mp4` (1832 → Present, chronological) at build time:

1. `npm run extract-frames` runs `scripts/extract-frames.mjs`, which uses ffmpeg to
   sample frames (default: every 2nd source frame @ 1242 px wide, JPEG) into
   `src/assets/images/frames/`.
2. It regenerates `src/data/frame-sources.js` — a module of static image imports
   plus metadata (`FRAME_COUNT`, `FRAME_W/H`, step, source stats), exactly in the
   spirit of `src/data/eras.js`.
3. The app never touches the video at runtime. `FrameStripRenderer`
   (`src/modules/frame-strip-renderer.js`) maps scroll progress → exact frame
   index and crossfades two `<img>` layers between adjacent frames, preloading a
   small window around the playhead.

The script is **idempotent** (it skips re-extraction while the source video and
settings are unchanged), and runs automatically before `vite dev`/`vite build`
via the `predev`/`prebuild` hooks. `frames/` and the generated module are gitignored.

Tune the strip with env vars (then re-run `npm run extract-frames`):

```bash
STEP=2 WIDTH=1242 QUALITY=5 FORMAT=jpg npm run extract-frames
```

- `STEP` — keep every Nth source frame (video is 24 fps → 12 fps strip)
- `WIDTH` — max output width (height follows aspect ratio)
- `QUALITY` — jpeg q-scale (2=best…31) or webp quality (1…100)
- `FORMAT` — `jpg` (default) or `webp`

> Direction note: the source video is chronological (1832 → Present), while the
> story sections read reverse-chronological (Present → 1832). The renderer walks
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

## Notes

Recent updates focused on replacing the video/canvas hero with a build-time
frame-strip scrubbing renderer, removing the audio subsystem, improving lifecycle
cleanup to reduce memory-leak risk, and aligning the project with Tailwind v4 and
modern Vite conventions.
