'use strict';

const { randomBytes } = require('node:crypto');
const artists = require('./data/artists.json');
const songs = require('./data/songs.json');
const { entryGenres, validateGenres } = require('./music-genres');
const { categories, draftArtist, matchesEntryEra } = require('./music');
const rules = require('./public/draft-rules');

const legacyRatings = require('./draft-legacy-ratings');
const { rateArtist, challengeFit, validateOverrides } = require('./draft-ratings');

function themeMatches(artist, theme) {
  const tags = [...artist.moods, ...artist.situations, ...artist.characteristics];
  switch (theme) {
    case 'summer': return tags.includes('Turn-up') && (tags.includes('Melody') || artist.popularity === 'Very mainstream');
    case 'trap': return rules.isTrap(artist);
    case 'heartbreak': return tags.includes('Heartbreak') || (tags.includes('Reflection') && tags.includes('Romantic'));
    case 'underground': return ['Underrated', 'Regional', 'Emerging'].includes(artist.popularity);
    case 'lyrical': return artist.ratings.Storytelling >= 64 || artist.ratings.Lyricism >= 77;
    case '2010s': return entryGenres(artist, ['Hip-Hop/Rap']).length && artist.activeDecades.includes(2010);
    case 'rnb': return entryGenres(artist, ['R&B']).length;
    case 'party': return tags.includes('Party') || tags.includes('Turn-up');
    case 'versatile': return artist.ratings.Versatility >= 69;
    case 'global': return artist.ratings['Cultural impact'] >= 72 || artist.ratings['Commercial appeal'] >= 73;
    default: return true;
  }
}

const names = new Map(artists.map(artist => [artist.name.toLowerCase(), artist.id]));
const partners = new Map(artists.map(artist => [artist.id, new Set()]));
for (const song of songs) {
  // Use exact, explicit feature credits in sourced catalog titles.
  const credit = song.sourceUrl && song.title.match(/\((?:feat\.|ft\.)\s+([^()]+)\)/i);
  if (!credit) continue;
  for (const name of credit[1].split(/,\s*/)) {
    const id = names.get(name.trim().toLowerCase());
    if (!id || id === song.artistId || !partners.has(song.artistId)) continue;
    partners.get(song.artistId).add(id);
    partners.get(id).add(song.artistId);
  }
}
const rankedArtists = artists.map(artist => ({ ...artist, ratings: legacyRatings(artist),
  collaborators: [...partners.get(artist.id)] }));

const catalogIds = new Set(rankedArtists.map(artist => artist.id));

const isObject = value => value && typeof value === 'object' && !Array.isArray(value);
const fields = ['genres', 'era', 'popularity', 'challenge', 'priorities', 'size', 'timer', 'difficulty',
  'order', 'showdown', 'participants', 'recent', 'evaluation', 'overrides', 'calibration', 'rotation'];
const validName = name => typeof name === 'string' && name.trim().length > 0 && name.length <= 32 &&
  !/[\u0000-\u001f\u007f]/.test(name);
const unique = items => new Set(items).size === items.length;

function validateDraft(settings) {
  if (!isObject(settings) || Object.keys(settings).some(key => !fields.includes(key))) return 'Send supported draft settings.';
  if (settings.rotation !== undefined && (!Array.isArray(settings.rotation) || settings.rotation.length < 6 ||
      settings.rotation.length > 100 || !unique(settings.rotation) ||
      settings.rotation.some(id => typeof id !== 'string' || !catalogIds.has(id)))) return 'Choose 6–100 distinct catalog artists from your rotation.';
  const genreError = validateGenres(settings);
  if (genreError) return genreError;
  if (!categories.eras.includes(settings.era) || !categories.artistPopularity.includes(settings.popularity)) return 'Choose a supported era and popularity.';
  if (typeof settings.challenge !== 'string' || !Object.hasOwn(rules.challenges, settings.challenge)) return 'Choose a draft challenge.';
  if (settings.challenge === 'Custom Draft Challenge' && (!Array.isArray(settings.priorities) ||
      settings.priorities.length < 2 || settings.priorities.length > 3 || !unique(settings.priorities) ||
      settings.priorities.some(key => !rules.attributes.includes(key)))) return 'Choose two or three distinct custom priorities.';
  if (settings.challenge !== 'Custom Draft Challenge' && settings.priorities !== undefined) return 'Only custom challenges accept scoring priorities.';
  if (!rules.sizes.includes(settings.size) || !rules.timers.includes(settings.timer) ||
      !rules.difficulties.includes(settings.difficulty) || !['manual', 'random'].includes(settings.order) ||
      !['score', 'vote'].includes(settings.showdown)) return 'Choose supported draft rules.';
  if (settings.calibration !== undefined && (settings.calibration !== 'Expanded' || !settings.evaluation)) {
    return 'Choose a supported rating calibration.';
  }
  if (settings.evaluation !== undefined && !['Career', 'Prime', 'Current'].includes(settings.evaluation)) {
    return 'Choose Career, Prime, or Current evaluation.';
  }
  if (settings.overrides !== undefined && (!settings.evaluation || !validateOverrides(settings.overrides))) {
    return 'Custom ratings must use catalog artist IDs and whole-number attributes from 1 to 99.';
  }
  const players = settings.participants;
  if (!Array.isArray(players) || players.length < 2 || players.length > 6 ||
      players.some(player => !isObject(player) || Object.keys(player).length !== 3 ||
        !validName(player.name) || !validName(player.label) || typeof player.cpu !== 'boolean')) return 'Enter names and labels for 2–6 participants.';
  if (!unique(players.map(player => player.label.trim().toLowerCase())) ||
      !unique(players.map(player => player.name.trim().toLowerCase()))) return 'Give each participant a distinct name and record label.';
  const humans = players.filter(player => !player.cpu).length;
  if (!humans || (settings.showdown === 'vote' && (humans !== players.length || humans < 3))) {
    return 'Include a human player. Voting requires three or more players and no CPUs.';
  }
  if (settings.recent !== undefined && (!Array.isArray(settings.recent) || settings.recent.length > 180 ||
    !unique(settings.recent) || settings.recent.some(id => typeof id !== 'string' || id.length > 100))) return 'Invalid recent artist list.';
}

