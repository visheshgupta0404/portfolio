/** Real logos (public/icons), so a tool or a link is recognised at a glance. Unknown names simply have no logo. */
const FILES = new Set((`java python javascript typescript react nextjs nodejs fastapi flask postgresql supabase docker git github githubactions linkedin tailwindcss vitejs sqlite mysql mongodb redis express html5 css3 c cplusplus go rust kotlin bash linux amazonwebservices azure googlecloud cloudflare cloudflareworkers vercel netlify playwright postman pandas numpy pytorch tensorflow scikitlearn opencv jupyter streamlit django spring vuejs angular svelte threejs figma firebase graphql prisma kubernetes nginx pytest vitest jest androidstudio android flutter dart php csharp vscode duckdb apachekafka matplotlib leetcode googlegemini framer zod huggingface langchain drizzle render expo kaggle hackerrank codeforces codechef geeksforgeeks medium youtube instagram x devpost googlesheets gmail email calendar pdf sql web`).split(' '));

/** Other ways people write the same thing. */
const ALIAS: Record<string, string> = {
  js: 'javascript', ts: 'typescript', reactjs: 'react', 'react native': 'react', 'next.js': 'nextjs', next: 'nextjs', 'node.js': 'nodejs', node: 'nodejs', postgres: 'postgresql',
  'github actions': 'githubactions', tailwind: 'tailwindcss', 'tailwind css': 'tailwindcss', vite: 'vitejs', mongo: 'mongodb',
  'express.js': 'express', html: 'html5', css: 'css3', 'c++': 'cplusplus', cpp: 'cplusplus', 'c#': 'csharp', golang: 'go', shell: 'bash', aws: 'amazonwebservices', gcp: 'googlecloud',
  'google cloud': 'googlecloud', 'cloudflare workers': 'cloudflareworkers', 'scikit-learn': 'scikitlearn', sklearn: 'scikitlearn', vue: 'vuejs', 'vue.js': 'vuejs', 'three.js': 'threejs',
  k8s: 'kubernetes', 'android studio': 'androidstudio', 'vs code': 'vscode', kafka: 'apachekafka', gemini: 'googlegemini', 'framer motion': 'framer', 'hugging face': 'huggingface',
  'spring boot': 'spring', 'gmail api': 'gmail', 'google sheets': 'googlesheets', twitter: 'x', 'rest api': 'web', 'rest apis': 'web', rest: 'web', pwa: 'web',
};

/** The logo for a tool, or null. "React 19" and "Supabase Realtime" find React and Supabase. */
export function iconOf(name: string): string | null {
  const full = name.trim().toLowerCase(), bare = full.replace(/\s+v?\d[\d.]*$/, ''), first = bare.split(/\s+/)[0];
  for (const k of [full, bare, first]) { const f = Object.hasOwn(ALIAS, k) ? ALIAS[k] : k; if (FILES.has(f)) return `/icons/${f}.svg`; }
  return null;
}
/** The logo for an address: LinkedIn, GitHub, LeetCode… or null. */
export function iconOfUrl(url: string): string | null {
  if (url.startsWith('mailto:')) return /subject=meeting/i.test(url) ? '/icons/calendar.svg' : /@gmail\.com/i.test(url) ? '/icons/gmail.svg' : '/icons/email.svg';
  if (/\.pdf$/i.test(url)) return '/icons/pdf.svg';
  let host = ''; try { host = new URL(url).hostname.replace(/^www\./, ''); } catch { return null; }
  const site = ['linkedin', 'github', 'leetcode', 'kaggle', 'hackerrank', 'codeforces', 'codechef', 'geeksforgeeks', 'medium', 'youtube', 'instagram', 'devpost', 'huggingface'].find((s) => host === `${s}.com` || host === `${s}.org` || host === `${s}.co` || host.endsWith(`.${s}.com`));
  return site ? `/icons/${site}.svg` : host === 'x.com' || host === 'twitter.com' ? '/icons/x.svg' : null;
}
