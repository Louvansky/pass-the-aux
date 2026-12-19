const { experiences, byId: blindExperiences, validateSession, matchesExperience, paceLineup } = require('./blind-sessions');
const { championshipDraw, championshipQuestion, championshipPrompts, civilWarPool, fixedMatchups, crossGenreDraw, validateHeadSettings, variants: headVariants, questions: headQuestions } = require('./head-to-head');
const { blindGenre, genreNames, allGenres, selectedGenres, genreEntries, entryGenres, validateGenres } = require('./music-genres');
const { variants, challenges: blindChallenges, hiddenTiers, validateBlindSettings, chooseBlindChallenge, competitiveSelections, challengeRelevance, contextualOrder } = require('./blind-ranking');
const artists = require('./data/artists.json');
const songs = require('./data/songs.json');
const albums = require('./data/albums.json');
const { challengeCategories, drawAuxChallenges } = require('./aux-battle');
const { normalizeSongText } = require('./public/aux-ballot');
const { makeListeningCatalog, orderListeningTracks, verified } = require('./blind-listening');

const { catalog: rotationCatalog, rotationTags, preferences: rotationPreferences, validateRotation, matchesRotation } = require('./blind-rotation');
const blindListening = makeListeningCatalog([...songs, ...rotationCatalog.Songs]);
const blindArtists = [...artists, ...rotationCatalog.Artists];

const artistsById = new Map(artists.map(artist => [artist.id, artist]));
const blindArtistsById = new Map(blindArtists.map(artist => [artist.id, artist]));
const albumsById = new Map(albums.map(album => [album.id, album]));
const listening = makeListeningCatalog(songs);
const blindAlbumsById = new Map([...albums, ...rotationCatalog.Albums].map(album => [album.id, album]));
const artistsWithVideos = new Set(blindArtists.filter(artist => blindListening.artistTracks(artist.id).some(verified))
  .map(artist => artist.id));
