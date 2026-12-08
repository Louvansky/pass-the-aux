'use strict';

function regretTitle(score) {
  if (score === 0) return 'No Regrets';
  if (score <= 25) return 'Minor Adjustments';
  if (score <= 50) return 'Questionable Decisions';
  if (score <= 75) return 'You Sold the Aux';
  return 'Generational Fumble';
}

function calculateRankingRegret(original, ideal) {
  if (original.length !== ideal.length) throw new Error('Rankings must contain the same selections.');
  const positions = new Map(ideal.map((item, index) => [item.id, index + 1]));
  if (positions.size !== original.length || new Set(original.map(item => item.id)).size !== original.length ||
      original.some(item => !positions.has(item.id))) {
    throw new Error('Rankings must contain the same selections exactly once.');
  }

  const movements = original.map((item, index) => {
    const from = index + 1;
    const to = positions.get(item.id);
    return { item, from, to, change: from - to };
  });
  const changed = movements.filter(move => move.change !== 0);
  const distance = changed.reduce((sum, move) => sum + Math.abs(move.change), 0);
  const maximum = Math.floor(original.length ** 2 / 2);
  const score = maximum ? Math.round(100 * distance / maximum) : 0;
  const largest = Math.max(0, ...changed.map(move => Math.abs(move.change)));
  const promotion = Math.max(0, ...changed.map(move => move.change));
  const demotion = Math.min(0, ...changed.map(move => move.change));
  return {
    score, title: regretTitle(score), distance, maximum, movements,
    changedPositions: changed.length,
    biggest: changed.filter(move => Math.abs(move.change) === largest),
    promotions: changed.filter(move => move.change === promotion),
    demotions: changed.filter(move => move.change === demotion),
  };
}

function regretMovement(move) {
  if (!move.change) return 'No change';
  const amount = Math.abs(move.change);
  return `${move.change > 0 ? '↑ Up' : '↓ Down'} ${amount} ${amount === 1 ? 'spot' : 'spots'}`;
}

function regretHighlights(result) {
  return [
    ['Biggest ranking regret', result.biggest], ['Biggest promotion', result.promotions], ['Biggest demotion', result.demotions],
  ].map(([heading, moves]) => [heading, moves.map(move =>
    `${itemLabel(move.item)} · #${move.from} → #${move.to}`).join(', ') || 'None']);
}

function regretHighlightElements(highlights) {
  return highlights.flatMap(([heading, detail]) => [textElement('dt', heading), textElement('dd', detail)]);
}

function showRankingRegret() {
  document.body.classList.add('blind-results-mode');
  const player = game.player;
  const original = Object.freeze([...game.rankings[player]]);
  game.rankings[player] = original;
  const introduction = textElement('p', 'Keep your locked order, or build the order you would choose after seeing every pick.');
  const prompt = document.createElement('section');
  prompt.className = 'regret-prompt';
  const copy = document.createElement('div');
  copy.className = 'regret-prompt-copy';
  copy.append(textElement('p', game.challenge), textElement('h3', 'You standing on this ranking?'), introduction);
  const keep = gameButton('I Stand On It — Keep My Ranking', () => {
    if (keep.isConnected) finishTurn();
  });
  const fix = gameButton('I Sold Badly — Fix My Ranking', () => {
    if (fix.isConnected) editRankingRegret(player, original);
  });
  fix.classList.add('regret-prompt-cta');
  keep.classList.add('regret-prompt-keep');
  const actions = document.createElement('div');
  actions.className = 'blind-actions';
  actions.append(fix, keep);
  copy.append(actions);
  prompt.append(copy, resultHeadliner(original[0], ['Your blind #1']));
  showGameContent(`Ranking Regret · ${game.names[player]}`, prompt);
}

