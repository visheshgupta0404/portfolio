/**
 * Hidden ways to open the editor's sign-in box (no visible link, no /admin):
 *  - the secret ring: press the front doorbell 5 times (calls the function this returns)
 *  - tap the "VG" logo 5 times quickly
 *  - Ctrl + Shift + E
 *  - the private path (a Worker secret) which redirects to /#editor
 * Hiding is only a convenience layer: every editor API call needs a passkey session.
 */
export function setupEditorEntry() {
  let opening = false;
  const open = async () => {
    if (opening) return;
    opening = true;
    try {
      const { openLogin } = await import('./login');
      await openLogin();
    } finally {
      opening = false;
    }
  };

  let taps: number[] = [];
  document.querySelector('.brand')?.addEventListener('click', () => {
    const now = performance.now();
    taps = [...taps.filter((t) => now - t < 2500), now];
    if (taps.length >= 5) { taps = []; open(); }
  });
  addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.shiftKey && !e.altKey && e.key.toLowerCase() === 'e') { e.preventDefault(); open(); }
  });
  const fromHash = () => {
    if (location.hash === '#editor') {
      history.replaceState(null, '', location.pathname + location.search);
      open();
    }
  };
  addEventListener('hashchange', fromHash);
  fromHash();
  return open;
}
