const popularityOrder = ['Underrated', 'Emerging', 'Regional', 'Low-key mainstream', 'Very mainstream'];

function matchupSimilarity(left, right) {
  const distance = Math.abs(popularityOrder.indexOf(left.popularity) - popularityOrder.indexOf(right.popularity));
  const commonTraits = left.characteristics.filter(trait => right.characteristics.includes(trait)).length;
  return 4 * Number(left.subgenre === right.subgenre) + 3 * Number(left.genre === right.genre) +
    2 * Number(left.era === right.era) + Math.min(commonTraits, 3) - 2 * distance;
}

function championshipDraw(candidates, limit, recent, relevance = () => 0, heavyweight = false) {
  const pool = [...candidates];
  const draw = pool.splice(0, 1);
  while (pool.length && draw.length < limit) {
    const [opener] = draw;
    const previous = draw.at(-1);
    const score = item => matchupSimilarity(item, opener) * (heavyweight ? 2 : 1) +
      matchupSimilarity(item, previous) + relevance(item) / 3 -
      25 * Number(recent.has(item.id)) + 2 * Number(item.popularity !== 'Underrated');
    const window = pool.slice(0, heavyweight ? 100 : 40).map((item, index) =>
      ({ index, score: score(item) + Math.random() * 5 }));
    const best = window.reduce((first, next) => next.score > first.score ? next : first);
    draw.push(...pool.splice(best.index, 1));
  }
  return draw;
}

module.exports = { championshipDraw };
