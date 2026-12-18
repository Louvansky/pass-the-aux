'use strict';

const assert = require('node:assert/strict');
const { categories, generate, validateSettings } = require('../music');
const { verified } = require('../blind-listening');
const { catalog, matchesRotation, preferences } = require('../blind-rotation');
const { entryGenres } = require('../music-genres');

const artists = new Map([...require('../data/artists.json'), ...catalog.Artists].map(artist => [artist.id, artist]));
const base = {
  mode: 'Blind Rankings', blindVariant: 'Chaos Mode', genres: ['Hip-Hop/Rap'], era: 'All Time',
  category: 'Best overall', popularity: 'Balanced mix', players: 1, rounds: 7,
};
let games = 0;
let picks = 0;
for (const content of ['Artists', 'Songs', 'Albums']) {
  for (const tags of [...categories.rotationTags.map(tag => [tag]), ['Jersey Rap', 'Drill'], ['Trap', 'Chicago Rap']]) {
    for (const rotationPopularity of categories.rotationPreferences) {
      const settings = { ...base, content, rotationTags: tags, rotationPopularity };
      assert.equal(validateSettings(settings), undefined);
      let recentIds = [];
      for (let i = 0; i < 10; i++) {
        const game = generate({ ...settings, recentIds });
        if (!game) continue;
        games++;
        const items = [...game.selections, ...(game.reserve ? [game.reserve] : [])];
        assert.equal(new Set(items.map(item => item.id)).size, items.length);
        for (const item of items) {
          assert(entryGenres(item, settings.genres).length);
          assert(matchesRotation(item, artists.get(item.artistId), tags, rotationPopularity));
          assert(verified(content === 'Songs' ? item : item.previewTrack), item.id);
          picks++;
        }
        recentIds = items.map(item => item.id);
      }
    }
  }
}
const jersey = { ...base, content: 'Artists', genres: ['Hip-Hop/Rap', 'R&B'], rotationTags: ['Jersey Rap'], rounds: 15 };
const jerseyIds = new Set(generate(jersey).selections.map(item => item.id));
for (const id of ['bandmanrill', 'albee-al', 'tsu-surf', 'retch', 'dash', 'fetty-wap', '070-shake', 'fugees', 'redman']) assert(jerseyIds.has(`artist-${id}`), id);
for (const id of ['sha-ek', 'sha-gz']) {
  assert(!jerseyIds.has(`artist-${id}`), id);
  const artist = artists.get(`artist-${id}`);
  assert(matchesRotation(artist, artist, ['New York Rap']));
}
const club = generate({ ...jersey, rotationTags: ['Jersey Club'] });
assert.deepEqual(club.selections.map(item => item.id), ['artist-bandmanrill']);
const rare = { ...jersey, genres: ['Hip-Hop/Rap'], rotationTags: ['Jersey Rap'], rotationPopularity: 'Hidden Gems' };
assert(generate(rare).selections.every(item => preferences['Hidden Gems'].includes(item.popularity)));
assert.equal(generate({ ...jersey, era: 'Before 1980' }), null);
assert(validateSettings({ ...jersey, genres: ['R&B'] }));
assert(validateSettings({ ...jersey, rotationTags: ['Jersey Rap', 'Jersey Rap'] }));
assert(validateSettings({ ...jersey, rotationPopularity: 'Famous' }));
assert(validateSettings({ ...jersey, mode: 'Head-to-Head' }));
assert(!categories.headDiscography.Songs.includes('Bandmanrill'));
assert(categories.blindDiscography.Songs.includes('Bandmanrill'));

let recentArtistIds = [];
const heard = new Set();
for (let i = 0; i < 100; i++) {
  const game = generate({ ...base, content: 'Artists', rotationTags: ['Urban / Street Rap'], recentArtistIds });
  const items = [...game.selections, game.reserve].filter(Boolean);
  assert(items.every(item => !recentArtistIds.includes(item.id)));
  assert(new Set(items.map(item => item.popularity)).size >= 2);
  for (const item of items) heard.add(item.id);
  recentArtistIds = items.map(item => item.id);
}
console.log(`${games} nonempty rotation draws, ${picks} playable selections and reserves, ${heard.size} unique Street Rap artists in 100 games`);
