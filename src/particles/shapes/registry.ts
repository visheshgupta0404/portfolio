import { type Ctx, type Shape, mulberry32 } from './core';
import { SAMPLE_COMMITS, bars, library, sphere, type LibraryName } from './library';

/**
 * Turns a shape spec from content ("radar", "text:HI", "image:/photo.webp", "github:commits")
 * into particles. Unknown specs fall back to a sphere so bad content can never break the page.
 */
export async function buildShape(spec: string, n: number, color: string, seed = 1, data?: { commits?: number[] }): Promise<Shape> {
  const ctx: Ctx = { n, color, rng: mulberry32(seed) };
  const [kind, ...rest] = spec.split(':');
  const arg = rest.join(':');
  try {
    if (kind === 'text') return (await import('./canvas')).textShape(ctx, arg.slice(0, 24) || '?');
    if (kind === 'image') return await (await import('./canvas')).imageShape(ctx, safeImage(arg));
    if (kind === 'github') return bars(ctx, data?.commits?.length ? data.commits : SAMPLE_COMMITS);
    if (kind in library) return library[kind as LibraryName](ctx);
  } catch (err) {
    console.warn(`[particles] shape "${spec}" failed, using sphere`, err);
  }
  return sphere(ctx);
}

/** Images may only come from this site or Supabase storage. */
function safeImage(url: string): string {
  if (url.startsWith('/') && !url.startsWith('//')) return url;
  const u = new URL(url);
  if (u.protocol === 'https:' && u.hostname.endsWith('.supabase.co')) return u.href;
  throw new Error('image host not allowed');
}
