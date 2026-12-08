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
const headToHeadMode = 'Head-to-Head';
const albumMode = 'Album Rankings';
const auxMode = 'Aux Battle';
const playableModes = [blindMode, headToHeadMode, albumMode, auxMode];
const albumScope = document.querySelector('#album-scope');
const artistSelect = setup.elements.namedItem('artist');
const artistPreviewPool = document.querySelector('#artist-preview-pool');
const nicknameFields = document.querySelector('#nickname-fields');
let catalogOptions;
let loadingCatalogOptions;
const recentDraws = new Map();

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
let previewObserver;

function updateNicknameFields() {
  const count = Number(setup.elements.namedItem('players').value);
  for (let index = nicknameFields.children.length; index < count; index++) {
    const label = textElement('label', `Player ${index + 1}`);
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 24;
    input.placeholder = `Player ${index + 1}`;
    label.append(input);
    nicknameFields.append(label);
  }
  for (const [index, field] of Array.from(nicknameFields.children).entries()) {
    field.hidden = index >= count;
  }
}

function updateSetup(mode) {
  const album = mode === albumMode;
  const aux = mode === auxMode;
  setup.elements.namedItem('content').disabled = album || aux;
  const artistBlind = mode === blindMode && setup.elements.namedItem('content').value === 'Artists';
  document.querySelector('#artist-preview-label').hidden = !artistBlind;
  artistPreviewPool.disabled = !artistBlind;
  const players = setup.elements.namedItem('players');
  players.options[0].disabled = aux;
  if (aux && players.value === '1') players.value = '2';
  updateNicknameFields();
  for (const name of ['category', 'mood', 'situation', 'popularity', 'challengeCategory']) {
    const field = setup.elements.namedItem(name);
    const visible = name === 'challengeCategory' ? aux : !aux;
    field.disabled = !visible;
    field.closest('label').hidden = !visible;
  }
  document.querySelector('#album-scope-label').hidden = !album;
  const discography = album && albumScope.value === 'discography';
  document.querySelector('#discography-label').hidden = !discography;
  artistSelect.disabled = !discography;
  document.querySelector('#rounds-label').textContent = album ? 'Albums' : 'Rounds';
  setupAction.textContent = playableModes.includes(mode) ? 'Start Game' : 'Preview Setup';
  const notes = {
    [blindMode]: 'Rank each pick before seeing the next.',
    [headToHeadMode]: 'Choose a winner to face the next challenger.',
    [albumMode]: 'Arrange the albums before submitting your ranking.',
    [auxMode]: 'Submit songs privately, then vote with 2–6 players.',
  };
  setupNote.textContent = notes[mode] ?? 'Sample catalog preview · Gameplay in development';
}

function updateSubgenres(reset = false) {
  const select = setup.elements.namedItem('subgenre');
  const previous = reset ? 'Any subgenre' : select.value;
  const genre = setup.elements.namedItem('genre').value;
  const options = ['Any subgenre', ...(catalogOptions?.subgenres?.[genre] ?? [])];
  select.replaceChildren(...options.map(option => new Option(option)));
  if (options.includes(previous)) select.value = previous;
}

function loadCatalogOptions() {
  if (catalogOptions || loadingCatalogOptions) return;
  loadingCatalogOptions = (async () => {
    try {
      const response = await fetch('/api/categories');
      if (!response.ok) throw new Error('Could not load categories.');
      catalogOptions = await response.json();
      const challenge = setup.elements.namedItem('challengeCategory');
      challenge.append(...(catalogOptions.challengeCategories ?? [])
        .filter(category => category !== challenge.options[0].value).map(category => new Option(category)));
      artistSelect.append(...catalogOptions.discographyArtists.map(artist => new Option(artist)));
      updateSubgenres();
    } catch {
      if (!artistSelect.disabled) {
        preview.textContent = 'Could not load discographies. Switch album pool and try again.';
      }
    } finally {
      loadingCatalogOptions = undefined;
    }
  })();
}

