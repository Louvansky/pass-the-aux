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
    if (!header?.some(key => ['title', 'track', 'track name', 'song', 'artist', 'artist name', 'album', 'album name'].includes(key))) {
      throw new Error('CSV needs a header with artist, track, title, or album columns.');
    }
    return table.filter(row => row.some(Boolean)).map(row => Object.fromEntries(header.map((key, i) => [key, row[i]])));
  }
  function parseHistory(text, csv) {
    const parsed = csv ? parseCsv(text) : JSON.parse(text);
    const entries = Array.isArray(parsed) ? parsed : parsed?.recenttracks?.track ?? parsed?.tracks ?? parsed?.items ?? parsed?.history;
    if (!Array.isArray(entries) || !entries.length || entries.length > 200000) throw new Error('Choose a supported history array with 1–200,000 records.');
    let skipped = 0;
    const available = [];
    for (const entry of entries) {
      if (!entry || typeof entry !== 'object') { skipped++; continue; }
      const spotify = typeof entry.master_metadata_track_name === 'string' || typeof entry.trackName === 'string';
      const lastFm = typeof entry.name === 'string' && entry.artist?.['#text'];
      const kind = input.kinds.includes(entry.kind ?? entry.type) ? entry.kind ?? entry.type : undefined;
      const artist = entry.master_metadata_album_artist_name ?? entry.artistName ?? entry['artist name'] ?? entry.artist?.['#text'] ??
        entry.artist?.name ?? entry.artist;
      const track = entry.master_metadata_track_name ?? entry.trackName ?? entry.track ?? entry['track name'] ?? entry.song ??
        (lastFm ? entry.name : undefined);
      const album = entry.album?.['#text'] ?? entry['album name'] ?? entry.album;
      const title = entry.title ?? track ?? album ?? artist;
      const type = kind ?? (track || (entry.title && artist && !album) ? 'song' : album ? 'album' : 'artist');
      if (!input.bounded(title, 120) || !input.kinds.includes(type)) { skipped++; continue; }
      const plays = entry.plays ?? entry.playcount ?? entry['play count'] ?? entry.playCount ?? ((spotify || lastFm) ? 1 : undefined);
      const ms = entry.ms_played ?? entry.msPlayed;
      const mins = entry.minutes ?? entry['listening minutes'] ?? (ms != null ? Number(ms) / 60000 : undefined);
      const row = { kind: type, title: title.trim() };
      if (type !== 'artist' && input.bounded(artist, 120)) row.artist = artist.trim();
      if (plays != null && plays !== '' && Number.isInteger(Number(plays)) && Number(plays) >= 0) row.plays = Number(plays);
      if (mins != null && mins !== '' && Number.isFinite(Number(mins)) && Number(mins) >= 0) row.minutes = Number(mins);
      available.push(row);
    }
    if (!available.length) throw new Error('No supported music records were found. Try a numbered list or a CSV.');
    const combined = input.dedupe(available, true);
    const sorted = [...combined.rows].sort((a, b) => (b.plays ?? 0) - (a.plays ?? 0) || (b.minutes ?? 0) - (a.minutes ?? 0));
    const rows = input.kinds.flatMap(kind => sorted.filter(row => row.kind === kind).slice(0, 100).map(row => ({
      ...row,
      ...(row.plays !== undefined ? { plays: Math.min(1e8, row.plays) } : {}),
      ...(row.minutes !== undefined ? { minutes: Math.min(1e8, Math.round(row.minutes * 100) / 100) } : {}),
    })));
    return { rows, notices: [`${available.length} music records read locally.`,
      ...(skipped ? [`${skipped} unsupported records skipped.`] : []), ...(combined.duplicates ? ['Repeated history records were grouped.'] : []),
      ...(rows.length < sorted.length ? ['Preview limited to the top 100 entries per music category.'] : [])] };
  }
  function fileControl(receive) {
    const label = document.createElement('label');
    label.className = 'dna-field';
    label.textContent = 'Import CSV or JSON locally';
    const file = document.createElement('input');
    file.type = 'file';
    file.accept = '.csv,.tsv,.json,application/json,text/csv';
    file.addEventListener('change', async () => {
      const selection = file.files[0];
      if (!selection) return;
      try {
        if (selection.size > 12 * 1024 * 1024) throw new Error('Choose a history file under 12 MB.');
        const result = parseHistory(await selection.text(), /\.(csv|tsv)$/i.test(selection.name));
        if (file.isConnected) receive(result);
      } catch (error) {
        if (file.isConnected) receive({ error: error instanceof SyntaxError ? 'This file is not valid JSON.' : error.message });
      } finally { file.value = ''; }
    });
    label.append(file);
    return label;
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
