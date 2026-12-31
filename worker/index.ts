import { HOME, shown } from '../src/data/home';
import type { Env } from './env';
import { readContent } from './content';
import { error, json, SECURITY_HEADERS } from './http';
import { authRoute } from './auth';
import { adminRoute } from './admin';
import { hasSession, sameOrigin } from './session';
import { githubStats } from './github';
import { contact } from './contact';
import { record, visitorTotal } from './stats';
import { readJson } from './auth';
import { allow, clientKey } from './session';
import { robots, seoPage, sitemap } from './seo';
import { backup, clientError, health } from './ops';
import { resumePage } from './resume';
import { isLost, lostPage } from './lost';

const FILE_KEY = /^[a-z0-9][a-z0-9._-]{0,80}$/;
const FILE_TYPES = new Set(['image/webp', 'image/png', 'image/jpeg', 'image/avif', 'application/pdf']);

async function content(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default;   // edge cache (absent in tests)
  const key = new Request(new URL('/api/content', shown(new URL(req.url).origin)).toString());   // one copy for both addresses
  const hit = await cache?.match(key);
  if (hit) return hit;
  try {
    const res = json({ ...(await readContent(env.DB)), contact: { turnstileSiteKey: env.TURNSTILE_SITE_KEY ?? '' } }, 200, { 'Cache-Control': 'public, max-age=60, s-maxage=300' });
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

    // Every state-changing request must come from this site's own pages.
    if (!read && path.startsWith('/api/')) {
      const blocked = sameOrigin(req);
      if (blocked) return blocked;
    }
    // The private editor lives at the first address only: the short one has no sign-in at all.
    if (url.origin === HOME && (path.startsWith('/api/auth/') || path.startsWith('/api/admin/'))) return error(404, 'not found');
    if (path.startsWith('/api/auth/')) return authRoute(req, env, path);
    if (path.startsWith('/api/admin/')) {
      if (!(await hasSession(req, env))) return error(401, 'unauthorized');
      return adminRoute(req, env, path);
    }
    // The private editor path (a Worker secret) just opens the sign-in box. It is not the security; the passkey is.
    if (env.EDITOR_PATH && env.EDITOR_PATH.length >= 8 && path === `/${env.EDITOR_PATH}`) {
      return new Response(null, { status: 303, headers: { Location: '/#editor', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', ...SECURITY_HEADERS } });
    }
    if (path === '/api/content') return read ? content(req, env, ctx) : error(405, 'method not allowed', { Allow: 'GET, HEAD' });
    if (path === '/api/github') {
      if (!read) return error(405, 'method not allowed', { Allow: 'GET, HEAD' });
      const p = await env.DB.prepare('SELECT github FROM profile WHERE id = 1').first<{ github: string }>();
      const stats = await githubStats(env, p?.github ?? '');
      return stats ? json(stats, 200, { 'Cache-Control': 'public, max-age=600' }) : error(503, 'github unavailable');
    }
    if (path === '/api/contact') return req.method === 'POST' ? contact(req, env, ctx) : error(405, 'method not allowed', { Allow: 'POST' });
    if (path === '/api/visitors') {
      if (!read) return error(405, 'method not allowed', { Allow: 'GET, HEAD' });
      if (!(await allow(env, `vis:${await clientKey(req, env)}`, 30, 60))) return error(429, 'slow down', { 'Retry-After': '60' });
      return json({ total: await visitorTotal(env) }, 200, { 'Cache-Control': 'public, max-age=300' });
    }
    if (path === '/api/event') {
      if (req.method !== 'POST') return error(405, 'method not allowed', { Allow: 'POST' });
      // Fire-and-forget counter: always 204, capped per visitor so it cannot be used to flood the database.
      const who = await clientKey(req, env);
      if (await allow(env, `event:${who}`, 120, 3600)) await record(req, env, await readJson(req, 512)).catch((e) => console.warn('event', e));
      return new Response(null, { status: 204 });
    }
    if (path === '/api/health') {
      if (!read) return error(405, 'method not allowed', { Allow: 'GET, HEAD' });
      const hlt = await health(env);
      return json(hlt, hlt.ok ? 200 : 503, { 'Cache-Control': 'no-store' });
    }
    if (path === '/api/error') return req.method === 'POST' ? clientError(req, env) : error(405, 'method not allowed', { Allow: 'POST' });
    if (path === '/resume' || path === '/resume/') {
      if (!read) return error(405, 'method not allowed', { Allow: 'GET, HEAD' });
      try { return await resumePage(req, env); } catch (e) { console.error('resume', e); return error(503, 'resume unavailable'); }
    }
    if (path === '/robots.txt') return robots(req);
    if (path === '/sitemap.xml') return sitemap(req, env);
    if (path.startsWith('/files/')) return read ? file(path.slice(7), env) : error(405, 'method not allowed', { Allow: 'GET, HEAD' });
    if (path.startsWith('/api/')) return error(404, 'not found');
    const page = await env.ASSETS.fetch(req);
    if (path.startsWith('/assets/')) {
      // Hashed build files never change, so cache them for a year, but only when they exist:
      // right after a deploy an edge can briefly miss a new file, and that 404 must never be kept.
      const out = new Response(page.body, page);
      out.headers.set('Cache-Control', page.ok ? 'public, max-age=31536000, immutable' : 'no-store');
      return out;
    }
    if (isLost(req, path, page.status)) return lostPage(req);
    return read && (path === '/' || path === '/index.html') ? seoPage(req, env, page) : page;
  },

  /** Weekly content backup (see "triggers" in wrangler.jsonc). */
  async scheduled(_ev: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(backup(env, 'weekly').then((k) => console.log('backup saved', k)));
  },
} satisfies ExportedHandler<Env>;
