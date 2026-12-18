const genreNames = ['Hip-Hop/Rap', 'R&B', 'Pop', 'Afrobeats', 'Dancehall', 'Reggae', 'Haitian Kompa',
  'Latin', 'Gospel', 'Rock', 'Jazz'];
const allGenres = 'All genres';
const legacyGenres = new Map([['Hip-Hop', 'Hip-Hop/Rap'], ['Rap', 'Hip-Hop/Rap'], ['Rap Kreyol', 'Hip-Hop/Rap']]);

const blindAliases = new Map([
  ...genreNames.map(name => [name.toLowerCase(), name]),
  ['rap', 'Hip-Hop/Rap'], ['hip-hop', 'Hip-Hop/Rap'], ['hip hop', 'Hip-Hop/Rap'],
  ['rap kreyol', 'Hip-Hop/Rap'], ['contemporary r&b', 'R&B'], ['r&b/soul', 'R&B'],
]);
const blindGenre = value => typeof value === 'string' ? blindAliases.get(value.trim().toLowerCase()) : undefined;

function selectedGenres(settings) {
  if (settings.mode === 'Blind Rankings') {
    if (settings.genre === allGenres) return genreNames;
    return [...new Set((settings.genres ?? [settings.genre]).map(blindGenre).filter(Boolean))];
  }
  if (settings.genres) return settings.genres;
  if (settings.genre === allGenres) return genreNames;
  return [legacyGenres.get(settings.genre) ?? settings.genre];
}

function genreEntries(entry) {
  return [{ genre: entry.genre, subgenre: entry.subgenre }, ...(entry.otherGenres ?? [])];
}

function entryGenres(entry, selected, subgenre) {
  return genreEntries(entry).filter(tag => selected.includes(tag.genre) &&
    (!subgenre || subgenre === 'Any subgenre' || subgenre === tag.subgenre)).map(tag => tag.genre);
}

function validateGenres(settings) {
  const supported = settings.mode === 'Blind Rankings' ? blindGenre : value => genreNames.includes(value);
  if (!Object.hasOwn(settings, 'genres')) {
    if (typeof settings.genre === 'string' &&
        (supported(settings.genre) || legacyGenres.has(settings.genre) || settings.genre === allGenres)) return;
    return 'Choose at least one supported genre.';
  }
  if (Object.hasOwn(settings, 'genre')) return 'Send genres or the legacy genre field, not both.';
  const { genres } = settings;
  if (!Array.isArray(genres) || !genres.length || genres.length > genreNames.length ||
      genres.some(genre => !supported(genre)) || new Set(genres).size !== genres.length) {
    return 'Choose one or more distinct supported genres.';
  }
}

module.exports = { blindGenre, genreNames, allGenres, selectedGenres, genreEntries, entryGenres, validateGenres };
