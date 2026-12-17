export interface Env {
  DB: D1Database;
  FILES: KVNamespace;
  ASSETS: Fetcher;
  /** Secret used with the authenticator-app code for backup sign-in. `wrangler secret put SETUP_CODE` */
  SETUP_CODE?: string;
  /** Base32 TOTP secret for the authenticator app. `wrangler secret put TOTP_SECRET` */
  TOTP_SECRET?: string;
  /** Private path that opens the editor, e.g. "my-door-7f3k". `wrangler secret put EDITOR_PATH` */
  EDITOR_PATH?: string;
}