function eligible(settings) {
  const { theme } = rules.challenges[settings.challenge];
  const rotation = settings.rotation ? new Set(settings.rotation) : null;
  return rankedArtists.filter(artist => (!rotation || rotation.has(artist.id)) && entryGenres(artist, settings.genres).length &&
    matchesEntryEra({ ...artist, artistId: artist.id }, settings.era) &&
    (settings.popularity === 'Balanced mix' || artist.popularity === settings.popularity) &&
    (!settings.evaluation || rateArtist(artist, settings).eligible) && themeMatches(artist, theme));
}

function generateDraft(settings) {
  const error = validateDraft(settings);
  if (error) return { error };
  const pool = eligible(settings);
  const required = settings.size * settings.participants.length;
  if (pool.length < required) {
    return { error: `Only ${pool.length} eligible artists for ${required} picks. Try a smaller roster, more genres, or wider filters.`, status: 422 };
  }
  const priorities = settings.priorities ?? rules.challenges[settings.challenge].weights;
  const seed = randomBytes(4).toString('hex');
  const theme = rules.challenges[settings.challenge].theme;
  const moods = { summer: 'Turn-up', party: 'Turn-up', heartbreak: 'Heartbreak' };
  const criteria = { Lyricism: 'Lyrical ability', Storytelling: 'Storytelling', Production: 'Production', Melody: 'Vocals' };
  const listeningSettings = { ...settings, mood: moods[theme], category: criteria[priorities[0]] };
  const board = draftBoard(settings, pool, seed).map(artist => {
    const evaluation = settings.evaluation ? evaluate(artist, settings, priorities) : artist;
    const { id, name, ratings, subgenre, popularity, artwork, resultArtwork, listeningTracks, musicalStyles, otherGenres,
      collaborators, ability, ratingSource, challengeFit, assessment } = draftArtist(evaluation, listeningSettings);
    return { id, name, title: name, artist: name, genre: artist.genre, ratings, subgenre, popularity,
      artwork: resultArtwork ?? artwork, musicalStyles, otherGenres, listeningTracks, collaborators, ability, ratingSource, challengeFit, assessment };
  });
  const personalities = rules.shuffle(Object.keys(rules.personalities));
  const lineup = settings.participants.map(player => ({ ...player, name: player.name.trim(), label: player.label.trim(),
    ...(player.cpu ? { personality: personalities.pop() } : {}) }));
  return { seed, board, lineup: settings.order === 'random' ? rules.shuffle(lineup) : lineup, priorities, eligible: pool.length };
}

function evaluate(artist, settings, priorities) {
  const { ratings, ability, ratingSource, assessment } = rateArtist(artist, settings);
  const theme = rules.challenges[settings.challenge].theme;
  return { ...artist, ratings, ability, ratingSource, assessment,
    challengeFit: challengeFit({ ...artist, ratings }, theme, priorities, themeMatches(artist, theme)) };
}

