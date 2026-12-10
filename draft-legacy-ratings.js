'use strict';

const rules = require('./public/draft-rules');

const curated = {
  'Kendrick Lamar': { Lyricism: 98, Storytelling: 99, 'Live performance': 91, Production: 76, Melody: 74 },
  Future: { Production: 93, Melody: 91, Hitmaking: 96, Lyricism: 73, Storytelling: 75 },
  'Travis Scott': { Production: 97, 'Live performance': 96, Hitmaking: 94, Lyricism: 67 },
  Drake: { Hitmaking: 99, 'Commercial appeal': 98, Versatility: 95, Production: 72 },
  'Lil Wayne': { Lyricism: 96, 'Cultural impact': 98, Emotion: 77, Versatility: 91 },
  'Beyoncé': { 'Live performance': 99, Versatility: 97, Melody: 96, Storytelling: 82 },
  'Alicia Keys': { Melody: 97, Emotion: 96, Production: 87, Lyricism: 71 },
  'Burna Boy': { 'Live performance': 94, 'Cultural impact': 95, Melody: 90 },
  'Frank Ocean': { Emotion: 99, Storytelling: 94, Melody: 96, 'Live performance': 68 },
  NoCap: { Lyricism: 87, Storytelling: 92, Melody: 90 },
  'Rylo Rodriguez': { Lyricism: 90, Storytelling: 93, 'Commercial appeal': 67 },
  'Taylor Swift': { Storytelling: 96, 'Commercial appeal': 99, Emotion: 95, Production: 73 },
  'Bad Bunny': { 'Commercial appeal': 97, 'Cultural impact': 95, Versatility: 94 },
};

function ratings(artist) {
  const tags = new Set([...(artist.characteristics ?? []), ...(artist.moods ?? []), ...(artist.situations ?? [])]);
  const has = (...values) => values.some(value => tags.has(value));
  const big = artist.popularity === 'Very mainstream';
  const established = big || artist.popularity === 'Low-key mainstream';
  const longevity = Math.min(15, (artist.activeDecades?.length ?? 1) * 4);
  const crossover = Math.min(20, (artist.otherGenres?.length ?? 0) * 12);
  return Object.fromEntries(Object.entries({
    Hitmaking: 58 + (big ? 23 : established ? 13 : 2) + (has('Turn-up', 'Party', 'Replay value') ? 9 : 0),
    Lyricism: 57 + (has('Lyrical ability', 'Lyrical content') ? 20 : 0) + (has('Storytelling') ? 11 : 0),
    Melody: 55 + (has('Melody', 'Vocals') ? 24 : 0) + (has('Romantic') ? 8 : 0),
    Storytelling: 54 + (has('Storytelling') ? 31 : 0) + (has('Lyrical ability', 'Heartbreak') ? 10 : 0),
    Versatility: 57 + crossover + Math.min(20, tags.size * 3),
    Emotion: 55 + (has('Heartbreak', 'Reflection') ? 23 : 0) + (has('Romantic', 'Storytelling', 'Nostalgia') ? 10 : 0),
    Production: 54 + (has('Production') ? 25 : 0) + (/trap/i.test(artist.subgenre) ? 13 : 0),
    'Live performance': 55 + (has('Vocals', 'Party') ? 18 : 0) + (['Rock', 'Jazz', 'Gospel', 'Haitian Kompa'].includes(artist.genre) ? 12 : 0),
    'Cultural impact': 57 + longevity + (big ? 16 : established ? 9 : 3),
    'Commercial appeal': 53 + (big ? 33 : established ? 20 : 4) + crossover / 2,
    ...curated[artist.name],
  }).map(([key, value]) => [key, rules.clamp(value)]));
}

module.exports = ratings;
