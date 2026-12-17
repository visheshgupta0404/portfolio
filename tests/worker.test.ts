import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getPlatformProxy } from 'wrangler';
import worker from '../worker/index';
import type { Env } from '../worker/env';

/** Runs the real Worker against a throwaway local D1 + KV (no network, no Cloudflare account). */
let proxy: Awaited<ReturnType<typeof getPlatformProxy<Env>>>;
let env: Env;
const dir = mkdtempSync(join(tmpdir(), 'pf-d1-'));

const statements = (file: string) =>
  readFileSync(file, 'utf8')
    .split('\n').filter((l) => !l.trim().startsWith('--')).join('\n')
    .split(/;\s*\n/).map((s) => s.trim().replace(/;$/, '')).filter(Boolean);

const call = (path: string, init?: RequestInit) =>
  worker.fetch(new Request(`https://example.test${path}`, init) as never, env, proxy.ctx as never);

beforeAll(async () => {
  proxy = await getPlatformProxy<Env>({ configPath: 'wrangler.jsonc', persist: { path: dir }, remoteBindings: false });
  env = { ...proxy.env, ASSETS: { fetch: async () => new Response('static') } as unknown as Fetcher };
  const db = env.DB;
  await db.batch(statements('migrations/0001_schema.sql').map((s) => db.prepare(s)));
  await db.batch(statements('scripts/seed.sql').map((s) => db.prepare(s)));
}, 60_000);

afterAll(async () => {
  await proxy?.dispose();
  rmSync(dir, { recursive: true, force: true });
});

describe('public content API', () => {
  it('returns visible content with security headers', async () => {
    const res = await call('/api/content');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/json');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-frame-options')).toBe('DENY');
    expect(res.headers.get('content-security-policy')).toContain("default-src 'none'");
    const c = (await res.json()) as { profile: { name: string }; projects: { slug: string }[]; skills: string[]; beyond: { items: unknown[] } };
    expect(c.profile.name).toBe('Vishesh Gupta');
    expect(c.projects.map((p) => p.slug)).toEqual(['fixonce', 'scholarship-keep', 'syncora', 'roleradar']);
    expect(c.skills.length).toBeGreaterThan(5);
    expect(c.beyond.items.length).toBe(5);
  });

  it('never leaks hidden rows or private tables', async () => {
    await env.DB.prepare("UPDATE chapters SET visible = 0 WHERE slug = 'curious'").run();
    await env.DB.prepare("INSERT INTO messages (name, email, body) VALUES ('x', 'x@y.z', 'secret-message')").run();
    await env.DB.prepare("INSERT INTO sessions (token_hash, expires_at) VALUES ('secret-hash', datetime('now', '+1 hour'))").run();
    const text = await (await call('/api/content')).text();
    expect(text).not.toContain('curious');
    expect(text).not.toContain('trioplan');
    expect(text).not.toContain('secret-message');
    expect(text).not.toContain('secret-hash');
    await env.DB.prepare("UPDATE chapters SET visible = 1 WHERE slug = 'curious'").run();
  });

  it('is read-only', async () => {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      const res = await call('/api/content', { method, body: method === 'DELETE' ? undefined : '{}' });
      expect(res.status, method).toBe(405);
    }
  });

  it('locks every editor route until Phase 4 auth exists', async () => {
    for (const [method, path] of [['GET', '/api/admin/content'], ['POST', '/api/admin/projects'], ['DELETE', '/api/admin/projects/1'], ['PUT', '/api/admin/files/x']]) {
      expect((await call(path, { method })).status, `${method} ${path}`).toBe(401);
    }
  });

  it('404s unknown API paths and does not hand them to static files', async () => {
    expect((await call('/api/nope')).status).toBe(404);
    // Encoded traversal normalises to a public path; it can never turn into a write.
    expect((await call('/api/admin/%2e%2e/content', { method: 'POST', body: '{}' })).status).toBe(405);
    expect((await call('/api/content/..%2Fadmin', { method: 'POST' })).status).not.toBe(200);
  });
});

describe('uploaded files', () => {
  it('serves allowed types sandboxed', async () => {
    await env.FILES.put('resume.pdf', 'pdf-bytes', { metadata: { type: 'application/pdf' } });
    const res = await call('/files/resume.pdf');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/pdf');
    expect(res.headers.get('content-security-policy')).toContain('sandbox');
  });

  it('refuses unsafe types, bad names and writes', async () => {
    await env.FILES.put('evil.html', '<script>alert(1)</script>', { metadata: { type: 'text/html' } });
    expect((await call('/files/evil.html')).status).toBe(404);
    expect((await call('/files/..%2Fsecret')).status).toBe(404);
    expect((await call('/files/.env')).status).toBe(404);
    expect((await call('/files/resume.pdf', { method: 'PUT', body: 'x' })).status).toBe(405);
  });
});

describe('database constraints (second line of defence)', () => {
  const rejects = async (sql: string) => {
    await expect(env.DB.prepare(sql).run()).rejects.toThrow();
  };
  it('rejects unsafe links', async () => {
    await rejects("INSERT INTO projects (slug, title, github) VALUES ('a', 'A', 'javascript:alert(1)')");
    await rejects("INSERT INTO projects (slug, title, live) VALUES ('b', 'B', 'http://insecure.example')");
    await rejects("UPDATE profile SET photo = '//evil.example/x.png' WHERE id = 1");
  });
  it('rejects bad colours, slugs, arrays and ranges', async () => {
    await rejects("INSERT INTO projects (slug, title, color) VALUES ('c', 'C', 'red;}')");
    await rejects("INSERT INTO projects (slug, title) VALUES ('Bad Slug!', 'D')");
    await rejects("INSERT INTO projects (slug, title, tech) VALUES ('e', 'E', 'not json')");
    await rejects('UPDATE settings SET particles = 999999 WHERE id = 1');
    await rejects("INSERT INTO profile (id, name, email) VALUES (2, 'Second', 'a@b.co')");
  });
});

describe('static security headers', () => {
  const headers = readFileSync('public/_headers', 'utf8');
  it('has a strict CSP with no inline script or style', () => {
    const csp = headers.split('\n').find((l) => l.includes('Content-Security-Policy')) ?? '';
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain('unsafe-inline');
    expect(csp).not.toContain('unsafe-eval');
  });
  it('sets HSTS, nosniff and DENY framing', () => {
    expect(headers).toContain('Strict-Transport-Security');
    expect(headers).toContain('X-Content-Type-Options: nosniff');
    expect(headers).toContain('X-Frame-Options: DENY');
  });
});
