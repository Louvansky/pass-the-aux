'use strict';

const blindStorageKey = 'pass-the-aux.blind-rankings.v1';
const blindAwards = {
  'Underground Ambassador': 'Two of your first three picks were low-key, regional, or underrated, with a headliner also available.',
  'Mainstream Merchant': 'Two of your first three picks were headliners, with another popularity tier also available.',
  'Certified Old Head': 'Two of your first three picks were from before 2010, with newer picks also offered.',
  'Professional Glazer': 'Your first two picks came from the same artist in a mixed-artist draw.',
  'Aux Criminal': 'The timer placed at least half your picks.',
  'Emotional Damage': 'Two of your first three picks were tagged Heartbreak, with other moods available.',
  'Certified Aux Master': 'You ranked at least five timed picks without an automatic placement.',
  'The Wild Card': 'You used three different Chaos power-ups.',
  'The Loyal Fan': 'You completed a single-artist discography ranking.',
  'The Music Snob': 'Two of your first three picks were tagged Production, with other musical characteristics available.',
};

const awardQuips = [
  'You were listening before everybody else.', 'The charts never lied to you.',
  'They don’t make music like they used to.', 'Your loyalty needs to be studied.',
  'Your aux privileges are under review.', 'Your playlist needs a long talk.',
  'Nobody’s taking the aux from you.', 'Nobody saw that coming.',
  'You stand on business.', 'The mix had to be just right.',
];

function trackBlindAwards(players) {
  const key = `${blindStorageKey}.awards`;
  let ledger = {};
  try {
    ledger = JSON.parse(localStorage.getItem(key) ?? '{}') ?? {};
    if (typeof ledger !== 'object' || Array.isArray(ledger)) ledger = {};
  } catch { /* Start fresh if storage is unavailable. */ }
  const awardKey = name => JSON.stringify(name.trim().toLowerCase());
  const historical = new Map();
  for (const player of readBlindRankings().flatMap(entry => entry.players)) {
    const nickname = awardKey(player.name);
    if (!historical.has(nickname)) historical.set(nickname, new Set());
    for (const award of player.awards) historical.get(nickname).add(award);
  }
  for (const player of players) {
    const nickname = awardKey(player.name);
    const known = Array.isArray(ledger[nickname]) ? ledger[nickname] : [...(historical.get(nickname) ?? [])];
    player.newAwards = player.awards.filter(award => !known.includes(award));
    ledger[nickname] = [...new Set([...known, ...player.awards])];
  }
  try {
    localStorage.setItem(key, JSON.stringify(ledger));
  } catch { /* The current results still show earned awards. */ }
}

function earnedBlindAwards(ranking, turn, variant) {
  const top = ranking.slice(0, 3);
  const hasTwo = predicate => top.filter(predicate).length >= 2;
  const headliner = item => item.popularity === 'Very mainstream';
  const underground = item => ['Low-key mainstream', 'Regional', 'Underrated'].includes(item.popularity);
  const results = [
    hasTwo(underground) && ranking.some(headliner),
    hasTwo(headliner) && ranking.some(item => !headliner(item)),
    hasTwo(item => item.year < 2010) && ranking.some(item => item.year >= 2010),
    ranking.length >= 3 && ranking[0].artistId === ranking[1].artistId &&
      ranking.some(item => item.artistId !== ranking[0].artistId),
    variant === 'Against the Clock' && turn.autoPlaced >= Math.ceil(ranking.length / 2),
    hasTwo(item => item.moods.includes('Heartbreak')) && ranking.some(item => !item.moods.includes('Heartbreak')),
    variant === 'Against the Clock' && ranking.length >= 5 && !turn.autoPlaced,
    turn.powers.length === 3,
    variant === 'Discography Mode',
    hasTwo(item => item.characteristics.includes('Production')) &&
      ranking.some(item => !item.characteristics.includes('Production')),
  ];
  return Object.keys(blindAwards).filter((_, index) => results[index]);
}

function readBlindRankings() {
  try {
    const saved = JSON.parse(localStorage.getItem(blindStorageKey) ?? '[]');
    if (!Array.isArray(saved)) return [];
    return saved.filter(entry => typeof entry?.challenge === 'string' && typeof entry.variant === 'string' &&
      Array.isArray(entry.players) && entry.players.length > 0 && entry.players.every(player =>
        typeof player?.name === 'string' && Array.isArray(player.ranking) &&
        player.ranking.every(item => typeof item === 'string') && Array.isArray(player.awards) &&
        player.awards.every(award => Object.hasOwn(blindAwards, award))));
  } catch {
    return [];
  }
}

