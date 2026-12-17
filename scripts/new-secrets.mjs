// Generates your editor sign-in secrets. Run it yourself: `npm run secrets`
// Nothing is saved or sent anywhere; copy each value into Cloudflare with `npx wrangler secret put <NAME>`.
import { randomBytes } from 'node:crypto';

const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const base32 = (buf) => { let bits = 0, val = 0, out = ''; for (const b of buf) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += A[(val >>> (bits - 5)) & 31]; bits -= 5; } } return bits ? out + A[(val << (5 - bits)) & 31] : out; };

const setup = randomBytes(18).toString('base64url');
const totp = base32(randomBytes(20));
const path = `e-${randomBytes(6).toString('hex')}`;

console.log(`
Store these three in your password manager first, then add them to Cloudflare:

  SETUP_CODE   ${setup}
  TOTP_SECRET  ${totp}
  EDITOR_PATH  ${path}

1) Authenticator app (Google Authenticator, Microsoft Authenticator, 2FAS...):
   Add account -> "Enter a setup key" -> name "Portfolio", key = the TOTP_SECRET above, time-based.
   (or open this link on the phone: otpauth://totp/Portfolio:owner?secret=${totp}&issuer=Portfolio)

2) Cloudflare (run each, paste the value when asked):
   npx wrangler secret put SETUP_CODE
   npx wrangler secret put TOTP_SECRET
   npx wrangler secret put EDITOR_PATH

Then open https://<your-site>/${path}, choose "Use backup code", sign in, and add a passkey in Security.
`);
