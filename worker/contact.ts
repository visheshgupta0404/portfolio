import type { Env } from './env';
import { error, json } from './http';
import { readJson } from './auth';
import { allow, clientKey } from './session';

interface Body { name?: unknown; email?: unknown; message?: unknown; website?: unknown; elapsed?: unknown; turnstile?: unknown }
const EMAIL = /^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]{2,}$/;
const oneLine = (s: string) => s.replace(/[\r\n\t]+/g, ' ').trim();

async function turnstileOk(env: Env, token: string, ip: string | null): Promise<boolean> {
  const fd = new FormData();
  fd.append('secret', env.TURNSTILE_SECRET!);
  fd.append('response', token);
  if (ip) fd.append('remoteip', ip);
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: fd });
  const d = (await r.json()) as { success?: boolean };
  return d.success === true;
}

async function notify(env: Env, to: string, m: { name: string; email: string; message: string }) {
  if (!env.RESEND_API_KEY) return;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: 'Portfolio <onboarding@resend.dev>', to: [to], reply_to: m.email,
      subject: `Portfolio message from ${m.name}`.slice(0, 120),
      text: `${m.message}\n\n— ${m.name} <${m.email}>`,       // plain text only, never HTML
    }),
  });
  if (!res.ok) console.warn('resend', res.status);
}

/** POST /api/contact (CSRF-checked by the router). */
export async function contact(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const ip = await clientKey(req, env), tooMany = () => error(429, 'Too many messages. Please email me directly instead.');
  if (!(await allow(env, `contact-try:${ip}`, 20, 3600))) return tooMany();   // mistakes are fine, a flood is not
  const b = await readJson<Body>(req, 8192);
  if (!b) return error(400, 'invalid request');
  // Bots fill hidden fields and submit instantly. Pretend success so they learn nothing.
  if ((typeof b.website === 'string' && b.website !== '') || !(Number(b.elapsed) >= 3000)) return json({ ok: true });

  const name = oneLine(String(b.name ?? '')).slice(0, 80);
  const email = oneLine(String(b.email ?? '')).slice(0, 200);
  const message = String(b.message ?? '').replace(/\r\n/g, '\n').trim();
  if (!name || !EMAIL.test(email) || message.length < 10 || message.length > 4000) {
    return error(400, 'Please add your name, a valid email and a message of at least 10 characters.');
  }
  if (env.TURNSTILE_SECRET) {
    const token = typeof b.turnstile === 'string' ? b.turnstile.slice(0, 2048) : '';
    if (!token || !(await turnstileOk(env, token, req.headers.get('CF-Connecting-IP')))) return error(400, 'Verification failed. Please try again.');
  }
  // Only messages that are really sent count here, so a typing mistake never uses one up.
  if (!(await allow(env, `contact:${ip}`, 3, 3600)) || !(await allow(env, 'contact:all', 40, 86400))) return tooMany();
  await env.DB.prepare('INSERT INTO messages (name, email, body) VALUES (?, ?, ?)').bind(name, email, message).run();
  const to = env.CONTACT_TO ?? (await env.DB.prepare('SELECT email FROM profile WHERE id = 1').first<{ email: string }>())?.email;
  if (to) ctx.waitUntil(notify(env, to, { name, email, message }));
  return json({ ok: true }, 201);
}
