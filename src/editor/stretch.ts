const ROUNDS = 600_000;
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export const newSalt = () => b64(crypto.getRandomValues(new Uint8Array(16)));

/** Stretches the password on this device. Only the result is sent, so the password itself never leaves the browser. */
export async function stretch(password: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  return b64(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(salt), iterations: ROUNDS }, key, 256)));
}

/** Why a new password is too weak, or '' if it is fine. */
export function weakness(password: string): string {
  if (password.length < 10) return 'Use at least 10 characters. Three random words work well.';
  if (password.length > 200) return 'That is too long. Use 200 characters or fewer.';
  if (new Set(password.toLowerCase()).size < 5 || /password|qwerty|12345|portfolio|vishesh|letmein|admin/i.test(password)) return 'That is easy to guess. Avoid your name, “password” and 12345.';
  return '';
}
