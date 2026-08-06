# Chronos: Teatro Calderón

Chronos is an interactive scrollytelling experience that explores five historical eras of Teatro Fernando Calderón in Zacatecas, Mexico. The experience uses a canvas-based visual transition system, GSAP-driven motion, and Lenis-powered smooth scrolling to present the theater’s story as a cinematic timeline.

## Features

- Immersive full-screen canvas transitions between eras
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

## Development

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Build for production:

```bash
npm run build
```

## Project Structure

- src/main.js — app bootstrap and lifecycle wiring
- src/modules/ — canvas, scroll, and UI modules
- src/data/eras.js — era content and metadata
- src/index.css — Tailwind entry and theme definitions

## Notes

Recent updates focused on removing the audio subsystem, improving lifecycle cleanup to reduce memory-leak risk, refining image loading behavior, and aligning the project with Tailwind v4 and modern Vite conventions.
