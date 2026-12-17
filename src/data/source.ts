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

/**
 * Loads site content. Phase 1: bundled content.json.
 * Phase 3 adds Supabase as the primary source with this file as the fallback.
 */
export async function loadContent(): Promise<Content> {
  const res = await fetch('/content.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(`content.json ${res.status}`);
  const data = (await res.json()) as Content;
  const accent = safeColor(data.settings?.accent, '#7cc4ff');
  data.settings = {
    accent,
    particles: Math.min(60000, Math.max(4000, Number(data.settings?.particles) || 30000)),
    particleSize: Math.min(4, Math.max(0.6, Number(data.settings?.particleSize) || 1.5)),
  };
  data.chapters = (data.chapters ?? []).filter((c) => c.visible);
  data.projects = (data.projects ?? []).filter((p) => p.visible);
  for (const c of data.chapters) c.color = safeColor(c.color, accent);
  for (const p of data.projects) p.color = safeColor(p.color, accent);
  return data;
}
