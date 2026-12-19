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
  'Revenge Tour': ['↶', 'An eliminated contender beat the original champion in a rematch.'],
  'Unfinished Business': ['⚑', 'You completed a Revenge Round.'],
  'Dynasty Destroyer': ['⚒', 'You chose the contender who ended a five-win streak.'],
  'Legendary Run': ['♜', 'A contender won ten matchups in a row.'],
  'Rivalry Renewed': ['✧', 'You decided a matchup with at least three previous encounters on this device.'],
  'Hall of Famer': ['★', 'You completed ten championships with a decided matchup.'],
  'Against All Odds': ['◈', 'Your champion beat at least two higher-tier opponents.'],
};

function fixedCardStandings(decided) {
  const stats = new Map();
  for (const { incumbent, challenger, winner, loser } of decided) {
    for (const item of [incumbent, challenger]) {
      if (!stats.has(item.id)) stats.set(item.id, { item, wins: 0, losses: 0, streak: 0, longest: 0 });
    }
    const winning = stats.get(winner.id);
    const losing = stats.get(loser.id);
    winning.wins++;
    winning.longest = Math.max(winning.longest, ++winning.streak);
    losing.losses++;
    losing.streak = 0;
  }
  const rows = [...stats.values()].sort((a, b) => b.wins - a.wins || a.losses - b.losses);
  const tied = rows.filter(row => row.wins === rows[0].wins && row.losses === rows[0].losses);
  let tiebreak;
  if (tied.length === 2) {
    const ids = new Set(tied.map(row => row.item.id));
    const direct = decided.find(round => ids.has(round.winner.id) && ids.has(round.loser.id));
    if (direct) {
      const index = rows.findIndex(row => row.item.id === direct.winner.id);
      rows.unshift(...rows.splice(index, 1));
      tiebreak = 'Direct matchup';
    }
  }
  return { rows, tiebreak: tiebreak ?? (tied.length > 1 ? 'Card order' : undefined) };
}

