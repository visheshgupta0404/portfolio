// One-time setup of your private editor. Run it yourself: `npm run setup-editor`
// Makes the sign-in keys, stores them in Cloudflare, and shows a QR code for your authenticator app.
// Nothing is written to disk. The keys appear once, in this window only.
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { renderUnicodeCompact } from 'uqr';

const SITE = 'https://portfolio.visheshg990.workers.dev';
const NAMES = ['SETUP_CODE', 'TOTP_SECRET', 'EDITOR_PATH'];
const reset = process.argv.includes('--reset'), dry = process.argv.includes('--dry-run');
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), cli = join(root, 'node_modules', 'wrangler', 'bin', 'wrangler.js');

/** Runs wrangler without a shell; values go in through stdin, never on a command line. */
const wrangler = (args, input) => new Promise((done) => {
  const p = spawn(process.execPath, [cli, ...args], { cwd: root, stdio: ['pipe', 'pipe', 'pipe'] });
  let out = '', err = '';
  p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (err += d));
  p.on('close', (code) => done({ code, out, err }));
  p.stdin.end(input ?? '');
});

const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const base32 = (buf) => { let bits = 0, val = 0, out = ''; for (const b of buf) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += A[(val >>> (bits - 5)) & 31]; bits -= 5; } } return bits ? out + A[(val << (5 - bits)) & 31] : out; };
const words = randomBytes(15).toString('hex').match(/.{5}/g).join('-');   // 120 bits, easy to copy by hand

if (!dry) {
  console.log('\nChecking Cloudflare…');
  const list = await wrangler(['secret', 'list']);
  if (list.code !== 0) { console.error('\nCould not reach your Cloudflare account. Run `npx wrangler login` once, then try again.\n'); process.exit(1); }
  if (!reset && NAMES.some((n) => list.out.includes(`"${n}"`))) {
    console.error('\nThe editor is already set up, so nothing was changed.\nLost your keys? Run `npm run setup-editor -- --reset` to replace them (your fingerprint sign-ins keep working).\n'); process.exit(1);
  }
}
const secrets = { SETUP_CODE: words, TOTP_SECRET: base32(randomBytes(20)), EDITOR_PATH: `e-${randomBytes(6).toString('hex')}` };
if (!dry) {
  const put = await wrangler(['secret', 'bulk'], JSON.stringify(secrets));
  if (put.code !== 0) { console.error('\nCloudflare did not accept the keys, so nothing was set up. Try again in a minute.\n'); process.exit(1); }
}
console.log(`
${dry ? 'PRACTICE RUN: nothing was stored, these keys do not work.' : 'Done: your editor is ready.'}

1) Scan this with Google Authenticator (or any authenticator app):

${renderUnicodeCompact(`otpauth://totp/Portfolio:owner?secret=${secrets.TOTP_SECRET}&issuer=Portfolio`, { border: 2 })}
   Can't scan? Type this key in: ${secrets.TOTP_SECRET}

2) Save this setup code in your password manager:

   ${secrets.SETUP_CODE}

3) Open ${SITE} and ring the doorbell 5 times.
   Choose "First time here, or lost your device?", then enter the setup code and the 6 digits from the app.
   In the editor press "Add my fingerprint". From then on your fingerprint or PIN is enough.

Private link, if you ever want one: ${SITE}/${secrets.EDITOR_PATH}
Clear this window when you are done:  cls
`);
