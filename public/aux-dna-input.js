'use strict';

const AuxDNAInput = (() => {
  const sources = ['Manual profile', 'Spotify Wrapped', 'Apple Music Replay', 'YouTube Music Recap', 'Last.fm', 'Other platform', 'Listening history file', 'Playlist preferences'];
  const limits = { artist: 100, song: 200, album: 100 };
  const maxRows = Object.values(limits).reduce((sum, limit) => sum + limit, 0);
  const kinds = ['artist', 'song', 'album'];
  const normalize = value => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const bounded = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max &&
    !/[\u0000-\u001f\u007f]/.test(value);
  const identity = row => [row.kind, normalize(row.title), normalize(row.artist ?? '')].join('|');
  const exactText = value => value.normalize('NFC').toLowerCase().replace(/’/g, "'").replace(/\s+/g, ' ').trim();
  const importKey = row => JSON.stringify([row.kind, row.kind === 'artist' ? normalize(row.title) : exactText(row.title), exactText(row.artist ?? ''), row.recap ?? '']);

  function parseList(value, kind) {
    const rows = [];
    const notices = [];
    if (!kinds.includes(kind)) return { rows, notices: ['Choose a list type first.'] };
    for (const source of value.split(/\r?\n/).filter(row => row.trim())) {
      let line = source.trim().replace(/^\d+[.)]\s*|^[-•]\s+/u, '');
      const row = { kind, title: line };
      const suffix = /\s*(?:[|·–—-]\s*|\()([\d,.]+)\s*(plays?|minutes?|mins?)\)?\s*$/i;
      for (let match = line.match(suffix); match; match = line.match(suffix)) {
        const field = /^play/i.test(match[2]) ? 'plays' : 'minutes';
        row[field] = Number(match[1].replaceAll(',', ''));
        line = line.slice(0, match.index).trim();
      }
      if (kind !== 'artist') {
        const parts = line.split(/\s+[–—-]\s+|\s*\|\s*/);
        row.title = parts.shift()?.trim();
        if (parts.length) row.artist = parts.join(' - ').trim();
      } else row.title = line;
      if (bounded(row.title, 120)) rows.push(row);
      else notices.push('A line was skipped because its title was empty or over 120 characters.');
    }
    return { rows, notices };
  }

  function dedupe(rows, aggregate = false) {
    const seen = new Map();
    let duplicates = 0;
    for (const row of rows) {
      const key = importKey(row);
      const prior = seen.get(key);
      if (prior) {
        duplicates++;
        if (prior.rank === undefined && row.rank !== undefined) prior.rank = row.rank;
        for (const field of ['plays', 'minutes']) {
          if (Number.isFinite(row[field])) prior[field] = aggregate ? (prior[field] ?? 0) + row[field] :
            Math.max(prior[field] ?? 0, row[field]);
        }
      } else seen.set(key, { ...row });
    }
    return { rows: [...seen.values()], duplicates };
  }

  return { sources, kinds, limits, maxRows, normalize, bounded, identity, importKey, parseList, dedupe };
})();

if (typeof module !== 'undefined') module.exports = AuxDNAInput;
