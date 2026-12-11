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
    if (artist.ratingSource) {
      if (category === 'Challenge fit') return clamp(base * .93 + chemistry(roster) * .07);
      return clamp(base * .90 + chemistry(roster) * .10);
    }
    return clamp(base * .78 + fit(artist, priorities) * .17 + chemistry(roster) * .05);
  }

  const archetypes = {
    Hitmaking: 'Hitmaker', Lyricism: 'Lyrical specialist', Melody: 'Melodic specialist',
    Storytelling: 'Storytelling specialist', Versatility: 'Versatile artist', Emotion: 'Emotional powerhouse',
    Production: 'Production specialist', 'Live performance': 'Performance specialist',
    'Cultural impact': 'Cultural anchor', 'Commercial appeal': 'Commercial powerhouse',
  };
  const overall = artist => artist.ability ?? Math.round(average(Object.values(artist.ratings)));
  const archetypeCache = new WeakMap();
  function archetype(artist) {
    if (artist.id === 'artist-dj-khaled') return 'Creative executive';
    if (!archetypeCache.has(artist)) {
      const highest = attributes.reduce((best, key) => artist.ratings[key] > artist.ratings[best] ? key : best);
      archetypeCache.set(artist, archetypes[highest]);
    }
    return archetypeCache.get(artist);
  }

  const trapNames = new Set(['Future', 'Travis Scott', 'Young Thug', 'Gucci Mane', 'T.I.', 'Jeezy', 'Migos', 'Lil Baby',
    '21 Savage', 'Metro Boomin', 'Gunna', 'Lil Durk', 'Moneybagg Yo', '2 Chainz', 'Waka Flocka Flame',
    'Chief Keef', 'Playboi Carti', 'Lil Uzi Vert', 'Young Dolph', 'Key Glock', 'Kodak Black', 'Juicy J',
    'Three 6 Mafia', 'Yo Gotti', 'Offset', 'Quavo', 'Takeoff', 'Southside', 'Mike WiLL Made-It',
    'Zaytoven', 'Fetty Wap', 'Young Nudy', 'Lil Gotit', 'Lil Keed']);
  const isTrap = artist => trapNames.has(artist.name) ||
    [artist.subgenre, ...(artist.musicalStyles ?? [])].some(style => /trap/i.test(style ?? ''));

  function identity(roster) {
    if (!roster.length) return null;
    const strengths = rosterProfile(roster);
    const labels = { Hitmaking: 'Hitmaking Empire', Lyricism: 'Lyrical Dynasty', Storytelling: 'Lyrical Dynasty',
      Melody: 'Melodic Collective', Emotion: 'Emotional Collective', Versatility: 'Versatile Entertainment Group',
      Production: 'Production House', 'Live performance': 'Live Circuit', 'Cultural impact': 'Cultural Collective',
      'Commercial appeal': 'Commercial Powerhouse' };
    let title = labels[strengths[0].key];
    if (roster.length >= 2 && roster.filter(isTrap).length > roster.length / 2) title = 'Trap Powerhouse';
    else if (roster.length >= 3 && roster.filter(artist => ['Regional', 'Underrated', 'Emerging'].includes(artist.popularity) &&
        attributes.some(key => key !== 'Commercial appeal' && artist.ratings[key] >= 88)).length >= Math.ceil(roster.length * .75)) {
      title = 'Underground Movement';
    }
    else if (new Set(roster.map(artist => artist.genre)).size >= 3 && chemistry(roster) >= 78) title = 'Global Superteam';
    return { title, strong: strengths[0], weak: strengths.at(-1) };
  }

  function draftValue(artist, roster, board, priorities) {
    const profile = rosterProfile(roster);
    const needs = roster.length ? profile.slice(-3) : [];
    const rosterFit = needs.length ? average(needs.map(({ key, score }) =>
      clamp(70 + (artist.ratings[key] - score)))) : overall(artist);
    const chemistryPotential = roster.length ? chemistry([...roster, artist]) : null;
    const peers = board.filter(other => archetype(other) === archetype(artist)).length;
    const scarcity = Math.max(0, 7 - peers);
    const value = clamp(.42 * fit(artist, priorities) + .24 * overall(artist) + .24 * rosterFit +
      .10 * (chemistryPotential ?? 70) + scarcity);
    return { rosterFit: Math.round(rosterFit), chemistryPotential, value, peers };
  }

  function cpuPick(available, roster, player, priorities, difficulty, context, random = Math.random) {
    const key = personalities[player.personality];
    const weakness = rosterProfile(roster).at(-1).key;
    const level = difficulties.indexOf(difficulty);
    const currentIdentity = identity(roster);
    const ranked = available.map(artist => {
      const need = roster.length ? artist.ratings[weakness] : artist.ratings.Versatility;
      const chemistryGain = chemistry([...roster, artist]) - chemistry(roster);
      const trait = key ? artist.ratings[key] : fit(artist, priorities);
      const bonus = {
        'The Hidden Gem Scout': artist.popularity === 'Underrated' ? 14 : artist.popularity === 'Regional' ? 8 : 0,
        'The Trap Executive': isTrap(artist) ? 16 : 0,
        'The Chemistry Builder': chemistryGain * .8,
        'The Strategist': (need - 55) * .35,
        'The Superstar Collector': artist.popularity === 'Very mainstream' ? 10 : 0,
        'The Wildcard': artist.popularity === 'Emerging' ? 13 : 0,
      }[player.personality] ?? 0;
      const scarce = context && !context.scarcity.has(artist.subgenre) ? 0 : context ? 1 / context.scarcity.get(artist.subgenre) : 0;
      const rivals = context?.rivals.filter(genre => genre === artist.genre).length ?? 0;
      const strategy = artist.ratingSource ? draftValue(artist, roster, available, priorities).value : fit(artist, priorities);
      const strength = currentIdentity && artist.ratings[currentIdentity.strong.key] >= 88 ? 2 : 0;
      const score = strategy * .57 + trait * .3 + need * (.05 + level * .06) + strength +
        chemistryGain * level * .32 + bonus + scarce * level * Math.min(8, (context?.wait ?? 0) + rivals) +
        random() * [22, 11, 5][level];
      return { artist, score };
    });
    return ranked.sort((a, b) => b.score - a.score)[0].artist;
  }

  function rosterMoves(picks, moves, count, size, board) {
    const rosters = Array.from({ length: count }, () => []);
    const turns = order(count, size);
    picks.forEach((id, i) => rosters[turns[i]].push(id));
    const available = new Set([...board].filter(id => !picks.includes(id)));
    const signed = new Set();
    const traded = new Set();
    if (!Array.isArray(moves) || moves.length > count + Math.floor(count / 2)) return { error: 'Too many roster moves.' };
    for (const move of moves) {
      if (!move || typeof move !== 'object' || !Number.isInteger(move.player) || !rosters[move.player] ||
          typeof move.give !== 'string' || typeof move.receive !== 'string') return { error: 'Invalid roster move.' };
      const { type, player, partner, give, receive } = move;
      const own = rosters[player];
      const giving = own.indexOf(give);
      if (giving < 0) return { error: 'The departing artist must be on the label roster.' };
      if (type === 'sign') {
        if (Object.keys(move).length !== 4 || signed.has(player) || !available.has(receive)) {
          return { error: 'Each label can sign one available free agent.' };
        }
        signed.add(player);
        available.delete(receive);
        available.add(give);
      } else if (type === 'trade') {
        const other = rosters[partner];
        if (Object.keys(move).length !== 5 || !Number.isInteger(partner) || !other || player === partner ||
            traded.has(player) || traded.has(partner) || !other.includes(receive)) {
          return { error: 'Each label can complete one valid one-for-one trade.' };
        }
        traded.add(player);
        traded.add(partner);
        other[other.indexOf(receive)] = give;
      } else return { error: 'Unsupported roster move.' };
      own[giving] = receive;
    }
    return { rosters, available, signed, traded };
  }

  function rosterQuality(roster, priorities) {
    const categoryCeiling = average(categories.map(category =>
      Math.max(...roster.map(artist => roundScore(category, artist, roster, priorities)))));
    const spread = rosterProfile(roster);
    const roleCoverage = new Set(roster.map(archetype)).size / roster.length;
    return categoryCeiling * .55 + average(roster.map(artist => fit(artist, priorities))) * .17 +
      average(roster.map(overall)) * .10 + chemistry(roster) * .08 +
      average(spread.slice(-3).map(({ score }) => score)) * .07 + roleCoverage * 3;
  }

  function moveImpact(roster, outgoing, incoming, priorities) {
    const next = roster.map(artist => artist.id === outgoing.id ? incoming : artist);
    return rosterQuality(next, priorities) - rosterQuality(roster, priorities);
  }

  const cpuAcceptsTrade = expectedGain => expectedGain >= .35;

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

  function scoreMatch(rounds, count, weighted = false) {
    const standings = Array.from({ length: count }, (_, player) => ({ player, wins: 0, total: 0 }));
    rounds.forEach((scores, round) => scores.forEach((score, player) => {
      standings[player].total += score;
      if (score === Math.max(...scores)) standings[player].wins += weighted && round === categories.length - 1 ? 2 : 1;
    }));
    return standings.sort((a, b) => b.wins - a.wins || b.total - a.total);
  }

  return { attributes, challenges, personalities, categories, roles, archetype, overall, isTrap, identity, draftValue, sizes, timers, difficulties, clamp, average,
    shuffle, order, fit, rosterProfile, chemistry, roundScore, rosterMoves, moveImpact, cpuAcceptsTrade, cpuPick, usageLimit, cpuRepresentative, scoreMatch };
})();

if (typeof module !== 'undefined') module.exports = DraftRules;
