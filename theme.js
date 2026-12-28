const root = document.documentElement;
const system = matchMedia('(prefers-color-scheme: dark)');
const key = 'af-theme';
let choice;
try { choice = localStorage.getItem(key); } catch {}
function applyTheme() {
  const dark = choice ? choice === 'dark' : system.matches;
  root.dataset.theme = dark ? 'dark' : 'light';
  const button = document.querySelector('#theme');
  if (!button) return;
  const label = dark ? button.dataset.light : button.dataset.dark;
  button.title = label;
  button.setAttribute('aria-label', label);
  button.hidden = false;
}
applyTheme();
system.addEventListener('change', applyTheme);
window.addEventListener('storage', event => {
  if (event.key === key) { choice = event.newValue; applyTheme(); }
});
document.addEventListener('DOMContentLoaded', () => {
  applyTheme();
  document.querySelector('#theme').onclick = () => {
    const dark = root.dataset.theme !== 'dark';
    choice = dark === system.matches ? null : dark ? 'dark' : 'light';
    try { choice ? localStorage.setItem(key, choice) : localStorage.removeItem(key); } catch {}
    applyTheme();
  };
});
