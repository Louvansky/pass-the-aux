const catalog = require('./data/music.json');
const mainstreamTier = 'Very mainstream';
const lowKeyTier = 'Low-key mainstream';
const albumCounts = new Map();
for (const entry of catalog) {
  if (!albumCounts.has(entry.artist)) albumCounts.set(entry.artist, new Set());
  albumCounts.get(entry.artist).add(entry.album);
}

const categories = {
  genres: ['Hip-Hop', 'Rap', 'R&B', 'All genres', 'Pop', 'Rock', 'Jazz'],
  eras: ['All Time', '80s & 90s', '2000s', '2010s & 2020s'],
  contentTypes: ['Artists', 'Songs', 'Albums'],
  moods: ['Heartbreak', 'Turn-up', 'Motivation', 'Late-night drive'],
  rankingCriteria: ['Best overall', 'Production', 'Lyrical content', 'Replay value', 'Features'],
  discographyArtists: [...albumCounts].filter(([, albums]) => albums.size > 1)
    .map(([artist]) => artist).sort(),
  artistPopularity: ['Balanced mix', mainstreamTier, lowKeyTier],
  modes: ['Blind Rankings', 'Head-to-Head', 'Aux Battle', 'Music Tournament', 'Album Rankings', 'Guess the Listener'],
  players: [1, 2, 3, 4, 5, 6],
  rounds: [3, 5, 7, 10],
};

const allowedSettings = {
  mode: categories.modes,
  content: categories.contentTypes,
  genre: categories.genres,
  era: [...categories.eras, 'Old School', 'New School', 'All eras', 'Before 1990', '1990s', '2010s', '2020s'],
  category: [...categories.rankingCriteria, ...categories.moods],
  popularity: [...categories.artistPopularity, 'Mainstream', 'Lesser-known'],
  players: categories.players,
  rounds: categories.rounds,
};

const moods = ['Any mood', ...categories.moods];

function validateSettings(settings) {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
    return 'Send a JSON object with the game settings.';
  }
  if (Object.keys(settings).some(key => !['mood', 'artist'].includes(key) && !Object.hasOwn(allowedSettings, key))) {
    return 'The request includes an unknown game setting.';
  }

  for (const [field, options] of Object.entries(allowedSettings)) {
    const value = settings[field];
    if (value == null || (typeof value === 'string' && value.trim() === '')) {
      return `Provide a value for "${field}".`;
    }
    if (typeof value !== typeof options[0]) {
      return `"${field}" must be a ${typeof options[0]}.`;
    }
    if (!options.includes(value)) {
      return `Unsupported "${field}". Choose one of: ${options.join(', ')}.`;
    }
  }
  if (Object.hasOwn(settings, 'mood') &&
      (!moods.includes(settings.mood) || !categories.rankingCriteria.includes(settings.category))) {
    return 'Choose a supported mood and a separate ranking criterion.';
  }
  if (settings.mode === 'Aux Battle' && settings.content !== 'Songs') {
    return 'Aux Battle requires Songs as the content type.';
  }
  if (settings.mode === 'Album Rankings' && settings.content !== 'Albums') {
    return 'Album Rankings requires Albums as the content type.';
  }
  if (Object.hasOwn(settings, 'artist') &&
      (settings.mode !== 'Album Rankings' || !categories.discographyArtists.includes(settings.artist))) {
    return 'Choose a supported discography artist in Album Rankings.';
  }
}

function shuffle(items) {
  for (let index = items.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [items[index], items[other]] = [items[other], items[index]];
  }
  return items;
}

function matchesEra(era, year) {
  if (era === 'All Time' || era === 'All eras') return true;
  if (era === '80s & 90s') return year >= 1980 && year < 2000;
  if (era === '2010s & 2020s') return year >= 2010 && year < 2030;
  if (era === 'Old School') return year < 2010;
  if (era === 'New School') return year >= 2010;
  const decade = year < 1990 ? 'Before 1990' : `${Math.floor(year / 10) * 10}s`;
  return era === decade;
}

function generate(settings) {
  const mood = settings.mood ?? (categories.moods.includes(settings.category) ? settings.category : 'Any mood');
  const legacyTiers = { Mainstream: mainstreamTier, 'Lesser-known': lowKeyTier };
  const popularity = legacyTiers[settings.popularity] ?? settings.popularity;
  const matches = catalog.filter(entry => !settings.artist || entry.artist === settings.artist).filter(entry =>
    settings.genre === 'All genres' ||
    entry.genre === settings.genre ||
    (settings.genre === 'Rap' && entry.genre === 'Hip-Hop' && !entry.instrumental)
  ).map(entry => {
    const content = {
      Artists: [entry.artist, entry.year],
      Songs: [entry.song, entry.songYear],
      Albums: [entry.album, entry.albumYear],
    };
    const [title, year] = content[settings.content];
    const youtubeId = settings.content === 'Songs' ? entry.youtubeId : undefined;
    return { title, year, artist: entry.artist, genre: entry.genre, popularity: entry.popularity, moods: entry.moods, youtubeId };
  }).filter(entry =>
    matchesEra(settings.era, entry.year) &&
    (popularity === 'Balanced mix' || entry.popularity === popularity) &&
    (mood === 'Any mood' || entry.moods.includes(mood))
  );

  if (!matches.length) return null;

  const limit = settings.rounds + (settings.mode === 'Head-to-Head' ? 1 : 0);
  const unique = new Map();
  for (const entry of shuffle(matches)) {
    const crossArtistAlbums = settings.mode === 'Album Rankings' && !settings.artist;
    const key = crossArtistAlbums ? entry.artist : JSON.stringify([entry.artist, entry.title]);
    if (!unique.has(key)) unique.set(key, entry);
  }
  let picks = [...unique.values()];
  if (popularity === 'Balanced mix') {
    const mainstream = picks.filter(entry => entry.popularity === mainstreamTier);
    const lowKey = picks.filter(entry => entry.popularity === lowKeyTier);
    const groups = shuffle([mainstream, lowKey]);
    picks = [];
    while (picks.length < limit && groups.some(group => group.length)) {
      for (const group of groups) {
        if (group.length && picks.length < limit) picks.push(group.pop());
      }
    }
  }

  const selections = picks.slice(0, limit).map(({ moods, ...entry }) => entry);
  const challenges = settings.mode === 'Aux Battle'
    ? selections.map((entry, index) => {
        const moods = picks[index].moods;
        const challengeMood = mood === 'Any mood'
          ? moods[Math.floor(Math.random() * moods.length)]
          : mood;
        const prompts = {
          Heartbreak: 'Pick a song for getting through heartbreak.',
          'Turn-up': 'Pick a song to get the party started.',
          Motivation: 'Pick a song that gets you ready to take on a challenge.',
          'Late-night drive': 'Pick a song for a late-night drive.',
        };
        return { mood: challengeMood, prompt: prompts[challengeMood], example: entry.title };
      })
    : [];
  return { settings, selections, challenges };
}

module.exports = { categories, validateSettings, generate };
