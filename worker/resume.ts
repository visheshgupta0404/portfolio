import { iconOf } from '../src/data/icons';
import type { Env } from './env';
import type { Content, Project } from '../src/data/types';
import { uses } from '../src/data/tools';
import { rolesOf } from '../src/data/roles';
import { shown } from '../src/data/home';
import { readContent } from './content';
import { SECURITY_HEADERS } from './http';
import { shareTags } from './seo';

/** Escapes text for HTML (body and attributes). Every database value goes through this. */
export const esc = (s: unknown): string => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
/** Only https links and same-site paths become links. */
export const href = (u: string): string | null => {
  const v = (u ?? '').trim();
  if (v.startsWith('/') && !v.startsWith('//') && !/[\s\\<>"']/.test(v)) return v;
  try { const x = new URL(v); return x.protocol === 'https:' || x.protocol === 'mailto:' ? x.href : null; } catch { return null; }
};
const a = (u: string, text: string, cls = '') => { const h = href(u); return h ? `<a${cls ? ` class="${cls}"` : ''} href="${esc(h)}"${h.startsWith('/') || h.startsWith('mailto:') ? '' : ' rel="noopener noreferrer" target="_blank"'}>${esc(text)}</a>` : ''; };

/** Our own pictures have a small copy (public/projects/small); an uploaded one is used as it is. */
export const smallShot = (src: string) => src.replace(/^\/projects\/([a-z0-9-]+\.webp)$/, '/projects/small/$1');
const shot = (x: Project) => { const h = x.image?.startsWith('/') ? href(x.image) : null; return h ? `<img class="shot" src="${esc(smallShot(h))}" alt="${esc(x.title)} screenshot" width="240" height="150" loading="lazy" decoding="async">` : ''; };

const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";

/** The Essentials page (recruiter fast lane): one fast, printable page with no 3D, built from the same content as the tour. */
export function renderResume(c: Content, origin: string): string {
  const p = c.profile;
  const shown = c.projects.filter((x) => x.visible !== false), projects = shown.filter((x) => !x.experience), work = shown.filter((x) => x.experience);
  const card = (x: Project, first: string, second: string) => `<article class="project" data-skills="${esc(c.skills.filter((s) => uses(x, s)).map((s) => s.toLowerCase()).join('|'))}">
  ${shot(x)}<h3>${esc(x.title)} <span class="sub">${esc(x.subtitle)}</span></h3>
  ${x.hook ? `<p><strong>${first}</strong> ${esc(x.hook)}</p>` : ''}
  ${x.body ? `<p><strong>${second}</strong> ${esc(x.body)}</p>` : ''}
  <p class="stack">${x.tech.map((t) => `<span>${esc(t)}</span>`).join('')}</p>
  <p class="plinks">${[a(x.live, 'Live demo'), a(x.github, 'Code')].filter(Boolean).join(' · ')}</p>
</article>`;
  const links = [a(`mailto:${p.email}`, p.email), a(p.linkedin, 'LinkedIn'), a(p.github, 'GitHub'), p.leetcode ? a(p.leetcode, 'LeetCode') : ''].filter(Boolean).join(' · ');
  const resume = href(p.resume) ? `<a class="btn primary" href="${esc(href(p.resume))}" download>Download resume (PDF)</a>` : '';
  const tech = [...new Set(shown.flatMap((x) => x.tech))];
  const section = (id: string, title: string, inner: string) => (inner ? `<section id="${id}"><h2>${esc(title)}</h2>${inner}</section>` : '');
  const summary = [p.tagline, ...(c.chapters.find((x) => x.slug === 'curious')?.body.slice(0, 1) ?? [])].filter(Boolean).map((x) => `<p>${esc(x)}</p>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.name)} · ${esc(p.headline)} · Essentials</title>
<meta name="description" content="${esc(`${p.name}: ${p.headline}. ${p.openTo}`.slice(0, 160))}">
<link rel="canonical" href="${esc(origin)}/resume">
${shareTags(origin, { name: p.name, title: `${p.name} · ${p.headline}`, desc: p.openTo, path: '/resume' })}
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/inter-5.3.2.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/archivo-wide-800.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/resume.css">
<script src="/resume.js" defer></script>
</head>
<body>
<header class="top">
  <div>
    <h1>${esc(p.name)}</h1>
    <p class="role">${esc(p.headline)}</p>
    <p class="open">${esc(p.openTo)}</p>
    <p class="where">${esc(p.location)}</p>
    <p class="links">${links}</p>
  </div>
  <div class="actions">${resume}<a class="btn" href="/">Enter the apartment →</a><button class="btn print" type="button">Print</button></div>
</header>
<main>
${section('summary', 'Summary', summary)}
${section('skills', 'Skills', `<div class="chips" id="skill-filter">${c.skills.map((s) => `<button type="button" class="chip" data-skill="${esc(s.toLowerCase())}" aria-pressed="false">${iconOf(s) ? `<img src="${iconOf(s)}" alt="" width="18" height="18">` : ''}${esc(s)}</button>`).join('')}</div>${tech.length ? `<p class="muted small" id="skill-note" role="status">Click a skill to filter projects.</p>` : ''}`)}
${section('experience', 'Experience', work.map((x) => card(x, 'Problem.', 'What I did.')).join(''))}
${section('projects', 'Projects', projects.map((x) => card(x, 'Problem.', 'What I built.')).join(''))}
${section('leadership', work.length ? 'Leadership' : 'Leadership and experience', c.beyond.items.length ? `<ul>${rolesOf(c.beyond.items).map((i) => `<li><strong>${esc(i.role)}</strong>, ${esc(i.org)}${i.dates ? ` <span class="muted">${esc(i.dates)}${i.past ? ' (past)' : ''}</span>` : ''}</li>`).join('')}</ul>` : '')}
${section('education', 'Education', c.education ? `<p>${esc(c.education)}</p>` : '')}
${section('certificates', 'Certificates', c.certificates?.length ? `<ul>${c.certificates.map((x) => `<li>${href(x.url) ? a(x.url, x.title) : esc(x.title)}${x.issuer ? `, ${esc(x.issuer)}` : ''}</li>`).join('')}</ul>` : '')}
${section('timeline', 'Timeline', c.timeline?.length ? `<ul class="tl">${c.timeline.map((x) => `<li><b>${esc(x.year)}</b> ${esc(x.title)}</li>`).join('')}</ul>` : '')}
${section('contact', 'Contact', `<p>${links}</p>`)}
<p class="back">Want the full story? <a href="/">Enter the apartment →</a></p>
</main>
</body>
</html>`;
}

export async function resumePage(req: Request, env: Env): Promise<Response> {
  const c = await readContent(env.DB);
  return new Response(renderResume(c, shown(new URL(req.url).origin)), {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP, 'Cache-Control': 'public, max-age=60, s-maxage=300', ...SECURITY_HEADERS },
  });
}
