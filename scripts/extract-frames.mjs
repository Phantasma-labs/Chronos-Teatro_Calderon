/**
 * scripts/extract-frames.mjs
 * ---------------------------------------------------------------------------
 * Build-time frame-extraction pipeline for the Chronos scrollytelling hero.
 *
 * Extracts a scrubbable strip of still frames from the "combined" source video
 * with ffmpeg, then regenerates `src/data/frame-sources.js` — a module of
 * static ES imports, identical in spirit to how `src/data/eras.js` imports the
 * legacy era stills.
 *
 * Results:
 *   - Frame-accurate   — every scroll position maps to an exact frame index.
 *   - Instant response — scrubbing is just a two-layer image-opacity crossfade
 *                        (the same pattern the old 5-image system used).
 *   - No video decode  — the heavy lifting happens once here at build time;
 *                        the browser never decodes video while scrolling.
 *
 * Pipeline is idempotent: it skips re-extraction when the source video,
 * settings, and output frame count are unchanged vs. the recorded manifest.
 *
 * Tuning (optional env overrides, run via `npm run extract-frames`):
 *   STEP=2        keep every Nth source frame (video is 24 fps → ~12 fps strip)
 *   WIDTH=1242    max output width (height follows the source aspect ratio)
 *   QUALITY=5     jpeg q-scale (2=best … 31) or webp quality (1 … 100)
 *   FORMAT=jpg    'jpg' | 'webp'
 *   MOBILE_WIDTH=768  width of the downscaled mobile strip (served via
 *                     <picture>/srcset on small viewports; generated from the
 *                     desktop frames, so no source video is required)
 *   MOBILE_SMALL_WIDTH=480  width of the second, phone-tier mobile strip
 *                     (served via srcset as the smallest candidate; generated
 *                     from the desktop frames, no source video required)
 */
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------
const SOURCE_VIDEO = process.env.SOURCE_VIDEO
  || path.join(ROOT, 'src', 'assets', 'videos', 'combined.mp4');
const OUT_DIR = path.resolve(ROOT, 'src', 'assets', 'images', 'frames');
const OUT_MODULE = path.resolve(ROOT, 'src', 'data', 'frame-sources.js');
const MANIFEST = path.join(OUT_DIR, 'frame-manifest.json');

const STEP = clampInt(process.env.STEP, 2, 1, 24);
const WIDTH = clampInt(process.env.WIDTH, 1242, 320, 3840);
const QUALITY = clampInt(process.env.QUALITY, 5, 1, 100);
const FORMAT = (process.env.FORMAT || 'jpg').toLowerCase();
const EXT = FORMAT === 'jpeg' ? 'jpg' : FORMAT;

// Responsive mobile strips: downscaled copies of the desktop frames served via
// <picture>/srcset on small viewports (see FrameStripRenderer). Generated from
// the desktop frames with ffmpeg — no source video required. The MOBILE_WIDTH
// strip tops out at 768px because the mobile <picture> source only applies
// below the 768px breakpoint; MOBILE_SMALL_WIDTH is the phone-tier candidate.
const MOBILE_WIDTH = clampInt(process.env.MOBILE_WIDTH, 768, 320, 1920);
const MOBILE_DIR = path.join(OUT_DIR, 'mobile');
const MOBILE_MANIFEST = path.join(MOBILE_DIR, 'mobile-manifest.json');

const MOBILE_SMALL_WIDTH = clampInt(process.env.MOBILE_SMALL_WIDTH, 480, 320, 1920);
const MOBILE_SMALL_DIR = path.join(MOBILE_DIR, 'small');
const MOBILE_SMALL_MANIFEST = path.join(MOBILE_SMALL_DIR, 'mobile-manifest.json');

