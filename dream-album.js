'use strict';

const { randomBytes } = require('node:crypto');
const artists = require('./data/artists.json');
const producerData = require('./data/album-producers.json');
const { categories, matchesEntryEra, draftArtist } = require('./music');
const { entryGenres, validateGenres } = require('./music-genres');
const { rateArtist } = require('./draft-ratings');
const { archetype } = require('./public/draft-rules');
const rules = require('./public/album-rules');

const producerPortraits = new Map(artists.map(artist => [artist.name, artist.resultArtwork ?? artist.artwork]));
const producers = producerData.map(([name, genres, values, cost], index) => ({
  id: `producer-${index + 1}`, name, genres, cost, artwork: producerPortraits.get(name),
  skills: Object.fromEntries(['quality', 'versatility', 'commercial', 'experiment', 'atmosphere', 'cohesion']
    .map((key, i) => [key, values[i]])),
}));
const producerMap = new Map(producers.map(producer => [producer.id, producer]));
const ranked = artists.map(artist => {
  const evaluated = { ...artist, ...rateArtist(artist, { calibration: 'Expanded' }) };
  return { ...evaluated, archetype: archetype(evaluated), artistId: artist.id };
});
const byId = new Map(ranked.map(artist => [artist.id, artist]));
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const allowed = (value, keys) => object(value) && Object.keys(value).every(key => keys.includes(key));
const name = (value, limit) => typeof value === 'string' && value.trim().length > 0 && value.length <= limit && !/[\u0000-\u001f\u007f]/.test(value);
const int = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const known = (table, key) => typeof key === 'string' && Object.hasOwn(table, key);
const unique = list => new Set(list).size === list.length;

function validateSetup(settings) {
  if (!allowed(settings, ['challenge', 'budget', 'length', 'genres', 'era', 'popularity', 'players', 'cpus', 'voting', 'events', 'scoring'])) {
    return 'Send supported album setup fields.';
  }
  if (settings.scoring !== undefined && settings.scoring !== 'competitive') return 'Unsupported album scoring version.';
  const genres = validateGenres(settings);
  if (genres) return genres;
  if (!known(rules.challenges, settings.challenge) || !known(rules.budgets, rules.normalizeBudget(settings.budget)) ||
      !rules.lengths.includes(settings.length) || !categories.eras.includes(settings.era) ||
      !categories.artistPopularity.includes(settings.popularity)) return 'Choose a valid challenge, budget, track count, era, and popularity.';
  if (!Array.isArray(settings.players) || !int(settings.players.length, 1, 6) ||
      !settings.players.every(value => name(value, 32)) ||
      !unique(settings.players.map(value => value.trim().toLowerCase())) ||
      !int(settings.cpus, 0, 5) || settings.players.length + settings.cpus < 2 ||
      settings.players.length + settings.cpus > 6 || typeof settings.voting !== 'boolean' || typeof settings.events !== 'boolean' ||
      (settings.voting && (settings.cpus || settings.players.length < 3))) {
    return 'Enter distinct names for 1–6 players and 2–6 total executives. Voting requires at least three humans and no CPU.';
  }
}

function eligibleArtists(settings) {
  return ranked.filter(artist => entryGenres(artist, settings.genres).length &&
    matchesEntryEra(artist, settings.era) &&
    (settings.popularity === 'Balanced mix' || settings.popularity === artist.popularity));
}

function studioSetup(settings) {
  const error = validateSetup(settings);
  if (error) return { error };
  const candidates = eligibleArtists(settings);
  const minLead = Math.min(...candidates.map(artist => rules.artistCost(artist)));
  if (!Number.isFinite(minLead) || minLead + rules.foundation(settings.length) + 4 > rules.budgetFor(settings.budget)) {
    return { error: 'No lead artists fit this track count and budget. Shorten the project, broaden the filters, or choose a larger budget.', status: 422 };
  }
  return { seed: randomBytes(8).toString('hex'), eligible: candidates.length, producers, minLead };
}

function studioArtists(body) {
  if (!allowed(body, ['settings', 'query', 'page', 'ids']) || !int(body.page, 0, 200) ||
      typeof body.query !== 'string' || body.query.length > 80 ||
      (body.ids !== undefined && (!Array.isArray(body.ids) || body.ids.length > 5 || !unique(body.ids) ||
        body.ids.some(id => typeof id !== 'string' || !byId.has(id))))) return { error: 'Send a valid artist search or short list of IDs.' };
  const error = validateSetup(body.settings);
  if (error) return { error };
  const term = body.query.trim().toLowerCase();
  const matches = eligibleArtists(body.settings).filter(artist => body.ids ? body.ids.includes(artist.id) :
    artist.name.toLowerCase().includes(term)).sort((a, b) => a.name.localeCompare(b.name));
  const pageSize = 15;
  return { count: matches.length, artists: matches.slice(body.page * pageSize, (body.page + 1) * pageSize).map(artist => {
    const { id, name, genre, subgenre, otherGenres, ratings, ability, archetype, popularity, assessment, ratingSource,
      artwork, resultArtwork, listeningTracks } = draftArtist(artist, body.settings);
    return { id, title: name, artist: name, name, genre, subgenre, otherGenres, ratings, ability, archetype, popularity,
      assessment, ratingSource, artwork: resultArtwork ?? artwork, listeningTracks };
  }) };
}

module.exports = { studioSetup, studioArtists, eligibleArtists, validateSetup, producerMap, allowed, name, int, known, unique };
