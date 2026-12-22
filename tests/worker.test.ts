import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Env } from '../worker/env';
import { startWorker } from './worker-setup';

let env: Env;
let call: Awaited<ReturnType<typeof startWorker>>['call'];
let stop: () => Promise<void>;

beforeAll(async () => { ({ env, call, stop } = await startWorker()); }, 60_000);
afterAll(async () => { await stop?.(); });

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
    expect(c.projects.map((p) => p.slug)).toEqual(['fixonce', 'scholarship-keep', 'syncora', 'questos', 'roleradar', 'retralytix']);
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
      // Cross-site writes are refused before routing (CSRF); same-site ones still find no write route.
      expect((await call('/api/content', { method, body: method === 'DELETE' ? undefined : '{}' })).status, method).toBe(403);
      const same = { Origin: 'https://example.test', 'X-PF': '1' };
      expect((await call('/api/content', { method, headers: same, body: method === 'DELETE' ? undefined : '{}' })).status, method).toBe(405);
    }
  });

  it('locks every editor route without a session', async () => {
    const h = { Origin: 'https://example.test', 'X-PF': '1' };
    for (const [method, path] of [['GET', '/api/admin/data'], ['POST', '/api/admin/projects'], ['DELETE', '/api/admin/projects/1'], ['POST', '/api/admin/files']]) {
      expect((await call(path, { method, headers: h })).status, `${method} ${path}`).toBe(401);
    }
  });

  it('404s unknown API paths and does not hand them to static files', async () => {
    expect((await call('/api/nope')).status).toBe(404);
    // Encoded traversal normalises to a public path; it can never turn into a write.
    expect((await call('/api/admin/%2e%2e/content', { method: 'POST', body: '{}' })).status).toBe(403);
    expect((await call('/api/admin/%2e%2e/content', { method: 'POST', body: '{}', headers: { Origin: 'https://example.test', 'X-PF': '1' } })).status).toBe(405);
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
