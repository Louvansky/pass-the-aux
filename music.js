const { variants, challenges: blindChallenges, hiddenTiers, validateBlindSettings, chooseBlindChallenge, competitiveSelections, challengeRelevance, contextualOrder } = require('./blind-ranking');
const artists = require('./data/artists.json');
const songs = require('./data/songs.json');
const albums = require('./data/albums.json');
const { challengeCategories, drawAuxChallenges } = require('./aux-battle');
const { normalizeSongText } = require('./public/aux-ballot');
const { makeListeningCatalog, orderListeningTracks, verified } = require('./blind-listening');

const artistsById = new Map(artists.map(artist => [artist.id, artist]));
const albumsById = new Map(albums.map(album => [album.id, album]));
const listening = makeListeningCatalog(songs);
const artistsWithVideos = new Set(artists.filter(artist => listening.artistTracks(artist.id).some(verified))
  .map(artist => artist.id));
const mainTier = 'Very mainstream';
const tiers = [mainTier, 'Low-key mainstream', 'Regional', 'Emerging', 'Underrated'];
const genres = ['Hip-Hop', 'Rap', 'R&B', 'All genres', 'Pop', 'Afrobeats', 'Dancehall', 'Reggae', 'Haitian Kompa', 'Rap Kreyol', 'Latin', 'Gospel', 'Rock', 'Jazz'];

function matchesGenre(entry, genre) {
  return genre === 'All genres' || entry.genre === genre || (genre === 'Rap' && entry.rap);
}

const categories = {
  challengeCategories,
  blindVariants: variants,
  blindChallenges,
  blindDiscography: { Songs: [], Albums: [] },
  genres,
  subgenres: Object.fromEntries(genres.map(genre => [
    genre, [...new Set([...artists, ...songs, ...albums].filter(entry => matchesGenre(entry, genre))
      .map(entry => entry.subgenre))].sort(),
  ])),
  eras: ['All Time', '80s & 90s', '2000s', '2010s & 2020s'],
  contentTypes: ['Artists', 'Songs', 'Albums'],
  moods: ['Heartbreak', 'Turn-up', 'Motivation', 'Nostalgia', 'Romantic', 'Chill', 'Late-night drive'],
  situations: ['Late-night drive', 'Gym', 'Party', 'Date night', 'Relaxing', 'Reflection'],
  rankingCriteria: ['Best overall', 'Production', 'Lyrical content', 'Replay value', 'Features', 'Lyrical ability', 'Storytelling', 'Vocals', 'Overall quality'],
  discographyArtists: artists.filter(artist => albums.filter(album => album.artistId === artist.id).length > 1)
    .map(artist => artist.name).sort(),
  artistPopularity: ['Balanced mix', ...tiers],
  modes: ['Blind Rankings', 'Head-to-Head', 'Aux Battle', 'Music Tournament', 'Album Rankings', 'Guess the Listener'],
  players: [1, 2, 3, 4, 5, 6],
  rounds: [3, 5, 7, 10],
};

for (const [content, entries] of [['Songs', songs], ['Albums', albums]]) {
  const counts = new Map();
  for (const entry of entries) counts.set(entry.artistId, (counts.get(entry.artistId) ?? 0) + 1);
  categories.blindDiscography[content] = artists.filter(artist => counts.get(artist.id) >= 2)
    .map(artist => artist.name).sort();
}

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
const situations = ['Any situation', ...categories.situations];