function draftBoard(settings, pool, seed) {
  // Rebuild the same board for final validation without keeping server-side sessions.
  let value = Number.parseInt(seed, 16);
  const random = () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 0x100000000;
  };
  const required = settings.size * settings.participants.length;
  const recent = new Set(settings.recent);
  const limit = Math.min(pool.length, Math.max(required + 12, required * 2, 32));
  const candidates = [false, true].map(wasRecent => rules.shuffle(pool.filter(artist => recent.has(artist.id) === wasRecent), random));
  const board = [];
  const counts = new Map();
  const tiers = new Map();
  while (board.length < limit) {
    const group = candidates.find(items => items.length);
    const priority = artist => 3 * Math.min(...entryGenres(artist, settings.genres).map(genre => counts.get(genre) ?? 0)) +
      (tiers.get(artist.popularity) ?? 0) * .5;
    let best = 0;
    for (let index = 1; index < group.length; index++) if (priority(group[index]) < priority(group[best])) best = index;
    const [artist] = group.splice(best, 1);
    const genres = entryGenres(artist, settings.genres);
    const genre = genres.reduce((a, b) => (counts.get(a) ?? 0) <= (counts.get(b) ?? 0) ? a : b);
    counts.set(genre, (counts.get(genre) ?? 0) + 1);
    tiers.set(artist.popularity, (tiers.get(artist.popularity) ?? 0) + 1);
    board.push(artist);
  }
  return board;
}

function scoreDraft(body) {
  if (!isObject(body) || Object.keys(body).some(key => !['settings', 'seed', 'picks', 'rounds', 'moves'].includes(key))) return { error: 'Send the draft settings, picks, and showdown rounds.' };
  const { settings, seed, picks, rounds, moves = [] } = body;
  const error = validateDraft(settings);
  if (error) return { error };
  if (typeof seed !== 'string' || !/^[a-f0-9]{8}$/.test(seed)) return { error: 'Provide a valid draft draw.' };
  const count = settings.participants.length;
  const order = rules.order(count, settings.size);
  const priorities = settings.priorities ?? rules.challenges[settings.challenge].weights;
  const pool = new Map(draftBoard(settings, eligible(settings), seed).map(artist =>
    [artist.id, settings.evaluation ? evaluate(artist, settings, priorities) : artist]));
  if (!Array.isArray(picks) || picks.length !== order.length || !unique(picks) || picks.some(id => !pool.has(id))) {
    return { error: 'Provide a complete set of distinct, eligible draft picks.' };
  }
  if (!Array.isArray(rounds) || rounds.length !== rules.categories.length) return { error: 'Complete every showdown category.' };
  const managed = rules.rosterMoves(picks, moves, count, settings.size, pool.keys());
  if (managed.error) return managed;
  const rosters = managed.rosters.map(ids => ids.map(id => pool.get(id)));
  const uses = new Map();
  const results = [];
  for (const [index, round] of rounds.entries()) {
    if (!isObject(round) || Object.keys(round).some(key => !['representatives', 'votes'].includes(key))) return { error: 'Invalid showdown round.' };
    const { representatives, votes } = round;
    const category = rules.categories[index];
    if (!Array.isArray(representatives) || representatives.length !== count ||
        representatives.some((id, player) => !rosters[player].includes(pool.get(id)))) {
      return { error: 'Each representative must be on the correct roster.' };
    }
    for (const id of representatives) {
      const used = (uses.get(id) ?? 0) + 1;
      if (used > rules.usageLimit(settings.size)) return { error: 'A representative exceeded the usage limit.' };
      uses.set(id, used);
    }
    let scores;
    if (settings.showdown === 'vote') {
      if (!Array.isArray(votes) || votes.length !== count || votes.some((vote, voter) =>
        !Number.isInteger(vote) || vote < 0 || vote >= count || voter === vote)) return { error: 'Each player must vote once for another label.' };
      scores = Array.from({ length: count }, (_, player) => votes.filter(vote => vote === player).length);
    } else {
      if (votes !== undefined) return { error: 'Only voting showdowns accept ballots.' };
      scores = representatives.map((id, player) => rules.roundScore(category, pool.get(id), rosters[player], priorities));
    }
    results.push({ category, scores });
  }
  return { rounds: results, standings: rules.scoreMatch(results.map(round => round.scores), count, Boolean(settings.evaluation && settings.showdown === 'score')) };
}

function searchDraftArtists(query, evaluation) {
  const term = query.trim().toLowerCase();
  return rankedArtists.filter(artist => artist.name.toLowerCase().includes(term))
    .sort((a, b) => Number(b.name.toLowerCase().startsWith(term)) - Number(a.name.toLowerCase().startsWith(term)))
    .slice(0, 10).map(artist => {
      const { ratings, ratingSource } = rateArtist(artist, { evaluation, calibration: 'Expanded' });
      return { id: artist.id, name: artist.name, ratings, ratingSource };
    });
}

module.exports = { validateDraft, generateDraft, scoreDraft, searchDraftArtists };
