import { safeUrl } from '../data/source';
import type { AptAct, StepBlock } from './acts';
import type { Calendar } from '../data/types';
import { iconOf, iconOfUrl } from '../data/icons';
import { techOf } from './stack';
import { openPicture } from './sharp';
import { dayOf, monthLabels } from '../data/calendar';
import { longDate } from '../data/words';

type Kid = Node | string | null | false;
export function h(tag: string, cls: string, ...kids: Kid[]): HTMLElement {
  const e = document.createElement(tag); if (cls) e.className = cls;
  for (const k of kids) if (k) e.append(k);
  return e;
}
/** A small logo on a light tile, so dark logos stay visible on the dark panel. */
function logo(src: string): HTMLElement { const i = document.createElement('img'); i.src = src; i.alt = ''; i.width = i.height = 14; i.decoding = 'async'; return h('span', 'c-logo', i); }
/** A tool name with its logo. */
const chip = (t: string) => { const src = iconOf(t); return h('span', 'c-chip', src && logo(src), t); };
export function link(label: string, url: string, cls: string): HTMLAnchorElement | null {
  const u = safeUrl(url);
  if (!u) return null;
  const a = document.createElement('a'); a.className = cls; a.href = u;
  const src = cls.includes('c-btn') ? iconOfUrl(u) : null;
  if (src) a.append(logo(src));
  a.append(label);
  if (/^\/files\/.+\.pdf$/.test(u)) a.download = u.slice(7);   // save it instead of opening it
  if (u.startsWith('https:')) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
  return a;
}

/** The contribution graph as a small, sharp drawing. Hover a day for its count. */
function heat(c: Calendar): HTMLElement {
  const NS = 'http://www.w3.org/2000/svg', P = 8, cols = Math.ceil(c.counts.length / 7);
  const el = (tag: string, a: Record<string, string | number>) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, String(a[k])); return e; };
  const svg = el('svg', { viewBox: `0 0 ${cols * P} ${7 * P + 12}`, role: 'img', 'aria-label': `${c.total} contributions in the last year` });
  for (const m of monthLabels(c)) { const t = el('text', { x: m.week * P, y: 8 }); t.textContent = m.name; svg.append(t); }
  c.counts.forEach((n, i) => {
    const r = el('rect', { x: Math.floor(i / 7) * P, y: 12 + (i % 7) * P, width: P - 1.4, height: P - 1.4, rx: 1.2, class: `h${c.levels[i]}` }), t = el('title', {});
    t.textContent = `${n || 'No'} contribution${n === 1 ? '' : 's'} on ${longDate(dayOf(c, i))}`;
    r.append(t); svg.append(r);
  });
  const d = h('div', 'c-heat'); d.append(svg); return d;
}

