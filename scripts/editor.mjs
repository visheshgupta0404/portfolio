// Opens your private editor, already signed in: `npm run editor`
// Makes a one-time link (works once, for 10 minutes), stores only its hash in your own Cloudflare database,
// and opens it in your browser. Nothing secret is printed or saved.
import { createHash, randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const SITE = 'https://portfolio.visheshg990.workers.dev';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), cli = join(root, 'node_modules', 'wrangler', 'bin', 'wrangler.js');

const token = randomBytes(32).toString('base64url');
const hash = createHash('sha256').update(token).digest('hex');
// Also clears the "too many tries" lock: whoever runs this already owns the Cloudflare account.
const sql = `DELETE FROM rate_limits WHERE key LIKE 'login:%' OR key LIKE 'link:%'; DELETE FROM login_links; INSERT INTO login_links (token_hash, expires_at) VALUES ('${hash}', datetime('now', '+10 minutes'));`;

console.log('\nOpening your editor…');
const code = await new Promise((done) => {
  const p = spawn(process.execPath, [cli, 'd1', 'execute', 'portfolio', '--remote', '--yes', '--command', sql], { cwd: root, stdio: 'ignore' });
  p.on('close', done); p.on('error', () => done(1));
});
if (code !== 0) { console.error('\nCould not reach your Cloudflare account. Run `npx wrangler login` once, then try again.\n'); process.exit(1); }

const url = `${SITE}/#editor=${token}`;
const [cmd, args] = process.platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
const opened = await new Promise((done) => { const p = spawn(cmd, args, { stdio: 'ignore', detached: true }); p.on('error', () => done(false)); p.on('spawn', () => { p.unref(); done(true); }); });
console.log(opened
  ? '\nDone. Your browser is open on the editor.\nFirst time on this device? Press "Add my fingerprint" there. After that you never need this command:\nopen your site, press Ctrl + Shift + E, and touch the sensor.\n'
  : '\nCould not open your browser, so nothing was signed in. Try again.\n');
