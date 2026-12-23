/** The character's file is the largest one, so it is asked for as soon as the code has arrived (sooner, and it would slow the code down). */
let early: Promise<Response> | null = null;
const ask = (url: string) => fetch(url);
export const MODEL = '/models/me.bin';
export function fetchModel() { early ??= ask(MODEL); early.catch(() => { early = null; }); }
/** The file that is already on its way, or a fresh try. */
export function takeModel(url: string): Promise<Response> {
  const e = url === MODEL ? early : null; early = null;
  return e ? e.then((r) => (r.ok ? r : ask(url)), () => ask(url)) : ask(url);
}
