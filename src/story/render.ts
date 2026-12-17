import type { Content } from '../data/types';
import { safeUrl } from '../data/source';

/** A scene is one scroll stop: a DOM section plus the particle shape it shows. */
export interface Scene {
  el: HTMLElement;
  spec: string;
  color: string;
  side: 'left' | 'right';   // where the TEXT sits; the shape goes on the other side
}

type Child = Node | string | null | undefined | false | Child[];

/** Safe element builder: text is always set as text, never parsed as HTML. */
export function h(tag: string, attrs: Record<string, string | null | undefined | false> = {}, ...kids: Child[]): HTMLElement {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) el.setAttribute(k, v);
  const add = (k: Child) => {
    if (k == null || k === false || k === '') return;
    if (Array.isArray(k)) k.forEach(add);
    else el.append(k);
  };
  kids.forEach(add);
  return el;
}

function link(cls: string, url: string | undefined, label: string): HTMLElement | null {
  const href = safeUrl(url);
  if (!href) return null;
  const external = href.startsWith('https:');
  return h('a', { class: cls, href, target: external ? '_blank' : null, rel: external ? 'noopener noreferrer' : null }, label);
}

const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase();

export function renderStory(c: Content, root: HTMLElement, nav: HTMLElement): Scene[] {
  const P = c.profile;
  const scenes: Scene[] = [];
  const add = (el: HTMLElement, spec: string, color: string) => {
    const side = scenes.length % 2 === 0 ? 'left' : 'right';
    el.dataset.side = side;
    el.style.setProperty('--c', color);
    root.append(el);
    scenes.push({ el, spec, color, side });
  };
  const socials = () => [
    link('btn', P.github, 'GitHub'),
    link('btn', P.linkedin, 'LinkedIn'),
    link('btn', `mailto:${P.email}`, 'Email'),
  ];

  document.title = `${P.name} · ${P.headline}`;
  nav.append(
    h('a', { class: 'brand', href: '#top', 'aria-label': 'Back to top' }, initials(P.name)),
    h('div', { class: 'nav-links' },
      h('a', { href: '#projects' }, 'Projects'),
      c.beyond.visible ? h('a', { href: '#beyond', class: 'hide-sm' }, 'Beyond code') : null,
      link('', P.resume, 'Resume'),
      h('a', { href: '#contact' }, 'Contact'),
      h('button', { class: 'nav-icon pal-btn', type: 'button', 'aria-label': 'Open command palette (Ctrl+K)' }, h('kbd', {}, 'Ctrl K')),
      h('button', { class: 'nav-icon sound-btn', type: 'button', 'aria-label': 'Turn ambient sound on', 'aria-pressed': 'false' }, h('span', { class: 'sound-ico', 'aria-hidden': 'true' })),
      h('button', { class: 'nav-icon theme-btn', type: 'button', 'aria-label': 'Switch theme' }, h('span', { class: 'theme-ico', 'aria-hidden': 'true' }))),
  );

  // Intro
  add(h('section', { class: 'scene intro', id: 'top' },
    h('div', { class: 'copy' },
      h('p', { class: 'eyebrow' }, P.headline),
      h('h1', {}, `Hi, I'm ${P.name.split(' ')[0]}.`),
      h('p', { class: 'lead' }, P.tagline),
      h('div', { class: 'actions' }, link('btn primary', P.resume, 'Resume'), socials(),
        h('a', { class: 'btn ghost', href: '#projects' }, 'Skip the story →'))),
    h('div', { class: 'scroll-hint', 'aria-hidden': 'true' }, 'Scroll')),
    `image:${P.photo}`, c.settings.accent);

  // Chapters before projects
  for (const ch of c.chapters.filter((x) => x.place === 'before')) {
    add(h('section', { class: 'scene', id: ch.slug },
      h('div', { class: 'copy' },
        h('p', { class: 'eyebrow' }, ch.eyebrow),
        h('h2', {}, ch.title),
        ch.meta ? h('p', { class: 'meta' }, ch.meta) : null,
        ch.body.map((p) => h('p', { class: 'body' }, p)),
        ch.showSkills ? h('div', { class: 'chips skills' }, c.skills.map((s) => h('button', { class: 'chip', type: 'button', 'data-skill': s }, s))) : null,
        ch.showSkills ? h('p', { class: 'meta hint' }, 'Hover a skill to see it in particles.') : null)),
      ch.shape, ch.color);
  }

  // Projects
  c.projects.forEach((p, i) => {
    add(h('section', { class: 'scene', id: i === 0 ? 'projects' : `p-${p.slug}` },
      h('article', { class: 'copy card' },
        h('p', { class: 'eyebrow' }, `Project ${String(i + 1).padStart(2, '0')} / ${String(c.projects.length).padStart(2, '0')}`),
        h('h2', {}, p.title),
        h('p', { class: 'subtitle' }, p.subtitle),
        h('p', { class: 'hook' }, p.hook),
        h('p', { class: 'body' }, p.body),
        h('div', { class: 'chips' }, p.tech.map((t) => h('span', { class: 'chip' }, t))),
        h('div', { class: 'actions' },
          p.details ? h('a', { class: 'btn primary deep-link', href: `#p/${p.slug}`, 'data-slug': p.slug }, 'Read the full story') : null,
          link('btn', p.github, 'GitHub'), link('btn', p.live, 'Live demo')))),
      p.shape, p.color);
  });

  // GitHub
  if (c.github.visible) add(h('section', { class: 'scene', id: 'github' },
    h('div', { class: 'copy' }, h('p', { class: 'eyebrow' }, 'Live'), h('h2', {}, c.github.title), h('p', { class: 'body' }, c.github.body),
      h('div', { class: 'gh-stats', id: 'gh-stats', 'aria-live': 'polite' }, h('span', { class: 'meta' }, 'Loading live data from GitHub…')),
      h('div', { class: 'chips', id: 'gh-langs' }),
      h('ul', { class: 'gh-repos', id: 'gh-repos' }),
      h('p', { class: 'meta', id: 'gh-note' }, 'Bars: commits per week, last 12 weeks.'))),
    c.github.shape, c.github.color);

  // Beyond code
  if (c.beyond.visible) add(h('section', { class: 'scene', id: 'beyond' },
    h('div', { class: 'copy' }, h('p', { class: 'eyebrow' }, 'Beyond code'), h('h2', {}, c.beyond.title), h('p', { class: 'body' }, c.beyond.body),
      h('ul', { class: 'roles' }, c.beyond.items.map((r) => h('li', {}, h('strong', {}, r.role), h('span', {}, r.org)))))),
    c.beyond.shape, c.beyond.color);

  // Outro
  for (const ch of c.chapters.filter((x) => x.place === 'end')) {
    add(h('section', { class: 'scene', id: 'contact' },
      h('div', { class: 'copy' },
        h('p', { class: 'eyebrow' }, ch.eyebrow),
        h('h2', {}, ch.title),
        ch.body.map((p) => h('p', { class: 'lead' }, p)),
        h('p', { class: 'meta' }, P.openTo),
        h('div', { class: 'actions' }, link('btn primary', `mailto:${P.email}`, 'Email me'), link('btn', P.resume, 'Resume'), link('btn', P.github, 'GitHub'), link('btn', P.linkedin, 'LinkedIn')),
        h('button', { class: 'btn ghost', type: 'button', id: 'contact-open', 'aria-expanded': 'false', 'aria-controls': 'contact-form' }, 'Or send a message here'),
        h('form', { class: 'contact-form', id: 'contact-form', hidden: '', novalidate: '' },
          h('label', { for: 'cf-name' }, 'Your name'), h('input', { id: 'cf-name', name: 'name', maxlength: '80', required: '', autocomplete: 'name' }),
          h('label', { for: 'cf-email' }, 'Your email'), h('input', { id: 'cf-email', name: 'email', type: 'email', maxlength: '200', required: '', autocomplete: 'email' }),
          h('label', { for: 'cf-msg' }, 'Message'), h('textarea', { id: 'cf-msg', name: 'message', rows: '5', minlength: '10', maxlength: '4000', required: '' }),
          // Hidden from people, tempting for bots.
          h('div', { class: 'hp', 'aria-hidden': 'true' }, h('label', { for: 'cf-web' }, 'Website'), h('input', { id: 'cf-web', name: 'website', tabindex: '-1', autocomplete: 'off' })),
          h('div', { id: 'cf-turnstile' }),
          h('button', { class: 'btn primary', type: 'submit' }, 'Send message'),
          h('p', { class: 'meta', id: 'cf-status', role: 'status' })))),
      ch.shape, ch.color);
  }

  root.append(h('footer', {},
    h('span', {}, `© ${new Date().getFullYear()} ${P.name}`),
    h('span', { class: 'foot-fun' },
      h('button', { class: 'link-btn game-btn', type: 'button' }, 'Play Guess the Stack'),
      h('button', { class: 'link-btn term-btn', type: 'button', 'aria-keyshortcuts': '`' }, 'Terminal (`)'))));
  return scenes;
}
