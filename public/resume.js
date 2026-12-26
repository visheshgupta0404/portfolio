// Essentials page: print button + filter projects by skill. No data leaves the page.
document.querySelector('.print')?.addEventListener('click', () => print());
const chips = [...document.querySelectorAll('#skill-filter .chip')];
const projects = [...document.querySelectorAll('.project')];
const note = document.getElementById('skill-note'), hint = note?.textContent;
chips.forEach((c) => c.addEventListener('click', () => {
  const on = c.getAttribute('aria-pressed') !== 'true';
  chips.forEach((x) => x.setAttribute('aria-pressed', 'false'));
  c.setAttribute('aria-pressed', String(on));
  const name = c.textContent.trim(), found = projects.filter((p) => (p.dataset.skills || '').split('|').includes(c.dataset.skill));
  // A skill no project here uses hides nothing: an empty page helps nobody.
  projects.forEach((p) => { p.hidden = on && found.length > 0 && !found.includes(p); });
  for (const id of ['experience', 'projects']) {
    const s = document.getElementById(id);
    if (s) s.hidden = [...s.querySelectorAll('.project')].every((p) => p.hidden);
  }
  if (note) note.textContent = !on ? hint : found.length ? `Showing what I built with ${name} (${found.length} of ${projects.length}). Click it again to see everything.` : `None of the projects on this page uses ${name} yet, so all of them are still shown.`;
}));
