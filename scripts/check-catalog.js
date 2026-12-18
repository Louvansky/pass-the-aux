'use strict';

const assert = require('node:assert/strict');
const { categories, generate, validateSettings } = require('../music');
const { genreNames, entryGenres } = require('../music-genres');
const { challengeRelevance } = require('../blind-ranking');
const { makeListeningCatalog, verified } = require('../blind-listening');
const artists = require('../data/artists.json');
const songs = require('../data/songs.json');
const albums = require('../data/albums.json');
const supplemental = require('../data/listening-tracks.json');
const listening = makeListeningCatalog(songs);

const artistIds = new Set(artists.map(entry => entry.id));
const artistNames = new Set(artists.map(entry => entry.name.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')));
assert.equal(artistIds.size, artists.length, 'duplicate artist IDs');
assert.equal(artistNames.size, artists.length, 'duplicate normalized artist names');
const tracks = new Map([...songs, ...supplemental].map(track => [track.id, track]));
assert.equal(tracks.size, songs.length + supplemental.length, 'duplicate track IDs');
for (const entry of [...tracks.values(), ...albums]) {
  assert.ok(artistIds.has(entry.artistId), entry.id);
}
for (const artist of artists) {
  assert.ok(artist.region && artist.activeDecades.length && artist.musicalStyles.length, artist.id);
  assert.ok(artist.representativeTrackIds.every(id => tracks.get(id)?.artistId === artist.id), artist.id);
}

// Reproducible batches without adding a runtime randomizer.
let seed = 0x617578;
Math.random = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 0x100000000;
};

const base = {
  mode: 'Blind Rankings', content: 'Artists', era: 'All Time', mood: 'Any mood', situation: 'Any situation',
  popularity: 'Balanced mix', category: 'Best overall', players: 1, rounds: 7, blindVariant: 'Classic Mode',
};
const prompts = {
  'Hip-Hop/Rap': 'story', 'R&B': 'live-vocals', Pop: 'live-vocals', Afrobeats: 'dance-floor',
  Dancehall: 'dance-floor', Reggae: 'after-hours', 'Haitian Kompa': 'dance-floor',
  Latin: 'dance-floor', Gospel: 'live-vocals', Rock: 'live-vocals', Jazz: 'after-hours',
};

function draw(patch) {
  const settings = { ...base, ...patch };
  assert.equal(validateSettings(settings), undefined);
  return generate(settings);
}

const totals = [];
for (const genre of genreNames) {
  const eligible = artists.filter(artist => entryGenres(artist, [genre]).length);
  const encountered = new Set();
  const popularity = new Map();
  let recent = [];
  let overlap = 0;
  let adjacent = 0;
  let challengeHits = 0;
  let complete = 0;
  for (let i = 0; i < 100; i++) {
    const result = draw({ genres: [genre], blindChallenge: prompts[genre], recentArtistIds: recent });
    assert.ok(result);
    const ids = result.selections.map(item => item.artistId);
    assert.equal(new Set(ids).size, ids.length, `${genre} contains a duplicate artist`);
    if (ids.length === base.rounds) complete++;
    for (const item of result.selections) {
      assert.ok(entryGenres(item, [genre]).length, `${item.title} is out of genre`);
      encountered.add(item.artistId);
      if (recent.includes(item.id)) overlap++;
      if (recent.slice(0, base.rounds).includes(item.id)) adjacent++;
      popularity.set(item.popularity, (popularity.get(item.popularity) ?? 0) + 1);
      if (challengeRelevance(item, result.blindChallenge, listening.artistTracks(item.id)) > 0) challengeHits++;
    }
    recent = [...new Set([...ids, ...recent])].slice(0, 32);
  }
  const primary = eligible.filter(artist => artist.genre === genre);
  const clips = eligible.map(artist => new Set(listening.artistTracks(artist.id).filter(verified).map(track => track.youtubeId)).size);
  totals.push({
    genre, primary: primary.length, eligible: eligible.length, complete, unique: encountered.size, adjacent,
    overlap, challengeHits, withVideos: clips.filter(n => n > 0).length, fiveVideos: clips.filter(n => n >= 5).length,
    tiers: ['Very mainstream', 'Low-key mainstream', 'Regional', 'Emerging', 'Underrated']
      .map(tier => popularity.get(tier) ?? 0).join('/'),
  });
  assert.equal(complete, 100);
  assert.equal(adjacent, 0);
}

const balanced = draw({ genres: ['Jazz', 'Rock'], rounds: 10 }).selections;
for (const genre of ['Jazz', 'Rock']) {
  assert.equal(balanced.filter(entry => entry.drawGenre === genre).length, 5);
}
const all = draw({ genres: genreNames, rounds: 15 }).selections;
assert.equal(new Set(all.map(entry => entry.artistId)).size, 15);
assert.equal(new Set(all.map(entry => entry.drawGenre)).size, genreNames.length);
assert.ok(all.every(entry => entryGenres(entry, [entry.drawGenre]).length));

const bridged = artists.find(a => a.otherGenres?.length);
const crossover = bridged.otherGenres[0];
assert.ok(entryGenres(bridged, [crossover.genre], crossover.subgenre).length);
assert.ok(!entryGenres(bridged, [bridged.genre], crossover.subgenre).length || bridged.subgenre === crossover.subgenre);
const narrow = draw({ genres: ['Hip-Hop/Rap', 'Jazz'], subgenre: 'Haitian Hip-Hop', era: '2010s & 2020s' }).selections;
assert.ok(narrow.every(entry => entryGenres(entry, ['Hip-Hop/Rap'], 'Haitian Hip-Hop').length && entry.activeDecades.some(decade => decade >= 2010)));
const legacy = draw({ genre: 'Hip-Hop' });
assert.ok(legacy.selections.every(entry => entryGenres(entry, ['Hip-Hop/Rap']).length));
assert.ok(draw({ genre: 'All genres' }).selections.length);
for (const patch of [{ genres: [] }, { genres: ['Jazz', 'Jazz'] }, { genres: ['Unknown genre'] }, { genres: 'Jazz' },
  { genres: ['Jazz'], genre: 'Jazz' }, { genres: ['Jazz'], subgenre: 'Haitian Hip-Hop' }]) {
  assert.ok(validateSettings({ ...base, ...patch }), JSON.stringify(patch));
}
assert.ok(categories.subgenres['Hip-Hop/Rap'].includes('Haitian Hip-Hop'));
console.table(totals);
console.log(`${artists.length} unique artists, ${songs.length} ranked songs, ${albums.length} ranked albums, ${supplemental.length} supplemental listening records`);
