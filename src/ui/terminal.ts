import type { Content } from '../data/types';
import { safeUrl } from '../data/source';
import { h } from '../story/render';
import { track } from './track';

export interface TerminalHooks { game: () => void; /** Changes the look; may answer with a line to show. */
  theme: () => string | void;
  /** Travels to a project. `false`: it has no place on this page. */
  go: (id: string, slug: string) => boolean | void; sound?: () => void; morph: (spec: string | null) => void;
  /** Words that are not in the help. Answers with a line to show when it knows one. */
  whisper?: (word: string) => string | void }

/** A small pretend shell for people who prefer typing. Output is plain text only. */
export function openTerminal(c: Content, hooks: TerminalHooks) {
  const old = document.querySelector<HTMLDialogElement>('dialog.term'); if (old?.open) return; old?.remove();
  const out = h('div', { class: 'term-out', role: 'log', 'aria-live': 'polite' });
  const input = h('input', { class: 'term-in', id: 'term-in', name: 'command', 'aria-label': 'Terminal command', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off' }) as HTMLInputElement;
  const user = (c.profile.github.split('/').filter(Boolean).pop() ?? 'guest').toLowerCase();
  const prompt = `guest@${user}:~$`;
  const dlg = h('dialog', { class: 'term', 'aria-label': 'Terminal' },
    h('div', { class: 'term-bar' }, h('span', {}, `${user} — terminal`), h('button', { type: 'button', class: 'deep-close', 'aria-label': 'Close terminal' }, '×')),
    out, h('label', { class: 'term-line' }, h('span', { class: 'term-prompt' }, prompt), input)) as HTMLDialogElement;
  const close = () => { dlg.close(); dlg.remove(); };
  dlg.addEventListener('close', () => { dlg.remove(); hooks.morph(null); });
  dlg.querySelector('.deep-close')!.addEventListener('click', close);
  dlg.addEventListener('click', () => input.focus());

  /** Everything the terminal shows goes through here, so the newest line is always in view. */
  const show = (...rows: Node[]) => { out.append(...rows); out.scrollTop = out.scrollHeight; };
  const print = (...lines: string[]) => show(...lines.map((l) => h('div', {}, l)));
  const link = (label: string, url: string | undefined) => {
    const u = safeUrl(url);
    if (!u) return print(`${label}: not available`);
    const a = h('a', { href: u, target: '_blank', rel: 'noopener noreferrer' }, u);
    show(h('div', {}, `${label}: `, a));
  };
  const projects = c.projects;
  const find = (q: string) => projects.find((p) => p.slug === q.toLowerCase() || p.title.toLowerCase() === q.toLowerCase());

  const commands: Record<string, { help: string; run: (args: string[]) => void }> = {
    help: { help: 'list commands', run: () => print(...Object.entries(commands).map(([k, v]) => `  ${k.padEnd(10)} ${v.help}`)) },
    whoami: { help: 'about me', run: () => print(`${c.profile.name} — ${c.profile.headline}`, c.profile.tagline, `📍 ${c.profile.location}`) },
    ls: { help: 'list projects', run: () => print(...projects.map((p) => `  ${p.slug.padEnd(18)} ${p.subtitle}`)) },
    cat: {
      help: 'cat <project>  read a project', run: ([q]) => {
        const p = q && find(q);
        if (!p) return print(q ? `cat: ${q}: no such project (try ls)` : 'usage: cat <project>');
        print(`# ${p.title}`, p.subtitle, '', p.hook, p.body, '', `stack: ${p.tech.join(', ')}`);
        if (p.github) link('code', p.github);
        hooks.morph(p.shape);
      },
    },
    open: {
      help: 'open <project>  jump to it on the page', run: ([q]) => {
        const p = q && find(q);
        if (!p) return print(q ? `open: ${q}: no such project (try ls)` : 'usage: open <project>');
        if (hooks.go(projects.indexOf(p) === 0 ? 'projects' : `p-${p.slug}`, p.slug) === false) return print(`open: ${p.slug} is not on the tour. Try cat ${p.slug}`);
        close();
      },
    },
    skills: { help: 'what I work with', run: () => print(c.skills.join(' · ')) },
    contact: { help: 'how to reach me', run: () => { link('email', `mailto:${c.profile.email}`); link('linkedin', c.profile.linkedin); } },
    resume: { help: 'open my resume', run: () => { const u = safeUrl(c.profile.resume); if (!u) return print('resume: coming soon — try contact'); window.open(u, '_blank', 'noopener,noreferrer'); print('opening resume…'); } },
    github: { help: 'my GitHub', run: () => link('github', c.profile.github) },
    game: { help: 'play Guess the Stack', run: () => { close(); hooks.game(); } },
    theme: { help: 'bright or night', run: () => print(hooks.theme() || 'theme switched') },
    ...(hooks.sound ? { sound: { help: 'toggle ambient sound', run: () => { hooks.sound!(); print('sound toggled'); } } } : {}),
    echo: { help: 'echo <text>', run: (a) => { print(a.join(' ')); hooks.morph(a.length ? `text:${a.join(' ').slice(0, 24)}` : null); } },
    clear: { help: 'clear the screen', run: () => out.replaceChildren() },
    exit: { help: 'close the terminal', run: close },
  };
  const eggs: Record<string, string> = {
    sudo: 'Nice try. This incident has been reported… to nobody.',
    'rm': 'Permission denied: these projects took too long to build.',
    'hire-me': 'Best command so far. Type `contact`.',
    vim: 'You are now stuck forever. (Kidding. Type exit.)',
  };

  const history: string[] = [];
  let hi = 0;
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' && history.length) { hi = Math.max(0, hi - 1); input.value = history[hi]; e.preventDefault(); return; }
    if (e.key === 'ArrowDown' && history.length) { hi = Math.min(history.length, hi + 1); input.value = history[hi] ?? ''; e.preventDefault(); return; }
    if (e.key === 'Tab') {
      e.preventDefault();
      const [cmd, arg = ''] = input.value.split(/\s+/);
      if (input.value.includes(' ')) { const m = projects.find((p) => p.slug.startsWith(arg)); if (m) input.value = `${cmd} ${m.slug}`; }
      else { const m = Object.keys(commands).find((k) => k.startsWith(cmd)); if (m) input.value = m; }
      return;
    }
    if (e.key !== 'Enter') return;
    e.preventDefault();   // the same press must not also push the first button of what it opens
    const line = input.value.trim().slice(0, 200);
    input.value = '';
    print(`${prompt} ${line}`);
    if (!line) return;
    history.push(line); hi = history.length;
    const [cmd, ...args] = line.split(/\s+/);
    const name = cmd.toLowerCase(); let heard: string | void;
    if (Object.hasOwn(commands, name)) commands[name].run(args);
    else if (Object.hasOwn(eggs, name)) print(eggs[name]);
    else if ((heard = hooks.whisper?.(name))) print(heard);
    else print(`${cmd}: command not found. Type help.`);
  });

  document.body.append(dlg);
  dlg.showModal();
  print(`Welcome. Type help to see commands, Tab to complete.`);
  input.focus();
  track('egg', 'terminal');
}
