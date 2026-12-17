import type { Env } from './env';
import { readContent } from './content';
import { error, json, SECURITY_HEADERS } from './http';

const FILE_KEY = /^[a-z0-9][a-z0-9._-]{0,80}$/;
const FILE_TYPES = new Set(['image/webp', 'image/png', 'image/jpeg', 'image/avif', 'application/pdf']);

async function content(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default;   // edge cache (absent in tests)
  const key = new Request(new URL('/api/content', req.url).toString());
  const hit = await cache?.match(key);
  if (hit) return hit;
  try {
    const res = json(await readContent(env.DB), 200, { 'Cache-Control': 'public, max-age=60, s-maxage=300' });
    if (cache) ctx.waitUntil(cache.put(key, res.clone()));
    return res;
  } catch (err) {
    console.error('content', err);
    return error(503, 'content unavailable');      // the site then falls back to content.json
  }
}

/** Uploaded files (photo, resume, images) from KV. Strict types; served sandboxed so nothing can execute. */
async function file(name: string, env: Env): Promise<Response> {
  if (!FILE_KEY.test(name)) return error(404, 'not found');
  const { value, metadata } = await env.FILES.getWithMetadata<{ type?: string }>(name, 'stream');
  const type = metadata?.type ?? '';
  if (!value || !FILE_TYPES.has(type)) return error(404, 'not found');
  return new Response(value, {
    headers: {
      ...SECURITY_HEADERS,
      'Content-Type': type,
      'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
      'Content-Disposition': type === 'application/pdf' ? `inline; filename="${name}"` : 'inline',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname;
    const read = req.method === 'GET' || req.method === 'HEAD';

    if (path.startsWith('/api/admin/')) {
      // Editor API arrives in Phase 4 behind passkey sessions. Until then, nothing here is writable.
      return error(401, 'unauthorized');
    }
    if (path === '/api/content') return read ? content(req, env, ctx) : error(405, 'method not allowed', { Allow: 'GET, HEAD' });
    if (path === '/api/health') return read ? json({ ok: true }, 200, { 'Cache-Control': 'no-store' }) : error(405, 'method not allowed', { Allow: 'GET, HEAD' });
    if (path.startsWith('/files/')) return read ? file(path.slice(7), env) : error(405, 'method not allowed', { Allow: 'GET, HEAD' });
    if (path.startsWith('/api/')) return error(404, 'not found');
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
