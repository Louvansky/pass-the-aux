'use strict';

const championshipTiers = ['Underrated', 'Emerging', 'Regional', 'Low-key mainstream', 'Very mainstream'];
const headAwards = {
  Undisputed: ['♛', 'One contender won every matchup.'],
  Dynasty: ['⚡', 'A contender won five matchups in a row.'],
  'Giant Killer': ['⚔', 'One contender defeated two or more opponents from higher popularity tiers.'],
  'Final Boss': ['✦', 'The final challenger stopped a champion with at least three consecutive wins.'],
  'Genre Loyalist': ['♫', 'You chose the same genre in at least 75% of four or more cross-genre decisions.'],
  'No Allegiance': ['↻', 'The challenger won at least 60% of five or more chances to dethrone a defending winner.'],
  'Music Historian': ['◷', 'You picked the older contender in at least 75% of four or more matchups between different generations.'],
  'Hidden Gem Hunter': ['◆', 'You picked the less mainstream contender in at least 75% of four or more matchups with a headliner.'],
};

function summarizeChampionship(history, variant) {
  let streak = 0;
  let longest = 0;
  let last;
  let upset;
  let finalBoss = false;
  let defenses = 0;
  let replacements = 0;
  let olderWins = 0;
  let eraOpportunities = 0;
  let hiddenWins = 0;
  let hiddenOpportunities = 0;
  const wins = new Map();
  const giantWins = new Map();
  const genres = new Map();
  const decided = history.filter(round => round.winner);
  for (const [index, round] of history.entries()) {
    const { winner, loser, incumbent, challenger } = round;
    if (!winner) {
      streak = 0;
      continue;
    }
    if (last) {
      defenses++;
      if (winner.id === challenger.id) replacements++;
    }
    finalBoss = index === history.length - 1 && winner.id === challenger.id && streak >= 3;
    streak = winner.id === last ? streak + 1 : 1;
    last = winner.id;
    longest = Math.max(streak, longest);
    wins.set(winner.id, (wins.get(winner.id) ?? 0) + 1);
    const gap = championshipTiers.indexOf(loser.popularity) - championshipTiers.indexOf(winner.popularity);
    if (gap > 0) {
      giantWins.set(winner.id, (giantWins.get(winner.id) ?? 0) + 1);
      if (!upset || gap > upset.gap) upset = { winner, loser, gap };
    }
    const genre = winner.drawGenre ?? winner.genre;
    genres.set(genre, (genres.get(genre) ?? 0) + 1);
    if (Math.abs(gap) <= 1 && Math.abs(incumbent.year - challenger.year) >= 10) {
      eraOpportunities++;
      if (winner.year < loser.year) olderWins++;
    }
    const isHeadliner = item => item.popularity === 'Very mainstream';
    if (isHeadliner(winner) !== isHeadliner(loser)) {
      hiddenOpportunities++;
      if (!isHeadliner(winner)) hiddenWins++;
    }
  }
  const champion = decided.at(-1)?.winner;
  const path = champion ? decided.filter(round => round.winner.id === champion.id).map(round => round.loser) : [];
  const sweep = history.length > 0 && longest === history.length;
  const qualifies = (count, opportunities, minimum = 4, share = .75) =>
    opportunities >= minimum && count / opportunities >= share;
  const awards = [
    sweep, longest >= 5, [...giantWins.values()].some(count => count >= 2), finalBoss,
    variant === 'Cross-Genre Clash' && qualifies(Math.max(0, ...genres.values()), decided.length),
    qualifies(replacements, defenses, 5, .6), qualifies(olderWins, eraOpportunities),
    qualifies(hiddenWins, hiddenOpportunities),
  ];
  return {
    champion, path, wins: path.length, longest, streak, decided: decided.length, upset,
    awards: Object.keys(headAwards).filter((name, i) => awards[i]),
    headline: !champion ? 'NO CROWN AWARDED' : sweep ? 'UNDISPUTED CHAMPION' :
      finalBoss ? 'THE FINAL BOSS' : (giantWins.get(champion.id) ?? 0) >= 2 ? 'THE UNDERDOG STORY' :
        streak >= 5 ? 'A GENERATIONAL RUN' : 'A NEW KING HAS ARRIVED',
  };
}

