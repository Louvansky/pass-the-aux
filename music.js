const catalog = require('./data/music.json');

const categories = {
  genres: ['Hip-Hop', 'All genres', 'R&B', 'Pop', 'Rock', 'Jazz'],
  eras: ['All eras', 'Before 1990', '1990s', '2000s', '2010s', '2020s'],
  contentTypes: ['Artists', 'Songs', 'Albums'],
  moods: ['Heartbreak', 'Turn-up', 'Motivation', 'Late-night drive'],
  rankingCriteria: ['Best overall'],
  artistPopularity: ['Balanced mix', 'Mainstream', 'Lesser-known'],
  modes: ['Blind Rankings', 'Head-to-Head', 'Aux Battle', 'Music Tournament', 'Album Rankings', 'Guess the Listener'],
  players: [1, 2, 3, 4, 5, 6],
  rounds: [3, 5, 7, 10],
};

const allowedSettings = {
  mode: categories.modes,
  content: categories.contentTypes,
  genre: categories.genres,
  era: categories.eras,
  category: [...categories.rankingCriteria, ...categories.moods],
  popularity: categories.artistPopularity,
  players: categories.players,
  rounds: categories.rounds,
};

function validateSettings(settings) {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
    return 'Send a JSON object with the game settings.';
  }
  if (Object.keys(settings).some(key => !Object.hasOwn(allowedSettings, key))) {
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
  if (settings.mode === 'Aux Battle' && settings.content !== 'Songs') {
    return 'Aux Battle requires Songs as the content type.';
  }
  if (settings.mode === 'Album Rankings' && settings.content !== 'Albums') {
    return 'Album Rankings requires Albums as the content type.';
  }
}

function shuffle(items) {
  for (let index = items.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [items[index], items[other]] = [items[other], items[index]];
  }
  return items;
}

function generate(settings) {
  const eraFor = year => year < 1990 ? 'Before 1990' : `${Math.floor(year / 10) * 10}s`;
  const matches = catalog.map(entry => {
    const content = {
      Artists: [entry.artist, entry.year],
      Songs: [entry.song, entry.songYear],
      Albums: [entry.album, entry.albumYear],
    };
    const [title, year] = content[settings.content];
    return { title, year, artist: entry.artist, genre: entry.genre, popularity: entry.popularity, moods: entry.moods };
  }).filter(entry =>
    (settings.genre === 'All genres' || entry.genre === settings.genre) &&
    (settings.era === 'All eras' || eraFor(entry.year) === settings.era) &&
    (settings.popularity === 'Balanced mix' || entry.popularity === settings.popularity) &&
    (settings.category === 'Best overall' || entry.moods.includes(settings.category))
  );

  if (!matches.length) return null;

  let picks = shuffle(matches);
  if (settings.popularity === 'Balanced mix') {
    const mainstream = picks.filter(entry => entry.popularity === 'Mainstream');
    const lesserKnown = picks.filter(entry => entry.popularity === 'Lesser-known');
    const groups = shuffle([mainstream, lesserKnown]);
    picks = [];
    while (picks.length < settings.rounds && groups.some(group => group.length)) {
      for (const group of groups) {
        if (group.length && picks.length < settings.rounds) picks.push(group.pop());
      }
    }
  }

  const selections = picks.slice(0, settings.rounds).map(({ moods, ...entry }) => entry);
  const challenges = settings.mode === 'Aux Battle'
    ? selections.map((entry, index) => {
        const moods = picks[index].moods;
        const mood = settings.category === 'Best overall'
          ? moods[Math.floor(Math.random() * moods.length)]
          : settings.category;
        const prompts = {
          Heartbreak: 'Pick a song for getting through heartbreak.',
          'Turn-up': 'Pick a song to get the party started.',
          Motivation: 'Pick a song that gets you ready to take on a challenge.',
          'Late-night drive': 'Pick a song for a late-night drive.',
        };
        return { mood, prompt: prompts[mood], example: entry.title };
      })
    : [];
  return { settings, selections, challenges };
}

module.exports = { categories, validateSettings, generate };
