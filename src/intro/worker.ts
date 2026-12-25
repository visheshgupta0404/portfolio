import { loadLight } from '../apt/light';
import { workerFont } from '../data/font';
import { Film, T_STILL, T_TYPING } from './film';
import light from './light.bin?url';
import type { FilmSetup, FromFilm, ToFilm } from './types';

/** Plays the opening film on its own thread, so it stays smooth while the page builds the apartment. */
const page = self as unknown as { postMessage(m: FromFilm): void; onmessage: ((e: MessageEvent<ToFilm>) => void) | null; requestAnimationFrame(f: (t: number) => void): number; close(): void };
let film: Film | null = null, setup: FilmSetup | null = null, canvases: [OffscreenCanvas, OffscreenCanvas] | null = null, t = 0, last = 0, started = 0, slow = 0, told = false, skip = false, typing = false, pace = 1, goal = 1;
// Fetched while the page still waits for its text.
const photo = fetch('/intro-me.webp').then((r) => { if (!r.ok) throw new Error(`photo ${r.status}`); return r.blob(); }).then((b) => createImageBitmap(b));
photo.catch(() => {}); const font = workerFont(1500), shine = loadLight(light).catch(() => null);
const say = (is: 'playing' | 'still' | 'failed') => page.postMessage({ is });
const fail = (e: unknown) => { console.info('intro: showing the still picture instead', e); film?.close(true); film = null; say('failed'); };

/** Says how long the keys can still be heard. */
const keys = () => { const ms = film ? film.typingMs - (t - T_TYPING) * 1000 : 0; if (ms > 0) page.postMessage({ is: 'typing', ms: ms / goal }); };

function frame(now: number) {
  if (!film) return;
  // While the rooms are still on their way to the graphics card, every other picture is enough: showing one costs as much as a room's wall.
  if (goal === 1 && last && now - last < 24 && t < T_STILL) { page.requestAnimationFrame(frame); return; }
  try {
    const ms = last ? now - last : 16; last = now; started ||= now;
    // A graphics card that cannot keep up goes straight to the picture.
    if (t > 0.4 && t < 4 && ms < 500) { slow = ms > 70 ? slow + 1 : Math.max(0, slow - 0.5); if (slow > 14) skip = true; }
    if (skip && t < T_STILL) t = T_STILL;
    if (t < T_STILL) {
      const ready = film.prepare(t >= 4.4 ? Infinity : 4); pace += (goal - pace) * Math.min(1, ms / 300);
      if (ready || t < 4.4) t += Math.min(ms, 50) / 1000 * pace;
    } else film.last();
    film.draw(t);
    if (now === started) say('playing');
    if (!typing && t >= T_TYPING && t < T_STILL) { typing = true; keys(); }
    if (t >= T_STILL) { if (!told) { told = true; say('still'); } return; }   // the picture stands: nothing more to draw
    page.requestAnimationFrame(frame);
  } catch (e) { fail(e); }
}

page.onmessage = async ({ data }) => {
  try {
    if (data.do === 'start') {
      await font; setup = { ...data.setup, photo: await photo, light: await shine }; canvases = [data.gl, data.cv];
      const mine = film = new Film(data.gl, data.cv, setup);
      await mine.ready(() => skip); if (film === mine) page.requestAnimationFrame(frame);
    } else if (data.do === 'layout' && setup && canvases && film) {   // the window changed: the title moved, so go to the picture as it is now
      film.close(true); setup = { ...setup, ...data.layout, short: true }; film = new Film(canvases[0], canvases[1], setup); film.prepare(Infinity); const over = told; t = T_STILL; last = 0; if (over) film.draw(t); else page.requestAnimationFrame(frame);
    } else if (data.do === 'skip') skip = true;
    else if (data.do === 'faster') { goal = 1.5; if (typing) keys(); }
    else if (data.do === 'end') { film?.close(true); film = null; page.close(); }
  } catch (e) { fail(e); }
};
