import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { LOST, isLost, lostPage } from '../worker/lost';

const req = (path: string, accept = 'text/html', method = 'GET') => new Request(`https://x.test${path}`, { method, headers: { Accept: accept } });
const lost = (path: string, accept?: string, status = 404, method?: string) => isLost(req(path, accept, method), path, status);

describe('wrong apartment', () => {
  it('is only for people opening a page that does not exist', () => {
    expect(lost('/nowhere')).toBe(true); expect(lost('/admin')).toBe(true);
    for (const p of ['/api/nope', '/assets/x.js', '/files/x.pdf', '/icons/none.svg', '/fonts/none.woff2']) expect(lost(p), p).toBe(false);
    expect(lost('/nowhere', '*/*')).toBe(false); expect(lost('/nowhere', 'text/html', 200)).toBe(false); expect(lost('/nowhere', 'text/html', 404, 'POST')).toBe(false);
  });
  it('keeps the 404 status, stays out of search and leads home', async () => {
    const res = lostPage(req('/nowhere')); expect(res.status).toBe(404); expect(res.headers.get('X-Robots-Tag')).toBe('noindex');
    const csp = res.headers.get('Content-Security-Policy')!; expect(csp).toContain("default-src 'none'"); expect(csp).not.toContain('unsafe'); expect(csp).not.toContain('script-src');
    const page = await res.text(); expect(page).toContain('Wrong apartment'); expect(page).toContain('href="/"'); expect(page).toContain('href="/resume"');
    expect(page).not.toMatch(/\sstyle=|<script|\son\w+=/i); expect(await lostPage(req('/x', 'text/html', 'HEAD')).text()).toBe('');
  });
  it('uses files that exist', () => { for (const [, f] of LOST.matchAll(/href="(\/[^"]+\.[a-z0-9]+)"/g)) expect(readFileSync(`public${f}`).length).toBeGreaterThan(100); });
});
