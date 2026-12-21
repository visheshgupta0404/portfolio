/** A small dialog with a title, a line of text and buttons (used by the smart speaker). Text only, no HTML. */
export function openPanel(title: string, text: string, actions: { label: string; run: () => void }[]) {
  document.querySelector('dialog.a-panel')?.remove();
  const dlg = document.createElement('dialog'); dlg.className = 'a-panel';
  dlg.setAttribute('aria-label', title);
  const h = document.createElement('h2'); h.textContent = title;
  const p = document.createElement('p'); p.textContent = text;
  const list = document.createElement('div'); list.className = 'a-panel-list';
  for (const a of actions) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = a.label;
    b.addEventListener('click', () => { dlg.close(); a.run(); });
    list.append(b);
  }
  const x = document.createElement('button'); x.type = 'button'; x.className = 'a-panel-x'; x.setAttribute('aria-label', 'Close'); x.textContent = '×';
  x.addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', () => dlg.remove());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.append(x, h, p, list);
  document.body.append(dlg);
  dlg.showModal();
  (list.querySelector('button') as HTMLButtonElement | null)?.focus();
}