updateSetup(setup.elements.namedItem('mode').value);
loadCatalogOptions();

document.addEventListener('change', (event) => {
  if (event.target.form !== setup) return;

  const mode = setup.elements.namedItem('mode').value;
  if (event.target.name === 'mode') {
    const contentType = setup.elements.namedItem('content');
    if (mode === auxMode) contentType.value = 'Songs';
    if (mode === albumMode) contentType.value = 'Albums';
  }
  updateSetup(mode);
  updateSubgenres(event.target.name === 'genre');
  loadCatalogOptions();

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
  if (settings.mode === albumMode) settings.content = 'Albums';
  if (!artistPreviewPool.disabled && artistPreviewPool.value === 'videos') settings.previewOnly = true;
  if (settings.mode === auxMode) {
    settings.content = 'Songs';
    settings.category = 'Best overall';
    settings.popularity = 'Balanced mix';
  }
  const recent = recentDraws.get(settings.content);
  if (recent && settings.mode !== auxMode) settings.recentIds = recent;
  const names = Array.from(nicknameFields.querySelectorAll('input'))
    .slice(0, settings.players).map((input, index) => input.value.trim() || `Player ${index + 1}`);
  preview.textContent = 'Loading catalog selections…';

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

    if (settings.mode === auxMode) {
      preview.textContent = '';
      showGamePanel();
      gameNotice.hidden = true;
      startAuxBattle(result.challenges, names);
      return;
    }
    if (playableModes.includes(settings.mode)) {
      if (result.selections.length < 2) {
        preview.textContent = settings.previewOnly
          ? 'Only one artist with a verified video matches. Broaden the filters or choose All matching artists.'
          : `${settings.mode} needs at least two matches. Try broader filters.`;
        return;
      }
      preview.textContent = '';
      recentDraws.set(settings.content, result.selections.map(entry => entry.id));
      startGame(result.selections, settings, names);
      return;
    }

    const lines = result.challenges.length
      ? result.challenges.map(({ prompt, example }) => `${prompt} Example: ${example}`)
      : result.selections.map(({ title, artist, year }) => {
          const credit = result.settings.content === 'Artists' ? '' : ` — ${artist}`;
          return `${title}${credit} (${year})`;
        });
    const count = `${lines.length} of ${result.settings.rounds} requested`;
    const note = lines.length < settings.rounds ? 'Fewer matching entries are available. Try broader filters for a longer draw.' : '';
    preview.textContent = [`${result.settings.mode} · ${count}`, ...lines, note].filter(Boolean).join('\n');
  } catch {
    if (!controller.signal.aborted) {
      preview.textContent = 'Could not load the preview. Check your connection and try again.';
    }
  } finally {
    if (pendingPreview === controller) pendingPreview = undefined;
  }
});

function startGame(selections, settings, names) {
  game = {
    selections,
    mode: settings.mode,
    criterion: settings.category,
    names,
    content: settings.content,
    genre: settings.genre,
    era: settings.era,
    player: 0,
    pick: 0,
    rankings: names.map(() => settings.mode === albumMode ? [...selections] : Array(selections.length).fill(null)),
    histories: names.map(() => []),
  };
  const headToHead = settings.mode === headToHeadMode;
  const available = selections.length - (headToHead ? 1 : 0);
  const unit = headToHead ? 'matchups' : 'ranking spots';
  gameNotice.hidden = available >= settings.rounds;
  gameNotice.textContent = gameNotice.hidden ? '' :
    `The catalog supports ${available} of ${settings.rounds} requested ${unit}. Choose broader filters for a longer draw.`;
  showGamePanel();
  renderPlayerTurn();
}

function showGamePanel() {
  setupGrid.hidden = true;
  gamePanel.hidden = false;
}

function renderPlayerTurn() {
  if (game.mode === headToHeadMode) renderMatchup();
  else if (game.mode === albumMode) renderAlbumOrder();
  else renderTurn();
}

