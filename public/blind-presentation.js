'use strict';

function regretTheme(score) {
  if (score === 0) return 'emerald';
  if (score <= 25) return 'green';
  if (score <= 50) return 'violet';
  if (score <= 75) return 'orange';
  return 'crimson';
}

function createRegretGauge() {
  const gauge = document.createElement('div');
  gauge.className = 'result-gauge';
  gauge.setAttribute('role', 'meter');
  gauge.setAttribute('aria-label', 'Ranking regret');
  gauge.setAttribute('aria-valuemin', '0');
  gauge.setAttribute('aria-valuemax', '100');
  const value = textElement('strong', '0%');
  const label = textElement('span', 'Regret');
  value.setAttribute('aria-hidden', 'true');
  label.setAttribute('aria-hidden', 'true');
  const face = document.createElement('div');
  face.append(value, label);
  gauge.append(face);
  return {
    element: gauge,
    score(score) { gauge.setAttribute('aria-valuenow', String(score)); },
    paint(score) {
      gauge.style.setProperty('--regret-angle', `${score * 3.6}deg`);
      value.textContent = `${Math.round(score)}%`;
    },
  };
}

function rankingArtwork(item) {
  const artwork = document.createElement('span');
  artwork.className = 'result-artwork';
  artwork.setAttribute('aria-hidden', 'true');
  const source = rankingArtworkSource(item);
  if (source) {
    const image = document.createElement('img');
    image.src = source;
    image.alt = '';
    image.loading = 'lazy';
    image.addEventListener('error', () => image.remove(), { once: true });
    artwork.append(image);
  }
  return artwork;
}

function rankingArtworkSource(item) {
  const source = item.resultArtwork ?? item.artwork ?? '';
  const deezer = /^https:\/\/cdn-images\.dzcdn\.net\/images\/(?:artist|cover)\/[a-f0-9]+\/[^/]+\.jpg$/;
  return deezer.test(source) ? source : '';
}

function resultHeadliner(item, labels, movement, formatItem = itemLabel) {
  const poster = document.createElement('figure');
  poster.className = 'result-headliner';
  const crown = document.createElement('span');
  crown.className = 'result-crown';
  crown.setAttribute('aria-hidden', 'true');
  const picture = rankingArtwork(item);
  picture.classList.add('result-headliner-art');
  const info = document.createElement('figcaption');
  info.append(textElement('p', labels.join(' · ')), textElement('h3', formatItem(item)));
  if (movement?.change) {
    info.append(textElement('p', `#${movement.from} → #${movement.to} · ${regretMovement(movement)}`));
  }
  poster.append(picture, crown, info);
  return poster;
}

const challengeTitles = {
  birthday: 'Your Birthday Headliner', party: 'Your Official Aux Captain',
  story: 'The Master Storyteller', hard: 'Your Emotional Support Artist',
  breakup: 'Your Breakup Anthem', feature: 'Your Feature MVP',
  drive: 'Your Midnight Soundtrack', 'road-trip': 'Your Road Trip Soundtrack',
  'no-skips': 'Your No-Skip Champion', festival: 'Your Festival Headliner',
  production: 'Your Production Champion', credit: 'Your Hidden Gem',
  recognition: 'Your Hidden Gem', 'never-skip': 'Your Unskippable Track',
};

function originalResultHeadline(game, turn) {
  if (challengeTitles[game.challengeId]) return challengeTitles[game.challengeId];
  switch (game.variant) {
    case 'Chaos Mode': return turn.powers.length ? 'Chaos Survived' : 'Cool Under Chaos';
    case 'Against the Clock': return turn.autoPlaced ? 'The Clock Had Its Say' : 'Beat the Buzzer';
    case 'Controversial Rankings': return 'The Verdict Is In';
    case 'Hidden Gems': return 'Hidden Gems Take the Stage';
    case 'Discography Mode': return 'Discography Decided';
    default: return game.content === 'Albums' ? 'Your No-Skip Champion' : 'Your #1 Takes the Aux';
  }
}

