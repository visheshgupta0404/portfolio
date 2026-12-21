// Essentials page: print button + filter projects by skill. No data leaves the page.
document.querySelector('.print')?.addEventListener('click', () => print());
const chips = [...document.querySelectorAll('#skill-filter .chip')];
const projects = [...document.querySelectorAll('.project')];
chips.forEach((c) => c.addEventListener('click', () => {
  const on = c.getAttribute('aria-pressed') !== 'true';
  chips.forEach((x) => x.setAttribute('aria-pressed', 'false'));
  c.setAttribute('aria-pressed', String(on));
  const skill = on ? c.dataset.skill : '';
  projects.forEach((p) => { p.hidden = !!skill && !(p.dataset.tech || '').split('|').some((t) => t.includes(skill) || skill.includes(t)); });
}));
