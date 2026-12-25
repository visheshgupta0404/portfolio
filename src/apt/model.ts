import url from './models/me.bin?url';
import { unpack, type Model } from './unpack';

/** The character's file is the largest one, so it is asked for as soon as the code has arrived (sooner, and it would slow the code down). */
const here = async (): Promise<Model> => { const r = await fetch(url, { priority: 'low' }); if (!r.ok) throw new Error(`avatar ${r.status}`); return unpack(await r.arrayBuffer()); };
const there = () => new Promise<Model>((done, fail) => {
  const w = new Worker(new URL('./host.ts', import.meta.url), { type: 'module', name: 'host' });
  w.onmessage = ({ data }: MessageEvent<Model | { failed: string }>) => { w.terminate(); if ('failed' in data) fail(new Error(data.failed)); else done(data); };
  w.onerror = (e) => { e.preventDefault(); w.terminate(); fail(new Error(e.message || 'no second thread')); };
  w.postMessage(new URL(url, location.href).href);
});
const ask = () => (typeof Worker === 'undefined' ? here() : there().catch(here));
let early: Promise<Model> | null = null;
export function fetchModel() { early ??= ask(); early.catch(() => { early = null; }); }
/** The one that is already on its way, or a fresh try. */
export function takeModel(): Promise<Model> { const e = early; early = null; return e ? e.catch(ask) : ask(); }
