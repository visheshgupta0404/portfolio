import { safeUrl } from '../data/source';
import type { AptAct, StepBlock } from './acts';

type Kid = Node | string | null | false;
export function h(tag: string, cls: string, ...kids: Kid[]): HTMLElement {
  const e = document.createElement(tag); if (cls) e.className = cls;
  for (const k of kids) if (k) e.append(k);
  return e;
}
export function link(label: string, url: string, cls: string): HTMLAnchorElement | null {
  const u = safeUrl(url);
  if (!u) return null;
  const a = document.createElement('a'); a.className = cls; a.href = u; a.textContent = label;
  if (u.startsWith('https:')) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
  return a;
}

/** Turns explanation blocks into elements. Text only, never HTML. */
export function renderBlocks(blocks: StepBlock[]): HTMLElement[] {
  return blocks.flatMap((b): HTMLElement[] => {
    switch (b.t) {
      case 'p': return [h('p', 'c-p', b.text)];
      case 'ul': return [h('ul', 'c-ul', ...b.items.map((x) => h('li', '', x)))];
      case 'flow': return [h('ol', 'c-flow', ...b.items.map((x) => h('li', '', h('strong', '', x.name), h('span', '', x.text))))];
      case 'stats': return [h('dl', 'c-stats', ...b.items.map((x) => h('div', '', h('dt', '', x.value), h('dd', '', x.label))))];
      case 'groups': return [h('div', 'c-groups', ...b.items.map((g) => h('div', '', h('strong', '', g.name), h('div', 'c-chips', ...g.tags.map((t) => h('span', 'c-chip', t))))))];
      case 'pairs': return [h('ul', `c-pairs${b.items.some((x) => x.url) ? ' tall' : ''}`, ...b.items.map((x) => h('li', '', (x.url && link(x.name, x.url, 'c-a')) || h('strong', '', x.name), h('span', '', x.text))))];
      case 'links': return [h('div', 'c-links', ...b.items.map((x) => link(x.label, x.url, `c-btn${x.primary ? ' primary' : ''}`)))];
      case 'img': {
        const src = safeUrl(b.src);
        if (!src?.startsWith('/')) return [];
        const i = document.createElement('img'); i.src = src; i.alt = b.alt; i.loading = 'lazy'; i.decoding = 'async';
        return [h('figure', 'c-img', i, h('figcaption', '', b.alt))];
      }
    }
  });
}

/** The explanation panel at a stop. All steps share one box, so its size never jumps between them. */
export function createCard(host: HTMLElement, onStep: (s: number) => void, onFull: (a: AptAct) => void) {
  let act: AptAct | null = null, tabs: HTMLButtonElement[] = [], panes: HTMLElement[] = [], step = -1;
  const setStep = (s: number) => {
    if (s === step) return;
    step = s;
    tabs.forEach((t, i) => { t.setAttribute('aria-current', i === s ? 'step' : 'false'); t.classList.toggle('done', i < s); });
    panes.forEach((p, i) => { p.classList.toggle('on', i === s); p.classList.toggle('past', i < s); p.inert = i !== s; });
    if (panes[s]) panes[s].scrollTop = 0;
  };
  const fill = (a: AptAct) => {
    act = a; step = -1;
    tabs = a.steps.length > 1 ? a.steps.map((s, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'c-tab';
      b.append(h('span', 'c-n', String(i + 1)), h('span', 'c-l', s.label)); b.addEventListener('click', () => onStep(i)); return b;
    }) : [];
    panes = a.steps.map((s) => h('section', 'c-pane', ...renderBlocks(s.blocks)));
    const full = a.project?.sections.length ? h('button', 'c-btn', 'Full case study') as HTMLButtonElement : null;
    if (full) { full.type = 'button'; full.addEventListener('click', () => onFull(a)); }
    const foot = [full, ...a.links.map((l) => link(l.label, l.url, `c-btn${l.primary ? ' primary' : ''}`))].filter(Boolean) as HTMLElement[];
    host.replaceChildren(
      h('p', 'c-eyebrow', a.eyebrow), h('h2', 'c-title', a.title), ...(a.project ? [h('p', 'c-sub', a.project.subtitle)] : []),
      ...(tabs.length ? [h('nav', 'c-tabs', ...tabs)] : []), h('div', 'c-panes', ...panes), ...(foot.length ? [h('div', 'c-links c-foot', ...foot)] : []),
    );
    host.querySelector('.c-tabs')?.setAttribute('aria-label', 'Steps');
  };
  return {
    show(a: AptAct | null, s: number) {
      if (!a) { host.classList.remove('on'); host.inert = true; return; }
      if (a !== act) fill(a);
      setStep(s);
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
    h('section', '', h('h3', '', 'Built with'), h('div', 'c-chips', ...a.project.tech.map((t) => h('span', 'c-chip', t))))));
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  document.body.append(d); d.showModal(); d.scrollTop = 0;
}
