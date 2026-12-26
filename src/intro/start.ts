import '../apt/apt.css';
import { contentOnce } from '../data/source';
import { fontReady } from '../data/font';
import { audio } from '../apt/hear';
import { pictures } from '../apt/pictures';
import { intro } from './index';
import { report, setupErrorReporting } from '../ui/errors';

setupErrorReporting();   // before anything can go wrong
// The first thing that runs: the film starts while the apartment (a much bigger file) is still on its way.
document.body.classList.add('opening');
intro.guard(); intro.warm();
contentOnce().then((c) => pictures.start(c)).catch(() => {});   // before the apartment's code is even here
const apartment = import('../apt/main');
// The first room's song plays over the film, once the code (which matters more) has arrived.
apartment.then(() => { if (intro.covers) audio.place('gaming', 1); }).catch(() => {});
apartment.catch((e) => { console.error(e); report(e); intro.abort(); });
// The film draws the title where the page has it, so the page's font comes first.
Promise.all([contentOnce(), fontReady(1500)]).then(([c]) => {
  const h1 = document.querySelector('#g-intro h1'), role = document.querySelector('#g-intro .a-role');
  if (h1 && h1.textContent !== c.profile.name) h1.replaceChildren(...c.profile.name.split(/\s+/).flatMap((w, i) => { const b = document.createElement('b'); b.textContent = w; return i ? [' ', b] : [b]; }));
  if (role) role.textContent = c.profile.headline;
  intro.begin({ name: c.profile.name, role: c.profile.headline.split('·')[0].trim() || 'Portfolio', titles: c.projects.slice(0, 6).map((p) => p.title) });
}).catch(() => {});
