'use strict';

(() => {
  const r = AlbumRules;
  const root = document.querySelector('#dream-album');
  const launcher = document.querySelector('#album-launch');
  const dashboard = document.querySelector('main.dashboard');
  const key = 'pass-the-aux.album.active.v1';
  const historyKey = 'pass-the-aux.album.releases.v1';
  const motionKey = 'pass-the-aux.album.motion.v1';
  const audioKey = 'pass-the-aux.album.sound.v1';
  const stages = ['Vision', 'Talent', 'Tracklist', 'Rollout'];
  const listen = { listening: new Map() };
  let state;
  let categories;
  let preview;
  let audition;
  let projection;
  let status;
  let epoch = 0;
  let searchTurn = 0;
  let boardPage = 0;
  let search = '';
  let trackOpen = -1;
  let setupDefaults;
  let audio;
  let dragIndex;
  const read = (storageKey, fallback) => {
    try { return JSON.parse(localStorage.getItem(storageKey)) ?? fallback; } catch { return fallback; }
  };
  const write = (storageKey, value) => {
    try { localStorage.setItem(storageKey, JSON.stringify(value)); return true; } catch { return false; }
  };
  const save = () => {
    if (!write(key, state) && status?.isConnected) status.textContent = 'Local storage is unavailable. Keep this page open.';
  };
  const sessionId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
  const p = () => state.projects[state.turn];
  const catalog = () => ({ artists: new Map(Object.entries(state.artists)), producers: new Map(state.producers.map(producer => [producer.id, producer])) });
  const budget = () => r.budgets[state.settings.budget];
  const remaining = () => budget() - r.totalCost(p(), catalog()) - (!p().tracks.length ? state.settings.length * 4 : 0);
  const text = (tag, value) => textElement(tag, value);
  const node = (tag, className, ...children) => {
    const element = document.createElement(tag);
    element.className = className;
    element.append(...children);
    return element;
  };
  const button = (label, action, className = '') => {
    const control = gameButton(label, action);
    control.className = className;
    return control;
  };
  const field = (label, control) => node('label', 'album-field', text('span', label), control);
  const panel = (title, ...children) => node('section', 'album-section', text('h2', title), ...children);
  const fold = (title, ...children) => node('details', 'album-fold', text('summary', title), ...children);
  const grid = (...parts) => node('div', 'album-grid', ...parts);
  const actions = (...parts) => node('div', 'album-actions', ...parts);
  const pretty = value => value ? value.charAt(0).toUpperCase() + value.slice(1) : '';
  const keys = Object.keys;
  const note = message => {
    if (status) status.textContent = message;
  };
  function stopPreview() { preview?.stop(); preview = undefined; }
  function openTitle(title, lead, eyebrow = 'PASS THE AUX / DREAM ALBUM') {
    const heading = text('h1', title);
    heading.tabIndex = -1;
    return node('header', 'album-hero', text('p', eyebrow), heading, text('p', lead));
  }
  function focusTitle() { root.querySelector('h1')?.focus({ preventScroll: true }); }
  function show(view, scroll = false) {
    stopPreview();
    root.classList.toggle('album-skip-motion', read(motionKey, false));
    root.replaceChildren(...view);
    if (scroll) { window.scrollTo(0, 0); focusTitle(); }
  }
  function choose(values, current, fn) {
    const input = document.createElement('select');
    for (const value of values) input.append(new Option(value.label ?? value, value.value ?? value));
    input.value = current;
    input.addEventListener('change', () => fn(input.value));
    return input;
  }
  const options = (values, label = value => value) => values.map(value => ({ value, label: label(value) }));
  const optional = (values, caption = 'None') => [{ value: '', label: caption }, ...values];
  function string(value, max, fn, type = 'text') {
    const input = document.createElement('input');
    input.type = type;
    input.maxLength = max;
    input.value = value;
    input.addEventListener('input', () => fn(input.value));
    return input;
  }
  function check(value, fn) {
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = value;
    checkbox.addEventListener('change', () => fn(checkbox.checked));
    return checkbox;
  }
  function number(value, limit, fn) {
    const input = document.createElement('input');
    input.type = 'number';
    input.min = 0;
    input.max = limit;
    input.step = 1;
    input.value = value;
    input.addEventListener('change', () => {
      if (!input.checkValidity() || !input.value || !fn(Number(input.value))) input.value = value;
      else value = Number(input.value);
    });
    return input;
  }

  function goHome() {
    epoch++;
    searchTurn++;
    stopPreview();
    root.hidden = true;
    dashboard.hidden = false;
    document.body.classList.remove('album-active');
    root.replaceChildren();
    launcher.focus();
  }
  async function request(path, payload) {
    const response = await fetch(path, payload === undefined ? undefined : {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? 'The studio could not finish the request.');
    return data;
  }
  function sound() {
    if (!read(audioKey, false) || !window.AudioContext) return;
    try {
      audio ??= new AudioContext();
      audio.resume().then(() => [196, 293.66, 392, 493.88].forEach((frequency, index) => {
        const voice = audio.createOscillator();
        const gain = audio.createGain();
        const start = audio.currentTime + index * .095;
        voice.type = 'triangle';
        voice.frequency.value = frequency;
        gain.gain.setValueAtTime(.001, start);
        gain.gain.exponentialRampToValueAtTime(.045, start + .035);
        gain.gain.exponentialRampToValueAtTime(.001, start + .34);
        voice.connect(gain).connect(audio.destination);
        voice.start(start);
        voice.stop(start + .35);
      })).catch(() => {});
    } catch { /* Studio sound is optional. */ }
  }

  function renderSetup() {
    const saved = read(key, null);
    const savedAlbums = read(historyKey, []);
    const settings = setupDefaults ?? { challenge: keys(r.challenges)[0], budget: 'Independent', length: 7,
      genres: categories.genres.filter(genre => genre !== 'All genres'), era: 'All Time',
      popularity: 'Balanced mix', players: ['Executive 1'], cpus: 1, voting: false, events: true };
    const chosen = new Set(settings.genres);
    const scout = { ...settings, players: [...settings.players] };
    let audience = 'General music listeners';
    let secondary = '';
    let busy = false;
    const genreCount = text('p', '');
    const counts = () => { genreCount.textContent = `${chosen.size} genres selected`; };
    const genreInputs = categories.genres.filter(genre => genre !== 'All genres').map(genre => {
      const input = check(chosen.has(genre), active => { if (active) chosen.add(genre); else chosen.delete(genre); counts(); });
      return { genre, input };
    });
    const toggleGenres = active => {
      chosen.clear();
      genreInputs.forEach(({ genre, input }) => { input.checked = active; if (active) chosen.add(genre); });
      counts();
    };
    counts();
    const feedback = text('p', '');
    feedback.setAttribute('role', 'alert');
    const names = node('div', 'album-grid');
    const redrawNames = total => {
      const old = scout.players;
      scout.players = Array.from({ length: total }, (_, index) => old[index] ?? `Executive ${index + 1}`);
      names.replaceChildren(...scout.players.map((name, i) => field(`Executive ${i + 1}`, string(name, 32, value => { scout.players[i] = value; }))));
    };
    redrawNames(scout.players.length);
    const set = fieldName => value => { scout[fieldName] = value; };
    const start = button('Open the Studio', async () => {
      if (busy) return;
      if (secondary && secondary === audience) { feedback.textContent = 'Choose a different secondary audience.'; return; }
      busy = true;
      start.disabled = true;
      const current = epoch;
      const next = { ...scout, genres: [...chosen], players: scout.players.map(value => value.trim()) };
      try {
        const data = await request('/api/album/setup', next);
        if (current !== epoch) return;
        state = { id: sessionId(), settings: next, seed: data.seed, producers: data.producers, artists: {}, projects:
          next.players.map((_, i) => r.newProject(i === 0 ? audience : 'General music listeners', i === 0 ? secondary : '')),
          turn: 0, step: 0, phase: 'studio', votes: [] };
        setupDefaults = next;
        resetTalent();
        save();
        renderStudio(true);
      } catch (error) { feedback.textContent = error.message; }
      finally { busy = false; start.disabled = false; }
    }, 'album-primary');
    const savedProject = saved?.phase === 'results' ? actions(button('View Latest Release', () => {
      state = saved;
      render(true);
    })) : saved ? panel('Unfinished session', text('p', saved.settings.challenge),
      actions(button('Resume Session', () => { state = saved; resetTalent(); render(true); }, 'album-primary'),
        button('Discard Session', () => {
          if (!window.confirm('Discard the unfinished album session?')) return;
          write(key, null);
          renderSetup();
        }))) : '';
    const archive = savedAlbums.length ? fold('Saved releases', ...savedAlbums.map(entry =>
      button(`${entry.result.albums[entry.selected].project.title} · ${entry.result.albums[entry.selected].lead.name}`, () => {
        renderResults(entry, entry.selected, true);
      }))) : '';
    show([openTitle('Build Your Dream Album', 'Sign the talent, find your audience, and take your album from the studio to release.'),
      savedProject, archive,
      grid(panel('The brief',
        field('Album challenge', choose(keys(r.challenges), scout.challenge, set('challenge'))),
        field('Fictional budget', choose(options(keys(r.budgets), name => `${name} · ${r.dollars(r.budgets[name])}`), scout.budget, set('budget'))),
        grid(field('Track count', choose(r.lengths, scout.length, value => { scout.length = Number(value); })),
          field('Artist era', choose(categories.eras, scout.era, set('era')))),
        field('Artist popularity', choose(categories.artistPopularity, scout.popularity, set('popularity'))),
        actions(button('All genres', () => toggleGenres(true)), button('Clear', () => toggleGenres(false))),
        node('div', 'album-chips', ...genreInputs.map(({ genre, input }) => field(genre, input))), genreCount),
      panel('The room', grid(field('Human executives', choose([1, 2, 3, 4, 5, 6], scout.players.length, value => redrawNames(Number(value)))),
        field('CPU executives', choose([0, 1, 2, 3, 4, 5], scout.cpus, value => { scout.cpus = Number(value); }))),
      names, field('Primary audience for first executive', choose(keys(r.audiences), audience, value => { audience = value; })),
      field('Secondary audience', choose(optional(keys(r.audiences)), secondary, value => { secondary = value; })),
      field('Shared-device voting (3+ human executives)', check(scout.voting, set('voting'))),
      field('Optional fictional studio events', check(scout.events, set('events'))),
      feedback, actions(start, button('Return Home', goHome))))], true);
  }

  function resetTalent() { search = ''; boardPage = 0; audition = undefined; trackOpen = -1; }
  function navStep(step) {
    if (step > state.step && !ready(state.step)) return;
    state.step = step;
    save();
    renderStudio(true);
  }
  function ready(step) {
    if (step === 0 && (!p().title.trim() || p().audience === p().secondaryAudience || p().direction === p().secondaryDirection)) {
      note('Enter an album title and choose distinct audiences and directions.'); return false;
    }
    if (step === 1 && (!p().lead || !p().producers.length || !p().executive || remaining() < 0)) {
      note('Sign a lead artist and at least one producer within the budget.'); return false;
    }
    if (step === 2 && (p().tracks.length !== state.settings.length || p().tracks.some(track => !track.title.trim() || !track.producer) || remaining() < 0)) {
      note('Complete all tracks using signed producers and stay within budget.'); return false;
    }
    if (step === 3 && (p().single === p().secondSingle || remaining() < 0)) {
      note('Choose distinct singles and stay within budget.'); return false;
    }
    return true;
  }
  function update(property, value, redraw = false) {
    p()[property] = value;
    save();
    if (redraw) renderStudio();
    else refreshProjection();
  }
  function spend(property, cost) {
    if (cost - p()[property] > remaining()) { note('That investment exceeds the remaining budget.'); return false; }
    update(property, cost);
    return true;
  }
  function sessionNav() {
    return actions(...stages.map((name, index) => {
      const control = button(name, () => navStep(index));
      control.disabled = index > state.step + 1;
      if (index === state.step) control.setAttribute('aria-current', 'step');
      return control;
    }));
  }
  function audienceField(label, property, optionalChoice = false) {
    const values = keys(r.audiences);
    return field(label, choose(optionalChoice ? optional(values) : values, p()[property], value => update(property, value, true)));
  }
  function audienceProfile(name) {
    const [traits, [size, loyalty, discovery, replay, commercial, openness, sensitivity]] = r.audiences[name];
    return node('div', 'album-audience-profile', text('strong', name),
      text('p', `Priorities · ${traits.map(pretty).join(' / ')}`),
      text('small', `Fictional market ratings · size ${size} · loyalty ${loyalty} · discovery ${discovery} · replay ${replay} · commercial potential ${commercial} · experimentation ${openness} · direction sensitivity ${sensitivity}`));
  }
  function vision() {
    return panel('Creative brief', grid(
      field('Album title', string(p().title, 72, value => {
        update('title', value);
        root.querySelector('.album-cover figcaption strong').textContent = value || 'Untitled Album';
      })),
      field('Cover colors', choose(keys(r.palettes), p().cover, value => update('cover', value, true))),
      audienceField('Primary audience', 'audience'), audienceField('Secondary audience', 'secondaryAudience', true),
      field('Primary direction', choose(keys(r.directions), p().direction, value => update('direction', value, true))),
      field('Secondary direction', choose(optional(keys(r.directions)), p().secondaryDirection, value => update('secondaryDirection', value, true))),
      field('Expansion strategy', choose(r.expansions, p().expansion, value => update('expansion', value))),
      cover(p(), state.artists[p().lead])),
    grid(audienceProfile(p().audience), ...(p().secondaryAudience ? [audienceProfile(p().secondaryAudience)] : [])),
    text('p', `Challenge priorities · ${r.challenges[state.settings.challenge].map(pretty).join(' / ')}`));
  }

  function cover(project, artist, extra = '') {
    const display = node('figure', `album-cover ${extra}`);
    const [dark, light] = r.palettes[project.cover];
    display.style.setProperty('--cover-dark', dark);
    display.style.setProperty('--cover-light', light);
    if (artist) display.append(rankingArtwork(artist));
    const identity = node('figcaption', '', text('strong', project.title || 'Untitled Album'),
      text('small', artist?.name ?? 'Studio session'));
    display.append(identity);
    return display;
  }

  function setLead(artist) {
    const former = p().lead ? r.artistCost(state.artists[p().lead]) : 0;
    const recovered = p().features.includes(artist.id) ? r.artistCost(artist, true) : 0;
    if (r.artistCost(artist) - former - recovered > remaining()) { note('The lead would exceed this budget.'); return; }
    state.artists[artist.id] = artist;
    p().lead = artist.id;
    p().features = p().features.filter(id => id !== artist.id);
    p().tracks.forEach(track => { if (track.feature === artist.id) track.feature = ''; });
    save();
    renderStudio();
  }
  function addGuest(artist) {
    if (artist.id === p().lead || p().features.includes(artist.id)) return;
    if (p().features.length >= 6 || r.artistCost(artist, true) > remaining()) {
      note('This feature exceeds the six-guest limit or remaining budget.'); return;
    }
    state.artists[artist.id] = artist;
    p().features.push(artist.id);
    save();
    renderStudio();
  }
  function changeProducer(id, add) {
    const cost = catalog().producers.get(id).cost * (p().event ? .82 : 1);
    if (add && (p().producers.length >= 3 || Math.ceil(cost) > remaining())) {
      note('This producer exceeds the three-producer limit or remaining budget.'); return;
    }
    const original = { producers: p().producers, event: p().event };
    p().producers = add ? [...p().producers, id] : p().producers.filter(entry => entry !== id);
    if (p().producers.length < 2) p().event = '';
    if (remaining() < 0) {
      Object.assign(p(), original);
      note('Dropping the studio package would exceed the budget. Lower another investment first.');
      return;
    }
    if (!p().producers.includes(p().executive)) p().executive = p().producers[0] ?? '';
    p().tracks.forEach(track => { if (!p().producers.includes(track.producer)) track.producer = p().executive; });
    save();
    renderStudio();
  }

  function artistCard(artist, descriptor, action) {
    const control = button('', action, 'album-tile');
    control.append(rankingArtwork(artist), node('span', '', text('strong', artist.name),
      text('small', descriptor)));
    return control;
  }
  function talent() {
    const lead = state.artists[p().lead];
    const market = node('div', 'album-talent');
    const stage = panel('Artist roster', lead ? node('div', 'album-lead', rankingArtwork(lead),
      node('div', '', text('strong', lead.name), text('p', `Lead artist · ${r.dollars(r.artistCost(lead))}`),
        text('p', `Core fan expectations · ${r.corePriorities(lead).map(pretty).join(' / ')}`))) : text('p', 'Choose the voice at the center of your album.'),
    p().features.length ? actions(...p().features.map(id => button(`Release ${state.artists[id].name}`, () => {
      p().features = p().features.filter(entry => entry !== id);
      p().tracks.forEach(track => { if (track.feature === id) track.feature = ''; });
      save();
      renderStudio();
    }))) : text('p', 'No guests signed. A solo album is eligible for the overall competition.'));
    const artistFilter = string(search, 80, value => { search = value; }, 'search');
    artistFilter.addEventListener('keydown', event => {
      if (event.key === 'Enter') { boardPage = 0; load(); }
    });
    function scoutArtist(artist) {
      audition = artist;
      const skills = Object.entries(artist.ratings).sort((a, b) => b[1] - a[1]);
      const goals = [...r.challenges[state.settings.challenge], ...r.audiences[p().audience][0]];
      const fit = r.round(r.mean(goals.map(key => artist.ratings[r.traits[key]] ?? 74)));
      const collaborators = state.producers.filter(producer => producer.genres.some(genre => r.genresFor(artist).includes(genre)))
        .sort((a, b) => b.skills.quality - a.skills.quality).slice(0, 3);
      const leadCredit = p().lead ? r.artistCost(state.artists[p().lead]) : 0;
      const featureCredit = p().features.includes(artist.id) ? r.artistCost(artist, true) : 0;
      const priceAfter = remaining() + leadCredit + featureCredit - r.artistCost(artist);
      const scout = panel(artist.name, text('p', `${artist.archetype} · ${artist.subgenre} · ${artist.ratingSource}`),
        text('p', `Brief fit ${fit} · Versatility ${artist.ratings.Versatility} · Commercial appeal ${artist.ratings['Commercial appeal']}`),
        text('p', artist.assessment || skills.slice(0, 3).map(([key, score]) => `${key} ${score}`).join(' / ')),
        text('p', collaborators.length ? `Try with ${collaborators.map(item => item.name).join(', ')} based on genre.` : 'The house studio team can cover this sound.'),
        text('p', priceAfter >= 0 ? `Budget after signing as lead · ${r.dollars(priceAfter)}` : 'Signing as lead would exceed the budget.'),
        actions(button(`Sign Lead · ${r.dollars(r.artistCost(artist))}`, () => setLead(artist), 'album-primary'),
          button(`Sign Feature · ${r.dollars(r.artistCost(artist, true))}`, () => addGuest(artist))));
      if (preview) stopPreview();
      market.querySelector('.album-scout')?.remove();
      scout.classList.add('album-scout');
      market.prepend(scout);
      if (artist.listeningTracks?.length) {
        preview = blindSoundtrack(artist, listen, artist.listeningTracks, 30, () => {}, 'Artists');
        preview.panel.querySelector('summary').textContent = 'Audition catalog songs';
        scout.append(preview.panel);
        preview.start();
      }
    }
    const results = node('div', 'album-market-results');
    async function load() {
      const turn = ++searchTurn;
      const current = epoch;
      results.replaceChildren(text('p', 'Scouting the catalog…'));
      try {
        const response = await request('/api/album/artists', { settings: state.settings, query: search, page: boardPage });
        if (turn !== searchTurn || current !== epoch || !results.isConnected) return;
        const page = node('div', 'album-market-grid', ...response.artists.map(artist =>
          artistCard(artist, `${artist.genre} · ${r.dollars(r.artistCost(artist))} lead`, () => scoutArtist(artist))));
        const previous = button('Previous', () => { boardPage--; load(); });
        const next = button('Next', () => { boardPage++; load(); });
        previous.disabled = boardPage === 0;
        next.disabled = (boardPage + 1) * 15 >= response.count;
        results.replaceChildren(text('p', response.count ? `${response.count} matching artists` : 'No artists match this search. Try another name.'),
          page, actions(previous, next));
      } catch (error) { if (turn === searchTurn) results.replaceChildren(text('p', error.message)); }
    }
    market.append(field('Search artists', artistFilter), button('Find Artists', () => { boardPage = 0; load(); }), results);
    queueMicrotask(() => { if (market.isConnected) { load(); if (audition) scoutArtist(audition); } });
    const sorted = [...state.producers].sort((a, b) => {
      const match = producer => Number(lead && producer.genres.some(genre => r.genresFor(lead).includes(genre)));
      return match(b) - match(a) || a.cost - b.cost;
    });
    const producerList = node('div', 'album-producers');
    const producerOptions = choose(optional(sorted.filter(producer => !p().producers.includes(producer.id))
      .map(producer => ({ value: producer.id, label: `${producer.name} · ${r.dollars(producer.cost)} • ${producer.genres.join('/') || 'Flexible'}` })), 'Select a producer'), '', id => {
      const item = state.producers.find(entry => entry.id === id);
      quote.replaceChildren(...(item ? [text('p', `Quality ${item.skills.quality} · Cohesion ${item.skills.cohesion} · Atmosphere ${item.skills.atmosphere} · Experimentation ${item.skills.experiment} · Versatility ${item.skills.versatility} · Commercial ${item.skills.commercial}`),
        button(`Hire ${item.name}`, () => changeProducer(item.id, true), 'album-primary')] : []));
    });
    const quote = node('div', 'album-producer-quote');
    for (const id of p().producers) {
      const producer = catalog().producers.get(id);
      producerList.append(node('div', 'album-producer',
        node('div', '', text('strong', producer.name), text('small', `${r.dollars(producer.cost)} · ${producer.genres.join('/') || 'Flexible'}`)),
        button('Remove', () => changeProducer(id, false))));
    }
    const event = state.settings.events && p().producers.length >= 2 ?
      fold('Fictional event · studio package', text('p', 'Bundle two or more producers for an 18% discount. The package uses one studio workflow, so left-field tracks have slightly less room to experiment.'),
        field('Accept studio package', check(p().event === 'Studio package', active => {
          if (!active) {
            const previous = p().event;
            p().event = '';
            if (remaining() < 0) {
              p().event = previous;
              renderStudio();
              note('Free enough budget before giving up the package.');
              return;
            }
          }
          update('event', active ? 'Studio package' : '', true);
        }))) : '';
    return grid(panel('Talent market', market),
      node('div', 'album-stack', stage, panel('Production team', producerList, field('Producer shortlist', producerOptions), quote,
        ...(p().producers.length ? [field('Executive producer', choose(p().producers.map(id =>
          ({ value: id, label: catalog().producers.get(id).name })), p().executive, value => update('executive', value)))] : []), event)));
  }

  function moveTrack(from, to) {
    if (!Number.isInteger(from) || !Number.isInteger(to) || from === to || !p().tracks[from] || !p().tracks[to]) return;
    const first = p().tracks[p().single];
    const second = p().tracks[p().secondSingle];
    const [track] = p().tracks.splice(from, 1);
    p().tracks.splice(to, 0, track);
    p().single = p().tracks.indexOf(first);
    p().secondSingle = second ? p().tracks.indexOf(second) : null;
    trackOpen = to;
    save();
    renderStudio();
    root.querySelectorAll('.album-track summary')[to]?.focus();
  }
  function updateTrack(index, key, value) {
    p().tracks[index][key] = value;
    save();
    refreshProjection();
  }
  function tracklist() {
    if (!p().tracks.length) { p().tracks = r.generatedTracks(state.settings, p()); save(); }
    const tracks = p().tracks.map((track, index) => {
      const numberLabel = text('span', String(index + 1).padStart(2, '0'));
      const trackTitle = text('strong', track.title);
      const purposeLabel = text('small', track.purpose);
      const current = text('b', '—');
      current.dataset.trackScore = String(index);
      const row = node('details', 'album-track', node('summary', '', numberLabel,
        node('span', '', trackTitle, purposeLabel), current));
      row.open = trackOpen === index;
      row.addEventListener('toggle', () => { if (row.open) trackOpen = index; });
      const trackNote = node('div', 'album-track-note');
      trackNote.dataset.trackNote = String(index);
      const handle = node('span', 'album-track-handle', 'Drag to reorder');
      handle.draggable = true;
      handle.addEventListener('dragstart', event => {
        dragIndex = index;
        event.dataTransfer.setData('text/plain', String(index));
        event.dataTransfer.effectAllowed = 'move';
      });
      handle.addEventListener('dragend', () => { dragIndex = undefined; });
      row.addEventListener('dragover', event => { if (dragIndex !== undefined) event.preventDefault(); });
      row.addEventListener('drop', event => {
        event.preventDefault();
        const from = dragIndex;
        dragIndex = undefined;
        moveTrack(from, index);
      });
      const up = button('Move up', () => moveTrack(index, index - 1));
      const down = button('Move down', () => moveTrack(index, index + 1));
      up.disabled = index === 0;
      down.disabled = index === p().tracks.length - 1;
      row.append(grid(
        field('Track title', string(track.title, 72, value => { updateTrack(index, 'title', value); trackTitle.textContent = value || 'Untitled'; })),
        field('Purpose', choose(keys(r.purposes), track.purpose, value => { updateTrack(index, 'purpose', value); purposeLabel.textContent = value; })),
        field('Mood', choose(keys(r.directions), track.mood, value => updateTrack(index, 'mood', value))),
        field('Producer', choose(p().producers.map(id => ({ value: id, label: catalog().producers.get(id).name })), track.producer,
          value => updateTrack(index, 'producer', value))),
        field('Featured artist', choose(optional(p().features.map(id => ({ value: id, label: state.artists[id].name })), 'Solo'),
          track.feature, value => updateTrack(index, 'feature', value))),
        field('Recording investment ($1,000s)', number(track.investment, 150, value => {
          if (value - track.investment > remaining()) { note('That recording investment exceeds the remaining budget.'); return false; }
          updateTrack(index, 'investment', value);
          return true;
        })),
        actions(up, down, handle)), trackNote);
      return row;
    });
    return panel('The tracklist', actions(button('Generate a Starting Tracklist', () => {
      if (!window.confirm('Replace the current tracklist and recording investments?')) return;
      p().tracks = r.generatedTracks(state.settings, p());
      p().single = 1;
      p().secondSingle = null;
      trackOpen = -1;
      save();
      renderStudio();
    })), ...tracks);
  }

  function rollout() {
    const singleOptions = p().tracks.map((track, index) => ({ value: index, label: `${index + 1} · ${track.title}` }));
    const projected = r.projectAlbum(p(), catalog(), state.settings);
    const currentSingle = projected?.receptions[p().audience].strongest;
    const pricing = [['marketing', 'Marketing'], ['video', 'Music video'], ['artwork', 'Album artwork'], ['campaignSpend', 'Campaign funding']];
    const controls = panel('Release desk',
      grid(field('Lead single', choose(singleOptions, p().single, value => update('single', Number(value)))),
        field('Second single', choose(optional(singleOptions), p().secondSingle ?? '', value => update('secondSingle', value === '' ? null : Number(value)))),
        field('Release strategy', choose(keys(r.releases), p().release, value => update('release', value))),
        field('Promotional channel', choose(keys(r.campaigns), p().campaign, value => update('campaign', value))),
        ...pricing.map(([key, label]) => field(`${label} ($1,000s)`, number(p()[key], 1500, cost => spend(key, cost))))),
      text('p', 'Promotion affects fictional reach. Your mix, performances, and sequencing determine the artistic score.'));
    const feedback = node('div', 'album-feedback');
    const sessionAudience = choose(keys(r.audiences), p().audience, () => {});
    controls.append(panel('Listening session', field('Invite an audience', sessionAudience),
      button('Run Listening Session', () => {
        const result = r.projectAlbum(p(), catalog(), state.settings);
        if (!result) { note('Complete the tracklist first.'); return; }
        const audience = sessionAudience.value;
        const view = result.receptions[audience];
        const sound = r.audiences[audience][0][0];
        feedback.replaceChildren(text('strong', `${audience} · ${view.satisfaction}/100 simulated satisfaction`),
          text('p', `Their strongest response was to “${p().tracks[view.strongest].title}”. They prioritize ${sound}.`),
          text('p', `“${p().tracks[view.weakest].title}” drew the weakest response. ${view.campaignMatch ?
            'The promotional channel already matches this audience.' : 'Try a more relevant promotional channel if reaching this group is important.'}`));
      }), feedback));
    if (state.settings.events && Number.isInteger(currentSingle) && currentSingle !== p().single) {
      controls.append(fold('Fictional event · the label wants a different single',
        text('p', `“${p().tracks[currentSingle].title}” tested strongest with ${p().audience.toLowerCase()}. Switching may improve target reception and change which track represents the album commercially.`),
        actions(button('Use the Recommended Single', () => {
          if (p().secondSingle === currentSingle) p().secondSingle = null;
          update('single', currentSingle, true);
        }), button('Keep My Single', event => { event.currentTarget.closest('details').remove(); }))));
    }
    return grid(controls, panel('Release artwork', cover(p(), state.artists[p().lead]),
      text('p', `${p().tracks.length} tracks · ${p().direction} · ${state.settings.budget} budget`),
      field('Cover palette', choose(keys(r.palettes), p().cover, value => update('cover', value, true))),
      field('Release sound effect', check(read(audioKey, false), active => write(audioKey, active))),
      field('Skip release animation', check(read(motionKey, false), active => {
        write(motionKey, active);
        root.classList.toggle('album-skip-motion', active);
      }))));
  }

  function metric(label, value) {
    return node('div', 'album-metric', text('small', label), text('strong', String(value)));
  }
  function refreshProjection() {
    const budgetIndicator = root.querySelector('.album-budget strong');
    if (budgetIndicator) budgetIndicator.textContent = r.dollars(remaining());
    const meter = root.querySelector('.album-budget meter');
    if (meter) meter.value = Math.max(0, budget() - remaining());
    if (!projection?.isConnected) return;
    const draft = !p().tracks.length && p().lead && p().producers.length
      ? { ...p(), tracks: r.generatedTracks(state.settings, p()) }
      : p();
    const result = r.projectAlbum(draft, catalog(), state.settings);
    if (!result) {
      projection.replaceChildren(text('p', 'Sign your lead and production team, then build a tracklist to see audience feedback.'));
      return;
    }
    const receptions = [p().audience, p().secondaryAudience].filter(Boolean);
    projection.replaceChildren(...(draft === p() ? [] : [text('p', 'Starter-track estimate based on your signed talent and creative brief.')]),
      node('div', 'album-metrics', ...receptions.map(audience => metric(audience, `${result.receptions[audience].satisfaction}/100`)),
      metric('Core fanbase', `${result.receptions['Core artist fanbase'].satisfaction}/100`),
      metric('Projected reach', `${result.reach}/100`), metric('Cohesion', `${result.cohesion}/100`)),
      text('p', `Sequence ${result.sequence}/100 · Artistic quality ${result.creative}/100 · Challenge execution ${result.challenge}/100`));
    for (const score of root.querySelectorAll('[data-track-score]')) {
      score.textContent = `${result.tracks[Number(score.dataset.trackScore)].overall}/100`;
    }
    for (const note of root.querySelectorAll('[data-track-note]')) {
      const track = result.tracks[Number(note.dataset.trackNote)];
      note.replaceChildren(text('strong', `Strength · ${pretty(track.strongest)} / Development area · ${pretty(track.weakest)}`),
        text('p', `Audience appeal · ${track.audiences.map(([audience, score]) => `${audience} ${score}`).join(' / ')}`),
        text('p', `Hooks ${track.hooks} · Production ${track.production} · Emotion ${track.emotion} · Lyrics ${track.lyricism} · Replay ${track.replay} · Creativity ${track.creativity} · Challenge fit ${track.challengeFit}`),
        text('p', track.reasons.join(' ')));
    }
  }

  function renderStudio(scroll = false) {
    const spending = node('div', 'album-budget', text('span', 'Fictional budget remaining'), text('strong', r.dollars(remaining())));
    if (Number.isFinite(budget())) {
      const meter = Object.assign(document.createElement('meter'), { min: 0, max: budget(), value: Math.max(0, budget() - remaining()) });
      meter.setAttribute('aria-label', 'Fictional budget used');
      spending.append(meter);
    }
    status = node('p', 'album-status');
    status.setAttribute('role', 'alert');
    projection = node('div', 'album-projection');
    const content = [vision, talent, tracklist, rollout][state.step]();
    const next = state.step === 3 ? button('Prepare Release', () => {
      if (![0, 1, 2, 3].every(ready)) return;
      state.phase = 'release';
      save();
      render(true);
    }, 'album-primary') : button(`Continue to ${stages[state.step + 1]}`, () => navStep(state.step + 1), 'album-primary');
    const nextActions = actions(...(state.step ? [button('Back', () => navStep(state.step - 1))] : []),
      next, button('Save & Return Home', goHome));
    show([openTitle(stages[state.step], `${state.settings.challenge} · ${state.settings.players[state.turn]}`),
      spending, sessionNav(), status, content, panel('Simulated audience projection', projection), nextActions], scroll);
    refreshProjection();
  }

  function renderRelease() {
    const project = p();
    const entries = catalog();
    const lead = entries.artists.get(project.lead);
    const producer = entries.producers.get(project.executive);
    const position = state.turn + 1;
    const final = position === state.settings.players.length;
    const error = node('p', 'album-status');
    error.setAttribute('role', 'alert');
    const release = button(final ? 'Drop the Albums' : 'Lock Album & Pass Device', async () => {
      if (!final) {
        state.turn++;
        state.step = 0;
        state.phase = 'handoff';
        resetTalent();
        save();
        render(true);
        return;
      }
      sound();
      await submitRelease(release, error);
    }, 'album-primary');
    show([openTitle('Release night', 'Review the credits and send your album out to its audience.'), grid(
      cover(project, lead, 'album-release-cover'),
      panel(project.title, text('strong', lead.name),
        text('p', `Executive producer · ${producer.name}`),
        text('p', `Features · ${project.features.map(id => entries.artists.get(id).name).join(', ') || 'Solo album'}`),
        text('p', `${project.tracks.length} tracks · ${project.direction}`),
        text('p', `Total production budget used · ${r.dollars(r.totalCost(project, entries))}`),
        text('p', `Lead single · ${project.tracks[project.single].title}`),
        text('p', `Primary audience · ${project.audience}`), error,
        actions(release, button('Back to Rollout', () => { state.phase = 'studio'; save(); render(true); }),
          button('Save & Return Home', goHome))))], true);
  }

  async function submitRelease(control, error, finalVotes = false) {
    if (control.disabled) return;
    control.disabled = true;
    const active = epoch;
    error.textContent = 'Preparing the simulated release…';
    try {
      const result = await request('/api/album/release', { settings: state.settings, projects: state.projects, seed: state.seed,
        ...(finalVotes ? { votes: state.votes } : {}) });
      if (active !== epoch) return;
      state.result = result;
      state.phase = result.votePending ? 'vote' : 'results';
      save();
      render(true);
    } catch (failure) { error.textContent = failure.message; control.disabled = false; }
  }

  function trackSummary(album) {
    return node('ol', 'album-release-tracks', ...album.project.tracks.map((track, index) =>
      node('li', '', node('span', '', text('strong', track.title),
        text('small', `${track.purpose} · ${track.mood}${album.project.single === index ? ' · Lead single' : ''}`)),
      text('b', `${album.tracks[index].overall}/100`))));
  }

  function renderVote() {
    const voter = state.votes.length;
    const finished = voter === state.settings.players.length;
    const error = text('p', '');
    error.setAttribute('role', 'alert');
    const list = node('div', 'album-stack', ...state.result.albums.map((album, index) =>
      fold(`${album.project.title} · ${album.lead.name}`, cover(album.project, album.lead), trackSummary(album),
        ...(!finished && index !== voter ? [button(`Vote for ${album.project.title}`, () => {
          if (state.votes.length !== voter) return;
          state.votes.push(index);
          save();
          render(true);
        }, 'album-primary')] : []))));
    const handoff = panel(finished ? 'Ballots complete' : `Pass to ${state.settings.players[voter]}`, error,
      finished ? button('Reveal Standings', event => submitRelease(event.currentTarget, error, true), 'album-primary') :
        button('Review Ballot', event => {
          event.currentTarget.replaceWith(list);
          list.querySelector('summary').focus();
        }, 'album-primary'));
    show([openTitle('Album Showdown', finished ? 'All ballots are in.' : `Private ballot ${voter + 1} of ${state.settings.players.length}`),
      handoff, button('Save & Return Home', goHome)], true);
  }

  function copyData(value) { return JSON.parse(JSON.stringify(value)); }
  function saveRelease(entry, index) {
    const albums = read(historyKey, []);
    if (albums.some(item => item.id === entry.id && item.selected === index)) return 'This release is already saved.';
    const archive = { id: entry.id, settings: entry.settings, seed: entry.seed, result: entry.result,
      projects: entry.projects, artists: entry.artists, selected: index };
    return write(historyKey, [archive, ...albums].slice(0, 6)) ? 'Release saved on this device.' : 'Local storage is full or unavailable.';
  }
  async function restart(entry, revise, selected) {
    if (!revise) {
      setupDefaults = copyData(entry.settings);
      renderSetup();
      return;
    }
    const current = ++epoch;
    try {
      const settings = { ...copyData(entry.settings), players: [entry.settings.players[selected]], cpus: Math.max(1, entry.settings.cpus),
        voting: false };
      const studio = await request('/api/album/setup', settings);
      if (current !== epoch) return;
      const message = saveRelease(entry, selected);
      if (message.startsWith('Local storage')) {
        note(message + ' Save space before revising so the original release can be kept.');
        return;
      }
      state = { id: sessionId(), settings, seed: studio.seed, producers: studio.producers, artists: copyData(entry.artists),
        projects: [copyData(entry.result.albums[selected].project)], phase: 'studio', turn: 0, step: 2, votes: [] };
      resetTalent();
      save();
      render(true);
    } catch (failure) { note(failure.message); }
  }

  async function downloadGraphic(album, coverOnly) {
    const [dark, light] = r.palettes[album.project.cover];
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = coverOnly ? 1080 : 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('This browser does not support image export.');
    const gradient = ctx.createLinearGradient(0, 0, 1080, canvas.height);
    gradient.addColorStop(0, dark);
    gradient.addColorStop(.75, '#120c1c');
    gradient.addColorStop(1, light);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1080, canvas.height);
    const image = await draftSharePortrait(rankingArtworkSource(album.lead));
    if (image) {
      const side = Math.min(image.naturalWidth, image.naturalHeight);
      ctx.save();
      ctx.beginPath();
      ctx.arc(690, 452, 218, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 472, 234, 436, 436);
      ctx.restore();
    }
    ctx.strokeStyle = light;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.arc(690, 452, (image ? 224 : 145) + i * 22, 0, Math.PI * 2);
      ctx.stroke();
    }
    const line = (value, y, size, color = '#fff4ed') => {
      ctx.fillStyle = color;
      ctx.font = `800 ${size}px system-ui, sans-serif`;
      ctx.fillText(value, 66, y, 950);
    };
    line('PASS THE AUX / DREAM ALBUM', 95, 32, light);
    line(album.lead.name, 825, 47, light);
    line(album.project.title, 932, 99);
    if (!coverOnly) {
      line(album.title, 1030, 53);
      line(`Critic ${album.critic}  /  Fans ${album.fan}  /  Challenge ${album.challenge}`, 1120, 41);
      line(album.project.audience, 1195, 37, light);
      line('Fictional release simulation', 1265, 31);
    }
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `pass-the-aux-album-${coverOnly ? 'cover' : 'review'}.png`;
    link.click();
  }

  function renderResults(entry, selected = 0, archived = false) {
    const { result } = entry;
    const album = result.albums[selected];
    const project = album.project;
    const leader = result.leaders.includes(selected);
    const winners = result.leaders.map(index => result.albums[index].project.title).join(' / ');
    const audienceKeys = [...new Set([project.audience, project.secondaryAudience, 'Core artist fanbase', 'Mainstream listeners', album.surprise].filter(Boolean))];
    const review = text('p', `${album.lead.name} delivered a record strongest in ${album.strengths.join(' and ')}. ${pretty(album.weakness)} left the most room for improvement.`);
    status = text('p', '');
    status.setAttribute('role', 'status');
    const podium = panel('Album Showdown standings', node('ol', 'album-standings', ...result.standings.map(({ index, score }) => {
      const peer = result.albums[index];
      const control = button(`${peer.project.title} · ${peer.player} · ${score}${entry.settings.voting ? ' votes' : '/100'}`,
        () => renderResults(entry, index, archived));
      if (index === selected) control.setAttribute('aria-current', 'true');
      return node('li', '', control);
    })), fold('Category awards', ...result.awards.map(award => text('p',
      `${award.category} · ${award.winners.map(index => result.albums[index].project.title).join(' / ')} · ${award.score}/100`))));
    const spent = Object.values(album.spending).reduce((sum, item) => sum + item, 0);

    const move = album.sequence >= 86 ? 'The opening, pacing, and closer gave the project a clear arc.' :
      album.receptions[project.audience].strongest === project.single ?
        'The lead single was the strongest match for the target audience.' :
        `The ${project.tracks[album.best].purpose.toLowerCase()} gave the project its highest-rated track.`;
    const trackPanel = fold('Complete tracklist', trackSummary(album), ...album.tracks.map((track, index) =>
      fold(`${index + 1} · ${project.tracks[index].title}`, text('p', `Strength · ${pretty(track.strongest)}. Development area · ${pretty(track.weakest)}.`),
        text('p', track.reasons.join(' ')), text('p', `Audience fit · ${track.audiences.map(([audience, value]) => `${audience} ${value}`).join(' / ')}`))));
    const audiencePanel = panel('Simulated audience reception', node('div', 'album-market-grid', ...audienceKeys.map(name => {
      const response = album.receptions[name];
      const context = name === album.surprise ? 'Unexpected audience' : name === project.audience ? 'Primary audience' :
        name === project.secondaryAudience ? 'Secondary audience' : 'Listener group';
      return node('div', 'album-audience-profile', text('small', context), text('h3', name),
        text('strong', `${response.satisfaction}/100 satisfaction`), text('p',
          `Strongest track · ${project.tracks[response.strongest].title}. This audience values ${r.audiences[name][0].join(', ')}.`),
        text('p', `Reach ${response.reach}/100 · Retention ${response.retention}/100`));
    })), node('div', 'album-metrics', metric('Retention', `${album.retention}/100`), metric('Audience expansion', `${album.expansion}/100`)));
    const share = fold('Shareable graphics', actions(button('Download Album Cover', async () => {
      try { await downloadGraphic(album, true); } catch (error) { note(error.message); }
    }), button('Download Review Graphic', async () => {
      try { await downloadGraphic(album, false); } catch (error) { note(error.message); }
    })));
    const human = !album.cpu;
    const tools = actions(...(human ? [button('Save Album Locally', () => note(saveRelease(entry, selected)), 'album-primary'),
      button('Remix This Album', () => restart(entry, true, selected))] : []),
    button('Replay Challenge', () => restart(entry, false)), button('Create Another Album', () => { setupDefaults = undefined; renderSetup(); }),
    ...(archived ? [button('Back to Studio Setup', renderSetup)] : []), button('Return Home', goHome));
    show([openTitle(album.title, leader ? `${project.title} won the Album Showdown` : `Showdown winner · ${winners}`, 'PASS THE AUX / ALBUM RELEASE'),
      grid(cover(project, album.lead, 'album-release-cover'), panel(project.title, text('p', `${album.lead.name} · ${album.player}`), review,
        node('div', 'album-metrics', metric('Overall', album.overall), metric('Critics', album.critic), metric('Fans', album.fan),
          metric('Creative quality', album.creative), metric('Challenge', album.challenge), metric('Commercial', album.reach)),
        text('p', `Highest-rated track · ${project.tracks[album.best].title}`),
        text('p', `Weakest track · ${project.tracks[album.weakest].title}`), text('p', move),
        ...(album.bestValue ? [text('p', `Best value acquisition · ${album.bestValue.name} (${r.dollars(album.bestValue.cost)}). Added ${album.bestValue.gain} projected creative points across its credited tracks against the simulation baseline.`)] : []),
        status, tools)),
      audiencePanel,
      grid(panel('Fictional first-week performance',
        node('div', 'album-metrics', metric('Streams', album.streams.toLocaleString()), metric('Sales', album.sales.toLocaleString()), metric('Chart', `#${album.chart}`))),
      panel('Budget breakdown', text('strong', r.dollars(spent)),
        ...Object.entries(album.spending).map(([label, value]) => text('p', `${label} · ${r.dollars(value)}`)))),
      podium, trackPanel, share], true);
  }

  function render(scroll = false) {
    if (state.phase === 'studio') renderStudio(scroll);
    else if (state.phase === 'release') renderRelease();
    else if (state.phase === 'handoff') show([openTitle('Pass the device', `It’s ${state.settings.players[state.turn]}’s turn in the studio.`),
      button('Enter Studio', () => { state.phase = 'studio'; save(); render(true); }, 'album-primary'),
      button('Save & Return Home', goHome)], true);
    else if (state.phase === 'vote') renderVote();
    else renderResults(state);
  }

  launcher.addEventListener('click', async () => {
    const active = ++epoch;
    dashboard.hidden = true;
    root.hidden = false;
    document.body.classList.add('album-active');
    show([openTitle('Opening the Studio', 'Loading the artist catalog.'), button('Return Home', goHome)], true);
    try {
      categories ??= await request('/api/categories');
      if (active === epoch) renderSetup();
    } catch (error) {
      if (active === epoch) root.append(text('p', error.message));
    }
  });
  document.querySelector('.site-header').addEventListener('click', event => {
    if (!root.hidden && event.target.closest('a[href]')) goHome();
  });
})();
