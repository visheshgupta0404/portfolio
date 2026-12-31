# Launch checklist

Live site: https://visheshgupta.pages.dev (short address) and https://portfolio.visheshg990.workers.dev (the first one, still works)

One site, two addresses: the short one is a small Cloudflare Pages project (`front/`) that passes every request to the Worker, so `npm run deploy` updates both. `npm run deploy:address` is only needed when `front/` changes. The private editor opens at the first address only.

Run every command from the `portfolio` folder.

## 1. Open your private editor (1 minute, once)

1. Run:
   ```powershell
   npm run editor
   ```
   Your browser opens the site. **Choose your password** (at least 10 characters).

That browser is now remembered. From then on: open the site in it, press **Ctrl + Shift + E** (or ring the doorbell 5 times) and type your password.
Use `npm run editor:chrome` to set up Chrome when it is not your default browser.

- **On your phone:** in the editor choose **Security → Use another browser or phone** and scan the QR code.
- **Lost a device?** Remove it in **Security**.
- **Forgot the password?** Run `npm run new-password` and choose a new one. It signs out every device.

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
| Bot check on contact form | Cloudflare dashboard → Turnstile → add widget for `visheshgupta.pages.dev` and `portfolio.visheshg990.workers.dev`, then `npx wrangler secret put TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET` |
| Email when someone writes | Free Resend account → API key → `npx wrangler secret put RESEND_API_KEY` |
| Uptime alerts | Free UptimeRobot (or similar) monitor on `https://visheshgupta.pages.dev/api/health` |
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
