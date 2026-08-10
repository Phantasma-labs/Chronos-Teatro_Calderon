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

function totalBytes() {
  return listFrames().reduce((sum, file) => sum + statSync(path.join(OUT_DIR, file)).size, 0);
}

// ---------------------------------------------------------------------------
// Generated module writer — mirrors how `src/data/eras.js` imports era stills
// ---------------------------------------------------------------------------
function writeModule({ meta, fp, expected, outputW, outputH }) {
  const lines = [];
  lines.push('// ============================================================================');
  lines.push('// AUTO-GENERATED by `scripts/extract-frames.mjs` — DO NOT EDIT.');
  lines.push('// Regenerate with `npm run extract-frames` (also runs automatically before');
  lines.push('// `vite dev` / `vite build` via the predev / prebuild hooks).');
  lines.push('// ============================================================================');
  lines.push('');
  lines.push(`export const FRAME_COUNT = ${expected};`);
  lines.push(`export const FRAME_W = ${outputW};`);
  lines.push(`export const FRAME_H = ${outputH};`);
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
  writeFileSync(OUT_MODULE, `${lines.join('\n')}`);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
function readDeclaredFrameCount() {
  if (!existsSync(OUT_MODULE)) return null;
  const src = readFileSync(OUT_MODULE, 'utf8');
  const match = src.match(/export const FRAME_COUNT = (\d+);/);
  return match ? Number(match[1]) : null;
}

function main() {
  console.log('\n🎞️  extract-frames — building scrubbable frame strip…');

  // When the source video is absent, the generated frame strip + module are
  // expected to be committed to git already (so deploys work without ffmpeg).
  // Verify they are present and complete, then skip straight to the build.
  if (!existsSync(SOURCE_VIDEO)) {
    const existingCount = existsSync(OUT_DIR) ? listFrames().length : 0;
    const declared = readDeclaredFrameCount();
    console.log(`   ⚠️  source video not found (${path.relative(ROOT, SOURCE_VIDEO)})`);
    console.log(`      using committed frame strip in ${path.relative(ROOT, OUT_DIR)}…`);
    if (declared !== null && existingCount === declared) {
      console.log(`   ✓ committed frame strip complete (${existingCount} frames) — skipping extraction.\n`);
      return;
    }
    fail(
      `Incomplete frame strip: ${path.relative(ROOT, OUT_DIR)} has ${existingCount} frame(s) but ` +
      `${path.relative(ROOT, OUT_MODULE)} declares ${declared ?? 'no'} FRAME_COUNT. ` +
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
    writeModule({ meta, fp, expected, outputW: existing.outputW, outputH: existing.outputH });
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
  const manifest = {
    fingerprint: fp,
    outputW: outputMeta.width,
    outputH: outputMeta.height,
    outputCount
  };
  writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);

  writeModule({ meta, fp, expected, outputW: outputMeta.width, outputH: outputMeta.height });

  const total = totalBytes();
  const mib = (total / (1024 * 1024)).toFixed(2);
  const avg = Math.round(total / outputCount);
  console.log(`   ✓ extracted ${outputCount} frames (${outputMeta.width}×${outputMeta.height})`);
  console.log(`   ✓ total ${mib} MiB · avg ${avg}B/frame`);
  console.log(`   ✓ ${path.relative(ROOT, OUT_MODULE)} generated\n`);
}

main();