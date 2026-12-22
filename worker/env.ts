export interface Env {
  DB: D1Database;
  FILES: KVNamespace;
  ASSETS: Fetcher;
  /** Private path that opens the editor, e.g. "my-door-7f3k". `wrangler secret put EDITOR_PATH` */
  EDITOR_PATH?: string;
  /** Optional read-only GitHub token (better commit graph + higher rate limit). */
  GITHUB_TOKEN?: string;
  /** Optional Cloudflare Turnstile keys for the contact form (site key is public). */
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET?: string;
  /** Optional Resend API key: emails you when someone uses the contact form. */
  RESEND_API_KEY?: string;
  /** Where contact emails go (defaults to the profile email). */
  CONTACT_TO?: string;
}
