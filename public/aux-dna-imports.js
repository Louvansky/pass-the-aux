'use strict';

const AuxDNAImports = (() => {
  const input = typeof module === 'undefined' ? AuxDNAInput : require('./aux-dna-input');
  function parseCsv(text) {
    const table = [];
    const first = text.split(/\r?\n/, 1)[0];
    const separator = first.includes('\t') ? '\t' : first.includes(';') && !first.includes(',') ? ';' : ',';
    let row = [];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (char === '"') {
        if (quoted && text[i + 1] === '"') { cell += '"'; i++; }
        else quoted = !quoted;
      } else if (!quoted && (char === separator || char === '\n')) {
        row.push(cell.replace(/\r$/, ''));
        cell = '';
        if (char === '\n') { table.push(row); row = []; }
      } else cell += char;
    }
    if (quoted) throw new Error('The CSV has an unfinished quoted value.');
    row.push(cell.replace(/\r$/, ''));
    if (row.some(Boolean)) table.push(row);
    const header = table.shift()?.map(cell => input.normalize(cell));
    if (!header?.some(key => ['title', 'track', 'track name', 'song', 'artist', 'artist name', 'album', 'album name', 'song name', 'content name'].includes(key))) {
      throw new Error('CSV needs a header with artist, track, title, or album columns.');
    }
    return table.filter(row => row.some(Boolean)).map(row => Object.fromEntries(header.map((key, i) => [key, row[i]])));
  }
  function eventDay(entry) {
    const stamp = entry.ts ?? entry.endTime ?? entry.timestamp ?? entry.date?.uts ?? entry.date ??
      entry['event start timestamp'] ?? entry['event end timestamp'] ?? entry['end time'] ?? entry['played at'] ?? entry['play date'];
    if (typeof stamp !== 'string' && typeof stamp !== 'number') return undefined;
    const iso = String(stamp).match(/^((?:19|20)\d{2}-\d{2}-\d{2})/);
    if (iso && !Number.isNaN(Date.parse(iso[1]))) return iso[1];
    if (/^\d{10}(?:\d{3})?$/.test(String(stamp))) {
      const number = Number(stamp);
      return new Date(String(stamp).length === 10 ? number * 1000 : number).toISOString().slice(0, 10);
    }
  }

  function parseHistory(text, csv, range = {}) {
    const parsed = csv ? parseCsv(text) : JSON.parse(text);
    const entries = Array.isArray(parsed) ? parsed : parsed?.recenttracks?.track ?? parsed?.tracks ?? parsed?.items ?? parsed?.history;
    if (!Array.isArray(entries) || !entries.length || entries.length > 200000) throw new Error('Choose a supported history array with 1–200,000 records.');
    let skipped = 0;
    const available = [];
    const dates = new Set();
    const events = new Set();
    let outside = 0;
    let repeatedEvents = 0;
    for (const entry of entries) {
      if (!entry || typeof entry !== 'object') { skipped++; continue; }
      const spotify = typeof entry.master_metadata_track_name === 'string' || typeof entry.trackName === 'string';
      const day = eventDay(entry);
      if (day) dates.add(day);
      if ((range.from || range.to) && (!day || range.from && day < range.from || range.to && day > range.to)) {
        outside++;
        continue;
      }
      const apple = ['song name', 'content name'].some(key => typeof entry[key] === 'string') &&
        ['event start timestamp', 'event end timestamp', 'play duration milliseconds', 'play duration ms'].some(key => entry[key] != null);
      const lastFm = typeof entry.name === 'string' && entry.artist?.['#text'];
      const kind = input.kinds.includes(entry.kind ?? entry.type) ? entry.kind ?? entry.type : undefined;
      const artist = entry.master_metadata_album_artist_name ?? entry.artistName ?? entry['artist name'] ?? entry.artist?.['#text'] ??
        entry.artist?.name ?? entry.artist;
      const track = entry.master_metadata_track_name ?? entry.trackName ?? entry.track ?? entry['track name'] ?? entry['song name'] ?? (apple ? entry['content name'] : undefined) ?? entry.song ??
        (lastFm ? entry.name : undefined);
      const album = entry.album?.['#text'] ?? entry['album name'] ?? entry.album;
      const title = entry.title ?? track ?? album ?? artist;
      const type = kind ?? (track || (entry.title && artist && !album) ? 'song' : album ? 'album' : 'artist');
      if (!input.bounded(title, 120) || !input.kinds.includes(type)) { skipped++; continue; }
      const plays = entry.plays ?? entry.playcount ?? entry['play count'] ?? entry.playCount ?? ((spotify || lastFm || apple) ? 1 : undefined);
      const ms = entry.ms_played ?? entry.msPlayed ?? entry['play duration milliseconds'] ?? entry['play duration ms'];
      const mins = entry.minutes ?? entry['listening minutes'] ?? (ms != null ? Number(ms) / 60000 : undefined);
      const row = { kind: type, title: title.trim() };
      const rank = Number(entry.rank);
      if (Number.isInteger(rank) && rank >= 1 && rank <= input.limits[type]) row.rank = rank;
      if (type !== 'artist' && input.bounded(artist, 120)) row.artist = artist.trim();
      if (plays != null && plays !== '' && Number.isInteger(Number(plays)) && Number(plays) >= 0) row.plays = Number(plays);
      if (mins != null && mins !== '' && Number.isFinite(Number(mins)) && Number(mins) >= 0) row.minutes = Number(mins);
      const timestamp = entry.ts ?? entry.endTime ?? entry.date?.uts ?? entry['event start timestamp'] ?? entry['event end timestamp'];
      if ((spotify || apple || lastFm) && timestamp && day) {
        const event = [timestamp, input.identity(row), ms].join('|');
        if (events.has(event)) { repeatedEvents++; continue; }
        events.add(event);
      }
      available.push(row);
    }
    if (!available.length) throw new Error(outside ? 'No dated music records match that range.' : 'No supported music records were found. Try a numbered list or a CSV.');
    const combined = input.dedupe(available, true);
    const sorted = [...combined.rows].sort((a, b) => (b.plays ?? 0) - (a.plays ?? 0) || (b.minutes ?? 0) - (a.minutes ?? 0));
    const rows = input.kinds.flatMap(kind => sorted.filter(row => row.kind === kind).slice(0, input.limits[kind]).map(row => ({
      ...row,
      ...(row.plays !== undefined ? { plays: Math.min(1e8, row.plays) } : {}),
      ...(row.minutes !== undefined ? { minutes: Math.min(1e8, Math.round(row.minutes * 100) / 100) } : {}),
    })));
    const calendar = [...dates].sort();
    const period = range.from || range.to ? `${range.from || calendar[0]} to ${range.to || calendar.at(-1)}` :
      calendar.length ? `${calendar[0]} to ${calendar.at(-1)}` : undefined;
    return { rows, period, dates: calendar.length ? { first: calendar[0], last: calendar.at(-1) } : undefined,
      notices: [`${available.length} music records read locally.`, ...(outside ? [`${outside} records outside the selected period or without dates were excluded.`] : []),
        ...(repeatedEvents ? [`${repeatedEvents} duplicate listening events ignored.`] : []),
        ...(skipped ? [`${skipped} unsupported records skipped.`] : []), ...(combined.duplicates ? ['Repeated history records were grouped.'] : []),
        ...(rows.length < sorted.length ? ['Preview limited to the top 100 artists, 200 songs, and 100 albums.'] : [])] };

  }
  function fileControl(receive) {
    const root = document.createElement('div');
    root.className = 'dna-stack';
    const label = document.createElement('label');
    label.className = 'dna-field';
    label.textContent = 'Import CSV or JSON locally';
    const file = document.createElement('input');
    file.type = 'file';
    file.accept = '.csv,.tsv,.json,application/json,text/csv';
    const rangeControls = document.createElement('div');
    rangeControls.className = 'dna-actions';
    rangeControls.hidden = true;
    const info = textElement('p', '');
    info.setAttribute('role', 'status');
    const from = document.createElement('input');
    const to = document.createElement('input');
    from.type = to.type = 'date';
    const dateLabel = (caption, control) => {
      const element = document.createElement('label');
      element.className = 'dna-field';
      element.append(caption, control);
      return element;
    };
    let source;
    let turn = 0;
    const apply = gameButton('Preview selected period', () => {
      if (!source) return;
      try {
        if (from.value && to.value && from.value > to.value) throw new Error('Choose a start date before the end date.');
        const result = parseHistory(source.raw, source.csv, { from: from.value, to: to.value });
        receive(result);
        info.textContent = 'Selected period added to the review.';
        source = undefined;
        rangeControls.hidden = true;
      } catch (error) { info.textContent = error.message; }
    });
    rangeControls.append(dateLabel('Start date', from), dateLabel('End date', to), apply);
    file.addEventListener('change', async () => {
      const selection = file.files[0];
      if (!selection) return;
      const active = ++turn;
      source = undefined;
      rangeControls.hidden = true;
      info.textContent = 'Reading this file on your device…';
      try {
        if (selection.size > 12 * 1024 * 1024) throw new Error('Choose a history file under 12 MB.');
        const raw = await selection.text();
        const csv = /\.(csv|tsv)$/i.test(selection.name);
        if (!file.isConnected || active !== turn) return;
        const result = parseHistory(raw, csv);
        if (result.dates) {
          source = { raw, csv };
          from.min = to.min = from.value = result.dates.first;
          from.max = to.max = to.value = result.dates.last;
          rangeControls.hidden = false;
          info.textContent = 'Choose the listening period to include, then preview it.';
        } else {
          receive(result);
          info.textContent = 'No dates found. The available music entries are in the review.';
        }
      } catch (error) {
        if (file.isConnected && active === turn) info.textContent = error instanceof SyntaxError ? 'This file is not valid JSON.' : error.message;
      } finally { if (active === turn) file.value = ''; }
    });
    label.append(file);
    root.append(label, info, rangeControls);
    return root;
  }
  function download(value) {
    const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'aux-dna-profile.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return { parseCsv, parseHistory, fileControl, download };
})();

if (typeof module !== 'undefined') module.exports = AuxDNAImports;
