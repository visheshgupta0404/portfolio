/**
 * Privacy-friendly counters: no cookies, no IDs, no third parties. Honours Do-Not-Track / GPC.
 * Each call is a tiny POST to this site's own Worker; failures are ignored.
 */
const off = navigator.doNotTrack === '1' || (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
const seen = new Set<string>();

export function track(name: string, label = '', once = false) {
  if (off) return;
  const k = `${name}:${label}`;
  if (once && seen.has(k)) return;
  seen.add(k);
  void fetch('/api/event', {
    method: 'POST', keepalive: true, credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-PF': '1' },
    body: JSON.stringify({ name, label }),
  }).catch(() => {});
}

export function setupTracking() {
  track('view', location.pathname);
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest('a');
    if (!a) return;
    const href = a.getAttribute('href') ?? '';
    if (/resume|\.pdf/i.test(href) || a.textContent === 'Resume') track('resume');
    else if (href.startsWith('mailto:')) track('contact', 'email');
    else if (href.includes('github.com')) track('link', 'github');
    else if (href.includes('linkedin.com')) track('link', 'linkedin');
  });
}
