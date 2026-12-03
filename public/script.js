const setup = document.querySelector('#setup');
const preview = document.querySelector('#setup-preview');
const navigation = document.querySelectorAll('nav a');

function updateNavigation() {
  const currentSection = window.location.hash || '#home';
  for (const link of navigation) {
    if (link.hash === currentSection) {
      link.setAttribute('aria-current', 'location');
    } else {
      link.removeAttribute('aria-current');
    }
  }
}

window.addEventListener('hashchange', updateNavigation);
updateNavigation();

setup.addEventListener('change', () => {
  preview.textContent = '';
});

setup.addEventListener('submit', (event) => {
  event.preventDefault();
  const settings = new FormData(setup);
  const players = settings.get('players');
  preview.textContent = [
    settings.get('mode'),
    settings.get('content'),
    settings.get('genre'),
    settings.get('era'),
    settings.get('category'),
    settings.get('popularity'),
    `${players} ${players === '1' ? 'player' : 'players'}`,
    `${settings.get('rounds')} rounds`,
  ].join(' · ');
});
