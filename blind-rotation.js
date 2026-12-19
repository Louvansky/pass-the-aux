const catalog = require('./data/blind-rotation-catalog.json');
const curated = require('./data/blind-hip-hop-styles.json');
const { selectedGenres } = require('./music-genres');

const styles = Object.fromEntries(Object.entries(curated).map(([tag, ids]) =>
  [tag, new Set(ids)]));
const rotationTags = [...Object.keys(styles), 'Jersey Club'];
const drillReleases = new Set(['song-chief-keef-love-sosa', 'song-pop-smoke-dior', 'album-g-herbo-ballin-like-im-kobe']);
const preferences = {
  Everybody: null,
  'Big Names': ['Very mainstream', 'Low-key mainstream'],
  'For the Real Fans': ['Low-key mainstream', 'Regional'],
  'Hidden Gems': ['Regional', 'Emerging', 'Underrated'],
};

function validateRotation(settings) {
  if (!Object.hasOwn(settings, 'rotationTags') && !Object.hasOwn(settings, 'rotationPopularity')) return;
  if (!['Blind Rankings', 'Head-to-Head'].includes(settings.mode) || !selectedGenres(settings).includes('Hip-Hop/Rap')) {
    return 'Narrow Your Rotation is available for Blind Rankings or Head-to-Head with Hip-Hop/Rap selected.';
  }
  if (settings.headVariant === 'Cross-Genre Clash') return 'Cross-Genre Clash uses its own genre-balanced pool.';
  const tags = settings.rotationTags;
  if (Object.hasOwn(settings, 'rotationTags') && (!Array.isArray(tags) || tags.length > rotationTags.length ||
      new Set(tags).size !== tags.length || !tags.every(tag => rotationTags.includes(tag)))) {
    return 'Choose distinct supported rotation styles or scenes.';
  }
  if (Object.hasOwn(settings, 'rotationPopularity') && (typeof settings.rotationPopularity !== 'string' ||
      !Object.hasOwn(preferences, settings.rotationPopularity))) {
    return 'Choose a supported rotation popularity preference.';
  }
}

function matchesRotation(entry, artist, tags, preference) {
  const tiers = preferences[preference];
  if (tiers && !tiers.includes(artist.popularity)) return false;
  if (!tags?.length) return true;
  return tags.some(tag => (entry.musicalStyles ?? []).includes(tag) ||
    (artist.scenes ?? []).includes(tag) ||
    (styles[tag]?.has(entry.artistId) && (entry.id === artist.id ||
      (tag !== 'Drill' && (tag !== 'Classic Hip-Hop' || entry.year <= 2005)))) ||
    (tag === 'Drill' && ((entry.id === artist.id && entry.subgenre === 'Brooklyn Drill') || drillReleases.has(entry.id))) ||
    (tag === 'Southern Rap' && entry.subgenre === 'Southern Rap'));
}

function rotationSignals(entry) {
  return [...new Set([...(entry.musicalStyles ?? []), ...(entry.scenes ?? []),
    ...Object.keys(styles).filter(tag => styles[tag].has(entry.artistId ?? entry.id))])];
}

module.exports = { catalog, rotationTags, preferences, validateRotation, matchesRotation, rotationSignals };
