import type { Env } from './env';

interface P { name: string; headline: string; tagline: string; location: string; photo: string; github: string; linkedin: string; email: string }
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const abs = (origin: string, path: string) => (path.startsWith('/') && !path.startsWith('//') ? origin + path : '');

async function profile(env: Env): Promise<P | null> {
  return env.DB.prepare('SELECT name, headline, tagline, location, photo, github, linkedin, email FROM profile WHERE id = 1').first<P>();
}

/** Puts real title, description, social cards and structured data into the page, from the database. */
export async function seoPage(req: Request, env: Env, page: Response): Promise<Response> {
  if (!(page.headers.get('Content-Type') ?? '').includes('text/html')) return page;
  let p: P | null = null;
  try { p = await profile(env); } catch { return page; }
  if (!p) return page;
  const origin = new URL(req.url).origin;
  const title = clip(`${p.name} · ${p.headline}`, 70);
  const desc = clip(p.tagline.replace(/\s+/g, ' '), 160);
  const image = abs(origin, p.photo);
  const ld = {
    '@context': 'https://schema.org', '@type': 'Person', name: p.name, jobTitle: p.headline, description: desc,
    url: `${origin}/`, ...(image ? { image } : {}), address: { '@type': 'PostalAddress', addressLocality: p.location },
    sameAs: [p.github, p.linkedin].filter((u) => u.startsWith('https://')),
  };
  // JSON inside <script type="application/ld+json"> is data, never run; "<" is escaped so it can't close the tag.
  const json = JSON.stringify(ld).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
  const meta: [string, string, string][] = [
    ['property', 'og:type', 'profile'], ['property', 'og:title', title], ['property', 'og:description', desc],
    ['property', 'og:url', `${origin}/`], ['name', 'twitter:card', image ? 'summary_large_image' : 'summary'],
    ['name', 'twitter:title', title], ['name', 'twitter:description', desc],
    ...(image ? [['property', 'og:image', image], ['name', 'twitter:image', image]] as [string, string, string][] : []),
  ];
  const tag = (attr: string, key: string, content: string) => `<meta ${attr}="${key}" content="${escapeAttr(content)}">`;
  const res = new HTMLRewriter()
    .on('title', { element(el) { el.setInnerContent(title); } })
    .on('meta[name="description"]', { element(el) { el.setAttribute('content', desc); } })
    .on('head', {
      element(el) {
        el.append(`<link rel="canonical" href="${escapeAttr(origin)}/">${meta.map((m) => tag(...m)).join('')}<script type="application/ld+json">${json}</script>`, { html: true });
      },
    })
    .transform(page);
  const out = new Response(res.body, res);
  out.headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
  return out;
}

export function escapeAttr(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function robots(req: Request): Response {
  const origin = new URL(req.url).origin;
  const body = `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /files/\n\nSitemap: ${origin}/sitemap.xml\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}

export async function sitemap(req: Request, env: Env): Promise<Response> {
  const origin = new URL(req.url).origin;
  const row = await env.DB.prepare("SELECT MAX(updated_at) AS t FROM (SELECT updated_at FROM projects WHERE visible = 1 UNION ALL SELECT updated_at FROM profile UNION ALL SELECT updated_at FROM chapters WHERE visible = 1)").first<{ t: string | null }>().catch(() => null);
  const last = (row?.t ?? new Date().toISOString()).slice(0, 10);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${escapeAttr(origin)}/</loc><lastmod>${last}</lastmod><changefreq>weekly</changefreq></url>\n  <url><loc>${escapeAttr(origin)}/resume</loc><lastmod>${last}</lastmod><changefreq>weekly</changefreq></url>\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
