/** The site's font. Text drawn on a canvas can only use it once it has arrived, and nothing redraws such text later. */
export const FONT_URL = '/fonts/inter-5.3.2.woff2';

/** Settles when Inter can be used, or after `ms` without it: a slow font must never hold up the page. */
export function fontReady(ms = 2500): Promise<unknown> {
  const fonts = (globalThis as { document?: { fonts?: FontFaceSet } }).document?.fonts;
  if (!fonts) return Promise.resolve();
  return Promise.race([fonts.load('800 16px Inter', 'Aa').catch(() => {}), new Promise((done) => setTimeout(done, ms))]);
}
/** The same for a worker, which has no page and so no style sheet. */
export async function workerFont(ms = 2500): Promise<void> {
  const fonts = (self as unknown as { fonts?: FontFaceSet }).fonts;
  if (!fonts || typeof FontFace === 'undefined') return;
  const face = new FontFace('Inter', `url(${FONT_URL}) format('woff2')`, { weight: '100 900' });
  await Promise.race([face.load().then((f) => { fonts.add(f); }).catch(() => {}), new Promise((done) => setTimeout(done, ms))]);
}
