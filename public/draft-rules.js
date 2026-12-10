'use strict';

const DraftRules = (() => {
  const attributes = ['Hitmaking', 'Lyricism', 'Melody', 'Storytelling', 'Versatility', 'Emotion',
    'Production', 'Live performance', 'Cultural impact', 'Commercial appeal'];
  const challenges = {
    'Greatest Record Label of All Time': { weights: ['Cultural impact', 'Versatility', 'Hitmaking'] },
    'Dominate the Summer Charts': { weights: ['Hitmaking', 'Commercial appeal', 'Melody'], theme: 'summer' },
    'Ultimate Trap Roster': { weights: ['Production', 'Hitmaking', 'Cultural impact'], theme: 'trap' },
    'Generational Heartbreak Album': { weights: ['Emotion', 'Melody', 'Storytelling'], theme: 'heartbreak' },
    'Underground Takeover': { weights: ['Lyricism', 'Cultural impact', 'Versatility'], theme: 'underground' },
    'Lyrical Superteam': { weights: ['Lyricism', 'Storytelling', 'Emotion'], theme: 'lyrical' },
    '2010s Hip-Hop Dynasty': { weights: ['Cultural impact', 'Hitmaking', 'Lyricism'], theme: '2010s' },
    'R&B Superteam': { weights: ['Melody', 'Emotion', 'Live performance'], theme: 'rnb' },
    'Party Anthems': { weights: ['Live performance', 'Hitmaking', 'Production'], theme: 'party' },
    'Most Versatile Record Label': { weights: ['Versatility', 'Production', 'Melody'], theme: 'versatile' },
    'Global Music Takeover': { weights: ['Cultural impact', 'Commercial appeal', 'Live performance'], theme: 'global' },
    'Custom Draft Challenge': { weights: [] },
  };
  const personalities = {
    'The Hitmaker': 'Hitmaking', 'The Lyricist': 'Lyricism', 'The Trap Executive': 'Production',
    'The Hidden Gem Scout': 'Storytelling', 'The Strategist': 'Versatility',
    'The Superstar Collector': 'Commercial appeal', 'The Chemistry Builder': 'Melody',
    'The Wildcard': 'Emotion',
  };
  const categories = ['Hitmaking', 'Lyricism', 'Versatility', 'Chemistry', 'Commercial appeal', 'Emotion', 'Challenge fit'];
  const roles = {
    'Cultural impact': 'Franchise artist', 'Commercial appeal': 'Franchise artist', Hitmaking: 'Hitmaker',
    Lyricism: 'Lyricist', Storytelling: 'Lyricist', Melody: 'Melodic artist', Emotion: 'Melodic artist',
    Production: 'Creative specialist', Versatility: 'Wildcard', 'Live performance': 'Wildcard',
  };
  const sizes = [3, 5, 6, 8, 10];
  const timers = [0, 15, 30, 60];
  const difficulties = ['Casual', 'Competitive', 'Expert'];
  const clamp = value => Math.max(1, Math.min(99, Math.round(value)));
  const average = values => values.reduce((sum, value) => sum + value, 0) / (values.length || 1);
  const shuffle = (items, random = Math.random) => {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  };
  const order = (count, size) => Array.from({ length: count * size }, (_, pick) =>
    Math.floor(pick / count) % 2 ? count - 1 - pick % count : pick % count);

  function fit(artist, priorities) {
    if (Number.isFinite(artist.challengeFit)) return artist.challengeFit;
    return average(priorities.map((key, index) => artist.ratings[key] * (priorities.length - index))) *
      (2 / (priorities.length + 1));
  }

  function rosterProfile(roster) {
    return attributes.map(key => ({ key, score: Math.round(average(roster.map(artist => artist.ratings[key]))) }))
      .sort((a, b) => b.score - a.score);
  }

  function chemistry(roster) {
    if (roster.length < 2) return 55;
    const specialties = new Set(roster.flatMap(artist => rosterProfile([artist]).slice(0, 2).map(({ key }) => key)));
    const styles = new Set(roster.map(artist => artist.subgenre));
    const collaborations = roster.reduce((total, artist, index) => total +
      roster.slice(index + 1).filter(other => artist.collaborators?.includes(other.id)).length, 0);
    return clamp(52 + 28 * Math.min(1, specialties.size / (roster.length + 2)) +
      12 * Math.min(1, styles.size / roster.length) + Math.min(7, 3 * collaborations));
  }

  function roundScore(category, artist, roster, priorities) {
    if (category === 'Chemistry') return clamp(chemistry(roster) * .75 + artist.ratings.Versatility * .25);
    const base = category === 'Challenge fit' ? fit(artist, priorities) : artist.ratings[category];
    return clamp(base * .78 + fit(artist, priorities) * .17 + chemistry(roster) * .05);
  }

  function cpuPick(available, roster, player, priorities, difficulty, context, random = Math.random) {
    const key = personalities[player.personality];
    const weakness = rosterProfile(roster).at(-1).key;
    const level = difficulties.indexOf(difficulty);
    const ranked = available.map(artist => {
      const need = roster.length ? artist.ratings[weakness] : artist.ratings.Versatility;
      const chemistryGain = chemistry([...roster, artist]) - chemistry(roster);
      const trait = key ? artist.ratings[key] : fit(artist, priorities);
      const bonus = {
        'The Hidden Gem Scout': artist.popularity === 'Underrated' ? 14 : artist.popularity === 'Regional' ? 8 : 0,
        'The Trap Executive': /trap/i.test(artist.subgenre) ? 13 : 0,
        'The Chemistry Builder': chemistryGain * .8,
        'The Strategist': (need - 55) * .35,
        'The Superstar Collector': artist.popularity === 'Very mainstream' ? 10 : 0,
        'The Wildcard': artist.popularity === 'Emerging' ? 13 : 0,
      }[player.personality] ?? 0;
      const scarce = context && !context.scarcity.has(artist.subgenre) ? 0 : context ? 1 / context.scarcity.get(artist.subgenre) : 0;
      const rivals = context?.rivals.filter(genre => genre === artist.genre).length ?? 0;
      const score = fit(artist, priorities) * .57 + trait * .3 + need * (.05 + level * .06) +
        chemistryGain * level * .32 + bonus + scarce * level * Math.min(8, (context?.wait ?? 0) + rivals) +
        random() * [22, 11, 5][level];
      return { artist, score };
    });
    return ranked.sort((a, b) => b.score - a.score)[0].artist;
  }

  const usageLimit = size => Math.ceil(categories.length / size);

  function cpuRepresentative(available, roster, categoryIndex, priorities, difficulty, random = Math.random) {
    const category = categories[categoryIndex];
    const level = difficulties.indexOf(difficulty);
    return [...available].map(artist => {
      const current = roundScore(category, artist, roster, priorities);
      const opportunity = Math.max(0, ...categories.slice(categoryIndex + 1).map(other =>
        roundScore(other, artist, roster, priorities) -
        Math.max(0, ...roster.filter(entry => entry !== artist).map(entry => roundScore(other, entry, roster, priorities)))));
      return { artist, score: current - opportunity * level * .32 + random() * [14, 7, 2][level] };
    }).sort((a, b) => b.score - a.score)[0].artist;
  }

  function scoreMatch(rounds, count) {
    const standings = Array.from({ length: count }, (_, player) => ({ player, wins: 0, total: 0 }));
    rounds.forEach(scores => scores.forEach((score, player) => {
      standings[player].total += score;
      if (score === Math.max(...scores)) standings[player].wins++;
    }));
    return standings.sort((a, b) => b.wins - a.wins || b.total - a.total);
  }

  return { attributes, challenges, personalities, categories, roles, sizes, timers, difficulties, clamp, average,
    shuffle, order, fit, rosterProfile, chemistry, roundScore, cpuPick, usageLimit, cpuRepresentative, scoreMatch };
})();

if (typeof module !== 'undefined') module.exports = DraftRules;