const mainTier = 'Very mainstream';
const tiers = [mainTier, 'Low-key mainstream', 'Regional', 'Emerging', 'Underrated'];
const genres = [...genreNames, allGenres];
const blindGenreOverrides = require('./data/blind-genre-overrides.json');
function blindEntry(entry) {
  const override = blindGenreOverrides[entry.id];
  const tags = genreEntries(override ?? entry).map(tag => ({ ...tag, genre: blindGenre(tag.genre) })).filter(tag => tag.genre);
  if (!tags.length) return { ...entry, genre: null, subgenre: null, otherGenres: [] };
  const [primary, ...otherGenres] = tags;
  return { ...entry, ...primary, otherGenres };
}
const genreTags = [...artists, ...songs, ...albums].flatMap(genreEntries);
const categories = {
  challengeCategories,
  blindVariants: variants,
  blindExperiences: experiences.filter(pool => !pool.headOnly).map(({ id, label, genres }) => ({ id, label, genres })),
  headExperiences: experiences.map(({ id, label, genres }) => ({ id, label, genres })),
  rotationTags,
  rotationPreferences: Object.keys(rotationPreferences),
  headVariants,
  headQuestions: headQuestions.map(([id, text]) => ({ id, text })),
  blindChallenges,
  blindDiscography: { Songs: [], Albums: [] },
  headDiscography: { Songs: [], Albums: [] },
  genres,
  subgenres: Object.fromEntries(genres.map(genre => [
    genre, [...new Set(genreTags.filter(tag => genre === allGenres || tag.genre === genre)
      .map(tag => tag.subgenre))].sort(),
  ])),
  eras: ['All Time', 'Before 1980', '80s & 90s', '2000s', '2010s & 2020s'],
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

function eligibleDiscography(artistPool, releases) {
  const counts = new Map();
  for (const entry of releases) counts.set(entry.artistId, (counts.get(entry.artistId) ?? 0) + 1);
  return artistPool.filter(artist => counts.get(artist.id) >= 2).map(artist => artist.name).sort();
}

for (const [content, releases] of [['Songs', songs], ['Albums', albums]]) {
  categories.headDiscography[content] = eligibleDiscography(artists, releases);
  categories.blindDiscography[content] = eligibleDiscography(blindArtists, [...releases, ...rotationCatalog[content]]);
}

const allowedSettings = {
  mode: categories.modes,
  content: categories.contentTypes,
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
  if (Object.keys(settings).some(key => !['headVariant', 'headChallenge', 'headQuestion', 'headChangingCriteria', 'genre', 'genres', 'recentArtistIds', 'mood', 'artist', 'subgenre', 'situation', 'recentIds', 'challengeCategory', 'previewOnly', 'rotationTags', 'rotationPopularity', 'blindExperience', 'blindRotationIds', 'blindVariant', 'blindChallenge', 'blindQuestion', 'blindExclude', 'recentTrackIds'].includes(key) && !Object.hasOwn(allowedSettings, key))) {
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
    if (field === 'rounds' && [15, 20].includes(value) && settings.mode === 'Head-to-Head') continue;
    if (field === 'rounds' && value === 15 && settings.mode === 'Blind Rankings') continue;
    if (!options.includes(value)) {
      return `Unsupported "${field}". Choose one of: ${options.join(', ')}.`;
    }
  }
  if (Object.hasOwn(settings, 'mood') &&
      (!moods.includes(settings.mood) || !categories.rankingCriteria.includes(settings.category))) {
    return 'Choose a supported mood and a separate ranking criterion.';
  }
  const genreError = validateGenres(settings);
  if (genreError) return genreError;
  const rotationError = validateRotation(settings);
  if (rotationError) return rotationError;
  const sessionError = validateSession(settings);
  if (sessionError) return sessionError;
  if (Object.hasOwn(settings, 'subgenre') && settings.subgenre !== 'Any subgenre' &&
      !selectedGenres(settings).some(genre => categories.subgenres[genre].includes(settings.subgenre))) {
    return 'Choose a subgenre available for the selected genres.';
  }
  if (Object.hasOwn(settings, 'recentArtistIds') &&
      (settings.content !== 'Artists' || !Array.isArray(settings.recentArtistIds) ||
        settings.recentArtistIds.length > 32 || new Set(settings.recentArtistIds).size !== settings.recentArtistIds.length ||
        !settings.recentArtistIds.every(id => typeof id === 'string' && /^[a-z0-9-]{1,80}$/.test(id)))) {
    return 'Send up to 32 distinct recent artist IDs for artist rankings.';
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
      (typeof settings.previewOnly !== 'boolean' || settings.mode !== 'Blind Rankings')) {
    return 'The video preview pool is available for Blind Rankings.';
  }
  if (settings.mode === 'Album Rankings' && settings.content !== 'Albums') {
    return 'Album Rankings requires Albums as the content type.';
  }
  const headError = validateHeadSettings(settings, selectedGenres(settings));
  if (headError) return headError;
  const blindError = validateBlindSettings(settings);
  if (blindError) return blindError;
  if (Object.hasOwn(settings, 'artist')) {
    const artists = settings.mode === 'Album Rankings' ? categories.discographyArtists :
      settings.blindVariant === 'Discography Mode' ? categories.blindDiscography[settings.content] :
        settings.headVariant === 'Civil War' ? categories.headDiscography[settings.content] : [];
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
  if (era === 'Before 1980') return year < 1980;
  if (era === '80s & 90s') return year >= 1980 && year < 2000;
  if (era === '2010s & 2020s') return year >= 2010 && year < 2030;
  if (era === 'Old School') return year < 2010;
  if (era === 'New School') return year >= 2010;
  const decade = year < 1990 ? 'Before 1990' : `${Math.floor(year / 10) * 10}s`;
  return era === decade;
}

function matchesEntryEra(entry, era) {
  if (entry.id !== entry.artistId || !entry.activeDecades?.length) return matchesEra(era, entry.year);
  return entry.activeDecades.some(decade => matchesEra(era, decade));
}

function draftArtist(entry, settings) {
  const artist = { ...entry, artistId: entry.id, artist: entry.name, title: entry.name };
  const tracks = listening.artistTracks(entry.id);
  artist.listeningTracks = orderListeningTracks(tracks, artist, settings, undefined, matchesEra, shuffle);
  return artist;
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

function orderPicks(entries, balanced, score) {
  const random = score ? contextualOrder(entries, score) : shuffle(entries);
  if (!balanced) return spreadArtists(random);
  const groups = new Map(shuffle([...tiers]).map(tier => [tier, []]));
  for (const entry of random) groups.get(entry.popularity).push(entry);
  const buckets = [...groups.values()].map(spreadArtists);
  if (!score) return interleave(buckets);
  // Give each tier a turn among relevant picks, with the rest still eligible.
  return [
    ...interleave(buckets.map(bucket => bucket.filter(item => score(item) > 0))),
    ...interleave(buckets.map(bucket => bucket.filter(item => score(item) <= 0))),
  ];
}

function spreadArtists(entries) {
  const groups = new Map();
  for (const entry of entries) {
    if (!groups.has(entry.artistId)) groups.set(entry.artistId, []);
    groups.get(entry.artistId).push(entry);
  }
  return interleave([...groups.values()]);
}

function balanceGenres(candidates, membership, selected, limit, recent) {
  if (selected.length === 1) return candidates.slice(0, limit);
  const draw = [];
  const counts = new Map(shuffle([...selected]).map(genre => [genre, 0]));
  const used = new Set();
  const entries = new Map([...counts.keys()].map(genre => [genre, []]));
  for (const item of candidates) {
    for (const genre of membership.get(item.id)) entries.get(genre).push(item);
  }
  const offsets = new Map([...counts.keys()].map(genre => [genre, 0]));
  const next = genre => entries.get(genre)[offsets.get(genre)];
  while (draw.length < limit) {
    const available = [...counts.keys()].filter(genre => {
      while (used.has(next(genre)?.id)) offsets.set(genre, offsets.get(genre) + 1);
      return Boolean(next(genre));
    });
    const genre = available.sort((a, b) => counts.get(a) - counts.get(b) ||
      Number(recent.has(next(a).id)) - Number(recent.has(next(b).id)))[0];
    if (!genre) break;
    const item = next(genre);
    draw.push({ ...item, drawGenre: genre });
    used.add(item.id);
    counts.set(genre, counts.get(genre) + 1);
  }
  return draw;
}

const blindPools = Object.fromEntries(Object.entries(pools).map(([kind, entries]) => [kind, [...entries, ...rotationCatalog[kind].map(entry => kind === 'Artists'
  ? { ...entry, title: entry.name, artistId: entry.id } : entry)].map(blindEntry)]));

function generate(settings) {
  if (settings.challengeCategory) {
    return { settings, selections: [], challenges: drawAuxChallenges(settings, shuffle) };
  }
  const mood = settings.mood ?? (categories.moods.includes(settings.category) ? settings.category : 'Any mood');
  const situation = settings.situation ?? 'Any situation';
  const legacyTiers = { Mainstream: mainTier, 'Lesser-known': 'Low-key mainstream' };
  const popularity = legacyTiers[settings.popularity] ?? settings.popularity;
  const rotationTier = rotationPreferences[settings.rotationPopularity];
  const balanced = popularity === 'Balanced mix' || Boolean(rotationTier);
  const artistRound = settings.content === 'Artists';
  const selected = selectedGenres(settings);
  const subgenre = settings.genre === 'Rap Kreyol' && (!settings.subgenre || settings.subgenre === 'Any subgenre')
    ? 'Haitian Hip-Hop' : settings.subgenre;
  const matchedGenres = new Map();
  const blind = settings.mode === 'Blind Rankings';
  const head = settings.mode === 'Head-to-Head';
  const experience = blind || head ? blindExperiences.get(settings.blindExperience) : undefined;
  const narrow = (blind || head) && (settings.rotationTags?.length || rotationTier);
  const sessionCatalog = blind || Boolean(head && (experience || narrow || settings.headVariant === 'Civil War' && artistRound));
  const playback = sessionCatalog ? blindListening : listening;
  const artistIndex = sessionCatalog ? blindArtistsById : artistsById;
  const personalIds = settings.blindRotationIds && new Set(settings.blindRotationIds);
  const playbackRequired = experience || narrow || (blind && settings.previewOnly);
  let matches = (sessionCatalog ? blindPools : pools)[settings.content].filter(entry => {
    const eligibleGenres = entryGenres(entry, selected, subgenre).filter(genre => !experience || experience.genres.includes(genre));
    if (!eligibleGenres.length) return false;
    const artist = artistIndex.get(entry.artistId);
    if (head && settings.headVariant === 'Heavyweight Battles' && !['Very mainstream', 'Low-key mainstream'].includes(artist.popularity)) return false;
    if ((personalIds && !personalIds.has(entry.id)) || !matchesExperience(experience, entry, artist)) return false;
    if (narrow && (!eligibleGenres.includes('Hip-Hop/Rap') ||
        !matchesRotation(entry, artist, settings.rotationTags, settings.rotationPopularity))) return false;
    if (playbackRequired && !(artistRound ? hasArtistPreview(entry) : settings.content === 'Songs'
      ? verified(playback.withVideo(entry)) : playback.albumTracks(entry.id).some(verified))) return false;
    matchedGenres.set(entry.id, narrow ? ['Hip-Hop/Rap'] : eligibleGenres);
    return (settings.blindVariant !== 'Hidden Gems' || hiddenTiers.includes(artist.popularity)) &&
      (!settings.artist || artist.name === settings.artist) &&
      (sessionCatalog || settings.genre !== 'Rap' || entry.rap) &&
      matchesEntryEra(entry, settings.era) &&
      (balanced || artist.popularity === popularity) &&
      (mood === 'Any mood' || entry.moods.includes(mood)) &&
      (situation === 'Any situation' || entry.situations.includes(situation));
  }).map(entry => {
    const artist = artistIndex.get(entry.artistId);
    return { ...entry, artist: artist.name, popularity: artist.popularity };
  });

  if (!matches.length) return null;

  const recent = new Set([...(settings.recentIds ?? []), ...(settings.recentArtistIds ?? [])]);
  let civilScene;
  if (head && artistRound && settings.headVariant === 'Civil War') {
    const scene = civilWarPool(matches, settings.rounds + 1, recent, shuffle);
    if (!scene) return null;
    [civilScene, matches] = scene;
  }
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
  const fixed = head && settings.headVariant === 'No Easy Answers';
  const limit = fixed ? Math.min(settings.rounds, settings.rounds >= 10 ? 5 : 7) : settings.rounds + (settings.mode === 'Head-to-Head' || settings.blindVariant === 'Chaos Mode' ? 1 : 0);
  const blindChallenge = blind ? chooseBlindChallenge(settings, shuffle) : null;
  const sessionQuestion = experience && (!settings.blindChallenge || settings.blindChallenge === 'random')
    ? { ...blindChallenge, text: experience.question } : blindChallenge;
  const headChallenge = head ? championshipQuestion(settings) : null;
  if (headChallenge && !settings.headChallenge) {
    if (experience) headChallenge.text = experience.question;
    else if (civilScene) headChallenge.text = `Who takes the crown in ${civilScene}?`;
  }
  const context = headChallenge ?? (blindChallenge && { ...blindChallenge, criterion: blindChallenge.criterion ??
    (['Best overall', 'Overall quality'].includes(settings.category) ? undefined : settings.category) });
  const hasContext = context && (context.mood || context.criterion || context.popularity);
  const relevance = hasContext ? new Map(matches.map(entry => [entry.id,
    challengeRelevance(entry, context, artistRound ? playback.artistTracks(entry.artistId) :
      settings.content === 'Albums' ? playback.albumTracks(entry.id) : []),
  ])) : null;
  const score = relevance ? entry => relevance.get(entry.id) : undefined;
  const orderSingleGenre = pool => {
    const ordered = orderPicks(pool, balanced, score);
    return settings.blindVariant === 'Controversial Rankings'
      ? competitiveSelections(ordered, limit, balanced, score) : ordered;
  };
  const order = pool => {
    if (selected.length === 1) return orderSingleGenre(pool);
    const ordered = shuffle([...selected]).map(genre =>
      orderSingleGenre(pool.filter(entry => matchedGenres.get(entry.id).includes(genre))));
    return [...new Map(interleave(ordered).map(entry => [entry.id, entry])).values()];
  };
  const freshDraw = order(fresh);
  const repeatDraw = order(repeats);
  if (settings.recentArtistIds?.length) {
    const recency = new Map(settings.recentArtistIds.map((id, index) => [id, index]));
    repeatDraw.sort((a, b) => (recency.get(b.id) ?? -1) - (recency.get(a.id) ?? -1));
  }
  const candidates = [...freshDraw, ...repeatDraw];
  const cross = settings.headVariant === 'Cross-Genre Clash'
    ? crossGenreDraw(candidates, matchedGenres, shuffle([...selected]), settings.rounds) : null;
  if (cross && !cross.rounds) return null;
  const orderedDraw = cross?.picks ?? (settings.mode === 'Head-to-Head'
    ? championshipDraw(candidates, limit, recent, score, settings.headVariant, matchedGenres)
    : balanceGenres(candidates, matchedGenres, selected, limit, recent));
  const draw = orderedDraw.map(entry => {
    if (!blind && !headChallenge) return entry;
    if (settings.content === 'Songs') {
      const artwork = (blind ? blindAlbumsById : albumsById).get(entry.albumId)?.artwork;
      return { ...playback.withVideo(entry), ...(artwork ? { artwork } : {}) };
    }
    const tracks = artistRound ? playback.artistTracks(entry.artistId) : playback.albumTracks(entry.id);
    const listeningTracks = orderListeningTracks(tracks, entry, settings, headChallenge ?? blindChallenge, matchesEra, shuffle);
    return { ...entry, listeningTracks, previewTrack: listeningTracks[0] };
  });

  const headPairs = fixed ? fixedMatchups(draw.length, settings.rounds) : undefined;
  const matchupCount = headPairs?.length ?? cross?.rounds ?? draw.length - 1;
  const headPrompts = headChallenge ? championshipPrompts(settings, matchupCount, headChallenge, draw) : undefined;
  const reserve = settings.blindVariant === 'Chaos Mode' && draw.length > settings.rounds ? draw.pop() : null;
  const selections = blind && (experience || personalIds) ? paceLineup(draw) : draw;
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
  return { settings, selections, challenges, ...(blind ? { blindChallenge: sessionQuestion, reserve } : {}), ...(headChallenge ? { headChallenge, matchupCount, ...(headPairs ? { headPairs } : {}), ...(headPrompts.length ? { headPrompts } : {}) } : {}) };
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

module.exports = { categories, validateSettings, generate, searchSongs, draftArtist, matchesEntryEra };
