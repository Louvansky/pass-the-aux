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
    hasTwo(item => item.moods.includes('Heartbreak')) && ranking.some(item => item.moods.some(mood => mood !== 'Heartbreak')),
    variant === 'Against the Clock' && ranking.length >= 5 && !turn.autoPlaced,
    turn.powers.length === 3,
    variant === 'Discography Mode',
    hasTwo(item => item.characteristics.includes('Production')) &&
      ranking.some(item => item.characteristics.some(trait => trait !== 'Production')),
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
    }
    gallery.append(gameDetails);
  }
}

function saveBlindRanking(summary) {
  try {
    const saved = readBlindRankings();
    localStorage.setItem(blindStorageKey, JSON.stringify([summary, ...saved].slice(0, 30)));
    showSavedBlindRankings();
    return true;
  } catch {
    return false;
  }
}

function finalizeBlindResults(game, results, actions) {
  const gameChallenge = game.challengeId;
  const heading = textElement('h3', game.challenge);
  heading.className = 'blind-question';
  const players = game.names.map((name, index) => {
    const turn = game.blindTurns[index];
    const ranking = game.rankings[index];
    const powers = turn.powers.map(power => blindPowers.find(([key]) => key === power)[1]);
    const awards = earnedBlindAwards(ranking, turn, game.variant);
    const card = results.children[index];
    if (game.variant === 'Chaos Mode') card.append(textElement('p', `Power-ups used: ${powers.join(', ') || 'None'}`));
    if (game.variant === 'Against the Clock') card.append(textElement('p', `Automatic placements: ${turn.autoPlaced}`));
    for (const award of awards) {
      const badge = textElement('span', award);
      badge.className = 'blind-award';
      badge.title = blindAwards[award];
      card.append(badge);
    }
    return { name, powers, awards, ranking: ranking.map(item => ({ id: item.id, label: itemLabel(item) })) };
  });

  const saved = saveBlindRanking({
    variant: game.variant, challenge: game.challenge,
    players: players.map(player => ({ ...player, ranking: player.ranking.map(item => item.label) })),
  });
  const status = textElement('p', saved ? 'Saved on this device.' : 'This browser could not save the ranking.');
  status.setAttribute('role', 'status');
  actions.prepend(gameButton('Copy Ranking', async () => {
    const summary = [game.challenge, ...players.flatMap(player => [
      '', player.name, ...player.ranking.map((item, index) => `${index + 1}. ${item.label}`),
      ...player.awards,
    ])].join('\n');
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
  }), gameButton('New Challenge', () => {
    returnHome();
    const select = setup.elements.namedItem('blindChallenge');
    select.value = 'random';
    if (gameChallenge && gameChallenge !== 'custom') blindPreviousChallenge = gameChallenge;
    updateSetup(blindMode);
    setup.requestSubmit();
  }));
  const content = [heading, results];
  if (players.length > 1) {
    const comparison = document.createElement('section');
    comparison.className = 'blind-comparison';
    const details = document.createElement('div');
    const pairs = players.flatMap((player, a) => players.slice(a + 1)
      .map((other, offset) => [`${a}:${a + offset + 1}`, `${player.name} and ${other.name}`]));
    const update = value => {
      const [a, b] = value.split(':').map(Number);
      details.replaceChildren(...comparisonDetails(compareOrders(players[a].ranking, players[b].ranking)));
    };
    comparison.append(profileSelect('Compare players', pairs, '0:1', update), details);
    update('0:1');
    content.push(comparison);
  }
  return [...content, status];
}