function editRankingRegret(player, original, complete) {
  const ideal = [...(game.blindTurns[player].regret?.ideal ?? original)];
  let dragged;
  const columns = document.createElement('div');
  columns.className = 'regret-columns regret-editor';
  const originalPanel = document.createElement('section');
  const originalList = document.createElement('ol');
  originalList.className = 'rank-cards';
  originalList.setAttribute('role', 'list');
  for (const item of original) {
    const row = document.createElement('li');
    row.append(rankingArtwork(item), textElement('strong', itemLabel(item)));
    originalList.append(row);
  }
  originalPanel.append(textElement('h3', 'Original locked ranking'), originalList);

  const idealPanel = document.createElement('section');
  const idealList = document.createElement('ol');
  idealList.className = 'rank-cards regret-editable';
  idealList.setAttribute('role', 'list');
  idealPanel.append(textElement('h3', 'Ideal ranking'), idealList);
  columns.append(originalPanel, idealPanel);

  const metrics = document.createElement('section');
  metrics.className = 'regret-metrics regret-edit-hero';
  metrics.setAttribute('aria-live', 'polite');
  const title = textElement('h3', '');
  const gauge = createRegretGauge();
  const positions = textElement('p', '');
  const highlights = document.createElement('dl');
  const copy = document.createElement('div');
  copy.append(title, positions, highlights);
  metrics.append(gauge.element, copy);
  const rows = new Map();

  function moveItem(id, to, focus) {
    const from = ideal.findIndex(item => item.id === id);
    if (!idealList.isConnected || from < 0 || to < 0 || to >= ideal.length || from === to) return;
    const rectangles = matchMedia('(prefers-reduced-motion: reduce)').matches
      ? null : new Map([...rows].map(([key, { row }]) => [key, row.getBoundingClientRect()]));
    if (rectangles) rows.forEach(({ row }) => row.getAnimations().forEach(animation => animation.cancel()));
    const [moved] = ideal.splice(from, 1);
    ideal.splice(to, 0, moved);
    update();
    if (rectangles) {
      for (const [key, { row }] of rows) {
        const offset = rectangles.get(key).top - row.getBoundingClientRect().top;
        if (offset) row.animate([{ transform: `translateY(${offset}px)` }, { transform: 'translateY(0)' }],
          { duration: 180, easing: 'ease-out' });
      }
    }
    if (focus) {
      const { up, down } = rows.get(id);
      (focus.disabled ? (up.disabled ? down : up) : focus).focus({ preventScroll: true });
    }
  }

  for (const item of original) {
    const row = document.createElement('li');
    row.draggable = true;
    const label = textElement('strong', itemLabel(item));
    const movement = textElement('small', '');
    movement.className = 'regret-movement';
    label.append(movement);
    const buttons = document.createElement('div');
    buttons.className = 'regret-move-buttons';
    const up = gameButton('↑', () => moveItem(item.id, ideal.indexOf(item) - 1, up));
    const down = gameButton('↓', () => moveItem(item.id, ideal.indexOf(item) + 1, down));
    up.setAttribute('aria-label', `Move ${itemLabel(item)} up`);
    down.setAttribute('aria-label', `Move ${itemLabel(item)} down`);
    buttons.append(up, down);
    row.append(rankingArtwork(item), label, buttons);
    row.addEventListener('dragstart', event => {
      dragged = item.id;
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', item.id);
    });
    row.addEventListener('dragover', event => {
      if (!dragged || dragged === item.id) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      row.classList.add('regret-drop-target');
    });
    row.addEventListener('dragleave', () => row.classList.remove('regret-drop-target'));
    row.addEventListener('drop', event => {
      if (!dragged) return;
      event.preventDefault();
      row.classList.remove('regret-drop-target');
      const id = dragged;
      dragged = undefined;
      moveItem(id, ideal.indexOf(item));
    });
    row.addEventListener('dragend', () => {
      dragged = undefined;
      idealList.querySelector('.regret-drop-target')?.classList.remove('regret-drop-target');
    });
    rows.set(item.id, { row, movement, up, down });
  }

  function update() {
    const result = calculateRankingRegret(original, ideal);
    const movements = new Map(result.movements.map(move => [move.item.id, move]));
    ideal.forEach((item, index) => {
      const { row, movement, up, down } = rows.get(item.id);
      const move = movements.get(item.id);
      movement.textContent = regretMovement(move);
      movement.dataset.direction = move.change > 0 ? 'up' : move.change < 0 ? 'down' : 'same';
      up.disabled = index === 0;
      down.disabled = index === ideal.length - 1;
      idealList.append(row);
    });
    title.textContent = `${result.score}% · ${result.title}`;
    metrics.dataset.theme = regretTheme(result.score);
    gauge.score(result.score);
    gauge.paint(result.score);
    positions.textContent = `${result.changedPositions} of ${original.length} positions changed`;
    highlights.replaceChildren(...regretHighlightElements(regretHighlights(result)));
  }

  const actions = document.createElement('div');
  actions.className = 'blind-actions';
  const save = gameButton('Save Ideal Ranking', () => {
    if (!save.isConnected || (!complete && game.player !== player)) return;
    game.blindTurns[player].regret = { ideal: Object.freeze([...ideal]), result: calculateRankingRegret(original, ideal) };
    (complete ?? finishTurn)();
  });
  const keep = gameButton(complete ? 'Back to Results' : 'Keep My Ranking', () => {
    if (keep.isConnected) (complete ?? finishTurn)();
  });
  actions.append(save, keep);
  update();
  showGameContent(`Ranking Regret · ${game.names[player]}`,
    textElement('p', 'Drag a pick to a different rank or use its up and down buttons.'), metrics, columns, actions);
}

if (typeof module !== 'undefined') module.exports = { calculateRankingRegret, regretTitle };
