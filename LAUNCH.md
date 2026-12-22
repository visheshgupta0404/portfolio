# Launch checklist

Live site: https://portfolio.visheshg990.workers.dev

Until step 1 is done, the editor cannot be opened by anyone (sign-in answers "not configured").
Run every command from the `portfolio` folder.

## 1. Turn on your private editor (10 minutes, once)

1. In this folder, run:
   ```powershell
   npm run setup-editor
   ```
   It makes your sign-in keys, stores them in Cloudflare for you, and shows a QR code. The keys appear only on your screen.
2. Scan the QR code with an authenticator app (Google Authenticator, Microsoft Authenticator, 2FAS…), and save the setup code in your password manager.
3. Open the site and **ring the doorbell 5 times**. Choose **First time here, or lost your device?**, then enter the setup code and the 6 digits from the app.
4. Press **Add my fingerprint**. Do this once on your laptop and once on your phone. From then on your fingerprint, face or PIN is enough.

Lost the keys? `npm run setup-editor -- --reset` makes new ones.

## 2. Change your résumé, links or projects

Ring the doorbell 5 times and sign in. The **Update** screen has all three:

- **Résumé**: choose the new PDF. It goes live at once, and its first page appears on the contact-room wall. You get a warning first if it shows a phone number.
- **Links**: change a field and press Save.
- **Projects**: edit, add, hide or reorder them. The first five that are ticked get a screen in the Project room. Upload the picture right in the form.

Every change can be taken back under **Undo**.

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
