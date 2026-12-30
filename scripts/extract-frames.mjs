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
 *   STEP=4        keep every Nth source frame (video is 24 fps → ~6 fps strip)
 *   WIDTH=1242    max output width (height follows the source aspect ratio)
 *   QUALITY=80     jpeg q-scale (2=best … 31) or webp quality (1 … 100)
 *   FORMAT=webp    'jpg' | 'webp'
 *   MOBILE_QUALITY=4  independent WebP setting for both mobile tiers
 *   MOBILE_WIDTH=768  width of the downscaled mobile strip (served via
 *                     <picture>/srcset on small viewports; generated from the
 *                     desktop frames)
 *   MOBILE_SMALL_WIDTH=480  width of the second, phone-tier mobile strip
 *                     (served via srcset as the smallest candidate; generated
 *                     from the desktop frames)
 */
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  mkdtempSync,
  renameSync,
  statSync,
  writeFileSync
} from 'node:fs';
import { readFrameMetadata } from './frame-metadata.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------
const SOURCE_VIDEO = process.env.SOURCE_VIDEO
  || path.join(ROOT, 'src', 'assets', 'videos', 'combined.mp4');
const LIVE_DIR = path.resolve(ROOT, 'src', 'assets', 'images', 'frames');
const LIVE_MODULE = path.resolve(ROOT, 'src', 'data', 'frame-sources.js');
const MANIFEST = path.join(LIVE_DIR, 'frame-manifest.json');
let OUT_DIR = LIVE_DIR;
let OUT_MODULE = LIVE_MODULE;

const STEP = clampInt(process.env.STEP, 4, 1, 24);
const WIDTH = clampInt(process.env.WIDTH, 1242, 320, 3840);
const FORMAT = (process.env.FORMAT || 'webp').toLowerCase();
const QUALITY = FORMAT === 'webp'
  ? clampInt(process.env.QUALITY, 80, 1, 100)
  : clampInt(process.env.QUALITY, 5, 2, 31);
const EXT = FORMAT === 'jpeg' ? 'jpg' : FORMAT;

// Responsive mobile strips: downscaled copies of the desktop frames served via
// <picture>/srcset on small viewports (see FrameStripRenderer). Generated from
// the desktop frames with ffmpeg. The MOBILE_WIDTH
// strip tops out at 768px because the mobile <picture> source only applies
// below the 768px breakpoint; MOBILE_SMALL_WIDTH is the phone-tier candidate.
const MOBILE_QUALITY = FORMAT === 'webp' ? clampInt(process.env.MOBILE_QUALITY, 4, 1, 100) : QUALITY;
const MOBILE_WIDTH = clampInt(process.env.MOBILE_WIDTH, 768, 320, 1920);

const MOBILE_SMALL_WIDTH = clampInt(process.env.MOBILE_SMALL_WIDTH, 480, 320, 1920);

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
  throw new Error(message);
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
    extractorVersion: 4,
    mobileQuality: MOBILE_QUALITY,
    mobileWidth: MOBILE_WIDTH,
    smallWidth: MOBILE_SMALL_WIDTH,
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
    .filter((file) => /^frame-\d{4,}\.(?:jpg|jpeg|webp)$/.test(file))
    .sort();
}

function listMobileFrames(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((file) => /^frame-\d{4,}\.(?:jpg|jpeg|webp)$/.test(file))
    .sort();
}

function totalBytes() {
  return listFrames().reduce((sum, file) => sum + statSync(path.join(OUT_DIR, file)).size, 0);
}

