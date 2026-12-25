import { afterEach, describe, expect, it, vi } from 'vitest';
import seed from '../public/content.json';
import { loadContent } from '../src/data/source';

/** Answers after `ms`, and gives up when it is told to, like the real fetch. */
const answer = (body: unknown, ms: number, status = 200) => (_: string, o?: RequestInit) => new Promise<Response>((yes, no) => {
  const t = setTimeout(() => yes(new Response(JSON.stringify(body), { status })), ms);
  o?.signal?.addEventListener('abort', () => { clearTimeout(t); no(new Error('aborted')); });
});
const live = { ...seed, profile: { ...seed.profile, resume: '/files/x.pdf' } };
const serve = (api: ReturnType<typeof answer>) => vi.stubGlobal('fetch', (url: string, o?: RequestInit) => (url === '/api/content' ? api(url, o) : answer(seed, 10)(url, o)));

describe('where the page takes its content from', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

  it('waits for the live content on a slow phone', async () => {
    vi.useFakeTimers(); serve(answer(live, 5000));
    const c = loadContent(); await vi.advanceTimersByTimeAsync(5100);
    expect(await c).toMatchObject({ source: 'live', profile: { resume: '/files/x.pdf' } });
  });

  it('uses the built-in content at once when the API fails, and after 8 s when it never answers', async () => {
    vi.useFakeTimers(); vi.spyOn(console, 'info').mockImplementation(() => {});
    serve(answer({ error: 'down' }, 20, 503)); let c = loadContent(); await vi.advanceTimersByTimeAsync(100); expect((await c).source).toBe('fallback');
    serve(answer(live, 60_000)); c = loadContent(); await vi.advanceTimersByTimeAsync(8100); expect((await c).source).toBe('fallback');
  });
});
