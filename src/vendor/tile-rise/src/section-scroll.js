// The next section enters at the bottom of the viewport and settles at the top.
export function sectionAtScroll(tops, viewportTop, height) {
  if (!tops.length) return { index: 0, next: 0, progress: 0 };
  let index = 0;
  while (index + 1 < tops.length && tops[index + 1] <= viewportTop) index++;
  const next = Math.min(index + 1, tops.length - 1);
  const progress = next === index || height <= 0 ? 0
    : Math.max(0, Math.min(1, (viewportTop + height - tops[next]) / height));
  return { index, next, progress };
}
