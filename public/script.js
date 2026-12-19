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
const blindSessionPool = document.querySelector('#blind-session-pool');
let blindSessionProfiles = [];
const rotation = document.querySelector('#blind-rotation');
const rotationChips = document.querySelector('#rotation-chips');
const rotationPopularity = document.querySelector('#rotation-popularity');
const artistPreviewPool = document.querySelector('#artist-preview-pool');
const nicknameFields = document.querySelector('#nickname-fields');
let catalogOptions;
let loadingCatalogOptions;
const recentDraws = new Map();
const genreChips = document.querySelector('#genre-chips');
const genreSummary = document.querySelector('#genre-summary');
const genreStorageKey = 'pass-the-aux.genre-preferences.v1';
const artistHistoryKey = 'pass-the-aux.artist-history.v1';

function readSavedList(key) {
  try {
    const items = JSON.parse(localStorage.getItem(key));
    return Array.isArray(items) ? items.filter(item => typeof item === 'string') : null;
  } catch {
    return null;
  }
}

function saveList(key, values) {
  try {
    localStorage.setItem(key, JSON.stringify(values));
  } catch {
    // The game still works if browser storage is disabled or full.
  }
}

let encounteredArtists = [...new Set(readSavedList(artistHistoryKey) ?? [])]
  .filter(id => /^[a-z0-9-]{1,80}$/.test(id)).slice(0, 32);

function rememberEncounteredArtists(...items) {
  if (game.content !== 'Artists') return;
  const next = [...new Set([...items.map(item => item.artistId), ...encounteredArtists])].slice(0, 32);
  if (next.every((id, index) => encounteredArtists[index] === id)) return;
  encounteredArtists = next;
  saveList(artistHistoryKey, next);
}

function chosenGenres() {
  return Array.from(genreChips.querySelectorAll('input:checked'), input => input.value);
}

function updateGenrePicker() {
  const selected = chosenGenres();
  const total = genreChips.children.length;
  genreSummary.textContent = selected.length === total && total ? `All Genres · ${total} selected`
    : selected.length ? `${selected.length} selected · ${selected.join(', ')}` : 'Choose at least one genre.';
  updateSubgenres();
  updateRotation();
  refreshBlindSessions();
}

function populateGenres(genres) {
  const supported = genres.filter(genre => genre !== 'All genres');
  const saved = readSavedList(genreStorageKey);
  const aliases = { 'Hip-Hop': 'Hip-Hop/Rap', Rap: 'Hip-Hop/Rap', 'Rap Kreyol': 'Hip-Hop/Rap' };
  const selected = saved?.length
    ? saved.map(genre => Object.hasOwn(aliases, genre) ? aliases[genre] : genre) : saved ?? ['Hip-Hop/Rap'];
  const restored = selected.includes('All genres') ? supported :
    selected.length && !supported.some(genre => selected.includes(genre)) ? ['Hip-Hop/Rap'] : selected;
  for (const genre of supported) {
    const chip = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = genre;
    input.checked = restored.includes(genre);
    chip.append(input, textElement('span', genre));
    genreChips.append(chip);
  }
  updateGenrePicker();
}

function changeGenres() {
  saveList(genreStorageKey, chosenGenres());
  updateGenrePicker();
  pendingPreview?.abort();
  setupAction.parentElement.removeAttribute('aria-busy');
  preview.textContent = '';
}

genreChips.addEventListener('change', changeGenres);
for (const [selector, checked] of [['#genre-all', true], ['#genre-clear', false]]) {
  document.querySelector(selector).addEventListener('click', () => {
    for (const chip of genreChips.querySelectorAll('input')) chip.checked = checked;
    changeGenres();
  });
}
const recentBlindTracks = new Map();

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
let stopBlindSoundtrack;
let stopHeadDecision;
let blindAudio;
let blindClock;
let blindReplayChallenge;
let blindPreviousChallenge;

function playBlindTone(kind) {
  if (!document.querySelector('#blind-sound').checked || !window.AudioContext) return;
  try {
    blindAudio ??= new AudioContext();
    if (blindAudio.state === 'suspended') blindAudio.resume().catch(() => {});
    const frequencies = { reveal: [392, 587], place: [523, 659], finish: [523, 659, 784, 1047] };
    frequencies[kind].forEach((frequency, index) => {
      const tone = blindAudio.createOscillator();
      const volume = blindAudio.createGain();
      const start = blindAudio.currentTime + .075 * index;
      tone.frequency.value = frequency;
      volume.gain.setValueAtTime(.055, start);
      volume.gain.exponentialRampToValueAtTime(.001, start + .15);
      tone.connect(volume).connect(blindAudio.destination);
      tone.start(start);
      tone.stop(start + .15);
    });
  } catch {
    // Audio is optional.
  }
}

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

function updateRotation() {
  const mode = setup.elements.mode.value;
  rotation.hidden = !chosenGenres().includes('Hip-Hop/Rap') || !(mode === blindMode ||
    mode === headToHeadMode && setup.elements.headVariant.value !== 'Cross-Genre Clash');
}