function rankingReaction(game, ranking, turn) {
  const [winner, runnerUp] = ranking.slice(0, 2).map(itemLabel);
  if (turn.autoPlaced) {
    return `The clock filled ${turn.autoPlaced} of ${ranking.length} spots. ${winner} ended up on top.`;
  }
  switch (game.challengeId) {
    case 'birthday': return `${winner} gets the birthday mic. ${runnerUp} can open the show.`;
    case 'party': return `${winner} gets the aux. ${runnerUp} is on deck.`;
    case 'story': return `${winner} gets the last word. ${runnerUp} came closest to taking the mic.`;
    case 'feature': return `Send ${winner} the open verse. You put ${runnerUp} next in line.`;
    case 'hard':
    case 'breakup': return `${winner} gets the first play when it hits. ${runnerUp} is queued up next.`;
    case 'drive':
    case 'road-trip': return `${winner} pulls out of the driveway first. ${runnerUp} takes the next stretch.`;
    case 'festival': return `${winner} closes the festival. ${runnerUp} warms up the crowd.`;
    case 'production': return `You handed ${winner} the studio keys and put ${runnerUp} next in line.`;
    case 'no-skips':
    case 'never-skip':
    case 'replay': return `${winner} gets the repeat button. ${runnerUp} can wait one more spin.`;
    case 'recognition':
    case 'credit': return `If anyone asks who deserves more credit, your board says ${winner} first.`;
    default: {
      const last = ranking.at(-1);
      if (['Low-key mainstream', 'Regional', 'Underrated'].includes(ranking[0].popularity) &&
          last.popularity === 'Very mainstream') {
        return `${winner} took the crown while a headliner, ${itemLabel(last)}, finished last.`;
      }
      if (game.variant === 'Discography Mode') {
        return `You put ${winner} at the top of one discography. ${runnerUp} came closest.`;
      }
      return `${winner} took #1. ${itemLabel(last)} finished at the other end of your board.`;
    }
  }
}

function reactionForRegret(result, original, ideal) {
  const winner = itemLabel(ideal[0]);
  const originalWinner = itemLabel(original[0]);
  if (!result.score) return `No regrets. You stood on business and kept ${winner} at #1.`;

  const changedWinner = original[0].id !== ideal[0].id;
  const names = new Intl.ListFormat('en', { type: 'conjunction' });
  const { promotions, demotions } = result;
  const promotes = names.format(promotions.map(move => itemLabel(move.item)));
  const drops = names.format(demotions.map(move => itemLabel(move.item)));
  const spots = move => `${Math.abs(move.change)} ${Math.abs(move.change) === 1 ? 'spot' : 'spots'}`;
  if (promotions.length > 1 && demotions.length > 1) {
    return `${promotes} each climbed ${spots(promotions[0])}. ${drops} each dropped ${spots(demotions[0])}.`;
  }
  if (promotions.length > 1) {
    return `${promotes} each climbed ${spots(promotions[0])}. The queue got a group upgrade.`;
  }
  if (demotions.length > 1) {
    return `${drops} each dropped ${spots(demotions[0])}. That was a crowded exit.`;
  }
  if (changedWinner && demotions[0].item.id === original[0].id) {
    return `${winner} took the crown. ${originalWinner} went from #1 to #${demotions[0].to}.`;
  }
  if (changedWinner) return `${originalWinner} had the aux first. ${winner} has it now.`;
  const promoted = promotions[0];
  const demoted = demotions[0];
  if (-demoted.change > promoted.change) {
    return `${winner} kept the crown, but ${drops} slid from #${demoted.from} to #${demoted.to}.`;
  }
  return `${winner} stayed on top. ${promotes} made the biggest climb, from #${promoted.from} to #${promoted.to}.`;
}

