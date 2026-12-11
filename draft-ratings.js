'use strict';

const curated = require('./data/draft-ratings.json');
const expanded = require('./data/draft-ratings-expanded.json');
const artists = require('./data/artists.json');
const rules = require('./public/draft-rules');

const known = new Set(artists.map(artist => artist.id));
const tierAppeal = { 'Very mainstream': 88, 'Low-key mainstream': 79, Regional: 75, Emerging: 69, Underrated: 69 };

function estimate(artist, expandedCalibration) {
  const tags = new Set([...(artist.characteristics ?? []), ...(artist.moods ?? []), ...(artist.situations ?? [])]);
  const has = (...values) => values.some(value => tags.has(value));
  const crossover = Math.min(9, (artist.otherGenres?.length ?? 0) * 3);
  const styleRange = Math.min(7, Math.max(0, (artist.musicalStyles?.length ?? 1) - 1) * 2);
  return {
    Hitmaking: (expandedCalibration && artist.popularity === 'Very mainstream' ? 85 : 73) + 8 * Number(has('Replay value', 'Turn-up')),
    Lyricism: 73 + 11 * Number(has('Lyrical ability', 'Lyrical content')),
    Melody: 73 + 12 * Number(has('Melody', 'Vocals')),
    Storytelling: 72 + 13 * Number(has('Storytelling')),
    Versatility: 74 + crossover + styleRange,
    Emotion: 74 + 11 * Number(has('Heartbreak', 'Emotional depth', 'Reflection')),
    Production: 71 + 8 * Number(has('Production')),
    'Live performance': 73,
    'Cultural impact': 73 + Math.min(10, Math.max(0, (artist.activeDecades?.length ?? 1) - 1) * 2),
    'Commercial appeal': tierAppeal[artist.popularity] ?? 73,
  };
}

function rateArtist(artist, settings) {
  const expandedCalibration = settings.calibration === 'Expanded';
  const record = curated[artist.id] ?? (expandedCalibration ? expanded[artist.id] : undefined);
  const mode = settings.evaluation ?? 'Career';
  const period = record?.[mode.toLowerCase()];
  const custom = settings.overrides?.[artist.id];
  const base = record ? Object.fromEntries(rules.attributes.map((key, index) => [key, record.career[index]])) : estimate(artist, expandedCalibration);
  const ratings = { ...base, ...(mode === 'Career' ? {} : period), ...custom };
  return { ratings, ability: Math.round(rules.average(Object.values(ratings))), eligible: mode !== 'Current' || !record?.currentExcluded,
    ratingSource: custom ? 'Customized' : mode !== 'Career' && period ? `Curated ${mode.toLowerCase()}` :
      `${record ? 'Curated' : 'Estimated'} career${mode === 'Career' ? '' : ' fallback'}`, assessment: record?.assessment };
}

function challengeFit(artist, theme, priorities, themeMatch) {
  if (theme === 'trap') {
    const anchor = curated[artist.id]?.trap ?? (artist.id === 'artist-michael-jackson' ? 35 : undefined);
    if (anchor !== undefined) return anchor;
  }
  const fit = rules.fit({ ratings: artist.ratings }, priorities);
  return Math.max(0, Math.min(100, Math.round(theme ? themeMatch ? .77 * fit + 23 : .63 * fit : fit)));
}

function validateOverrides(overrides) {
  return overrides && typeof overrides === 'object' && !Array.isArray(overrides) && Object.keys(overrides).length <= 40 &&
    Object.entries(overrides).every(([id, values]) => known.has(id) && values && typeof values === 'object' &&
      !Array.isArray(values) && Object.keys(values).length > 0 && Object.entries(values).every(([key, value]) =>
        rules.attributes.includes(key) && Number.isInteger(value) && value >= 1 && value <= 99));
}

module.exports = { rateArtist, challengeFit, validateOverrides };
