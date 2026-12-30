import { readFileSync } from 'node:fs';

// Read only generated scalar exports. Node cannot import the image module directly.
export function readFrameMetadata(file) {
  const source = readFileSync(file, 'utf8');
  const number = (key) => {
    const value = Number(source.match(new RegExp('^export const ' + key + ' = (\\d+);', 'm'))?.[1]);
    if (!Number.isSafeInteger(value) || value < 1) throw new Error('Invalid ' + key);
    return value;
  };
  const format = source.match(/^export const FRAME_FORMAT = '(webp|jpe?g)';/m)?.[1];
  if (!format) throw new Error('Invalid FRAME_FORMAT');
  return {
    count: number('FRAME_COUNT'),
    width: number('FRAME_W'),
    height: number('FRAME_H'),
    mobile: number('FRAME_MOBILE_W'),
    small: number('FRAME_MOBILE_SMALL_W'),
    ext: format === 'jpeg' ? 'jpg' : format
  };
}

export function heroPreloads(metadata) {
  const { count, width, height, mobile, small, ext } = metadata;
  const name = 'frame-' + String(count - 1).padStart(4, '0') + '.' + ext;
  const base = '/src/assets/images/frames/';
  const aspect = width / height;
  const sizes = `(min-aspect-ratio: ${aspect.toFixed(3)}) ${Math.round(aspect * 100)}vh, 100vw`;
  const link = (media, dir, large, subdir, compact) => {
    const url = base + dir + name;
    return `<link rel="preload" as="image" href="${url}" media="${media}"
          imagesrcset="${url} ${large}w, ${base + subdir + name} ${compact}w"
          imagesizes="${sizes}" fetchpriority="high">`;
  };
  return [
    link('(width > 768px)', '', width, 'mobile/', mobile),
    link('(max-width: 768px)', 'mobile/', mobile, 'mobile/small/', small)
  ].join('\n    ');
}
