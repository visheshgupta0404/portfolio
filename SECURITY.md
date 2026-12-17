# Security

- Report a vulnerability privately via GitHub's "Report a vulnerability" (Security tab). Please don't open a public issue.
- Secrets never live in this repo. Browser code only ever receives the public Supabase anon key; all other keys are server-side environment variables.
- All database tables use row-level security: public read of visible rows only; writes require the owner account with 2FA.
- The site ships strict security headers (CSP, HSTS, frame-ancestors none); see `vercel.json`.
