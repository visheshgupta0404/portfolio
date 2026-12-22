/**
 * Hidden ways to open the editor's sign-in box (no visible link, no /admin):
 *  - the secret ring: press the front doorbell 5 times (calls the function this returns)
 *  - tap the "VG" logo 5 times quickly
 *  - Ctrl + Shift + E
 *  - the private path (a Worker secret) which redirects to /#editor
 *  - a one-time link (/#editor=…) from `npm run editor` or the phone QR code
 * Hiding is only a convenience layer: every editor API call needs a session that passed both locks: a known browser, link or fingerprint, and then the password.
 */
export function setupEditorEntry() {
  let opening = false;
  const open = async (link?: string) => {
    if (opening) return;
    opening = true;
    try {
      const login = await import('./login');
      await (link ? login.openLink(link) : login.openLogin());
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
    const m = location.hash.match(/^#editor(?:=([A-Za-z0-9_-]{43}))?$/);
    if (m) {
      history.replaceState(null, '', location.pathname + location.search);   // the link never stays in the address bar
      void open(m[1]);
    }
  };
  addEventListener('hashchange', fromHash);
  fromHash();
  return () => open();
}
