const challenges = require('./data/blind-challenges.json');
const variants = ['Classic Mode', 'Chaos Mode', 'Against the Clock', 'Controversial Rankings', 'Hidden Gems', 'Discography Mode'];
const hiddenTiers = ['Low-key mainstream', 'Regional', 'Underrated'];

function validateBlindSettings(settings) {
  const { blindVariant, blindChallenge, blindQuestion, blindExclude, content } = settings;
  const blind = settings.mode === 'Blind Rankings';
  if (Object.hasOwn(settings, 'blindVariant') && (!blind || !variants.includes(blindVariant))) {
    return 'Choose a supported Blind Rankings variation.';
  }
  if (Object.hasOwn(settings, 'blindChallenge') &&
      (!blind || !['random', 'custom', ...challenges[content].map(challenge => challenge.id)].includes(blindChallenge))) {
    return 'Choose a Blind Rankings challenge for the selected content type.';
  }
  if (blindChallenge === 'custom') {
    if (typeof blindQuestion !== 'string' || blindQuestion.length > 160 || !blindQuestion.trim()) {
      return 'Enter a custom ranking question of up to 160 characters.';
    }
  } else if (Object.hasOwn(settings, 'blindQuestion')) {
    return 'Choose Custom question to enter your own ranking prompt.';
  }
  if (Object.hasOwn(settings, 'blindExclude') &&
      (!blind || blindChallenge !== 'random' || !challenges[content].some(challenge => challenge.id === blindExclude))) {
    return 'Choose a valid previous challenge to exclude.';
  }
  if (blindVariant === 'Hidden Gems' && ['Very mainstream', 'Mainstream', 'Emerging'].includes(settings.popularity)) {
    return 'Hidden Gems requires Balanced mix, Low-key mainstream, Regional, or Underrated.';
  }
  if (blindVariant === 'Discography Mode' && (content === 'Artists' || !settings.artist)) {
    return 'Choose Songs or Albums and select one artist for Discography Mode.';
  }
}

function chooseBlindChallenge(settings, shuffle) {
  if (settings.blindChallenge === 'custom') return { id: 'custom', text: settings.blindQuestion.trim() };
  const options = challenges[settings.content].filter(challenge => challenge.id !== settings.blindExclude);
  if (settings.blindChallenge && settings.blindChallenge !== 'random') {
    return options.find(challenge => challenge.id === settings.blindChallenge);
  }
  const preference = challenge => Number(Boolean(settings.mood) && challenge.mood === settings.mood) * 3 +
    Number(challenge.criterion === settings.category) * 3 +
    Number(challenge.genres?.includes(settings.genre) ?? false);
  return shuffle([...options]).sort((a, b) => preference(b) - preference(a))[0];
}

function competitiveSelections(entries, limit, balance) {
  if (!entries.length) return entries;
  const anchor = entries[0];
  const similarity = item =>
    Number(item.subgenre === anchor.subgenre) * 3 +
    Number(item.genre === anchor.genre) * 2 +
    Number(item.era === anchor.era) +
    Number(item.characteristics.some(trait => anchor.characteristics.includes(trait)));
  // Search a bounded window of the already balanced, freshness-ordered draw.
  const similar = entries.slice(0, limit * 3).sort((a, b) => similarity(b) - similarity(a));
  if (!balance) return similar;
  const headliners = similar.filter(item => item.popularity === 'Very mainstream');
  const other = similar.filter(item => item.popularity !== 'Very mainstream');
  return Array.from({ length: Math.max(headliners.length, other.length) }, (_, index) =>
    [other[index], headliners[index]]).flat().filter(Boolean);
}

module.exports = { variants, challenges, hiddenTiers, validateBlindSettings, chooseBlindChallenge, competitiveSelections };
