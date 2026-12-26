import type { Env } from './env';
import { randomToken } from './crypto';

const known = new WeakMap<D1Database, { day: string; salt: string }>();

/**
 * A random value that exists for one day only (UTC). Addresses are always scrambled with it, so once the day is over
 * nobody, the owner included, can work out who was here. The first visit of a new day also clears what the old days left behind.
 */
export async function daySalt(env: Env): Promise<string> {
  const day = new Date().toISOString().slice(0, 10), now = known.get(env.DB);
  if (now?.day === day) return now.salt;
  const read = async () => (await env.DB.prepare('SELECT salt FROM salts WHERE day = ?').bind(day).first<{ salt: string }>())?.salt;
  let salt = await read();
  if (!salt) {
    await env.DB.batch([
      env.DB.prepare('INSERT OR IGNORE INTO salts (day, salt) VALUES (?, ?)').bind(day, randomToken(24)),
      env.DB.prepare('DELETE FROM salts WHERE day < ?').bind(day),
      env.DB.prepare('DELETE FROM visitors WHERE day < ?').bind(day),
      env.DB.prepare('DELETE FROM rate_limits WHERE window_start < ?').bind(Math.floor(Date.now() / 1000) - 2 * 86400),   // no limit looks back further than one day
    ]);
    salt = (await read())!;
  }
  known.set(env.DB, { day, salt });
  return salt;
}
