import { h } from '../story/render';

export interface Command { label: string; hint?: string; group: string; run: () => void }

/** Ctrl+K / ⌘K command palette. Plain text only; nothing typed here is ever executed or sent anywhere. */
export function setupPalette(commands: () => Command[]) {
  const input = h('input', {
    class: 'pal-input', type: 'text', placeholder: 'Search projects, sections, actions…', 'aria-label': 'Search commands',
    autocomplete: 'off', spellcheck: 'false', maxlength: '60', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'pal-list',
  }) as HTMLInputElement;
  const list = h('ul', { class: 'pal-list', id: 'pal-list', role: 'listbox' });
  const box = h('div', { class: 'pal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Command palette' },
    input, list, h('p', { class: 'pal-foot' }, '↑↓ to move · Enter to run · Esc to close'));
  const backdrop = h('div', { class: 'pal-backdrop', hidden: '' }, box);
  document.body.append(backdrop);

  let items: Command[] = [];
  let sel = 0;
  let lastFocus: Element | null = null;

  const render = () => {
    const q = input.value.trim().toLowerCase();
    items = commands().filter((c) => !q || `${c.label} ${c.group} ${c.hint ?? ''}`.toLowerCase().includes(q));
    sel = Math.min(sel, Math.max(0, items.length - 1));
    list.replaceChildren(...items.map((c, i) => {
      const li = h('li', { role: 'option', id: `pal-${i}`, 'aria-selected': String(i === sel), class: i === sel ? 'sel' : '' },
        h('span', { class: 'pal-group' }, c.group), h('span', {}, c.label), c.hint ? h('kbd', {}, c.hint) : null);
      li.addEventListener('pointerenter', () => { sel = i; mark(); });
      li.addEventListener('click', () => run(i));
      return li;
    }));
    if (!items.length) list.append(h('li', { class: 'pal-empty' }, 'No matches'));
    input.setAttribute('aria-activedescendant', items.length ? `pal-${sel}` : '');
  };
  const mark = () => {
    list.querySelectorAll('[role=option]').forEach((li, i) => {
      li.classList.toggle('sel', i === sel);
      li.setAttribute('aria-selected', String(i === sel));
      if (i === sel) li.scrollIntoView({ block: 'nearest' });
    });
    input.setAttribute('aria-activedescendant', `pal-${sel}`);
  };
  const open = () => {
    lastFocus = document.activeElement;
    backdrop.hidden = false;
    input.value = '';
    sel = 0;
    render();
    requestAnimationFrame(() => { backdrop.classList.add('show'); input.focus(); });
  };
  const close = () => {
    backdrop.classList.remove('show');
    setTimeout(() => { backdrop.hidden = true; }, 200);
    (lastFocus as HTMLElement | null)?.focus?.();
  };
  const run = (i: number) => { const c = items[i]; if (!c) return; close(); setTimeout(c.run, 60); };

  input.addEventListener('input', () => { sel = 0; render(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { sel = (sel + 1) % Math.max(1, items.length); mark(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = (sel - 1 + items.length) % Math.max(1, items.length); mark(); e.preventDefault(); }
    else if (e.key === 'Enter') { run(sel); e.preventDefault(); }
    else if (e.key === 'Escape') close();
    else if (e.key === 'Tab') e.preventDefault();          // keep focus inside the dialog
  });
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
  addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (backdrop.hidden) open(); else close();
    }
  });
  return { open };
}
