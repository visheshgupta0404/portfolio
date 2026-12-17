/** Maps a scroll position to "between scene a and scene b, at progress p". */
export interface Pair { a: number; b: number; p: number }

/** Scroll value at which each scene is centred in the viewport. */
export function sceneCenters(els: HTMLElement[]): number[] {
  const max = document.documentElement.scrollHeight - innerHeight;
  return els.map((el) => {
    const top = el.getBoundingClientRect().top + scrollY;
    return Math.min(max, Math.max(0, top + el.offsetHeight / 2 - innerHeight / 2));
  });
}

/**
 * Hold zone: the first and last 15% of the distance between two centres keep the shape fully
 * formed, so a shape is "readable" while its section is on screen.
 */
export function locate(scroll: number, centers: number[]): Pair {
  let k = 0;
  for (let i = 0; i < centers.length; i++) if (scroll >= centers[i]) k = i;
  if (k >= centers.length - 1) return { a: k, b: k, p: 0 };
  const t = (scroll - centers[k]) / Math.max(1, centers[k + 1] - centers[k]);
  return { a: k, b: k + 1, p: Math.min(1, Math.max(0, (t - 0.15) / 0.7)) };
}