function showSavedBlindRankings() {
  const gallery = document.querySelector('#saved-blind-rankings');
  const saved = readBlindRankings();
  if (!saved.length) return;
  gallery.replaceChildren();
  for (const entry of saved) {
    const gameDetails = document.createElement('details');
    gameDetails.append(textElement('summary', `${entry.variant} · ${entry.challenge}`));
    for (const player of entry.players) {
      const list = document.createElement('ol');
      for (const title of player.ranking) list.append(textElement('li', title));
      gameDetails.append(textElement('h4', player.name), list);
      if (player.awards.length) gameDetails.append(textElement('p', player.awards.join(' · ')));
      if (hasSavedRegret(player.regret)) gameDetails.append(regretResultCard(player.regret));
    }
    const status = textElement('p', '');
    status.setAttribute('role', 'status');
    gameDetails.append(blindShareButtons(entry.challenge, entry.players.map(player => ({
      ...player, regret: hasSavedRegret(player.regret) ? player.regret : null,
    })), status), status);
    gallery.append(gameDetails);
  }
}

function saveBlindRanking(summary) {
  try {
    const saved = readBlindRankings();
    const existing = saved.findIndex(entry => entry.id === summary.id);
    if (existing < 0) saved.unshift(summary);
    else saved[existing] = summary;
    localStorage.setItem(blindStorageKey, JSON.stringify(saved.slice(0, 30)));
    showSavedBlindRankings();
    return true;
  } catch {
    return false;
  }
}

function hasSavedRegret(regret) {
  return Number.isInteger(regret?.score) && regret.score >= 0 && regret.score <= 100 &&
    Number.isInteger(regret.changedPositions) && Array.isArray(regret.idealRanking) &&
    regret.idealRanking.every(label => typeof label === 'string');
}

function regretResultCard(regret, expanded = false) {
  const review = document.createElement('details');
  review.className = 'regret-result';
  review.open = expanded;
  review.append(textElement('summary', `${regret.score}% · ${regretTitle(regret.score)}`),
    textElement('h4', 'Ideal ranking'), textElement('p', `${regret.changedPositions} positions changed`));
  const ranking = document.createElement('ol');
  ranking.className = 'rank-cards';
  ranking.setAttribute('role', 'list');
  regret.idealRanking.forEach((label, index) => {
    const movement = Array.isArray(regret.movements) && regret.movements[index];
    const text = typeof movement === 'string' ? `${label} · ${movement}` : label;
    ranking.append(textElement('li', text));
  });
  review.append(ranking);
  if (Array.isArray(regret.highlights)) {
    const highlights = document.createElement('dl');
    highlights.append(...regretHighlightElements(regret.highlights.filter(pair =>
      Array.isArray(pair) && pair.length === 2 && pair.every(value => typeof value === 'string'))));
    review.append(highlights);
  }
  return review;
}

async function copyBlindText(summary, status) {
  try {
    await navigator.clipboard.writeText(summary);
    status.textContent = 'Ranking copied.';
  } catch {
    status.replaceChildren(textElement('span', 'Copy this ranking manually.'));
    const field = document.createElement('textarea');
    field.readOnly = true;
    field.value = summary;
    field.setAttribute('aria-label', 'Ranking to copy');
    status.append(field);
    field.select();
  }
}

function blindShareButtons(challenge, players, status) {
  const actions = document.createElement('div');
  actions.className = 'blind-actions';
  const formats = players.some(player => player.regret)
    ? [['Copy Ranking', 'original'], ['Share Ideal', 'ideal'], ['Share Both', 'both']]
    : [['Copy Ranking', 'original']];
  const numbered = ranking => ranking.map((label, index) => `${index + 1}. ${label}`);
  for (const [label, format] of formats) {
    actions.append(gameButton(label, () => {
      const lines = [challenge];
      for (const player of players) {
        if (format === 'ideal' && !player.regret) continue;
        lines.push('', player.name);
        if (format !== 'ideal') {
          lines.push('Original ranking', ...numbered(player.ranking), ...player.awards);
          if (player.defense?.reason) lines.push(`My defense for ${player.defense.label}: ${player.defense.reason}`);
        }
        if (format !== 'original' && player.regret) {
          lines.push(`Ideal ranking · ${player.regret.score}% regret`, ...numbered(player.regret.idealRanking));
        }
      }
      copyBlindText(lines.join('\n'), status);
    }));
  }
  return actions;
}

