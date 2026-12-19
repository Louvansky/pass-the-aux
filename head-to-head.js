const popularityOrder = ['Underrated', 'Emerging', 'Regional', 'Low-key mainstream', 'Very mainstream'];

const { rotationSignals } = require('./blind-rotation');
const signalCache = new WeakMap();
function signalsFor(item) {
  if (!signalCache.has(item)) signalCache.set(item, rotationSignals(item));
  return signalCache.get(item);
}

const tier = item => popularityOrder.indexOf(item.popularity);

function matchupSimilarity(left, right) {
  const commonTraits = left.characteristics.filter(trait => right.characteristics.includes(trait)).length;
  const signals = signalsFor(left);
  const commonSignals = signalsFor(right).filter(signal => signals.includes(signal)).length;
  return 4 * Number(left.subgenre === right.subgenre) + 2 * Number(left.genre === right.genre) +
    2 * Number(left.era === right.era) + Math.min(commonTraits, 3) + Math.min(commonSignals, 3) * 2 -
    2 * Math.abs(tier(left) - tier(right));
}

function championshipDraw(candidates, limit, recent, relevance = () => 0, variant, membership) {
  const pool = [...candidates];
  const draw = pool.splice(0, 1);
  const heavyweight = variant === 'Heavyweight Battles' || variant === true;
  const close = variant === 'No Easy Answers';
  const league = item => membership?.get(item.id)?.[0] ?? item.genre;
  while (pool.length && draw.length < limit) {
    const exposure = draw.filter(item => tier(item) === 4).length;
    const score = item => {
      const match = draw.map(opponent => matchupSimilarity(item, opponent));
      const nearby = match.slice(-3).reduce((sum, value) => sum + value, 0) / Math.min(3, match.length);
      const floor = Math.min(...match);
      return nearby + (close ? floor : Math.max(...match) / 2) + relevance(item) / 3 -
        30 * Number(recent.has(item.id)) + (heavyweight ? 2 * tier(item) : 0) -
        (item.popularity === 'Very mainstream' && !heavyweight ? exposure * 5 : 0) -
        draw.filter(other => league(item) === league(other)).length / 2;
    };
    const window = pool.slice(0, heavyweight || close ? 100 : 50).map((item, index) =>
      ({ index, score: score(item) + Math.random() * (close ? 1 : 3) }));
    const best = window.reduce((first, next) => next.score > first.score ? next : first);
    draw.push(...pool.splice(best.index, 1));
  }
  if (draw.length < 4 || close || variant === 'Quick Fire') return draw;
  const opening = draw.slice(0, 2);
  const challengers = draw.slice(2);
  const strength = item => draw.filter(other => other !== item)
    .reduce((sum, other) => sum + matchupSimilarity(item, other), 0) / (draw.length - 1) +
    tier(item) * 1.5 + relevance(item) / 4;
  const closer = challengers.reduce((best, item) => strength(item) > strength(best) ? item : best);
  return [...opening, ...challengers.filter(item => item !== closer), closer];
}

// Each offset is a full round of the fixed card. Reverse pairs are removed.
function fixedMatchups(count, limit) {
  const maximum = count * (count - 1) / 2;
  limit = Math.min(limit, maximum);
  if (limit < maximum && limit >= count) limit -= limit % count;
  const rounds = [];
  const seen = new Set();
  for (let offset = 1; offset < count && rounds.length < limit; offset++) {
    for (let left = 0; left < count && rounds.length < limit; left++) {
      const right = (left + offset) % count;
      const key = Math.min(left, right) * count + Math.max(left, right);
      if (seen.has(key)) continue;
      seen.add(key);
      rounds.push([left, right]);
    }
  }
  return rounds;
}

