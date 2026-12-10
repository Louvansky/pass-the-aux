'use strict';

(() => {
  const rules = DraftRules;
  const room = document.querySelector('#music-draft');
  const dashboard = document.querySelector('main.dashboard');
  const launcher = document.querySelector('#draft-launch');
  const activeKey = 'pass-the-aux.music-draft.v1';
  const recentKey = 'pass-the-aux.music-draft-recent.v1';
  let metadata;
  let state;
  let preview;
  let interval;
  let pending;
  let view = 0;
  let setupSettings;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let search = '';
  let sort = 'Challenge fit';
  let boardFilter = 'All artists';
  let page = 0;
  let selected;
  const listening = { listening: new Map() };
  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  };
  const write = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
  };
  const recentArtists = () => {
    const recent = read(recentKey, []);
    return Array.isArray(recent) ? recent.filter(id => typeof id === 'string') : [];
  };
  const button = (label, action, className = '') => {
    const element = gameButton(label, action);
    if (className) element.classList.add(className);
    return element;
  };
  const node = (tag, className, ...children) => {
    const element = document.createElement(tag);
    element.className = className;
    element.append(...children);
    return element;
  };
  const text = (tag, value) => textElement(tag, value);
  const heading = (title, subtitle) => node('header', 'draft-banner', text('p', 'Pass the Aux / Music Draft'),
    focusTarget(text('h1', title)), text('p', subtitle));
  const panel = (title, ...children) => node('section', 'draft-panel', text('h2', title), ...children);
  const focusTarget = element => { element.tabIndex = -1; return element; };
  function focusHeading() { room.querySelector('h1')?.focus({ preventScroll: true }); }

  async function api(path, payload) {
    const response = await fetch(path, payload === undefined ? undefined : {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? 'The draft request failed.');
    return data;
  }

  function stopPreview() {
    preview?.stop();
    preview = undefined;
  }

  function stopClock() {
    clearInterval(interval);
    interval = undefined;
  }

  function home() {
    view++;
    if (state?.deadline && room.querySelector('.draft-turn')) {
      state.remaining = Math.max(0, state.deadline - Date.now());
      state.deadline = 0;
      save();
    }
    stopClock();
    stopPreview();
    room.hidden = true;
    dashboard.hidden = false;
    document.body.classList.remove('draft-active');
    room.replaceChildren();
    launcher.focus({ preventScroll: true });
  }

  function save() {
    const saved = write(activeKey, state);
    if (!saved) state.storageWarning = true;
    return saved;
  }

  function defaults() {
    return { genres: [...metadata.genres.filter(genre => genre !== 'All genres')], era: 'All Time',
      evaluation: 'Career', popularity: 'Balanced mix', challenge: Object.keys(rules.challenges)[0], size: 5, timer: 0,
      difficulty: 'Competitive', order: 'random', showdown: 'score',
      participants: [{ name: 'Player 1', label: 'Side A Records', cpu: false },
        { name: 'CPU 1', label: 'After Hours Records', cpu: true }] };
  }

  function dropdown(name, choices, value) {
    const select = document.createElement('select');
    select.name = name;
    for (const choice of choices) select.append(new Option(choice.label ?? choice, choice.value ?? choice));
    select.value = value;
    return select;
  }
  const field = (label, input) => node('label', 'draft-field', text('span', label), input);
  const group = (label, ...children) => node('fieldset', 'draft-fieldset', text('legend', label), ...children);
  const alert = () => {
    const element = node('p', 'draft-error');
    element.setAttribute('role', 'alert');
    return element;
  };
  const numberedChoices = (values, label) => values.map(value => ({ value, label: label(value) }));

  function renderSetup() {
    stopClock();
    stopPreview();
    const settings = setupSettings ?? defaults();
    const genres = group('Genres');
    const chips = node('div', 'draft-chips');
    const count = text('p', '');
    count.setAttribute('aria-live', 'polite');
    const choices = metadata.genres.filter(genre => genre !== 'All genres').map(genre => {
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.value = genre;
      input.checked = settings.genres.includes(genre);
      chips.append(node('label', '', input, text('span', genre)));
      return input;
    });
    const countGenres = () => { count.textContent = `${choices.filter(input => input.checked).length} genres selected`; };
    choices.forEach(input => input.addEventListener('change', countGenres));
    countGenres();
    genres.append(node('div', 'draft-actions',
      button('Select all', () => { choices.forEach(input => { input.checked = true; }); countGenres(); }),
      button('Clear all', () => { choices.forEach(input => { input.checked = false; }); countGenres(); })), chips, count);
    const challenge = dropdown('challenge', Object.keys(rules.challenges), settings.challenge);
    const priorityFields = Array.from({ length: 3 }, (_, index) => dropdown('priority', [
      { label: index === 2 ? 'None' : 'Choose an attribute', value: '' }, ...rules.attributes,
    ], settings.priorities?.[index] ?? ''));
    const priorities = group('Custom scoring priorities, strongest first',
      ...priorityFields.map((input, index) => field(`Priority ${index + 1}`, input)));
    const prioritiesHelp = text('p', '');
    const updateChallenge = () => {
      const custom = challenge.value === 'Custom Draft Challenge';
      priorities.hidden = !custom;
      prioritiesHelp.textContent = custom ? 'Choose two or three distinct attributes.' :
        `Scoring priorities · ${rules.challenges[challenge.value].weights.join(' / ')}`;
    };
    challenge.addEventListener('change', updateChallenge);
    updateChallenge();
    const humanOptions = numberedChoices([1, 2, 3, 4, 5, 6], n => n);
    const cpuOptions = numberedChoices([0, 1, 2, 3, 4, 5], n => n);
    const humanCount = dropdown('humans', humanOptions, settings.participants.filter(player => !player.cpu).length);
    const cpuCount = dropdown('cpus', cpuOptions, settings.participants.filter(player => player.cpu).length);
    const participants = group('Participant names and labels');
    const playerRows = node('div', 'draft-players');
    participants.append(playerRows);
    const playerValues = [];
    const preserved = [false, true].map(cpu => settings.participants.filter(player => player.cpu === cpu));
    function renderPlayers() {
      playerValues.forEach(({ name, label, cpu, index }) => { preserved[Number(cpu)][index] = { name: name.value, label: label.value }; });
      playerValues.length = 0;
      playerRows.replaceChildren();
      for (const [type, total] of [Number(humanCount.value), Number(cpuCount.value)].entries()) {
        for (let index = 0; index < total; index++) {
          const cpu = Boolean(type);
          const descriptor = `${cpu ? 'CPU' : 'Player'} ${index + 1}`;
          const name = document.createElement('input');
          const label = document.createElement('input');
          name.maxLength = label.maxLength = 32;
          name.required = label.required = true;
          name.value = preserved[type][index]?.name ?? descriptor;
          label.value = preserved[type][index]?.label ?? `${descriptor} Records`;
          playerValues.push({ name, label, cpu, index });
          const row = node('div', 'draft-player', field(`${descriptor} name`, name), field(`${descriptor} label`, label));
          if (cpu) row.dataset.cpu = 'true';
          playerRows.append(row);
        }
      }
    }
    humanCount.addEventListener('change', renderPlayers);
    cpuCount.addEventListener('change', renderPlayers);
    renderPlayers();
    const era = dropdown('era', metadata.eras, settings.era);
    const popularity = dropdown('popularity', metadata.artistPopularity, settings.popularity);
    const difficulty = dropdown('difficulty', rules.difficulties, settings.difficulty);
    const size = dropdown('size', numberedChoices(rules.sizes, n => `${n} artists`), settings.size);
    const timer = dropdown('timer', numberedChoices(rules.timers, n => n ? `${n} seconds` : 'Off'), settings.timer);
    const order = dropdown('order', [{ label: 'Randomize', value: 'random' }, { label: 'Choose starting positions', value: 'manual' }], settings.order);
    const showdown = dropdown('showdown', [{ label: 'Simulated scoring', value: 'score' }, { label: 'Vote on this device (3–6 humans)', value: 'vote' }], settings.showdown);
    const error = alert();
    const submit = node('button', 'draft-primary', 'Start Classic Draft');
    submit.type = 'submit';
    const form = node('form', 'draft-setup', panel('Draft settings', field('Challenge', challenge), prioritiesHelp, priorities, genres,
      node('div', 'draft-settings', field('Era', era), field('Artist popularity', popularity), field('Roster size', size),
        field('Pick timer', timer), field('CPU difficulty', difficulty), field('Draft order', order), field('Showdown', showdown))),
    panel('Front office', node('div', 'draft-settings', field('Human players', humanCount), field('CPU opponents', cpuCount)),
      participants, error, node('div', 'draft-actions', submit,
        button('Quick Draft', () => start(defaults(), error, form)), button('Return Home', home))));
    const manual = node('div', 'draft-manual');
    participants.after(manual);
    function renderPositions() {
      manual.replaceChildren();
      manual.hidden = order.value !== 'manual';
      if (manual.hidden) return;
      manual.append(group('Starting positions', ...playerValues.map(({ cpu, index }, position) => {
        const select = dropdown('position', numberedChoices(playerValues.map((_, i) => i + 1), n => n), position + 1);
        return field(`${cpu ? 'CPU' : 'Player'} ${index + 1}`, select);
      })));
    }
    [order, humanCount, cpuCount].forEach(select => select.addEventListener('change', renderPositions));
    renderPositions();
    form.addEventListener('submit', event => {
      event.preventDefault();
      const positions = [...manual.querySelectorAll('select')].map(input => Number(input.value));
      if (positions.length && new Set(positions).size !== positions.length) {
        error.textContent = 'Assign each participant a different starting position.';
        return;
      }
      const lineup = playerValues.map(({ name, label, cpu }, index) =>
        ({ name: name.value.trim(), label: label.value.trim(), cpu, position: positions[index] ?? index }));
      lineup.sort((a, b) => a.position - b.position);
      start({ genres: choices.filter(input => input.checked).map(input => input.value),
        evaluation: 'Career', era: era.value, popularity: popularity.value, challenge: challenge.value, size: Number(size.value), timer: Number(timer.value),
        difficulty: difficulty.value, order: order.value, showdown: showdown.value,
        ...(challenge.value === 'Custom Draft Challenge' ? { priorities: priorityFields.map(input => input.value).filter(Boolean) } : {}),
        participants: lineup.map(({ name, label, cpu }) => ({ name, label, cpu })) }, error, form);
    });
    const saved = read(activeKey, null);
    const resume = saved?.phase && saved.phase !== 'results' && Array.isArray(saved.board) &&
      Array.isArray(saved.lineup) && saved.settings && saved.seed
      ? panel('Draft in progress', text('p', saved.settings.challenge),
        button('Resume Draft', () => { state = saved; selected = undefined; render(); focusHeading(); }, 'draft-primary'),
        button('Discard Draft', () => {
          if (!window.confirm('Discard this unfinished draft?')) return;
          write(activeKey, null);
          renderSetup();
          focusHeading();
        })) : '';
    room.replaceChildren(heading('Own the label', 'Draft a roster. Send your artists into the Record Label Showdown.'),
      resume, form);
  }

  async function start(settings, error, form) {
    if (pending === view) return;
    const requestView = view;
    pending = requestView;
    error.textContent = 'Scouting the artist pool…';
    const controls = [...form.querySelectorAll('button, input, select')];
    controls.forEach(control => { control.disabled = true; });
    try {
      const recentBeforeDraw = recentArtists();
      const drawn = await api('/api/draft', { ...settings, recent: recentBeforeDraw });
      if (view !== requestView) return;
      setupSettings = settings;
      const storedSettings = { ...settings, recent: recentBeforeDraw, participants: drawn.lineup.map(({ name, label, cpu }) => ({ name, label, cpu })) };
      state = { ...drawn, settings: storedSettings, picks: [], rounds: [], watch: {}, events: [], phase: 'draft', choices: [],
        votes: [], skipMotion: false, deadline: 0 };
      const recent = [...new Set([...drawn.board.map(artist => artist.id), ...recentBeforeDraw])].slice(0, 180);
      write(recentKey, recent);
      search = '';
      sort = 'Challenge fit';
      boardFilter = 'All artists';
      page = 0;
      selected = undefined;
      listening.listening.clear();
      listening.closedListening?.clear();
      save();
      render();
      focusHeading();
    } catch (failure) {
      error.textContent = failure.message;
    } finally {
      if (pending === requestView) pending = undefined;
      controls.forEach(control => { control.disabled = false; });
    }
  }

  const pickOrder = () => rules.order(state.lineup.length, state.settings.size);
  const currentPlayer = () => pickOrder()[state.picks.length];
  const artistFor = id => state.board.find(artist => artist.id === id);
  const availableArtists = () => state.board.filter(artist => !state.picks.includes(artist.id));
  const rosterFor = player => {
    const order = pickOrder();
    return state.picks.flatMap((id, index) => order[index] === player ? [artistFor(id)] : []);
  };

  function recommendation(player, difficulty = state.settings.difficulty) {
    const available = availableArtists();
    const scarcity = new Map();
    for (const artist of available) scarcity.set(artist.subgenre, (scarcity.get(artist.subgenre) ?? 0) + 1);
    const next = pickOrder().slice(state.picks.length + 1).indexOf(player);
    const rivals = state.lineup.flatMap((_, index) => index === player ? [] :
      rosterFor(index).slice(-2).map(artist => artist.genre));
    return rules.cpuPick(available, rosterFor(player), state.lineup[player], state.priorities, difficulty,
      { scarcity, rivals, wait: next < 0 ? 0 : next });
  }

  function makePick(id, auto = false) {
    const player = currentPlayer();
    const artist = artistFor(id);
    if (state.phase !== 'draft' || player === undefined || !artist || state.picks.includes(id)) return;
    if (!auto && state.lineup[player].cpu) return;
    const { label, personality } = state.lineup[player];
    const previous = state.picks.slice(-2).map(artistFor);
    const stolen = state.lineup.flatMap(({ name }, index) =>
      index !== player && state.watch[index]?.includes(id) ? [name] : []);
    const roster = rosterFor(player);
    const weakness = rules.rosterProfile(roster).at(-1);
    let detail = `${label} adds ${artist.name}.`;
    if (stolen.length) detail = `${label} took ${artist.name} off ${stolen.join(' and ')}’s watchlist.`;
    else if (previous.length === 2 && previous.every(entry => entry.subgenre === artist.subgenre)) {
      detail = `A run on ${artist.subgenre}: ${artist.name} makes three straight.`;
    } else if (personality === 'The Hidden Gem Scout' && artist.popularity === 'Underrated') {
      detail = `${personality} is backing an underrated pick in ${artist.name}.`;
    } else if (personality && rules.fit(artist, state.priorities) + 10 < Math.max(...availableArtists().map(entry => rules.fit(entry, state.priorities)))) {
      detail = `${personality} passed on higher challenge ratings to take ${artist.name}.`;
    } else if (personality && roster.length && artist.ratings[weakness.key] >= weakness.score + 12) {
      detail = `${personality} added ${artist.name} to improve ${weakness.key.toLowerCase()}.`;
    } else if (personality) {
      const specialty = rules.rosterProfile([artist])[0].key;
      detail = `${personality} chose ${artist.name}, whose best draft rating is ${specialty.toLowerCase()}.`;
    } else if (auto) detail = `Time expired. ${label} auto-picked ${artist.name}.`;
    state.events.push({ id, player, detail, steal: Boolean(stolen.length) });
    state.picks.push(id);
    state.deadline = 0;
    delete state.remaining;
    if (state.picks.length === pickOrder().length) state.phase = 'showdown';
    selected = undefined;
    page = 0;
    save();
    render();
    if (!auto || state.phase !== 'draft') focusHeading();
  }

  function rosterCard(player, index, full = false) {
    const roster = rosterFor(index);
    const profile = rules.rosterProfile(roster);
    const card = node('article', 'draft-roster', text('h3', player.label),
      text('p', [player.name, player.personality].filter(Boolean).join(' · ')));
    const artists = node('ul', 'draft-roster-list');
    roster.forEach(artist => artists.append(node('li', '', rankingArtwork(artist), node('span', '',
      text('strong', artist.name), text('small', rules.roles[rules.rosterProfile([artist])[0].key])))));
    card.append(artists, text('p', `${roster.length}/${state.settings.size} artists`));
    if (roster.length) card.append(text('p', `Strength · ${profile[0].key} ${profile[0].score}`),
      text('p', `Room to improve · ${profile.at(-1).key} ${profile.at(-1).score}`),
      text('p', `Chemistry · ${rules.chemistry(roster)}`));
    if (full) card.append(text('p', `Specialties · ${[...new Set(roster.map(artist => rules.rosterProfile([artist])[0].key))].join(', ')}`));
    return card;
  }

  function renderRoom() {
    const order = pickOrder();
    const pick = state.picks.length;
    const index = order[pick];
    const player = state.lineup[index];
    const watchlist = state.watch[index] ?? [];
    const remaining = availableArtists();
    const clock = node('span', 'draft-clock');
    const turnInfo = node('div', 'draft-turn',
      text('strong', `Round ${Math.floor(pick / state.lineup.length) + 1} / ${state.settings.size} · Pick ${pick + 1} / ${order.length}`),
      clock);
    const upcoming = order.slice(pick + 1, pick + 6).map((slot, i) => `${pick + i + 2}. ${state.lineup[slot].label}`);
    const schedule = node('div', 'draft-schedule', text('p', upcoming.length ? `Up next · ${upcoming.join(' / ')}` : 'Final pick · Last chance to cover a roster weakness'),
      text('p', `Starting order · ${state.lineup.map(entry => entry.label).join(' / ')}`));
    const recent = state.events.at(-1);
    const announcement = recent ? node('div', 'draft-announcement', rankingArtwork(artistFor(recent.id)),
      node('div', '', text('strong', pick === 1 ? 'First overall pick' : recent.steal ? 'Draft steal' : 'Latest pick'), text('p', recent.detail))) : '';
    if (announcement) announcement.setAttribute('role', 'status');

    const board = node('div', 'draft-board');
    const detail = node('section', 'draft-inspect');
    const lookup = document.createElement('input');
    lookup.type = 'search';
    lookup.value = search;
    lookup.maxLength = 80;
    const sorter = dropdown('sort', ['Challenge fit', 'Name', ...rules.attributes], sort);
    const filters = dropdown('filter', ['All artists', 'My watchlist', ...state.settings.genres], boardFilter);
    function inspect() {
      stopPreview();
      const artist = artistFor(selected);
      detail.replaceChildren();
      if (!artist || state.picks.includes(artist.id)) {
        detail.append(text('p', 'Select an artist to inspect their ratings and listen.'));
        return;
      }
      const traits = node('dl', 'draft-ratings');
      Object.entries(artist.ratings).forEach(([key, value]) => traits.append(node('div', '', text('dt', key), text('dd', String(value)))));
      detail.append(node('header', 'draft-artist', rankingArtwork(artist),
        node('div', '', focusTarget(text('h3', artist.name)), text('p', `${artist.subgenre} · ${artist.popularity}`))),
      text('p', `${rules.roles[rules.rosterProfile([artist])[0].key]} · Challenge fit ${Math.round(rules.fit(artist, state.priorities))} · Chemistry with this roster ${rules.chemistry([...rosterFor(index), artist])}`),
      traits, text('p', `Overall ability ${artist.ability ?? Math.round(rules.average(Object.values(artist.ratings)))} · ${artist.ratingSource ?? 'Original draft ratings'}`),
      text('p', 'Ratings are subjective game values. Sparse tags receive conservative estimates.'));
      if (!player.cpu) {
        const isWatching = watchlist.includes(artist.id);
        const watch = button(isWatching ? 'Remove from Watchlist' : 'Add to Watchlist', () => {
          const matches = state.watch[index] ?? [];
          state.watch[index] = matches.includes(artist.id) ? matches.filter(id => id !== artist.id) : [...matches, artist.id];
          watchlist.splice(0, watchlist.length, ...state.watch[index]);
          const active = watchlist.includes(artist.id);
          watch.textContent = active ? 'Remove from Watchlist' : 'Add to Watchlist';
          watch.setAttribute('aria-pressed', String(active));
          save();
          renderBoard();
        });
        watch.setAttribute('aria-pressed', String(isWatching));
        detail.append(node('div', 'draft-actions', button(`Draft ${artist.name}`, () => makePick(artist.id), 'draft-primary'), watch));
      }
      if (artist.listeningTracks.length) {
        preview = blindSoundtrack(artist, listening, artist.listeningTracks, 30, () => {}, 'Artists');
        preview.panel.querySelector('summary').textContent = 'Listen before you draft';
        detail.append(preview.panel);
        preview.start();
      } else detail.append(text('p', 'No catalog preview is available for this artist.'));
    }
    function renderBoard() {
      const term = search.trim().toLowerCase();
      const filtered = remaining.filter(artist =>
        (boardFilter === 'All artists' || (boardFilter === 'My watchlist' ? watchlist.includes(artist.id) :
          artist.genre === boardFilter || artist.otherGenres?.some(tag => tag.genre === boardFilter))) &&
        [artist.name, artist.subgenre, artist.genre].some(value => value.toLowerCase().includes(term)));
      const value = artist => sort === 'Challenge fit' ? rules.fit(artist, state.priorities) : artist.ratings[sort];
      filtered.sort((a, b) => sort === 'Name' ? a.name.localeCompare(b.name) : value(b) - value(a) || a.name.localeCompare(b.name));
      page = Math.min(page, Math.max(0, Math.ceil(filtered.length / 12) - 1));
      const list = node('div', 'draft-artist-grid');
      filtered.slice(page * 12, page * 12 + 12).forEach(artist => {
        const pickArtist = button('', () => {
          selected = artist.id;
          renderBoard();
          inspect();
          detail.querySelector('h3')?.focus();
        }, 'draft-artist');
        pickArtist.setAttribute('aria-pressed', String(selected === artist.id));
        pickArtist.append(rankingArtwork(artist), node('span', '', text('strong', artist.name),
          text('small', `${artist.subgenre} · ${Math.round(sort === 'Name' ? rules.fit(artist, state.priorities) : value(artist))}${watchlist.includes(artist.id) ? ' · ★' : ''}`)));
        list.append(pickArtist);
      });
      const previous = button('Previous', () => { page--; renderBoard(); board.querySelector('h3').focus(); });
      const next = button('Next', () => { page++; renderBoard(); board.querySelector('h3').focus(); });
      previous.disabled = page === 0;
      next.disabled = (page + 1) * 12 >= filtered.length;
      board.replaceChildren(focusTarget(text('h3', `${filtered.length} available`)), list, node('div', 'draft-actions', previous, next));
    }
    lookup.addEventListener('input', () => { search = lookup.value; page = 0; renderBoard(); });
    sorter.addEventListener('change', () => { sort = sorter.value; page = 0; renderBoard(); });
    filters.addEventListener('change', () => { boardFilter = filters.value; page = 0; renderBoard(); });
    renderBoard();
    const history = node('ol', 'draft-history');
    state.events.slice(-5).reverse().forEach(event => {
      history.append(text('li', event.detail));
    });
    const boardPanel = panel('Available artists', node('div', 'draft-settings', field('Search artist or style', lookup),
      field('Sort by', sorter), field('Board filter', filters)), board);
    const inspector = panel('Artist room', detail, text('h3', 'Recent picks'), history);
    const top = heading(`${player.label} on the clock`, state.settings.challenge);
    room.replaceChildren(top, turnInfo, schedule, announcement,
      node('div', 'draft-room-grid', boardPanel, inspector),
      panel('Player rosters', node('div', 'draft-rosters', ...state.lineup.map((entry, i) => rosterCard(entry, i)))),
      commonActions());
    inspect();

    if (player.cpu) {
      clock.textContent = 'CPU scouting';
      const renderedState = state;
      interval = setTimeout(() => {
        if (state === renderedState && !room.hidden) makePick(recommendation(index).id, true);
      }, state.skipMotion || reducedMotion.matches ? 80 : 525);
    } else if (state.settings.timer) {
      state.deadline ||= Date.now() + (state.remaining ?? state.settings.timer * 1000);
      delete state.remaining;
      save();
      const updateClock = () => {
        const seconds = Math.max(0, Math.ceil((state.deadline - Date.now()) / 1000));
        clock.textContent = `${seconds}s`;
        if (!seconds) makePick(recommendation(index, 'Competitive').id, true);
      };
      interval = setInterval(updateClock, 200);
      // Defer an expired saved turn until this render has finished.
      if (state.deadline > Date.now()) updateClock();
      else clock.textContent = '0s';
    } else clock.textContent = 'Timer off';
  }

  function commonActions() {
    const skip = document.createElement('input');
    skip.type = 'checkbox';
    skip.checked = state.skipMotion;
    skip.addEventListener('change', () => {
      state.skipMotion = skip.checked;
      room.classList.toggle('draft-skip-motion', skip.checked);
      save();
    });
    return node('footer', 'draft-actions', button('Save & Return Home', home),
      node('label', 'draft-motion', skip, 'Skip animations'),
      state.storageWarning ? text('p', 'This browser could not save the draft. Keep this page open to continue.') : '');
  }

  const matchNotes = {
    Hitmaking: 'Hooks and hit potential lead this category.',
    Lyricism: 'Writing is the lead rating in this category.',
    Versatility: 'This round rewards the ability to cover different styles.',
    Chemistry: 'Complementary strengths, style variety, and explicitly credited collaborations lead this category. The representative’s versatility also counts.',
    'Commercial appeal': 'The representative’s commercial appeal leads this category.',
    Emotion: 'Emotional impact leads this category.',
    'Challenge fit': 'The selected draft priorities decide this category.',
  };

  function used(id) {
    return state.rounds.filter(round => round.representatives.includes(id)).length;
  }

  function scoreRound(index, round) {
    const category = rules.categories[index];
    const scores = round.votes
      ? state.lineup.map((_, player) => round.votes.filter(vote => vote === player).length)
      : round.representatives.map((id, player) => rules.roundScore(category, artistFor(id), rosterFor(player), state.priorities));
    return { category, scores };
  }

  function roundPanel(index) {
    const round = state.rounds[index];
    const { category, scores } = state.result?.rounds[index] ?? scoreRound(index, round);
    const winners = state.lineup.filter((_, player) => scores[player] === Math.max(...scores));
    const title = winners.length > 1 ? `Tied · ${winners.map(player => player.label).join(' / ')}` : `${winners[0].label} wins`;
    const list = node('ul', 'draft-match-list', ...round.representatives.map((id, index) =>
      node('li', '', rankingArtwork(artistFor(id)), node('span', '', text('strong', artistFor(id).name),
        text('small', state.lineup[index].label)), text('b', round.votes ? `${scores[index]} votes` : `${scores[index]}/99`))));
    const spread = [...scores].sort((a, b) => b - a);
    const margin = spread[0] - spread[1];
    const explanation = round.votes ? 'Players voted on the shared device.' : matchNotes[category];
    return panel(category, text('strong', title), text('p', margin ? `${explanation} Winning margin: ${margin}.` : explanation), list);
  }

  function completeRound() {
    state.rounds.push({ representatives: [...state.choices],
      ...(state.settings.showdown === 'vote' ? { votes: [...state.votes] } : {}) });
    state.choices = [];
    state.votes = [];
    state.reveal = true;
    save();
    render();
    focusHeading();
  }

  function renderShowdown() {
    const index = state.rounds.length;
    const category = rules.categories[index];
    const top = heading('Record Label Showdown', state.reveal
      ? `Category ${index} of ${rules.categories.length} complete`
      : `Category ${index + 1} of ${rules.categories.length} · ${category}`);
    const limit = rules.usageLimit(state.settings.size);
    if (state.reveal) {
      const error = alert();
      room.replaceChildren(top, roundPanel(index - 1), node('div', 'draft-actions',
        index === rules.categories.length
          ? button('Reveal Final Standings', async event => {
            const control = event.currentTarget;
            if (control.disabled) return;
            control.disabled = true;
            const requestView = view;
            error.textContent = 'Checking the final score…';
            try {
              const result = await api('/api/draft/showdown', { settings: state.settings, seed: state.seed, picks: state.picks, rounds: state.rounds });
              if (requestView !== view) return;
              state.result = result;
              state.phase = 'results';
              save();
              render();
              focusHeading();
            } catch (failure) {
              error.textContent = failure.message;
              control.disabled = false;
            }
          }, 'draft-primary')
          : button('Next Category', () => { state.reveal = false; save(); render(); focusHeading(); }, 'draft-primary')),
      error, commonActions());
      return;
    }
    const participant = state.choices.length;
    if (participant < state.lineup.length) {
      const player = state.lineup[participant];
      const roster = rosterFor(participant);
      const available = roster.filter(artist => used(artist.id) < limit);
      const choose = artist => {
        if (state.choices.length !== participant) return;
        state.choices.push(artist.id);
        if (state.choices.length === state.lineup.length && state.settings.showdown !== 'vote') completeRound();
        else { save(); render(); focusHeading(); }
      };
      const prompt = panel(`${player.label} chooses a representative`, text('p', matchNotes[category]),
        text('p', `Each artist can represent your label up to ${limit} ${limit === 1 ? 'time' : 'times'}.`));
      room.replaceChildren(top, prompt, commonActions());
      if (player.cpu) {
        prompt.append(text('p', `${player.personality} is choosing…`));
        interval = setTimeout(() => choose(rules.cpuRepresentative(available, roster, index, state.priorities, state.settings.difficulty)), 180);
        return;
      }
      const handoff = button(`I’m ${player.name} · View My Roster`, () => {
        const options = available.map(artist => {
          const uses = limit - used(artist.id);
          const choice = button('', () => choose(artist), 'draft-artist');
          choice.append(rankingArtwork(artist), node('span', '', text('strong', artist.name),
            text('small', `${uses} ${uses === 1 ? 'use' : 'uses'} left · Estimated ${rules.roundScore(category, artist, roster, state.priorities)}/99`)));
          return choice;
        });
        handoff.replaceWith(node('div', 'draft-artist-grid', ...options));
        options[0]?.focus();
      }, 'draft-primary');
      prompt.append(handoff);
      if (state.lineup.filter(entry => !entry.cpu).length === 1) handoff.click();
      return;
    }
    const voter = state.votes.length;
    const player = state.lineup[voter];
    const ballot = panel(`Pass the device to ${player.name}`,
      text('p', `Vote for another label’s ${category.toLowerCase()} entry. Earlier ballots stay hidden.`));
    const handoff = button(`I’m ${player.name} · Show Ballot`, () => {
      const options = state.choices.flatMap((id, index) => {
        if (index === voter) return [];
        const choose = button('', () => {
          if (voter !== state.votes.length) return;
          state.votes.push(index);
          if (state.votes.length === state.lineup.length) completeRound();
          else { save(); render(); focusHeading(); }
        }, 'draft-artist');
        choose.append(rankingArtwork(artistFor(id)), node('span', '', text('strong', artistFor(id).name), text('small', state.lineup[index].label)));
        return [choose];
      });
      handoff.replaceWith(node('div', 'draft-artist-grid', ...options));
      options[0]?.focus();
    }, 'draft-primary');
    ballot.append(handoff);
    room.replaceChildren(top, ballot, commonActions());
  }

  function renderResults() {
    const { standings } = state.result;
    const tied = standings.filter(entry => entry.wins === standings[0].wins && entry.total === standings[0].total);
    const champion = tied.map(entry => state.lineup[entry.player].label).join(' / ');
    const allPicks = state.picks.map((id, index) => ({ artist: artistFor(id), index }));
    const best = [...allPicks].sort((a, b) => rules.fit(b.artist, state.priorities) - rules.fit(a.artist, state.priorities))[0];
    const actualSteals = allPicks.filter(({ index }) => state.events[index].steal);
    const bestSteal = actualSteals.sort((a, b) => rules.fit(b.artist, state.priorities) - rules.fit(a.artist, state.priorities))[0];
    const performances = new Map();
    state.rounds.forEach(({ representatives }, round) => representatives.forEach((id, player) => {
      const scores = state.result.rounds[round].scores;
      const entry = performances.get(id) ?? { wins: 0, points: 0 };
      entry.wins += Number(scores[player] === Math.max(...scores));
      entry.points += scores[player];
      performances.set(id, entry);
    }));
    const mvp = [...performances].sort(([, a], [, b]) => b.wins - a.wins || b.points - a.points);
    const leaders = mvp.filter(([, entry]) => entry.wins === mvp[0][1].wins && entry.points === mvp[0][1].points);
    const labelRows = node('ol', 'draft-standings', ...standings.map(({ player, wins, total }) => {
      const rank = standings.findIndex(entry => entry.wins === wins && entry.total === total) + 1;
      return node('li', rank === 1 ? 'draft-medal' : '', text('b', String(rank)),
        text('strong', state.lineup[player].label), text('span', `${wins} categories · ${total} ${state.settings.showdown === 'vote' ? 'votes' : 'points'}`));
    }));
    const callouts = panel('Draft night honors', node('div', 'draft-awards',
      node('div', '', rankingArtwork(best.artist), text('h3', 'Best challenge fit'), text('p', best.artist.name)),
      ...(bestSteal ? [node('div', '', rankingArtwork(bestSteal.artist), text('h3', 'Biggest watchlist steal'), text('p', bestSteal.artist.name))] : []),
      node('div', '', rankingArtwork(artistFor(leaders[0][0])), text('h3', leaders.length === 1 ? 'Showdown MVP' : 'Showdown co-MVPs'),
        text('p', leaders.map(([id]) => artistFor(id).name).join(' / ')))));
    const rounds = node('details', 'draft-panel', text('summary', 'Category-by-category results'),
      node('div', 'draft-category-grid', ...rules.categories.map((_, index) => roundPanel(index))));
    const actions = node('footer', 'draft-actions',
      button('Rematch', () => start({ ...state.settings, order: 'manual' }, error, actions), 'draft-primary'),
      button('New Draft', () => { setupSettings = defaults(); renderSetup(); focusHeading(); }),
      button('Change Challenge', () => { setupSettings = { ...state.settings }; renderSetup(); room.querySelector('[name="challenge"]').focus(); }),
      button('Return Home', home));
    const error = alert();
    const takeaway = tied.length > 1 ? 'The labels finished level on category wins and total points.' :
      `${champion} took or tied the lead in ${standings[0].wins} of ${rules.categories.length} categories. ${state.settings.showdown === 'vote' ?
        'The standings reflect player ballots.' : 'Category wins come first, with total points breaking ties.'}`;
    room.replaceChildren(heading(champion, tied.length === 1 ? 'Record Label Showdown Champion' : 'Record Label Showdown Co-Champions'),
      text('p', takeaway), actions, error, panel('Final standings', labelRows), callouts,
      panel('Complete rosters', node('div', 'draft-rosters', ...state.lineup.map((entry, index) => rosterCard(entry, index, true)))), rounds);
  }

  function render() {
    stopClock();
    stopPreview();
    room.classList.toggle('draft-skip-motion', state.skipMotion);
    if (state.phase === 'draft') renderRoom();
    else if (state.phase === 'showdown') renderShowdown();
    else renderResults();
  }

  launcher.addEventListener('click', async () => {
    const requestView = ++view;
    dashboard.hidden = true;
    room.hidden = false;
    document.body.classList.add('draft-active');
    room.classList.remove('draft-skip-motion');
    room.replaceChildren(heading('Opening the draft room', 'Loading the catalog filters.'), button('Return Home', home));
    try {
      metadata ??= await api('/api/categories');
      if (requestView !== view) return;
      renderSetup();
      focusHeading();
    } catch (failure) {
      if (requestView !== view) return;
      const error = alert();
      error.textContent = failure.message;
      room.append(error);
    }
  });
  document.querySelector('.site-header').addEventListener('click', event => {
    if (!room.hidden && event.target.closest('a[href]')) home();
  });
})();
