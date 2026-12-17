import type { Project } from '../data/types';
import { safeUrl } from '../data/source';
import { h } from '../story/render';
import { track } from './track';

/** Tiny, safe formatter: "## Heading" lines, "- item" lists and paragraphs. Text only, never HTML. */
function format(src: string): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (const block of src.replace(/\r\n/g, '\n').split(/\n{2,}/)) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    if (lines.every((l) => l.startsWith('- '))) out.push(h('ul', {}, lines.map((l) => h('li', {}, l.slice(2)))));
    else if (lines[0].startsWith('## ')) {
      out.push(h('h3', {}, lines[0].slice(3)));
      if (lines.length > 1) out.push(h('p', {}, lines.slice(1).join(' ')));
    } else out.push(h('p', {}, lines.join(' ')));
  }
  return out;
}

/** Project deep-dive pages at #p/<slug>: shareable, work with Back, close with Esc. */
export function setupDeepDive(projects: Project[], onOpen: (p: Project | null) => void) {
  let dlg: HTMLDialogElement | null = null;
  let lastFocus: Element | null = null;

  const close = () => {
    if (!dlg) return;
    dlg.close();
    dlg.remove();
    dlg = null;
    document.documentElement.classList.remove('deep-open');
    onOpen(null);
    (lastFocus as HTMLElement | null)?.focus?.();
  };

  const show = (slug: string) => {
    const p = projects.find((x) => x.slug === slug && x.details);
    if (!p) return;
    close();
    lastFocus = document.activeElement;
    const img = p.image && safeUrl(p.image);
    const gh = safeUrl(p.github), live = safeUrl(p.live);
    dlg = h('dialog', { class: 'deep', 'aria-labelledby': 'deep-title' },
      h('div', { class: 'deep-inner' },
        h('button', { class: 'deep-close', type: 'button', 'aria-label': 'Close' }, '×'),
        h('p', { class: 'eyebrow' }, 'Project story'),
        h('h2', { id: 'deep-title' }, p.title),
        h('p', { class: 'subtitle' }, p.subtitle),
        img ? h('img', { src: img, alt: `${p.title} screenshot`, loading: 'lazy', decoding: 'async' }) : null,
        h('p', { class: 'hook' }, p.hook),
        h('div', { class: 'deep-body' }, format(p.details ?? '')),
        h('div', { class: 'chips' }, p.tech.map((t) => h('span', { class: 'chip' }, t))),
        h('div', { class: 'actions' },
          gh ? h('a', { class: 'btn', href: gh, target: '_blank', rel: 'noopener noreferrer' }, 'GitHub') : null,
          live ? h('a', { class: 'btn primary', href: live, target: '_blank', rel: 'noopener noreferrer' }, 'Live demo') : null))) as HTMLDialogElement;
    dlg.style.setProperty('--c', p.color);
    document.body.append(dlg);
    dlg.querySelector('.deep-close')!.addEventListener('click', () => history.back());
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); history.back(); });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) history.back(); });
    dlg.showModal();
    document.documentElement.classList.add('deep-open');
    onOpen(p);
    track('project', p.slug);
  };

  const route = () => {
    const m = location.hash.match(/^#p\/([a-z0-9-]{1,60})$/);
    if (m) show(m[1]); else close();
  };
  window.addEventListener('hashchange', route);
  route();
}
