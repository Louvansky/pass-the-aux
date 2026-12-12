'use strict';

const input = require('./public/aux-dna-input');
const artists = require('./data/artists.json');
const songs = require('./data/songs.json');
const albums = require('./data/albums.json');
const { genreNames, genreEntries } = require('./music-genres');

const artistById = new Map(artists.map(artist => [artist.id, artist]));
const all = [
  ...artists.map(item => ({ kind: 'artist', item, title: item.name, artist: item })),
  ...songs.map(item => ({ kind: 'song', item, title: item.title, artist: artistById.get(item.artistId) })),
  ...albums.map(item => ({ kind: 'album', item, title: item.title, artist: artistById.get(item.artistId) })),
].filter(entry => entry.artist);
const byId = new Map(all.map(entry => [entry.item.id, entry]));
const aliases = new Map(Object.entries({
  'nba youngboy': 'youngboy never broke again', youngboy: 'youngboy never broke again',
  tupac: '2pac', 'tupac shakur': '2pac', 'biggie smalls': 'the notorious b i g', biggie: 'the notorious b i g',
  'ye': 'kanye west', 'the weeknd': 'the weeknd', 'a boogie': 'a boogie wit da hoodie',
  'jay z': 'jay z', 'p square': 'p square',
}));
const canonicalArtist = name => aliases.get(input.normalize(name)) ?? input.normalize(name);
const withoutGuest = value => value.replace(/\s+(?:[(\[]\s*)?(?:feat\.?|ft\.?|featuring)\s+.+$/i, '').trim();
const index = new Map();
for (const entry of all) {
  const name = entry.kind === 'artist' ? canonicalArtist(entry.title) : input.normalize(withoutGuest(entry.title));
  const key = entry.kind + '|' + name;
  index.set(key, [...(index.get(key) ?? []), entry]);
}
const record = ({ kind, item, title, artist }) => ({
  id: item.id, kind, title, ...(kind === 'artist' ? {} : { artist: artist.name }),
  artwork: item.resultArtwork ?? item.artwork ?? artist.resultArtwork ?? artist.artwork,
  youtubeId: item.youtubeId, youtubeStart: item.youtubeStart,
});
const only = (value, names) => value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).every(key => names.includes(key));
const count = value => Number.isFinite(value) && value >= 0 && value <= 1e8;
const validRow = row => only(row, ['kind', 'title', 'artist', 'plays', 'minutes', 'id', 'rank', 'recap']) && input.kinds.includes(row.kind) &&
  input.bounded(row.title, 120) && (row.artist === undefined || row.kind !== 'artist' && input.bounded(row.artist, 120)) &&
  (row.recap === undefined || input.bounded(row.recap, 100)) &&
  (row.rank === undefined || Number.isInteger(row.rank) && row.rank >= 1 && row.rank <= input.limits[row.kind]) &&
  (row.plays === undefined || count(row.plays) && Number.isInteger(row.plays)) &&
  (row.minutes === undefined || count(row.minutes)) && (row.id === undefined || row.id === null ||
    typeof row.id === 'string' && byId.get(row.id)?.kind === row.kind);
const validRows = rows => Array.isArray(rows) && rows.length > 0 && rows.length <= input.maxRows &&
  rows.every(validRow) && input.kinds.every(kind => rows.filter(row => row.kind === kind).length <= input.limits[kind]);

function editDistance(left, right) {
  if (left === right) return 0;
  let previous = Array.from({ length: right.length + 1 }, (_, i) => i);
  for (let i = 1; i <= left.length; i++) {
    const next = [i];
    for (let j = 1; j <= right.length; j++) next[j] = Math.min(previous[j] + 1,
      next[j - 1] + 1, previous[j - 1] + Number(left[i - 1] !== right[j - 1]));
    previous = next;
  }
  return previous[right.length];
}

function exactCandidates(row) {
  const name = row.kind === 'artist' ? canonicalArtist(row.title) : input.normalize(withoutGuest(row.title));
  const artist = row.artist ? canonicalArtist(withoutGuest(row.artist)) : null;
  const exact = (index.get(row.kind + '|' + name) ?? []).filter(entry => !artist || canonicalArtist(entry.artist.name) === artist);
  return { name, artist, exact };
}
function candidates(row) {
  const { name, artist, exact } = exactCandidates(row);
  if (exact.length) return { exact, choices: exact.slice(0, 5) };
  if (row.kind === 'song' && row.artist) {
    const credits = row.artist.split(/\s*[,;]\s*|\s+(?:&|feat\.?|ft\.?)\s+/i).map(canonicalArtist);
    const credited = (index.get(row.kind + '|' + name) ?? []).filter(entry => credits.includes(canonicalArtist(entry.artist.name)));
    if (credited.length) return { exact, choices: credited.slice(0, 4) };
  }
  if (artist?.length >= 5) {
    const creditLimit = artist.length >= 12 ? 2 : 1;
    const creditChoices = (index.get(row.kind + '|' + name) ?? []).filter(entry => {
      const credit = canonicalArtist(entry.artist.name);
      return Math.abs(artist.length - credit.length) <= creditLimit && editDistance(artist, credit) <= creditLimit;
    });
    if (creditChoices.length) return { exact, choices: creditChoices.slice(0, 4) };
  }
  const limit = name.length >= 10 ? 2 : name.length >= 5 ? 1 : 0;
  const choices = name.length < 3 ? [] : all.filter(entry => entry.kind === row.kind &&
    (!artist || canonicalArtist(entry.artist.name) === artist)).flatMap(entry => {
    const target = entry.kind === 'artist' ? canonicalArtist(entry.title) : input.normalize(withoutGuest(entry.title));
    if (target.startsWith(name)) return [{ entry, score: 1 + (target.length - name.length) / 10 }];
    if (!limit || Math.abs(target.length - name.length) > limit) return [];
    const distance = editDistance(name, target);
    return distance <= limit ? [{ entry, score: distance }] : [];
  }).sort((a, b) => a.score - b.score).slice(0, 4).map(({ entry }) => entry);
  return { exact, choices };
}
function resolve(row) {
  if (row.id !== undefined) return row.id === null ? null : byId.get(row.id);
  const { exact } = exactCandidates(row);
  // A bare title can be ambiguous even when only one version is in the catalog.
  return exact.length === 1 && (row.kind === 'artist' || row.artist) ? exact[0] : null;
}
function recognize(body) {
  if (!only(body, ['rows']) || !validRows(body.rows)) return { error: 'Send up to 100 artists, 200 songs, and 100 albums.' };
  return { matches: body.rows.map(row => {
    const entry = resolve(row);
    const choices = candidates(row).choices.map(record);
    return { match: entry ? record(entry) : null, choices, confidence: entry ? row.id ? 'Confirmed' :
      'Exact catalog match' : choices.length ? 'Needs confirmation' : 'Unmatched' };
  }) };
}

function validateProfile(profile) {
  if (!only(profile, ['nickname', 'rows', 'genres', 'minutes', 'plays', 'period', 'source', 'ranked', 'roast']) ||
      !input.bounded(profile.nickname, 40) || !validRows(profile.rows) ||
      !Array.isArray(profile.genres) || profile.genres.length > genreNames.length ||
      profile.genres.some(genre => !genreNames.includes(genre)) || new Set(profile.genres).size !== profile.genres.length ||
      (profile.period !== undefined && !input.bounded(profile.period, 60)) ||
      !input.sources.includes(profile.source) || typeof profile.ranked !== 'boolean' || typeof profile.roast !== 'boolean' ||
      (profile.minutes !== undefined && !count(profile.minutes)) ||
      (profile.plays !== undefined && (!count(profile.plays) || !Number.isInteger(profile.plays)))) return 'Enter a nickname, valid profile settings, and up to 100 artists, 200 songs, and 100 albums.';
  const unique = new Set(profile.rows.map(row => profileKey(row, resolve(row))));
  if (unique.size < 5) return 'Add at least five distinct music picks across artists, songs, or albums.';
}

function profileKey(row, match) {
  return row.kind === 'artist' && match ? JSON.stringify([match.item.id, row.recap ?? '']) : input.importKey(row);
}

module.exports = { input, all, byId, canonicalArtist, record, recognize, resolve, validateProfile, profileKey, only, genreEntries };
