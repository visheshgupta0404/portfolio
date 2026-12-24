import { SECURITY_HEADERS } from './http';

/** Someone opened an address with no page behind it. Missing files (anything with an extension) and scripts keep the plain answer. */
export const isLost = (req: Request, path: string, status: number): boolean =>
  status === 404 && (req.method === 'GET' || req.method === 'HEAD') && !path.startsWith('/api/') && !path.startsWith('/assets/') && !path.startsWith('/files/')
  && !/\.[a-z0-9]{1,8}$/i.test(path) && (req.headers.get('Accept') ?? '').includes('text/html');

const CSP = "default-src 'none'; style-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

/** Nothing from the address is repeated on the page, so there is nothing to escape. */
export const LOST = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Wrong apartment · Vishesh Gupta</title>
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/lost.css">
</head>
<body>
<main>
  <div class="door" aria-hidden="true"><span class="lamp"></span><span class="plate">404</span><span class="knob"></span><span class="mat">Oops</span></div>
  <div class="say">
    <h1>Wrong apartment</h1>
    <p>Nobody lives at this address. Vishesh’s place is just down the hall.</p>
    <p class="go"><a class="btn primary" href="/">Go to the front door</a><a class="btn" href="/resume">One-page summary</a></p>
  </div>
</main>
</body>
</html>`;

export const lostPage = (req: Request): Response => new Response(req.method === 'HEAD' ? null : LOST, {
  status: 404, headers: { ...SECURITY_HEADERS, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
});
