import { heroPreloads, readFrameMetadata } from './scripts/frame-metadata.mjs';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import path from 'node:path';

/**
 * Inline the emitted CSS into the built HTML and drop the stylesheet <link>.
 * The main stylesheet is small (~7 KiB gzip) — inlining removes a
 * render-blocking round trip from the critical path. Relative url() references
 * (e.g. the @font-face woff2 files) are rewritten to absolute /assets/ paths
 * so they still resolve from the inlined <style>.
 */
function inlineCss() {
  return {
    name: 'vite:inline-css',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const htmlFile = Object.values(bundle).find(
        (c) => c.type === 'asset' && c.fileName.endsWith('.html')
      );
      if (!htmlFile) return;

      const cssFiles = Object.values(bundle).filter(
        (c) => c.type === 'asset' && c.fileName.endsWith('.css')
      );
      if (!cssFiles.length) return;

      let html = htmlFile.source;
      for (const css of cssFiles) {
        const cssDir = css.fileName.includes('/')
          ? css.fileName.slice(0, css.fileName.lastIndexOf('/'))
          : '';
        let cssText = css.source;
        // Resolve relative url() references against the CSS file's directory.
        cssText = cssText.replace(/url\((['"]?)(\.\.?\/[^)'"]+)\1\)/g, (m, q, u) => {
          const abs = path.posix.normalize(path.posix.join('/', cssDir, u));
          return `url(${q}${abs}${q})`;
        });

        const escaped = css.fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const linkRe = new RegExp(
          `<link[^>]*rel="stylesheet"[^>]*href="[^"]*${escaped}"[^>]*>`
        );
        if (!linkRe.test(html)) {
          this.warn(`inlineCss: no <link> found for ${css.fileName}`);
          continue;
        }
        html = html.replace(linkRe, () => `<style>${cssText}</style>`);
        delete bundle[css.fileName];
      }
      htmlFile.source = html;
    }
  };
}

export default defineConfig({
  plugins: [
    tailwindcss(),
    {
      name: 'chronos:hero-preloads',
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          const metadata = readFrameMetadata(path.resolve('src/data/frame-sources.js'));
          return html.replace('<!-- hero-preloads -->', heroPreloads(metadata));
        }
      }
    },
    inlineCss()
  ],
  build: {
    assetsInlineLimit(file) {
      if (file.replaceAll('\\', '/').includes('/assets/images/frames/')) return false;
    }
  },
});
