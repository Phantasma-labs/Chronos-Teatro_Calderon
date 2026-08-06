---
name: codequality-performance
description: Performs code quality audits, performance reviews, memory leak checks, and Tailwind v4 compliance for the Chronos Teatro Calderón project. Trigger when asked to review, audit, optimize, or check JS modules, GSAP animations, Lenis scrolling, or bundle performance.
---

# Code Quality & Performance Audit Skill

## Overview
When this skill is invoked, perform a thorough code review tailored to the Chronos Teatro Calderón stack (Vite, Vanilla JS, Tailwind CSS v4, GSAP, and Lenis).

## Audit Checklist

### 1. Tailwind CSS v4 Compliance
- Verify that no `tailwind.config.js` file or v3 syntax is generated or referenced.
- Ensure theme customizations, custom utilities, and fonts are configured directly in the main CSS file using `@theme` directives or CSS variables.

### 2. GSAP & Animation Performance
- Check that GSAP timelines and animations use `gsap.context()` for clean scoping and memory management.
- Ensure `ScrollTrigger` instances are properly killed or updated during component teardown to prevent memory leaks.
- Verify that Lenis smooth scrolling is properly synchronized with GSAP (`ScrollTrigger.update`).
- Prefer GPU-accelerated transform properties (`x`, `y`, `scale`, `opacity`) over layout-triggering properties (`width`, `height`, `top`, `left`).

### 3. Vanilla JS & DOM Hygiene
- Ensure clean ES module import/export structures.
- Check that event listeners (`addEventListener`) have corresponding cleanup logic if elements are recreated.
- Confirm standard, efficient DOM selection methods (`document.querySelector`, `element.closest`).

### 4. Build & Bundle Optimization
- Identify dead code, unused imports, or redundant functions.
- Flag oversized assets or heavy logic that impacts Vite build performance.

## Output Format
Structure your response into three clear sections:
1. **Critical Fixes**: Bugs, memory leaks, or invalid syntax.
2. **Performance Improvements**: Optimization opportunities for animations, CSS, or JS bundle size.
3. **Refactored Code**: The complete, corrected code snippet ready to paste into the project.