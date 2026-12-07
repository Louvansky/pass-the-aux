const artists = require('./data/artists.json');
const songs = require('./data/songs.json');
const albums = require('./data/albums.json');

const profileRankingLimit = 10;
const artistById = new Map(artists.map(artist => [artist.id, artist]));
const catalogs = new Map([
  ['Artists', artistById],
  ['Songs', new Map(songs.map(song => [song.id, song]))],
  ['Albums', new Map(albums.map(album => [album.id, album]))],
]);

const traits = [
  ['storytelling', 'Storytelling', 'The Storyteller', 'songs and artists that tell a vivid story'],
  ['lyrics', 'Lyrical ability', 'The Lyricist', 'picks that put writing and wordplay up front'],
  ['emotion', 'Emotional depth', 'The Heartbroken', 'picks that lean into strong feelings'],
  ['melody', 'Melodic music', 'The Melodic Listener', 'picks with memorable melodies'],
  ['energy', 'Energy and turn-up', 'The Hypebeast', 'high-energy picks that can lift a room'],
  ['production', 'Production', "The Producer's Ear", 'picks with distinctive production'],
  ['nostalgia', 'Nostalgia', 'The Old Head', 'throwbacks and nostalgic picks'],
  ['mainstream', 'Mainstream preference', 'The Hitmaker', 'major mainstream favorites'],
  ['underrated', 'Underrated artist preference', 'The Hidden Gem Hunter', 'picks from artists tagged underrated'],
  ['diversity', 'Musical diversity', 'The Chameleon', 'a variety of genres near the top of your rankings'],
];

function parseRankings(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length !== 1 ||
      !Array.isArray(body.rankings) || !body.rankings.length || body.rankings.length > profileRankingLimit) {
    return { error: `Send between 1 and ${profileRankingLimit} completed rankings.` };
  }

  const rankings = [];
  for (const game of body.rankings) {
    const catalog = catalogs.get(game?.content);
    if (!catalog || Object.keys(game).length !== 3 || !Array.isArray(game.presented) ||
        !Array.isArray(game.ranking) || game.presented.length < 2 || game.presented.length > 10 ||
        game.ranking.length !== game.presented.length) {
      return { error: 'Each ranking must include its content type, 2–10 presented IDs, and a complete ranked order.' };
    }
    const presented = new Set(game.presented);
    const ordered = new Set(game.ranking);
    if (presented.size !== game.presented.length || ordered.size !== game.ranking.length ||
        !game.presented.every(id => typeof id === 'string' && catalog.has(id) && ordered.has(id))) {
      return { error: 'Rank each presented catalog item exactly once and use IDs for the selected content type.' };
    }
    rankings.push({ content: game.content, items: game.ranking.map(id => catalog.get(id)) });
  }
  return { rankings };
}

function traitEvidence(item, artist) {
  const { characteristics, moods, situations } = item;
  const characteristic = tag => characteristics.length ? characteristics.includes(tag) : null;
  return {
    storytelling: characteristic('Storytelling'),
    lyrics: characteristic('Lyrical ability'),
    emotion: moods.length ? moods.includes('Heartbreak') || moods.includes('Romantic') : null,
    melody: characteristic('Melody'),
    energy: moods.length || situations.length
      ? moods.includes('Turn-up') || situations.includes('Gym') || situations.includes('Party') : null,
    production: characteristic('Production'),
    nostalgia: item.year < 2000 || moods.includes('Nostalgia'),
    mainstream: artist.popularity === 'Very mainstream',
    underrated: artist.popularity === 'Underrated',
  };
}

// A tagged pick earns a win each time it ranks above a comparable untagged pick.
function rankPairs(evidence, key) {
  let tagged = 0;
  let wins = 0;
  let untagged = 0;
  for (const row of evidence) {
    if (row[key] === true) tagged++;
    if (row[key] === false) {
      wins += tagged;
      untagged++;
    }
  }
  return { wins, pairs: tagged * untagged };
}

function diversityPairs(items) {
  const topSize = Math.ceil(items.length / 2);
  const available = Math.min(topSize, new Set(items.map(item => item.genre)).size);
  const observed = new Set(items.slice(0, topSize).map(item => item.genre)).size;
  return { wins: observed - 1, pairs: available - 1 };
}

function getFavorites(rankings) {
  const totals = Object.fromEntries(['artists', 'songs', 'albums', 'genres', 'moods'].map(key => [key, new Map()]));
  function add(key, label, weight) {
    totals[key].set(label, (totals[key].get(label) ?? 0) + weight);
  }

  for (const { content, items } of rankings) {
    items.slice(0, Math.floor(items.length / 2)).forEach((item, index) => {
      const weight = (items.length - 1 - index) / (items.length - 1);
      const artist = artistById.get(item.artistId ?? item.id).name;
      add('artists', artist, weight);
      if (content !== 'Artists') add(content.toLowerCase(), `${item.title} — ${artist}`, weight);
      add('genres', item.genre, weight);
      item.moods.forEach(mood => add('moods', mood, weight));
    });
  }
  return Object.fromEntries(Object.entries(totals).map(([key, values]) => [
    key, [...values].sort(([a, x], [b, y]) => y - x || a.localeCompare(b)).slice(0, 3).map(([label]) => label),
  ]));
}

function analyzeListener(body) {
  const parsed = parseRankings(body);
  if (parsed.error) return parsed;
  const { rankings } = parsed;
  const placements = rankings.reduce((sum, ranking) => sum + ranking.items.length, 0);
  const samples = rankings.map(({ items }) => ({
    items,
    evidence: items.map(item => traitEvidence(item, artistById.get(item.artistId ?? item.id))),
  }));

  const scores = traits.map(([key, label]) => {
    let wins = 0;
    let opportunities = 0;
    let games = 0;
    for (const { items, evidence } of samples) {
      const result = key === 'diversity' ? diversityPairs(items) : rankPairs(evidence, key);
      if (!result.pairs) continue;
      wins += result.wins;
      opportunities += result.pairs;
      games++;
    }
    return { key, label, score: opportunities ? Math.round(wins * 100 / opportunities) : null, games, opportunities };
  });

  const qualifying = placements >= 6 && rankings.length >= 2
    ? scores.filter(entry => entry.games >= 2 && entry.score >= 60)
      .sort((a, b) => b.score - a.score || b.opportunities - a.opportunities)
    : [];
  const [primary, secondary] = qualifying.map(entry => traits.find(trait => trait[0] === entry.key));
  const description = primary
    ? `In your rankings, you tend to put ${primary[3]} first${secondary ? `, with a second preference for ${secondary[3]}` : ''}.`
    : 'There is not enough consistent evidence for a listener type yet. Complete more rankings with different options.';
  return {
    rankings: rankings.length, placements, scores, favorites: getFavorites(rankings),
    primaryType: primary?.[2] ?? null, secondaryType: secondary?.[2] ?? null, description,
  };
}

module.exports = { analyzeListener, profileRankingLimit };
