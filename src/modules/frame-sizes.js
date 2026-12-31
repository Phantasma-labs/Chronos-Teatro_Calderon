// Mirror the .stage grid in index.css for both HTML preloads and <picture>.
// The image fits inside the center column or the portrait frame row.
export function frameSizes(aspect) {
  const landscape = 'calc(100vw - max(155px, 16vw) - max(88px, 10vw))';
  const portrait = 'min(75.36vw, 41dvh)';
  return `(orientation: landscape) min(${landscape}, ${(aspect * 100).toFixed(2)}dvh), ` +
    `min(100vw, calc(${portrait} * ${aspect.toFixed(5)}))`;
}
