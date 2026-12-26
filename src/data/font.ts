/** The site's lettering. Text drawn on a canvas can only use it once it has arrived, and nothing redraws such text later. */
export const TEXT = 'Inter, "Segoe UI", system-ui, sans-serif';
/** Names, headings and signs: Archivo, wide and bold. */
export const SIGN = '"Archivo Wide", Inter, "Segoe UI", system-ui, sans-serif';
/** Buttons, clocks and screens. */
export const MONO = '"JetBrains Mono", ui-monospace, Consolas, monospace';
/** Family, file and weights, as in src/fonts.css. */
export const FACES = [
  ['Inter', '/fonts/inter-5.3.2.woff2', '100 900'],
  ['Archivo Wide', '/fonts/archivo-wide-800.woff2', '100 900'],
  ['JetBrains Mono', '/fonts/jetbrains-mono-700.woff2', '100 900'],
] as const;
const late = (ms: number) => new Promise<void>((done) => { setTimeout(done, ms); });

/** Settles when the letters can be used, or after `ms` without them: a slow font must never hold up the page. */
export function fontReady(ms = 2500): Promise<unknown> {
  const fonts = (globalThis as { document?: { fonts?: FontFaceSet } }).document?.fonts;
  if (!fonts) return Promise.resolve();
  return Promise.race([Promise.all(FACES.map(([name]) => fonts.load(`800 16px "${name}"`, 'Aa').catch(() => {}))), late(ms)]);
}
/** The same for a worker, which has no page and so no style sheet. */
export async function workerFont(ms = 2500): Promise<void> {
  const fonts = (self as unknown as { fonts?: FontFaceSet }).fonts;
  if (!fonts || typeof FontFace === 'undefined') return;
  await Promise.race([Promise.all(FACES.map(([name, url, weight]) => new FontFace(name, `url(${url}) format('woff2')`, { weight }).load().then((f) => { fonts.add(f); }).catch(() => {}))), late(ms)]);
}

/** Sets the sign lettering at `size`, or smaller so that `text` fits into `room`: wide letters are never squeezed. Below `least` of that size it is written in Inter. */
export function signFont(g: { font: string; measureText(s: string): { width: number } }, text: string, size: number, room: number, style = '', least = 0.7): void {
  g.font = `${style}800 ${size}px ${SIGN}`; const wide = g.measureText(text).width; if (wide <= room) return;
  const fits = Math.floor((size * room) / wide);
  if (fits >= size * least) { g.font = `${style}800 ${fits}px ${SIGN}`; return; }
  g.font = `${style}800 ${size}px ${TEXT}`; const now = g.measureText(text).width; if (now > room) g.font = `${style}800 ${Math.floor((size * room) / now)}px ${TEXT}`;
}
