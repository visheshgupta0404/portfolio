# Launch checklist

Live site: https://portfolio.visheshg990.workers.dev

Until step 1 is done, the editor cannot be opened by anyone (sign-in answers "not configured").
Run every command from the `portfolio` folder.

## 1. Turn on your private editor (10 minutes, once)

1. Generate your three private values. They print only on your screen:
   ```powershell
   npm run secrets
   ```
2. Save all three in your password manager (e.g. Bitwarden / Google Password Manager):
   `SETUP_CODE`, `TOTP_SECRET`, `EDITOR_PATH`.
3. Add `TOTP_SECRET` to an authenticator app (Google Authenticator, Microsoft Authenticator, 2FAS…)
   as described by the script.
4. Store them in Cloudflare. Each command asks you to paste the value:
   ```powershell
   npx wrangler secret put SETUP_CODE
   ```
   ```powershell
   npx wrangler secret put TOTP_SECRET
   ```
   ```powershell
   npx wrangler secret put EDITOR_PATH
   ```
5. Open the site, tap the **VG** logo 5 times (or Ctrl+Shift+E, or go to `/<your EDITOR_PATH>`).
   Choose **Use backup code instead**, enter the setup code and the 6-digit code.
6. In the editor go to **Security → Add a passkey on this device**. Do this on your laptop and your phone.
   From now on you sign in with your fingerprint / face; the backup code is only for emergencies.

## 2. Add your resume

Editor → **Files** → upload your PDF → **Use as resume**. The Resume buttons appear automatically.

## 3. Write your project stories (optional, recommended)

Editor → **Projects** → Edit → **Full story page**. Use `## Heading` lines and `- ` bullet lines.

## 4. Optional extras

| What | How |
|---|---|
| Exact GitHub commit graph | Create a GitHub fine-grained token with **no permissions** (public data only), then `npx wrangler secret put GITHUB_TOKEN` |
| Bot check on contact form | Cloudflare dashboard → Turnstile → add widget for `portfolio.visheshg990.workers.dev`, then `npx wrangler secret put TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET` |
| Email when someone writes | Free Resend account → API key → `npx wrangler secret put RESEND_API_KEY` |
| Uptime alerts | Free UptimeRobot (or similar) monitor on `https://portfolio.visheshg990.workers.dev/api/health` |
| Nicer address | Cloudflare dashboard → Workers → your subdomain (`visheshg990`) can be renamed, or add a custom domain later |

## Updating the site later

Content: just use the editor. Code changes:
```powershell
npm run deploy
```
New database migrations (if a future change adds one):
```powershell
npx wrangler d1 migrations apply portfolio --remote
```
