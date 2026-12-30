import { storyProgress } from '../src/modules/story-progress.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { runInNewContext } from 'node:vm';
import { heroPreloads, readFrameMetadata } from '../scripts/frame-metadata.mjs';

// Stand in for Vite's image URL imports without decoding 366 images in Node.
registerHooks({
  load(url, context, nextLoad) {
    if (/\.(webp|jpe?g)$/.test(url)) {
      return { shortCircuit: true, format: 'module', source: 'export default ' + JSON.stringify(url) };
    }
    return nextLoad(url, context);
  }
});
const { FrameStripRenderer } = await import('../src/modules/frame-strip-renderer.js');
const { FRAME_SOURCES, FRAME_SOURCES_MOBILE, FRAME_SOURCES_MOBILE_SMALL } =
  await import('../src/data/frame-sources.js');

const html = readFileSync('index.html', 'utf8');
const startup = html.match(/<script>([\s\S]*?)<\/script>/)[1];

for (const [saved, languages, expected] of [
  ['en', ['es-MX'], 'en'],
  ['es', ['en-US'], 'es'],
  [null, ['fr', 'es', 'en'], 'es'],
  ['invalid', ['fr'], 'en']
]) {
  test(`startup language with saved=${saved} and browser=${languages}`, () => {
    const page = {
      window: {},
      document: { documentElement: {}, querySelectorAll: () => [] },
      localStorage: { getItem: () => saved },
      navigator: { languages }
    };
    runInNewContext(startup, page);
    assert.equal(page.window.__chronosLang, expected);
    assert.equal(page.document.documentElement.lang, expected);
  });
}

test('preloads match the final frame of all three generated tiers', () => {
  const meta = readFrameMetadata('src/data/frame-sources.js');
  const links = heroPreloads(meta);
  for (const tier of [FRAME_SOURCES, FRAME_SOURCES_MOBILE, FRAME_SOURCES_MOBILE_SMALL]) {
    assert.equal(tier.length, meta.count);
    assert.ok(links.includes(tier.at(-1).slice(tier.at(-1).indexOf('/src/assets/'))));
  }
  assert.match(links, /media="\(width > 768px\)"/);
  assert.match(links, /media="\(max-width: 768px\)"/);
  assert.match(heroPreloads({ ...meta, count: 4, ext: 'jpg' }), /frame-0003\.jpg/);
});

function renderer() {
  const layer = () => ({ img: { style: {} }, source: {} });
  return Object.assign(Object.create(FrameStripRenderer.prototype), {
    preloading: new Map(), warmed: new Set(), queue: [], direction: -1,
    container: {}, count: 3, reverse: true, currentLo: -1,
    sources: ['first', 'middle', 'last'], mobileSources: [], smallMobileSources: [],
    front: layer(), back: layer()
  });
}

test('reversed scrub clamps endpoints and keeps the base opaque at mid-fade', () => {
  const strip = renderer();
  strip.updateScrollState(-1);
  assert.equal(strip.front.img.src, 'last');
  strip.updateScrollState(0.25);
  assert.equal(strip.front.img.src, 'middle');
  assert.equal(strip.back.img.src, 'last');
  assert.equal(strip.front.img.style.opacity, '1');
  assert.equal(strip.back.img.style.opacity, '0.5');
  strip.updateScrollState(2);
  assert.equal(strip.front.img.src, 'first');
});

test('English and Spanish have matching translation keys', () => {
  const keys = (value, prefix = '') => typeof value === 'string' ? [prefix]
    : Object.entries(value).flatMap(([key, child]) => keys(child, prefix + '.' + key)).sort();
  const locale = lang => JSON.parse(readFileSync('src/i18n/locales/' + lang + '.json', 'utf8'));
  assert.deepEqual(keys(locale('es')), keys(locale('en')));
});

test('preloads follow travel direction, bound concurrency and reuse tier-specific URLs', t => {
  const strip = renderer();
  const requests = [];
  const original = globalThis.Image;
  t.after(() => { globalThis.Image = original; });
  globalThis.Image = class {
    set src(url) { requests.push(url); }
  };
  const urls = Array.from({ length: 122 }, (_, i) => 'desktop-' + i);
  strip.selectStrip = () => urls;
  strip.preloadAround(60);
  assert.equal(requests[0], 'desktop-59');
  assert.equal(requests.length, 6);
  const complete = () => {
    while (strip.preloading.size) strip.preloading.values().next().value.onload({ type: 'load' });
  };
  complete();
  assert.equal(requests.length, 36);
  strip.preloadAround(60);
  assert.equal(requests.length, 36);
  strip.direction = 1;
  strip.selectStrip = () => urls.map(url => 'mobile-' + url);
  strip.preloadAround(60);
  assert.equal(requests[36], 'mobile-desktop-62');
  complete();
  strip.preloadAround(100);
  complete();
  assert.equal(strip.warmed.size, 72);
  strip.destroy();
  assert.equal(strip.warmed.size, 0);
});

test('image failure uses a known good frame, stops retrying and resumes on scrub', t => {
  const strip = renderer();
  const original = globalThis.document;
  t.after(() => { globalThis.document = original; });
  globalThis.document = { baseURI: 'https://example.org/' };
  strip.updateScrollState(0.5);
  const layer = strip.front;
  layer.img.removeAttribute = layer.source.removeAttribute = () => {};
  layer.img.currentSrc = 'https://example.org/middle';
  strip.lastGoodUrl = 'https://example.org/last';
  strip.recoverLayer(layer);
  assert.equal(layer.img.src, strip.lastGoodUrl);
  strip.recoverLayer(layer);
  strip.recoverLayer(layer);
  assert.equal(layer.img.style.visibility, 'hidden');
  strip.updateScrollState(1);
  assert.equal(layer.img.src, 'first');
  assert.equal(layer.img.style.visibility, '');
  strip.destroy();
  assert.equal(layer.img.onerror, null);
});

test('each marker keeps its exact frame and owns the nearest part of the story', () => {
  for (let index = 0; index < 5; index++) {
    const progress = index / 4;
    assert.deepEqual(storyProgress(progress, 5), { progress, index });
    assert.equal(storyProgress(progress - 0.01, 5).index, index);
    assert.equal(storyProgress(progress + 0.01, 5).index, index);
  }
});

test('the last image holds through the final 5% in either direction', () => {
  for (const scroll of [0.95, 0.97, 1, 0.96]) {
    assert.deepEqual(storyProgress(scroll, 5), { progress: 1, index: 4 });
  }
  assert.ok(storyProgress(0.94, 5).progress < 1);
  assert.deepEqual(storyProgress(0.5, 1), { progress: 0, index: 0 });
});
