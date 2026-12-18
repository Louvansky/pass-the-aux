'use strict';

const assert = require('node:assert/strict');
const { categories, generate, validateSettings } = require('../music');
const { genreNames, entryGenres } = require('../music-genres');
const { catalog: rotationCatalog } = require('../blind-rotation');
const overrides = require('../data/blind-genre-overrides.json');
const catalog = {
  Artists: require('../data/artists.json'), Songs: require('../data/songs.json'), Albums: require('../data/albums.json'),
};
for (const content of Object.keys(catalog)) catalog[content] = [...catalog[content], ...rotationCatalog[content]];
const base = {
  mode: 'Blind Rankings', blindVariant: 'Classic Mode', blindChallenge: 'custom', blindQuestion: 'Rank these picks',
  era: 'All Time', mood: 'Any mood', situation: 'Any situation', popularity: 'Balanced mix',
  category: 'Best overall', players: 1, rounds: 15,
};
const mixedVariants = categories.blindVariants.filter(name => name !== 'Discography Mode');
let seed = 0x1138;
Math.random = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 0x100000000;
};
const requested = process.argv[2] ? [process.argv[2]] : Object.keys(catalog);
const artistIds = new Set(catalog.Artists.map(item => item.id));
const normalized = value => value.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
assert.equal(new Set(catalog.Artists.map(item => normalized(item.name))).size, catalog.Artists.length);
assert(catalog.Songs.concat(catalog.Albums).every(item => artistIds.has(item.artistId)));

const albumsById = new Map(catalog.Albums.map(album => [album.id, album]));
assert(catalog.Songs.every(song => !song.albumId || albumsById.get(song.albumId)?.artistId === song.artistId));
for (const content of ['Songs', 'Albums']) {
  const discography = { ...base, rounds: 3, mode: 'Blind Rankings', content, artist: 'Roody Roodboy', blindVariant: 'Discography Mode' };
  assert.equal(validateSettings({ ...discography, genres: ['Hip-Hop/Rap', 'R&B'] }), undefined);
  assert.equal(generate({ ...discography, genres: ['Hip-Hop/Rap', 'R&B'] }), null);
  const pop = generate({ ...discography, genres: ['Pop'] });
  assert(pop?.selections.length);
  assert(pop.selections.every(item => item.artist === 'Roody Roodboy' && item.genre === 'Pop'));
}
const kompa = generate({ ...base, rounds: 3, content: 'Albums', artist: 'Roody Roodboy',
  blindVariant: 'Discography Mode', genres: ['Haitian Kompa'] });
assert.deepEqual(kompa.selections.map(item => item.title), ['Tou 9']);

for (const content of requested) {
  const raw = new Map(catalog[content].map(item => [item.id, item]));
  let games = 0, rounds = 0, supported = 0, empty = 0, short = 0;
  function inspect(result, genres) {
    const items = [...(result?.selections ?? []), ...(result?.reserve ? [result.reserve] : [])];
    assert.equal(new Set(items.map(item => item.id)).size, items.length);
    for (const item of items) {
      const expected = overrides[item.id] ?? raw.get(item.id);
      const assigned = item.drawGenre ?? genres[0];
      assert(genres.includes(assigned) && entryGenres(expected, [assigned]).length,
        `${content} ${item.title} leaked into ${genres.join(', ')}`);
      assert.equal(item.genre, expected.genre, item.id);
    }
  }
  for (let mask = 1; mask < 1 << genreNames.length; mask++) {
    const genres = genreNames.filter((_, i) => mask & (1 << i));
    const settings = { ...base, content, genres };
    assert.equal(validateSettings(settings), undefined);
    let recentIds = [];
    let count = 0;
    let variant = 0;
    let misses = 0;
    while (count < 100) {
      const result = generate({ ...settings, recentIds, blindVariant: mixedVariants[variant++ % mixedVariants.length] });
      if (!result) {
        empty++;
        if (++misses === mixedVariants.length) break;
        continue;
      }
      misses = 0;
      games++;
      inspect(result, genres);
      const ids = result.selections.map(item => item.id);
      assert(ids.length);
      if (ids.length < settings.rounds) short++;
      count += ids.length;
      recentIds = ids;
    }
    if (count) { assert(count >= 100); supported++; rounds += count; }
  }
  const pair = ['Hip-Hop/Rap', 'R&B'];
  for (const blindVariant of mixedVariants) {
    for (let i = 0; i < 100; i++) {
      inspect(generate({ ...base, rounds: 5, content, genres: pair, blindVariant }), pair);
    }
  }
  if (content !== 'Artists') {
    for (const artist of categories.blindDiscography[content]) {
      const settings = { ...base, rounds: 5, content, artist, genres: pair, blindVariant: 'Discography Mode' };
      const result = generate(settings);
      inspect(result, pair);
      assert((result?.selections ?? []).every(item => item.artist === artist));
    }
  }
  if (content === 'Artists') {
    let recentArtistIds = [];
    for (let i = 0; i < 100; i++) {
      const result = generate({ ...base, rounds: 5, content, genres: pair, recentArtistIds });
      inspect(result, pair);
      assert(result.selections.every(item => !recentArtistIds.includes(item.id)));
      recentArtistIds = result.selections.map(item => item.id);
      assert(new Set(result.selections.map(item => item.popularity)).size > 1);
    }
  }
  const aliases = { ...base, content, genres: ['Rap', 'Hip-Hop', 'Hip-Hop/Rap', 'Contemporary R&B'] };
  assert.equal(validateSettings(aliases), undefined);
  inspect(generate(aliases), pair);
  console.log(JSON.stringify({ content, supported, empty, games, rounds, short }));
}