function updateSetup(mode) {
  updateRotation();
  const blind = mode === blindMode;
  const head = mode === headToHeadMode;
  const headVariant = setup.elements.headVariant.value;
  const civil = head && headVariant === 'Civil War' && setup.elements.content.value !== 'Artists';
  const crossGenre = head && headVariant === 'Cross-Genre Clash';
  const changing = document.querySelector('#head-changing-criteria');
  changing.disabled = !head;
  changing.closest('label').hidden = !head;
  for (const [name, visible] of [['headVariant', head], ['headChallenge', head],
    ['headQuestion', head && setup.elements.headChallenge.value === 'custom']]) {
    const field = setup.elements[name];
    field.disabled = !visible;
    field.closest('label').hidden = !visible;
  }
  const variant = setup.elements.namedItem('blindVariant');
  const challenge = setup.elements.namedItem('blindChallenge');
  const question = setup.elements.namedItem('blindQuestion');
  const clock = blind && variant.value === 'Against the Clock';
  document.querySelector('#blind-sound-label').hidden = !blind;
  for (const [field, visible] of [[variant, blind], [challenge, blind], [question, blind && challenge.value === 'custom']]) {
    field.disabled = !visible;
    field.closest('label').hidden = !visible;
  }
  const rounds = setup.elements.namedItem('rounds');
  for (const option of rounds.options) {
    option.disabled = (option.value === '15' && !blind && !head) || (option.value === '20' && !head) ||
      (head && headVariant === 'No Easy Answers' && ['15', '20'].includes(option.value)) ||
      (head && headVariant === 'King of the Hill' && ['3', '7'].includes(option.value));
  }
  if (rounds.selectedOptions[0]?.disabled) rounds.value = head ? '5' : '10';
  const blindDiscography = blind && variant.value === 'Discography Mode';
  if (blindDiscography && setup.elements.content.value === 'Artists') setup.elements.content.value = 'Songs';
  if (crossGenre) setup.elements.content.value = 'Artists';
  setup.elements.content.options[0].disabled = blindDiscography;
  for (const option of [...setup.elements.content.options].slice(1)) option.disabled = crossGenre;
  const album = mode === albumMode;
  const aux = mode === auxMode;
  setup.elements.namedItem('content').disabled = album || aux;
  const hasRotation = !rotation.hidden && (rotationChips.querySelector('input:checked') ||
    rotationPopularity.value !== 'Everybody');
  document.querySelector('#artist-preview-label').hidden = !blind || Boolean(hasRotation);
  artistPreviewPool.disabled = !blind || Boolean(hasRotation);
  const players = setup.elements.namedItem('players');
  players.options[0].disabled = aux;
  if (aux && players.value === '1') players.value = '2';
  updateNicknameFields();
  for (const name of ['category', 'mood', 'situation', 'popularity', 'challengeCategory']) {
    const field = setup.elements.namedItem(name);
    const customPopularity = name === 'popularity' && !rotation.hidden && rotationPopularity.value !== 'Everybody';
    const visible = name === 'challengeCategory' ? aux : !aux && !customPopularity;
    field.disabled = !visible;
    field.closest('label').hidden = !visible;
  }
  document.querySelector('#album-scope-label').hidden = !album;
  const discography = (album && albumScope.value === 'discography') || blindDiscography || civil;
  document.querySelector('#discography-label').hidden = !discography;
  artistSelect.disabled = !discography;
  refreshBlindOptions(blindDiscography || civil);
  document.querySelector('#rounds-label').textContent = blind ? 'Ranking size' : head ? 'Matchups' : album ? 'Albums' : 'Rounds';
  setupAction.textContent = playableModes.includes(mode) ? 'Start Game' : 'Preview Setup';
  const notes = {
    [blindMode]: clock ? 'After a reveal, you have ten seconds to place the pick.' : 'Reveal each pick, then choose its rank.',
    [headToHeadMode]: 'Choose a winner to face the next challenger.',
    [albumMode]: 'Arrange the albums before submitting your ranking.',
    [auxMode]: 'Submit songs privately, then vote with 2–6 players.',
  };
  setupNote.textContent = notes[mode] ?? 'Sample catalog preview · Gameplay in development';
}

function refreshBlindSessions() {
  const content = setup.elements.content.value;
  const mode = setup.elements.mode.value;
  const eligible = ['Artists', 'Songs'].includes(content) && (mode === blindMode
    ? setup.elements.blindVariant.value !== 'Discography Mode'
    : mode === headToHeadMode && setup.elements.headVariant.value !== 'Cross-Genre Clash');
  blindSessionProfiles = eligible ? savedBlindRotations(content) : [];
  const selected = blindSessionPool.value;
  const experienceOptions = content === 'Artists' ? ((mode === headToHeadMode ? catalogOptions?.headExperiences : catalogOptions?.blindExperiences) ?? [])
    .filter(pool => pool.genres.some(genre => chosenGenres().includes(genre))) : [];
  const options = eligible ? [
    ...experienceOptions.map(pool => new Option(pool.label, pool.id)),
    ...blindSessionProfiles.map((profile, index) => new Option(`My rotation · ${profile.name}`, `profile:${index}`)),
  ] : [];
  document.querySelector('#blind-session-label').hidden = !options.length;
  blindSessionPool.replaceChildren(new Option('Standard draw', ''), ...options);
  if (options.some(option => option.value === selected)) blindSessionPool.value = selected;
}