function resultSpotlights(original, ideal, regret) {
  const section = document.createElement('section');
  section.className = 'result-spotlights result-reveal';
  const grid = document.createElement('div');
  const final = ideal ?? original;
  const spotlights = new Map();
  function add(item, label, tone) {
    if (!item) return;
    if (!spotlights.has(item.id)) spotlights.set(item.id, { item, labels: [], tone });
    spotlights.get(item.id).labels.push(label);
  }
  const undisputed = regret && original[0].id === final[0].id;
  add(final[0], undisputed ? 'Undisputed Champion' : 'Champion', 'gold');
  for (const [moves, title, tone] of [
    [regret?.promotions ?? [], 'The Comeback King', 'up'],
    [regret?.demotions ?? [], 'Biggest Fumble', 'down'],
  ]) {
    for (const { item } of moves) add(item, moves.length > 1 ? `${title} (tie)` : title, tone);
  }

  const winner = spotlights.get(final[0].id);
  const crown = resultHeadliner(winner.item, winner.labels, regret?.movements.find(move => move.item.id === winner.item.id));
  spotlights.delete(final[0].id);

  for (const { item, labels, tone } of spotlights.values()) {
    const card = document.createElement('article');
    card.className = 'result-spotlight';
    card.dataset.tone = tone;
    const movement = regret?.movements.find(move => move.item.id === item.id);
    const rank = movement ? `#${movement.from} → #${movement.to}` : '#1';
    card.append(rankingArtwork(item), textElement('p', labels.join(' · ')),
      textElement('h3', itemLabel(item)), textElement('strong', rank));
    if (movement?.change) card.append(textElement('span', regretMovement(movement)));
    grid.append(card);
  }
  section.append(textElement('h3', 'Biggest moves'), grid);
  return { crown, moves: spotlights.size ? section : null };
}

function resultOrderList(title, ranking, movements) {
  const column = document.createElement('section');
  const list = document.createElement('ol');
  list.className = 'result-order';
  list.setAttribute('role', 'list');
  ranking.forEach((item, index) => {
    const row = document.createElement('li');
    row.style.setProperty('--row-delay', `${index * 85}ms`);
    const rank = textElement('span', `#${index + 1}`);
    rank.className = 'result-rank';
    const name = textElement('strong', itemLabel(item));
    const move = movements?.get(item.id);
    if (move) {
      const change = textElement('small', regretMovement(move));
      change.className = 'regret-movement';
      change.dataset.direction = move.change > 0 ? 'up' : move.change < 0 ? 'down' : 'same';
      name.append(change);
    }
    row.append(rank, rankingArtwork(item), name);
    list.append(row);
  });
  column.append(textElement('h4', title), list);
  return column;
}

const awardSymbols = ['◆', '♛', '◷', '★', '◈', '♥', '✦', '♬', '◉', '✧'];

function resultAchievements(awards, newAwards) {
  const section = document.createElement('section');
  section.className = 'result-achievements';
  section.append(textElement('h3', 'Trophy cabinet'));
  const grid = document.createElement('div');
  awards.forEach((award, index) => {
    const card = document.createElement('article');
    const unique = Object.keys(blindAwards).indexOf(award);
    const unlocked = newAwards.includes(award);
    card.className = `result-achievement${unlocked ? ' result-reveal result-achievement-new' : ''}`;
    card.style.setProperty('--trophy-hue', String([153, 46, 33, 285, 355, 323, 51, 197, 245, 177][unique]));
    card.style.setProperty('--achievement-delay', `${Math.min(index, 8) * 80}ms`);
    const icon = textElement('span', awardSymbols[unique]);
    icon.setAttribute('aria-hidden', 'true');
    const trophy = document.createElement('div');
    trophy.className = 'result-trophy';
    trophy.append(icon);
    const explanation = document.createElement('details');
    explanation.append(textElement('summary', 'How it was earned'), textElement('p', blindAwards[award]));
    card.append(trophy, textElement('small', unlocked ? 'New unlock' : 'Previously earned'),
      textElement('h4', award), textElement('p', awardQuips[unique]), explanation);
    grid.append(card);
  });
  section.append(grid);
  return section;
}

