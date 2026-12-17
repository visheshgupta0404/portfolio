# Security

- Report a vulnerability privately via GitHub's "Report a vulnerability" (Security tab). Please don't open a public issue.
- Secrets never live in this repo. The browser receives no keys at all. The database is reachable only through the Worker, and secrets are Worker secrets (`wrangler secret put`).
- All database tables use row-level security: public read of visible rows only; writes require the owner account with 2FA.
- The site ships strict security headers (CSP, HSTS, frame-ancestors none); see `public/_headers` and `worker/http.ts`.
