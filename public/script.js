const setup = document.querySelector('#setup');
const preview = document.querySelector('#setup-preview');
const navigation = document.querySelectorAll('nav a');
const setupGrid = document.querySelector('.game-grid');
const setupAction = document.querySelector('#setup-action');
const setupNote = document.querySelector('#setup-note');
const gamePanel = document.querySelector('#blind-game');
const gameTitle = document.querySelector('#blind-title');
const gameNotice = document.querySelector('#blind-notice');
const gameContent = document.querySelector('#blind-content');
const blindMode = 'Blind Rankings';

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
let game;

document.addEventListener('change', (event) => {
  if (event.target.form !== setup) return;

  if (event.target.name === 'mode') {
    const contentType = setup.elements.namedItem('content');
    if (event.target.value === 'Aux Battle') contentType.value = 'Songs';
    if (event.target.value === 'Album Rankings') contentType.value = 'Albums';
    const blind = event.target.value === blindMode;
    setupAction.textContent = blind ? 'Start Game' : 'Preview Setup';
    setupNote.textContent = blind ? 'Rank each pick before seeing the next.' : 'Sample catalog preview · Gameplay in development';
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

    if (settings.mode === blindMode) {
      if (result.selections.length < 2) {
        preview.textContent = 'Blind Rankings needs at least two matches. Try broader filters.';
        return;
      }
      preview.textContent = '';
      startBlindGame(result.selections, settings);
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

function startBlindGame(selections, settings) {
  game = {
    selections,
    content: settings.content,
    genre: settings.genre,
    era: settings.era,
    player: 0,
    pick: 0,
    rankings: Array.from({ length: settings.players }, () => Array(selections.length).fill(null)),
  };
  gameNotice.hidden = selections.length >= settings.rounds;
  gameNotice.textContent = gameNotice.hidden ? '' :
    `The catalog had ${selections.length} of ${settings.rounds} requested matches. This game uses ${selections.length} ranking spots.`;
  setupGrid.hidden = true;
  gamePanel.hidden = false;
  renderTurn();
}

function showGameContent(title, ...elements) {
  gameTitle.textContent = title;
  gameContent.replaceChildren(...elements);
  gameTitle.focus();
}

function textElement(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

function gameButton(label, onClick) {
  const button = textElement('button', label);
  button.className = 'primary';
  button.type = 'button';
  button.addEventListener('click', onClick);
  return button;
}

function itemLabel(item) {
  return game.content === 'Artists' ? item.title : `${item.title} — ${item.artist}`;
}

function renderTurn() {
  const { selections, player, pick, rankings } = game;
  const item = selections[pick];
  const current = document.createElement('div');
  current.className = 'blind-pick';
  current.append(textElement('p', `${game.genre} · ${game.era}`), textElement('h3', itemLabel(item)));
  if (game.content === 'Songs' && /^[\w-]{11}$/.test(item.youtubeId ?? '')) {
    const link = textElement('a', 'Listen on YouTube (opens in a new tab)');
    link.href = `https://www.youtube.com/watch?v=${item.youtubeId}`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    current.append(link);
  }

  const positions = document.createElement('ol');
  positions.className = 'blind-positions';
  rankings[player].forEach((placed, position) => {
    const slot = document.createElement('li');
    if (placed) {
      slot.append(textElement('span', `Rank ${position + 1} · ${itemLabel(placed)} · Locked`));
    } else {
      slot.append(gameButton(`Rank ${position + 1}`, () => placeItem(player, pick, position)));
    }
    positions.append(slot);
  });
  const prefix = rankings.length > 1 ? `Player ${player + 1} · ` : '';
  const progress = document.createElement('progress');
  progress.className = 'blind-progress';
  progress.max = selections.length;
  progress.value = pick;
  progress.setAttribute('aria-label', 'Picks ranked this turn');
  showGameContent(`Blind Rankings · ${prefix}Pick ${pick + 1} of ${selections.length}`,
    progress, current, textElement('p', 'Choose an open rank. Your pick locks immediately.'), positions);
}

function placeItem(player, pick, position) {
  if (!game || game.player !== player || game.pick !== pick || game.rankings[player][position] !== null) return;

  game.rankings[player][position] = game.selections[pick];
  game.pick++;
  if (game.pick < game.selections.length) {
    renderTurn();
  } else if (player + 1 < game.rankings.length) {
    const nextPlayer = player + 2;
    showGameContent(`Pass the device to Player ${nextPlayer}`,
      gameButton(`Start Player ${nextPlayer}’s turn`, () => {
        game.player++;
        game.pick = 0;
        renderTurn();
      }));
  } else {
    renderResults();
  }
}

function returnHome() {
  game = undefined;
  gameContent.replaceChildren();
  gamePanel.hidden = true;
  setupGrid.hidden = false;
  if (window.location.hash && window.location.hash !== '#home') window.location.hash = '#home';
  setup.querySelector('button[type="submit"]').focus();
}

function renderResults() {
  const results = document.createElement('div');
  results.className = 'blind-results';
  game.rankings.forEach((ranking, index) => {
    const column = document.createElement('div');
    const list = document.createElement('ol');
    for (const item of ranking) {
      list.append(textElement('li', itemLabel(item)));
    }
    column.append(textElement('h3', `Player ${index + 1}`), list);
    results.append(column);
  });
  const actions = document.createElement('div');
  actions.className = 'blind-actions';
  actions.append(gameButton('Play Again', () => {
    returnHome();
    setup.requestSubmit();
  }), gameButton('Return Home', returnHome));
  showGameContent(game.rankings.length > 1 ? 'Compare Rankings' : 'Your Ranking', results, actions);
}
