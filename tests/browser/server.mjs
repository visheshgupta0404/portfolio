// Serves the built site for the browser test, with the real security headers. Nothing is sent anywhere: the API answers come from the files here.
import http from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../dist/', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.bin': 'application/octet-stream' };

export function serve() {
  if (!existsSync(join(root, 'index.html'))) throw new Error('Build first: npx vite build');
  const block = readFileSync(join(root, '_headers'), 'utf8').split(/\r?\n\r?\n/)[0].split(/\r?\n/).slice(1).map((l) => l.trim()).filter(Boolean);
  const headers = Object.fromEntries(block.map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()]));
  delete headers['Strict-Transport-Security'];
  headers['Content-Security-Policy'] = headers['Content-Security-Policy'].replace('; upgrade-insecure-requests', '');   // plain http here
  const content = readFileSync(join(root, 'content.json'));
  const server = http.createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const send = (code, type, body) => { res.writeHead(code, { ...headers, 'Content-Type': type }); res.end(body); };
    if (path === '/api/content') return send(200, 'application/json', content);
    if (path === '/api/auth/session') return send(200, 'application/json', '{"admin":false,"step":"password","salt":"dGVzdA"}');   // a browser that was set up before: the editor asks for the password
    if (path === '/api/visitors') return send(200, 'application/json', '{"total":0}');
    if (path === '/api/event' || path === '/api/error') { res.writeHead(204); return res.end(); }
    if (path === '/api/github') return send(200, 'application/json', JSON.stringify({ user: 'test', repos: 1, languages: [{ name: 'Python', count: 1 }], recent: [], weeks: [1, 2, 3, 0, 4, 2, 1, 0, 3, 5, 2, 1] }));
    const file = normalize(join(root, path === '/' ? 'index.html' : path));
    if (!file.startsWith(normalize(root)) || !existsSync(file) || !statSync(file).isFile()) return send(404, 'text/plain', 'not found');
    send(200, TYPES[extname(file)] ?? 'application/octet-stream', readFileSync(file));
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done({ url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() })));
}