function generateMobileStrip(count, width, dir) {
  // Restore edge contrast lost to resampling before WebP compression.
  const filter = FORMAT === 'webp'
    ? `scale=${width}:-2:flags=lanczos,unsharp=5:5:0.17:3:3:0`
    : `scale=${width}:-2`;
  const manifest = path.join(dir, 'mobile-manifest.json');
  mkdirSync(dir, { recursive: true });
  const args = [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-i', path.join(OUT_DIR, `frame-%04d.${EXT}`),
    '-vf', filter,
    // Match the desktop extraction's numbering (frame-0000.jpg first); the
    // image2 muxer otherwise starts at 1, shifting every index by one.
    '-start_number', '0',
    ...(FORMAT === 'webp'
      ? ['-c:v', 'libwebp', '-quality', String(MOBILE_QUALITY), '-compression_level', '6']
      : ['-q:v', String(QUALITY)]),
    path.join(dir, `frame-%04d.${EXT}`)
  ];

  console.log(`   ⏳ generating mobile strip (${width}px) with ffmpeg…`);
  run('ffmpeg', args);

  const outCount = listMobileFrames(dir).length;
  if (outCount !== count) {
    fail(`Expected ${count} mobile frames but got ${outCount}.`);
  }
  writeFileSync(manifest, `${JSON.stringify({ width, count: outCount, format: FORMAT, quality: MOBILE_QUALITY, filter }, null, 2)}\n`);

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
  lines.push(`export const SOURCE_FILE = ${JSON.stringify(path.basename(SOURCE_VIDEO))};`);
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
function validateStrip(dir, count, ext) {
  if (!Number.isSafeInteger(count) || count < 1) fail('Invalid frame count.');
  for (const tier of ['', 'mobile', 'mobile/small']) {
    const folder = path.join(dir, tier);
    const names = listMobileFrames(folder);
    if (names.length !== count) fail('Incomplete frame strip in ' + folder);
    names.forEach((name, index) => {
      const expected = 'frame-' + String(index).padStart(4, '0') + '.' + ext;
      if (name !== expected || !statSync(path.join(folder, name)).size) {
        fail('Missing or empty frame: ' + path.join(folder, expected));
      }
    });
  }
}

// Keep the previous pair for recovery. Roll back completed moves on failure.
function publish(work) {
  const moves = [
    [LIVE_DIR, path.join(work, 'previous-frames')],
    [LIVE_MODULE, path.join(work, 'previous-sources.js')],
    [OUT_DIR, LIVE_DIR],
    [OUT_MODULE, LIVE_MODULE]
  ];
  const completed = [];
  try {
    for (const [from, to] of moves) {
      if ((from === LIVE_DIR || from === LIVE_MODULE) && !existsSync(from)) continue;
      renameSync(from, to);
      completed.push([from, to]);
    }
  } catch (error) {
    for (const [from, to] of completed.reverse()) renameSync(to, from);
    throw error;
  }
}

function main() {
  if (!existsSync(SOURCE_VIDEO)) {
    if (process.env.SOURCE_VIDEO) fail('Explicit source video does not exist.');
    const metadata = readFrameMetadata(LIVE_MODULE);
    validateStrip(LIVE_DIR, metadata.count, metadata.ext);
    console.log('Verified all three committed tiers. No source video, no changes.');
    return;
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
  if (existing && JSON.stringify(existing.fingerprint) === JSON.stringify(fp)
      && existsSync(LIVE_MODULE)) {
    validateStrip(LIVE_DIR, expected, EXT);
    console.log('Verified existing frames. No changes.');
    return;
  }

  const parent = path.join(ROOT, '.frame-work');
  mkdirSync(parent, { recursive: true });
  mkdirSync(path.dirname(LIVE_MODULE), { recursive: true });
  mkdirSync(path.dirname(LIVE_DIR), { recursive: true });
  const work = mkdtempSync(path.join(parent, 'run-'));
  OUT_DIR = path.join(work, 'frames');
  OUT_MODULE = path.join(work, 'frame-sources.js');
  const mobileDir = path.join(OUT_DIR, 'mobile');
  mkdirSync(OUT_DIR, { recursive: true });

  const args = [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-i', SOURCE_VIDEO,
    '-map', '0:v:0', '-an',
    '-vf', `select=not(mod(n\\,${STEP})),scale=${WIDTH}:-2`,
    '-fps_mode', 'vfr',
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
  const mobileMeta = generateMobileStrip(outputCount, MOBILE_WIDTH, mobileDir);
  const smallMeta = generateMobileStrip(outputCount, MOBILE_SMALL_WIDTH, path.join(mobileDir, 'small'));
  const manifest = {
    fingerprint: fp,
    outputW: outputMeta.width,
    outputH: outputMeta.height,
    outputCount
  };
  writeFileSync(path.join(OUT_DIR, 'frame-manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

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

  validateStrip(OUT_DIR, expected, EXT);
  const generated = readFrameMetadata(OUT_MODULE);
  if (generated.count !== expected || generated.ext !== EXT) fail('Invalid module.');
  const total = totalBytes();
  publish(work);
  console.log('Previous output retained in ' + work);
  const mib = (total / (1024 * 1024)).toFixed(2);
  const avg = Math.round(total / outputCount);
  console.log(`   ✓ extracted ${outputCount} frames (${outputMeta.width}×${outputMeta.height})`);
  console.log(`   ✓ total ${mib} MiB · avg ${avg}B/frame`);
  console.log(`   ✓ ${path.relative(ROOT, LIVE_MODULE)} generated\n`);
}

try {
  main();
} catch (error) {
  console.error('extract-frames:', error.message);
  process.exitCode = 1;
}