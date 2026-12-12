'use strict';

(() => {
  const r = AlbumRules;
  const broadcast = AlbumBroadcast;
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
  let shownSpent;
  let shownHype;
  let acquisition;
  let announcementTimer;
  const trackScores = new WeakMap();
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
  const catalog = () => ({ artists: new Map(Object.entries(state.artists)), producers: new Map(state.producers.map(producer => [producer.id, producer])), minLead: state.minLead });
  const budget = () => r.budgetFor(state.settings.budget);
  const ledger = () => r.budgetStatus(p(), catalog(), state.settings);
  const remaining = () => ledger().discretionary;
  const minimumTracks = () => state.deluxe ? state.deluxe.original.tracks.length + 3 : 5;
  const maximumTracks = () => state.deluxe ? Math.min(40, state.deluxe.original.tracks.length + 10) : 30;
  const lockedTracks = () => state.deluxe?.original.tracks.length ?? 0;
  const price = (amount, entry) => entry?.result?.economy === 'credits' || !entry ? r.credits(amount) : '$' + (amount * 1000).toLocaleString('en-US');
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
    clearTimeout(announcementTimer);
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
  function sound(kind = 'release') {
    if (!read(audioKey, false) || !window.AudioContext) return;
    try {
      audio ??= new AudioContext();
      const notes = kind === 'sign' ? [293.66, 392] : kind === 'winner' ? [196, 293.66, 392, 587.33, 783.99] : [196, 293.66, 392, 493.88];
      audio.resume().then(() => notes.forEach((frequency, index) => {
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
    const settings = setupDefaults ?? { challenge: keys(r.challenges)[0], budget: 'Independent', length: 15,
      genres: categories.genres.filter(genre => genre !== 'All genres'), era: 'All Time',
      popularity: 'Balanced mix', players: ['Executive 1'], cpus: 1, voting: false, events: true };
    const budgetName = r.normalizeBudget(settings.budget);
    let preset = keys(r.presets).find(key => settings.length >= r.presets[key][0] && settings.length <= r.presets[key][1]);
    const trackCount = choose(r.lengths, settings.length, value => { scout.length = Number(value); });
    const changePreset = value => {
      preset = value;
      const [min, max] = r.presets[preset];
      if (scout.length < min || scout.length > max) scout.length = preset === 'Standard album' ? 15 : min;
      [...trackCount.options].forEach(option => { option.hidden = option.disabled = Number(option.value) < min || Number(option.value) > max; });
      trackCount.value = scout.length;
    };
    const chosen = new Set(settings.genres);
    const scout = { ...settings, budget: budgetName, players: [...settings.players] };
    changePreset(preset);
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
      const next = { ...scout, scoring: 'competitive', genres: [...chosen], players: scout.players.map(value => value.trim()) };
      try {
        const data = await request('/api/album/setup', next);
        if (current !== epoch) return;
        state = { id: sessionId(), settings: next, seed: data.seed, rivals: data.rivals, producers: data.producers, minLead: data.minLead, economy: 'credits', artists: {}, projects:
          next.players.map((_, i) => r.newProject(i === 0 ? audience : 'General music listeners', i === 0 ? secondary : '')),
          turn: 0, step: 0, phase: data.rivals.length ? 'rival-intro' : 'studio', votes: [] };
        setupDefaults = next;
        resetTalent();
        save();
        render(true);
      } catch (error) { feedback.textContent = error.message; }
      finally { busy = false; start.disabled = false; }
    }, 'album-primary');
    const savedProject = saved?.phase === 'results' ? actions(button('View Latest Release', () => {
      state = saved;
      render(true);
    })) : saved ? panel('Unfinished session', text('p', saved.settings.challenge),
      actions(button('Resume Session', () => { resume(saved); }, 'album-primary'),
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
        field('Fictional budget', choose(options(keys(r.budgets), name => `${r.budgetLabels[name]} · ${r.credits(r.budgets[name])}`), scout.budget, set('budget'))),
        grid(field('Project preset', choose(keys(r.presets), preset, changePreset)), field('Exact track count', trackCount),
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

  function resume(saved) {
    state = saved;
    if (!state.economy && !['results', 'vote'].includes(state.phase)) {
      state.economy = 'credits';
      if (state.settings.budget === 'Unlimited') state.settings.budget = 'Sandbox';
      state.projects.forEach(project => {
        for (const key of ['marketing', 'video', 'artwork', 'campaignSpend']) project[key] = Math.round(project[key] / 30);
        project.tracks.forEach(track => { track.investment = Math.min(12, Math.round(track.investment / 12)); });
        project.producerContracts = Object.fromEntries(project.producers.map(id => [id, 'Executive']));
        project.featureContracts = Object.fromEntries(project.features.map(id => [id, 'Three-song bundle']));
        project.extraSingles ??= [];
        project.discBreak ??= null;
      });
      if (state.phase === 'release') { state.phase = 'studio'; state.step = 1; }
      save();
    }
    resetTalent();
    render(true);
    if (state.phase === 'studio' && remaining() < 0) note('This saved draft now uses credits. Adjust the talent or tracklist to fit the new budget.');
  }

  function resetTalent() { search = ''; boardPage = 0; audition = undefined; trackOpen = -1; shownSpent = undefined; shownHype = undefined; }
  function navStep(step) {
    if (state.deluxe && step < 2) return;
    if (step > state.step && !ready(state.step)) return;
    state.step = step;
    save();
    renderStudio(true);
  }
  function ready(step) {
    if (step === 0 && (!p().title.trim() || p().audience === p().secondaryAudience || p().direction === p().secondaryDirection)) {
      note('Enter an album title and choose distinct audiences and directions.'); return false;
    }
    if (step === 1 && (!p().lead || !p().producers.length || !p().executive || r.licensed(p()) < (p().tracks.length || state.settings.length) || remaining() < 0)) {
      note('Sign a lead and enough producer coverage for every track within the budget.'); return false;
    }
    if (step === 2 && (p().tracks.length < minimumTracks() || p().tracks.length > maximumTracks() || p().tracks.some(track => !track.title.trim() || !track.producer) ||
      p().producers.some(id => !r.canUse(p(), 'producer', id)) || p().features.some(id => !r.canUse(p(), 'feature', id)) || remaining() < 0)) {
      note('Complete all tracks using signed producers and stay within budget.'); return false;
    }
    if (step === 3 && (new Set([p().single, ...(p().secondSingle === null ? [] : [p().secondSingle]), ...(p().extraSingles ?? [])]).size !==
      1 + Number(p().secondSingle !== null) + (p().extraSingles?.length ?? 0) || remaining() < 0)) {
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
    if (state.deluxe && cost < state.deluxe.original[property]) { note('The original release already committed those credits.'); return false; }
    if (cost - p()[property] > Math.max(0, remaining())) { note('That investment exceeds the remaining budget.'); return false; }
    update(property, cost);
    return true;
  }
  function sessionNav() {
    return actions(...stages.map((name, index) => {
      const control = button(name, () => navStep(index));
      control.disabled = index > state.step + 1 || Boolean(state.deluxe && index < 2);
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

  function transact(change, message, redraw = true) {
    const before = remaining();
    const snapshot = copyData(p());
    change();
    if (remaining() < Math.min(0, before)) {
      state.projects[state.turn] = snapshot;
      note(message);
      return false;
    }
    save();
    if (redraw) renderStudio();
    else refreshProjection();
    return true;
  }
  function announceSigning(person, role, cost, contribution, major = false) {
    clearTimeout(announcementTimer);
    acquisition?.remove();
    const art = person.artwork || person.resultArtwork ? rankingArtwork(person) :
      node('span', 'album-initials', person.name.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase());
    const body = node('div', '', text('small', major ? 'MAJOR SIGNING' : 'STUDIO UPDATE'),
      text('strong', `${person.name} has signed`), text('p', `${role} · ${r.credits(cost)} · ${contribution}`),
      ...(remaining() <= 5 ? [text('p', 'The discretionary budget is getting tight.')] : []));
    const dismiss = () => { clearTimeout(announcementTimer); acquisition?.remove(); };
    acquisition = node('aside', `album-signing album-reveal-in${major ? ' album-signing-major' : ''}`, art, body,
      button('Dismiss', dismiss));
    body.setAttribute('role', 'status');
    root.prepend(acquisition);
    announcementTimer = setTimeout(dismiss, major ? 6500 : 4800);
    sound('sign');
  }
  const artistSpecialty = artist => Object.entries(artist.ratings).sort((a, b) => b[1] - a[1])[0][0];

  function setLead(artist) {
    if (p().lead === artist.id) return;
    state.artists[artist.id] = artist;
    if (transact(() => {
      p().lead = artist.id;
      p().features = p().features.filter(id => id !== artist.id);
      delete p().featureContracts[artist.id];
      p().tracks.forEach(track => { if (track.feature === artist.id) track.feature = ''; });
    }, 'That lead would use credits reserved for mandatory production.')) {
      announceSigning(artist, 'Lead artist', r.artistCost(artist), artistSpecialty(artist), true);
    }
  }
  function addGuest(artist, plan) {
    if (artist.id === p().lead || p().features.includes(artist.id)) return;
    if (p().features.length >= 6) { note('This project already has six signed guests.'); return; }
    state.artists[artist.id] = artist;
    const cost = r.featureCost(artist, plan);
    if (transact(() => { p().features.push(artist.id); p().featureContracts[artist.id] = plan; },
      'That feature would use credits reserved for mandatory production.')) {
      announceSigning(artist, plan, cost, artistSpecialty(artist), cost >= 11);
    }
  }
  function changeProducer(id, add, plan) {
    if (add && p().producers.length >= 3) { note('This project already has three producers.'); return; }
    const before = ledger().spent;
    const person = catalog().producers.get(id);
    if (transact(() => {
      p().producers = add ? [...p().producers, id] : p().producers.filter(entry => entry !== id);
      if (add) p().producerContracts[id] = plan;
      else delete p().producerContracts[id];
      if (p().producers.length < 2) p().event = '';
      if (!p().producers.includes(p().executive)) p().executive = p().producers[0] ?? '';
      const choices = p().producers.filter(candidate => r.producerPlan(p(), candidate) === 'Executive');
      p().tracks.forEach(track => { if (!p().producers.includes(track.producer)) track.producer = choices[0] ?? ''; });
    }, 'This producer change would leave too few credits to finish the album.') && add) {
      announceSigning(person, plan, ledger().spent - before,
        `Production quality ${person.skills.quality}/100`, plan === 'Executive');
    }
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
      node('div', '', text('strong', lead.name), text('p', `Lead artist · ${r.credits(r.artistCost(lead))}`),
        text('p', `Core fan expectations · ${r.corePriorities(lead).map(pretty).join(' / ')}`))) : text('p', 'Choose the voice at the center of your album.'),
    p().features.length ? node('div', 'album-stack', ...p().features.map(id => {
      const artist = state.artists[id];
      return node('div', 'album-producer', field(`Feature contract for ${artist.name}`, choose(options(keys(r.featurePlans),
        plan => `${plan} · ${r.credits(r.featureCost(artist, plan))}`), r.featurePlan(p(), id), plan => {
        if (p().tracks.filter(track => track.feature === id).length > r.featurePlans[plan]) {
          renderStudio(); note('Reassign guest appearances before choosing a smaller contract.'); return;
        }
        if (!transact(() => { p().featureContracts[id] = plan; }, 'This feature would exceed the budget.')) {
          renderStudio(); note('This feature would exceed the budget.');
        }
      })), button(`Release ${artist.name}`, () => {
        p().features = p().features.filter(entry => entry !== id);
        delete p().featureContracts[id];
        p().tracks.forEach(track => { if (track.feature === id) track.feature = ''; });
        save();
        renderStudio();
      }));
    })) : text('p', 'No guests signed. A solo album is eligible for the overall competition.'));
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
      const featureCredit = p().features.includes(artist.id) ? r.featureCost(artist, r.featurePlan(p(), artist.id)) : 0;
      const reservedLead = p().lead ? 0 : state.minLead ?? 0;
      const priceAfter = remaining() + leadCredit + featureCredit + reservedLead - r.artistCost(artist);
      const scout = panel(artist.name, text('p', `${artist.archetype} · ${artist.subgenre} · ${artist.ratingSource}`),
        text('p', `Brief fit ${fit} · Versatility ${artist.ratings.Versatility} · Commercial appeal ${artist.ratings['Commercial appeal']}`),
        text('p', artist.assessment || skills.slice(0, 3).map(([key, score]) => `${key} ${score}`).join(' / ')),
        text('p', collaborators.length ? `Try with ${collaborators.map(item => item.name).join(', ')} based on genre.` : 'The house studio team can cover this sound.'),
        text('p', priceAfter >= 0 ? `Budget after signing as lead · ${r.credits(priceAfter)}` : 'Signing as lead would exceed the budget.'),
        actions(button(`Sign Lead · ${r.credits(r.artistCost(artist))}`, () => setLead(artist), 'album-primary'),
          button(`Sign Single-Song Feature · ${r.credits(r.artistCost(artist, true))}`, () => addGuest(artist, 'Single song')),
          button(`Sign Three-Song Bundle · ${r.credits(r.featureCost(artist, 'Three-song bundle'))}`, () => addGuest(artist, 'Three-song bundle'))));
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
          artistCard(artist, `${artist.genre} · ${r.credits(r.artistCost(artist))} lead`, () => scoutArtist(artist))));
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
      .map(producer => ({ value: producer.id, label: `${producer.name} · ${r.credits(r.producerCost(producer))} executive • ${producer.genres.join('/') || 'Flexible'}` })), 'Select a producer'), '', id => {
      const item = state.producers.find(entry => entry.id === id);
      quote.replaceChildren(...(item ? [text('p', `Quality ${item.skills.quality} · Cohesion ${item.skills.cohesion} · Atmosphere ${item.skills.atmosphere} · Experimentation ${item.skills.experiment} · Versatility ${item.skills.versatility} · Commercial ${item.skills.commercial}`),
        ...keys(r.producerPlans).map(plan => button(`Hire ${item.name} · ${plan} · ${r.credits(r.producerCost(item, plan))}`,
          () => changeProducer(item.id, true, plan), plan === 'Executive' ? 'album-primary' : ''))] : []));
    });
    const quote = node('div', 'album-producer-quote');
    for (const id of p().producers) {
      const producer = catalog().producers.get(id);
      producerList.append(node('div', 'album-producer',
        node('div', '', text('strong', producer.name), text('small', `${r.producerPlan(p(), id)} · ${r.credits(r.producerCost(producer, r.producerPlan(p(), id)))} · ${producer.genres.join('/') || 'Flexible'}`),
          field(`Contract for ${producer.name}`, choose(keys(r.producerPlans), r.producerPlan(p(), id), plan => {
            const count = p().tracks.filter(track => track.producer === id).length;
            if (count > r.producerPlans[plan]) { renderStudio(); note('Reassign tracks before choosing a smaller contract.'); return; }
            if (!transact(() => { p().producerContracts[id] = plan; }, 'This contract would exceed the budget.')) {
              renderStudio(); note('This contract would exceed the budget.');
            }
          }))),
        button('Remove', () => changeProducer(id, false))));
    }
    const event = state.settings.events && p().producers.length >= 2 ?
      fold('Fictional event · studio package', text('p', 'Bundle two or more producers for up to 18% off, rounded to whole credits. The package uses one studio workflow, so left-field tracks have slightly less room to experiment.'),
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
      node('div', 'album-stack', stage, panel('Production team', text('p', 'Producer contracts cover creative work. Basic recording covers studio time, and mixing and mastering cover final delivery. Per-track upgrades are optional.'), producerList, field('Producer shortlist', producerOptions), quote,
        ...(p().producers.length ? [field('Executive producer', choose(p().producers.map(id =>
          ({ value: id, label: catalog().producers.get(id).name })), p().executive, value => update('executive', value)))] : []), event)));
  }

  function preserveSingles(change) {
    const old = [p().single, p().secondSingle, ...p().extraSingles].map(index => p().tracks[index]);
    change();
    const next = old.map(track => p().tracks.indexOf(track));
    p().single = Math.max(0, next[0]);
    p().secondSingle = next[1] >= 0 && next[1] !== p().single ? next[1] : null;
    p().extraSingles = next.slice(2).filter(index => index >= 0 && index !== p().single && index !== p().secondSingle);
  }
  function rowPositions() {
    return reducedMotion() ? new Map() : new Map([...root.querySelectorAll('.album-track')]
      .map((row, i) => [p().tracks[i], row.getBoundingClientRect().top]));
  }
  function animateRows(previous) {
    if (!previous.size) return;
    const rows = [...root.querySelectorAll('.album-track')];
    const positions = rows.map(row => row.getBoundingClientRect().top);
    rows.forEach((row, i) => {
      const old = previous.get(p().tracks[i]);
      if (old === undefined) row.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1 }], { duration: 220 });
      else if (Math.abs(old - positions[i]) > 1) row.animate([{ transform: `translateY(${old - positions[i]}px)` },
        { transform: 'translateY(0)' }], { duration: 210, easing: 'ease-out' });
    });
  }

  function moveTrack(from, to) {
    if (!Number.isInteger(from) || !Number.isInteger(to) || from === to || from < lockedTracks() || to < lockedTracks() ||
        !p().tracks[from] || !p().tracks[to]) return;
    const positions = rowPositions();
    preserveSingles(() => p().tracks.splice(to, 0, ...p().tracks.splice(from, 1)));
    trackOpen = to;
    save();
    renderStudio();
    animateRows(positions);
    root.querySelectorAll('.album-track summary')[to]?.focus({ preventScroll: true });
  }
  function baseProducer() {
    return p().producers.find(id => r.producerPlans[r.producerPlan(p(), id)] >
      p().tracks.filter(track => track.producer === id).length) ?? '';
  }
  function newTrack(index, bonus = false) {
    return { title: bonus ? `Bonus Session ${index - lockedTracks() + 1}` : `Studio Session ${index + 1}`,
      purpose: bonus ? 'Bonus track' : 'Storytelling record', mood: p().direction,
      feature: '', producer: baseProducer(), investment: 0 };
  }
  function updateTrack(index, key, value) {
    if (index < lockedTracks()) return;
    if (['producer', 'feature'].includes(key) && value) {
      const plan = key === 'producer' ? r.producerPlans[r.producerPlan(p(), value)] : r.featurePlans[r.featurePlan(p(), value)];
      const used = p().tracks.filter((track, location) => location !== index && track[key] === value).length;
      if (used >= plan) { renderStudio(); note('That contract has no unused track slots.'); return; }
    }
    p().tracks[index][key] = value;
    save();
    refreshProjection();
  }
  function adjustDiscs(previousLength = 0) {
    if (p().tracks.length < 23) p().discBreak = null;
    else if (p().discBreak === null && previousLength < 23) p().discBreak = Math.floor(p().tracks.length / 2);
    else if (p().discBreak !== null) p().discBreak = Math.min(p().discBreak, p().tracks.length - 5);
  }
  function removeTrack(index) {
    if (index < lockedTracks() || p().tracks.length <= minimumTracks()) return;
    const positions = rowPositions();
    const visible = root.querySelectorAll('.album-track summary')[index];
    const bounds = !reducedMotion() && visible?.getBoundingClientRect();
    const title = p().tracks[index].title;
    const previous = p().tracks.length;
    preserveSingles(() => p().tracks.splice(index, 1));
    adjustDiscs(previous);
    trackOpen = Math.min(index, p().tracks.length - 1);
    save();
    renderStudio();
    animateRows(positions);
    if (bounds && bounds.top >= 0 && bounds.top < innerHeight) {
      const departing = node('div', 'album-departing-track', text('strong', title));
      departing.setAttribute('aria-hidden', 'true');
      Object.assign(departing.style, { top: `${bounds.top}px`, left: `${bounds.left}px`, width: `${bounds.width}px` });
      root.append(departing);
      departing.animate([{ opacity: .8 }, { opacity: 0, transform: 'translateX(-16px)' }],
        { duration: 190, easing: 'ease-out', fill: 'forwards' }).finished.then(() => departing.remove()).catch(() => departing.remove());
    }
  }

  function trackControls() {
    const producers = p().producers.map(id => ({ value: id, label: catalog().producers.get(id).name }));
    let choice = p().executive;
    let mood = p().direction;
    const split = p().tracks.length >= 23 ? field('Disc 2 starts at track', choose(optional(options(
      Array.from({ length: p().tracks.length - 9 }, (_, index) => index + 5), n => n + 1), 'Single disc'),
      p().discBreak ?? '', value => update('discBreak', value ? Number(value) : null, true))) : '';
    const add = button('Add Track', () => {
      if (p().tracks.length >= maximumTracks()) return;
      if (state.deluxe && !baseProducer()) { note('Extend a producer agreement for more bonus tracks.'); return; }
      const positions = rowPositions();
      const index = p().tracks.length;
      trackOpen = index;
      if (transact(() => { p().tracks.push(newTrack(index, Boolean(state.deluxe))); adjustDiscs(index); },
        'There are not enough credits to record, mix, master and produce another track.')) {
        animateRows(positions);
        root.querySelectorAll('.album-track summary')[index]?.focus();
      }
    }, 'album-primary');
    add.disabled = p().tracks.length >= maximumTracks();
    const bulk = fold('Bulk tracklist tools', grid(
      field('Bulk producer', choose(producers, choice, value => { choice = value; })),
      field('Bulk mood', choose(keys(r.directions), mood, value => { mood = value; }))),
    actions(button('Assign Producer to Editable Tracks', () => {
      const fixed = p().tracks.slice(0, lockedTracks()).filter(track => track.producer === choice).length;
      if (fixed + p().tracks.length - lockedTracks() > r.producerPlans[r.producerPlan(p(), choice)]) {
        note('Choose an executive producer contract for this many tracks.'); return;
      }
      p().tracks.slice(lockedTracks()).forEach(track => { track.producer = choice; });
      save();
      renderStudio();
    }), button('Apply Mood to Editable Tracks', () => {
      p().tracks.slice(lockedTracks()).forEach(track => { track.mood = mood; });
      save();
      renderStudio();
    })));
    const generate = button('Generate a Starting Tracklist', () => {
      if (!window.confirm('Replace the editable tracks and their recording investments?')) return;
      if (lockedTracks()) {
        const length = p().tracks.length;
        p().tracks = p().tracks.slice(0, lockedTracks());
        while (p().tracks.length < length) p().tracks.push(newTrack(p().tracks.length, true));
        p().extraSingles = p().extraSingles.filter(index => index < lockedTracks());
      } else {
        p().tracks = r.generatedTracks(state.settings, p(), p().tracks.length);
        p().single = 1;
        p().secondSingle = null;
        p().extraSingles = [];
      }
      trackOpen = -1;
      save();
      renderStudio();
    });
    const extend = state.deluxe ? p().producers.filter(id => r.producerPlan(p(), id) !== 'Executive').map(id => {
      const producer = catalog().producers.get(id);
      const extra = r.producerCost(producer) - r.producerCost(producer, r.producerPlan(p(), id));
      return button(`Extend ${producer.name} · up to ${r.credits(extra)}`, () => transact(() => {
        p().producerContracts[id] = 'Executive';
      }, 'This producer extension exceeds the remaining budget.'));
    }) : [];
    const advice = node('div', 'album-track-advice');
    advice.dataset.trackAdvice = 'true';
    return node('div', 'album-stack', actions(add, generate, ...extend), split, bulk, advice);
  }

  function tracklist() {
    if (!p().tracks.length) { p().tracks = r.generatedTracks(state.settings, p()); adjustDiscs(); save(); }
    const tracks = p().tracks.map((track, index) => {
      const locked = index < lockedTracks();
      const numberLabel = text('span', String(index + 1).padStart(2, '0'));
      const trackTitle = text('strong', track.title);
      const purposeLabel = text('small', `${track.purpose}${locked ? ' · Original release' : ''}`);
      const current = text('b', '—');
      current.dataset.trackScore = String(index);
      const row = node('details', 'album-track', node('summary', '', numberLabel,
        node('span', '', trackTitle, purposeLabel, node('span', 'album-track-flags')), current));
      row.open = trackOpen === index;
      row.addEventListener('toggle', () => { if (row.open) trackOpen = index; });
      const trackNote = node('div', 'album-track-note');
      trackNote.dataset.trackNote = String(index);
      const handle = node('span', 'album-track-handle', 'Drag to reorder');
      handle.draggable = !locked;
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
      up.disabled = index <= lockedTracks();
      const remove = button('Remove Track', () => removeTrack(index));
      remove.disabled = p().tracks.length <= minimumTracks();
      const replace = button('Replace with Alternate Take', () => {
        const priorities = [...r.audiences[p().audience][0], ...r.challenges[state.settings.challenge]];
        const options = keys(r.purposes).filter(purpose => purpose !== track.purpose &&
          !['Intro', 'Outro'].includes(purpose)).sort((a, b) => r.purposes[b].filter(value => priorities.includes(value)).length -
          r.purposes[a].filter(value => priorities.includes(value)).length);
        Object.assign(track, { title: `Alternate Take ${index + 1}`, purpose: options[0],
          mood: p().secondaryDirection || p().direction, feature: '', investment: 0 });
        save();
        renderStudio();
      });
      if (locked) { row.append(trackNote); return row; }
      down.disabled = index === p().tracks.length - 1;
      row.append(grid(
        field('Track title', string(track.title, 72, value => { updateTrack(index, 'title', value); trackTitle.textContent = value || 'Untitled'; })),
        field('Purpose', choose(keys(r.purposes), track.purpose, value => { updateTrack(index, 'purpose', value); purposeLabel.textContent = value; })),
        field('Mood', choose(keys(r.directions), track.mood, value => updateTrack(index, 'mood', value))),
        field('Producer', choose(optional(p().producers.map(id => ({ value: id, label: catalog().producers.get(id).name })), 'Unassigned'), track.producer,
          value => updateTrack(index, 'producer', value))),
        field('Featured artist', choose(optional(p().features.map(id => ({ value: id, label: state.artists[id].name })), 'Solo'),
          track.feature, value => updateTrack(index, 'feature', value))),
        field('Recording investment (credits)', number(track.investment, 12, value => {
          if (value - track.investment > Math.max(0, remaining())) { note('That recording investment exceeds the remaining budget.'); return false; }
          updateTrack(index, 'investment', value);
          return true;
        })),
        actions(up, down, handle, replace, remove)), trackNote);
      return row;
    });
    return panel(`The tracklist · ${p().tracks.length} tracks`, trackControls(),
      ...tracks.flatMap((track, index) => p().discBreak === index ? [text('h3', 'Disc 2'), track] :
        p().discBreak && index === 0 ? [text('h3', 'Disc 1'), track] : [track]));
  }

  function hypeBoard(result) {
    const project = p();
    const lead = state.artists[project.lead];
    const signed = project.features.map(id => state.artists[id]?.name).filter(Boolean);
    const reach = result.receptions[project.audience];
    const hype = r.round(.29 * lead.ratings['Commercial appeal'] + .26 * reach.satisfaction + .45 * reach.reach);
    const score = countUp('Projected hype', hype, n => `${n}/100`, shownHype ?? 0);
    shownHype = hype;
    const meter = node('span', 'album-reception-bar album-hype-bar', node('span', ''));
    meter.style.setProperty('--reception', `${hype}%`);
    meter.setAttribute('aria-hidden', 'true');
    const guestTotal = project.tracks.filter(track => track.feature).length;
    return [
      score, meter,
      text('p', `Title announcement · “${project.title}” is on the calendar. ${reach.satisfaction >= 80 ?
        'The primary audience is leaning in.' : 'The primary audience is waiting to hear more.'}`),
      text('p', `Cover reveal · ${project.cover} artwork puts ${lead.name} front and center. ${project.artwork ?
        'The release has a paid artwork upgrade.' : 'The studio kept the cover spend to the basics.'}`),
      text('p', signed.length ? `Feature announcement · ${signed.join(', ')} joined. ${guestTotal ?
        `Listeners can spot guests on ${guestTotal} track${guestTotal === 1 ? '' : 's'}.` : 'The signed guests are still unassigned.'}` :
        'Feature announcement · Solo listeners have the lead artist to themselves.'),
      text('p', `Tracklist reveal · ${project.tracks.length} tracks${project.discBreak ? ' across two discs' : ''}. ${result.sequence >= 82 ?
        'The listening session liked the pacing.' : 'The listening session flagged the pacing as an area to watch.'}`),
      text('p', `Single announcement · “${project.tracks[project.single].title}” leads the ${project.release.toLowerCase()}. ${reach.releaseMatch ? 'The rollout fits the primary audience.' : 'The rollout may reach a different crowd.'}`),
      text('small', 'Fictional pre-release buzz based on the artist’s reach and the current audience, campaign, and rollout.'),
    ];
  }

  function rollout() {
    const singleOptions = p().tracks.map((track, index) => ({ value: index, label: `${index + 1} · ${track.title}` }));
    const projected = r.projectAlbum(p(), catalog(), state.settings);
    const currentSingle = projected?.receptions[p().audience].strongest;
    const pricing = [['marketing', 'Marketing'], ['video', 'Music video'], ['artwork', 'Album artwork'], ['campaignSpend', 'Campaign funding']];
    const lead = choose(singleOptions, p().single, value => update('single', Number(value)));
    const second = choose(optional(singleOptions), p().secondSingle ?? '', value => update('secondSingle', value === '' ? null : Number(value)));
    lead.disabled = second.disabled = Boolean(state.deluxe);
    const controls = panel('Release desk',
      grid(field('Lead single', lead), field('Second single', second),
        ...[0, 1, 2].map(index => field(`Additional single ${index + 1}`, choose(optional(singleOptions),
          p().extraSingles[index] ?? '', value => {
            const next = [...p().extraSingles];
            if (value === '') next.splice(index, 1);
            else next[index] = Number(value);
            update('extraSingles', next.filter(Number.isInteger), true);
          }))),
        ...(state.deluxe ? [] : [field('Release strategy', choose(keys(r.releases), p().release, value => update('release', value))),
          field('Promotional channel', choose(keys(r.campaigns), p().campaign, value => update('campaign', value)))]),
        ...pricing.map(([key, label]) => field(`${label} (credits)`, number(p()[key], 150, cost => spend(key, cost))))),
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
    if (!state.deluxe && state.settings.events && Number.isInteger(currentSingle) && currentSingle !== p().single) {
      controls.append(fold('Fictional event · the label wants a different single',
        text('p', `“${p().tracks[currentSingle].title}” tested strongest with ${p().audience.toLowerCase()}. Switching may improve target reception and change which track represents the album commercially.`),
        actions(button('Use the Recommended Single', () => {
          if (p().secondSingle === currentSingle) p().secondSingle = null;
          p().extraSingles = p().extraSingles.filter(index => index !== currentSingle);
          update('single', currentSingle, true);
        }), button('Keep My Single', event => { event.currentTarget.closest('details').remove(); }))));
    }
    const hype = node('div', 'album-stack');
    hype.dataset.hype = 'true';
    return grid(controls, panel('Release artwork', cover(p(), state.artists[p().lead]),
      text('p', `${p().tracks.length} tracks · ${p().direction} · ${state.settings.budget} budget`),
      field('Cover palette', choose(keys(r.palettes), p().cover, value => update('cover', value, true))),
      panel('Simulated rollout reactions', hype)));
  }

  function metric(label, value) {
    return node('div', 'album-metric', text('small', label), text('strong', String(value)));
  }
  function refreshProjection() {
    const indicator = root.querySelector('.album-budget');
    if (indicator) drawLedger(indicator);
    const recording = root.querySelector('.album-session');
    if (recording) {
      const done = p().tracks.filter(track => track.title.trim() && track.producer).length;
      const target = p().tracks.length || state.settings.length;
      recording.querySelector('small').textContent = `${done} of ${target} tracks titled and assigned`;
      recording.querySelector('progress').value = done;
    }
    if (!projection?.isConnected) return;
    const draft = !p().tracks.length && p().lead && p().producers.length
      ? { ...p(), tracks: r.generatedTracks(state.settings, p()) }
      : p();
    const result = r.projectAlbum(draft, catalog(), state.settings);
    if (!result) {
      projection.replaceChildren(text('p', 'Assign signed producers to all tracks to see complete audience feedback.'));
      root.querySelectorAll('[data-track-score]').forEach(item => { item.textContent = '—'; });
      root.querySelectorAll('[data-track-note], [data-track-advice]').forEach(item => item.replaceChildren());
      return;
    }
    root.querySelector('[data-hype]')?.replaceChildren(...hypeBoard(result));
    const receptions = [p().audience, p().secondaryAudience].filter(Boolean);
    projection.replaceChildren(...(draft === p() ? [] : [text('p', 'Starter-track estimate based on your signed talent and creative brief.')]),
      node('div', 'album-metrics', ...receptions.map(audience => metric(audience, `${result.receptions[audience].satisfaction}/100`)),
      metric('Core fanbase', `${result.receptions['Core artist fanbase'].satisfaction}/100`),
      metric('Projected reach', `${result.reach}/100`), metric('Cohesion', `${result.cohesion}/100`)),
      text('p', `Sequence ${result.sequence}/100 · Artistic quality ${result.creative}/100 · Challenge execution ${result.challenge}/100`));
    const advice = root.querySelector('[data-track-advice]');
    if (advice) {
      const order = result.tracks.map((track, index) => ({ track, index })).filter(({ index }) => index >= lockedTracks());
      const weak = [...order].sort((a, b) => a.track.overall - b.track.overall)[0];
      const hit = [...order].sort((a, b) => b.track.hooks - a.track.hooks)[0];
      const earlier = new Set();
      const repeats = p().tracks.flatMap((track, index) => {
        const key = [track.purpose, track.mood, track.producer, track.feature].join('/');
        const duplicate = earlier.has(key);
        earlier.add(key);
        return duplicate && index >= lockedTracks() ? [index] : [];
      });
      const candidate = repeats.find(index => index !== p().single) ?? weak?.index;
      const shortened = copyData(p());
      if (candidate !== undefined) shortened.tracks.splice(candidate, 1);
      const savings = candidate === undefined ? 0 : r.totalCost(p(), catalog()) - r.totalCost(shortened, catalog());
      advice.replaceChildren(text('strong', 'Studio notes'),
        ...(weak ? [text('p', `Weakest editable track · ${p().tracks[weak.index].title} (${weak.track.overall}/100) · ${pretty(weak.track.weakest)} needs attention.`)] : []),
        ...(hit ? [text('p', `Potential single · ${p().tracks[hit.index].title} (${hit.track.hooks} hooks).`)] : []),
        ...(repeats.length ? [text('p', `Similar purpose, mood and credits · tracks ${repeats.slice(0, 8).map(index => index + 1).join(', ')}.`)] : []),
        ...(p().tracks.length > minimumTracks() && savings > 0 ? [text('p', `Optional cut · ${p().tracks[candidate].title} frees ${r.credits(savings)}. Talent contracts are still committed.`)] : []));
    }
    for (const score of root.querySelectorAll('[data-track-score]')) {
      const index = Number(score.dataset.trackScore);
      const item = p().tracks[index];
      const track = result.tracks[index];
      const prior = trackScores.get(item);
      trackScores.set(item, track.overall);
      score.textContent = `${track.overall}/100`;
      if (prior !== undefined && prior !== track.overall && !reducedMotion()) {
        score.animate([{ opacity: .4, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 230 });
      }
      const flags = score.closest('.album-track').querySelector('.album-track-flags');
      const roles = [...new Set([index === p().single ? 'Lead single' :
        [p().secondSingle, ...p().extraSingles].includes(index) ? 'Single' : '',
        ['Intro', 'Outro', 'Interlude', 'Bonus track'].includes(item.purpose) ? item.purpose : '',
        item.feature ? 'Feature' : '', track.overall >= 90 ? 'Breakout potential' : ''].filter(Boolean))];
      flags.replaceChildren(...roles.map(role => text('small', role)));
    }
    for (const note of root.querySelectorAll('[data-track-note]')) {
      const track = result.tracks[Number(note.dataset.trackNote)];
      note.replaceChildren(text('strong', `Strength · ${pretty(track.strongest)} / Development area · ${pretty(track.weakest)}`),
        text('p', `Audience appeal · ${track.audiences.map(([audience, score]) => `${audience} ${score}`).join(' / ')}`),
        text('p', `Hooks ${track.hooks} · Production ${track.production} · Emotion ${track.emotion} · Lyrics ${track.lyricism} · Replay ${track.replay} · Creativity ${track.creativity} · Challenge fit ${track.challengeFit}`),
        text('p', track.reasons.join(' ')));
    }
  }

  function drawLedger(indicator) {
    const values = ledger();
    const wasOpen = indicator.querySelector('details')?.open ?? false;
    const prev = shownSpent ?? values.spent;
    shownSpent = values.spent;
    const items = () => node('div', 'album-ledger', ...[
      ['Total budget', values.total], ['Spent', values.spent], ['Available', values.available],
      ['Reserved to finish', values.reserve], ['Discretionary', values.discretionary], ['Estimated at completion', values.completion],
    ].map(([label, amount]) => label === 'Spent' && prev !== amount ? countUp(label, amount, r.credits, prev) : metric(label, r.credits(amount))));
    const mobile = node('details', 'album-wallet', text('summary', `Discretionary budget · ${r.credits(values.discretionary)}`), items());
    mobile.open = wasOpen;
    indicator.replaceChildren(items(), mobile, ...(values.discretionary <= 5 ? [
      text('p', values.discretionary < 0 ? 'Over budget. Shorten the album or reduce spending before release.' :
        'Tight budget. Mandatory costs come first. Keep some credits for promotion or a deluxe.') ] : []));
  }

  function studioProgress() {
    const finished = p().tracks.filter(track => track.title.trim() && track.producer).length;
    const target = p().tracks.length || state.settings.length;
    const wave = node('div', 'album-wave', ...Array.from({ length: 18 }, (_, i) => {
      const bar = text('span', '');
      bar.style.setProperty('--wave-height', `${18 + (i * 19 % 65)}%`);
      bar.style.setProperty('--wave-delay', `${-i * 81}ms`);
      return bar;
    }));
    wave.setAttribute('aria-hidden', 'true');
    const progress = Object.assign(document.createElement('progress'), { value: finished, max: target, ariaLabel: 'Track recording setup' });
    return node('div', 'album-session', wave, node('div', '', text('strong',
      state.step === 2 ? 'Recording session' : `Studio stage ${state.step + 1} of ${stages.length}`),
    text('small', `${finished} of ${target} tracks titled and assigned`), progress));
  }

  function rivalCard(rival, step) {
    const title = node('header', '', text('small', rival.label), text('h3', rival.name), text('strong', rival.personality));
    const sharedTarget = p().audience === rival.audience;
    const leadNews = rival.lead.tier === 'Very mainstream' ? 'Superstar signing' : 'Lead signing';
    const card = node('article', 'album-rival', title, text('p', rival.philosophy),
      text('p', `Opening budget · ${r.credits(budget())} · Target · ${rival.audience}`),
      text('p', `Strength · ${pretty(rival.strength)}`),
      ...(step >= 1 ? [text('p', `${leadNews} · ${rival.lead.name}`)] : []),
      ...(step >= 2 ? [text('p', `Production desk · ${rival.producers[0]} joined. ${rival.features.length ?
        `${rival.features.length} guest signing${rival.features.length === 1 ? '' : 's'} reported.` : 'No guest signings reported.'}`)] : []),
      ...(step >= 3 ? [cover(rival, rival.lead), text('p', `${rival.tracks} tracks · ${rival.direction}`),
        text('p', `Production · ${rival.producers.join(', ')} · Guests · ${rival.features.join(', ') || 'Solo album'}`),
        text('p', `${rival.strategy} · ${r.credits(rival.promotion)} for promotion`),
        node('div', 'album-metrics', metric('Projected hype', rival.hype), metric('Projected reach', rival.reach)),
        text('p', `Potential weakness · ${rival.weakness}`)] : []),
      ...(sharedTarget && step >= 0 ? [text('p', 'This rival is aiming for the same audience. You can keep the brief or differentiate your sound or rollout.')] : []));
    card.style.setProperty('--rival-accent', r.palettes[rival.palette][1]);
    return card;
  }

  function publicRivals(step) {
    const rivals = state.deluxe ? [] : state.rivals ?? [];
    if (!rivals.length) return '';
    const cards = node('div', 'album-market-grid', ...rivals.map(rival => rivalCard(rival, step)));
    if (step === 3) return panel('Release-week rival preview', cards);
    const wire = fold('Industry wire · Simulated rival news', text('p', step === 2 ? 'Production teams are taking shape.' :
        step === 1 ? 'Lead artist signings are public.' : 'Rival executives have announced their ambitions.'), cards);
    wire.open = step === 1 || step === 2;
    return wire;
  }

  function renderRivalIntro() {
    show([openTitle('Meet the Rival Executives', 'The contenders are working from the same starting budget and release brief.'),
      node('div', 'album-market-grid', ...state.rivals.map(rival => rivalCard(rival, -1))),
      actions(button('Enter Studio', () => { state.phase = 'studio'; save(); render(true); }, 'album-primary'),
        button('Save & Return Home', goHome))], true);
  }

  function renderStudio(scroll = false) {
    const spending = node('div', 'album-budget');
    status = node('p', 'album-status');
    status.setAttribute('role', 'alert');
    projection = node('div', 'album-projection');
    const content = [vision, talent, tracklist, rollout][state.step]();
    const next = state.step === 3 ? button('Prepare Release', () => {
      if (!(state.deluxe ? [2, 3] : [0, 1, 2, 3]).every(ready)) return;
      state.phase = 'release';
      save();
      render(true);
    }, 'album-primary') : button(`Continue to ${stages[state.step + 1]}`, () => navStep(state.step + 1), 'album-primary');
    const motion = field('Reduce animation', check(read(motionKey, false), active => {
      write(motionKey, active);
      root.classList.toggle('album-skip-motion', active);
    }));
    const audioToggle = field('Studio sounds', check(read(audioKey, false), active => write(audioKey, active)));
    const nextActions = actions(...(state.step > (state.deluxe ? 2 : 0) ? [button('Back', () => navStep(state.step - 1))] : []),
      next, button('Save & Return Home', goHome));
    const header = openTitle(state.deluxe ? `Deluxe · ${stages[state.step]}` : stages[state.step],
      `${state.settings.challenge} · ${state.settings.players[state.turn]}`);
    header.classList.add('album-studio-hero');
    header.append(studioProgress());
    if (scroll && !reducedMotion()) content.classList.add('album-reveal-in');
    show([header,
      spending, sessionNav(), status, publicRivals(state.step), content, panel('Simulated audience projection', projection), nextActions, actions(motion, audioToggle)], scroll);
    refreshProjection();
  }

  function renderRelease() {
    const project = p();
    const entries = catalog();
    const lead = entries.artists.get(project.lead);
    const producer = entries.producers.get(project.executive);
    const position = state.turn + 1;
    const final = state.deluxe || position === state.settings.players.length;
    const error = node('p', 'album-status');
    error.setAttribute('role', 'alert');
    const release = button(state.deluxe ? 'Release Deluxe Edition' : final ? 'Drop the Albums' : 'Lock Album & Pass Device', async () => {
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
        text('p', `Total production budget used · ${r.credits(r.totalCost(project, entries))}`),
        text('p', `Lead single · ${project.tracks[project.single].title}`),
        text('p', `Primary audience · ${project.audience}`), error,
        actions(release, button('Back to Rollout', () => { state.phase = 'studio'; save(); render(true); }),
          button('Save & Return Home', goHome))))], true);
  }

  async function submitRelease(control, error, finalVotes = false) {
    if (control.disabled) return;
    if (finalVotes && !state.economy && state.result?.votePending) {
      const standings = state.result.albums.map((_, index) => ({ index, score: state.votes.filter(vote => vote === index).length }))
        .sort((a, b) => b.score - a.score);
      state.result = { ...state.result, standings, leaders: standings.filter(item => item.score === standings[0].score).map(item => item.index),
        votePending: false };
      state.phase = 'results';
      save();
      render(true);
      return;
    }
    control.disabled = true;
    const active = epoch;
    error.textContent = 'Preparing the simulated release…';
    try {
      const result = state.deluxe ? await request('/api/album/deluxe', { settings: state.deluxe.settings,
        original: state.deluxe.original, project: p(), seed: state.deluxe.seed, index: state.deluxe.index }) :
        await request('/api/album/release', { settings: state.settings, projects: state.projects, seed: state.seed,
          ...(finalVotes ? { votes: state.votes } : {}) });
      if (active !== epoch) return;
      state.result = result;
      if (finalVotes) {
        state.phase = state.skipBroadcast ? 'results' : 'finale';
        state.awardIndex = 0;
      } else {
        state.phase = 'timeline';
        state.releaseDay = 0;
      }
      save();
      render(true);
    } catch (failure) { error.textContent = failure.message; control.disabled = false; }
  }

  const reducedMotion = () => read(motionKey, false) || matchMedia('(prefers-reduced-motion: reduce)').matches;

  function countUp(label, value, format = n => n.toLocaleString(), from = 0) {
    const box = metric(label, format(value));
    if (reducedMotion() || typeof value !== 'number') return box;
    const target = box.querySelector('strong');
    target.setAttribute('aria-label', format(value));
    const start = performance.now();
    function frame(now) {
      if (!box.isConnected) return;
      if (reducedMotion()) { target.textContent = format(value); return; }
      const run = Math.min(1, (now - start) / 640);
      target.textContent = format(Math.round(from + (value - from) * (1 - (1 - run) ** 3)));
      if (run < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    return box;
  }

  function showNextAfterTimeline(skip = false) {
    state.skipBroadcast = skip;
    state.phase = state.result.votePending ? 'vote' : skip || state.result.deluxe ? 'results' : 'finale';
    state.awardIndex = 0;
    save();
    render(true);
  }

  function receptionBoard(album, animated = true) {
    const { project, receptions, surprise } = album;
    const groups = [...new Set([project.audience, project.secondaryAudience, 'Core artist fanbase', 'Mainstream listeners', surprise].filter(Boolean))];
    return node('div', 'album-reception', ...groups.map((name, i) => {
      const data = receptions[name];
      const context = name === project.audience ? 'Primary audience' : name === project.secondaryAudience ? 'Secondary audience' :
        name === surprise ? 'Unexpected audience' : 'Listener group';
      const line = node('div', animated ? 'album-reception-line album-reveal-in' : 'album-reception-line',
        text('small', context), text('strong', name), text('b', `${data.satisfaction}/100`));
      line.style.setProperty('--reveal-delay', `${i * 70}ms`);
      const bar = node('span', 'album-reception-bar', node('span', ''));
      bar.style.setProperty('--reception', `${data.satisfaction}%`);
      bar.setAttribute('aria-hidden', 'true');
      const reason = name === 'Core artist fanbase' && data.satisfaction < 72 ? 'The core audience was cooler on this direction.' :
        name === surprise && data.satisfaction > receptions[project.audience].satisfaction ? 'This group responded more strongly than the primary audience.' :
          `This group values ${r.audiences[name][0].join(', ')}.`;
      line.append(bar, text('p', `${reason} “${project.tracks[data.strongest].title}” drew its strongest response.`),
        text('small', `Reach ${data.reach}/100 · Retention ${data.retention}/100`));
      return line;
    }));
  }

  function pressReview(album) {
    const { project, tracks } = album;
    const production = broadcast.standout(album, 'production');
    const feature = broadcast.standout(album, 'overall', project.tracks.flatMap((track, i) => track.feature ? [i] : []));
    const detail = [
      ['Standout', project.tracks[album.best].title, `${tracks[album.best].overall}/100`],
      ['Needed another session', project.tracks[album.weakest].title, `${tracks[album.weakest].overall}/100 · ${tracks[album.weakest].weakest}`],
      ['Production spotlight', project.tracks[production].title, album.credits?.[production]?.producer ?? album.executive],
      ...(feature === undefined ? [] : [['Best feature', project.tracks[feature].title, album.credits?.[feature]?.feature ?? 'Guest performance']]),
      ['Creative decision', album.sequence >= 86 ? 'Sequencing across the album' :
        project.tracks[album.receptions[project.audience].strongest].title,
        album.sequence >= 86 ? `${album.sequence}/100 sequencing` : 'Strongest track with the target audience'],
    ];
    const headline = album.critic >= 90 ? 'An editor’s pick' : album.fan - album.critic >= 8 ? 'The listeners heard something the critics missed' :
      album.reach < 60 && album.critic >= 82 ? 'Quiet release, strong record' :
        album.critic < 76 ? 'The idea needed another pass' : 'The sound behind the scores';
    return node('article', 'album-press', text('p', 'AUX PRESS / SIMULATED REVIEW'), text('h2', headline),
      node('div', 'album-metrics', countUp('Critics', album.critic, n => `${n}/100`), countUp('Fans', album.fan, n => `${n}/100`)),
      text('p', `Strongest in ${album.strengths.join(' and ')}. The review found the most room for improvement in ${album.weakness}.`),
      node('dl', 'album-press-notes', ...detail.map(([label, value, description]) =>
        node('div', '', text('dt', label), text('dd', value), text('small', description)))));
  }

  function executiveName(album) {
    return album.identity ? `${album.identity.name} · ${album.identity.label}` : album.player;
  }

  function releaseField(result, day) {
    if (result.albums.length < 2) return '';
    return panel('Release-week competition', node('div', 'album-versus-grid', ...result.albums.map(album => {
      const strongest = broadcast.standout(album, 'replay');
      const target = album.receptions[album.project.audience];
      const update = [
        () => text('p', `${album.project.audience} · “${album.project.tracks[target.strongest].title}” landed first with this group.`),
        () => node('div', '', countUp('Simulated opening streams', Math.round(album.streams * (.18 + album.reach / 1000) / 1000) * 1000),
          text('p', `Breakout watch · ${album.project.tracks[strongest].title}`)),
        () => node('div', '', countUp('Critic score', album.critic, n => `${n}/100`),
          text('p', `${album.project.audience} · ${album.target}/100 target satisfaction · Strength · ${album.strengths[0]}`)),
        () => countUp('Projected first-week sales', Math.round(album.sales * .9)),
        () => node('div', 'album-metrics', countUp('Chart debut', album.chart, n => `#${n}`, 100),
          countUp('Final sales', album.sales), countUp('Target satisfaction', album.target, n => `${n}/100`)),
      ][day]();
      return node('article', 'album-rival', cover(album.project, album.lead), text('strong', executiveName(album)), update);
    })));
  }

  function debate(albums, own, day) {
    const rival = albums.filter(album => album !== own).sort((a, b) => b.overall - a.overall)[0];
    if (!rival) return '';
    const ownTitle = own.project.title;
    const rivalTitle = rival.project.title;
    const rivalry = day === 0 ? (own.project.audience === rival.project.audience ?
      `“${ownTitle}” and “${rivalTitle}” both want ${own.project.audience.toLowerCase()}. This should be interesting.` :
      `“${ownTitle}” is aimed at ${own.project.audience.toLowerCase()}. “${rivalTitle}” is working a different crowd.`) :
      day === 1 ? `“${own.project.tracks[broadcast.standout(own, 'replay')].title}” against “${rival.project.tracks[broadcast.standout(rival, 'replay')].title}” is the replay matchup I’m watching.` :
      day === 2 ? (Math.sign(own.critic - rival.critic) * Math.sign(own.receptions['Mainstream listeners'].satisfaction -
        rival.receptions['Mainstream listeners'].satisfaction) < 0 ?
        'Critics and mainstream listeners are backing different records here.' :
        `“${ownTitle}” scored ${own.critic} with critics and “${rivalTitle}” scored ${rival.critic}. ${Math.abs(own.critic - rival.critic) <= 3 ? 'That’s close.' : 'The reviews are starting to separate them.'}`) :
      day === 3 ? `Projected sales check. “${ownTitle}” at ${Math.round(own.sales * .9).toLocaleString()}, “${rivalTitle}” at ${Math.round(rival.sales * .9).toLocaleString()} simulated units.` :
        `“${ownTitle}” debuts at #${own.chart} and “${rivalTitle}” at #${rival.chart}. Chart position is one piece of this matchup.`;
    return node('article', 'album-post', node('header', '', text('strong', '@releaseweekroom'), text('small', 'Fictional debate')), text('p', rivalry));
  }

  function verdict(entry, own, rival) {
    const measure = (label, left, right) => node('div', 'album-metric', text('small', label), text('strong', `${left} / ${right}`));
    const keys = { challenge: 'challenge execution', audience: 'target reception', creative: 'creative quality', tracks: 'track execution' };
    const edges = Object.entries(own.scoreBreakdown ?? {}).map(([key, ownScore]) => ({
      key, margin: ownScore - (rival.scoreBreakdown?.[key] ?? ownScore),
    })).sort((a, b) => b.margin - a.margin);
    const gap = edges.reduce((best, edge) => !best || Math.abs(edge.margin) > Math.abs(best.margin) ? edge : best, null);
    const weakness = edges.at(-1);
    const weaker = own.project.tracks[own.weakest];
    const opener = `“${own.project.tracks[own.best].title}” stood out for your album at ${own.tracks[own.best].overall}/100. “${rival.project.tracks[rival.best].title}” led theirs at ${rival.tracks[rival.best].overall}/100.`;
    const advice = weakness?.margin < 0 ? {
      challenge: `Rework “${weaker.title}” around the challenge’s highest priority.`,
      audience: `Test a different single with ${own.project.audience.toLowerCase()} before release.`,
      creative: `Revisit the direction or producer assignment on “${weaker.title}.”`,
      tracks: `Replace or reinvest in “${weaker.title}” to improve track execution.`,
    }[weakness.key] : `For the next release, revisit “${weaker.title},” your lowest-scoring track.`;
    return panel('What decided the matchup', text('p', `${own.project.title} / ${rival.project.title}`),
      ...(entry.settings.voting ? [text('p', 'Shared-device ballots determined the winner. These scores explain how the projects differed.')] : []),
      node('div', 'album-metrics', measure('Target reception', own.target, rival.target),
        measure('Production', own.dimensions.production, rival.dimensions.production),
        measure('Challenge execution', own.challenge, rival.challenge), measure('Sequencing', own.sequence, rival.sequence),
        ...(own.value != null && rival.value != null ? [measure('Budget value index', own.value, rival.value)] : [])),
      ...(gap && gap.margin ? [text('p', `Largest weighted scoring difference · ${keys[gap.key]} gave ${gap.margin > 0 ?
        own.project.title : rival.project.title} a ${Math.abs(gap.margin).toFixed(1)}-point edge before rounding.`)] : []),
      text('p', opener), text('p', advice));
  }

  function renderTimeline() {
    const index = state.releaseDay ?? 0;
    const album = state.result.albums[state.deluxe ? 0 : state.turn];
    const { project } = album;
    const progress = node('ol', 'album-timeline', ...broadcast.days.map((day, i) => {
      const item = text('li', day);
      if (i === index) item.setAttribute('aria-current', 'step');
      if (i < index) item.className = 'album-day-past';
      return item;
    }));
    const week = broadcast.weeklyBenchmark(album);
    const early = Math.round(album.streams * (.18 + album.reach / 1000) / 1000) * 1000;
    const momentum = [...album.tracks.keys()].sort((a, b) => album.tracks[b].replay - album.tracks[a].replay).slice(0, 3);
    const postings = panel('Simulated social feed', ...broadcast.posts(album, index).map(([user, group, post]) =>
      node('article', 'album-post', node('header', '', text('strong', user), text('small', group)), text('p', post))));
    postings.append(debate(state.result.albums, album, index));
    const competition = state.result.albums.filter(item => item !== album).map(peer =>
      text('li', `${peer.project.title} · ${peer.lead.name} · ${peer.project.release}`));
    const pages = [
      () => grid(cover(project, album.lead, 'album-release-cover album-out-cover'),
        panel(project.title, text('strong', album.lead.name), text('p', `Executive producer · ${album.executive}`),
          text('p', `Features · ${album.features.join(', ') || 'Solo album'}`), text('p', `Lead single · ${project.tracks[project.single].title}`))),
      () => panel('Early listening activity', countUp('Simulated Day 1 streams', early),
        ...momentum.map(i => node('div', 'album-momentum', text('strong', project.tracks[i].title),
          text('small', i === project.single ? 'Lead single' : i === momentum[0] ? 'Breakout watch' : 'Replay momentum'),
          Object.assign(document.createElement('progress'), { value: album.tracks[i].replay, max: 100, ariaLabel: `${project.tracks[i].title} replay momentum` })))),
      () => grid(pressReview(album), panel('Audience reactions', ...[project.audience, project.secondaryAudience].filter(Boolean)
        .map(name => text('p', `${name} · “${project.tracks[album.receptions[name].strongest].title}” is their standout.`)))),
      () => panel('Forecast desk', countUp('Simulated sales projection', Math.round(album.sales * .9)),
        text('p', 'The final sales and chart debut arrive on Day 7.'),
        ...(competition.length ? [text('h3', 'Competing releases'), node('ul', '', ...competition)] : [])),
      () => grid(panel('Fictional first-week performance', node('div', 'album-metrics',
        countUp('Streams', album.streams), countUp('Sales', album.sales), countUp('Chart debut', album.chart, n => `#${n}`, Math.max(100, album.chart))),
        ...(week ? [text('strong', week.verdict), text('p', `Lead benchmark · ${week.expected.toLocaleString()} simulated units, based on commercial appeal.`)] : []),
        ...(state.result.votePending ? [text('p', 'Audience results are in. Shared-device ballots decide the Showdown.')] : [])),
        panel('Simulated audience reception', receptionBoard(album))),
    ];
    const hero = openTitle(index === 0 ? 'Album Out Now' : broadcast.days[index], project.title, 'PASS THE AUX / SIMULATED RELEASE');
    hero.classList.add('album-air');
    show([hero, progress, pages[index](), releaseField(state.result, index), postings,
      actions(button(index === 4 ? state.result.deluxe ? 'View Deluxe Results' : state.result.votePending ? 'Open Voting' : 'Enter the Showdown' :
        `Advance to ${broadcast.days[index + 1]}`, () => {
        if (index === 4) { showNextAfterTimeline(); return; }
        state.releaseDay = index + 1;
        save();
        renderTimeline();
      }, 'album-primary'), button('Reveal All', () => showNextAfterTimeline(true)), button('Save & Return Home', goHome))], true);
  }

  function renderFinale() {
    const { albums, awards, leaders } = state.result;
    const revealed = state.awardIndex ?? 0;
    const complete = revealed > awards.length;
    const winners = leaders.map(i => albums[i].project.title).join(' / ');
    const hero = openTitle(complete ? (leaders.length > 1 ? 'Shared Victory' : 'And the Winner Is…') : 'Album Showdown',
      complete ? winners : revealed ? `${revealed} of ${awards.length} awards revealed` : 'The competing albums are on the floor.',
      'PASS THE AUX / AWARDS NIGHT');
    hero.classList.add('album-air');
    if (complete) hero.classList.add('album-winner');
    const podium = node('div', 'album-versus-grid', ...albums.map((album, i) =>
      node('article', complete && leaders.includes(i) ? 'album-winner-card' : '',
        cover(album.project, album.lead), text('p', album.lead.name), text('strong', executiveName(album)),
        ...(complete ? [countUp('Final album rating', album.overall, n => `${n}/100`)] : []))));
    const categories = node('ol', 'album-awards-list', ...awards.slice(0, revealed).map(award => node('li', 'album-reveal-in',
      text('strong', award.category), text('span', `${award.winners.map(i => albums[i].project.title).join(' / ')} · ${award.score}/100`))));
    const place = state.result.standings[0];
    const runnerUp = state.result.standings[1];
    const winner = albums[place.index];
    const explanation = !complete ? '' : state.settings.voting ?
      (leaders.length > 1 ? `The leading albums tied with ${place.score} votes each.` : `Players gave ${winner.project.title} ${place.score} votes.`) :
      (leaders.length > 1 ? `The winning albums tied on overall and challenge scores at ${place.score} and ${winner.challenge}.` :
        place.score === runnerUp.score ? `Challenge execution broke the overall tie at ${winner.challenge} versus ${albums[runnerUp.index].challenge}.` :
          `${winner.project.title} led the overall score ${place.score}–${runnerUp.score}, with ${winner.challenge} challenge execution and ${winner.target} target reception.`);
    const finish = () => { state.phase = 'results'; save(); render(true); };
    const board = node('div', 'album-metrics', ...albums.map((album, i) => metric(album.project.title,
      `${awards.slice(0, revealed).filter(award => award.winners.includes(i)).length} revealed awards`)));
    show([hero, podium, board, ...(revealed ? [panel('Category winners', categories)] : []), explanation ? text('p', explanation) : '',
      actions(button(complete ? 'View Retrospective' : revealed === awards.length ? 'Announce Winner' : 'Reveal Next Award', () => {
        if (complete) { finish(); return; }
        state.awardIndex = revealed + 1;
        if (state.awardIndex > awards.length) sound('winner');
        save();
        renderFinale();
      }, 'album-primary'), ...(complete ? [] : [button('Reveal All Results', finish)]), button('Save & Return Home', goHome))], true);
  }

  function trackSummary(album) {
    const { project } = album;
    const rows = project.tracks.map((track, index) => node('li', '', node('span', '', text('strong', track.title),
      text('small', `${track.purpose} · ${track.mood}${project.single === index ? ' · Lead single' :
        [project.secondSingle, ...(project.extraSingles ?? [])].includes(index) ? ' · Single' : ''}`)),
      text('b', `${album.tracks[index].overall}/100`)));
    const split = project.discBreak;
    if (!split) return node('ol', 'album-release-tracks', ...rows);
    const second = node('ol', 'album-release-tracks', ...rows.slice(split));
    second.start = split + 1;
    return node('div', 'album-stack', text('h3', 'Disc 1'), node('ol', 'album-release-tracks', ...rows.slice(0, split)),
      text('h3', 'Disc 2'), second);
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
      const project = copyData(entry.result.albums[selected].project);
      project.extraSingles ??= [];
      project.discBreak ??= null;
      project.producerContracts ??= {};
      project.featureContracts ??= {};
      if (entry.result.economy !== 'credits') {
        for (const key of ['marketing', 'video', 'artwork', 'campaignSpend']) project[key] = Math.round(project[key] / 30);
        project.tracks.forEach(track => { track.investment = Math.min(12, Math.round(track.investment / 12)); });
        project.producerContracts = Object.fromEntries(project.producers.map(id => [id, 'Executive']));
        project.featureContracts = Object.fromEntries(project.features.map(id => [id, 'Three-song bundle']));
      }
      state = { id: sessionId(), settings, seed: studio.seed, rivals: studio.rivals, producers: studio.producers, minLead: studio.minLead, economy: 'credits', artists: copyData(entry.artists),
        projects: [project], phase: 'studio', turn: 0, step: 2, votes: [] };
      resetTalent();
      save();
      render(true);
    } catch (failure) { note(failure.message); }
  }

  async function startDeluxe(entry, index) {
    const before = entry.result.albums[index];
    const original = copyData(before.project);
    const next = copyData(original);
    next.title = `${original.title.slice(0, 62)} (Deluxe)`;
    const originalSettings = copyData(entry.settings);
    const settings = { ...originalSettings, players: [before.player], cpus: 1, voting: false };
    const active = ++epoch;
    try {
      const studio = await request('/api/album/setup', settings);
      if (active !== epoch) return;
      const availableCatalog = { artists: new Map(Object.entries(entry.artists)),
        producers: new Map(studio.producers.map(producer => [producer.id, producer])) };
      const tracks = next.tracks;
      let extended;
      for (let i = 0; i < 3; i++) {
        let producer = next.producers.find(id => tracks.filter(track => track.producer === id).length <
          r.producerPlans[r.producerPlan(next, id)]);
        if (!producer) {
          const extraCost = id => {
            const contract = availableCatalog.producers.get(id);
            return r.producerCost(contract) - r.producerCost(contract, r.producerPlan(next, id));
          };
          producer = [...next.producers].sort((a, b) => extraCost(a) - extraCost(b))[0];
          next.producerContracts ??= {};
          next.producerContracts[producer] = 'Executive';
          extended = availableCatalog.producers.get(producer).name;
        }
        tracks.push({ title: `Bonus Session ${i + 1}`, purpose: 'Bonus track', mood: next.secondaryDirection || next.direction,
          producer, feature: '', investment: 0 });
      }
      if (tracks.length >= 23 && !next.discBreak) next.discBreak = Math.floor(tracks.length / 2);
      if (r.totalCost(next, availableCatalog) > r.budgetFor(settings.budget)) {
        note('The original release left too few credits to record and finish three deluxe tracks.');
        return;
      }
      const saved = saveRelease(entry, index);
      if (saved.startsWith('Local storage')) { note(saved + ' Free up space before starting a deluxe.'); return; }
      state = { id: sessionId(), settings, seed: entry.seed, producers: studio.producers, minLead: studio.minLead,
        economy: 'credits', artists: copyData(entry.artists), projects: [next], phase: 'studio', turn: 0, step: 2, votes: [],
        deluxe: { original, index, seed: entry.seed, settings: originalSettings } };
      resetTalent();
      save();
      render(true);
      if (extended) note(`${extended}’s agreement was extended to cover the bonus tracks. The additional cost is included in your budget.`);
    } catch (error) { note(error.message); }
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
    const primaryHuman = result.albums.find(item => !item.cpu);
    const champion = result.albums[result.leaders[0]];
    const opponent = !champion ? null : leader ? result.albums[result.standings.find(place => place.index !== selected)?.index] :
      album.cpu ? primaryHuman : champion;
    const humanDefeat = champion?.cpu && primaryHuman && !result.leaders.some(index => !result.albums[index].cpu);
    const headline = humanDefeat ? primaryHuman.overall >= 88 ? 'A Great Album Wasn’t Enough' : 'Your Rival Takes the Crown' :
      result.deluxe ? album.title : result.leaders.length > 1 ? 'A Shared Victory' : 'A New Champion';
    const winners = result.leaders.map(index => result.albums[index].project.title).join(' / ');
    status = text('p', '');
    status.setAttribute('role', 'status');
    const podium = result.deluxe ? panel('Deluxe versus original',
      text('p', `${result.deluxe.original} · ${result.deluxe.added} bonus tracks · ${r.credits(result.deluxe.spent)} added`),
      node('div', 'album-metrics', ...Object.entries(result.deluxe.deltas).map(([key, value]) =>
        metric(pretty(key), `${value > 0 ? '+' : ''}${value.toLocaleString()}`))),
      text('p', result.deluxe.deltas.target > 0 && result.deluxe.deltas.cohesion >= 0 ? 'The bonus material grew the target audience without weakening cohesion.' :
        result.deluxe.deltas.cohesion < 0 ? 'The bonus material weakened cohesion. Compare the extra reach with the cost of a longer record.' :
          'The new edition held its focus. Compare its reach and challenge score with the original.')) :
    panel('Album Showdown standings', node('ol', 'album-standings', ...result.standings.map(({ index, score }) => {
      const peer = result.albums[index];
      const control = button(`${peer.project.title} · ${executiveName(peer)} · ${score}${entry.settings.voting ? ' votes' : '/100'}`,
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
        text('p', track.reasons.join(' ')), ...(album.credits?.[index] ? [text('p',
          `Produced by ${album.credits[index].producer}${album.credits[index].feature ? ` · Featuring ${album.credits[index].feature}` : ''}`)] : []),
        text('p', `Audience fit · ${track.audiences.map(([audience, value]) => `${audience} ${value}`).join(' / ')}`))));
    const audiencePanel = fold('Simulated audience reception', receptionBoard(album),
      node('div', 'album-metrics', metric('Retention', `${album.retention}/100`), metric('Audience expansion', `${album.expansion}/100`)));
    const share = fold('Shareable graphics', actions(button('Download Album Cover', async () => {
      try { await downloadGraphic(album, true); } catch (error) { note(error.message); }
    }), button('Download Review Graphic', async () => {
      try { await downloadGraphic(album, false); } catch (error) { note(error.message); }
    })));
    const human = !album.cpu;
    const tools = actions(...(human ? [button('Save Album Locally', () => note(saveRelease(entry, selected)), 'album-primary'),
      ...(!result.deluxe ? [button('Remix This Album', () => restart(entry, true, selected)),
        ...(result.economy === 'credits' ? [button('Build Deluxe Edition', () => startDeluxe(entry, selected))] : [])] : [])] : []),
    button('Replay Challenge', () => restart(entry, false)), button('Create Another Album', () => { setupDefaults = undefined; renderSetup(); }),
    ...(archived ? [button('Back to Studio Setup', renderSetup)] : []), button('Return Home', goHome));
    const victory = champion ? node('section', 'album-champion album-reveal-in',
      cover(champion.project, champion.lead), node('div', 'album-stack', text('small', result.leaders.length > 1 ? 'SHOWDOWN CO-WINNER' : 'SHOWDOWN WINNER'),
        text('h2', winners), text('p', `${champion.lead.name} · ${executiveName(champion)}`),
        countUp('Winning album rating', champion.overall, n => `${n}/100`), text('p', broadcast.grade(champion.overall)),
        text('p', entry.settings.voting ? 'The shared-device ballot decided the title.' :
          `${champion.challenge}/100 challenge execution · ${champion.target}/100 target reception · ${champion.dimensions.production}/100 production`),
        ...(humanDefeat ? [text('p', `Your album “${primaryHuman.project.title}” scored ${primaryHuman.overall}/100. ${champion.project.title} finished at ${champion.overall}/100.`)] : []))) : '';
    show([openTitle(headline, result.deluxe ? `${project.title} · Deluxe release` : winners, 'PASS THE AUX / ALBUM RELEASE'), victory,
      node('div', 'album-retro', cover(project, album.lead, 'album-release-cover'), panel(project.title,
        text('p', `${album.lead.name} · ${executiveName(album)}`),
        node('div', 'album-metrics', countUp('Overall', album.overall), countUp('Critics', album.critic),
          countUp('Fans', album.fan), countUp('Commercial', album.reach)),
        text('p', broadcast.grade(album.overall)), text('p', `Standout track · ${project.tracks[album.best].title}`), status, tools)),
      fold('Aux Press review', pressReview(album), text('p', move),
        ...(album.bestValue ? [text('p', `Best value acquisition · ${album.bestValue.name} (${price(album.bestValue.cost, entry)}).`)] : [])),
      fold('Release credits and strategy', text('p', `Executive producer · ${album.executive}`),
        text('p', `Production team · ${album.producers.join(', ')}`), text('p', `Features · ${album.features.join(', ') || 'Solo album'}`),
        text('p', `Creative direction · ${[project.direction, project.secondaryDirection].filter(Boolean).join(' / ')}`),
        text('p', `Audience strategy · ${[project.audience, project.secondaryAudience, project.expansion].filter(Boolean).join(' / ')}`),
        text('p', `Rollout · ${project.release} / ${project.campaign}`),
        text('p', `Creative quality ${album.creative}/100 · Challenge execution ${album.challenge}/100`)),
      audiencePanel,
      fold('Fictional first-week performance', node('div', 'album-metrics',
        metric('Streams', album.streams.toLocaleString()), metric('Sales', album.sales.toLocaleString()), metric('Chart', `#${album.chart}`))),
      fold('Budget breakdown', text('strong', price(spent, entry)), node('div', 'album-expenses',
        ...Object.entries(album.spending).map(([label, value]) => node('div', '', text('span', label),
          Object.assign(document.createElement('progress'), { max: Math.max(1, spent), value, ariaLabel: label }),
          text('b', price(value, entry)))))),
      ...(opponent ? [verdict(entry, album.cpu ? primaryHuman : album, album.cpu ? album : opponent)] : []),
      podium, trackPanel, share], true);
  }

  function render(scroll = false) {
    if (state.phase === 'rival-intro') renderRivalIntro();
    else if (state.phase === 'studio') renderStudio(scroll);
    else if (state.phase === 'release') renderRelease();
    else if (state.phase === 'handoff') show([openTitle('Pass the device', `It’s ${state.settings.players[state.turn]}’s turn in the studio.`),
      button('Enter Studio', () => { state.phase = 'studio'; save(); render(true); }, 'album-primary'),
      button('Save & Return Home', goHome)], true);
    else if (state.phase === 'timeline') renderTimeline();
    else if (state.phase === 'finale') renderFinale();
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
