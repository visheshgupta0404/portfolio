import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FIRST, HOME, shown } from '../src/data/home';
import { startWorker } from './worker-setup';
// @ts-expect-error plain JavaScript: Cloudflare Pages runs this file as it is
import front from '../front/public/_worker.js';

let w: Awaited<ReturnType<typeof startWorker>>;
beforeAll(async () => { w = await startWorker(); }, 60_000);
afterAll(() => w.stop());
const post = (path: string, origin: string, from = origin) => w.call(path, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: from, 'X-PF': '1', 'CF-Connecting-IP': '10.44.0.1' }, body: '{}' }, origin);

describe('two addresses, one site', () => {
  it('search engines and shared links always get the short one', async () => {
    expect([shown(FIRST), shown(HOME), shown('https://example.test')]).toEqual([HOME, HOME, 'https://example.test']);
    for (const at of [FIRST, HOME]) {
      expect(await (await w.call('/robots.txt', {}, at)).text()).toContain(`Sitemap: ${HOME}/sitemap.xml`);
      const map = await (await w.call('/sitemap.xml', {}, at)).text(), page = await (await w.call('/resume', {}, at)).text();
      expect(map).toContain(`<loc>${HOME}/resume</loc>`); expect(page).toContain(`rel="canonical" href="${HOME}/resume"`);
      expect(map + page).not.toContain(FIRST);
    }
  });
  it('the short one has no sign-in and no editor; the first one still asks for it', async () => {
    for (const p of ['/api/auth/session', '/api/admin/data', '/api/admin/files']) expect((await w.call(p, {}, HOME)).status).toBe(404);
    for (const p of ['/api/auth/link', '/api/auth/password', '/api/auth/passkey/options', '/api/admin/link']) expect((await post(p, HOME)).status).toBe(404);
    expect((await w.call('/api/auth/session', {}, FIRST)).status).toBe(200);
    expect((await w.call('/api/admin/data', {}, FIRST)).status).toBe(401);
    expect((await w.call('/admin', {}, HOME)).status).not.toBe(302);
  });
  it('one address cannot post as the other', async () => {
    expect((await post('/api/event', HOME, FIRST)).status).toBe(403);
    expect((await post('/api/event', FIRST, HOME)).status).toBe(403);
    expect((await post('/api/event', HOME)).status).toBe(204);
  });
});

describe('the short address', () => {
  const seen: Request[] = [], env = { SITE: { fetch: (r: Request) => { seen.push(r); return new Response('site'); } } };
  it('passes a request on unchanged', async () => {
    const r = new Request(`${HOME}/api/contact?a=1`, { method: 'POST', body: 'x', headers: { Origin: HOME } });
    expect(await (await front.fetch(r, env)).text()).toBe('site'); expect(seen[0]).toBe(r);
  });
  it('sends the long publish addresses to the short one, and nowhere else', async () => {
    const r = await front.fetch(new Request('https://ab12.visheshgupta.pages.dev//evil.test/x?q=1'), env);
    expect(r.status).toBe(308); expect(new URL(r.headers.get('Location')).origin).toBe(HOME); expect(seen).toHaveLength(1);
  });
});
