const popularityOrder = ['Underrated', 'Emerging', 'Regional', 'Low-key mainstream', 'Very mainstream'];

function matchupSimilarity(left, right) {
  const distance = Math.abs(popularityOrder.indexOf(left.popularity) - popularityOrder.indexOf(right.popularity));
  const commonTraits = left.characteristics.filter(trait => right.characteristics.includes(trait)).length;
  return 4 * Number(left.subgenre === right.subgenre) + 3 * Number(left.genre === right.genre) +
    2 * Number(left.era === right.era) + Math.min(commonTraits, 3) - 2 * distance;
}

function championshipDraw(candidates, limit, recent, relevance = () => 0, heavyweight = false, membership) {
  const pool = [...candidates];
  const draw = pool.splice(0, 1);
  while (pool.length && draw.length < limit) {
    const [opener] = draw;
    const previous = draw.at(-1);
    const league = item => membership?.get(item.id)?.[0] ?? item.genre;
    const exposure = new Map();
    for (const item of draw) exposure.set(league(item), (exposure.get(league(item)) ?? 0) + 1);
    const score = item => matchupSimilarity(item, opener) * (heavyweight ? 2 : 1) +
      matchupSimilarity(item, previous) + relevance(item) / 3 -
      25 * Number(recent.has(item.id)) + 2 * Number(item.popularity !== 'Underrated') -
      (heavyweight ? 1 : 2) * (exposure.get(league(item)) ?? 0);
    const window = pool.slice(0, heavyweight ? 100 : 40).map((item, index) =>
      ({ index, score: score(item) + Math.random() * 5 }));
    const best = window.reduce((first, next) => next.score > first.score ? next : first);
    draw.push(...pool.splice(best.index, 1));
  }
  // Reserve a strong closer from the shared eligible card before anyone makes a choice.
  if (draw.length >= 3) {
    const [opener, first, ...challengers] = draw;
    const score = item => matchupSimilarity(item, opener) + matchupSimilarity(item, first) +
      relevance(item) - 12 * Number(recent.has(item.id));
    const boss = challengers.reduce((best, item) => score(item) > score(best) ? item : best);
    return [opener, first, ...challengers.filter(item => item.id !== boss.id), boss];
  }
  return draw;
}

module.exports = { championshipDraw };

const variants = ['King of the Hill', 'Civil War', 'Quick Fire', 'Cross-Genre Clash', 'Heavyweight Battles'];
const questions = [
  ['discography', 'Who has the better discography?', { criterion: 'Replay value' }],
  ['aux', 'Who would you trust with the aux?', { mood: 'Turn-up' }],
  ['features', 'Who has better features?', { criterion: 'Features' }],
  ['timeless', 'Who has more timeless music?', { mood: 'Nostalgia' }],
  ['heartbreak', 'Who has better heartbreak music?', { mood: 'Heartbreak' }],
  ['concert', 'Who would put on a better concert?', { criterion: 'Vocals' }],
  ['story', 'Who has better storytelling?', { criterion: 'Storytelling' }],
  ['influence', 'Who has greater influence?', {}],
  ['late-night', 'Who has better late-night music?', { mood: 'Late-night drive' }],
  ['vault', 'Whose unreleased vault would you open first?', {}],
  ['consistent', 'Whose run would you defend across three projects?', { criterion: 'Replay value' }],
  ['hitmaker', 'Who could drop tonight and own the aux tomorrow?', {}],
  ['replay', 'Who has better replay value?', { criterion: 'Replay value' }],
];

function validateHeadSettings(settings, genres) {
  const keys = ['headVariant', 'headChallenge', 'headQuestion'];
  if (settings.mode !== 'Head-to-Head') {
    return keys.some(key => Object.hasOwn(settings, key)) ? 'Head-to-Head settings require Head-to-Head mode.' : undefined;
  }
  const variant = settings.headVariant;
  if (Object.hasOwn(settings, 'headVariant') && !variants.includes(variant)) return 'Choose a supported Head-to-Head variation.';
  const { headChallenge, headQuestion } = settings;
  if (Object.hasOwn(settings, 'headChallenge') && headChallenge !== 'custom' &&
    !questions.some(([id]) => id === headChallenge)) return 'Choose a supported championship challenge.';
  if (headChallenge === 'custom') {
    if (typeof headQuestion !== 'string' || !headQuestion.trim() || headQuestion.length > 160) {
      return 'Enter a custom championship question of up to 160 characters.';
    }
  } else if (Object.hasOwn(settings, 'headQuestion')) return 'Select Custom question to enter a championship prompt.';
  if (variant === 'Civil War' && (settings.content === 'Artists' || !settings.artist)) {
    return 'Choose Songs or Albums and select an artist for Civil War.';
  }
  if (variant === 'Cross-Genre Clash' && (settings.content !== 'Artists' || genres.length < 2)) {
    return 'Cross-Genre Clash requires Artists and at least two selected genres.';
  }
  if (variant === 'King of the Hill' && ![5, 10, 15, 20].includes(settings.rounds)) {
    return 'King of the Hill supports 5, 10, 15, or 20 matchups.';
  }
}

function championshipQuestion(settings) {
  if (settings.headChallenge === 'custom') return { text: settings.headQuestion.trim(), criterion: settings.category };
  const question = questions.find(([id]) => id === settings.headChallenge);
  return question ? { criterion: settings.category, ...question[2], text: question[1] }
    : { criterion: settings.category, text: settings.category === 'Best overall'
      ? 'Who wins this matchup?' : `Which pick wins on ${settings.category.toLowerCase()}?` };
}

function crossGenreDraw(candidates, membership, genres, rounds) {
  const eligible = new Map(genres.map(genre => [genre, candidates.filter(item => membership.get(item.id).includes(genre))]));
  let best = { picks: [], rounds: 0 };
  for (const left of genres) {
    for (const right of genres) {
      if (left === right) continue;
      // Assign crossover acts to only one lane. Take exclusive entries first to preserve both pools.
      const lanes = [[], []];
      const shared = [];
      for (const candidate of eligible.get(left)) {
        if (membership.get(candidate.id).includes(right)) shared.push(candidate);
        else lanes[0].push(candidate);
      }
      lanes[1] = eligible.get(right).filter(candidate => !membership.get(candidate.id).includes(left));
      for (const item of shared) lanes[lanes[0].length <= lanes[1].length ? 0 : 1].push(item);
      const length = Math.min(rounds, lanes[0].length - 1, lanes[1].length);
      if (length <= best.rounds) continue;
      const order = new Map(candidates.map((item, index) => [item.id, index]));
      const card = lanes.map((lane, i) => lane.sort((a, b) => order.get(a.id) - order.get(b.id))
        .slice(0, length + Number(i === 0)));
      const picks = card.flatMap((lane, i) => {
        const [first, ...other] = lane;
        if (other.length > 1) {
          const anchor = card[1 - i][0];
          const boss = other.reduce((best, item) => matchupSimilarity(item, anchor) > matchupSimilarity(best, anchor) ? item : best);
          return [first, ...other.filter(item => item.id !== boss.id), boss]
            .map(item => ({ ...item, drawGenre: i === 0 ? left : right, finalBoss: item === boss }));
        }
        return lane.map(item => ({ ...item, drawGenre: i === 0 ? left : right }));
      });
      best = { picks, rounds: length };
      if (length === rounds) return best;
    }
  }
  return best;
}

Object.assign(module.exports, { variants, questions, validateHeadSettings, championshipQuestion, crossGenreDraw });
