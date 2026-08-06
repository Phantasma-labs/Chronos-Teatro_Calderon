---
description: 'Coding guidelines and tech stack standards for the Chronos Teatro Calderón web project'
applyTo: '**/*'
---

# Chronos Teatro Calderón - Project Context & Coding Guidelines

## Overview
This repository contains the interactive web application for Chronos Teatro Calderón built with Vite, Vanilla JS, Tailwind CSS v4, GSAP, and Lenis.

## Tech Stack & Architecture
- **Language**: Vanilla JavaScript (ES Modules). Do not generate React, Vue, or TypeScript code.
- **Bundler**: Vite.
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite`).
  - *Important*: Tailwind v4 does **not** use `tailwind.config.js`. Define all custom colors, fonts, and theme extensions inside the main CSS file using `@theme` or CSS variables.
- **Animations**: GSAP (GreenSock).
  - Prefer GSAP timelines and plugins over complex CSS animations.
- **Scrolling**: Lenis (Smooth Scrolling).
  - Ensure GSAP ScrollTrigger instances are properly synchronized with Lenis scroll events.

## Coding Standards & Behavior
1. **Clean Modular JS**: Structure logic in clean ES modules inside the `src/` directory.
2. **DOM Manipulation**: Use standard web APIs (`document.querySelector`, `addEventListener`).
3. **Responsive & Performant**: Keep animations lightweight and mobile-optimized. Avoid heavy repaints.