function presentBlindResults(container, player, game) {
  const turn = game.blindTurns[player.index];
  const original = game.rankings[player.index];
  const ideal = turn.regret?.ideal;
  const regret = turn.regret?.result;
  const scene = document.createElement('div');
  scene.className = 'result-scene';
  scene.dataset.theme = regret ? regretTheme(regret.score) : 'violet';
  const hero = document.createElement('section');
  hero.className = 'result-hero';
  const waveform = document.createElement('div');
  waveform.className = 'result-waveform';
  waveform.setAttribute('aria-hidden', 'true');
  for (const height of [18, 36, 58, 26, 75, 100, 52, 82, 35, 66, 90, 44, 64, 30, 51, 21]) {
    const bar = document.createElement('span');
    bar.style.height = `${height}%`;
    waveform.append(bar);
  }
  const copy = document.createElement('div');
  copy.className = 'result-hero-copy';
  copy.append(textElement('p', `${player.name} · ${game.variant}`),
    textElement('h3', regret?.title ?? originalResultHeadline(game, turn)),
    textElement('p', regret ? reactionForRegret(regret, original, ideal) : rankingReaction(game, original, turn)));
  copy.lastElementChild.className = 'result-reaction';
  if (regret) copy.append(textElement('p', `${regret.changedPositions} of ${original.length} picks moved`));
  const gauge = regret ? createRegretGauge() : null;
  if (gauge) {
    gauge.score(regret.score);
    copy.append(gauge.element);
  }
  const spotlights = resultSpotlights(original, ideal, regret);
  hero.append(copy, spotlights.crown, waveform);
  const orders = document.createElement('section');
  orders.className = 'result-comparison result-reveal';
  const lists = document.createElement('div');
  lists.className = 'result-order-columns';
  if (ideal) lists.classList.add('has-ideal');
  const movement = new Map(regret?.movements.map(move => [move.item.id, move]) ?? []);
  lists.append(resultOrderList('Original ranking', original));
  if (ideal) lists.append(resultOrderList('Ideal ranking', ideal, movement));
  orders.append(textElement('h3', ideal ? 'Ranking comparison' : 'Final ranking'), lists);
  for (const [condition, label] of [
    [game.variant === 'Chaos Mode', `Power-ups used: ${player.powers.join(', ') || 'None'}`],
    [game.variant === 'Against the Clock', `Automatic placements: ${turn.autoPlaced}`],
  ]) {
    if (condition) orders.append(textElement('p', label));
  }
  scene.append(hero);
  if (spotlights.moves) scene.append(spotlights.moves);
  scene.append(orders);
  if (player.awards.length) scene.append(resultAchievements(player.awards, player.newAwards));
  container.replaceChildren(scene);

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    gauge?.paint(regret.score);
    return;
  }
  const skip = gameButton('Skip Animations', () => finish());
  skip.classList.add('result-skip');
  scene.prepend(skip);
  let animation;
  let finished = false;
  function finish() {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(animation);
    scene.classList.remove('result-cinematic');
    gauge?.paint(regret.score);
    if (document.activeElement === skip) {
      const heading = copy.querySelector('h3');
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
    skip.remove();
  }
  scene.classList.add('result-cinematic');
  const start = performance.now();
  const duration = Math.max(2600, 2040 + player.awards.length * 80);
  function animate(now) {
    if (!scene.isConnected || finished) return;
    const elapsed = now - start;
    const fraction = Math.min(1, elapsed / 820);
    if (gauge) gauge.paint(regret.score * (1 - (1 - fraction) ** 3));
    if (elapsed >= duration) finish();
    else animation = requestAnimationFrame(animate);
  }
  animation = requestAnimationFrame(animate);
}