function civilWarPool(entries, limit, recent, shuffle) {
  const pools = new Map();
  const regions = new Set(['Southern Rap', 'Chicago Rap', 'Detroit Rap', 'New York Rap', 'Jersey Rap', 'East Coast Rap',
    'West Coast Rap', 'Midwest Rap', 'Brooklyn Drill', 'Haitian Hip-Hop', 'Canadian Hip-Hop', 'UK Hip-Hop & Grime', 'French Rap']);
  for (const item of entries) {
    const scenes = new Set([...signalsFor(item), item.subgenre].filter(tag => regions.has(tag)));
    for (const scene of scenes) {
      if (!pools.has(scene)) pools.set(scene, []);
      pools.get(scene).push(item);
    }
  }
  const viable = shuffle([...pools].filter(([, pool]) => pool.length >= 2));
  const freshCount = pool => Math.min(limit, pool.filter(item => !recent.has(item.id)).length);
  return viable.sort(([, a], [, b]) => freshCount(b) - freshCount(a) || Math.min(limit, b.length) - Math.min(limit, a.length))[0];
}

const changingQuestions = ['discography', 'story', 'features', 'heartbreak', 'concert', 'late-night', 'aux', 'peak'];
function championshipPrompts(settings, count, question, picks = []) {
  if (!settings.headChangingCriteria) return [];
  const options = questions.filter(([id]) => changingQuestions.includes(id) &&
    (settings.content === 'Artists' || !['discography', 'concert', 'peak', 'features'].includes(id)));
  const ranks = ([id, , tags]) => picks.filter(item => item.moods.includes(tags.mood) ||
    item.characteristics.includes(tags.criterion)).length + Number(settings.content === 'Artists' && id === 'peak');
  options.sort((a, b) => ranks(b) - ranks(a));
  const prompts = [question.text, ...options.map(([, text]) => text).filter(text => text !== question.text)];
  return Array.from({ length: count }, (_, index) => prompts[index % prompts.length]);
}

module.exports = { championshipDraw };

const variants = ['King of the Hill', 'Civil War', 'Quick Fire', 'Cross-Genre Clash', 'Heavyweight Battles', 'No Easy Answers'];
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
  ['peak', 'Whose peak run are you putting on first?', {}],
  ['vault', 'Whose unreleased vault would you open first?', {}],
  ['consistent', 'Whose run would you defend across three projects?', { criterion: 'Replay value' }],
  ['hitmaker', 'Who could drop tonight and own the aux tomorrow?', {}],
  ['replay', 'Who has better replay value?', { criterion: 'Replay value' }],
];

function validateHeadSettings(settings, genres) {
  const keys = ['headVariant', 'headChallenge', 'headQuestion', 'headChangingCriteria'];
  if (settings.mode !== 'Head-to-Head') {
    return keys.some(key => Object.hasOwn(settings, key)) ? 'Head-to-Head settings require Head-to-Head mode.' : undefined;
  }
  const variant = settings.headVariant;
  if (Object.hasOwn(settings, 'headVariant') && !variants.includes(variant)) return 'Choose a supported Head-to-Head variation.';
  if (Object.hasOwn(settings, 'headChangingCriteria') && typeof settings.headChangingCriteria !== 'boolean') {
    return 'Changing criteria must be enabled or disabled.';
  }
  const { headChallenge, headQuestion } = settings;
  if (Object.hasOwn(settings, 'headChallenge') && headChallenge !== 'custom' &&
    !questions.some(([id]) => id === headChallenge)) return 'Choose a supported championship challenge.';
  if (headChallenge === 'custom') {
    if (typeof headQuestion !== 'string' || !headQuestion.trim() || headQuestion.length > 160) {
      return 'Enter a custom championship question of up to 160 characters.';
    }
  } else if (Object.hasOwn(settings, 'headQuestion')) return 'Select Custom question to enter a championship prompt.';
  if (variant === 'Civil War' && settings.content !== 'Artists' && !settings.artist) {
    return 'Choose Songs or Albums and select an artist for Civil War.';
  }
  if (variant === 'Cross-Genre Clash' && (settings.content !== 'Artists' || genres.length < 2)) {
    return 'Cross-Genre Clash requires Artists and at least two selected genres.';
  }
  if (variant === 'No Easy Answers' && ![3, 5, 7, 10].includes(settings.rounds)) {
    return 'No Easy Answers supports 3, 5, 7, or 10 matchups.';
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

Object.assign(module.exports, { fixedMatchups, civilWarPool, championshipPrompts, variants, questions, validateHeadSettings, championshipQuestion, crossGenreDraw });
