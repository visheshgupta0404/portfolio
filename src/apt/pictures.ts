import type { Texture } from 'three';
import type { Content } from '../data/types';
import { numberOf } from '../game/paint';
import type { RoomId } from './layout';

/** A phone, or a window as small as one. Its pictures have fewer points. */
export const phone = typeof matchMedia !== 'undefined' && (matchMedia('(pointer: coarse)').matches || innerWidth < 700);
export const detail = phone ? 1.25 : 2;

/** `room`: how many bytes may be on their way at a time. `part` of `of`: this painter's share of the pictures. */
export type ToPainter = { do: 'start'; content: Content; detail: number; room: number; part: number; of: number } | { do: 'used'; bytes: number } | { do: 'need'; list: number[] } | { do: 'next'; id: RoomId };
export type FromPainter = { n: number; w: number; h: number; data: ArrayBuffer } | { done: true } | { failed: string };

/** The page's side of the painters (painter.ts): keeps finished pictures until they are needed. */
export interface Pictures {
  start(content: Content): void;
  /** Is a painter still at it? */
  soon(t: Texture): boolean;
  /** The finished picture. Null: paint it here. */
  take(t: Texture): ImageData | null;
  /** This room is needed next. */
  next(id: RoomId): void;
  /** These are waited for now: before all others, however many are finished already. */
  need(list: Iterable<Texture>): void;
  /** How many pictures came from the painters, and how many they could not deliver. */
  readonly came: number; readonly missed: number;
}
function createPictures(): Pictures {
  let came = 0, missed = 0, begun = false; const got = new Map<number, ImageData>();
  const hands: { w: Worker | null; any: boolean; quiet: number; asked: number }[] = [];   // `quiet`: how long the page has been waiting for a word from this one
  const stop = (h: typeof hands[number], why: string) => { if (h.w) console.warn('pictures are painted on the page:', why); h.w?.terminate(); h.w = null; };
  const tell = (m: ToPainter, h?: typeof hands[number]) => (h ? [h] : hands).forEach((q) => q.w?.postMessage(m));
  if (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && typeof ImageData !== 'undefined') try {
    // Two painters where there are processors to spare: the film, the page and the graphics card need theirs at the same time.
    for (let i = (navigator.hardwareConcurrency || 2) >= 6 ? 2 : 1; i > 0; i--) {
      const w = new Worker(new URL('./painter.ts', import.meta.url), { type: 'module', name: 'painter' }), h = { w: w as Worker | null, any: false, quiet: 0, asked: 0 }; hands.push(h);
      w.onerror = (e) => { e.preventDefault(); stop(h, e.message || 'the painter did not start'); };
      w.onmessage = ({ data: m }: MessageEvent<FromPainter>) => {
        h.quiet = 0; h.any = true;
        if ('failed' in m) stop(h, m.failed); else if ('done' in m) h.w = null; else { got.set(m.n, new ImageData(new Uint8ClampedArray(m.data), m.w, m.h)); came++; }
      };
    }
  } catch { /* the page paints */ }
  return {
    get came() { return came; }, get missed() { return missed; },
    start(content) {
      begun = true; const room = (phone ? 32e6 : 96e6) / Math.max(1, hands.length);
      hands.forEach((h, part) => { tell({ do: 'start', content, detail, room, part, of: hands.length }, h); });
    },
    next(id) { tell({ do: 'next', id }); },
    need(list) {
      const all = [...list].map(numberOf).filter((n): n is number => n !== undefined && !got.has(n));
      hands.forEach((h, part) => { const mine = all.filter((n) => n % hands.length === part); if (mine.length) tell({ do: 'need', list: mine }, h); });
    },
    soon(t) {
      const n = numberOf(t); if (n === undefined || got.has(n) || !hands.length) return false;
      const h = hands[n % hands.length]; if (!h.w) return false;
      // Nothing for a long time: the painter hangs, or this device is too slow for so many at once. Only the time spent waiting here counts: while the
      // page itself is busy it cannot hear anything, and a painter with enough finished pictures rests until some of them are used.
      const now = performance.now(); h.quiet += Math.min(50, now - h.asked); h.asked = now;
      if (begun && h.quiet > (h.any ? 5000 : 10000)) { stop(h, 'nothing came for seconds'); return false; }
      return true;
    },
    take(t) {
      const n = numberOf(t); if (n === undefined) return null;
      const p = got.get(n), c = t.image as { width: number; height: number }; if (!p) { missed++; return null; }
      const h = hands[n % hands.length]; h.quiet = 0; got.delete(n); tell({ do: 'used', bytes: p.data.byteLength }, h);
      if (p.width === c.width && p.height === c.height) return p;
      missed++; got.clear(); hands.forEach((h) => stop(h, `picture ${n} is ${p.width}×${p.height}, not ${c.width}×${c.height}`)); return null;   // the threads no longer agree: trust none of it
    },
  };
}
/** The painters start with the first small script of the page, long before there is something to paint. */
export const pictures = createPictures();