function refreshBlindOptions(discography) {
  refreshBlindSessions();
  const content = setup.elements.content.value;
  const discographies = setup.elements.mode.value === headToHeadMode ? catalogOptions?.headDiscography : catalogOptions?.blindDiscography;
  const source = discography ? (discographies?.[content] ?? []) :
    (catalogOptions?.discographyArtists ?? []);
  const artist = artistSelect.value;
  artistSelect.replaceChildren(new Option('Choose an artist', ''), ...source.map(name => new Option(name)));
  if (source.includes(artist)) artistSelect.value = artist;

  const select = setup.elements.namedItem('blindChallenge');
  const choice = select.value;
  const options = catalogOptions?.blindChallenges?.[content] ?? [];
  select.replaceChildren(new Option('Random challenge', 'random'), new Option('Custom question', 'custom'),
    ...options.map(option => new Option(option.text, option.id)));
  if ([...select.options].some(option => option.value === choice)) select.value = choice;
}

function updateSubgenres() {
  const select = setup.elements.namedItem('subgenre');
  const previous = select.value;
  const selected = chosenGenres();
  const options = ['Any subgenre', ...new Set(
    selected.flatMap(genre => catalogOptions?.subgenres?.[genre] ?? []).sort(),
  )];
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
      updateSetup(setup.elements.namedItem('mode').value);
      populateGenres(catalogOptions.genres);
      for (const tag of catalogOptions.rotationTags) {
        const chip = document.createElement('label');
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.value = tag;
        chip.append(input, textElement('span', tag));
        rotationChips.append(chip);
      }
      rotationPopularity.replaceChildren(...catalogOptions.rotationPreferences.map(name => new Option(name)));
      setup.elements.headChallenge.append(...catalogOptions.headQuestions.map(({id, text}) => new Option(text, id)));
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
showSavedBlindRankings();
renderChampionshipHistory();
for (const link of document.querySelectorAll('.site-header a[href="#home"]')) {
  link.addEventListener('click', () => {
    if (game && [blindMode, headToHeadMode].includes(game.mode)) returnHome();
  });
}

document.addEventListener('change', (event) => {
  if (event.target.form !== setup || genreChips.contains(event.target)) return;

  const mode = setup.elements.namedItem('mode').value;
  if (event.target.name === 'mode') {
    const contentType = setup.elements.namedItem('content');
    if (mode === auxMode) contentType.value = 'Songs';
    if (mode === albumMode) contentType.value = 'Albums';
  }
  updateSetup(mode);
  loadCatalogOptions();

  pendingPreview?.abort();
  setupAction.parentElement.removeAttribute('aria-busy');
  preview.textContent = '';
});

setup.addEventListener('submit', async (event) => {
  event.preventDefault();
  pendingPreview?.abort();
  const genres = chosenGenres();
  if (!genres.length) {
    setupAction.parentElement.removeAttribute('aria-busy');
    preview.textContent = catalogOptions ? 'Choose at least one genre before starting.' : 'Genres are loading. Try again in a moment.';
    (genreChips.querySelector('input') ?? document.querySelector('#genre-all')).focus();
    loadCatalogOptions();
    return;
  }
  const controller = new AbortController();
  pendingPreview = controller;

  const settings = { ...Object.fromEntries(new FormData(setup)), genres };
  const sessionValue = blindSessionPool.value;
  const personal = sessionValue.startsWith('profile:') ? blindSessionProfiles[Number(sessionValue.slice(8))] : null;
  if (personal) settings.blindRotationIds = [...personal.picks.keys()].sort();
  else if (sessionValue) settings.blindExperience = sessionValue;
  const session = sessionValue ? { label: blindSessionPool.selectedOptions[0].textContent, ranks: personal?.picks } : null;
  if (!rotation.hidden) {
    const tags = [...rotationChips.querySelectorAll('input:checked')].map(input => input.value);
    if (tags.length) settings.rotationTags = tags;
    if (rotationPopularity.value !== 'Everybody') {
      settings.rotationPopularity = rotationPopularity.value;
      settings.popularity = 'Balanced mix';
    }
  }
  const changing = document.querySelector('#head-changing-criteria');
  if (!changing.disabled && changing.checked) settings.headChangingCriteria = true;
  if (settings.headChallenge === '') delete settings.headChallenge;
  if (settings.mode === blindMode && settings.blindChallenge === 'random' && blindReplayChallenge && !settings.blindExperience) {
    settings.blindChallenge = blindReplayChallenge;
  } else if (settings.mode === blindMode && settings.blindChallenge === 'random' && blindPreviousChallenge) {
    settings.blindExclude = blindPreviousChallenge;
  }
  blindReplayChallenge = undefined;
  blindPreviousChallenge = undefined;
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
  if (settings.content === 'Artists' && encounteredArtists.length) settings.recentArtistIds = encounteredArtists;
  if (recent && settings.content !== 'Artists' && settings.mode !== auxMode) settings.recentIds = recent;
  const recentTracks = recentBlindTracks.get(settings.content);
  if (settings.mode === blindMode && recentTracks?.initial.size) {
    settings.recentTrackIds = [...new Set([...recentTracks.initial.values(), ...recentTracks.sampled])].slice(0, 16);
  }
  const names = Array.from(nicknameFields.querySelectorAll('input'))
    .slice(0, settings.players).map((input, index) => input.value.trim() || `Player ${index + 1}`);
  if (settings.mode === blindMode) setupAction.parentElement.setAttribute('aria-busy', 'true');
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
        preview.textContent = settings.blindExperience || settings.blindRotationIds
          ? 'Only one pick from this session matches. Broaden your filters or choose another session.'
          : settings.rotationTags?.length || settings.rotationPopularity
          ? 'Only one pick with playback matches this rotation. Try more styles or a broader popularity preference.'
          : settings.previewOnly
          ? 'Only one pick with a linked clip matches. Broaden your filters to find more picks with playback.'
          : `${settings.mode} needs at least two matches. Try broader filters.`;
        return;
      }
      preview.textContent = '';
      recentDraws.set(settings.content, [...result.selections, ...(result.reserve ? [result.reserve] : [])].map(entry => entry.id));
      startGame(result.selections, settings, names, result.reserve, result.blindChallenge ?? result.headChallenge, result.matchupCount, session, result.headPairs, result.headPrompts);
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
    if (pendingPreview === controller) {
      pendingPreview = undefined;
      setupAction.parentElement.removeAttribute('aria-busy');
    }
  }
});

