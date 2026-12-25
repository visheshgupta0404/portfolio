import type { Content } from './types';

/** Only these URL schemes may ever be rendered as links (blocks javascript: etc.). */
export function safeUrl(url: string | undefined | null): string | null {
  if (!url) return null;
  const u = url.trim();
  if (u.startsWith('/') && !u.startsWith('//')) return u;            // same-site path
  try {
    const parsed = new URL(u);
    return parsed.protocol === 'https:' || parsed.protocol === 'mailto:' ? parsed.href : null;
  } catch {
    return null;
  }
}

const HEX = /^#[0-9a-f]{6}$/i;
export const safeColor = (c: string | undefined, fallback: string) => (c && HEX.test(c) ? c : fallback);

/** Cleans and clamps whatever source the content came from, so bad data can never break the page. */
export function sanitize(data: Content): Content {
  const accent = safeColor(data.settings?.accent, '#7cc4ff');
  data.settings = {
    accent,
    particles: Math.min(60000, Math.max(4000, Number(data.settings?.particles) || 30000)),
    particleSize: Math.min(4, Math.max(0.6, Number(data.settings?.particleSize) || 1.5)),
  };
  data.chapters = (data.chapters ?? []).filter((c) => c.visible);
  data.projects = (data.projects ?? []).filter((p) => p.visible);
  data.skills = (data.skills ?? []).filter((s) => typeof s === 'string' && s.length <= 30);
  for (const c of data.chapters) c.color = safeColor(c.color, accent);
  for (const p of data.projects) {
    p.color = safeColor(p.color, accent);
    p.details = typeof p.details === 'string' ? p.details.slice(0, 6000) : '';
    p.image = typeof p.image === 'string' && safeUrl(p.image)?.startsWith('/') ? p.image : '';
  }
  const key = data.contact?.turnstileSiteKey;
  data.contact = { turnstileSiteKey: typeof key === 'string' && /^[0-9A-Za-z_-]{10,100}$/.test(key) ? key : '' };
  for (const b of [data.github, data.beyond]) if (b) b.color = safeColor(b.color, accent);
  return data;
}

async function getJson(url: string, timeoutMs: number): Promise<Content> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, credentials: 'same-origin', cache: 'no-cache' });   // always revalidate so edits show at once
    if (!res.ok) throw new Error(`${url} ${res.status}`);
    return (await res.json()) as Content;
  } finally {
    clearTimeout(timer);
  }
}

export type ContentSource = 'live' | 'fallback';

/**
 * Live content comes from the Worker's /api/content (Cloudflare D1). It gets 8 s: a slow phone that is busy opening the
 * apartment can need more than 2 s just to read the answer, and would then show old content without the resume. An error falls back at once.
 * public/content.json is the fallback, so the site still works if the API is down.
 */
export async function loadContent(): Promise<Content & { source: ContentSource }> {
  try {
    return { ...sanitize(await getJson('/api/content', 8000)), source: 'live' };
  } catch (err) {
    console.info('Using fallback content.', err instanceof Error ? err.message : err);
    return { ...sanitize(await getJson('/content.json', 8000)), source: 'fallback' };
  }
}

let once: ReturnType<typeof loadContent> | null = null;
/** The same content for the opening and for the tour, asked for once. */
export const contentOnce = () => (once ??= loadContent());