function validateSettings(settings) {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
    return 'Send a JSON object with the game settings.';
  }
  if (Object.keys(settings).some(key => !['mood', 'artist', 'subgenre', 'situation', 'recentIds', 'challengeCategory', 'previewOnly', 'blindVariant', 'blindChallenge', 'blindQuestion', 'blindExclude', 'recentTrackIds'].includes(key) && !Object.hasOwn(allowedSettings, key))) {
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
    if (field === 'rounds' && value === 15 && settings.mode === 'Blind Rankings') continue;
    if (!options.includes(value)) {
      return `Unsupported "${field}". Choose one of: ${options.join(', ')}.`;
    }
  }
  if (Object.hasOwn(settings, 'mood') &&
      (!moods.includes(settings.mood) || !categories.rankingCriteria.includes(settings.category))) {
    return 'Choose a supported mood and a separate ranking criterion.';
  }
  if (Object.hasOwn(settings, 'subgenre') && settings.subgenre !== 'Any subgenre' &&
      !categories.subgenres[settings.genre].includes(settings.subgenre)) {
    return 'Choose a subgenre available for the selected genre.';
  }
  if (Object.hasOwn(settings, 'situation') && !situations.includes(settings.situation)) {
    return 'Choose a supported situation.';
  }
  if (Object.hasOwn(settings, 'recentIds') &&
      (!Array.isArray(settings.recentIds) || settings.recentIds.length > 16 ||
        !settings.recentIds.every(id => typeof id === 'string' && /^[a-z0-9-]{1,80}$/.test(id)))) {
    return 'Send up to 16 valid recent selection IDs.';
  }
  if (Object.hasOwn(settings, 'recentTrackIds') &&
      (settings.mode !== 'Blind Rankings' || !['Artists', 'Albums'].includes(settings.content) ||
        !Array.isArray(settings.recentTrackIds) || settings.recentTrackIds.length > 16 ||
        !settings.recentTrackIds.every(id => typeof id === 'string' && /^[a-z0-9-]{1,80}$/.test(id)))) {
    return 'Send up to 16 recent track IDs for Blind artist or album rankings.';
  }
  if (settings.mode === 'Aux Battle' && settings.content !== 'Songs') {
    return 'Aux Battle requires Songs as the content type.';
  }
  if (Object.hasOwn(settings, 'challengeCategory') &&
      (settings.mode !== 'Aux Battle' || !challengeCategories.includes(settings.challengeCategory) || settings.players < 2)) {
    return 'Choose a supported Aux Battle challenge and 2–6 players.';
  }
  if (Object.hasOwn(settings, 'previewOnly') &&
      (typeof settings.previewOnly !== 'boolean' || settings.mode !== 'Blind Rankings' || settings.content !== 'Artists')) {
    return 'The video preview pool is available for Blind Rankings artists.';
  }
  if (settings.mode === 'Album Rankings' && settings.content !== 'Albums') {
    return 'Album Rankings requires Albums as the content type.';
  }
  const blindError = validateBlindSettings(settings);
  if (blindError) return blindError;
  if (Object.hasOwn(settings, 'artist')) {
    const artists = settings.mode === 'Album Rankings' ? categories.discographyArtists :
      settings.blindVariant === 'Discography Mode' ? categories.blindDiscography[settings.content] : [];
    if (!artists?.includes(settings.artist)) return 'Choose a supported artist for this discography.';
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

const pools = {
  Artists: artists.map(artist => ({ ...artist, title: artist.name, artistId: artist.id })),
  Songs: songs,
  Albums: albums,
};

const prompts = {
  Heartbreak: 'Pick a song for getting through heartbreak.',
  'Turn-up': 'Pick a song to get the party started.',
  Motivation: 'Pick a song that gets you ready to take on a challenge.',
  Nostalgia: 'Pick a song that brings back a memory.',
  Romantic: 'Pick a song for a romantic moment.',
  Chill: 'Pick a song for unwinding.',
  'Late-night drive': 'Pick a song for a late-night drive.',
  Gym: 'Pick a song to power a workout.',
  Party: 'Pick a song to bring people onto the dance floor.',
  'Date night': 'Pick a song for date night.',
  Relaxing: 'Pick a song for a quiet break.',
  Reflection: 'Pick a song to listen to when you need time to think.',
};

function interleave(groups) {
  const result = [];
  const queues = groups.filter(group => group.length).map(group => [...group].reverse());
  while (queues.some(queue => queue.length)) {
    for (const queue of queues) {
      if (queue.length) result.push(queue.pop());
    }
  }
  return result;
}

function hasArtistPreview(entry) {
  return artistsWithVideos.has(entry.artistId);
}

function orderPicks(entries, balanced, featurePreviews = false, score) {
  let random = score ? contextualOrder(entries, score) : shuffle(entries);
  if (featurePreviews && !score) {
    random = interleave([random.filter(hasArtistPreview), random.filter(entry => !hasArtistPreview(entry))]);
  }
  if (!balanced) return spreadArtists(random);
  const groups = new Map(tiers.map(tier => [tier, []]));
  for (const entry of random) groups.get(entry.popularity).push(entry);
  const others = interleave(shuffle(tiers.slice(1)).map(tier => spreadArtists(groups.get(tier))));
  const challengers = score ? spreadArtists(contextualOrder(others, score)) : others;
  return interleave(shuffle([spreadArtists(groups.get(mainTier)), challengers]));
}

function spreadArtists(entries) {
  const groups = new Map();
  for (const entry of entries) {
    if (!groups.has(entry.artistId)) groups.set(entry.artistId, []);
    groups.get(entry.artistId).push(entry);
  }
  return interleave([...groups.values()]);
}

function generate(settings) {
  if (settings.challengeCategory) {
    return { settings, selections: [], challenges: drawAuxChallenges(settings, shuffle) };
  }
  const mood = settings.mood ?? (categories.moods.includes(settings.category) ? settings.category : 'Any mood');
  const situation = settings.situation ?? 'Any situation';
  const legacyTiers = { Mainstream: mainTier, 'Lesser-known': 'Low-key mainstream' };
  const popularity = legacyTiers[settings.popularity] ?? settings.popularity;
  const balanced = popularity === 'Balanced mix';
  const artistRound = settings.mode === 'Blind Rankings' && settings.content === 'Artists';
  const matches = pools[settings.content].filter(entry => {
    const artist = artistsById.get(entry.artistId);
    return (settings.blindVariant !== 'Hidden Gems' || hiddenTiers.includes(artist.popularity)) &&
      (!settings.previewOnly || hasArtistPreview(entry)) &&
      (!settings.artist || artist.name === settings.artist) &&
      matchesGenre(entry, settings.genre) &&
      (!settings.subgenre || settings.subgenre === 'Any subgenre' || entry.subgenre === settings.subgenre) &&
      matchesEra(settings.era, entry.year) &&
      (balanced || artist.popularity === popularity) &&
      (mood === 'Any mood' || entry.moods.includes(mood)) &&
      (situation === 'Any situation' || entry.situations.includes(situation));
  }).map(entry => {
    const artist = artistsById.get(entry.artistId);
    return { ...entry, artist: artist.name, popularity: artist.popularity };
  });

  if (!matches.length) return null;

  const recent = new Set(settings.recentIds);
  const crossArtistAlbums = settings.mode === 'Album Rankings' && !settings.artist;
  const seen = new Set();
  const uniqueEntries = entries => shuffle(entries).filter(entry => {
    const key = crossArtistAlbums ? entry.artistId :
      JSON.stringify([entry.artistId, entry.title.normalize('NFKC').trim().toLowerCase()]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const fresh = uniqueEntries(matches.filter(entry => !recent.has(entry.id)));
  const repeats = uniqueEntries(matches.filter(entry => recent.has(entry.id)));
  const limit = settings.rounds + (settings.mode === 'Head-to-Head' || settings.blindVariant === 'Chaos Mode' ? 1 : 0);
  const blind = settings.mode === 'Blind Rankings';
  const blindChallenge = blind ? chooseBlindChallenge(settings, shuffle) : null;
  const hasContext = blindChallenge && (blindChallenge.mood || blindChallenge.criterion || blindChallenge.popularity);
  const relevance = hasContext ? new Map(matches.map(entry => [entry.id,
    challengeRelevance(entry, blindChallenge, artistRound ? listening.artistTracks(entry.artistId) :
      settings.content === 'Albums' ? listening.albumTracks(entry.id) : []),
  ])) : null;
  const score = relevance ? entry => relevance.get(entry.id) : undefined;
  let freshDraw = orderPicks(fresh, balanced, artistRound, score);
  let repeatDraw = orderPicks(repeats, balanced, artistRound, score);
  if (settings.blindVariant === 'Controversial Rankings') {
    freshDraw = competitiveSelections(freshDraw, limit, balanced, score);
    repeatDraw = competitiveSelections(repeatDraw, limit, balanced, score);
  }
  const draw = [...freshDraw, ...repeatDraw].slice(0, limit).map(entry => {
    if (!blind) return entry;
    if (settings.content === 'Songs') {
      const artwork = albumsById.get(entry.albumId)?.artwork;
      return { ...listening.withVideo(entry), ...(artwork ? { artwork } : {}) };
    }
    const tracks = artistRound ? listening.artistTracks(entry.artistId) : listening.albumTracks(entry.id);
    const listeningTracks = orderListeningTracks(tracks, entry, settings, blindChallenge, matchesEra, shuffle);
    return { ...entry, listeningTracks, previewTrack: listeningTracks[0] };
  });

  const reserve = settings.blindVariant === 'Chaos Mode' && draw.length > settings.rounds ? draw.pop() : null;
  const selections = draw;
  const challenges = settings.mode === 'Aux Battle'
    ? selections.map(entry => {
        const tag = situation !== 'Any situation' ? situation :
          mood !== 'Any mood' ? mood : shuffle([...entry.moods, ...entry.situations])[0];
        return {
          mood: mood === 'Any mood' ? (entry.moods[0] ?? null) : mood,
          prompt: prompts[tag] ?? 'Pick a song you would put on to introduce someone to this genre.',
          example: entry.title,
        };
      })
    : [];
  return { settings, selections, challenges, ...(blind ? { blindChallenge, reserve } : {}) };
}

function searchSongs(query) {
  const words = normalizeSongText(query).split(' ');
  return songs.filter(song => {
    const name = artistsById.get(song.artistId).name;
    const searchable = normalizeSongText(`${song.title} ${name}`);
    return words.every(word => searchable.includes(word));
  }).slice(0, 12).map(song => ({
    title: song.title,
    artist: artistsById.get(song.artistId).name,
    youtubeId: song.youtubeId,
  }));
}

module.exports = { categories, validateSettings, generate, searchSongs };
