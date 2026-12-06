const root = document.documentElement;
const button = document.querySelector('.theme-toggle');
const media = matchMedia('(prefers-color-scheme: dark)');

function savedTheme() {
  try {
    return localStorage.getItem('theme');
  } catch {
    return null;
  }
}

function isDark() {
  return root.dataset.theme === 'dark';
}

function apply(dark, persist) {
  root.dataset.theme = dark ? 'dark' : 'light';
  button.setAttribute('aria-pressed', String(dark));
  button.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
  if (persist) {
    try {
      localStorage.setItem('theme', dark ? 'dark' : 'light');
    } catch {
      // Theme still applies for this page when storage is unavailable.
    }
  }
}

apply(isDark(), false);

button.addEventListener('click', () => apply(!isDark(), true));

media.addEventListener('change', (event) => {
  if (!savedTheme()) {
    apply(event.matches, false);
  }
});
