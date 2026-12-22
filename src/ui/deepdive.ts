import type { Project } from '../data/types';
import { safeUrl } from '../data/source';
import { h } from '../story/render';
import { track } from './track';
import { parseDetails } from '../data/casestudy';
import { renderBlocks } from '../apt/card';

/** The same case-study format as the apartment (see data/casestudy). Text only, never HTML. */
const format = (src: string): HTMLElement[] => parseDetails(src).flatMap((s) => [...(s.title ? [h('h3', {}, s.title) as HTMLElement] : []), ...renderBlocks(s.blocks)]);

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