function startGame(selections, settings, names, reserve, challenge, matchupCount, session, headPairs, headPrompts) {
  game = {
    selections,
    mode: settings.mode,
    criterion: settings.category,
    names,
    content: settings.content,
    genres: settings.genres,
    subgenre: settings.subgenre,
    era: settings.era,
    player: 0,
    pick: 0,
    variant: settings.blindVariant ?? 'Classic Mode',
    listeningHistory: { initial: new Map(), sampled: new Set() },
    challenge: challenge?.text ?? 'Which pick gets the aux?',
    challengeId: challenge?.id,
    blindTurns: settings.mode === blindMode ? names.map(() => createBlindTurn(selections, reserve)) : [],
    rankings: names.map(() => settings.mode === albumMode ? [...selections] : Array(selections.length).fill(null)),
    histories: names.map(() => []),
    matchupCount,
    headPairs,
    headPrompts,
    session,
    headRivalries: settings.mode === headToHeadMode ? names.map((_, i) =>
      championshipRivalries(readChampionships().games, championshipPlayerKey(names, i))) : [],
    headListening: settings.mode === headToHeadMode ? names.map(() => ({ listening: new Map() })) : [],
    headVariant: settings.headVariant ?? 'King of the Hill',
  };
  const headToHead = settings.mode === headToHeadMode;
  const available = headToHead ? matchupCount ?? selections.length - 1 : selections.length;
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
  document.body.classList.remove('blind-results-mode', 'head-arena-mode');
  if (game.mode === headToHeadMode) renderMatchup();
  else if (game.mode === albumMode) renderAlbumOrder();
  else renderTurn();
}

