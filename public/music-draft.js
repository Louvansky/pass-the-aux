'use strict';

(() => {
  const rules = DraftRules;
  const room = document.querySelector('#music-draft');
  const dashboard = document.querySelector('main.dashboard');
  const launcher = document.querySelector('#draft-launch');
  const activeKey = 'pass-the-aux.music-draft.v1';
  const soundsKey = 'pass-the-aux.music-draft-sound.v1';
  const colorsKey = 'pass-the-aux.music-draft-colors.v1';
  const colors = ['#b38bff', '#63dacb', '#f0b867', '#ef9cad', '#84b9ff', '#b1d681'];
  const colorNames = ['Violet', 'Teal', 'Gold', 'Rose', 'Blue', 'Lime'];
  let audio;
  let sounds = false;
  const customKey = 'pass-the-aux.music-draft-ratings.v1';
  const recentKey = 'pass-the-aux.music-draft-recent.v1';
  let metadata;
  let rotationRoom = false;
  let state;
  let preview;
  let interval;
  let pending;
  let view = 0;
  let setupSettings;
  let presentedPhase;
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

  sounds = read(soundsKey, false);

  function draftCue(kind) {
    if (!sounds || audio?.state !== 'running') return;
    const notes = { pick: [220, 330], major: [196, 294, 392], trade: [294, 440], reveal: [262, 392, 523],
      win: [262, 330, 392, 523, 659] }[kind] ?? [];
    notes.forEach((frequency, index) => {
      const time = audio.currentTime + index * .065;
      const tone = audio.createOscillator();
      const envelope = audio.createGain();
      tone.frequency.value = frequency;
      tone.type = index === 0 ? 'sine' : 'triangle';
      envelope.gain.setValueAtTime(.001, time);
      envelope.gain.exponentialRampToValueAtTime(.055, time + .018);
      envelope.gain.exponentialRampToValueAtTime(.001, time + .19);
      tone.connect(envelope).connect(audio.destination);
      tone.start(time);
      tone.stop(time + .2);
    });
  }

  function activateDraftAudio() {
    if (!sounds || !window.AudioContext) return;
    try { audio ??= new AudioContext(); audio.resume().catch(() => {}); } catch { /* Sound is optional. */ }
  }

  function draftArtwork(artist) {
    const art = rankingArtwork(artist);
    art.dataset.initials = artist.name.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
    return art;
  }

  function artistTile(artist, status, content = null) {
    const overall = rules.overall(artist);
    const strengths = rules.rosterProfile([artist]).slice(0, 2);
    const tier = overall >= 94 ? 'Generational' : overall >= 90 ? 'Superstar' : overall >= 86 ? 'Elite' :
      strengths[0].score >= 88 ? 'Specialist' : 'Emerging Talent';
    return node('span', `draft-player-card tier-${tier.toLowerCase().replace(' ', '-')}`,
      node('span', 'draft-card-portrait', draftArtwork(artist), node('span', 'draft-card-grade', text('b', String(overall)),
        text('small', 'OVR')), text('small', tier)),
      node('span', 'draft-card-info', text('strong', artist.name), text('small', rules.archetype(artist)),
        text('small', strengths.map(({ key, score }) => `${key} ${score}`).join(' · ')),
        text('small', `Fit ${Math.round(rules.fit(artist, state.priorities))} · ${status}`), ...(content ? [content] : [])));
  }

  function franchise(roster) {
    return [...roster].sort((a, b) => Number(rules.archetype(a) === 'Creative executive') -
      Number(rules.archetype(b) === 'Creative executive') || rules.overall(b) - rules.overall(a) ||
      rules.fit(b, state.priorities) - rules.fit(a, state.priorities))[0];
  }

  function fold(title, ...children) {
    return node('details', 'draft-panel draft-fold', text('summary', title), ...children);
  }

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
    presentedPhase = undefined;
    dashboard.hidden = false;
    document.body.classList.remove('draft-active');
    room.replaceChildren();
    if (rotationRoom) {
      rotationRoom = false;
      location.hash = 'aux-dna';
    } else launcher.focus({ preventScroll: true });
  }

  function save() {
    const saved = write(state.settings.rotation ? activeKey + '.rotation' : activeKey, state);
    if (!saved) state.storageWarning = true;
    return saved;
  }

  function defaults() {
    return { genres: [...metadata.genres.filter(genre => genre !== 'All genres')], era: 'All Time',
      evaluation: 'Career', calibration: 'Expanded', popularity: 'Balanced mix', challenge: Object.keys(rules.challenges)[0], size: 5, timer: 0,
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
    const evaluation = dropdown('evaluation', ['Career', 'Prime', 'Current'], settings.evaluation ?? 'Career');
    const useCustom = document.createElement('input');
    useCustom.type = 'checkbox';
    useCustom.checked = Boolean(settings.overrides);
    const custom = renderRatingEditor(evaluation, useCustom);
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
      node('div', 'draft-settings', field('Artist evaluation', evaluation), field('Era', era), field('Artist popularity', popularity), field('Roster size', size),
        field('Pick timer', timer), field('CPU difficulty', difficulty), field('Draft order', order), field('Showdown', showdown)), custom),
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
        evaluation: evaluation.value, calibration: 'Expanded', era: era.value, popularity: popularity.value,
        ...(useCustom.checked ? { overrides: read(customKey, {}) } : {}), challenge: challenge.value, size: Number(size.value), timer: Number(timer.value),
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
    const intro = heading('Own the label', 'Draft a roster. Send your artists into the Record Label Showdown.');
    intro.classList.add('draft-entry');
    room.replaceChildren(intro,
      resume, form);
  }

  function renderRatingEditor(evaluation, useCustom) {
    const editor = node('details', 'draft-fieldset', text('summary', 'Customize artist ratings'));
    const query = document.createElement('input');
    query.type = 'search';
    query.maxLength = 80;
    const result = node('div', 'draft-custom-results');
    const error = alert();
    let turn = 0;
    function edit(artist) {
      const saved = read(customKey, {});
      const inputs = rules.attributes.map(key => {
        const input = document.createElement('input');
        input.type = 'number';
        input.min = 1;
        input.max = 99;
        input.step = 1;
        input.value = saved[artist.id]?.[key] ?? artist.ratings[key];
        return { key, input };
      });
      result.replaceChildren(text('h3', artist.name), text('p', `Defaults · ${artist.ratingSource}`),
        node('div', 'draft-settings', ...inputs.map(({ key, input }) => field(key, input))),
        node('div', 'draft-actions', button('Save Ratings', () => {
          const values = Object.fromEntries(inputs.filter(({ key, input }) => Number(input.value) !== artist.ratings[key])
            .map(({ key, input }) => [key, Number(input.value)]));
          if (inputs.some(({ input }) => !input.value || !input.checkValidity())) {
            error.textContent = 'Enter whole numbers from 1 to 99.';
            return;
          }
          const next = read(customKey, {});
          if (Object.keys(values).length) next[artist.id] = values;
          else delete next[artist.id];
          if (Object.keys(next).length > 40) { error.textContent = 'Reset a saved artist first. You can customize up to 40.'; return; }
          if (write(customKey, next)) { useCustom.checked = true; error.textContent = 'Ratings saved for future drafts.'; }
          else error.textContent = 'This browser could not save the ratings.';
        }, 'draft-primary'), button('Reset Artist', () => {
          const next = read(customKey, {});
          delete next[artist.id];
          if (!write(customKey, next)) { error.textContent = 'This browser could not reset the ratings.'; return; }
          edit(artist);
          error.textContent = 'Artist defaults restored.';
        })));
    }
    async function searchRatings() {
      const sequence = ++turn;
      if (query.value.trim().length < 2) { error.textContent = 'Enter at least two letters.'; return; }
      try {
        const parameters = new URLSearchParams({ q: query.value, evaluation: evaluation.value });
        const data = await api(`/api/draft/artists?${parameters}`);
        if (sequence !== turn) return;
        error.textContent = data.artists.length ? '' : 'No matching artists.';
        result.replaceChildren(node('div', 'draft-actions', ...data.artists.map(artist => button(artist.name, () => edit(artist)))));
      } catch (failure) {
        if (sequence === turn) error.textContent = failure.message;
      }
    }
    query.addEventListener('keydown', event => {
      if (event.key === 'Enter') { event.preventDefault(); searchRatings(); }
    });
    evaluation.addEventListener('change', () => { turn++; result.replaceChildren(); error.textContent = ''; });
    editor.append(text('p', 'Prime and Current use curated period data where available and show a career fallback elsewhere.'),
      text('p', 'Rating scale: 97–99 generational, 93–96 exceptional, 88–92 elite, 80–87 very good, 70–79 above average, 60–69 limited, below 60 significant weakness.'),
      node('label', 'draft-motion', useCustom, 'Use my custom ratings this draft'),
      field('Search artist ratings', query), node('div', 'draft-actions', button('Search Ratings', searchRatings),
        button('Reset All Ratings', () => {
          if (!window.confirm('Reset all saved custom artist ratings?')) return;
          if (!write(customKey, {})) { error.textContent = 'This browser could not reset the ratings.'; return; }
          useCustom.checked = false;
          turn++;
          result.replaceChildren();
          error.textContent = 'All defaults restored.';
        })), error, result);
    return editor;
  }

  async function start(settings, error, form) {
    if (pending === view) return;
    const requestView = view;
    pending = requestView;
    error.textContent = 'Scouting the artist pool…';
    const controls = [...form.querySelectorAll('button, input, select')];
    controls.forEach(control => { control.disabled = true; });
    try {
      const recentBeforeDraw = settings.rotation ? [] : recentArtists();
      const drawn = await api('/api/draft', { ...settings, recent: recentBeforeDraw });
      if (view !== requestView) return;
      if (!settings.rotation) setupSettings = settings;
      const storedSettings = { ...settings, recent: recentBeforeDraw, participants: drawn.lineup.map(({ name, label, cpu }) => ({ name, label, cpu })) };
      state = { ...drawn, settings: storedSettings, picks: [], rounds: [], watch: {}, events: [], phase: 'draft', choices: [],
        votes: [], moves: [], managementTurn: 0, proposals: {}, skipMotion: false, deadline: 0 };
      const recent = [...new Set([...drawn.board.map(artist => artist.id), ...recentBeforeDraw])].slice(0, 180);
      if (!settings.rotation) write(recentKey, recent);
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
  const managedRosters = () => rules.rosterMoves(state.picks, state.moves ?? [], state.lineup.length,
    state.settings.size, state.board.map(artist => artist.id));

  const rosterFor = player => {
    if (state.moves?.length) return managedRosters().rosters[player].map(artistFor);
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
    const unexpected = personality && rules.fit(artist, state.priorities) + 10 <
      Math.max(...availableArtists().map(entry => rules.fit(entry, state.priorities)));
    let detail = `${label} adds ${artist.name}.`;
    if (stolen.length) detail = `${label} took ${artist.name} off ${stolen.join(' and ')}’s watchlist.`;
    else if (previous.length === 2 && previous.every(entry => entry.subgenre === artist.subgenre)) {
      detail = `A run on ${artist.subgenre}: ${artist.name} makes three straight.`;
    } else if (personality === 'The Hidden Gem Scout' && artist.popularity === 'Underrated') {
      detail = `${personality} is backing an underrated pick in ${artist.name}.`;
    } else if (unexpected) {
      detail = `${personality} passed on higher challenge ratings to take ${artist.name}.`;
    } else if (personality && roster.length && artist.ratings[weakness.key] >= weakness.score + 12) {
      detail = `${personality} added ${artist.name} to improve ${weakness.key.toLowerCase()}.`;
    } else if (personality) {
      const specialty = rules.rosterProfile([artist])[0].key;
      detail = `${personality} chose ${artist.name}, whose best draft rating is ${specialty.toLowerCase()}.`;
    } else if (auto) detail = `Time expired. ${label} auto-picked ${artist.name}.`;
    const value = rules.draftValue(artist, roster, availableArtists(), state.priorities).value;
    const headline = !state.picks.length ? 'With the first overall pick' : stolen.length ? 'They took your pick' :
      rules.overall(artist) >= 90 ? 'A superstar is off the board' : previous.length === 2 &&
      previous.every(entry => entry.subgenre === artist.subgenre) ? 'A run on the board' : unexpected ? 'An unexpected selection' :
      !roster.length ? 'The foundation is set' : 'The pick is in';
    state.events.push({ id, player, detail, headline, value, steal: Boolean(stolen.length) });
    draftCue(!state.picks.length || rules.overall(artist) >= 90 ? 'major' : 'pick');
    state.picks.push(id);
    state.deadline = 0;
    delete state.remaining;
    if (state.picks.length === pickOrder().length) state.phase = state.settings.evaluation ? 'management' : 'showdown';
    selected = undefined;
    page = 0;
    save();
    render();
    if (!auto || state.phase !== 'draft') focusHeading();
  }

  function rosterCard(player, index, full = false) {
    const roster = rosterFor(index);
    const profile = rules.rosterProfile(roster);
    const identity = rules.identity(roster);
    const initials = player.label.split(/\s+/).slice(0, 3).map(word => word[0]).join('').toUpperCase();
    const card = node('article', 'draft-roster draft-label',
      node('div', 'draft-label-title', text('b', initials), node('div', '', text('h3', player.label),
        text('p', [player.name, player.personality].filter(Boolean).join(' · ')))));
    const savedColors = read(colorsKey, {});
    const color = colors.indexOf(savedColors[player.label]) >= 0 ? savedColors[player.label] : colors[index];
    card.style.setProperty('--label-color', color);
    const lead = franchise(roster);
    if (lead) {
      const lineup = node('div', 'draft-support');
      for (const artist of roster.filter(artist => artist !== lead)) {
        lineup.append(full ? artistTile(artist, 'Supporting artist') :
          node('div', 'draft-support-artist', rankingArtwork(artist), text('strong', artist.name), text('small', String(rules.overall(artist)))));
      }
      const lineupDetails = fold('Inspect the lineup', node('div', `draft-lineup-visual${full ? ' draft-lineup-full' : ''}`,
        artistTile(lead, 'Franchise artist'), lineup));
      lineupDetails.open = full;
      card.append(node('div', 'draft-franchise', rankingArtwork(lead),
        node('div', '', text('small', 'Franchise artist'), text('strong', lead.name), text('small', `${rules.overall(lead)} OVR`))), lineupDetails);
    }
    const accent = dropdown('accent', colors.map((value, i) => ({ value, label: colorNames[i] })), color);
    accent.addEventListener('change', () => {
      card.style.setProperty('--label-color', accent.value);
      write(colorsKey, Object.fromEntries([...Object.entries(read(colorsKey, {})), [player.label, accent.value]]));
    });
    card.append(text('p', `${roster.length}/${state.settings.size} artists`), fold('Label colors', field('Accent color', accent)));
    if (identity) card.append(text('strong', identity.title), text('p', `Strength · ${profile[0].key} ${profile[0].score}`),
      text('p', `Room to improve · ${profile.at(-1).key} ${profile.at(-1).score}`),
      node('div', 'draft-chemistry', text('small', `Chemistry ${rules.chemistry(roster)}`),
        Object.assign(document.createElement('meter'), { min: 0, max: 99, value: rules.chemistry(roster), ariaLabel: 'Roster chemistry' })));
    if (full) card.append(text('p', `Specialties · ${[...new Set(roster.map(artist => rules.rosterProfile([artist])[0].key))].join(', ')}`));
    return card;
  }

  function projections(player, remaining) {
    const nextOrder = pickOrder().slice(state.picks.length + 1);
    const wait = nextOrder.indexOf(player);
    if (wait < 0) return { wait, picks: [], chance: new Map() };
    const slots = nextOrder.slice(0, wait);
    const picks = new Map();
    const loss = new Map();
    const baseline = state.lineup.map((_, index) => rosterFor(index));
    const samples = 8;
    for (let trial = 0; trial < samples; trial++) {
      let seed = trial + state.picks.length * 113 + 1;
      const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 0x100000000);
      let board = [...remaining];
      const rosters = baseline.map(roster => [...roster]);
      slots.forEach((index, slot) => {
        const opponent = state.lineup[index];
        if (!opponent.cpu) return;
        const scarcity = new Map();
        board.forEach(artist => scarcity.set(artist.subgenre, (scarcity.get(artist.subgenre) ?? 0) + 1));
        const rivals = rosters.flatMap((roster, rival) => rival === index ? [] : roster.slice(-2).map(artist => artist.genre));
        const pick = rules.cpuPick(board, rosters[index], opponent, state.priorities, state.settings.difficulty,
          { scarcity, rivals, wait: slots.slice(slot + 1).indexOf(index) + 1 }, random);
        board = board.filter(artist => artist !== pick);
        rosters[index].push(pick);
        loss.set(pick.id, (loss.get(pick.id) ?? 0) + 1);
        if (!trial) picks.set(slot, `${opponent.label}: ${pick.name}`);
      });
    }
    return { wait, picks: [...picks.values()], chance: new Map([...loss].map(([id, count]) => [id, 100 - Math.round(count / samples * 100)])),
      humans: slots.filter(index => !state.lineup[index].cpu).length };
  }

  function renderRoom() {
    const order = pickOrder();
    const pick = state.picks.length;
    const index = order[pick];
    const player = state.lineup[index];
    const watchlist = state.watch[index] ?? [];
    const remaining = availableArtists();
    let projection;
    const roster = rosterFor(index);
    const clock = node('span', 'draft-clock');
    const turnInfo = node('div', 'draft-turn',
      text('strong', `Round ${Math.floor(pick / state.lineup.length) + 1} / ${state.settings.size} · Pick ${pick + 1} / ${order.length}`),
      clock);
    const upcoming = order.slice(pick + 1, pick + 6).map((slot, i) => `${pick + i + 2}. ${state.lineup[slot].label}`);
    const schedule = node('div', 'draft-schedule', text('p', upcoming.length ? `Up next · ${upcoming.join(' / ')}` : 'Final pick · Last chance to cover a roster weakness'),
      text('p', `Starting order · ${state.lineup.map(entry => entry.label).join(' / ')}`));
    const recent = state.events.at(-1);
    const latest = recent && artistFor(recent.id);
    const announcement = recent ? node('div', 'draft-announcement',
      rankingArtwork(latest), node('div', '', text('small', `Pick ${pick} · ${recent.headline ?? 'The pick is in'}`),
        text('strong', latest.name), text('p', `${state.lineup[recent.player].label} · ${rules.overall(latest)} OVR · ${rules.archetype(latest)}`),
        text('p', recent.detail))) : '';
    if (announcement) announcement.setAttribute('role', 'status');

    const board = node('div', 'draft-board');
    const detail = node('section', 'draft-inspect');
    const lookup = document.createElement('input');
    lookup.type = 'search';
    lookup.value = search;
    lookup.maxLength = 80;
    const sorter = dropdown('sort', ['Challenge fit', 'Draft value', 'Overall ability', 'Name', ...rules.attributes], sort);
    const filters = dropdown('filter', ['All artists', 'My watchlist', ...state.settings.genres], boardFilter);
    function inspect() {
      stopPreview();
      const artist = artistFor(selected);
      detail.replaceChildren();
      if (!artist || state.picks.includes(artist.id)) {
        detail.append(text('p', 'Select an artist to inspect their ratings and listen.'));
        return;
      }
      const report = rules.draftValue(artist, roster, remaining, state.priorities);
      const strengths = rules.rosterProfile([artist]);
      projection ??= projections(index, remaining);
      const odds = projection.wait < 0 ? 'Your final pick' :
        projection.humans ? 'Human picks before your next turn add uncertainty. ' : '';
      const projected = projection.wait > 0 ? `Estimated CPU-only availability ${projection.chance.get(artist.id) ?? 100}%.` : '';
      const metrics = node('div', 'draft-scout-metrics', ...[
        ['Overall ability', rules.overall(artist)], ['Challenge fit', Math.round(rules.fit(artist, state.priorities))],
        ['Roster fit', report.rosterFit], ['Projected chemistry', report.chemistryPotential ?? 'Needs a teammate'],
        ['Draft value', report.value], ['Similar archetypes left', report.peers],
      ].map(([label, value]) => node('div', '', text('small', label), text('strong', String(value)))));
      const traits = node('dl', 'draft-ratings');
      Object.entries(artist.ratings).forEach(([key, value]) => traits.append(node('div', '', text('dt', key), text('dd', String(value)))));
      detail.append(node('header', 'draft-artist', rankingArtwork(artist),
        node('div', '', focusTarget(text('h3', artist.name)), text('p', `${artist.subgenre} · ${artist.popularity}`))),
      text('p', `${[artist.genre, ...(artist.otherGenres ?? []).map(tag => tag.genre)].join(' / ')} · ${rules.archetype(artist)} · ${artist.ratingSource ?? 'Original draft ratings'}`),
      metrics, text('p', `Strengths · ${strengths.slice(0, 3).map(({ key }) => key).join(', ')}`),
      text('p', `Development areas · ${strengths.slice(-2).map(({ key }) => key).join(', ')}`),
      text('p', artist.assessment ?? `A ${rules.archetype(artist).toLowerCase()} option whose strongest draft rating is ${strengths[0].key.toLowerCase()}.`),
      text('p', `${odds}${projected}`), traits);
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
      const values = new Map(filtered.map(artist => [artist.id, sort === 'Draft value'
        ? rules.draftValue(artist, roster, remaining, state.priorities).value
        : sort === 'Overall ability' ? rules.overall(artist)
          : sort === 'Challenge fit' ? rules.fit(artist, state.priorities) : artist.ratings[sort]]));
      const value = artist => values.get(artist.id);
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
        pickArtist.append(artistTile(artist, watchlist.includes(artist.id) ? 'Watchlisted' : 'Available',
          sort !== 'Name' && sort !== 'Challenge fit' && sort !== 'Overall ability'
            ? text('small', `${sort} ${Math.round(value(artist))}`) : null));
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
    const history = node('ol', 'draft-history draft-ticker');
    state.events.slice(-5).reverse().forEach(event => {
      history.append(node('li', '', text('strong', event.headline ?? 'Draft pick'), text('span', event.detail)));
    });
    const boardPanel = panel('Available artists', node('div', 'draft-settings', field('Search artist or style', lookup),
      field('Sort by', sorter), field('Board filter', filters)), board);
    const scouting = node('details', 'draft-intelligence', text('summary', 'Draft intelligence'));
    scouting.addEventListener('toggle', () => {
      if (!scouting.open || scouting.childElementCount > 1) return;
      projection ??= projections(index, remaining);
      const candidates = remaining.map(artist => ({ artist, ...rules.draftValue(artist, roster, remaining, state.priorities) }))
        .sort((a, b) => b.value - a.value);
      const archetypes = Map.groupBy(remaining, rules.archetype);
      const steals = candidates.slice(0, 8).filter(({ artist }) => ['Underrated', 'Emerging', 'Regional'].includes(artist.popularity)).slice(0, 2);
      const opponentNeeds = state.lineup.flatMap((opponent, rival) => {
        const identity = rules.identity(rosterFor(rival));
        return rival !== index && identity ? [`${opponent.label} · ${identity.weak.key}`] : [];
      });
      scouting.append(text('p', `Scout recommends ${candidates.slice(0, 3).map(({ artist }) => artist.name).join(', ')}`),
        ...(steals.length ? [text('p', `Potential value picks · ${steals.map(({ artist }) => artist.name).join(', ')}`)] : []),
        text('p', `By archetype · ${[...archetypes].map(([name, entries]) => `${name} ${entries.length}`).join(' / ')}`),
        text('p', opponentNeeds.length ? `Opponent needs · ${opponentNeeds.join(' / ')}` : 'Opponent needs appear as rosters take shape.'),
        text('p', projection.picks.length ? `Possible CPU picks · ${projection.picks.join(' / ')}` : 'No CPU picks projected before your next turn.'));
    });
    const inspector = panel('Scouting desk', detail, scouting, text('h3', 'Live draft ticker'), history);
    const customDraft = Object.keys(state.settings.overrides ?? {}).length > 0;
    const top = heading(`${player.label} on the clock`,
      `${state.settings.challenge} · ${state.settings.evaluation ?? 'Career'} · ${customDraft ? 'Customized ratings' : 'Standard ratings'}`);
    top.classList.add('draft-clock-hero');
    room.replaceChildren(top, turnInfo, announcement, schedule,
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

  function renderManagement() {
    const index = state.managementTurn;
    if (index >= state.lineup.length) {
      state.phase = 'showdown';
      save();
      render();
      return;
    }
    const player = state.lineup[index];
    const { rosters, available, signed, traded } = managedRosters();
    const own = rosters[index].map(artistFor);
    const assets = [...available].map(artistFor).sort((a, b) => rules.fit(b, state.priorities) - rules.fit(a, state.priorities));
    const partnerIds = state.lineup.flatMap((_, i) => i !== index && !traded.has(i) ? [i] : []);
    const displayMoves = state.moves.map(move => {
      const receive = artistFor(move.receive).name;
      const give = artistFor(move.give).name;
      return text('li', move.type === 'sign' ? `${state.lineup[move.player].label} signed ${receive} and released ${give}.` :
        `${state.lineup[move.player].label} traded ${give} for ${receive} from ${state.lineup[move.partner].label}.`);
    });
    const advance = () => {
      delete state.pendingTrade;
      state.managementTurn++;
      save();
      render();
      focusHeading();
    };
    const apply = move => {
      const next = rules.rosterMoves(state.picks, [...state.moves, move], state.lineup.length,
        state.settings.size, state.board.map(artist => artist.id));
      if (next.error) return false;
      state.moves.push(move);
      draftCue('trade');
      save();
      return true;
    };
    const impact = (label, outgoing, incoming) => rules.moveImpact(rosters[label].map(artistFor), outgoing, incoming, state.priorities);
    function bestTrade(partners) {
      let best;
      for (const partner of partners) for (const give of own) for (const receive of rosters[partner].map(artistFor)) {
        const gain = impact(index, give, receive);
        if (gain < .65) continue;
        const other = impact(partner, receive, give);
        if (other < .65 || (best && gain + other <= best.total)) continue;
        best = { type: 'trade', player: index, partner, give: give.id, receive: receive.id, total: gain + other };
      }
      if (!best) return;
      const { total, ...move } = best;
      return move;
    }
    const front = panel(player.cpu ? `${player.label} is reviewing its roster` : `${player.label} front office`,
      text('p', 'Each label can make one free-agent replacement and complete one one-for-one trade.'),
      rosterCard(player, index));
    const actions = node('div', 'draft-actions');
    const editor = node('div', 'draft-management-editor');
    front.append(editor, actions);
    const top = heading('Roster management', 'Free agency and trade offers before the Record Label Showdown.');
    top.classList.add('draft-executive');
    room.replaceChildren(top, front,
      ...(displayMoves.length ? [panel('Transaction wire', node('ul', 'draft-history', ...displayMoves))] : []), commonActions());

    function showOffer(move, { incoming = false, cpu = false } = {}) {
      const receiver = incoming ? move.partner : move.player;
      const other = incoming ? move.player : move.partner;
      const outgoing = artistFor(incoming ? move.receive : move.give);
      const entrant = artistFor(incoming ? move.give : move.receive);
      const change = key => entrant.ratings[key] - outgoing.ratings[key];
      const top = [...rules.attributes].sort((a, b) => change(b) - change(a));
      const strongest = top[0];
      const biggestCost = top.at(-1);
      const preview = node('div', 'draft-deal-grid',
        node('div', '', artistTile(entrant, 'You receive'),
          text('strong', change(strongest) > 0 ? `+${change(strongest)} ${strongest}` : 'No attribute increase')),
        node('div', '', artistTile(outgoing, 'You give up'),
          text('strong', change(biggestCost) < 0 ? `${change(biggestCost)} ${biggestCost}` : 'No attribute decrease')));
      const gain = value => `${value >= 0 ? '+' : ''}${value.toFixed(1)}`;
      const ownImpact = impact(receiver, outgoing, entrant);
      const partnerImpact = other === undefined ? 0 : impact(other, entrant, outgoing);
      const note = text('p', `Estimated roster impact ${gain(ownImpact)}${other === undefined ? '' :
        ` · ${state.lineup[other].label} ${gain(partnerImpact)}`}`);
      const status = alert();
      const accept = () => {
        if (move.type === 'trade' && !incoming) {
          state.proposals[index] = true;
          save();
        }
        if (cpu && !rules.cpuAcceptsTrade(partnerImpact)) {
          status.textContent = `${state.lineup[other].label} rejected the deal. It does not improve their roster enough.`;
          editor.querySelector('[data-accept]').disabled = true;
          return;
        }
        if (move.type === 'trade' && !cpu && !incoming) {
          state.pendingTrade = move;
          save();
          humanHandoff(move);
          return;
        }
        delete state.pendingTrade;
        if (!apply(move)) {
          status.textContent = 'That deal is no longer available.';
          return;
        }
        if (player.cpu) advance();
        else { render(); focusHeading(); }
      };
      const confirm = button(move.type === 'sign' ? 'Confirm Replacement' : cpu ? 'Send Trade Offer' : incoming ? 'Accept Trade' : 'Propose Trade', accept, 'draft-primary');
      confirm.dataset.accept = 'true';
      const cancel = button(move.type === 'sign' ? 'Cancel' : 'Reject / Cancel Trade', () => {
        delete state.pendingTrade;
        save();
        if (player.cpu) advance();
        else { render(); focusHeading(); }
      });
      editor.replaceChildren(text('h3', incoming ? `${state.lineup[other].personality ?? state.lineup[other].label} wants to make a deal` :
        move.type === 'sign' ? 'Review free-agent replacement' : 'Review the trade'),
      text('p', [state.lineup[receiver].label, other === undefined ? 'Free-agent market' : state.lineup[other].label].join(' / ')),
      preview, note, ...(incoming && player.cpu ? [text('p', `${player.personality} projects a roster improvement for both labels.`)] : []),
      status, node('div', 'draft-actions', confirm, cancel));
      actions.hidden = true;
    }

    function humanHandoff(proposal) {
      actions.hidden = true;
      editor.replaceChildren(text('p', `Pass the device to ${state.lineup[proposal.partner].name} to review the deal.`),
        button('Review Offer', () => showOffer(proposal, { incoming: true }), 'draft-primary'),
        button('Cancel', () => { delete state.pendingTrade; save(); render(); focusHeading(); }));
    }

    function cpuHandoff(proposal) {
      editor.replaceChildren(text('p', `Pass the device to ${state.lineup[proposal.partner].name}.`),
        button('Review CPU Offer', () => showOffer(proposal, { incoming: true }), 'draft-primary'),
        button('Skip Offer', advance));
    }

    if (player.cpu) {
      if (state.pendingTrade) { cpuHandoff(state.pendingTrade); return; }
      interval = setTimeout(() => {
        if (!signed.has(index)) {
          let best;
          for (const outgoing of own) for (const incoming of assets) {
            const gain = impact(index, outgoing, incoming);
            if (gain > 1.15 && (!best || gain > best.gain)) best = { outgoing, incoming, gain };
          }
          if (best) {
            apply({ type: 'sign', player: index, give: best.outgoing.id, receive: best.incoming.id });
            render();
            return;
          }
        }
        const proposal = !traded.has(index) && !state.proposals[index] ? bestTrade(partnerIds) : null;
        if (proposal) {
          state.proposals[index] = true;
          save();
          if (state.lineup[proposal.partner].cpu) { apply(proposal); advance(); }
          else {
            state.pendingTrade = proposal;
            save();
            cpuHandoff(proposal);
          }
        } else advance();
      }, 200);
      return;
    }

    if (state.pendingTrade) { humanHandoff(state.pendingTrade); return; }

    function configure(type) {
      const give = dropdown('give', own.map(artist => ({ label: artist.name, value: artist.id })), own[0].id);
      const partner = dropdown('partner', partnerIds.map(id => ({ label: state.lineup[id].label, value: id })), partnerIds[0]);
      const receive = node('select', '');
      receive.name = 'receive';
      const update = () => {
        const choices = type === 'sign' ? assets : rosters[Number(partner.value)].map(artistFor);
        receive.replaceChildren(...choices.map(artist => new Option(artist.name, artist.id)));
      };
      update();
      partner.addEventListener('change', update);
      const review = button('Preview Deal', () => {
        const move = { type, player: index, give: give.value, receive: receive.value,
          ...(type === 'trade' ? { partner: Number(partner.value) } : {}) };
        showOffer(move, { cpu: type === 'trade' && state.lineup[move.partner].cpu });
      }, 'draft-primary');
      editor.replaceChildren(node('div', 'draft-settings', field('Artist to release or exchange', give),
        ...(type === 'trade' ? [field('Trade partner', partner)] : []), field('Artist to receive', receive)), review);
      if (type === 'sign') {
        const upgrades = node('div', 'draft-market');
        const repaint = () => {
          const outgoing = artistFor(give.value);
          const choices = assets.map(artist => ({ artist, gain: impact(index, outgoing, artist) }))
            .sort((a, b) => b.gain - a.gain).slice(0, 3);
          upgrades.replaceChildren(text('h3', 'Free-agent market'), node('div', 'draft-market-grid',
            ...choices.map(({ artist, gain }) => {
              const choose = button('', event => {
                receive.value = artist.id;
                upgrades.querySelectorAll('button').forEach(control => control.setAttribute('aria-pressed', String(control === event.currentTarget)));
              }, 'draft-artist');
              choose.append(artistTile(artist, `${gain >= 0 ? '+' : ''}${gain.toFixed(1)} roster impact`));
              choose.setAttribute('aria-pressed', String(receive.value === artist.id));
              return choose;
            })));
        };
        repaint();
        give.addEventListener('change', repaint);
        editor.insertBefore(upgrades, review);
      }
      give.focus();
    }
    if (assets.length && !signed.has(index)) actions.append(button('Explore Free Agents', () => configure('sign')));
    if (partnerIds.length && !traded.has(index) && !state.proposals[index]) actions.append(button('Explore a Trade', () => configure('trade')));
    actions.append(button('Keep Roster & Continue', advance, 'draft-primary'));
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
    const sound = document.createElement('input');
    sound.type = 'checkbox';
    sound.checked = sounds;
    sound.addEventListener('change', () => {
      sounds = sound.checked;
      write(soundsKey, sounds);
      activateDraftAudio();
    });
    return node('footer', 'draft-actions draft-controls', button('Save & Return Home', home),
      node('label', 'draft-motion', sound, 'Draft sound effects'),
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

  function liveScoreboard(count) {
    const standings = rules.scoreMatch(state.rounds.slice(0, count).map((round, i) => scoreRound(i, round).scores),
      state.lineup.length, Boolean(state.settings.evaluation && state.settings.showdown === 'score' && count === rules.categories.length));
    return node('section', 'draft-scoreboard', text('h2', 'Live scoreboard'), node('div', '',
      ...standings.map(entry => node('div', '', text('strong', state.lineup[entry.player].label),
        text('b', String(entry.wins)), text('small', `${entry.total} ${state.settings.showdown === 'vote' ? 'votes' : 'score'}`)))));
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
    const previous = index ? rules.scoreMatch(state.rounds.slice(0, index).map((entry, i) => scoreRound(i, entry).scores), state.lineup.length) : [];
    const winnerIndex = scores.indexOf(Math.max(...scores));
    const comeback = margin && previous.length && previous[0].wins - (previous.find(entry => entry.player === winnerIndex)?.wins ?? 0) >= 2;
    const drama = !margin ? 'Dead even' : comeback ? 'Fighting back' : margin <= (round.votes ? 1 : 3) ? 'Won by a hair' :
      margin >= (round.votes ? 3 : 12) ? 'Statement win' : 'Category decision';
    const result = panel(category, text('small', drama), text('strong', title), text('p', margin ? `${explanation} Winning margin: ${margin}.` : explanation), list);
    result.classList.add('draft-round-reveal');
    return result;
  }

  function completeRound() {
    state.rounds.push({ representatives: [...state.choices],
      ...(state.settings.showdown === 'vote' ? { votes: [...state.votes] } : {}) });
    state.choices = [];
    state.votes = [];
    state.reveal = true;
    draftCue('reveal');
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
    top.classList.add('draft-showdown-hero');
    if (!index && !state.showdownIntroduced && !state.choices.length) {
      const entries = state.lineup.map((player, i) => rosterCard(player, i, true));
      room.replaceChildren(top, node('div', 'draft-versus', text('p', state.settings.challenge),
        text('strong', 'VS'), node('div', 'draft-rosters', ...entries)),
        button('Begin Showdown', () => { state.showdownIntroduced = true; save(); render(); focusHeading(); }, 'draft-primary'), commonActions());
      return;
    }
    const scoreboard = liveScoreboard(index);
    if (state.reveal) {
      const error = alert();
      room.replaceChildren(top, scoreboard, roundPanel(index - 1), node('div', 'draft-actions',
        index === rules.categories.length
          ? button('Reveal Final Standings', async event => {
            const control = event.currentTarget;
            if (control.disabled) return;
            control.disabled = true;
            const requestView = view;
            error.textContent = 'Checking the final score…';
            try {
              const result = await api('/api/draft/showdown', { settings: state.settings, seed: state.seed, picks: state.picks, moves: state.moves ?? [], rounds: state.rounds });
              if (requestView !== view) return;
              state.result = result;
              state.phase = 'results';
              if (result.standings.some(entry => entry.wins === result.standings[0].wins && entry.total === result.standings[0].total && !state.lineup[entry.player].cpu)) draftCue('win');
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
      const points = state.settings.evaluation && state.settings.showdown === 'score' && category === 'Challenge fit' ? 2 : 1;
      const prompt = panel(`${player.label} chooses a representative`, text('p', matchNotes[category]),
        text('p', `Worth ${points} standings ${points === 1 ? 'point' : 'points'} · Remaining: ${rules.categories.slice(index + 1).join(', ') || 'final category'}`),
        text('p', `Each artist can represent your label up to ${limit} ${limit === 1 ? 'time' : 'times'}.`));
      room.replaceChildren(top, scoreboard, prompt, commonActions());
      if (player.cpu) {
        prompt.append(text('p', `${player.personality} is choosing…`));
        interval = setTimeout(() => choose(rules.cpuRepresentative(available, roster, index, state.priorities, state.settings.difficulty)), 180);
        return;
      }
      const handoff = button(`I’m ${player.name} · View My Roster`, () => {
        const options = available.map(artist => {
          const uses = limit - used(artist.id);
          const choice = button('', () => choose(artist), 'draft-artist');
          choice.append(artistTile(artist, 'Eligible', node('span', 'draft-showdown-lines',
            text('small', `${uses} ${uses === 1 ? 'use' : 'uses'} left · Estimated ${rules.roundScore(category, artist, roster, state.priorities)}/99`),
            text('small', state.settings.showdown === 'vote' ? 'Players decide this category' :
              `Lead ${Math.round(category === 'Challenge fit' ? rules.fit(artist, state.priorities) :
                category === 'Chemistry' ? artist.ratings.Versatility : artist.ratings[category])} · Roster chemistry ${rules.chemistry(roster)}`))));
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
    room.replaceChildren(top, scoreboard, ballot, commonActions());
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
        text('strong', state.lineup[player].label), text('span', `${wins} ${state.settings.evaluation && state.settings.showdown === 'score' ? 'category points' : 'categories'} · ${total} ${state.settings.showdown === 'vote' ? 'votes' : 'points'}`));
    }));
    const honors = new Map();
    const award = (artist, title, explanation) => {
      const entries = honors.get(artist.id) ?? [];
      entries.push({ title, explanation });
      honors.set(artist.id, entries);
    };
    leaders.forEach(([id, stats]) => award(artistFor(id), leaders.length > 1 ? 'Showdown co-MVP' : 'Showdown MVP',
      `${stats.wins} category leads or ties · ${stats.points} ${state.settings.showdown === 'vote' ? 'votes' : 'showdown score'}.`));
    award(best.artist, 'Best challenge fit', `${Math.round(rules.fit(best.artist, state.priorities))}/100 fit when drafted.`);
    if (bestSteal) award(bestSteal.artist, 'Biggest watchlist steal', state.events[bestSteal.index].detail);
    const valuePick = allPicks.filter(({ index }) => Number.isFinite(state.events[index].value) && index >= state.lineup.length)
      .sort((a, b) => state.events[b.index].value - state.events[a.index].value)[0];
    if (valuePick) award(valuePick.artist, 'Best value after Round 1', `Pick ${valuePick.index + 1} · ${state.events[valuePick.index].value} draft value when selected.`);
    const cpuBest = mvp.find(([id, stats]) => stats.wins && allPicks.some(pick =>
      pick.artist.id === id && state.lineup[state.events[pick.index].player].cpu));
    if (cpuBest) award(artistFor(cpuBest[0]), 'Best CPU draft pick', `${cpuBest[1].wins} showdown leads or ties.`);
    const acquisitions = new Set((state.moves ?? []).flatMap(move => move.type === 'trade' ? [move.receive, move.give] : [move.receive]));
    const bestAcquisition = mvp.find(([id, stats]) => acquisitions.has(id) && stats.wins);
    if (bestAcquisition) award(artistFor(bestAcquisition[0]), 'Most important acquisition',
      `${bestAcquisition[1].wins} showdown leads or ties after a roster move.`);
    const unsung = mvp.find(([id, stats]) => stats.wins && !honors.has(id) && rules.overall(artistFor(id)) < 86);
    if (unsung) award(artistFor(unsung[0]), 'Unsung hero', `${unsung[1].wins} showdown leads or ties at ${rules.overall(artistFor(unsung[0]))} OVR.`);
    const callouts = panel('Draft night honors', node('div', 'draft-awards', ...[...honors].map(([id, entries]) => {
      const artist = artistFor(id);
      return node('article', 'draft-honor', artistTile(artist, entries[0].title),
        ...entries.map(({ title, explanation }) => node('section', '', text('h3', title), text('p', explanation))));
    })));
    const rounds = fold('Category-by-category results',
      node('div', 'draft-category-grid', ...rules.categories.map((_, index) => roundPanel(index))));
    const actions = node('footer', 'draft-actions',
      button('Rematch', () => start({ ...state.settings, order: 'manual' }, error, actions), 'draft-primary'),
      ...(state.settings.rotation ? [button('Change Challenge', () => window.openAuxRotationDraft(state.settings.rotation, state.settings.genres))] : [
        button('New Draft', () => { setupSettings = defaults(); renderSetup(); focusHeading(); }),
        button('Change Challenge', () => { setupSettings = { ...state.settings }; renderSetup(); room.querySelector('[name="challenge"]').focus(); }),
      ]),
      button(rotationRoom ? 'Back to Aux DNA' : 'Return Home', home));
    const error = alert();
    const winner = standings[0];
    const challenger = standings[1];
    const championRoster = rosterFor(winner.player);
    const lead = franchise(championRoster);
    const identity = rules.identity(championRoster);
    const margin = winner.wins - challenger.wins;
    const strongestCategory = state.result.rounds.map(round => ({ name: round.category,
      edge: round.scores[winner.player] - Math.max(...round.scores.filter((_, i) => i !== winner.player)) }))
      .sort((a, b) => b.edge - a.edge)[0];
    const humanWon = tied.some(entry => !state.lineup[entry.player].cpu);
    const bestHuman = standings.find(entry => !state.lineup[entry.player].cpu);
    const defeated = !humanWon;
    const humanMargin = winner.wins - bestHuman.wins;
    const wins = tied.length > 1 ? 'The labels share the title' : margin >= 4 ? 'Complete domination' :
      margin <= 1 ? 'A championship decided at the wire' : 'A new music empire';
    const hero = node('header', `draft-finale ${defeated ? 'draft-defeat' : 'draft-victory'}`,
      node('div', 'draft-final-title', text('p', state.settings.challenge),
        focusTarget(text('h1', defeated ? (humanMargin <= 1 ? 'So close, yet so far' : 'Back to the drawing board') :
          tied.length > 1 ? 'Co-champions' : 'Champions')),
        text('h2', champion), text('p', wins),
        text('p', `${winner.wins}–${challenger.wins} category points · ${winner.total}–${challenger.total} ${state.settings.showdown === 'vote' ? 'votes' : 'score'}`),
        text('p', tied.length > 1 ? 'Shared title' : `Final rival · ${state.lineup[challenger.player].label}`)),
      node('div', 'draft-trophy', draftArtwork(lead), text('strong', lead.name), text('small', 'Franchise artist')));
    const weak = rules.identity(rosterFor(bestHuman.player)).weak;
    const hardest = state.result.rounds.map((round, index) => ({ round, index,
      gap: round.scores[winner.player] - round.scores[bestHuman.player] })).sort((a, b) => b.gap - a.gap)[0];
    const trouble = defeated ? panel('The rematch report',
      text('p', hardest.gap > 0
        ? `${artistFor(state.rounds[hardest.index].representatives[winner.player]).name} created the largest gap in ${hardest.round.category}.`
        : 'Your label stayed competitive against the winner head to head. The full field decided the standings.'),
      text('p', `Your roster’s lowest attribute was ${weak.key.toLowerCase()} (${weak.score}). Target a specialist there or save your best representative for the category that swung this result.`)) : '';
    const lineup = panel(tied.length > 1 ? 'Co-championship lineups' : 'Championship lineup',
      node('div', 'draft-rosters', ...tied.map(entry => rosterCard(state.lineup[entry.player], entry.player, true))));
    lineup.classList.add('draft-champion-lineup');
    const share = championshipShare({ champion, rival: state.lineup[challenger.player].label, winner, challenger,
      lead, title: tied.length > 1 ? 'Co-champions' : 'Champions',
      roster: tied.flatMap(entry => rosterFor(entry.player)), mvps: leaders.map(([id]) => artistFor(id).name) });
    actions.prepend(button('Share Result', () => {
      share.open = true;
      share.querySelector('summary').focus();
    }, 'draft-primary'));
    const history = fold('Draft and transaction history', node('ol', 'draft-history',
      ...state.events.map(event => text('li', event.detail)),
      ...(state.moves ?? []).map(move => text('li', `${state.lineup[move.player].label} received ${artistFor(move.receive).name} for ${artistFor(move.give).name}.`))));
    room.replaceChildren(hero, actions, error, trouble,
      node('div', 'draft-final-metrics', ...[
        ['Category score margin', margin], ['Roster chemistry', rules.chemistry(championRoster)],
        ['Best category', strongestCategory.edge > 0 ? strongestCategory.name : 'No outright category win'],
        ['Strongest attribute', identity.strong.key], ['Avg. challenge fit', Math.round(rules.average(championRoster.map(artist => rules.fit(artist, state.priorities))))],
      ].map(([label, value]) => node('div', '', text('small', label), text('strong', String(value))))),
      lineup, callouts, share, fold('Final standings', labelRows),
      fold('Complete rosters', node('div', 'draft-rosters', ...state.lineup.map((entry, index) => rosterCard(entry, index, true)))), history, rounds);
  }

  function championshipShare(result) {
    const summary = `Pass the Aux · ${result.title} · ${result.champion}
${state.settings.challenge}
${result.winner.wins}–${result.challenger.wins} category points vs. ${result.rival}
Franchise artist · ${result.lead.name}
Roster · ${result.roster.map(artist => artist.name).join(', ')}
Showdown MVP · ${result.mvps.join(', ')}`;
    const format = dropdown('share-format', [{ label: 'Square', value: 'square' }, { label: 'Vertical', value: 'vertical' }], 'square');
    const canvas = document.createElement('canvas');
    canvas.hidden = true;
    canvas.setAttribute('aria-label', 'Championship graphic preview');
    const status = text('p', '');
    status.setAttribute('role', 'status');
    const fallback = document.createElement('textarea');
    fallback.value = summary;
    fallback.setAttribute('aria-label', 'Championship result text');
    fallback.readOnly = true;
    fallback.hidden = true;
    let sequence = 0;
    const data = { ...result, challenge: state.settings.challenge };
    const download = button('Download PNG', () => {
      try {
        const link = document.createElement('a');
        link.href = canvas.toDataURL('image/png');
        link.download = `pass-the-aux-championship-${format.value}.png`;
        link.click();
      } catch {
        fallback.hidden = false;
        status.textContent = 'Image export failed. Use the text result below.';
      }
    }, 'draft-primary');
    download.disabled = true;
    async function preview() {
      const version = ++sequence;
      download.disabled = true;
      status.textContent = 'Preparing preview…';
      try {
        await drawDraftShare(canvas, format.value, data, () => version === sequence);
        if (version !== sequence) return;
        canvas.hidden = false;
        download.disabled = false;
        status.textContent = 'Preview ready.';
      } catch {
        fallback.hidden = false;
        status.textContent = 'Image preview unavailable. Use the text result below.';
      }
    }
    format.addEventListener('change', () => { if (!canvas.hidden) preview(); });
    return fold('Share championship', field('Graphic format', format), node('div', 'draft-actions',
      button('Preview Graphic', preview), download, button('Copy Result Text', async () => {
        try { await navigator.clipboard.writeText(summary); status.textContent = 'Copied championship result.'; }
        catch { fallback.hidden = false; fallback.focus(); fallback.select(); status.textContent = 'Select and copy the result text.'; }
      })), status, canvas, fallback);
  }

  function render() {
    stopClock();
    stopPreview();
    room.classList.toggle('draft-skip-motion', state.skipMotion);
    const changedPhase = presentedPhase !== state.phase;
    presentedPhase = state.phase;
    if (state.phase === 'draft') renderRoom();
    else if (state.phase === 'management') renderManagement();
    else if (state.phase === 'showdown') renderShowdown();
    else renderResults();
    if (changedPhase) window.scrollTo(0, 0);
  }

  window.openAuxRotationDraft = (rotation, openGenreList) => {
    ++view;
    rotationRoom = true;
    state = undefined;
    room.hidden = false;
    dashboard.hidden = true;
    document.body.classList.add('draft-active');
    const select = dropdown('rotation-challenge', ['Greatest Record Label of All Time', 'Lyrical Superteam',
      'Generational Heartbreak Album', 'Most Versatile Record Label'], 'Greatest Record Label of All Time');
    const difficulty = dropdown('rotation-difficulty', rules.difficulties, 'Competitive');
    const error = alert();
    const form = panel('Two labels, three picks each', field('Challenge', select), field('CPU difficulty', difficulty), error,
      button('Start Rotation Draft', () => start({
        rotation, genres: openGenreList, era: 'All Time', popularity: 'Balanced mix', challenge: select.value, size: 3,
        timer: 0, difficulty: difficulty.value, order: 'random', showdown: 'score',
        participants: [{ name: 'Player 1', label: 'Rotation Records', cpu: false }, { name: 'CPU 1', label: 'After Hours Records', cpu: true }],
      }, error, form), 'draft-primary'), button('Back to Aux DNA', home));
    room.replaceChildren(heading('Your Rotation Draft', 'Draft exclusively from the catalog-matched artists in your imported artist list.'), form);
    focusHeading();
  };

  room.addEventListener('pointerdown', activateDraftAudio);
  room.addEventListener('keydown', activateDraftAudio);
  launcher.addEventListener('click', async () => {
    const requestView = ++view;
    dashboard.hidden = true;
    room.hidden = false;
    document.body.classList.add('draft-active');
    room.classList.remove('draft-skip-motion');
    window.scrollTo(0, 0);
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