function matchupAgreement(left, right) {
  const key = round => JSON.stringify([round.incumbent.id, round.challenger.id].sort());
  const decisions = new Map(right.filter(round => round.winner).map(round => [key(round), round.winner]));
  const shared = left.filter(round => round.winner && decisions.get(key(round))?.id === round.winner.id).map(round => round.winner);
  const total = left.filter(round => round.winner && decisions.has(key(round))).length;
  return { total, agreed: shared.length, shared };
}

function championshipTrophies(awards, unlocked) {
  const cabinet = document.createElement('section');
  cabinet.className = 'head-trophies';
  cabinet.append(textElement('h3', 'Championship trophies'));
  const cards = document.createElement('div');
  for (const name of awards) {
    const [icon, description] = headAwards[name];
    const card = document.createElement('article');
    card.className = `result-achievement${unlocked.includes(name) ? ' result-achievement-new head-trophy-new' : ''}`;
    card.style.setProperty('--trophy-hue', String(37 + Object.keys(headAwards).indexOf(name) * 19));
    const trophy = textElement('span', icon);
    trophy.className = 'result-trophy';
    trophy.setAttribute('aria-hidden', 'true');
    card.append(trophy, textElement('h4', name), textElement('p', description),
      textElement('small', unlocked.includes(name) ? 'New unlock' : 'Previously earned'));
    cards.append(card);
  }
  if (!awards.length) cards.append(textElement('p', 'No trophies unlocked in this run.'));
  cabinet.append(cards);
  return cabinet;
}

function championshipResult(history, result, name, unlocked) {
  const scene = document.createElement('section');
  scene.className = 'head-results';
  const hero = document.createElement('div');
  hero.className = 'result-hero head-results-hero';
  const copy = document.createElement('div');
  copy.className = 'result-hero-copy';
  const reaction = result.headline === 'THE FINAL BOSS'
    ? `${itemLabel(result.champion)} stole the crown in the last matchup.`
    : result.path.length > 1 ? `${itemLabel(result.path.at(-1))} was the last opponent on ${name}’s road to the crown.`
      : '';
  const recap = result.champion
    ? `${result.champion.title} won ${result.wins} ${result.wins === 1 ? 'matchup' : 'matchups'}. The longest streak in your run was ${result.longest}.`
    : 'Every matchup was skipped. This run recorded no preferences.';
  copy.append(textElement('p', name), textElement('h3', result.headline), textElement('p', recap));
  if (reaction) copy.append(textElement('p', reaction));
  hero.append(copy);
  if (result.champion) hero.append(resultHeadliner(result.champion, ['Champion']));
  scene.append(hero);
  const breakdown = document.createElement('div');
  breakdown.className = 'head-breakdown';
  for (const [title, lines] of [
    ['Champion’s path', result.path.map((opponent, index) => `Win ${index + 1} · ${itemLabel(opponent)}`)],
    ['Matchup history', history.map(({ incumbent, challenger, winner, loser }) => winner
      ? `${itemLabel(winner)} beat ${itemLabel(loser)}`
      : `${itemLabel(incumbent)} vs. ${itemLabel(challenger)} · Skipped`)],
  ]) {
    const section = document.createElement('details');
    section.open = title !== 'Matchup history';
    const list = document.createElement('ol');
    lines.forEach(line => list.append(textElement('li', line)));
    section.append(textElement('summary', title), lines.length ? list : textElement('p', 'No decided wins.'));
    breakdown.append(section);
  }
  const upset = result.upset;
  scene.append(textElement('p', upset
    ? `Biggest upset · ${itemLabel(upset.winner)} (${upset.winner.popularity}) beat ${itemLabel(upset.loser)} (${upset.loser.popularity}).`
    : 'No popularity-tier upsets.'), breakdown, championshipTrophies(result.awards, unlocked));
  return scene;
}

if (typeof module !== 'undefined') module.exports = { summarizeChampionship, matchupAgreement };