function showGameContent(title, ...elements) {
  clearInterval(blindClock);
  stopHeadDecision?.();
  stopHeadDecision = undefined;
  stopBlindSoundtrack?.();
  stopBlindSoundtrack = undefined;
  const sameTurn = title === gameTitle.textContent;
  gameTitle.textContent = title;
  gameContent.replaceChildren(...elements);
  gameTitle.focus({ preventScroll: sameTurn });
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

function selectionCard(item, label, showLink = game.content !== 'Artists') {
  const current = document.createElement('div');
  current.className = 'blind-pick';
  current.append(textElement('p', label), textElement('h3', itemLabel(item)));
  if (showLink) current.append(listeningLink(item));
  return current;
}

function renderTurn() {
  const { selections, player } = game;
  const turn = game.blindTurns[player];
  const pick = turn.history.length;
  const item = turn.queue[0];
  if (!item) {
    const complete = gameButton('Finish ranking', () => {
      if (complete.isConnected && !turn.queue.length) showRankingRegret();
    });
    showGameContent('Chaos Mode · Review your ranking', textElement('h3', game.challenge),
      renderBlindBoard(turn, player), renderBlindPowers(turn), complete, gameButton('Return Home', returnHome));
    return;
  }
  const tracks = game.content === 'Songs' ? [item] : item.listeningTracks ?? (item.previewTrack ? [item.previewTrack] : []);
  const timed = game.variant === 'Against the Clock';
  const styles = [{ genre: item.genre, subgenre: item.subgenre }, ...(item.otherGenres ?? [])];
  const style = styles.find(tag => (item.drawGenre ? item.drawGenre === tag.genre : game.genres.includes(tag.genre)) &&
    (!game.subgenre || game.subgenre === 'Any subgenre' || tag.subgenre === game.subgenre)) ?? styles[0];
  const genre = [...new Set([style.genre, style.subgenre].filter(Boolean))].join(' · ');
  const current = turn.revealed
    ? selectionCard(item, genre, false)
    : document.createElement('div');
  if (turn.revealed) current.prepend(current.querySelector('h3'));
  if (!turn.revealed) {
    current.className = 'blind-pick blind-mystery';
    const reveal = gameButton('Reveal', () => {
      if (!reveal.isConnected || turn.revealed) return;
      turn.revealed = true;
      if (timed) turn.deadline = performance.now() + 10_000;
      playBlindTone('reveal');
      renderTurn();
    });
    current.append(textElement('p', `${selections.length - pick} picks left`),
      textElement('h3', game.content === 'Artists' ? 'Who’s next?' : 'What’s next?'), reveal);
    current.append(textElement('small', 'Reveal to see your pick and its listening options.'));
  }
  if (turn.revealed) {
    rememberEncounteredArtists(item);
    current.prepend(rankingArtwork(item));
  }
  const stage = document.createElement('div');
  stage.className = 'blind-stage';
  stage.append(current);
  const soundtrack = turn.revealed ? blindSoundtrack(item, turn, tracks, game.content === 'Songs' ? 0 : 25, track => {
    if (game.content === 'Songs' || !track.id) return;
    const { initial, sampled } = game.listeningHistory;
    if (!initial.has(item.id)) initial.set(item.id, track.id);
    sampled.add(track.id);
    recentBlindTracks.set(game.content, game.listeningHistory);
  }) : null;
  if (soundtrack) stage.append(soundtrack.panel);

  const prefix = game.names.length > 1 ? `${game.names[player]} · ` : '';
  const progress = document.createElement('progress');
  progress.className = 'blind-progress';
  progress.max = selections.length;
  progress.value = pick;
  progress.setAttribute('aria-label', 'Picks ranked this turn');
  const layout = document.createElement('div');
  layout.className = 'blind-round';
  if (timed) layout.classList.add('blind-timed-round');
  layout.append(stage, renderBlindBoard(turn, player, item));
  const powers = game.variant === 'Chaos Mode' ? [renderBlindPowers(turn)] : [];
  const next = turn.queue[1];
  if (next && turn.peeked.has(next.id)) {
    rememberEncounteredArtists(next);
    const nextLabel = textElement('p', `Up next · ${itemLabel(next)}`);
    nextLabel.className = 'blind-next';
    if (turn.pair) nextLabel.append(gameButton('Place this pick first', () => {
      if (!nextLabel.isConnected) return;
      [turn.queue[0], turn.queue[1]] = [turn.queue[1], turn.queue[0]];
      turn.peeked.add(turn.queue[1].id);
      renderTurn();
    }));
    stage.append(nextLabel);
  }
  const question = textElement('h3', game.challenge);
  question.className = 'blind-question';
  const clock = textElement('p', '');
  clock.className = 'blind-clock';
  clock.setAttribute('role', 'timer');
  clock.hidden = !turn.deadline;
  const soundSetting = document.querySelector('#blind-sound');
  const sound = gameButton('Sound effects', () => {
    soundSetting.checked = !soundSetting.checked;
    sound.setAttribute('aria-pressed', String(soundSetting.checked));
    if (soundSetting.checked) playBlindTone('reveal');
  });
  sound.setAttribute('aria-pressed', String(soundSetting.checked));
  const controls = document.createElement('div');
  controls.className = 'blind-actions blind-round-controls';
  controls.append(sound, gameButton('Return Home', returnHome));
  const commentary = turn.comment && turn.comment.count === pick ? textElement('p', turn.comment.text) : null;
  if (commentary) {
    commentary.className = 'blind-next';
    commentary.setAttribute('role', 'status');
  }
  showGameContent(`${game.session?.label ?? game.variant} · ${prefix}Pick ${pick + 1} of ${selections.length}`, question, progress, clock, ...(commentary ? [commentary] : []),
    layout, ...powers, controls);
  stopBlindSoundtrack = soundtrack?.stop;
  soundtrack?.start();
  if (turn.deadline) {
    const tick = () => {
      const remaining = turn.deadline - performance.now();
      clock.textContent = `${Math.max(0, Math.ceil(remaining / 1000))}s to place`;
      if (remaining <= 0) placeItem(player, item.id);
    };
    blindClock = setInterval(tick, 100);
    tick();
  }
}

function renderBlindBoard(turn, player, item) {
  const positions = document.createElement('ol');
  positions.className = 'blind-positions';
  turn.placements.forEach((placed, position) => {
    const slot = document.createElement('li');
    const rank = position + 1;
    const number = textElement('span', String(rank).padStart(2, '0'));
    number.className = 'blind-rank-number';
    if (placed) {
      const locked = document.createElement('div');
      locked.className = 'blind-rank-tile blind-rank-locked';
      number.setAttribute('aria-label', `Rank ${rank}`);
      const detail = textElement('strong', itemLabel(placed));
      const lockedLabel = textElement('small', 'Locked');
      const lock = textElement('span', '🔒 ');
      lock.setAttribute('aria-hidden', 'true');
      lockedLabel.prepend(lock);
      detail.append(lockedLabel);
      locked.append(number, detail);
      slot.append(locked);
    } else {
      const button = gameButton(`Rank ${rank}`, () => placeItem(player, item.id, position));
      button.classList.add('blind-rank-tile');
      button.disabled = !turn.revealed;
      button.setAttribute('aria-label', `Rank ${rank}`);
      button.replaceChildren(number, textElement('span', 'Place here'));
      slot.append(button);
    }
    positions.append(slot);
  });
  const board = document.createElement('section');
  board.className = 'blind-rank-board';
  const boardHeader = document.createElement('div');
  boardHeader.className = 'blind-board-header';
  boardHeader.append(textElement('h4', 'Your ranking board'),
    textElement('span', `${turn.placements.filter(Boolean).length}/${turn.placements.length} locked`));
  board.append(boardHeader, textElement('p', game.criterion === 'Best overall'
      ? 'Choose an open rank. Your pick locks immediately.'
      : `Rank by ${game.criterion.toLowerCase()}. Your pick locks immediately.`), positions);
  return board;
}

function renderBlindPowers(turn) {
  const controls = document.createElement('details');
  controls.className = 'blind-powers';
  controls.open = true;
  controls.append(textElement('summary', `Power-ups · ${3 - turn.powers.length} uses left`));
  const grid = document.createElement('div');
  for (const [power, name, description] of blindPowers) {
    const card = document.createElement('div');
    const button = gameButton(turn.powers.includes(power) ? `${name} · Used` : name, () => {
      if (!controls.isConnected) return;
      if (power === 'switch') {
        showBlindSwap(turn, card);
      } else if (useBlindPower(turn, power)) {
        renderTurn();
      }
    });
    const icon = textElement('span', { second: '↶', skip: '⏭', switch: '⇄', peek: '◉', double: '▣' }[power]);
    icon.setAttribute('aria-hidden', 'true');
    button.prepend(icon);
    button.disabled = !canUseBlindPower(turn, power);
    card.append(button, textElement('small', power === 'skip' && !turn.reserve && !turn.powers.includes(power)
      ? 'No spare pick matches this draw.' : description));
    grid.append(card);
  }
  controls.append(grid);
  return controls;
}

function showBlindSwap(turn, card) {
  if (card.querySelector('select')) return;
  const fields = ['First locked rank', 'Second locked rank'].map((caption, index) => {
    const label = textElement('label', caption);
    const select = document.createElement('select');
    turn.placements.forEach((item, slot) => {
      if (item) select.add(new Option(`Rank ${slot + 1} · ${itemLabel(item)}`, slot));
    });
    select.selectedIndex = index;
    label.append(select);
    card.append(label);
    return select;
  });
  const status = textElement('small', '');
  status.setAttribute('role', 'status');
  card.append(gameButton('Swap ranks', () => {
    if (useBlindPower(turn, 'switch', fields.map(select => Number(select.value)))) renderTurn();
    else status.textContent = 'Choose two different locked ranks.';
  }), status);
  fields[0].focus();
}

function placeItem(player, itemId, position) {
  if (!game || game.player !== player) return;
  const turn = game.blindTurns[player];
  const expired = turn.deadline && performance.now() >= turn.deadline;
  if (expired) {
    const open = turn.placements.flatMap((item, index) => item ? [] : [index]);
    position = open[Math.floor(Math.random() * open.length)];
  }
  if (!placeBlindPick(turn, position, itemId)) return;
  const comment = expired ? '' : blindPlacementComment(turn, turn.placements[position], position, itemLabel);
  turn.comment = comment ? { text: comment, count: turn.history.length } : null;
  if (expired) turn.autoPlaced++;
  turn.deadline = undefined;
  playBlindTone('place');
  game.rankings[player] = turn.placements;
  if (turn.queue.length || game.variant === 'Chaos Mode') renderTurn();
  else showRankingRegret();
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
  const pair = game.headPairs?.[pick];
  const question = game.headPrompts?.[pick] ?? game.challenge;
  const incumbent = pair ? selections[pair[0]] : history.findLast(round => round.winner)?.winner ?? selections[0];
  const crossGenre = game.headVariant === 'Cross-Genre Clash';
  const encountered = new Set([selections[0].id, ...history.map(round => round.challenger.id)]);
  const total = game.matchupCount ?? selections.length - 1;
  const finale = pick + 1 === total;
  const crossOptions = crossGenre
    ? selections.filter(item => item.drawGenre !== incumbent.drawGenre && !encountered.has(item.id))
    : [];
  const challenger = pair ? selections[pair[1]] : crossGenre
    ? (finale ? crossOptions.find(item => item.finalBoss) : null) ?? crossOptions[0]
    : selections[pick + 1];
  rememberEncounteredArtists(incumbent, challenger);
  document.body.classList.add('blind-results-mode', 'head-arena-mode');
  const arena = document.createElement('section');
  arena.className = finale ? 'head-arena head-finale' : 'head-arena';
  const progress = document.createElement('progress');
  progress.max = total;
  progress.value = pick + 1;
  progress.setAttribute('aria-label', 'Matchup progress');
  const streak = pair ? 0 : history.length - history.findLastIndex(round => round.winner?.id !== incumbent.id) - 1;
  const previous = history.at(-1);
  const quick = game.headVariant === 'Quick Fire';
  const commentary = quick ? '' : pair ? (finale ? 'One last vote before the standings lock.' : '')
    : streak === 5 ? `${incumbent.title} has won five straight. Somebody make a case for the challenger.`
    : streak >= 2
    ? `${incumbent.title} has won ${streak} straight. Next up: ${challenger.title}.`
    : finale ? `${incumbent.title} made it to the final. ${challenger.title} has one vote to take the title.`
      : !pick ? `${incumbent.title} and ${challenger.title} open the championship.`
        : previous?.winner?.id === previous?.challenger.id
          ? `${incumbent.title} just took the seat. Now comes the first defense.` : '';
  const reaction = textElement('p', commentary);
  reaction.setAttribute('role', 'status');
  const board = document.createElement('div');
  board.className = 'head-versus';
  const choices = [];
  const clock = textElement('div', '');
  clock.className = 'head-timer';
  clock.setAttribute('role', 'timer');
  let expired = false;
  let deadline;
  const series = game.headRivalries[player].get(rivalryKey(incumbent, challenger));
  const rivalry = series?.count >= 3;
  let listeningOpen = false;
  let decision;
  const syncDecision = () => decision?.setActive(!document.hidden && !listeningOpen && !expired);
  const listening = headListeningDock(game.content, game.headListening[player], open => {
    listeningOpen = open;
    syncDecision();
  });
  const listenButtons = [];
  function resolve(winner, loser) {
    if (!board.isConnected || !game || game.player !== player || game.pick !== pick) return;
    clearInterval(blindClock);
    stopBlindSoundtrack?.();
    listenButtons.forEach(button => { button.disabled = true; });
    choices.forEach(button => { button.disabled = true; });
    const decisionMs = decision.finish();
    stopHeadDecision?.();
    if (winner) {
      const overthrown = winner.id === challenger.id && streak >= 5;
      reaction.textContent = pair || quick ? '' : overthrown ? `${headItemLabel(winner)} just ended a ${streak}-win run.`
        : rivalry ? `This rivalry is getting personal. ${headItemLabel(winner)} takes this one.`
          : finale ? `${headItemLabel(winner)} takes the title over ${headItemLabel(loser)}.`
            : pick === 0 ? `${headItemLabel(loser)} is already headed home. ${headItemLabel(winner)} moves on.`
              : winner.id === challenger.id ? `New champion. ${headItemLabel(winner)} sends ${headItemLabel(loser)} home.` : '';
    }
    history.push({ incumbent, challenger, winner, loser, question, decisionMs: winner ? decisionMs : undefined, rivalry });
    game.pick++;
    setTimeout(() => {
      if (!board.isConnected) return;
      if (game.pick < total) renderMatchup();
      else finishTurn();
    }, quick || matchMedia('(prefers-reduced-motion: reduce)').matches || arena.classList.contains('head-no-motion') ? 0 : 240);
  }
  const vs = textElement('span', 'VS');
  vs.className = 'head-vs';
  for (const [item, label, opponent, side] of [
    [incumbent, pair ? 'Contender' : pick ? 'Defending Champion' : 'Opening Contender', challenger, 'champion'],
    [challenger, pair ? 'Contender' : 'Challenger', incumbent, 'challenger'],
  ]) {
    const card = document.createElement('article');
    card.className = `head-competitor head-${side}`;
    const choose = gameButton(`Choose ${item.title}`, () => {
      if (choose.disabled || expired || (deadline && performance.now() >= deadline)) return;
      card.dataset.outcome = 'winner';
      if (pick && !pair && item === challenger && history.some(round => round.winner)) card.classList.add('head-title-change');
      board.querySelector(`.head-${side === 'champion' ? 'challenger' : 'champion'}`).dataset.outcome = 'eliminated';
      resolve(item, opponent);
    });
    choices.push(choose);
    const listen = listening.button(item);
    listenButtons.push(listen);
    const strap = streak && side === 'champion' ? `♛ ${label} · ${streak} straight` : label;
    const style = textElement('p', item.drawGenre ?? item.genre);
    style.className = 'head-genre';
    card.append(textElement('p', strap), rankingArtwork(item), textElement('h3', itemLabel(item)), style);
    if (streak && side === 'champion') card.append(championshipBelt(streak));
    card.append(choose, listen);
    board.append(card);
    if (side === 'champion') board.append(vs);
  }
  const heading = textElement('h3', question);
  heading.className = 'head-battle-question';
  arena.append(progress, heading, reaction);
  if (pair && !pick) arena.append(textElement('p',
    'Everyone faces the same pairs. Most wins takes the title. Ties go to fewer losses, then the direct matchup, then card order.'));
  if (!quick && previous && !pair && history.some(round => round.winner)) {
    const path = document.createElement('details');
    const decisions = history.filter(round => round.winner);
    const defenses = decisions.slice(1).filter((round, index) =>
      round.winner.id === incumbent.id && round.incumbent.id === incumbent.id && decisions[index].winner.id === incumbent.id).length;
    path.className = 'head-live-path';
    path.append(textElement('summary', `${incumbent.title} holds the belt · ${defenses} defenses`));
    for (const round of decisions) {
      path.append(textElement('p', `${headItemLabel(round.winner)} over ${headItemLabel(round.loser)}`));
    }
    arena.append(path);
  }
  arena.append(board);
  if (finale && !quick) {
    const intro = textElement('p', pair ? 'FINAL MATCHUP' : 'FINAL BOSS');
    intro.className = 'head-finale-title';
    arena.prepend(intro);
    if (!pair) arena.append(textElement('p', streak
      ? `${challenger.title} gets one shot to end ${incumbent.title}’s ${streak}-win streak.`
      : `${challenger.title} is the last contender before the crown is decided.`));
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const skipIntro = gameButton('Skip Animations', () => {
        arena.classList.add('head-no-motion');
        choices[0].focus({ preventScroll: true });
        skipIntro.disabled = true;
      });
      arena.prepend(skipIntro);
    }
  }
  if (!gameNotice.hidden) arena.prepend(textElement('p', gameNotice.textContent));
  const skip = gameButton('Skip Matchup', () => resolve(null, null));
  skip.hidden = true;
  if (quick) arena.prepend(clock, skip);
  if (rivalry) arena.insertBefore(rivalryCard(series, incumbent, challenger), board);
  arena.append(listening.dock);
  showGameContent(`${game.session?.label ?? game.headVariant} · ${game.names[player]} · Matchup ${pick + 1} of ${total}`,
    arena, gameButton('Return Home', returnHome));
  decision = createDecisionClock(() => performance.now(), !document.hidden);
  document.addEventListener('visibilitychange', syncDecision);
  stopHeadDecision = () => {
    decision.finish();
    document.removeEventListener('visibilitychange', syncDecision);
  };
  if (quick) {
    deadline = performance.now() + 5000;
    const update = () => {
      const seconds = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
      if (seconds) {
        clock.textContent = `${seconds}s to choose`;
        return;
      }
      clearInterval(blindClock);
      expired = true;
      syncDecision();
      clock.textContent = 'Time expired. Skip to continue.';
      choices.forEach(button => { button.disabled = true; });
      skip.hidden = false;
    };
    update();
    blindClock = setInterval(update, 100);
  }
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
  clearInterval(blindClock);
  stopHeadDecision?.();
  stopHeadDecision = undefined;
  stopBlindSoundtrack?.();
  stopBlindSoundtrack = undefined;
  game = undefined;
  document.body.classList.remove('blind-results-mode', 'head-arena-mode');
  gameContent.replaceChildren();
  gamePanel.hidden = true;
  setupGrid.hidden = false;
  if (window.location.hash && window.location.hash !== '#home') window.location.hash = '#home';
  setup.querySelector('button[type="submit"]').focus();
}