/** Turns explanation blocks into elements. Text only, never HTML. `go`: leads to another stop. */
export function renderBlocks(blocks: StepBlock[], go?: (key: string) => void): HTMLElement[] {
  const way = (x: { name: string; to?: string }) => { if (!x.to || !go) return null; const b = h('button', 'c-a c-to', x.name) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', () => go(x.to!)); return b; };
  return blocks.flatMap((b): HTMLElement[] => {
    switch (b.t) {
      case 'p': return [h('p', 'c-p', b.text)];
      case 'note': return [h('p', 'c-note', b.text)];
      case 'ul': return [h('ul', 'c-ul', ...b.items.map((x) => h('li', '', x)))];
      case 'flow': return [h('ol', 'c-flow', ...b.items.map((x) => h('li', '', h('strong', '', x.name), h('span', '', x.text))))];
      case 'stats': return [h('dl', 'c-stats', ...b.items.map((x) => h('div', '', h('dt', '', x.value), h('dd', '', x.label))))];
      case 'groups': return [h('div', 'c-groups', ...b.items.map((g) => h('div', '', h('strong', '', g.name), h('div', 'c-chips', ...g.tags.map(chip)))))];
      case 'pairs': return [h('ul', `c-pairs${b.items.some((x) => x.url) ? ' tall' : ''}`, ...b.items.map((x) => h('li', '', (x.url && link(x.name, x.url, 'c-a')) || way(x) || h('strong', '', x.name), h('span', '', x.text))))];
      case 'heat': return [heat(b.cal)];
      case 'links': return [h('div', 'c-links', ...b.items.flatMap((x) => {
        const file = link(x.view ? 'PDF' : x.label, x.url, `c-btn${x.primary && !x.view ? ' primary' : ''}`);
        if (!x.view) return [file];
        const read = h('button', 'c-btn primary', x.label) as HTMLButtonElement; read.type = 'button'; read.addEventListener('click', () => openPicture(x.view!, 'My resume', x.url));
        return [read, file];
      }))];
      case 'img': {
        const src = safeUrl(b.src);
        if (!src?.startsWith('/')) return [];
        const i = document.createElement('img'); i.src = src; i.alt = b.alt; i.loading = 'lazy'; i.decoding = 'async';
        const zoom = h('button', 'c-zoom', i) as HTMLButtonElement; zoom.type = 'button'; zoom.title = 'Open full size'; zoom.addEventListener('click', () => openPicture(src, b.alt));
        return [h('figure', 'c-img', zoom, h('figcaption', '', b.alt))];
      }
    }
  });
}

/** The explanation panel at a stop. All steps share one box, so its size never jumps between them. */
export function createCard(host: HTMLElement, onStep: (s: number) => void, onFull: (a: AptAct) => void, onNext: () => void, projects: { list: { i: number; key: string; title: string; n: number }[]; go: (i: number) => void; to: (key: string) => void; extra?: (a: AptAct) => HTMLElement | null }) {
  let act: AptAct | null = null, tabs: HTMLButtonElement[] = [], panes: HTMLElement[] = [], step = -1;
  const nextBtn = h('button', 'c-next') as HTMLButtonElement; nextBtn.type = 'button'; nextBtn.addEventListener('click', onNext);
  /** A text that goes on below the edge fades out there, so you can see that there is more. The browser reports it; asking would cost a layout. */
  const more = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((list) => { for (const e of list) e.target.parentElement?.classList.toggle('more', !e.isIntersecting); }, { root: host, rootMargin: '0px 0px 4px' });
  const setStep = (s: number) => {
    if (s === step) return;
    const fresh = step < 0;
    step = s;
    tabs.forEach((t, i) => { t.setAttribute('aria-current', i === s ? 'step' : 'false'); t.classList.toggle('done', i < s); });
    panes.forEach((p, i) => { p.classList.toggle('on', i === s); p.classList.toggle('past', i < s); p.inert = i !== s; });
    if (panes[s] && !fresh) panes[s].scrollTop = 0;   // a new panel is at the top already; asking would cost a layout
  };
  const fill = (a: AptAct) => {
    act = a; step = -1;
    tabs = a.steps.length > 1 ? a.steps.map((s, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'c-tab';
      b.append(h('span', 'c-n', String(i + 1)), h('span', 'c-l', s.label)); b.addEventListener('click', () => onStep(i)); return b;
    }) : [];
    more?.disconnect();
    panes = a.steps.map((s) => { const end = h('i', 'c-end'); end.setAttribute('aria-hidden', 'true'); more?.observe(end); return h('section', 'c-pane', ...renderBlocks(s.blocks, projects.to), end); });
    const full = a.project?.sections.length ? h('button', 'c-btn', 'Full case study') as HTMLButtonElement : null;
    if (full) { full.type = 'button'; full.addEventListener('click', () => onFull(a)); }
    const foot = [projects.extra?.(a) ?? null, full, ...a.links.map((l) => link(l.label, l.url, `c-btn${l.primary ? ' primary' : ''}`))].filter(Boolean) as HTMLElement[];
    // one tap to any other project, without passing the ones in between
    const others = a.project && projects.list.length > 1 ? h('nav', 'c-switch', ...projects.list.map((q) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = q.n ? String(q.n) : 'Work'; b.title = q.title; b.setAttribute('aria-label', q.n ? `Project ${q.n}: ${q.title}` : `Experience: ${q.title}`);
      if (q.key === a.key) b.setAttribute('aria-current', 'true'); else b.addEventListener('click', () => projects.go(q.i));
      return b;
    })) : null;
    others?.setAttribute('aria-label', 'Go to another project');
    const tech = a.project ? h('div', 'c-tech', ...techOf({ tech: a.project.tech }).flatMap((t) => { const s = iconOf(t); if (!s) return []; const l = logo(s); l.title = t; return [l]; })) : null;
    tech?.setAttribute('aria-hidden', 'true');   // the names are in the full case study
    host.replaceChildren(
      h('p', 'c-eyebrow', a.eyebrow), h('h2', 'c-title', a.title), ...(a.project ? [h('div', 'c-subrow', h('p', 'c-sub', a.project.subtitle), tech)] : []),
      ...(tabs.length ? [h('nav', 'c-tabs', ...tabs)] : []), h('div', 'c-panes', ...panes), ...(foot.length ? [h('div', 'c-links c-foot', ...foot)] : []), h('div', 'c-bar', others, nextBtn),
    );
    host.querySelector('.c-tabs')?.setAttribute('aria-label', 'Steps');
  };
  return {
    /** `next`: what comes after this step, shown as a quiet button in the panel. `home`: the end of the tour, a full button back to the start. */
    show(a: AptAct | null, s: number, next: string, home = false) {
      if (!a) { host.classList.remove('on'); host.inert = true; return; }
      if (a !== act) fill(a);
      setStep(s);
      if (nextBtn.textContent !== next) { nextBtn.textContent = nextBtn.title = next; nextBtn.hidden = !next; nextBtn.classList.toggle('home', home); }
      host.classList.add('on'); host.inert = false;
    },
    refresh() { const a = act, s = step; if (a) { fill(a); setStep(Math.max(0, s)); } },
  };
}

/** Everything about one project on one page. */
export function openCaseStudy(a: AptAct) {
  if (!a.project) return;
  document.querySelector('dialog.a-case')?.remove();
  const d = document.createElement('dialog'); d.className = 'a-case'; d.setAttribute('aria-label', `${a.title}: full case study`);
  d.style.setProperty('--act', a.color);
  const x = h('button', 'a-panel-x', '×') as HTMLButtonElement; x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.addEventListener('click', () => d.close());
  const links = a.links.map((l) => link(l.label, l.url, `c-btn${l.primary ? ' primary' : ''}`));
  const shot = a.project.image ? renderBlocks([{ t: 'img', src: a.project.image, alt: `${a.title}, the real app` }]) : [];
  d.append(x, h('div', 'a-case-in',
    h('p', 'c-eyebrow', a.eyebrow), h('h2', 'c-title', a.title), h('p', 'c-sub', a.project.subtitle),
    h('div', 'c-links', ...links), ...shot,
    ...a.project.sections.map((s) => h('section', '', h('h3', '', s.title), ...renderBlocks(s.blocks))),
    h('section', '', h('h3', '', 'Built with'), h('div', 'c-chips', ...a.project.tech.map(chip)))));
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  document.body.append(d); d.showModal(); d.scrollTop = 0;
}