function blindVerdict(game, index) {
  const turn = game.blindTurns[index];
  const ranking = game.rankings[index];
  const reconsidered = turn.regret?.result.biggest[0];
  if (reconsidered) {
    return `${itemLabel(reconsidered.item)} went from #${reconsidered.from} to #${reconsidered.to} after the full reveal. Seeing the full lineup changed your mind.`;
  }
  if (turn.reveals[0]?.id === ranking[0].id) return `${itemLabel(ranking[0])} was your first placement and kept your #1. No auditions necessary.`;
  if (turn.reveals.at(-1)?.id === ranking[0].id) return `${itemLabel(ranking[0])} arrived on your final placement and got #1. You kept the headliner slot open.`;
  return `${itemLabel(ranking[0])} took your #1. Who would you put in the opening act instead?`;
}

function blindDebrief(game, index, save) {
  const card = document.createElement('section');
  card.className = 'regret-metrics';
  const turn = game.blindTurns[index];
  const ranking = game.rankings[index];
  card.append(textElement('h3', 'The aux verdict'), textElement('p', blindVerdict(game, index)));
  const imported = ranking.flatMap((item, slot) => {
    const rank = game.session?.ranks?.get(item.id);
    return rank ? [{ rank, slot: slot + 1, label: itemLabel(item) }] : [];
  }).sort((a, b) => Math.abs(b.rank - b.slot) - Math.abs(a.rank - a.slot)).slice(0, 3);
  if (imported.length) {
    card.append(textElement('h4', 'Blind ranking vs. imported chart'),
      ...imported.map(item => textElement('p', `${item.label} · Blind #${item.slot} · Imported #${item.rank}`)));
  }
  const defense = document.createElement('details');
  defense.append(textElement('summary', 'Defend one placement'));
  const options = ranking.map((item, slot) => [item.id, `#${slot + 1} · ${itemLabel(item)}`]);
  let choice = turn.defense?.id ?? options[0][0];
  const field = profileSelect('Placement to defend', options, choice, id => { choice = id; });
  const reason = document.createElement('textarea');
  reason.maxLength = 160;
  reason.value = turn.defense?.reason ?? '';
  const label = textElement('label', 'Your case');
  label.append(reason);
  const status = textElement('p', '');
  status.setAttribute('role', 'status');
  defense.append(field, label, gameButton('Save my defense', () => {
    const value = reason.value.trim();
    if (!value) {
      status.textContent = 'Add a reason for this placement.';
      return;
    }
    turn.defense = { id: choice, label: options.find(([id]) => id === choice)[1], reason: value };
    status.textContent = save(turn.defense) ? 'Defense saved. It is included when you copy your ranking.'
      : 'Defense added to this session. The browser could not save it.';
  }), status);
  card.append(defense);
  return card;
}

