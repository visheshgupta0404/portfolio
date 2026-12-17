/** Sends real JavaScript errors to this site's own Worker (no third party), at most 5 per page view. */
export function setupErrorReporting() {
  let sent = 0;
  const seen = new Set<string>();
  const send = (message: string, source: string, stack: string) => {
    const k = `${message}|${source}`;
    if (sent >= 5 || seen.has(k) || /ResizeObserver loop|Script error\.?$/.test(message)) return;
    seen.add(k); sent++;
    void fetch('/api/error', {
      method: 'POST', keepalive: true, credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-PF': '1' },
      body: JSON.stringify({ message: message.slice(0, 300), source: source.split(/[?#]/)[0].slice(0, 200), stack: stack.slice(0, 1500) }),
    }).catch(() => {});
  };
  addEventListener('error', (e) => { if (e.message) send(e.message, e.filename || location.pathname, e.error?.stack ?? `${e.lineno}:${e.colno}`); });
  addEventListener('unhandledrejection', (e) => {
    const r = e.reason;
    send(r instanceof Error ? r.message : String(r).slice(0, 300), location.pathname, r instanceof Error ? r.stack ?? '' : '');
  });
}
