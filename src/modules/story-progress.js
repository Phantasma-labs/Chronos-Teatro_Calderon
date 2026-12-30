// Keep every marker at its original scroll position. Use the last fifth of
// the final interval as a still (5% of the full scroll with five eras).
export function storyProgress(scroll, count) {
  const intervals = count - 1;
  if (intervals <= 0) return { progress: 0, index: 0 };
  const start = (intervals - 1) / intervals;
  const progress = scroll <= start
    ? Math.max(0, scroll)
    : Math.min(1, start + (scroll - start) / 0.8);
  return { progress, index: Math.round(progress * intervals) };
}
