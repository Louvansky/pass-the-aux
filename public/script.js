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

let pendingPreview;

document.addEventListener('change', (event) => {
  if (event.target.form !== setup) return;

  if (event.target.name === 'mode') {
    const contentType = setup.elements.namedItem('content');
    if (event.target.value === 'Aux Battle') contentType.value = 'Songs';
    if (event.target.value === 'Album Rankings') contentType.value = 'Albums';
  }

  pendingPreview?.abort();
  preview.textContent = '';
});

setup.addEventListener('submit', async (event) => {
  event.preventDefault();
  pendingPreview?.abort();
  const controller = new AbortController();
  pendingPreview = controller;

  const settings = Object.fromEntries(new FormData(setup));
  settings.players = Number(settings.players);
  settings.rounds = Number(settings.rounds);
  preview.textContent = 'Loading sample selections…';

  try {
    const response = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
      signal: controller.signal,
    });
    const result = await response.json();
    if (controller.signal.aborted) return;
    if (!response.ok) {
      preview.textContent = result.error || 'The server could not generate a preview.';
      return;
    }

    const lines = result.challenges.length
      ? result.challenges.map(({ prompt, example }) => `${prompt} Example: ${example}`)
      : result.selections.map(({ title, artist, year }) => {
          const credit = result.settings.content === 'Artists' ? '' : ` — ${artist}`;
          return `${title}${credit} (${year})`;
        });
    const count = `${lines.length} of ${result.settings.rounds} requested`;
    preview.textContent = [`${result.settings.mode} · ${count}`, ...lines].join('\n');
  } catch {
    if (!controller.signal.aborted) {
      preview.textContent = 'Could not load the preview. Check your connection and try again.';
    }
  } finally {
    if (pendingPreview === controller) pendingPreview = undefined;
  }
});