function showGameContent(title, ...elements) {
  previewObserver?.disconnect();
  gameTitle.textContent = title;
  gameContent.replaceChildren(...elements);
  gameTitle.focus();
  const player = gameContent.querySelector('.song-preview iframe');
  if (player) {
    previewObserver = new IntersectionObserver(([entry], observer) => {
      if (!player.isConnected || entry.intersectionRatio < 0.5) return;
      player.src = player.dataset.preview;
      observer.disconnect();
    }, { threshold: 0.5 });
    previewObserver.observe(player);
  }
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

function listeningLink(item) {
  const direct = /^[\w-]{11}$/.test(item.youtubeId ?? '');
  const link = textElement('a', direct ? 'Listen on YouTube (opens in a new tab)' : 'Search YouTube (opens in a new tab)');
  link.href = direct ? `https://www.youtube.com/watch?v=${item.youtubeId}` :
    `https://www.youtube.com/results?${new URLSearchParams({ search_query: `${item.artist} ${item.title}` })}`;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function songPreview(items, duration = 0) {
  const tracks = items.filter(item => /^[\w-]{11}$/.test(item.youtubeId ?? ''));
  if (!tracks.length) return [];

  const section = document.createElement('section');
  section.className = 'song-preview';
  section.setAttribute('aria-label', 'Song preview');
  const player = document.createElement('iframe');
  player.allow = 'autoplay; fullscreen; encrypted-media';
  player.referrerPolicy = 'strict-origin-when-cross-origin';
  const controls = document.createElement('div');
  controls.className = 'blind-actions';
  const buttons = [];

  function cue(track) {
    const start = Number.isSafeInteger(track.youtubeStart) && track.youtubeStart >= 0
      ? track.youtubeStart : 45;
    const params = new URLSearchParams({ autoplay: '1', start: String(start), playsinline: '1' });
    if (duration) params.set('end', String(start + duration));
    player.title = `YouTube preview for ${track.title} — ${track.artist}`;
    player.dataset.preview = `https://www.youtube-nocookie.com/embed/${track.youtubeId}?${params}`;
  }

  cue(tracks[0]);
  if (tracks.length > 1) {
    tracks.forEach((track, index) => {
      const button = gameButton(`Preview ${track.title}`, () => {
        buttons.forEach(candidate => candidate.setAttribute('aria-pressed', String(candidate === button)));
        cue(track);
        if (player.hasAttribute('src')) player.src = player.dataset.preview;
      });
      button.setAttribute('aria-pressed', String(index === 0));
      buttons.push(button);
      controls.append(button);
    });
    section.append(controls);
  }
  section.append(player);
  return [section];
}

function selectionCard(item, label, showLink = game.content !== 'Artists') {
  const current = document.createElement('div');
  current.className = 'blind-pick';
  current.append(textElement('p', label), textElement('h3', itemLabel(item)));
  if (showLink) current.append(listeningLink(item));
  return current;
}

function songPopup(track, preview) {
  const dialog = document.createElement('dialog');
  dialog.className = 'song-popup';
  dialog.setAttribute('aria-labelledby', 'song-popup-title');
  const title = textElement('h3', `${track.title} — ${track.artist}`);
  title.id = 'song-popup-title';
  const frame = preview.querySelector('iframe');
  const show = () => {
    dialog.showModal();
    frame.src = frame.dataset.preview;
  };
  const open = gameButton('Play song preview', show);
  const close = gameButton('Back to ranking', () => dialog.close());
  close.autofocus = true;
  dialog.addEventListener('close', () => {
    if (!dialog.open) {
      frame.removeAttribute('src');
      open.focus();
    }
  });
  const fallback = listeningLink(track);
  fallback.textContent = 'Open on YouTube if playback is unavailable';
  dialog.append(title, preview, close, fallback);
  return { dialog, open, show };
}

function renderTurn() {
  const { selections, player, pick, rankings } = game;
  const item = selections[pick];
  const track = game.content === 'Artists' ? item.previewTrack : game.content === 'Songs' ? item : null;
  const [preview] = track ? songPreview([track], game.content === 'Artists' ? 25 : 0) : [];
  const popup = preview ? songPopup(track, preview) : null;
  const current = selectionCard(item, `${game.genre} · ${game.era}`, !popup && game.content !== 'Artists');
  const stage = document.createElement('div');
  stage.className = 'blind-stage';
  stage.append(current);
  if (popup) {
    const soundtrack = document.createElement('div');
    soundtrack.className = 'blind-soundtrack';
    soundtrack.append(textElement('h4', `Song preview · ${track.title}`), popup.open);
    stage.append(soundtrack);
  } else if (game.content === 'Artists' && track) {
    const soundtrack = document.createElement('div');
    soundtrack.className = 'blind-soundtrack';
    soundtrack.append(textElement('h4', `Suggested track · ${track.title}`), listeningLink(track));
    stage.append(soundtrack);
  }

  const positions = document.createElement('ol');
  positions.className = 'blind-positions';
  rankings[player].forEach((placed, position) => {
    const slot = document.createElement('li');
    const rank = position + 1;
    const number = textElement('span', String(rank).padStart(2, '0'));
    number.className = 'blind-rank-number';
    if (placed) {
      const locked = document.createElement('div');
      locked.className = 'blind-rank-tile blind-rank-locked';
      number.setAttribute('aria-label', `Rank ${rank}`);
      const detail = textElement('strong', itemLabel(placed));
      detail.append(textElement('small', 'Locked'));
      locked.append(number, detail);
      slot.append(locked);
    } else {
      const button = gameButton(`Rank ${rank}`, () => placeItem(player, pick, position));
      button.classList.add('blind-rank-tile');
      button.setAttribute('aria-label', `Rank ${rank}`);
      button.replaceChildren(number, textElement('span', 'Place here'));
      slot.append(button);
    }
    positions.append(slot);
  });
  const prefix = rankings.length > 1 ? `${game.names[player]} · ` : '';
  const progress = document.createElement('progress');
  progress.className = 'blind-progress';
  progress.max = selections.length;
  progress.value = pick;
  progress.setAttribute('aria-label', 'Picks ranked this turn');
  const board = document.createElement('section');
  board.className = 'blind-rank-board';
  const boardHeader = document.createElement('div');
  boardHeader.className = 'blind-board-header';
  boardHeader.append(textElement('h4', 'Your ranking board'),
    textElement('span', `${rankings[player].filter(Boolean).length}/${selections.length} locked`));
  board.append(boardHeader, textElement('p', game.criterion === 'Best overall'
      ? 'Choose an open rank. Your pick locks immediately.'
      : `Rank by ${game.criterion.toLowerCase()}. Your pick locks immediately.`), positions);
  const layout = document.createElement('div');
  layout.className = 'blind-round';
  layout.append(stage, board);
  showGameContent(`Blind Rankings · ${prefix}Pick ${pick + 1} of ${selections.length}`, progress, layout);
  if (popup) {
    gameContent.append(popup.dialog);
    popup.show();
  }
}

function placeItem(player, pick, position) {
  if (!game || game.player !== player || game.pick !== pick || game.rankings[player][position] !== null) return;

  game.rankings[player][position] = game.selections[pick];
  game.pick++;
  if (game.pick < game.selections.length) {
    renderTurn();
  } else {
    finishTurn();
  }
}

function finishTurn() {
  if (game.player + 1 < game.names.length) {
    const nextName = game.names[game.player + 1];
    showGameContent(`Pass the device to ${nextName}`,
      gameButton(`Start ${nextName}’s turn`, () => {
        game.player++;
        game.pick = 0;
        renderPlayerTurn();
      }));
  } else {
    renderResults();
  }
}

function renderMatchup() {
  const { selections, player, pick, histories } = game;
  const history = histories[player];
  const challenger = selections[pick + 1];
  const incumbent = history.at(-1)?.winner ?? selections[0];
  const cards = document.createElement('div');
  cards.className = 'matchup';
  for (const [item, label, opponent] of [
    [incumbent, pick ? 'Defending winner' : 'First pick', challenger],
    [challenger, 'Challenger', incumbent],
  ]) {
    const card = selectionCard(item, label);
    card.append(gameButton(`Choose ${item.title}`, () => {
      if (!game || game.player !== player || game.pick !== pick) return;
      history.push({ winner: item, loser: opponent });
      game.pick++;
      if (game.pick < selections.length - 1) renderMatchup();
      else finishTurn();
    }));
    cards.append(card);
  }
  showGameContent(`Head-to-Head · ${game.names[player]} · Matchup ${pick + 1} of ${selections.length - 1}`,
    textElement('p', `Choose by ${game.criterion.toLowerCase()}.`), cards,
    ...(game.content === 'Songs' ? songPreview([incumbent, challenger]) : []));
}

function renderAlbumOrder(focusPosition) {
  const ranking = game.rankings[game.player];
  const list = document.createElement('ol');
  list.className = 'rank-cards album-order';
  list.setAttribute('role', 'list');
  ranking.forEach((item, index) => {
    const row = textElement('li', itemLabel(item));
    const controls = document.createElement('div');
    for (const [direction, movement] of [['up', -1], ['down', 1]]) {
      const next = index + movement;
      const button = gameButton(`Move ${direction}`, () => {
        [ranking[index], ranking[next]] = [ranking[next], ranking[index]];
        renderAlbumOrder(next);
      });
      button.setAttribute('aria-label', `Move ${item.title} ${direction}`);
      button.disabled = next < 0 || next >= ranking.length;
      controls.append(button);
    }
    controls.append(listeningLink(item));
    row.append(controls);
    list.append(row);
  });
  showGameContent(`Album Rankings · ${game.names[game.player]}`,
    textElement('p', `Rank by ${game.criterion.toLowerCase()}. Move albums up or down, then submit your order.`),
    list, gameButton('Submit Ranking', finishTurn));
  if (focusPosition !== undefined) list.children[focusPosition].querySelector('button:not(:disabled)').focus();
}

function returnHome() {
  previewObserver?.disconnect();
  game = undefined;
  gameContent.replaceChildren();
  gamePanel.hidden = true;
  setupGrid.hidden = false;
  if (window.location.hash && window.location.hash !== '#home') window.location.hash = '#home';
  setup.querySelector('button[type="submit"]').focus();
}

function gameEndActions() {
  const actions = document.createElement('div');
  actions.className = 'blind-actions';
  actions.append(gameButton('Play Again', () => {
    returnHome();
    setup.requestSubmit();
  }), gameButton('Return Home', returnHome));
  return actions;
}

function renderResults() {
  const results = document.createElement('div');
  results.className = 'blind-results';
  if (game.mode === blindMode) results.classList.add('blind-finale');
  game.names.forEach((name, index) => {
    const column = document.createElement('div');
    const list = document.createElement('ol');
    list.className = 'rank-cards';
    list.setAttribute('role', 'list');
    column.append(textElement('h3', name));
    if (game.mode === headToHeadMode) {
      const history = game.histories[index];
      column.append(textElement('p', `Overall winner: ${itemLabel(history.at(-1).winner)}`),
        textElement('h4', 'Matchup history'));
      for (const { winner, loser } of history) {
        list.append(textElement('li', `${itemLabel(winner)} beat ${itemLabel(loser)}`));
      }
    } else {
      if (game.mode === albumMode) column.append(textElement('p', `Criterion: ${game.criterion}`));
      for (const item of game.rankings[index]) list.append(textElement('li', itemLabel(item)));
    }
    column.append(list);
    results.append(column);
  });
  const title = game.mode === headToHeadMode ? 'Head-to-Head Results' :
    game.names.length > 1 ? 'Compare Rankings' : 'Your Ranking';
  const actions = gameEndActions();
  if (game.mode !== headToHeadMode) {
    recordCompletedRankings(game);
    const profileLink = textElement('a', 'View Listener Profiles');
    profileLink.href = '#profile';
    actions.append(profileLink);
  }
  showGameContent(title, results, actions);
}