if (!['jpg', 'jpeg', 'webp'].includes(FORMAT)) {
  fail(`Unsupported FORMAT "${FORMAT}" (use 'jpg' or 'webp').`);
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
function clampInt(raw, fallback, min, max) {
  const n = parseInt(raw || '', 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(Math.max(n, min), max);
}

function fail(message) {
  console.error(`\n❌ extract-frames: ${message}\n`);
  process.exit(1);
}

function run(cmd, args) {
  const res = spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit' });
  if (res.error) fail(`Failed to spawn "${cmd}": ${res.error.message}`);
  if (res.status !== 0) {
    fail(`"${cmd} ${args.slice(0, 4).join(' ')}…" exited with status ${res.status}.`);
  }
  return true;
}

function probeStream(target) {
  const res = spawnSync(
    'ffprobe',
    ['-v', 'error', '-select_streams', 'v:0', '-show_entries',
      'stream=width,height,r_frame_rate,duration,nb_frames:format=duration',
      '-of', 'json', target],
    { cwd: ROOT, encoding: 'utf8' }
  );
  if (res.status !== 0) fail(`Could not probe "…${target.slice(-48)}" with ffprobe.`);
  const out = JSON.parse(res.stdout || '{}');
  const stream = out.streams ? out.streams[0] : null;
  if (!stream || !stream.width) fail(`No video stream found in "${path.relative(ROOT, target)}".`);
  const [num, den] = String(stream.r_frame_rate || '').split('/').map(Number);
  const fps = num && den ? num / den : 24;
  const duration = stream.duration
    ? parseFloat(stream.duration)
    : (out.format && out.format.duration ? parseFloat(out.format.duration) : 0);
  const frames = stream.nb_frames
    ? parseInt(stream.nb_frames, 10)
    : Math.ceil(duration * fps);
  return { width: stream.width, height: stream.height, fps, duration, frames };
}

function fingerprint(meta, sourceStat) {
  return {
    extractorVersion: 2,
    format: FORMAT,
    outputWidth: WIDTH,
    step: STEP,
    quality: QUALITY,
    sourceFrames: meta.frames,
    sourceFps: +meta.fps.toFixed(3),
    sourceDuration: +meta.duration.toFixed(3),
    sourceSize: sourceStat.size,
    sourceMtimeMs: Math.round(sourceStat.mtimeMs)
  };
}

function listFrames() {
  return readdirSync(OUT_DIR)
    .filter((file) => /^frame-\d{4}\.(?:jpg|jpeg|webp)$/.test(file))
    .sort();
}

/**
 * Detect the actual extension of the committed desktop frames (e.g. 'jpg' or
 * 'webp'). Falls back to the target EXT when no frames exist yet.
 */
function detectFrameExt() {
  const frames = listFrames();
  if (!frames.length) return EXT;
  const m = frames[0].match(/\.(jpg|jpeg|webp)$/);
  return m ? (m[1] === 'jpeg' ? 'jpg' : m[1]) : EXT;
}

/**
 * When the committed desktop strip is in a different format than the target
 * FORMAT (e.g. converting the committed JPEG strip to WebP), transcode it in
 * place with one ffmpeg pass and remove the old-format frames. Idempotent:
 * no-op when the formats already match.
 */
function ensureDesktopFormat() {
  const oldFrames = listFrames();
  if (!oldFrames.length) return;
  const current = detectFrameExt();
  if (current === EXT) return;

  if (spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status !== 0) {
    fail('"ffmpeg" is not installed / not on PATH — required to convert the frame strip format.');
  }

  const args = [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-i', path.join(OUT_DIR, `frame-%04d.${current}`),
    ...(FORMAT === 'webp'
      ? ['-c:v', 'libwebp', '-quality', String(QUALITY), '-compression_level', '4']
      : ['-q:v', String(QUALITY)]),
    path.join(OUT_DIR, `frame-%04d.${EXT}`)
  ];
  console.log(`   ⏳ converting desktop strip ${current} → ${EXT}…`);
  run('ffmpeg', args);

  const converted = listFrames().filter((f) => f.endsWith(`.${EXT}`));
  if (converted.length !== oldFrames.length) {
    fail(`Expected ${oldFrames.length} frames after format conversion but got ${converted.length}.`);
  }
  for (const file of oldFrames) rmSync(path.join(OUT_DIR, file), { force: true });
  // The extraction manifest records the old format's fingerprint; it is only
  // consulted when the source video is present, so drop it to avoid a stale
  // "up to date" skip on a future video-backed run.
  if (existsSync(MANIFEST)) rmSync(MANIFEST, { force: true });
}

function listMobileFrames(dir = MOBILE_DIR) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((file) => /^frame-\d{4}\.(?:jpg|jpeg|webp)$/.test(file))
    .sort();
}

function totalBytes() {
  return listFrames().reduce((sum, file) => sum + statSync(path.join(OUT_DIR, file)).size, 0);
}

/**
 * Downscale the desktop frame strip into a mobile strip directory (one ffmpeg
 * pass over the `frame-%04d` sequence). Idempotent: skips when the recorded
 * width + count + format match. Returns the first mobile frame's probe
 * metadata, or null when there are no desktop frames to downscale.
 *
 * @param {number} count    number of desktop frames to downscale
 * @param {string} width    target strip width in px
 * @param {string} dir      output directory for this strip
 * @param {string} manifest manifest file recording width/count/format
 * @param {string} [inputExt] extension of the desktop frames to read
 *                            (defaults to the target EXT)
 */
function generateMobileStrip({ count, width, dir, manifest, inputExt = EXT }) {
  if (count === 0) return null;

  let recorded = null;
  if (existsSync(manifest)) {
    try {
      recorded = JSON.parse(readFileSync(manifest, 'utf8'));
    } catch {
      recorded = null;
    }
  }
  const existing = listMobileFrames(dir);

  if (
    recorded
    && recorded.width === width
    && recorded.count === count
    && recorded.format === FORMAT
    && existing.length === count
  ) {
    console.log(`   ✓ mobile strip up to date (${existing.length} frames @ ${width}px) — skipping.`);
    return probeStream(path.join(dir, existing[0]));
  }

  if (spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status !== 0) {
    fail('"ffmpeg" is not installed / not on PATH — required to generate the mobile frame strip.');
  }

  mkdirSync(dir, { recursive: true });
  // Clear any stale frames (e.g. a previous format's strip) so the count
  // check below only sees the freshly generated ones.
  for (const file of listMobileFrames(dir)) rmSync(path.join(dir, file), { force: true });
  const args = [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-i', path.join(OUT_DIR, `frame-%04d.${inputExt}`),
    '-vf', `scale=${width}:-2`,
    // Match the desktop extraction's numbering (frame-0000.jpg first); the
    // image2 muxer otherwise starts at 1, shifting every index by one.
    '-start_number', '0',
    ...(FORMAT === 'webp'
      ? ['-c:v', 'libwebp', '-quality', String(QUALITY), '-compression_level', '4']
      : ['-q:v', String(QUALITY)]),
    path.join(dir, `frame-%04d.${EXT}`)
  ];

  console.log(`   ⏳ generating mobile strip (${width}px) with ffmpeg…`);
  run('ffmpeg', args);

  const outCount = listMobileFrames(dir).length;
  if (outCount !== count) {
    fail(`Expected ${count} mobile frames but got ${outCount}.`);
  }
  writeFileSync(manifest, `${JSON.stringify({ width, count: outCount, format: FORMAT }, null, 2)}\n`);

  const mobileMeta = probeStream(path.join(dir, listMobileFrames(dir)[0]));
  console.log(`   ✓ mobile strip: ${outCount} frames (${mobileMeta.width}×${mobileMeta.height})`);
  return mobileMeta;
}

// ---------------------------------------------------------------------------
// Generated module writer — mirrors how `src/data/eras.js` imports era stills
// ---------------------------------------------------------------------------
function writeModule({ meta, fp, expected, outputW, outputH, mobileW, mobileH, smallW, smallH }) {
  const lines = [];
  lines.push('// ============================================================================');
  lines.push('// AUTO-GENERATED by `scripts/extract-frames.mjs` — DO NOT EDIT.');
  lines.push('// Regenerate with `npm run extract-frames`.');
  lines.push('// ============================================================================');
  lines.push('');
  lines.push(`export const FRAME_COUNT = ${expected};`);
  lines.push(`export const FRAME_W = ${outputW};`);
  lines.push(`export const FRAME_H = ${outputH};`);
  lines.push(`export const FRAME_MOBILE_W = ${mobileW};`);
  lines.push(`export const FRAME_MOBILE_H = ${mobileH};`);
  lines.push(`export const FRAME_MOBILE_SMALL_W = ${smallW};`);
  lines.push(`export const FRAME_MOBILE_SMALL_H = ${smallH};`);
  lines.push(`export const FRAME_STEP = ${fp.step};`);
  lines.push(`export const FRAME_FORMAT = '${fp.format}';`);
  lines.push(`export const SOURCE_FILE = '${path.basename(SOURCE_VIDEO)}';`);
  lines.push(`export const SOURCE_FPS = ${fp.sourceFps};`);
  lines.push(`export const SOURCE_DURATION = ${fp.sourceDuration};`);
  lines.push(`export const SOURCE_FRAMES = ${fp.sourceFrames};`);
  lines.push('');
  const names = [];
  for (let i = 0; i < expected; i += 1) {
    const padded = String(i).padStart(4, '0');
    const id = `f${padded}`;
    lines.push(`import ${id} from '../assets/images/frames/frame-${padded}.${EXT}';`);
    names.push(id);
  }
  lines.push('');
  lines.push(`export const FRAME_SOURCES = [\n  ${names.join(',\n  ')}\n];`);
  lines.push('');
  const mobileNames = [];
  for (let i = 0; i < expected; i += 1) {
    const padded = String(i).padStart(4, '0');
    const id = `m${padded}`;
    lines.push(`import ${id} from '../assets/images/frames/mobile/frame-${padded}.${EXT}';`);
    mobileNames.push(id);
  }
  lines.push('');
  lines.push(`export const FRAME_SOURCES_MOBILE = [\n  ${mobileNames.join(',\n  ')}\n];`);
  lines.push('');
  const smallNames = [];
  for (let i = 0; i < expected; i += 1) {
    const padded = String(i).padStart(4, '0');
    const id = `s${padded}`;
    lines.push(`import ${id} from '../assets/images/frames/mobile/small/frame-${padded}.${EXT}';`);
    smallNames.push(id);
  }
  lines.push('');
  lines.push(`export const FRAME_SOURCES_MOBILE_SMALL = [\n  ${smallNames.join(',\n  ')}\n];`);
  lines.push('');
  writeFileSync(OUT_MODULE, `${lines.join('\n')}`);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
function readDeclaredModule() {
  if (!existsSync(OUT_MODULE)) return null;
  const src = readFileSync(OUT_MODULE, 'utf8');
  const grab = (name) => {
    const m = src.match(new RegExp(`export const ${name} = ([^;]+);`));
    return m ? m[1].trim() : null;
  };
  const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
  const str = (v) => (v === null || v === undefined ? null : String(v).replace(/^['"]+|['"]+$/g, ''));
  return {
    count: num(grab('FRAME_COUNT')),
    w: num(grab('FRAME_W')),
    h: num(grab('FRAME_H')),
    step: num(grab('FRAME_STEP')),
    format: str(grab('FRAME_FORMAT')),
    sourceFps: num(grab('SOURCE_FPS')),
    sourceDuration: num(grab('SOURCE_DURATION')),
    sourceFrames: num(grab('SOURCE_FRAMES'))
  };
}

function main() {
  console.log('\n🎞️  extract-frames — building scrubbable frame strip…');

  // When the source video is absent, the generated frame strip + module are
  // expected to be committed to git already (so deploys work without ffmpeg).
  // Verify they are present and complete, then ensure the mobile strip exists
  // and rewrite the module with both source lists.
  if (!existsSync(SOURCE_VIDEO)) {
    const existingCount = existsSync(OUT_DIR) ? listFrames().length : 0;
    const declared = readDeclaredModule();
    console.log(`   ⚠️  source video not found (${path.relative(ROOT, SOURCE_VIDEO)})`);
    console.log(`      using committed frame strip in ${path.relative(ROOT, OUT_DIR)}…`);
    if (declared && declared.count === existingCount) {
      console.log(`   ✓ committed frame strip complete (${existingCount} frames) — skipping extraction.`);
      // Transcode the committed strip to the target FORMAT when it differs
      // (e.g. converting the committed JPEG strip to WebP), then regenerate
      // the mobile strips from whatever format the desktop frames are in.
      ensureDesktopFormat();
      const inputExt = detectFrameExt();
      const mobileMeta = generateMobileStrip({ count: existingCount, width: MOBILE_WIDTH, dir: MOBILE_DIR, manifest: MOBILE_MANIFEST, inputExt });
      const smallMeta = generateMobileStrip({ count: existingCount, width: MOBILE_SMALL_WIDTH, dir: MOBILE_SMALL_DIR, manifest: MOBILE_SMALL_MANIFEST, inputExt });
      writeModule({
        meta: null,
        fp: {
          step: declared.step ?? STEP,
          format: FORMAT,
          sourceFps: declared.sourceFps ?? 0,
          sourceDuration: declared.sourceDuration ?? 0,
          sourceFrames: declared.sourceFrames ?? 0
        },
        expected: existingCount,
        outputW: declared.w ?? 0,
        outputH: declared.h ?? 0,
        mobileW: mobileMeta?.width ?? 0,
        mobileH: mobileMeta?.height ?? 0,
        smallW: smallMeta?.width ?? 0,
        smallH: smallMeta?.height ?? 0
      });
      console.log(`   ✓ ${path.relative(ROOT, OUT_MODULE)} up to date.\n`);
      return;
    }
    fail(
      `Incomplete frame strip: ${path.relative(ROOT, OUT_DIR)} has ${existingCount} frame(s) but ` +
      `${path.relative(ROOT, OUT_MODULE)} declares ${declared?.count ?? 'no'} FRAME_COUNT. ` +
      `Restore ${path.relative(ROOT, SOURCE_VIDEO)} and re-run this script to regenerate.`
    );
  }

  for (const bin of ['ffmpeg', 'ffprobe']) {
    if (spawnSync(bin, ['-version'], { stdio: 'ignore' }).status !== 0) {
      fail(`"${bin}" is not installed / not on PATH — required for build-time frame extraction.`);
    }
  }

  const meta = probeStream(SOURCE_VIDEO);
  const sourceStat = statSync(SOURCE_VIDEO);
  const expected = Math.ceil(meta.frames / STEP);
  const fp = fingerprint(meta, sourceStat);

  console.log(`   source : ${path.relative(ROOT, SOURCE_VIDEO)}`);
  console.log(`            ${meta.width}×${meta.height} @ ~${meta.fps}fps, ${meta.duration.toFixed(2)}s, ${meta.frames} source frames`);
  console.log(`   config : step=${STEP} width=${WIDTH} quality=${QUALITY} format=${FORMAT} → ${expected} frames`);

  let existing = null;
  if (existsSync(MANIFEST)) {
    try {
      existing = JSON.parse(readFileSync(MANIFEST, 'utf8'));
    } catch {
      existing = null;
    }
  }
  const existingCount = existsSync(OUT_DIR) ? listFrames().length : 0;

  if (
    existing
    && JSON.stringify(existing.fingerprint) === JSON.stringify(fp)
    && existingCount === expected
  ) {
    console.log(`   ✓ already up to date (${existingCount} frames) — skipping extraction.`);
    const mobileMeta = generateMobileStrip({ count: existingCount, width: MOBILE_WIDTH, dir: MOBILE_DIR, manifest: MOBILE_MANIFEST });
    const smallMeta = generateMobileStrip({ count: existingCount, width: MOBILE_SMALL_WIDTH, dir: MOBILE_SMALL_DIR, manifest: MOBILE_SMALL_MANIFEST });
    writeModule({
      meta,
      fp,
      expected,
      outputW: existing.outputW,
      outputH: existing.outputH,
      mobileW: mobileMeta?.width ?? 0,
      mobileH: mobileMeta?.height ?? 0,
      smallW: smallMeta?.width ?? 0,
      smallH: smallMeta?.height ?? 0
    });
    console.log(`   ✓ ${path.relative(ROOT, OUT_MODULE)} up to date.\n`);
    return;
  }

  if (existsSync(OUT_DIR)) rmSync(OUT_DIR, { recursive: true, force: true });
  mkdirSync(OUT_DIR, { recursive: true });

  const args = [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-i', SOURCE_VIDEO,
    '-map', '0:v:0', '-an',
    '-vf', `select=not(mod(n\\,${STEP})),scale=${WIDTH}:-2`,
    '-vsync', 'vfr',
    '-start_number', '0',
    ...(FORMAT === 'webp'
      ? ['-c:v', 'libwebp', '-quality', String(QUALITY), '-compression_level', '4']
      : ['-q:v', String(QUALITY)]),
    path.join(OUT_DIR, `frame-%04d.${EXT}`)
  ];

  console.log('   ⏳ extracting frames with ffmpeg…');
  run('ffmpeg', args);

  const outputCount = listFrames().length;
  if (outputCount !== expected) {
    fail(`Expected ${expected} frames but got ${outputCount} — check STEP vs. source frame count.`);
  }

  const outputMeta = probeStream(path.join(OUT_DIR, listFrames()[0]));
  const mobileMeta = generateMobileStrip({ count: outputCount, width: MOBILE_WIDTH, dir: MOBILE_DIR, manifest: MOBILE_MANIFEST });
  const smallMeta = generateMobileStrip({ count: outputCount, width: MOBILE_SMALL_WIDTH, dir: MOBILE_SMALL_DIR, manifest: MOBILE_SMALL_MANIFEST });
  const manifest = {
    fingerprint: fp,
    outputW: outputMeta.width,
    outputH: outputMeta.height,
    outputCount
  };
  writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);

  writeModule({
    meta,
    fp,
    expected,
    outputW: outputMeta.width,
    outputH: outputMeta.height,
    mobileW: mobileMeta?.width ?? 0,
    mobileH: mobileMeta?.height ?? 0,
    smallW: smallMeta?.width ?? 0,
    smallH: smallMeta?.height ?? 0
  });

  const total = totalBytes();
  const mib = (total / (1024 * 1024)).toFixed(2);
  const avg = Math.round(total / outputCount);
  console.log(`   ✓ extracted ${outputCount} frames (${outputMeta.width}×${outputMeta.height})`);
  console.log(`   ✓ total ${mib} MiB · avg ${avg}B/frame`);
  console.log(`   ✓ ${path.relative(ROOT, OUT_MODULE)} generated\n`);
}

main();