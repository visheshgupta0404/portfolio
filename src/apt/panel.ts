/** A small dialog with a title, a line of text and buttons (used by the smart speaker). Text only, no HTML. */
export function openPanel(title: string, text: string, actions: { label: string; run: () => void }[]) {
  const list = document.createElement('div'); list.className = 'a-panel-list';
  show(title, text, list, (close) => {
    for (const a of actions) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = a.label;
      b.addEventListener('click', () => { close(); a.run(); });
      list.append(b);
    }
  });
}

/** The journey, step by step, on one line from top to bottom. A step with `run` can be opened. */
export function openTimeline(title: string, text: string, steps: { year: string; title: string; run?: () => void }[]) {
  const list = document.createElement('ol'); list.className = 'a-time';
  show(title, text, list, (close) => {
    for (const s of steps) {
      const li = document.createElement('li'), year = document.createElement('span'), what = document.createElement(s.run ? 'button' : 'span');
      year.className = 'a-time-y'; year.textContent = s.year; what.className = 'a-time-t'; what.textContent = s.run ? `${s.title} →` : s.title;
      if (s.run) { (what as HTMLButtonElement).type = 'button'; what.addEventListener('click', () => { close(); s.run!(); }); }
      li.append(year, what); list.append(li);
    }
  });
}

function show(title: string, text: string, list: HTMLElement, fill: (close: () => void) => void) {
  document.querySelector('dialog.a-panel')?.remove();
  const dlg = document.createElement('dialog'); dlg.className = 'a-panel';
  dlg.setAttribute('aria-label', title);
  const h = document.createElement('h2'); h.textContent = title;
  const p = document.createElement('p'); p.textContent = text;
  fill(() => dlg.close());
  const x = document.createElement('button'); x.type = 'button'; x.className = 'a-panel-x'; x.setAttribute('aria-label', 'Close'); x.textContent = '×';
  x.addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', () => dlg.remove());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.append(x, h, p, list);
  document.body.append(dlg);
  dlg.showModal();
  (list.querySelector('button') ?? x).focus();
}