function finalizeBlindResults(game, actions, selectedPlayer = 0) {
  const heading = textElement('h3', game.challenge);
  heading.className = 'blind-question result-challenge';
  const players = game.names.map((name, index) => {
    const turn = game.blindTurns[index];
    const ranking = game.rankings[index];
    const powers = turn.powers.map(power => blindPowers.find(([key]) => key === power)[1]);
    const awards = earnedBlindAwards(ranking, turn, game.variant);
    let regret = null;
    if (turn.regret) {
      const { ideal, result } = turn.regret;
      const moves = new Map(result.movements.map(move => [move.item.id, move]));
      regret = {
        score: result.score, changedPositions: result.changedPositions, idealRanking: ideal.map(itemLabel),
        movements: ideal.map(item => regretMovement(moves.get(item.id))), highlights: regretHighlights(result),
      };
    }
    return { index, name, powers, awards, regret, defense: turn.defense, ranking: ranking.map(item => ({ id: item.id, label: itemLabel(item) })) };
  });

  if (!game.awardUnlocks) {
    trackBlindAwards(players);
    game.awardUnlocks = players.map(player => player.newAwards);
  }
  players.forEach(player => { player.newAwards = game.awardUnlocks[player.index]; });
  const shareable = players.map(({ index, ...player }) => ({ ...player, ranking: player.ranking.map(item => item.label) }));
  const save = () => saveBlindRanking({
    id: game.resultId, variant: game.variant, challenge: game.challenge, players: shareable,
  });
  const saved = save();
  const status = textElement('p', saved ? 'Saved on this device.' : 'This browser could not save the ranking.');
  status.setAttribute('role', 'status');

  const presentation = document.createElement('div');
  let viewed = selectedPlayer;
  const debrief = document.createElement('div');
  function present() {
    presentBlindResults(presentation, players[viewed], game);
    const index = viewed;
    debrief.replaceChildren(blindDebrief(game, index, defense => {
      shareable[index].defense = defense;
      return save();
    }));
  }
  present();
  const content = [heading];
  if (players.length > 1) {
    content.push(profileSelect('Player results', players.map(player => [String(player.index), player.name]),
      String(viewed), index => {
        viewed = Number(index);
        present();
        if (share.open) updateSharePreview();
        else imagePanel.replaceChildren();
      }));
  }
  content.push(presentation, debrief);

  const share = document.createElement('details');
  share.className = 'result-share-menu';
  share.append(textElement('summary', 'Share My Ranking'));
  const imagePanel = document.createElement('div');
  share.addEventListener('toggle', () => {
    if (share.open && !imagePanel.hasChildNodes()) updateSharePreview();
  });
  function updateSharePreview() {
    imagePanel.replaceChildren(blindImagePreview(game, shareable[viewed], viewed, status));
  }
  share.append(imagePanel, blindShareButtons(game.challenge, shareable, status));
  content.push(gameButton('Revisit Ranking Regret', () => {
    const index = viewed;
    editRankingRegret(index, game.rankings[index], () => renderResults(index));
  }));
  const returnButton = actions.children[1];
  actions.insertBefore(gameButton('New Challenge', () => {
    const previous = game.challengeId;
    returnHome();
    const select = setup.elements.namedItem('blindChallenge');
    select.value = 'random';
    if (previous && previous !== 'custom') blindPreviousChallenge = previous;
    updateSetup(blindMode);
    setup.requestSubmit();
  }), returnButton);
  actions.insertBefore(share, returnButton);
  actions.classList.add('result-final-actions');
  if (players.length > 1) {
    const reviewed = players.filter(player => player.regret);
    if (reviewed.length) {
      const scores = reviewed.map(player => player.regret.score);
      const label = score => `${reviewed.filter(player => player.regret.score === score)
        .map(player => player.name).join(', ')} · ${score}%`;
      const standings = document.createElement('section');
      standings.className = 'regret-metrics';
      standings.append(textElement('h3', 'Ranking Regret standings'),
        textElement('p', `${reviewed.length} of ${players.length} players submitted an ideal ranking.`),
        textElement('p', `Highest regret · ${label(Math.max(...scores))}`),
        textElement('p', `Lowest regret · ${label(Math.min(...scores))}`));
      content.push(standings);
    }
    const comparison = document.createElement('section');
    comparison.className = 'blind-comparison';
    const details = document.createElement('div');
    const pairs = players.flatMap((player, a) => players.slice(a + 1)
      .map((other, offset) => [`${a}:${a + offset + 1}`, `${player.name} and ${other.name}`]));
    const update = value => {
      const [a, b] = value.split(':').map(Number);
      const first = players[a];
      const second = players[b];
      const debate = blindDebate(first.ranking, second.ranking);
      const recap = document.createElement('div');
      for (const [heading, picks] of [['Biggest split', debate.splits], ['Same spot, same pick', debate.agreements]]) {
        if (!picks.length) continue;
        recap.append(textElement('h4', heading), ...picks.map(item => textElement('p',
          `${item.label} · ${first.name} #${item.first} · ${second.name} #${item.second}`)));
      }
      const orders = document.createElement('div');
      orders.className = 'blind-results compatibility-rankings';
      for (const player of [first, second]) {
        const column = document.createElement('div');
        const list = document.createElement('ol');
        player.ranking.forEach(item => list.append(textElement('li', item.label)));
        column.append(textElement('h4', player.name), list);
        orders.append(column);
      }
      details.replaceChildren(recap, ...comparisonDetails(compareOrders(first.ranking, second.ranking)), orders);
    };
    comparison.append(profileSelect('Compare players', pairs, '0:1', update), details);
    update('0:1');
    content.push(comparison);
  }
  return [...content, status];
}