function summarizeChampionship(history, variant) {
  let streak = 0;
  let longest = 0;
  let last;
  let upset;
  let finalBoss = false;
  const dynastyDestroyers = new Set();
  let defenses = 0;
  let replacements = 0;
  let olderWins = 0;
  let eraOpportunities = 0;
  let hiddenWins = 0;
  let hiddenOpportunities = 0;
  const giantWins = new Map();
  const streaks = new Map();
  const genres = new Map();
  const decided = history.filter(round => round.winner);
  const toughest = decided.filter(round => Number.isFinite(round.decisionMs)).reduce((best, round) =>
    !best || round.decisionMs > best.decisionMs ? round : best, null);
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
    if (winner.id === challenger.id && streak >= 5) dynastyDestroyers.add(winner.id);
    finalBoss = index === history.length - 1 && winner.id === challenger.id && streak >= 3;
    streak = winner.id === last ? streak + 1 : 1;
    last = winner.id;
    longest = Math.max(streak, longest);
    streaks.set(winner.id, Math.max(streak, streaks.get(winner.id) ?? 0));
    const loserTier = championshipTiers.indexOf(loser.popularity);
    const winnerTier = championshipTiers.indexOf(winner.popularity);
    const gap = loserTier >= 0 && winnerTier >= 0 ? loserTier - winnerTier : 0;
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
  const fixed = variant === 'No Easy Answers';
  const standings = fixed && decided.length ? fixedCardStandings(decided) : null;
  const champion = fixed ? standings?.rows[0]?.item : decided.at(-1)?.winner;
  if (fixed) {
    streak = standings?.rows[0]?.streak ?? 0;
    longest = Math.max(0, ...(standings?.rows ?? []).map(row => row.longest));
  }
  const path = champion ? decided.filter(round => round.winner.id === champion.id).map(round => round.loser) : [];
  const sweep = fixed ? Boolean(standings?.rows[0]?.wins >= 2 && !standings.rows[0].losses)
    : history.length > 0 && longest === history.length;
  const titleDefenses = fixed ? null : decided.slice(1).filter((round, index) =>
    round.winner.id === champion?.id && round.incumbent.id === champion.id && decided[index].winner.id === champion.id).length;
  const finalOpponent = champion && [...decided].reverse().find(round =>
    round.incumbent.id === champion.id || round.challenger.id === champion.id);
  const lastOpponent = finalOpponent && (finalOpponent.incumbent.id === champion.id ? finalOpponent.challenger : finalOpponent.incumbent);
  const significant = [...path].reverse().sort((a, b) => championshipTiers.indexOf(b.popularity) - championshipTiers.indexOf(a.popularity))[0];
  const qualifies = (count, opportunities, minimum = 4, share = .75) =>
    opportunities >= minimum && count / opportunities >= share;
  const awards = [
    sweep, longest >= 5, [...giantWins.values()].some(count => count >= 2), !fixed && finalBoss,
    variant === 'Cross-Genre Clash' && qualifies(Math.max(0, ...genres.values()), decided.length),
    !fixed && qualifies(replacements, defenses, 5, .6), qualifies(olderWins, eraOpportunities),
    qualifies(hiddenWins, hiddenOpportunities),
    false, false, !fixed && dynastyDestroyers.size > 0, longest >= 10, decided.some(round => round.rivalry),
    false, champion && (giantWins.get(champion.id) ?? 0) >= 2,
  ];
  const progress = [
    ['Dynasty', longest, 5], ['Giant Killer', Math.max(0, ...giantWins.values()), 2],
    ['Undisputed', longest, fixed ? 0 : history.length], ['Legendary Run', longest, 10],
  ].filter(([, value, goal]) => goal > 0 && value < goal)
    .sort((a, b) => b[1] / b[2] - a[1] / a[2]);
  const championStreak = fixed ? standings?.rows[0]?.longest ?? 0 : streaks.get(champion?.id) ?? 0;
  const underdog = (giantWins.get(champion?.id) ?? 0) >= 2;
  const championTrophies = [
    sweep, championStreak >= 5, underdog, !fixed && finalBoss, !fixed && dynastyDestroyers.has(champion?.id),
    championStreak >= 10, underdog,
  ].filter(Boolean).length;
  const losses = champion ? decided.filter(round => round.loser.id === champion.id).length : 0;
  const title = !champion ? null : sweep && path.length >= 5 ? 'The Untouchable'
    : underdog ? 'The Giant Killer'
      : (giantWins.get(champion.id) ?? 0) > 0 ? 'The Underdog King'
        : champion.popularity === 'Regional' && path.length >= 2 ? 'The Regional Legend'
          : champion.popularity === 'Very mainstream' && path.length >= 3 ? 'The Mainstream Menace'
            : path.length >= 2 ? 'The People’s Champion' : 'The Last Word';
  return {
    fixed, standings, titleDefenses, lastOpponent, significant, title, losses, titleChanges: fixed ? null : replacements,
    progress, toughest, championTrophies, champion, championStreak, path, wins: path.length, longest, streak, decided: decided.length, upset,
    awards: Object.keys(headAwards).filter((name, i) => awards[i]),
    headline: !champion ? 'NO CROWN AWARDED' : sweep ? 'UNDISPUTED CHAMPION' :
      !fixed && finalBoss ? 'THE FINAL BOSS' : (giantWins.get(champion.id) ?? 0) >= 2 ? 'THE UNDERDOG STORY' :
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

function championshipTrophies(awards, unlocked, progress) {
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
  if (!unlocked.length && progress) {
    const [title, value, goal] = progress;
    const card = document.createElement('article');
    card.className = 'head-stat';
    const bar = document.createElement('progress');
    bar.max = goal;
    bar.value = value;
    bar.setAttribute('aria-label', `Progress toward ${title}`);
    card.append(textElement('h4', `Closest trophy · ${title}`),
      textElement('p', `${value} of ${goal} · ${headAwards[title][1]}`), bar);
    cards.append(card);
  } else if (!awards.length) cards.append(textElement('p', 'No trophies unlocked in this run.'));
  cabinet.append(cards);
  return cabinet;
}

function headItemLabel(item) {
  return item.id === item.artistId || !item.artist ? item.title : `${item.title} — ${item.artist}`;
}

function headListeningDock(content, state, onListen = () => {}) {
  const dock = document.createElement('div');
  dock.className = 'head-listening';
  let active;
  const buttons = [];
  function button(item) {
    const listen = gameButton('Listen', () => {
      stopBlindSoundtrack?.();
      stopBlindSoundtrack = undefined;
      const same = active === item.id && dock.firstElementChild?.open;
      active = same ? undefined : item.id;
      dock.replaceChildren();
      buttons.forEach(button => button.setAttribute('aria-expanded', String(!same && button === listen)));
      if (same) {
        onListen(false);
        return;
      }
      state.closedListening?.delete(item.id);
      const tracks = content === 'Songs' ? [item] : item.listeningTracks ?? [];
      const soundtrack = blindSoundtrack(item, state, tracks, content === 'Songs' ? 0 : 25, () => {});
      soundtrack.panel.addEventListener('toggle', () => {
        if (!soundtrack.panel.isConnected) return;
        listen.setAttribute('aria-expanded', String(soundtrack.panel.open));
        onListen(soundtrack.panel.open);
      });
      dock.append(soundtrack.panel);
      onListen(true);
      stopBlindSoundtrack = soundtrack.stop;
      soundtrack.play();
      dock.scrollIntoView({ block: 'nearest' });
    });
    listen.setAttribute('aria-label', `Listen to ${item.title}`);
    listen.setAttribute('aria-expanded', 'false');
    buttons.push(listen);
    return listen;
  }
  return { dock, button };
}

function championshipStatus(streak) {
  if (streak >= 10) return 'Legendary';
  if (streak >= 8) return 'Dynasty';
  if (streak >= 5) return 'Dominant';
  if (streak >= 3) return 'Champion';
  return streak > 0 ? 'Contender' : '';
}

function championshipBelt(streak) {
  const status = championshipStatus(streak);
  const belt = textElement('span', `♛  ${status} · ${streak} straight`);
  belt.className = 'head-belt';
  belt.dataset.status = status;
  return belt;
}

function headResultPick(item, label) {
  const pick = document.createElement('div');
  pick.className = 'head-result-pick';
  const info = document.createElement('div');
  info.append(textElement('small', label), textElement('strong', headItemLabel(item)),
    textElement('small', item.popularity));
  pick.append(rankingArtwork(item), info);
  return pick;
}

function headDuel(left, right, winner, winnerLabel = 'Winner', loserLabel = 'Eliminated', labels = []) {
  const duel = document.createElement('div');
  duel.className = 'head-result-duel';
  for (const [index, item] of [left, right].entries()) {
    const won = winner?.id === item.id;
    const card = headResultPick(item, labels[index] ?? (winner ? won ? winnerLabel : loserLabel : 'No decision'));
    if (winner) card.dataset.result = won ? 'win' : 'loss';
    duel.append(card);
  }
  return duel;
}

function championshipResult(history, result, name, unlocked, known = []) {
  const scene = document.createElement('section');
  scene.className = 'head-results';
  const hero = document.createElement('div');
  hero.className = 'result-hero head-results-hero';
  const copy = document.createElement('div');
  copy.className = 'result-hero-copy';
  const reaction = result.headline === 'THE FINAL BOSS'
    ? `${headItemLabel(result.champion)} stole the crown in the last matchup.`
    : result.path.length > 1 ? `${headItemLabel(result.path.at(-1))} was the last opponent on ${name}’s road to the crown.`
      : '';
  const recap = result.champion
    ? `${result.champion.title} won ${result.wins} ${result.wins === 1 ? 'matchup' : 'matchups'}. The longest streak in your run was ${result.longest}.`
    : 'Every matchup was skipped. This run recorded no preferences.';
  copy.append(textElement('p', name), textElement('h3', result.title ?? result.headline), textElement('p', recap));
  if (result.standings?.tiebreak) copy.append(textElement('p', `Tiebreak · ${result.standings.tiebreak}`));
  if (reaction && !result.fixed) copy.append(textElement('p', reaction));
  hero.append(copy);
  if (result.champion) hero.append(resultHeadliner(result.champion, ['Champion'], null, headItemLabel));
  scene.append(hero);
  const stats = document.createElement('dl');
  stats.className = 'head-stat-grid';
  for (const [label, value] of [
    ['Champion record', `${result.wins}–${result.losses}`], ['Longest streak', result.longest],
    ...(result.fixed ? [] : [['Title defenses', result.titleDefenses], ['Title changes', result.titleChanges]]),
    ['Estimated upset', result.upset ? `${result.upset.gap} tiers` : 'None'],
  ]) {
    const card = document.createElement('div');
    card.className = 'head-stat';
    card.append(textElement('dt', label), textElement('dd', value));
    stats.append(card);
  }
  scene.append(stats);
  if (result.lastOpponent) {
    const strongest = result.significant?.id === result.lastOpponent.id ? ' · Highest-tier win' : '';
    scene.append(textElement('p', `Champion’s final opponent · ${headItemLabel(result.lastOpponent)}${strongest}`));
  }
  if (result.significant && result.significant.id !== result.lastOpponent?.id) {
    scene.append(textElement('p', `Highest-tier opponent beaten · ${headItemLabel(result.significant)}`));
  }
  if (result.standings) {
    const standings = document.createElement('ol');
    for (const row of result.standings.rows) standings.append(textElement('li', `${headItemLabel(row.item)} · ${row.wins}–${row.losses}`));
    const table = document.createElement('section');
    table.className = 'head-spotlight';
    table.append(textElement('h4', 'Final standings'), standings);
    scene.append(table);
  }
  if (result.championStreak && !result.fixed) scene.append(championshipBelt(result.championStreak));
  if (result.upset) {
    const { winner, loser } = result.upset;
    const spot = document.createElement('section');
    spot.className = 'head-spotlight';
    spot.append(textElement('h3', 'Biggest Estimated Upset'),
      headDuel(winner, loser, winner, 'Upset winner', 'Eliminated'));
    scene.append(spot);
  }
  if (result.toughest) {
    const { incumbent, challenger, winner, decisionMs } = result.toughest;
    const spot = document.createElement('section');
    spot.className = 'head-spotlight';
    spot.append(textElement('h3', 'Toughest Decision'),
      textElement('p', `${(decisionMs / 1000).toFixed(1)} seconds of decision time. ${headItemLabel(winner)} finally got the nod.`),
      headDuel(incumbent, challenger, winner));
    scene.append(spot);
  }
  const path = document.createElement('section');
  path.append(textElement('h3', 'Champion’s path'));
  const pathCards = document.createElement('ol');
  pathCards.className = 'head-path';
  for (const [index, opponent] of result.path.entries()) {
    const row = document.createElement('li');
    row.append(headResultPick(opponent, `Win ${index + 1}`));
    pathCards.append(row);
  }
  path.append(result.path.length ? pathCards : textElement('p', 'No decided wins.'));
  const timeline = document.createElement('details');
  timeline.className = 'head-timeline';
  timeline.append(textElement('summary', 'Matchup history'));
  const rounds = document.createElement('ol');
  for (const [index, round] of history.entries()) {
    const row = document.createElement('li');
    const { incumbent, challenger, winner } = round;
    row.append(textElement('p', `Matchup ${index + 1}${winner ? '' : ' · Skipped'}`),
      ...(round.question ? [textElement('small', round.question)] : []),
      headDuel(incumbent, challenger, winner, 'Winner', result.fixed ? 'Lost matchup' : 'Eliminated'));
    rounds.append(row);
  }
  timeline.append(rounds);
  scene.append(path, timeline, championshipTrophies(result.awards, unlocked, result.progress.find(([award]) => !known.includes(award))));
  return scene;
}

if (typeof module !== 'undefined') module.exports = { summarizeChampionship, matchupAgreement, championshipStatus, headItemLabel, championshipTiers };
