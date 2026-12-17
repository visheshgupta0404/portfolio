import { track } from './track';

declare global {
  interface Window { turnstile?: { render: (el: HTMLElement, o: { sitekey: string; theme?: string; callback?: (t: string) => void }) => string; reset: (id?: string) => void } }
}

/** Contact form: honeypot + time check + Worker rate limit, and Cloudflare Turnstile when configured. */
export function setupContact(siteKey: string) {
  const open = document.getElementById('contact-open');
  const form = document.getElementById('contact-form') as HTMLFormElement | null;
  if (!open || !form) return;
  const status = document.getElementById('cf-status')!;
  const opened = { at: 0 };
  let token = '';
  let widget: string | undefined;

  open.addEventListener('click', () => {
    form.hidden = !form.hidden;
    open.setAttribute('aria-expanded', String(!form.hidden));
    if (form.hidden) return;
    opened.at ||= performance.now();
    (form.querySelector('#cf-name') as HTMLInputElement).focus();
    if (siteKey && !document.getElementById('ts-script')) {
      const s = document.createElement('script');
      s.id = 'ts-script';
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.onload = () => {
        widget = window.turnstile?.render(document.getElementById('cf-turnstile')!, {
          sitekey: siteKey, theme: document.documentElement.dataset.theme === 'light' ? 'light' : 'dark', callback: (t) => { token = t; },
        });
      };
      document.head.append(s);
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(form);
    const body = {
      name: String(f.get('name') ?? '').trim(), email: String(f.get('email') ?? '').trim(), message: String(f.get('message') ?? '').trim(),
      website: String(f.get('website') ?? ''), elapsed: Math.round(performance.now() - opened.at), turnstile: token,
    };
    if (!body.name || !/^\S+@\S+\.\S{2,}$/.test(body.email) || body.message.length < 10) {
      status.textContent = 'Please add your name, a valid email and a message of at least 10 characters.';
      return;
    }
    if (siteKey && !token) { status.textContent = 'Please complete the quick check above.'; return; }
    const btn = form.querySelector('button[type=submit]') as HTMLButtonElement;
    btn.disabled = true;
    status.textContent = 'Sending…';
    try {
      const r = await fetch('/api/contact', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-PF': '1' }, body: JSON.stringify(body),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error((d as { error?: string }).error ?? 'Could not send. Please email me instead.');
      form.reset();
      status.textContent = 'Thanks! Your message reached me. I usually reply within a day or two.';
      track('contact', 'form');
    } catch (err) {
      status.textContent = err instanceof Error ? err.message : 'Could not send. Please email me instead.';
    } finally {
      btn.disabled = false;
      token = '';
      if (widget) window.turnstile?.reset(widget);
    }
  });
}
