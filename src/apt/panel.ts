/** A small dialog with a title, a line of text and buttons (used by the smart speaker). Text only, no HTML. `above`: something to show before the buttons. */
export function openPanel(title: string, text: string, actions: { label: string; run: () => void }[], above?: HTMLElement) {
  const list = document.createElement('div'); list.className = 'a-panel-list'; if (above) list.append(above);
  show(title, text, list, (close) => {
    for (const a of actions) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = a.label;
      b.addEventListener('click', () => { close(); a.run(); });
      list.append(b);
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
