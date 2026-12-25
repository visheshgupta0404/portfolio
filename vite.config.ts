import { defineConfig, type Plugin } from 'vite';

/**
 * The apartment's code is asked for by the small script that starts the opening film. Naming its files in the page
 * lets the browser fetch them right away instead of only when that script runs.
 */
const early = (): Plugin => ({
  name: 'early-code', apply: 'build',
  transformIndexHtml: { order: 'post', handler(html, { bundle, path }) {
    if (!bundle || path !== '/index.html') return;
    const files = new Map<string, boolean>();
    const add = (f: string, later: boolean) => { const c = bundle[f]; if (files.has(f) || c?.type !== 'chunk') return; files.set(f, later); c.imports.forEach((i) => add(i, later)); };
    for (const [main, later] of [['/src/apt/main.ts', false], ['/src/apt/me.ts', true]] as const)
      for (const c of Object.values(bundle)) if (c.type === 'chunk' && c.facadeModuleId?.replaceAll('\\', '/').endsWith(main)) add(c.fileName, later);
    return [...files].filter(([f]) => !html.includes(f)).map(([f, later]) => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `/${f}`, ...(later ? { fetchpriority: 'low' } : {}) }, injectTo: 'head' as const }));
  } },
});

/**
 * three.js puts the text of every graphics program together from the same pieces, and searches each piece again every time.
 * The answer is always the same, so here it is worked out once. That saves a phone about a second before the door opens.
 */
const quickShaders = (): Plugin => ({
  name: 'quick-shaders', apply: 'build',
  transform(code, id) {
    if (!/three[\\/]build[\\/]three\.module\.js/.test(id)) return;
    const was = /function resolveIncludes\( string \) \{\s+return string\.replace\( includePattern, includeReplacer \);\s+\}/;
    if (!was.test(code)) throw new Error('three.js has changed: look at quickShaders in vite.config.ts');
    return { code: code.replace(was, 'const included = new Map();\nfunction resolveIncludes( string ) {\n\tlet done = included.get( string );\n\tif ( done === undefined ) included.set( string, done = string.replace( includePattern, includeReplacer ) );\n\treturn done;\n}'), map: null };
  },
});

export default defineConfig({
  plugins: [early(), quickShaders()],
  worker: { plugins: () => [quickShaders()] },
  build: {
    target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 900,
    rollupOptions: { input: { main: 'index.html', classic: 'classic.html', workshop: 'workshop.html', game: 'game.html' } },
  },
  test: { environment: 'node', include: ['tests/**/*.test.ts'], testTimeout: 30_000 },
} as any);
