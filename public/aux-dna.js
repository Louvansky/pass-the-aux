'use strict';

(() => {
  const input = AuxDNAInput;
  const root = document.querySelector('#aux-dna');
  const dashboard = document.querySelector('.dashboard');
  const nav = document.querySelector('#dna-nav');
  const storage = 'pass-the-aux.dna.profiles.v1';
  const titles = { artist: 'Artists', song: 'Songs', album: 'Albums' };
  const labels = ['Your Rotation', 'The Plot Twist', 'Your Musical Identity', 'Your Musical Fingerprint',
    'The Taste Rating', 'Aux Night Awards'];
  const motionKey = 'pass-the-aux.dna.skip-reveal';
  function skipReveal() {
    try { return localStorage.getItem(motionKey) === 'true'; } catch { return false; }
  }
  let saved = [];
  let genres;
  let scene = 0;
  let audition;
  const listening = { listening: new Map() };

  const text = (tag, value) => textElement(tag, value);
  const node = (tag, cls, ...entries) => {
    const out = document.createElement(tag);
    out.className = cls;
    out.append(...entries);
    return out;
  };
  const action = (label, click, cls = '') => {
    const out = gameButton(label, click);
    out.className = cls;
    return out;
  };
  const actions = (...elements) => node('div', 'dna-actions', ...elements);
  const field = (label, out) => node('label', 'dna-field', text('span', label), out);
  const panel = (heading, ...elements) => node('section', 'dna-panel', text('h2', heading), ...elements);
  const fold = (heading, ...elements) => node('details', 'dna-panel dna-fold', text('summary', heading), ...elements);
  const grid = (...elements) => node('div', 'dna-grid', ...elements);
  const list = values => values.length ? node('ul', 'dna-list', ...values.map(value => text('li', value))) : text('p', 'No entries available.');
  const number = (value, digits = 0) => value?.toLocaleString(undefined, { maximumFractionDigits: digits });
  const select = (choices, value) => {
    const out = document.createElement('select');
    for (const choice of choices) out.append(new Option(choice.label ?? choice, choice.value ?? choice));
    out.value = value;
    return out;
  };
  const edit = (value = '', max = 120, type = 'text') => {
    const out = document.createElement('input');
    out.type = type;
    out.maxLength = max;
    out.value = value;
    return out;
  };
  const checkbox = enabled => Object.assign(document.createElement('input'), { type: 'checkbox', checked: enabled });
  const alertBox = () => {
    const out = text('p', '');
    out.className = 'dna-alert';
    out.setAttribute('role', 'status');
    return out;
  };
  function title(heading, detail, kicker = 'PASS THE AUX / AUX DNA') {
    const h = text('h1', heading);
    h.tabIndex = -1;
    return node('header', 'dna-hero', node('div', 'dna-spectrum', ...Array.from({ length: 14 }, (_, i) => {
      const bar = text('i', '');
      bar.style.setProperty('--bar', (22 + (i * 29 % 68)) + '%');
      bar.style.setProperty('--delay', (-i * 71) + 'ms');
      return bar;
    })), node('div', 'dna-hero-text', text('small', kicker), h, text('p', detail)));
  }
  function show(...parts) {
    const existing = root.querySelector('h1');
    audition?.stop();
    audition = undefined;
    root.classList.toggle('dna-quiet', skipReveal());
    root.replaceChildren(...parts);
    root.querySelector('.dna-spectrum')?.setAttribute('aria-hidden', 'true');
    const heading = root.querySelector('h1');
    if (heading && heading !== existing) {
      window.scrollTo(0, 0);
      heading.focus({ preventScroll: true });
    }
    scene++;
  }
  function leave() {
    audition?.stop();
    audition = undefined;
    root.hidden = true;
    root.replaceChildren();
    nav.removeAttribute('aria-current');
    dashboard.hidden = false;
    document.body.classList.remove('dna-open');
    scene++;
  }
  function blank(source = input.sources[0]) {
    return { nickname: '', source, period: '', genres: [], rows: [], ranked: true, roast: false };
  }
  function normalized(profile) {
    const clean = row => Object.fromEntries(Object.entries({
      kind: row.kind, title: row.title?.trim(), artist: row.artist?.trim() || undefined,
      plays: row.plays, minutes: row.minutes, id: row.id, rank: row.rank, recap: row.recap,
    }).filter(([, value]) => value !== undefined));
    return { nickname: 'Listener', source: profile.source, ...(profile.period ? { period: profile.period.trim() } : {}),
      ranked: profile.ranked, roast: profile.roast, genres: profile.genres,
      ...(profile.minutes !== undefined ? { minutes: profile.minutes } : {}),
      ...(profile.plays !== undefined ? { plays: profile.plays } : {}), rows: profile.rows.map(clean) };
  }
  function analysisPayload(profile) {
    const payload = normalized(profile);
    if (payload.period) payload.period = 'Reported';
    const recaps = new Map();
    for (const row of payload.rows) {
      if (!row.recap) continue;
      if (!recaps.has(row.recap)) recaps.set(row.recap, String(recaps.size + 1));
      row.recap = recaps.get(row.recap);
    }
    return payload;
  }
  async function api(action, body) {
    const response = await fetch('/api/aux-dna/' + action, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? 'Aux DNA could not read these selections.');
    return result;
  }
  function load() {
    try {
      const records = JSON.parse(localStorage.getItem(storage) ?? '[]');
      if (Array.isArray(records)) return records.filter(record => record.id && record.profile && record.analysis).slice(0, 24);
    } catch { /* A new library can still be opened. */ }
    return [];
  }
  function store(records) {
    try { localStorage.setItem(storage, JSON.stringify(records)); saved = records; return true; } catch { return false; }
  }
  const uid = () => crypto.randomUUID?.() ?? Date.now() + '-' + Math.random();

  function landing() {
    saved = load();
    const demoStatus = alertBox();
    show(title('Your rotation. Your identity. Your musical twin.', 'Make a card, roast your rotation, or find out who really knows your aux.'),
      panel('Bring the group chat', actions(action('Try With Sample Data', () => trySample(demoStatus), 'dna-primary'),
        action('Aux Court', auxCourt), action('Friend Group Aux Awards', groupRoom),
        action('Friend compatibility', compareScreen)), demoStatus),
      panel('Start with your rotation', text('p', 'Screenshots and history files are read on your device. You choose which music goes into the analysis.'),
        node('div', 'dna-sources',
          action('Import Screenshots', () => editor(blank(), undefined, 'screenshots'), 'dna-source dna-primary'),
          action('Paste Your Music', () => editor(blank(), undefined, 'paste'), 'dna-source'),
          action('Import Listening History', () => editor(blank('Listening history file'), undefined, 'history'), 'dna-source'),
          action('Import Playlist', playlistImport, 'dna-source'),
          action('Enter Manually', () => editor(blank(), undefined, 'manual'), 'dna-source')),
        fold('Choose a recap source', node('div', 'dna-sources', ...input.sources.slice(0, 6).map(source =>
          action(source, () => editor(blank(source), undefined, source === 'Manual profile' ? 'paste' : 'screenshots'), 'dna-source')))),
        text('small', 'Direct Spotify and Apple Music sign-in is unavailable. Screenshot, paste, and file imports are ready.')),
      ...(saved.length ? [panel('On this device', text('p', `${saved.length} saved Aux DNA profile${saved.length === 1 ? '' : 's'}.`),
        actions(action('Open saved profiles', library, 'dna-primary'), ...(saved.length >= 2 ? [action('Find your musical twin', compareScreen)] : [])))] :
        [panel('On this device', text('p', 'You can save profiles for yourself and friends, then compare them here.'), action('Import a profile', importProfile))]));
  }

  function playlistImport() {
    const status = alertBox();
    const link = edit('', 600, 'url');
    const draft = () => blank('Playlist preferences');
    show(title('Import a playlist', 'Use the playlist as a preference list. Listening counts and minutes remain optional.'),
      panel('Playlist link', field('Playlist URL (optional)', link),
        action('Check playlist options', () => {
          try {
            const url = new URL(link.value);
            if (url.protocol !== 'https:') throw new Error('Use an HTTPS playlist link.');
            const platforms = new Map([['open.spotify.com', 'Spotify'], ['music.apple.com', 'Apple Music'],
              ['music.youtube.com', 'YouTube Music'], ['www.youtube.com', 'YouTube'], ['youtube.com', 'YouTube']]);
            const name = platforms.get(url.hostname) ?? 'This service';
            status.textContent = `${name} playlist retrieval is unavailable in this app. Open your playlist separately and bring its visible track list here.`;
          } catch {
            status.textContent = link.value ? 'Enter a valid HTTPS playlist link or pick a local import method.' :
              'Choose a local import method below.';
          }
        }), status, actions(action('Use playlist screenshots', () => editor(draft(), undefined, 'screenshots'), 'dna-primary'),
          action('Paste playlist tracks', () => editor(draft(), undefined, 'paste')), action('Use a playlist file', () => editor(draft(), undefined, 'history')),
          action('Back', landing))));
  }

  function editor(draft, id, method = 'paste') {
    const report = alertBox();
    const rowsArea = node('div', 'dna-form-rows');
    let showKind = 'artist';
    let page = 0;
    let duplicateCount = 0;
    let screenshotConfidence;
    let reviewed = 0;
    let uncertain = 0;
    const review = node('div', 'dna-stack');
    const matches = new WeakMap();
    const nickname = edit(draft.nickname, 40);
    const source = select(input.sources, draft.source);
    const period = edit(draft.period, 60);
    const minutes = edit(draft.minutes ?? '', 10, 'number');
    minutes.min = 0;
    minutes.max = 1e8;
    minutes.step = 'any';
    const plays = edit(draft.plays ?? '', 10, 'number');
    plays.min = 0; plays.max = 1e8; plays.step = '1';
    const ranked = checkbox(draft.ranked);
    const roast = checkbox(draft.roast);
    const genreOptions = (genres ?? []).map(genre => ({
      genre, box: checkbox(draft.genres.includes(genre)),
    }));
    const kind = select(Object.entries(titles).map(([value, label]) => ({ value, label })), showKind);
    const paste = document.createElement('textarea');
    paste.rows = 5;
    paste.maxLength = 100000;
    paste.placeholder = '1. SZA\n2. NoCap | 18 plays';
    function fillStats(result) {
      if (result.source && source.value === 'Manual profile') source.value = result.source;
      if (result.minutes !== undefined && (!minutes.value || Number(minutes.value) < result.minutes)) minutes.value = result.minutes;
      if (result.plays !== undefined && (!plays.value || Number(plays.value) < result.plays)) plays.value = result.plays;
      if (result.period && !period.value) period.value = result.period;
      if (result.ranked !== undefined && !draft.rows.length) ranked.checked = result.ranked;
    }
    function appendRows(incoming, notices = [], recap) {
      const combined = input.dedupe([...draft.rows, ...incoming]);
      const fit = input.kinds.every(type => combined.rows.filter(row => row.kind === type).length <= input.limits[type]);
      if (!fit) { report.textContent = 'Keep up to 100 artists, 200 songs, and 100 albums.'; return; }
      draft.rows = combined.rows;
      if (recap) {
        for (const type of new Set(incoming.map(row => row.kind))) {
          const inChart = row => row.recap === recap && row.kind === type;
          const chart = draft.rows.filter(inChart);
          if (chart.every(row => row.rank)) {
            chart.sort((a, b) => a.rank - b.rank);
            let next = 0;
            draft.rows = draft.rows.map(row => inChart(row) ? chart[next++] : row);
          }
        }
      }
      duplicateCount += combined.duplicates;
      reviewed = 0;
      uncertain = 0;
      if (incoming.length) { showKind = incoming[0].kind; page = 0; }
      report.textContent = [...notices, combined.duplicates ? `${combined.duplicates} duplicate entries were combined.` : '',
        incoming.length ? `${incoming.length} entries added to the preview.` : 'No readable entries were found.'].filter(Boolean).join(' ');
      renderRows();
    }
    const importAction = AuxDNAImports.fileControl((result) => {
      if (result.error) { report.textContent = result.error; return; }
      fillStats(result);
      appendRows(result.rows, result.notices);
    });
    const screenshot = AuxDNAOcr.panel(result => {
      screenshotConfidence = result.confidence;
      const priorRecap = source.value !== 'Manual profile' && period.value ? `${source.value} / ${period.value}` : undefined;
      if (priorRecap) for (const row of draft.rows) row.recap ??= priorRecap;
      fillStats(result);
      const seen = new Set(draft.rows.map(input.importKey));
      const counts = Object.fromEntries(input.kinds.map(type => [type, draft.rows.filter(row => row.kind === type).length]));
      const printedRanks = new Map(draft.rows.filter(row => row.rank)
        .map(row => [JSON.stringify([row.recap, row.kind, row.rank]), input.importKey(row)]));
      const accepted = [];
      let added = 0;
      let rejected = 0;
      for (const raw of result.rows) {
        if (!input.bounded(raw.title, 120) || (raw.artist && !input.bounded(raw.artist, 120))) { rejected++; continue; }
        const row = { ...raw, recap: result.recap };
        const key = input.importKey(row);
        if (!seen.has(key)) {
          if (counts[row.kind] >= input.limits[row.kind]) { rejected++; continue; }
          counts[row.kind]++;
          added++;
        }
        if (row.rank) {
          const rankKey = JSON.stringify([row.recap, row.kind, row.rank]);
          if (printedRanks.has(rankKey) && printedRanks.get(rankKey) !== key) row.rankConflict = true;
          else printedRanks.set(rankKey, key);
        }
        accepted.push(row);
        seen.add(key);
      }
      const merged = accepted.length - added;
      const review = accepted.filter(row => result.confidence < 75 || row.rankConflict || !row.rank || row.kind !== 'artist' && !row.artist ||
        result.ranked && row.plays === undefined && row.minutes === undefined).length;
      const notices = [`OCR confidence ${result.confidence}%.`, ...result.notices,
        ...(rejected ? [`${rejected} entries could not be added. Check the profile limits and title or credit lengths.`] : [])];
      if (accepted.length) appendRows(accepted, notices, result.recap);
      else {
        report.textContent = notices.join(' ');
        renderRows();
      }
      return { added, merged, rejected, review };
    }, () => {
      const categories = new Set(draft.rows.map(row => row.kind));
      return { rows: draft.rows, source: source.value === 'Manual profile' ? undefined : source.value,
        period: period.value.trim() || undefined, kind: categories.size === 1 ? draft.rows[0].kind : undefined };
    });
    function previewPaste() {
      try {
        const raw = paste.value.trim();
        const csv = /^"?(?:kind|type|title|track|track name|song|song name|artist|artist name|album|album name|content name)"?\s*[,;\t]/i.test(raw);
        const result = csv ? AuxDNAImports.parseHistory(raw, true) : AuxDNAScreenshots.parse(raw, kind.value);
        fillStats(result);
        appendRows(result.rows, result.notices);
      } catch (error) { report.textContent = error.message; }
    }
    function renderRows() {
      review.replaceChildren(text('p', [
        ...input.kinds.map(type => `${draft.rows.filter(row => row.kind === type).length} ${titles[type].toLowerCase()}`),
        `${duplicateCount} duplicates combined`,
        ...(reviewed ? [`${reviewed} checked`, `${uncertain} need confirmation or are unmatched`] : []),
        ...(screenshotConfidence !== undefined ? [`Last screenshot OCR confidence ${screenshotConfidence}%`] : []),
      ].join(' · ')), text('small', [minutes.value !== '' ? `${minutes.value} total minutes` : 'Total minutes missing',
        plays.value !== '' ? `${plays.value} total plays` : 'Total plays missing', period.value || 'Listening period missing'].join(' · ')));

      const all = draft.rows.filter(row => row.kind === showKind);
      page = Math.max(0, Math.min(page, Math.ceil(all.length / 8) - 1));
      const visible = all.slice(page * 8, page * 8 + 8);
      const previous = action('Previous entries', () => { page--; renderRows(); });
      previous.disabled = page === 0;
      const next = action('Next entries', () => { page++; renderRows(); });
      next.disabled = (page + 1) * 8 >= all.length;
      rowsArea.replaceChildren(actions(...input.kinds.map(type => {
        const switcher = action(`${titles[type]} · ${draft.rows.filter(row => row.kind === type).length}`, () => { showKind = type; page = 0; renderRows(); });
        switcher.setAttribute('aria-pressed', String(type === showKind));
        return switcher;
      })), ...visible.map((row, i) => {
        const label = edit(row.title);
        const artist = edit(row.artist);
        const playCount = edit(row.plays ?? '', 9, 'number');
        const duration = edit(row.minutes ?? '', 9, 'number');
        const matchInfo = text('p', '');
        const update = () => {
          row.title = label.value;
          if (artist.value.trim()) row.artist = artist.value;
          else delete row.artist;
          delete row.id;
          matches.delete(row);
          matchInfo.textContent = 'Check matches again to review this edit.';
        };
        label.addEventListener('input', update);
        artist.addEventListener('input', update);
        for (const [key, element] of [['plays', playCount], ['minutes', duration]]) {
          element.min = 0;
          element.max = 1e8;
          element.step = key === 'minutes' ? 'any' : '1';
          element.addEventListener('change', () => { if (element.value) row[key] = Number(element.value); else delete row[key]; });
        }
        const result = matches.get(row);
        matchInfo.textContent = result?.match ? `Matched · ${result.match.title}${result.match.artist ? ' · ' + result.match.artist : ''}` :
          result ? result.choices.length ? 'Needs confirmation. Select a suggested match or keep your entry.' : 'Unmatched. Your entry stays as written unless you choose a match.' :
            row.id === null ? 'Kept as written.' : row.id ? 'Catalog match selected.' : '';
        const picks = result?.choices.length ? select([{ value: '', label: 'Choose a catalog match' }, {value: 'keep', label: 'Keep as entered'},
          ...result.choices.map(item => ({ value: item.id, label: item.title + (item.artist ? ' · ' + item.artist : '') }))], row.id === null ? 'keep' : row.id ?? '') : null;
        picks?.addEventListener('change', () => {
          if (!picks.value) delete row.id;
          else row.id = picks.value === 'keep' ? null : picks.value;
          const selected = result.choices.find(item => item.id === row.id);
          matchInfo.textContent = selected ? `Matched · ${selected.title}` : 'Kept as entered.';
        });
        function move(offset) {
          const from = draft.rows.indexOf(row);
          const newPosition = page * 8 + i + offset;
          const to = draft.rows.indexOf(all[newPosition]);
          [draft.rows[to], draft.rows[from]] = [draft.rows[from], draft.rows[to]];
          page = Math.floor(newPosition / 8);
          renderRows();
        }
        const moveUp = action('Move up', () => move(-1));
        const moveDown = action('Move down', () => move(1));
        moveUp.disabled = page * 8 + i === 0;
        moveDown.disabled = page * 8 + i === all.length - 1;
        const readRank = row.rank ? ` · Recap rank #${row.rank}` : '';
        return node('article', 'dna-entry', text('small', `${titles[showKind]} / ${page * 8 + i + 1}${readRank}`),
          grid(field(showKind === 'artist' ? 'Artist name' : 'Title', label), ...(showKind === 'artist' ? [] : [field('Artist credit', artist)]),
            field('Play count', playCount), field('Minutes', duration)), matchInfo,
          ...(row.rankConflict ? [text('p', 'Another entry shares this recap rank. Both were kept for review.')] : []),
          ...(row.ocrText ? [fold('Original screenshot text', text('pre', row.ocrText))] : []),
          ...(picks ? [field('Catalog match', picks)] : []), actions(moveUp, moveDown, action('Remove entry', () => {
            draft.rows = draft.rows.filter(item => item !== row); renderRows();
          })));
      }), actions(action('Add blank entry', () => {
        if (all.length >= input.limits[showKind]) return;
        draft.rows.push({ kind: showKind, title: '' });
        page = Math.floor(all.length / 8);
        renderRows();
      }), previous, next));
    }
    const checkMatches = action('Check catalog matches', async () => {
      if (!draft.rows.length) { report.textContent = 'Add or paste some music first.'; return; }
      const target = scene;
      checkMatches.disabled = true;
      const rows = [...draft.rows];
      const request = normalized(draft).rows.map(({ recap, ...row }) => row);
      try {
        const result = await api('recognize', { rows: request });
        if (target !== scene) return;
        rows.forEach((row, index) => {
          if (JSON.stringify(normalized({ ...draft, rows: [row] }).rows.map(({ recap, ...clean }) => clean)[0]) === JSON.stringify(request[index])) matches.set(row, result.matches[index]);
        });
        reviewed = result.matches.length;
        uncertain = result.matches.filter(item => !item.match).length;
        report.textContent = 'Review the matches in the list below.';
        renderRows();
      } catch (error) { report.textContent = error.message; }
      finally { checkMatches.disabled = false; }
    });
    const analyze = action('Reveal my Aux DNA', async () => {
      if (screenshot.dataset.pending === 'true') {
        report.textContent = 'Finish reading the selected screenshots before generating your profile.';
        return;
      }
      draft.nickname = nickname.value.trim();
      draft.source = source.value;
      draft.period = period.value.trim();
      draft.ranked = ranked.checked;
      draft.roast = roast.checked;
      draft.genres = genreOptions.filter(({ box }) => box.checked).map(({ genre }) => genre);
      if (minutes.value) draft.minutes = Number(minutes.value);
      else delete draft.minutes;
      if (plays.value) draft.plays = Number(plays.value);
      else delete draft.plays;
      if (!input.bounded(draft.nickname, 40)) { report.textContent = 'Enter a nickname of up to 40 characters.'; nickname.focus(); return; }
      const target = scene;
      analyze.disabled = true;
      report.textContent = 'Reading your rotation…';
      try {
        const approved = { ...normalized(draft), nickname: draft.nickname };
        const result = await api('analyze', analysisPayload(approved));
        if (target !== scene) return;
        reveal({ id: id ?? uid(), profile: approved, analysis: result }, 0);
      } catch (error) { report.textContent = error.message; }
      finally { analyze.disabled = false; }
    }, 'dna-primary');
    const screenshotPanel = fold('Import screenshots', screenshot);
    screenshotPanel.open = method === 'screenshots';
    const pastePanel = fold('Paste your music', field('List type', kind), field('Paste a ranked list', paste),
      text('p', 'Paste recap text, one pick per line, or CSV with a header. Use title – artist for songs and albums.'),
      text('p', 'On iPhone, open the screenshot in Photos, tap Live Text and copy the chart. On Android, open it in Google Photos, choose Lens, select the text and tap Copy text. Paste it here, then review the ranks and credits.'),
      action('Preview pasted list', previewPaste));
    pastePanel.open = method === 'paste' || method === 'screenshots';
    const filePanel = fold('Import listening history', importAction);
    filePanel.open = method === 'history';
    for (const control of [minutes, plays, period]) control.addEventListener('change', renderRows);
    renderRows();
    show(title('Build your rotation', 'Add at least five distinct picks. Import up to 100 artists, 200 songs, and 100 albums.'),
      screenshotPanel, pastePanel, filePanel,
      panel('Review and correct entries', review, report, actions(checkMatches), rowsArea),
      panel('Your listening profile', grid(field('Nickname', nickname), field('Source platform', source), field('Listening period', period),
        field('Total listening minutes', minutes), field('Total plays', plays)), actions(field('Lists are ranked', ranked), field('Include a playful roast', roast)),
        fold('Favorite genres', node('div', 'dna-chips', ...genreOptions.map(({ genre, box }) => field(genre, box))))),
      actions(analyze, action('Back', landing)));
  }

  function meter(name, score) {
    const fill = node('span', '');
    if (score !== null) fill.style.setProperty('--value', score + '%');
    return node('div', 'dna-meter', node('div', '', text('strong', name), text('b', score === null ? 'Unavailable' : score + '/100')),
      ...(score === null ? [] : [node('span', 'dna-meter-bar', fill)]));
  }
  function artTile(item) {
    return item.artwork ? rankingArtwork(item) :
      node('span', 'dna-art-fallback', item.title.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase());
  }
  function collection(items) {
    return items.length ? node('div', 'dna-cards', ...items.map(item => node('article', 'dna-card',
      artTile(item),
      node('div', '', ...(item.rank ? [text('small', 'Recap rank #' + item.rank)] : []), text('strong', item.title), ...(item.artist ? [text('p', item.artist)] : []),
        ...(item.plays !== undefined ? [text('small', number(item.plays) + ' plays')] : []),
        ...(item.minutes !== undefined ? [text('small', number(item.minutes, 1) + ' min')] : []))))) : text('p', 'This category was not supplied.');
  }
  function profileCollection(items, kind) {
    if (!items.length) return collection(items);
    const count = node('p', '');
    count.setAttribute('role', 'status');
    const query = edit('', 120, 'search');
    const sort = select([{ value: 'original', label: 'Original order' }, { value: 'rank', label: 'Recap rank' },
      { value: 'title', label: 'Title A–Z' }, { value: 'plays', label: 'Most plays' }, { value: 'minutes', label: 'Most minutes' }], 'original');
    const output = node('div', '');
    let expanded = false;
    let page = 0;
    const size = 20;
    const tools = actions(field('Search ' + titles[kind].toLowerCase(), query), field('Sort ' + titles[kind].toLowerCase(), sort));
    const toggle = action('View All', () => { expanded = !expanded; page = 0; render(); });
    const previous = action('Previous page', () => { page--; render(); });
    const next = action('Next page', () => { page++; render(); });
    function render() {
      const needle = input.normalize(query.value);
      const matches = items.filter(row => input.normalize([row.title, row.artist ?? ''].join(' ')).includes(needle));
      if (sort.value === 'title') matches.sort((a, b) => a.title.localeCompare(b.title));
      if (sort.value === 'rank') matches.sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity));
      if (sort.value === 'plays' || sort.value === 'minutes') matches.sort((a, b) => (b[sort.value] ?? -1) - (a[sort.value] ?? -1));
      const shown = expanded ? matches.slice(page * size, (page + 1) * size) : matches.slice(0, kind === 'artist' ? 5 : 10);
      count.textContent = `${shown.length} shown · ${matches.length} ${expanded && needle ? 'matching' : 'available'}`;
      output.replaceChildren(shown.length && kind === 'artist' ? node('ol', 'dna-ranked-artists', ...shown.map((item, index) =>
        node('li', '', text('strong', String(item.rank ?? (expanded ? page * size : 0) + index + 1)),
          artTile(item),
          node('div', '', text('strong', item.title), ...(item.minutes !== undefined ? [text('small', number(item.minutes) + ' min')] : []))))) :
        shown.length ? collection(shown) : text('p', 'No matching entries.'));
      tools.hidden = !expanded;
      toggle.textContent = expanded ? 'Show Top Entries' : 'View All';
      previous.hidden = next.hidden = !expanded || matches.length <= size;
      previous.disabled = page === 0;
      next.disabled = (page + 1) * size >= matches.length;
    }
    for (const [control, event] of [[query, 'input'], [sort, 'change']]) control.addEventListener(event, () => { page = 0; render(); });
    render();
    return node('div', 'dna-stack', count, tools, output, actions(toggle, previous, next));
  }
  function archetypes(analysis) {
    return analysis.archetypes.length ? node('div', 'dna-stack', ...analysis.archetypes.map((item, index) =>
      node('div', 'dna-identity', text('small', ['Primary identity', 'Secondary identity', 'Supporting identity'][index]), text('h2', item.name), text('p', item.reason.replace(/\.?$/, '.'))))) :
      text('p', 'There isn’t enough evidence for a specific archetype yet.');
  }
  function rating(score) {
    if (score === null) return text('p', 'There is not enough listening evidence for a numerical rating yet. Your imported picks and available statistics are below.');
    const stamp = node('div', 'dna-score', text('strong', (skipReveal() || matchMedia('(prefers-reduced-motion: reduce)').matches) ? String(score) : '0'), text('small', 'OUT OF 100'));
    const value = stamp.querySelector('strong');
    value.setAttribute('aria-label', String(score) + ' out of 100');
    stamp.style.setProperty('--value', score + '%');
    if (value.textContent === '0') {
      const start = performance.now();
      const tick = now => {
        if (!stamp.isConnected) return;
        const progress = Math.min(1, (now - start) / 590);
        value.textContent = Math.round(score * progress);
        if (progress < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
    return stamp;
  }
  function distribution(entries) {
    return entries.length ? node('div', 'dna-stack', ...entries.slice(0, 8).map(entry => meter(entry.name, entry.value))) :
      text('p', 'There is limited catalog evidence for this breakdown.');
  }

  function interactiveMix(entries, label) {
    if (!entries.length) return distribution(entries);
    const detail = text('p', '');
    detail.setAttribute('aria-live', 'polite');
    const options = entries.slice(0, 8).map(entry => {
      const button = action(`${entry.name} · ${entry.value}%`, () => {
        options.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
        detail.textContent = `${entry.name} accounts for ${entry.value}% of the weighted ${label} evidence.`;
      });
      button.setAttribute('aria-pressed', 'false');
      button.style.setProperty('--mix', entry.value + '%');
      return button;
    });
    return node('div', 'dna-mix', ...options, detail);
  }

  function predictionCard(question, label = 'Take a guess') {
    if (!question) return null;
    const result = text('p', '');
    result.setAttribute('aria-live', 'polite');
    const buttons = question.choices.map(option => action(option, () => {
      result.textContent = (option === question.answer ? 'You know your aux. ' : 'Your Replay would like to enter a correction. ') + question.evidence;
      buttons.forEach(button => { button.disabled = true; });
    }));
    return fold(label, text('strong', question.prompt), actions(...buttons), result);
  }

  function plainListeningCopy(value) {
    return value.replace(/Estimate from credited artist metadata:\s*/gi, 'Sounds like ')
      .replace(/Catalog classification:\s*/gi, 'Sound: ')
      .replace(/\s*\((?:credited-artist estimate|catalog track genre)\)/gi, '')
      .replace(/genre-tagged songs|tagged picks/gi, 'songs we could place')
      .replace(/genre-tagged weight|the weighted genre evidence|the tagged mix|tagged listening/gi, 'your genre mix')
      .replace(/tagged mood evidence/gi, 'your mood mix')
      .replace(/the exact credit on/gi, 'the credits for').replace(/exact song credits/gi, 'songs together')
      .replace(/reported artist minutes/gi, 'minutes').replace(/same submitted artist chart/gi, 'same artist chart');
  }

  function listeningEvidence(value) {
    const natural = plainListeningCopy(value);
    return [text('p', natural), ...(natural !== value ? [fold('How we know', text('p', value))] : [])];
  }

  function discoveryCard(item, interactive = false) {
    const content = node('div', 'dna-stack', text('h3', item.headline), node('strong', 'dna-discovery-stat', item.stat),
      ...listeningEvidence(item.evidence), text('p', item.quip));
    const card = node('article', 'dna-discovery', text('small', item.type));
    if (interactive && item.question) {
      const question = item.question;
      const feedback = text('p', '');
      feedback.setAttribute('aria-live', 'polite');
      const choices = question.choices.slice();
      for (let i = choices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [choices[i], choices[j]] = [choices[j], choices[i]];
      }
      function uncover(choice) {
        if (choice !== undefined) feedback.textContent = (choice === question.answer ? 'You know your own lineup. ' : 'Your recap has a correction. ') + question.evidence;
        card.replaceChildren(text('small', item.type), ...(choice !== undefined ? [feedback] : []), content);
        const heading = content.querySelector('h3');
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
      const play = node('div', 'dna-stack', text('h3', question.prompt),
        actions(...choices.map(choice => action(choice, () => uncover(choice)))),
        action('Reveal without guessing', () => uncover()));
      card.append(play);
    } else card.append(content);
    return card;
  }

  function artistSurpriseCard(item) {
    const card = node('article', 'dna-discovery dna-artist-surprise',
      artTile({ title: item.name, artwork: item.artwork }),
      node('div', 'dna-stack', text('small', item.heading), text('h3', item.name), text('p', item.reaction), ...listeningEvidence(item.evidence)));
    card.dataset.kind = item.kind;
    return card;
  }

  function artistSurprisePanel(items, featured) {
    items = (items ?? []).filter(item => item.name !== featured?.name);
    if (!items?.length) return [];
    const output = node('div', 'dna-stack', artistSurpriseCard(items[0]));
    let index = 1;
    const next = action('Reveal another artist', () => {
      const card = artistSurpriseCard(items[index++]);
      output.append(card);
      next.hidden = index === items.length;
      const heading = card.querySelector('h3');
      heading.tabIndex = -1;
      heading.focus();
    });
    next.hidden = items.length === 1;
    return [panel('Artist surprise spotlights', output, next)];
  }

  function reveal(record, index) {
    if (index >= labels.length || skipReveal()) { profileView(record); return; }
    const data = record.analysis;
    const story = AuxDNASocial.rotation(record.profile, data);
    const predictions = AuxDNASocial.predictions(record.profile, data);
    const lead = story.bits.find(bit => bit.category === 'Artist obsession');
    const plot = story.bits.find(bit => bit.category === 'Plot twist' || bit.category === 'Unexpected turn');
    const awards = (data.awards ?? []).slice(0, 3);
    const editorial = editorialIdentity(record, story);
    const discoveries = data.discoveries ?? [];
    const interactive = discoveries.find(item => item.question);
    const artistSurprise = data.artistSurprises?.[0];
    const pages = [
      () => node('div', 'dna-reveal-lineup', ...(data.spotlight ? [artTile(data.spotlight)] : []),
        node('div', 'dna-stack', text('strong', data.spotlight?.title ?? record.profile.nickname),
          text('p', lead?.lines[2] ?? data.commentary[0] ?? 'Your submitted rotation is ready.'),
          ...(lead ? [text('small', lead.evidence)] : []))),
      () => discoveries.length ? node('div', 'dna-stack', discoveryCard(discoveries[0], discoveries[0] === interactive),
        ...discoveries.slice(1, 2).map(item => discoveryCard(item, item === interactive)),
        ...(artistSurprise ? [fold('Reveal an unexpected artist', artistSurpriseCard(artistSurprise))] : [])) :
        node('div', 'dna-twist', text('h2', plot?.lines[1] ?? story.twist?.lines[1] ?? data.commentary[0] ?? 'The aux is yours.'),
        ...(plot ? [text('p', plot.evidence)] : []), ...predictions.slice(0, 1).map(item => predictionCard(item)),
        ...(artistSurprise ? [fold('Reveal an unexpected artist', artistSurpriseCard(artistSurprise))] : [])),
      () => node('div', 'dna-identity-stage', text('small', story.reputation),
        text('h2', editorial.identity),
        text('p', editorial.reason), ...(data.archetypes[1] ? [text('p', 'With a little ' + data.archetypes[1].name)] : [])),
      () => node('div', 'dna-stack', ...predictions.slice(1).map(item => predictionCard(item)), fingerprintView(data)),
      () => {
        const output = node('div', 'dna-rating-stage', text('p', 'The number is in. Ready to see it?'));
        const open = action('Drop the score', () => output.replaceChildren(rating(data.overall),
          text('h2', story.reputation), text('p', 'An entertainment rating based on the listening evidence you shared.')), 'dna-primary');
        output.append(open);
        return output;
      },
      () => node('div', 'dna-stack', awardView({ awards }, new Set(awards.map(item => item.id)
        .filter(id => !saved.find(item => item.id === record.id)?.earnedAwards?.includes(id)))),
        text('h2', story.twist?.lines[0] ?? story.reputation), ...(data.recognition?.verdict ? [text('p', data.recognition.verdict)] : [])),
    ];
    const header = title(labels[index], record.profile.nickname, `TRACK ${String(index + 1).padStart(2, '0')} / ${labels.length}`);
    header.classList.add('dna-chapter');
    const progress = document.createElement('progress');
    progress.className = 'dna-chapter-progress';
    progress.max = labels.length;
    progress.value = index + 1;
    progress.setAttribute('aria-label', 'Aux DNA reveal progress');
    const chapter = node('section', 'dna-reveal dna-panel dna-presentation', pages[index]());
    chapter.dataset.scene = ['spotlight', 'twist', 'identity', 'fingerprint', 'rating', 'awards'][index];
    header.dataset.scene = chapter.dataset.scene;
    show(header, progress, chapter,
      actions(action(index === labels.length - 1 ? 'Open complete profile' : 'Next reveal', () => reveal(record, index + 1), 'dna-primary'),
        action('Skip reveal', () => profileView(record))));
  }

  function play(item, container) {
    if (item.kind !== 'song') return;
    const prior = container.querySelector('.blind-soundtrack');
    audition?.stop();
    root.querySelectorAll('.dna-audition .blind-soundtrack').forEach(out => out.remove());
    audition = undefined;
    if (prior) return;
    const selection = { ...item, artist: item.artist ?? '' };
    audition = blindSoundtrack(selection, listening, [selection], 30, () => {}, 'Songs');
    container.append(audition.panel);
    audition.start();
    audition.play();
  }
  function listeningLinkFor(item) {
    const link = listeningLink({ title: item.title, artist: item.artist ?? '', youtubeId: item.youtubeId });
    return link;
  }
  function recommendations(items) {
    return items.length ? node('div', 'dna-cards', ...items.map(item => {
      const player = node('div', 'dna-audition');
      const track = item.starter ?? item;
      return node('article', 'dna-card', ...(item.artwork ? [rankingArtwork(item)] : []),
        node('div', '', text('small', item.lane ?? item.category ?? ''), text('strong', item.title),
          ...(item.artist ? [text('p', item.artist)] : []), text('p', item.reason),
          ...(item.starter ? [text('p', 'Start with “' + track.title + '”')] : []),
          track.youtubeId ? action('Listen', () => play(track, player)) : listeningLinkFor(track), player));
    })) : text('p', 'There isn’t enough specific listening evidence for a recommendation yet.');
  }
  function fingerprintView(data) {
    const traits = (data.fingerprint?.characteristics ?? []).filter(item => item.value !== null)
      .sort((a, b) => b.value - a.value);
    if (!traits.length) return text('p', 'Import more listening evidence to reveal your fingerprint.');
    const selected = node('div', 'dna-fingerprint-receipts');
    selected.setAttribute('aria-live', 'polite');
    const controls = traits.map(item => {
      const button = action(`${item.name} · ${item.value}`, () => {
        controls.forEach(candidate => candidate.setAttribute('aria-pressed', String(candidate === button)));
        const metric = data.metrics.find(candidate => candidate.name === item.name);
        const evidence = data.explanations?.[item.name];
        const entries = evidence?.examples ?? [];
        const styleMix = [...new Set(entries.flatMap(row => row.styles))];
        selected.replaceChildren(text('h3', item.name + ' · ' + item.value), text('small', item.confidence),
          ...(entries.length ? [list(entries.map(row => {
            const credit = row.credits?.filter(name => name !== row.title).join(' & ') || row.artist;
            return [row.title + (credit ? ' · ' + credit : ''), row.rank ? `#${row.rank}` : '',
              row.minutes != null ? `${number(row.minutes)} minutes` : '', row.plays != null ? `${number(row.plays)} plays` : '',
              row.styles?.join(' / '), row.assessment != null ? `${row.assessment}/100 ${row.direct ? 'song assessment' : 'artist estimate'}` : '']
              .filter(Boolean).join(' · ');
          }))] : []),
          ...(styleMix.length > 1 ? [text('p', `This part of your rotation connects ${styleMix.slice(0, 3).join(' with ')}.`)] : []),
          ...(evidence?.connections ?? []).map(line => text('p', line)),
          text('p', evidence?.balance || metric?.explanation || 'Calculated from your confirmed picks.'));
      });
      button.setAttribute('aria-pressed', 'false');
      button.style.setProperty('--strand', item.value + '%');
      return button;
    });
    return node('div', 'dna-fingerprint', text('p', 'Select a trait to see its evidence.'), ...controls, selected);
  }

  function personalityView(data, story) {
    const options = select([{ value: 'analyst', label: 'The Analyst' }, { value: 'hype', label: 'The Hype Man' },
      { value: 'roast', label: 'The Roast' }], 'analyst');
    const stories = node('div', 'dna-stack');
    function render() {
      const insights = options.value === 'roast' && story.bits.length ? story.bits.map(item => item.lines[1]) :
        data.voices?.[options.value] ?? data.commentary;
      stories.replaceChildren(insights.length ? list(insights.map(plainListeningCopy)) : text('p', 'Add more listening evidence to reveal specific patterns.'));
    }
    options.addEventListener('change', render);
    render();
    return node('div', 'dna-stack', field('Analysis personality', options), stories);
  }

  function awardView(data, unlocked = new Set()) {
    return data.awards?.length ? node('div', 'dna-award-grid', ...data.awards.map((award, index) => {
      const card = node('article', 'dna-trophy', node('span', 'dna-trophy-icon', award.glyph),
        ...(unlocked.has(award.id) ? [text('small', 'New unlock')] : []),
        text('h3', award.name), text('strong', award.headline),
        text('p', award.evidence), fold('How it was earned', text('p', award.rule)));
      card.style.setProperty('--medal', String(30 + index * 47 % 320));
      return card;
    })) : text('p', 'Awards unlock when your profile has enough evidence for a specific listening milestone.');
  }

  const gameHistoryKey = 'pass-the-aux.dna.challenges.v1';
  function gameHistory() {
    try {
      const items = JSON.parse(localStorage.getItem(gameHistoryKey));
      return Array.isArray(items) ? items : [];
    } catch { return []; }
  }

  function challengeLaunch(record) {
    const game = AuxDNAChallenges;
    const kind = select(input.kinds.map(value => ({ value, label: titles[value] })), 'artist');
    const mode = select(Object.entries(game.modes).map(([value, details]) => ({ value, label: details.title })), 'betrayal');
    const status = alertBox();
    const entries = record.profile.rows;
    const start = action('Start challenge', () => {
      const picked = game.lineup(entries, kind.value, mode.value);
      if (!picked.length) { status.textContent = 'This challenge needs more distinct picks of that type.'; return; }
      challengeRound(record, mode.value, picked);
    }, 'dna-primary');
    function check() {
      const details = game.modes[mode.value];
      for (const option of kind.options) option.disabled = !details.kinds.includes(option.value);
      if (kind.selectedOptions[0]?.disabled) kind.value = details.kinds[0];
      const count = game.pool(entries, kind.value).length;
      start.disabled = count < details.size;
      status.textContent = count < details.size ? `Add at least ${details.size} distinct ${titles[kind.value].toLowerCase()} to play.` : '';
    }
    kind.addEventListener('change', check);
    mode.addEventListener('change', check);
    check();
    const rotation = [...new Set(record.analysis.favorites.artist.map(item => item.id).filter(Boolean))];
    const draft = action('Your Rotation Draft', () => {
      leave();
      location.hash = 'rotation-draft';
      window.openAuxRotationDraft(rotation, genres);
    });
    draft.disabled = rotation.length < 6;
    const history = gameHistory().filter(item => item.profile === record.id);
    const defenses = new Map();
    for (const item of history) for (const name of new Set((item.disagreements ?? []).map(choice => choice.kept))) {
      defenses.set(name, (defenses.get(name) ?? 0) + 1);
    }
    const evaluated = history.filter(item => item.comparisons > 0 && Number.isFinite(item.score));
    const latest = evaluated[0];
    const [defended, rounds] = [...defenses].sort((a, b) => b[1] - a[1])[0] ?? [];

    return node('div', 'dna-stack', grid(field('Challenge', mode), field('Play with', kind)), actions(start, draft), status,
      ...(draft.disabled ? [text('small', 'Rotation Draft needs six catalog-matched entries in your imported artist chart.')] : []),
      ...(latest ? [text('p', `Latest Preference Alignment · ${latest.score}% across ${latest.comparisons} comparable choices.`)] : []),
      ...(rounds >= 2 ? [text('p', `You defended ${defended} against higher-listed picks in ${rounds} challenges.`)] : []),
      ...(history.length ? [fold('Recent challenges', list(history.slice(0, 6).map(item =>
        `${game.modes[item.mode]?.title ?? item.mode} · ${item.score === null ? 'Alignment unavailable' : item.score + '% alignment'}`)))] : []));
  }

  function challengeRound(record, mode, picks) {
    const game = AuxDNAChallenges;
    const selected = [];
    const slots = Array(picks.length).fill(null);
    const label = item => item.title + (item.artist && item.kind !== 'artist' ? ' · ' + item.artist : '');
    const sourceLabel = item => [label(item), item.rank ? `Replay #${item.rank}` : '',
      item.plays !== undefined ? `${item.plays} plays` : '', item.minutes !== undefined ? `${item.minutes} min` : ''].filter(Boolean).join(' · ');
    function finish(preferred, removed = []) {
      const result = game.evaluate(preferred, removed, !['eliminate', 'impossible'].includes(mode));
      const entry = { profile: record.id, mode, savedAt: new Date().toISOString(), score: result.score,
        comparisons: result.comparisons, preferred: preferred.map(label), removed: removed.map(label), disagreements: result.decisions.filter(item => !item.aligned) };
      let saved = false;
      try {
        localStorage.setItem(gameHistoryKey, JSON.stringify([entry, ...gameHistory()].slice(0, 60)));
        saved = true;
      } catch { /* Results remain available in this view. */ }
      show(title('Your picks vs. your Replay', game.modes[mode].title),
        panel('Preference Alignment', result.score === null ? text('p', 'These picks don’t have comparable ranks or listening counts.') : rating(result.score),
          text('p', `${result.aligned} of ${result.comparisons} comparable decisions agreed with your listening history.`),
          text('p', result.score === 100 ? 'Your Replay can put down the receipts. You stand by every choice.' :
            result.score != null && result.score <= 50 ? 'Your Replay has requested a recount.' : 'The aux is yours. Your listening history gets one vote.')),
        panel('Your decisions', list([...preferred.map((item, i) => (mode === 'lineup' ? ['Start', 'Bench', 'Cut'][i] : 'Pick ' + (i + 1)) + ' · ' + sourceLabel(item)),
          ...removed.map(item => 'Eliminated · ' + sourceLabel(item))])),
        ...(entry.disagreements.length ? [panel('Where you disagreed', list(entry.disagreements.map(item =>
          `You chose ${item.kept} over ${item.other}. Your ${item.basis} favored ${item.other}.`)))] : []),
        ...(!saved ? [text('p', 'Local storage could not save this challenge.')] : []),
        actions(action('Run it back', () => challengeRound(record, mode, game.lineup(record.profile.rows, picks[0].kind, mode)), 'dna-primary'),
          action('Back to profile', () => profileView(record))));
    }
    function render() {
      const current = picks[selected.length];
      const body = mode === 'blind' ? [
        text('h3', label(current)),
        actions(...slots.map((item, index) => {
          const button = action(item ? `#${index + 1} · ${label(item)}` : `#${index + 1}`, () => {
            slots[index] = current;
            selected.push(current);
            if (selected.length === picks.length) finish(slots);
            else render();
          });
          button.disabled = Boolean(item);
          return button;
        })),
      ] : [actions(...picks.filter(item => !selected.includes(item)).map(item => action(label(item), () => {
        if (mode === 'betrayal' || mode === 'defend') finish([item], picks.filter(pick => pick !== item));
        else if (mode === 'eliminate') finish(picks.filter(pick => pick !== item), [item]);
        else if (mode === 'impossible') {
          selected.push(item);
          if (selected.length === 3) finish(selected, picks.filter(pick => !selected.includes(pick)));
          else render();
        }
        else {
          selected.push(item);
          if (selected.length === 2) finish([...selected, picks.find(pick => !selected.includes(pick))]);
          else render();
        }
      })))];
      const instruction = mode === 'blind' ? `Lock pick ${selected.length + 1} of ${picks.length} into a rank.` :
        mode === 'impossible' ? `Keep three of these five artists. ${selected.length} of 3 kept.` :
        mode === 'defend' ? 'Only one can keep the aux. Who are you defending?' :
        mode === 'betrayal' ? 'Choose the one you prefer.' : mode === 'eliminate' ? 'Choose one to eliminate.' :
          selected.length ? 'Choose who to bench. The final pick is cut.' : 'Choose your starter.';
      show(title(game.modes[mode].title, instruction),
        panel('Your rotation', ...body), actions(action('Back to profile', () => profileView(record))));
    }
    render();
  }

  function archiveFingerprint(record, previous) {
    const snapshots = previous?.fingerprintHistory ?? [];
    const period = record.profile.period;
    if (!/^(?:19|20)\d{2}(?:-(?:0[1-9]|1[0-2]))?$/.test(period ?? '')) return snapshots;
    const { source } = record.profile;
    const { analysis } = record;
    const snapshot = { period, source, version: analysis.fingerprint.version,
      counts: analysis.counts, artist: analysis.topArtists[0], genres: analysis.genres.slice(0, 8),
      traits: analysis.fingerprint.characteristics.filter(item => item.value !== null),
    };
    return [snapshot, ...snapshots.filter(item => item.period !== period || item.source !== source)].slice(0, 8);
  }

  function fingerprintHistory(history) {
    if (history.length < 2) return text('p', 'Save two comparable recap years or months on this profile to see changes.');
    const ordered = history.slice().sort((a, b) => b.period.localeCompare(a.period));
    const options = ordered.map((item, i) => ({ value: String(i), label: `${item.period} · ${item.source}` }));
    const latest = select(options, '0');
    const earlier = select(options, '1');
    const result = node('div', 'dna-stack');
    function update() {
      const a = ordered[Number(latest.value)], b = ordered[Number(earlier.value)];
      const [older, newer] = [a, b].sort((x, y) => x.period.localeCompare(y.period));
      if (older.period === newer.period || older.source !== newer.source || older.period.length !== newer.period.length ||
          older.version !== newer.version || !input.kinds.every(kind => Boolean(older.counts[kind]) === Boolean(newer.counts[kind]))) {
        result.replaceChildren(text('p', 'Choose different periods with the same source, date precision, and listening categories.'));
        return;
      }
      const olderGenres = new Map(older.genres.map(item => [item.name, item.value]));
      const changes = newer.genres.filter(item => olderGenres.has(item.name)).map(item =>
        ({ ...item, prior: olderGenres.get(item.name) })).filter(item => item.value !== item.prior)
        .sort((x, y) => Math.abs(y.value - y.prior) - Math.abs(x.value - x.prior));
      result.replaceChildren(text('p', `${older.period} → ${newer.period}`),
        ...(older.artist && newer.artist ? [text('p', older.artist === newer.artist ?
          `${newer.artist} leads both submitted samples.` : `Leading artist changed from ${older.artist} to ${newer.artist}.`)] : []),
        ...(changes.length ? [list(changes.map(item => `${item.name}: ${item.prior}% → ${item.value}% of tagged listening.`))] :
          [text('p', 'No change in the shared genre shares shown here.')]));
    }
    latest.addEventListener('change', update);
    earlier.addEventListener('change', update);
    update();
    return node('div', 'dna-stack', grid(field('First listening period', latest), field('Second listening period', earlier)), result);
  }

  function alternateView(data) {
    if (!data.alternate?.length) return text('p', 'Add catalog-matched listening evidence to open more discovery paths.');
    let offset = 0;
    const cards = node('div', '');
    const refresh = () => {
      const picks = Array.from({ length: Math.min(3, data.alternate.length) }, (_, i) => data.alternate[(offset + i) % data.alternate.length]);
      cards.replaceChildren(recommendations(picks));
    };
    refresh();
    const next = action('Explore another route', () => { offset = (offset + 3) % data.alternate.length; refresh(); });
    next.hidden = data.alternate.length <= 3;
    return node('div', 'dna-stack', cards, actions(next));
  }

  let demoProfiles = [];
  const localProfiles = () => {
    const records = load();
    return [...records, ...demoProfiles.filter(demo => !records.some(record => record.id === demo.id))];
  };
  const guessKey = 'pass-the-aux.dna.guess.v1';

  async function trySample(status) {
    if (demoProfiles.length) { profileView(demoProfiles[0]); return; }
    const active = scene;
    status.textContent = 'Setting up three fictional profiles…';
    const examples = [
      ['Demo Lou', ['Drake', 'Future', 'Lil Wayne', 'Lil Poppa', 'Rod Wave', 'NoCap', 'Rylo Rodriguez', 'SZA'],
        [['God’s Plan', 'Drake'], ['March Madness', 'Future'], ['A Milli', 'Lil Wayne'], ['Heart on Ice', 'Rod Wave'], ['Snooze', 'SZA']]],
      ['Demo Jules', ['Carimi', 'Klass', 'Burna Boy', 'Wizkid', 'Rema', 'Tems', 'P-Square', 'T-Vice'],
        [['Ye', 'Burna Boy'], ['Essence', 'Wizkid'], ['Calm Down', 'Rema'], ['Free Mind', 'Tems'], ['Do Me', 'P-Square']]],
      ['Demo Sam', ['Queen', 'Adele', 'Beyoncé', 'Taylor Swift', 'Metallica', 'Nirvana', 'Radiohead', 'Brandy'],
        [['Bohemian Rhapsody', 'Queen'], ['Hello', 'Adele'], ['Crazy in Love', 'Beyoncé'], ['Anti-Hero', 'Taylor Swift'], ['Creep', 'Radiohead']]],
    ];
    try {
      demoProfiles = await Promise.all(examples.map(async ([nickname, artists, songs], index) => {
        const profile = { ...blank(), nickname, rows: [
          ...artists.map((title, i) => ({ title, kind: 'artist', rank: i + 1, minutes: 540 - i * 41 })),
          ...songs.map(([title, artist], i) => ({ title, artist, kind: 'song', rank: i + 1, plays: 96 - i * 11 })),
        ] };
        return { id: 'demo-social-' + index, sample: true, profile, analysis: await api('analyze', analysisPayload(profile)) };
      }));
      if (active === scene) profileView(demoProfiles[0]);
    } catch (error) { if (active === scene) status.textContent = error.message; }
  }

  function participantSelect(records, index) {
    return select(records.map(record => ({ value: record.id, label: record.profile.nickname + (record.sample ? ' (fictional)' : '') })), records[index]?.id);
  }

  function jury(names, votes, done) {
    const counts = Array(names.length).fill(0);
    let cast = 0;
    const box = node('div', 'dna-stack');
    function render() {
      if (cast === votes) {
        const max = Math.max(...counts);
        done(names.filter((_, i) => counts[i] === max), counts);
        return;
      }
      box.replaceChildren(text('p', `Juror ${cast + 1} of ${votes} · Pass the device after voting.`),
        actions(...names.map((name, index) => action(name, () => {
          counts[index]++;
          cast++;
          render();
        }))));
    }
    render();
    return box;
  }

  function auxCourt() {
    const records = localProfiles();
    if (records.length < 2) {
      socialEmpty('Aux Court', 'Bring two profiles to the courtroom.');
      return;
    }
    const left = participantSelect(records, 0), right = participantSelect(records, 1);
    const votes = select(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'], '0');
    const choices = node('div', 'dna-court-choices');
    const warning = alertBox();
    let available = [];
    const start = action('Call the court to order', () => {
      const players = [left, right].map(control => records.find(record => record.id === control.value));
      const selected = available.filter((_, index) => choices.querySelectorAll('input')[index].checked);
      courtReveal(players, selected, Number(votes.value));
    }, 'dna-primary');
    function refresh() {
      const a = records.find(record => record.id === left.value);
      const b = records.find(record => record.id === right.value);
      available = a !== b ? AuxDNASocial.court(a.analysis, b.analysis) : [];
      choices.replaceChildren(...available.map(item => {
        const box = checkbox(true);
        box.addEventListener('change', () => { start.disabled = !choices.querySelector(':checked'); });
        return field(item.name, box);
      }));
      start.disabled = !available.length;
      warning.textContent = available.length ? '' : a === b ? 'Choose two different listeners.' : 'These two profiles lack common evidence for a verdict.';
    }
    left.addEventListener('change', refresh);
    right.addEventListener('change', refresh);
    refresh();
    show(title('Aux Court', 'Two rotations enter. Your chosen categories decide the case.'),
      panel('Pick the opposing rotations', grid(field('First listener', left), field('Second listener', right), field('Optional jury ballots', votes)),
        text('p', 'Choose the categories you want to judge. Only traits supported by both profiles appear.'), choices, warning, actions(start)),
      action('Back to Aux DNA', landing));
  }

  function courtReveal(players, cases, votes) {
    const names = players.map(record => record.profile.nickname);
    let juryResults;
    function verdict() {
      const totals = [cases.filter(item => item.winner > 0).length, cases.filter(item => item.winner < 0).length];
      const winner = totals[0] === totals[1] ? null : totals[0] > totals[1] ? 0 : 1;
      const audience = node('div', 'dna-stack');
      function setJury(winners, counts) {
        juryResults = { winners, counts };
        audience.replaceChildren(text('strong', winners.length > 1 ? 'Split jury' : winners[0] + ' wins the jury'),
          text('p', counts.join('–') + ' ballots'));
        share.replaceChildren(courtCard());
      }
      function courtCard() {
        return AuxDNAShare.control({ label: 'Share verdict card', title: winner === null ? 'Split Decision' : 'The Bench Has Ruled',
          subtitle: 'Aux Court · ' + totals.join('–'), score: null, theme: 'gold', sample: players.some(record => record.sample), rows: cases.map(item => item.name),
          privateRows: [names.join(' × '), winner === null ? 'Statistical tie' : names[winner] + ' won the selected categories',
            ...(juryResults ? ['Jury · ' + juryResults.winners.join(' & ') + ' · ' + juryResults.counts.join('–')] : [])] });
      }
      const share = node('div', '', courtCard());
      if (votes) audience.append(jury(names, votes, setJury));
      show(title(winner === null ? 'Split Decision' : names[winner] + ' takes the case', 'Statistical verdict · ' + totals.join('–')),
        panel('The ruling', text('p', `${cases.length - totals[0] - totals[1]} tied categories. This verdict reflects only the criteria you selected.`),
          list(cases.map(item => `${item.name} · ${item.left}–${item.right}`))),
        ...(votes ? [panel('Audience verdict', audience)] : []), share,
        actions(action('Rematch', () => courtReveal(players, cases, votes)), action('Change judging categories', auxCourt), action('Back to Aux DNA', landing)));
    }
    function reveal(index) {
      const item = cases[index];
      const label = item.winner === 0 ? 'The bench calls a tie' : names[item.winner > 0 ? 0 : 1] + ' takes the round';
      show(title(item.name, `Category ${index + 1} of ${cases.length}`, 'AUX COURT · THE CASE'),
        grid(...players.map((record, i) => panel(names[i], text('p', record.analysis.archetypes[0]?.name ?? 'Your Rotation'),
          node('strong', 'dna-court-score', i ? item.right : item.left)))),
        panel(label, actions(action(index + 1 < cases.length ? 'Next category' : 'Read the verdict',
          () => index + 1 < cases.length ? reveal(index + 1) : verdict(), 'dna-primary'), action('Skip to verdict', verdict))));
    }
    reveal(0);
  }

  function guessHistory() {
    try { const entries = JSON.parse(localStorage.getItem(guessKey)); return Array.isArray(entries) ? entries : []; }
    catch { return []; }
  }

  function guessReplay(record) {
    const bank = AuxDNASocial.questions(record.profile.rows);
    const count = select(['5', '10', '15'], '5');
    for (const item of count.options) item.disabled = Number(item.value) > bank.length;
    const guest = edit('', 32);
    guest.placeholder = 'Friend';
    const scores = guessHistory().filter(item => item.profile === record.id).slice(0, 8);
    const start = action('Hand the device to your friend', () => quiz(Number(count.value), guest.value.trim() || 'Friend'), 'dna-primary');
    start.disabled = bank.length < 5;
    show(title('Guess My Replay', 'How well do they know your aux?'),
      panel(record.profile.nickname, ...(record.sample ? [text('p', 'Fictional demo profile')] : []),
        field('Friend nickname', guest), field('Questions', count),
        ...(start.disabled ? [text('p', 'Add more distinct Replay ranks or play counts to build five questions.')] : []), actions(start)),
      ...(scores.length ? [fold('Past challengers', list(scores.map(item => `${item.guest} · ${item.correct}/${item.total}`)))] : []),
      action('Back to profile', () => profileView(record)));
    function quiz(total, friend) {
      const picked = bank.slice(0, total);
      let correct = 0;
      let index = 0;
      function final() {
        const ratio = correct / picked.length;
        const verdict = ratio >= .9 ? 'Certified Day One' : ratio >= .7 ? 'You Know My Rotation' :
          ratio >= .4 ? 'You Barely Know My Aux' : 'Have We Ever Been in the Same Car?';
        let stored = false;
        try {
          localStorage.setItem(guessKey, JSON.stringify([{ profile: record.id, guest: friend, correct, total: picked.length }, ...guessHistory()].slice(0, 60)));
          stored = true;
        } catch { /* The result stays on the current screen. */ }
        show(title(verdict, `${friend} got ${correct} of ${picked.length} questions right.`),
          ...(!stored ? [text('p', 'This result could not be saved on this device.')] : []),
          AuxDNAShare.control({ label: 'Share quiz score', title: verdict, subtitle: `${correct}/${picked.length} · Guess My Replay`,
            score: null, theme: 'teal', sample: record.sample, rows: ['Think you know the rotation?'], nickname: friend }),
          actions(action('Challenge another friend', () => guessReplay(record), 'dna-primary'), action('Back to profile', () => profileView(record))));
      }
      function question() {
        const item = picked[index];
        const answer = choice => {
          const hit = choice === item.answer;
          if (hit) correct++;
          show(title(hit ? 'You knew that one' : 'The Replay says otherwise', item.answer, `ANSWER ${index + 1} / ${picked.length}`),
            panel('The receipts', text('p', item.evidence), action(index + 1 === picked.length ? 'See the verdict' : 'Next question',
              () => { index++; if (index === picked.length) final(); else question(); }, 'dna-primary')));
        };
        show(title(item.prompt, `Question ${index + 1} of ${picked.length}`, 'GUESS MY REPLAY'),
          panel('What did the Replay say?', actions(...item.choices.map(choice => action(choice, () => answer(choice))))),
          action('End quiz', () => guessReplay(record)));
      }
      question();
    }
  }

  function socialEmpty(heading, subtitle) {
    const status = alertBox();
    show(title(heading, subtitle), actions(action('Try With Sample Data', () => trySample(status), 'dna-primary'),
      action('Import a friend’s profile', importProfile), action('Back to Aux DNA', landing)), status);
  }

  function groupRoom() {
    const records = localProfiles();
    if (records.length < 3) {
      socialEmpty('Friend Group Aux Awards', 'Bring at least three profiles to the ceremony.');
      return;
    }
    const checks = records.map((record, i) => ({ record, box: checkbox(i < 3) }));
    const error = alertBox();
    const votes = select(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'], '0');
    show(title('Friend Group Aux Awards', 'Hand out trophies that come with receipts.'),
      panel('Invite your group', node('div', 'dna-court-choices', ...checks.map(({ record, box }) =>
        field(record.profile.nickname + (record.sample ? ' (fictional)' : ''), box))), field('Who Gets the Aux? · jury ballots', votes),
        error, actions(action('Open the ceremony', () => {
          const players = checks.filter(item => item.box.checked).map(item => item.record);
          if (players.length < 3) { error.textContent = 'Select at least three profiles.'; return; }
          ceremony(players, Number(votes.value));
        }, 'dna-primary'), action('Back to Aux DNA', landing))));
  }

  function ceremony(players, votes) {
    const awards = AuxDNASocial.groupAwards(players);
    let audience;
    let revealed = 0;
    const output = node('div', 'dna-stack');
    const share = node('div', '');
    function updateShare() {
      share.replaceChildren(AuxDNAShare.control({ label: 'Share group awards', title: 'Friend Group Aux Awards',
        subtitle: players.length + ' rotations entered', score: null, theme: 'gold', sample: players.some(record => record.sample), replacePublicRows: true,
        rows: awards.map(item => item.award).concat(audience ? ['Who Gets the Aux? · jury vote complete'] : []),
        privateRows: awards.map(item => item.award + ' · ' + item.winners.join(' & '))
          .concat(audience ? ['Who Gets the Aux? · ' + audience.join(' & ')] : []) }));
    }
    const next = action('Reveal next award', () => {
      const item = awards[revealed++];
      output.append(node('article', 'dna-trophy dna-verdict', text('h3', item.award),
        text('strong', item.winners.join(' & ')), text('p', `${item.value}/100 · ${item.metric} · ${item.assessed} profiles compared`)));
      next.hidden = revealed >= awards.length;
      if (next.hidden) updateShare();
    }, 'dna-primary');
    next.hidden = !awards.length;
    const audienceRoom = node('div', '');
    if (votes) audienceRoom.append(jury(players.map(record => record.profile.nickname), votes, (winners, counts) => {
      audience = winners;
      audienceRoom.replaceChildren(text('strong', winners.join(' & ')), text('p', 'Jury ballots · ' + counts.join('–')));
      if (revealed === awards.length) updateShare();
    }));
    if (!awards.length) updateShare();
    show(title('The Group Aux Ceremony', players.length + ' rotations on the ballot'),
      panel('Statistical awards', ...(awards.length ? [] : [text('p', 'No category has enough comparable profiles for a statistical trophy.')]), output, next),
      ...(votes ? [panel('Who Gets the Aux?', audienceRoom)] : []), share,
      actions(action('New ceremony', groupRoom), action('Back to Aux DNA', landing)));
  }

  function confessions(record) {
    const evidence = AuxDNASocial.rotation(record.profile, record.analysis).bits.slice(0, 5);
    const answers = ['The music is just that good', 'The numbers don’t tell the whole story', 'I have no regrets', 'Mind your business'];
    function round(index) {
      const item = evidence[index];
      if (!item) {
        show(title('The aux is yours', evidence.length ? 'Your defense has been entered into the record.' : 'Add more Replay evidence to unlock a confession.'),
          actions(action('Back to profile', () => profileView(record))));
        return;
      }
      const outcome = text('p', '');
      outcome.setAttribute('aria-live', 'polite');
      const next = action(index + 1 === evidence.length ? 'Close the case' : 'Next confession', () => round(index + 1), 'dna-primary');
      next.hidden = true;
      const reactions = [item.lines[0] + ' Fair defense.', 'Fair. The numbers still asked to be called as a witness.',
        item.lines[1] + ' You’re standing by it. Respect.', 'Motion granted. The aux remains yours. The receipts stay on the record.'];
      const options = answers.map((label, i) => action(label, () => {
        outcome.textContent = reactions[i];
        options.forEach(button => { button.disabled = true; });
        next.hidden = false;
      }));
      show(title(item.category, `Confession ${index + 1} of ${evidence.length}`, 'AUX CONFESSIONS'),
        panel('Explain yourself', text('p', item.evidence), actions(...options), outcome, next),
        action('Back to profile', () => profileView(record)));
    }
    round(0);
  }

  function quickPlay(record) {
    const modes = [['Impossible Cut', 'artist', 'impossible'], ['Start, Bench, Cut', 'artist', 'lineup'],
      ['Blind Rank Your Favorite Songs', 'song', 'blind'], ['Defend Your Favorite Artist', 'artist', 'defend']];
    const games = modes.filter(([, kind, mode]) =>
      AuxDNAChallenges.pool(record.profile.rows, kind).length >= AuxDNAChallenges.modes[mode].size)
      .map(([name, kind, mode]) => action(name, () =>
        challengeRound(record, mode, AuxDNAChallenges.lineup(record.profile.rows, kind, mode))));
    const questions = AuxDNASocial.predictions(record.profile, record.analysis);
    return panel('One more round?', actions(action('Aux Confessions', () => confessions(record), 'dna-primary'), ...games),
      ...questions.map((item, index) => predictionCard(item, index ? 'Predict your strongest trait' : 'Guess your listening stats')));
  }

  function editorialIdentity(record, story) {
    const data = record.analysis;
    const traits = new Map(data.metrics.map(item => [item.name, item.value]));
    const genre = data.genres[0]?.name;
    const leading = data.topArtists.slice(0, 3);
    const roots = data.topArtists.filter(name => /^(Rod Wave|Lil Poppa|NoCap|Rylo Rodriguez|YoungBoy Never Broke Again|Lil Durk)$/i.test(name));
    const minutes = record.profile.rows.filter(row => row.kind === 'artist' && row.minutes > 0).sort((a, b) => b.minutes - a.minutes);
    const track = story.track ?? data.favorites.song.find(row => row.rank === 1);
    const lead = minutes[0];
    const surprise = data.discoveries?.find(item => !track || !item.evidence.includes(track.title)) ?? data.discoveries?.[0];
    const verdict = story.bits.find(item => !track || !item.evidence.includes(track.title))?.lines[1] ?? story.twist?.lines[1];
    let identity = data.archetypes[0]?.name ?? 'Your Aux Identity';
    let theme = story.theme;
    let reason = data.archetypes[0]?.reason ?? data.commentary[0] ?? '';
    if (roots.length >= 2 && traits.get('Emotional rotation') >= 65 && traits.get('Melodic preferences') >= 65) {
      identity = 'The Pain Rap Connoisseur'; theme = 'street';
      reason = `${roots.slice(0, 3).join(', ')} put melody and street storytelling in the same lane on your aux.`;
    } else if (genre === 'R&B' && (data.moods.some(item => /late-night|chill/i.test(item.name)) || traits.get('Melodic preferences') >= 65)) {
      identity = 'The After-Hours Specialist'; theme = 'midnight';
      reason = `${leading.join(', ')} anchor your R&B rotation.`;
    } else if (['Afrobeats', 'Haitian Kompa', 'Dancehall'].includes(genre)) {
      identity = 'The International Aux Plug'; theme = 'summer';
      reason = `${leading.join(', ')} set the pace for your ${genre} rotation.`;
    } else if (traits.get('Underground appreciation') >= 40 && traits.get('Mainstream familiarity') <= 50) {
      identity = 'The Mixtape Scout'; theme = 'mixtape';
      reason = `${leading.join(', ')} lead a rotation with a documented independent and underground streak.`;
    } else if (traits.get('Nostalgia') >= 55 && genre === 'R&B') {
      identity = 'The Soul Archivist'; theme = 'soul';
    } else if (traits.get('Mainstream familiarity') >= 65) {
      identity = 'The Headliner Collector'; theme = 'luxury';
    } else if (data.archetypes.some(item => item.name === 'The Catalog Deep Diver')) {
      identity = 'The Certified Catalog Merchant'; theme = 'mixtape';
    } else if (traits.get('Storytelling appreciation') >= 70 && genre === 'Hip-Hop/Rap') {
      identity = 'The Street Poet'; theme = 'street';
    } else if (traits.get('Melodic preferences') >= 70 && traits.get('Energy preference') >= 65) {
      identity = 'The Melodic Menace';
    }
    const listeningStat = lead ? `${number(lead.minutes)} minutes with ${lead.title}` :
      track?.plays != null ? `${number(track.plays)} plays for “${track.title}”` :
        data.picks ? `${data.picks} picks in the submitted rotation` : '';
    const receipts = [listeningStat, track ? `Signature song: “${track.title}”` : ''].filter(Boolean);
    const score = data.overall;
    const ratingTitle = score == null ? 'Rating pending' : score >= 92 ? 'Somebody Give Them the Aux' :
      score >= 84 ? 'Aux Certified' : score >= 74 ? 'Solid Rotation, Questionable Decisions' : 'We Need to Have a Conversation';
    return { identity, theme, reason, receipts, track, surprise, verdict, ratingTitle,
      reaction: verdict ?? (score == null ? 'A few more picks will give the jury something to work with.' : reason),
      defining: leading.map(name => {
        const match = [data.spotlight, ...data.favorites.artist, ...(data.topArtistCards ?? [])]
          .find(item => item && input.normalize(item.title) === input.normalize(name) && item.artwork);
        return { name, artwork: match?.artwork };
      }) };
  }

  function verdictPanel(data, editorial) {
    return node('section', 'dna-taste-verdict dna-panel', rating(data.overall), node('div', 'dna-stack',
      text('small', 'TASTE RATING'), text('h2', editorial.ratingTitle), text('p', data.overall >= 84 ? 'The aux stays with you for the next round.' :
        data.overall == null ? 'A few more picks will give the jury something to work with.' : 'The group chat has room for an appeal.')));
  }

  function identityCard(record, story, editorial) {
    const data = record.analysis;
    const { identity, theme, ratingTitle, track, surprise, verdict, defining, receipts } = editorial;
    const features = [
      track && { label: 'Signature song', value: track.title },
      surprise && { label: 'Biggest surprise', value: surprise.headline + ' · ' + surprise.stat },
      receipts[0] && { label: 'Listening receipt', value: receipts[0] },
      verdict && { label: 'Final word', value: verdict },
    ].filter(Boolean);
    const publicFeatures = [
      { label: 'Aux reputation', value: story.reputation },
      ...(story.trait ? [{ label: 'Signature trait', value: story.trait }] : []),
    ];
    const share = AuxDNAShare.control({
      label: 'Share identity card', title: identity, subtitle: ratingTitle, nickname: record.profile.nickname,
      theme, score: data.overall, privateScore: true, sample: record.sample, artists: defining, features, publicFeatures,
      rows: publicFeatures.map(item => item.value),
      privateRows: [defining.map(item => item.name).join(' · '), ...features.map(item => item.value)].filter(Boolean),
    });
    return node('section', 'dna-cover-studio',
      ...(defining.length ? [node('div', 'dna-cover-credits', ...defining.map(item =>
        node('div', 'dna-stack', artTile({ title: item.name, artwork: item.artwork }), text('strong', item.name))))] : []),
      share);
  }

  function roastRoom(record) {
    const story = AuxDNASocial.rotation(record.profile, record.analysis);
    const intensity = select([{ value: '0', label: 'Friendly' }, { value: '1', label: 'Group Chat' },
      { value: '2', label: 'No Mercy' }], '0');
    const output = node('div', 'dna-stack');
    function render() {
      const voices = story.bits.map(({ category, evidence, lines }) =>
        node('article', 'dna-roast-line', text('small', category), text('h3', lines[Number(intensity.value)]),
          fold('Show receipts', text('p', evidence))));
      output.replaceChildren(...(voices.length ? voices : [text('p', 'Add counted songs or artist minutes to give the roast some receipts.')]),
        ...(voices.length ? [AuxDNAShare.control({ label: 'Share roast card', title: 'Roast My Rotation',
          subtitle: intensity.selectedOptions[0].textContent, theme: story.theme, nickname: record.profile.nickname,
          score: null, sample: record.sample, rows: ['The group chat has entered the booth.'],
          privateRows: story.bits.slice(0, 5).map(item => item.lines[Number(intensity.value)]) })] : []));
    }
    intensity.addEventListener('change', render);
    render();
    show(title('Roast My Rotation', 'Choose how loud the group chat gets.'), panel('Pick the intensity',
      field('Roast intensity', intensity), output), actions(action('Back to profile', () => profileView(record))));
  }

  function rotationFlags(story, data, featured) {
    const bits = new Map(story.bits.map(item => [item.category, item]));
    const discoveries = data.discoveries ?? [];
    const others = (data.artistSurprises ?? []).filter(item => item.name !== featured?.name);
    const ranked = others.find(item => item.kind === 'ranking');
    const regional = others.find(item => item.kind === 'genre' || item.kind === 'discovery');
    const catalog = others.find(item => item.kind === 'catalog');
    const played = discoveries.find(item => item.type === 'The Stat Nobody Expected');
    const narrow = bits.get('Comfort zone');
    const flags = [
      played && ['red', 'The repeat button is filing a grievance.', played],
      ranked && ['green', 'The charts can have their opinion. You have yours.', ranked, 'You stand on your picks.'],
      regional && ['green', 'You read past the headliners.', regional, 'That’s a name worth staying for.'],
      catalog && ['green', 'You went looking for the liner notes.', catalog, 'One single was never going to cover it.'],
      !played && narrow && data.genres[0]?.value >= 80 && ['red', 'The second genre is still on the waitlist.', narrow],
      !catalog && !regional && bits.get('Catalog addiction') && ['green', 'One single was never going to cover it.', bits.get('Catalog addiction')],
    ].filter(Boolean);
    return flags.length ? [node('div', 'dna-flag-grid', ...flags.map(([kind, headline, item, reaction]) => {
      const visible = plainListeningCopy(item.evidence);
      const alreadyNamed = item.name && input.normalize(visible).startsWith(input.normalize(item.name) + ' ');
      const description = [item.name && !alreadyNamed ? item.name + ' — ' + visible : visible, reaction].filter(Boolean).join(' ');
      const detail = visible !== item.evidence ? fold('How we know', text('p', item.evidence)) : null;
      detail?.classList.add('dna-flag-evidence');
      const card = node('article', 'dna-rotation-flag', text('small', kind === 'red' ? '⚑ Red flag' : '✦ Green flag'),
        text('h3', headline), text('p', description), ...(detail ? [detail] : []));
      card.dataset.tone = kind;
      return card;
    }))] : [text('p', 'Add counted songs or ranked picks to surface more rotation habits.')];
  }

  function profileView(record) {
    const data = record.analysis;
    const message = alertBox();
    const previous = saved.find(item => item.id === record.id);
    const isSaved = Boolean(previous);
    const priorAwards = new Set(previous?.earnedAwards ?? []);
    const earned = (data.awards ?? []).map(award => award.id);
    const unlocked = new Set(earned.filter(id => !priorAwards.has(id)));
    const archive = archiveFingerprint(record, previous);
    const save = action(isSaved ? 'Save profile changes' : 'Save profile on this device', () => {
      if (!isSaved && saved.length >= 24 && !saved.some(item => item.id === record.id)) {
        message.textContent = 'The local library is full. Delete a profile before saving another.';
        return;
      }
      const next = [{ ...record, fingerprintHistory: archive, earnedAwards: [...new Set([...priorAwards, ...earned])] }, ...saved.filter(item => item.id !== record.id)];
      if (store(next)) { message.textContent = 'Saved on this device.'; save.disabled = true; }
      else message.textContent = 'Local storage could not save this profile.';
    }, 'dna-primary');
    const story = AuxDNASocial.rotation(record.profile, data);
    const editorial = editorialIdentity(record, story);
    const motion = checkbox(skipReveal());
    motion.addEventListener('change', () => {
      try { localStorage.setItem(motionKey, String(motion.checked)); } catch { /* Keep the active view usable. */ }
      root.classList.toggle('dna-quiet', motion.checked);
    });
    const surprises = data.artistSurprises ?? [];
    const spotlight = surprises.find(item => item.kind === 'genre') ?? surprises.find(item => item.kind === 'discovery') ?? surprises[0];
    const discoveries = data.discoveries ?? [];
    const leadDiscovery = discoveries.find(item => ['The Unexpected Carry', 'The Silent MVP', 'The Hidden Obsession'].includes(item.type)) ?? discoveries[0];
    const hero = node('header', 'dna-results-hero',
      node('div', 'dna-stack', text('small', 'AUX DNA · ' + record.profile.source), text('h1', editorial.identity),
        text('p', record.profile.nickname + (record.profile.period ? ' · ' + record.profile.period : '')),
        text('p', plainListeningCopy(editorial.reason))),
      ...(spotlight ? [node('div', 'dna-results-spotlight',
        artTile({ title: spotlight.name, artwork: spotlight.artwork }),
        text('small', 'Rotation spotlight'), text('strong', spotlight.name), text('p', spotlight.reaction))] : []));
    hero.dataset.palette = editorial.theme;
    show(hero, ...(record.sample ? [text('p', 'Fictional demo profile · Listening numbers were made for this demonstration.')] : []),
      actions(action('Roast My Rotation', () => roastRoom(record), 'dna-primary'), action('Guess My Replay', () => guessReplay(record)),
        action('Aux Court', auxCourt), action('Group Aux Awards', groupRoom), action('Compare With a Friend', compareScreen)),
      node('div', 'dna-editorial-grid', verdictPanel(data, editorial), identityCard(record, story, editorial)),
      panel('Musical red and green flags', ...rotationFlags(story, data, spotlight)),
      quickPlay(record),
      fold('More about your listening identities', archetypes(data)),
      panel('Musical fingerprint', fingerprintView(data), AuxDNAShare.control({
        label: 'Share fingerprint', title: editorial.identity, subtitle: 'Aux DNA · ' + story.reputation,
        theme: editorial.theme, score: null, nickname: record.profile.nickname, sample: record.sample, rows: story.trait ? [story.trait] : [],
        privateRows: (data.fingerprint?.characteristics ?? []).filter(item => item.value != null)
          .sort((a, b) => b.value - a.value).slice(0, 6).map(item => `${item.name} · ${item.value}/100 · ${item.confidence}`),
      })),
      ...(data.discoveries?.length ? [panel('What your recap didn’t tell you', discoveryCard(leadDiscovery),
        ...(data.discoveries.length > 1 ? [fold('Explore more discoveries', ...discoveries.filter(item => item !== leadDiscovery).map(item => discoveryCard(item)))] : []))] : []),
      ...artistSurprisePanel(data.artistSurprises, spotlight),
      panel('What stands out', personalityView(data, story)),
      ...(data.recognition?.standout.length ? [panel('Beyond the Charts',
        ...data.recognition.standout.map(item => node('article', 'dna-flag', text('strong', item.name),
          text('small', [item.tier, item.scene].filter(Boolean).join(' · ')),
          text('p', [item.rank ? `#${item.rank} in your submitted artist chart` : '', item.minutes != null ? `${number(item.minutes)} minutes` : '',
            item.creditCount ? `${item.creditCount} distinct track or album credits` : '',
            item.outranks.length ? 'Ahead of ' + item.outranks.join(' and ') + ' in the same recap' : ''].filter(Boolean).join(' · ')))),
        fold('How we know', text('p', `Recognition tiers are approximate. ${data.recognition.classifiedWeight ?? 0}% of weighted artist credits could be classified.`)))] : []),
      panel('Music taste awards', awardView(data, unlocked)),
      panel('Your Aux DNA challenges', challengeLaunch(record)),
      actions(...(record.sample ? [] : [save, action('Edit profile', () => editor(structuredClone(record.profile), record.id)),
        action('Add screenshots', () => editor(structuredClone(record.profile), record.id, 'screenshots')),
        action('Export sanitized profile', () => {
          const profile = analysisPayload(record.profile);
          const { rows, genres, ranked } = profile;
          AuxDNAImports.download({ type: 'aux-dna-profile-v1', profile: { nickname: 'Friend', source: 'Manual profile', genres, ranked,
            rows: rows.map(({ minutes, plays, ...row }) => row) } });
        })]),
        action('Saved profiles', library), field('Skip reveal and animations', motion)), message,
      fold('Imported music and original rankings', grid(...input.kinds.map(kind => panel('Top ' + titles[kind].toLowerCase(), profileCollection(data.favorites[kind], kind))),
        ...(data.topArtistCards?.length ? [panel('Artists estimated from ' + (data.artistEstimateSource === 'album' ? 'albums' : 'songs'),
          text('p', 'Based on submitted credits. Each collaboration shares the same listening weight.'), profileCollection(data.topArtistCards, 'artist'))] : []))),
      grid(panel('Genre mix', interactiveMix(data.genres, 'genre')), panel('Mood mix', interactiveMix(data.moods, 'mood'))),
      panel('Your Alternate Universe', alternateView(data)),
      fold('Compare saved listening periods', fingerprintHistory(archive)),
      panel('Recommendations', recommendations(data.recommendations)),
      fold('Listening statistics and methodology', text('p', `${data.picks} distinct picks · ${data.matched} direct catalog matches · ${data.confidence}.`),
        ...(data.metadataCounts ? [text('p', `${data.metadataCounts.genre} genre-tagged picks · ${data.metadataCounts.artistFallback} using credited-artist metadata.`)] : []),
        ...(data.listening.reportedPlays !== undefined ? [text('p', number(data.listening.reportedPlays) + ' total plays reported.')] : []),
        text('p', data.listening.reportedMinutes === undefined ? 'Total listening minutes were not supplied.' : `${number(data.listening.reportedMinutes, 1)} total minutes reported.`),
        ...(data.listening.frequencyField ? [text('p', `Measured category · ${data.listening.frequencyCategory} ${data.listening.frequencyField}.`)] : []),
        ...input.kinds.flatMap(kind => Object.entries(data.frequencyTotals?.[kind] ?? {}).map(([measure, info]) =>
          text('p', `${titles[kind]} · ${number(info.total, 1)} ${measure} across ${info.entries} entries with reported counts.`))),
        ...data.metrics.map(item => node('div', 'dna-stack', meter(item.name, item.value), text('p', (item.evidence ? `${item.confidence} evidence · ${item.evidence.observed} of ${item.evidence.denominator} picks assessed. ` : '') + item.explanation))),
        text('h3', 'Era breakdown'), distribution(data.eras), list(data.unavailable)),
      fold('How the taste rating works', ...data.components.map(item => meter(item.name, item.value)),
        text('p', 'Averages available artist variety, catalog exploration, and genre breadth on an entertainment scale. Each contributes once.'),
        text('p', 'Artist loyalty and Preference Alignment describe separate behaviors. Discovery and consistency over time require comparable listening periods. Community rarity is unavailable.')),
      actions(action('Back to Aux DNA', landing)));
  }

  function library() {
    saved = load();
    const status = alertBox();
    show(title('Saved on this device', 'Open, edit, or compare the profiles you have chosen to keep.'),
      panel('Local profiles', ...(saved.length ? saved.map(item => node('article', 'dna-library-row',
        node('div', '', text('strong', item.profile.nickname), text('small', item.analysis.archetypes[0]?.name ?? item.profile.source)),
        actions(action('Open', async () => {
          if (item.analysis.recognition?.version === 2 && item.analysis.recommendationVersion === 1) { profileView(item); return; }
          const active = scene;
          try {
            const analysis = await api('analyze', analysisPayload(item.profile));
            if (active === scene) profileView({ ...item, analysis });
          } catch (error) { if (active === scene) status.textContent = error.message; }
        }), action('Edit', () => editor(structuredClone(item.profile), item.id)),
          action('Delete', () => {
            if (!confirm(`Delete ${item.profile.nickname} from this device?`)) return;
            if (store(saved.filter(record => record.id !== item.id))) library();
            else status.textContent = 'Local storage could not delete this profile.';
          })))) : [text('p', 'Save your first profile to start a local library.')]),
      status, actions(action('Create a profile', () => editor(blank()), 'dna-primary'), action('Import a profile', importProfile),
        action('Compare or find a twin', compareScreen), action('Back to Aux DNA', landing))));
  }

  function importProfile() {
    const status = alertBox();
    const picker = edit('', 0, 'file');
    picker.accept = '.json,application/json';
    picker.addEventListener('change', async () => {
      const file = picker.files[0];
      if (!file) return;
      const active = scene;
      try {
        if (file.size > 512000) throw new Error('The profile file exceeds 512 KB.');
        const value = JSON.parse(await file.text());
        if (active !== scene) return;
        if (value?.type !== 'aux-dna-profile-v1' || !value.profile || !Array.isArray(value.profile.rows) ||
          value.profile.rows.length > input.maxRows) throw new Error('Choose a sanitized Aux DNA profile export.');
        const profile = value.profile;
        const draft = { ...blank(), nickname: typeof profile.nickname === 'string' ? profile.nickname.slice(0, 40) : '',
          source: input.sources.includes(profile.source) ? profile.source : input.sources[0],
          period: typeof profile.period === 'string' ? profile.period.slice(0, 60) : '',
          ranked: profile.ranked !== false, roast: profile.roast === true,
          minutes: Number.isFinite(profile.minutes) ? profile.minutes : undefined,
          plays: Number.isInteger(profile.plays) ? profile.plays : undefined,
          genres: Array.isArray(profile.genres) ? profile.genres.filter(item => genres.includes(item)) : [],
          rows: profile.rows.filter(row => row && input.kinds.includes(row.kind) && input.bounded(row.title, 120))
            .map(row => ({ kind: row.kind, title: row.title, ...(input.bounded(row.artist, 120) && row.kind !== 'artist' ? { artist: row.artist } : {}),
              plays: Number.isInteger(row.plays) ? row.plays : undefined, minutes: Number.isFinite(row.minutes) ? row.minutes : undefined,
              recap: input.bounded(row.recap, 100) ? row.recap : undefined,
              rank: Number.isInteger(row.rank) && row.rank >= 1 && row.rank <= input.limits[row.kind] ? row.rank : undefined,
              id: typeof row.id === 'string' || row.id === null ? row.id : undefined })) };
        editor(draft);
      } catch (error) { status.textContent = error.message; }
    });
    show(title('Import a saved Aux DNA profile', 'Review the picks on this device before analyzing them.'),
      panel('Profile file', field('Sanitized profile JSON', picker), status, action('Back', library)));
  }

  function displayComparison(left, right, result) {
    const detail = (heading, values) => panel(heading, list(values));
    const share = AuxDNAShare.control({
      title: result.label ?? 'Aux DNA Compatibility', subtitle: 'Two rotations compared',
      score: result.score, sample: left.sample || right.sample, rows: [`Confidence: ${result.confidence}`, result.sharedGenres.join(' / ')].filter(Boolean),
    });
    const shared = result.sharedArtists[0];
    const [leftPick, rightPick] = result.unique.map(items => items[0]);
    const strongest = result.similarities?.[0];
    const toughest = result.differences?.[0];
    const debate = [
      shared ? `No argument on ${shared}. Both rotations brought receipts.` : leftPick && rightPick ?
        `One aux, two opening acts: ${leftPick} versus ${rightPick}.` : null,
      strongest && toughest && strongest !== toughest ? `You agree most on ${strongest.toLowerCase()}. Save ${toughest.toLowerCase()} for the ride home.` : null,
      leftPick && rightPick ? `Who gets the first song: ${leftPick} or ${rightPick}?` : null,
    ].filter(Boolean);
    show(title(result.label ?? 'More evidence needed', left.profile.nickname + ' × ' + right.profile.nickname, 'AUX DNA / MUSIC COMPATIBILITY'),
      ...(debate.length ? [panel('Settle this in the group chat', list(debate))] : []),
      grid(panel('Musical compatibility', result.score === null ? text('p', 'There are too few comparable preferences for a numeric score.') : rating(result.score),
        text('p', `${result.confidence} confidence · ${result.coverage}% of comparison weights available.`),
        text('p', `Profile completeness · ${result.completeness[0]}% / ${result.completeness[1]}%`)),
      panel('How you connect', ...result.components.map(item => meter(item.name, item.similarity)), text('p', 'This compares musical preferences.'))),
      grid(detail('Shared artists', result.sharedArtists), detail('Shared songs', result.sharedSongs),
        detail('Shared albums', result.sharedAlbums ?? []), detail('Shared genres', result.sharedGenres),
        detail('Shared subgenres', result.sharedSubgenres ?? []), detail('Shared moods', result.sharedMoods),
        detail(`${left.profile.nickname}’s distinctive artists`, result.unique[0]), detail(`${right.profile.nickname}’s distinctive artists`, result.unique[1]),
        detail('Strongest similarities', result.similarities ?? []), detail('Biggest differences', result.differences), detail('Tracks to exchange', result.exchange.length ? result.exchange : result.unique.flat()),
        detail('Playlist suggestions', result.playlist)),
      ...([left, right].every((_, index) => result.unique[index].length) ? [panel('Friend face-off',
        action('Play a head-to-head', () => {
          const [a, b] = result.unique.map(items => items[0]);
          const vote = chosen => {
            show(title(chosen + ' takes the aux', 'A pick drawn from one friend’s distinctive favorites.'),
              actions(action('Back to comparison', () => displayComparison(left, right, result))));
          };
          show(title('Friend face-off', 'Which artist gets the aux?'), panel('Choose one', actions(action(a, () => vote(a)), action(b, () => vote(b)))));
        }))] : []),
      share, actions(action('Compare more profiles', compareScreen), action('Back to Aux DNA', landing)));
  }
  function compareScreen() {
    const records = localProfiles();
    if (records.length < 2) {
      show(title('Compare music taste', 'Save at least two profiles on this device to find a match.'),
        actions(action('Create a profile', () => editor(blank())), action('Import a friend’s profile', importProfile), action('Back', library)));
      return;
    }
    const names = records.map(({ id, profile }) => ({ value: id, label: profile.nickname }));
    const base = select(names, records[0].id);
    const opponent = select(names, records[1].id);
    const status = alertBox();
    const output = node('div', 'dna-stack');
    const controls = [];
    async function run(task) {
      const active = scene;
      controls.forEach(control => { control.disabled = true; });
      output.replaceChildren();
      status.textContent = 'Comparing rotations…';
      try { await task(() => active === scene); if (active === scene) status.textContent = ''; }
      catch (error) { if (active === scene) status.textContent = error.message; }
      finally { controls.forEach(control => { control.disabled = false; }); }
    }
    controls.push(action('Compare profiles', () => run(async current => {
      if (base.value === opponent.value) throw new Error('Choose two different profiles.');
      const entries = [base, opponent].map(control => records.find(record => record.id === control.value));
      const result = await api('compare', { profiles: entries.map(item => analysisPayload(item.profile)) });
      if (current()) displayComparison(...entries, result);
    }), 'dna-primary'));
    controls.push(action('Find your musical twin', () => run(async current => {
      const selected = records.find(item => item.id === base.value);
      const candidates = records.filter(item => item.id !== selected.id);
      const results = [];
      for (let i = 0; i < candidates.length && current(); i += 2) {
        const batch = candidates.slice(i, i + 2);
        const response = await api('match', { profile: analysisPayload(selected.profile),
          candidates: batch.map(item => analysisPayload(item.profile)) });
        results.push(...response.matches.map(match => ({ match, record: batch[match.index] })));
      }
      if (!current()) return;
      results.sort((a, b) => (b.match.score ?? -1) - (a.match.score ?? -1) || b.match.coverage - a.match.coverage);
      output.append(panel('Closest profiles on this device', ...results.map(({ match, record }, i) => node('article', 'dna-library-row',
        node('div', '', text('strong', `#${i + 1} · ${record.profile.nickname}`),
          text('p', `${match.score === null ? 'More evidence needed' : match.score + '% · ' + match.label} · ${match.confidence}`),
          text('p', [match.sharedArtists.join(', '), match.sharedGenres.join(', '), match.sharedMoods.join(', ')].filter(Boolean).join(' / ')),
          text('small', match.differences.length ? 'Differences · ' + match.differences.join(', ') : 'Limited comparison evidence')),
        action('Open comparison', () => displayComparison(selected, record, match))))));
    })));
    show(title('Compare your rotations', 'Compare two profiles or rank every other profile saved on this device.'),
      panel('Choose profiles', grid(field('Your profile', base), field('Compare with', opponent)), status, actions(...controls)),
      output, action('Back', library));
  }
  async function open() {
    root.hidden = false;
    dashboard.hidden = true;
    nav.setAttribute('aria-current', 'location');
    document.body.classList.add('dna-open');
    if (genres) { landing(); return; }
    show(title('Aux DNA', 'Opening the studio…'));
    const active = scene;
    try {
      const response = await fetch('/api/categories');
      if (!response.ok) throw new Error('Could not load catalog genres.');
      genres = (await response.json()).genres.filter(genre => genre !== 'All genres');
      if (active === scene) landing();
    } catch (error) {
      if (active === scene) show(title('Aux DNA', error.message), action('Try again', open), action('Return Home', () => { location.hash = 'home'; }));
    }
  }
  function route() {
    if (location.hash === '#aux-dna') { if (root.hidden) open(); }
    else if (!root.hidden) leave();
  }
  window.addEventListener('hashchange', route);
  route();
})();