function gameEndActions(challenge, replayLabel = 'Play Again') {
  const actions = document.createElement('div');
  actions.className = 'blind-actions';
  actions.append(gameButton(replayLabel, () => {
    returnHome();
    blindReplayChallenge = challenge;
    setup.requestSubmit();
  }), gameButton('Return Home', returnHome));
  return actions;
}

function renderResults(selectedPlayer = 0) {
  if (game.mode === headToHeadMode) {
    renderHeadResults(game);
    return;
  }
  if (game.mode === blindMode) {
    document.body.classList.add('blind-results-mode');
    playBlindTone('finish');
    const actions = gameEndActions(game.challengeId, 'Run It Back');
    const profileLink = textElement('a', 'View Listener Profiles');
    profileLink.href = '#profile';
    profileLink.addEventListener('click', returnHome);
    actions.append(profileLink);
    if (!game.resultId) {
      game.resultId = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
      recordCompletedRankings(game);
    }
    showGameContent('Blind Rankings Results', ...finalizeBlindResults(game, actions, selectedPlayer), actions);
    return;
  }
  const results = document.createElement('div');
  results.className = 'blind-results';
  game.names.forEach((name, index) => {
    const column = document.createElement('div');
    const list = document.createElement('ol');
    list.className = 'rank-cards';
    list.setAttribute('role', 'list');
    column.append(textElement('h3', name));
    column.append(textElement('p', `Criterion: ${game.criterion}`));
    for (const item of game.rankings[index]) list.append(textElement('li', itemLabel(item)));
    column.append(list);
    results.append(column);
  });
  const title = game.names.length > 1 ? 'Compare Rankings' : 'Your Ranking';
  const actions = gameEndActions();
  recordCompletedRankings(game);
  const profileLink = textElement('a', 'View Listener Profiles');
  profileLink.href = '#profile';
  actions.append(profileLink);
  showGameContent(title, results, actions);
}
