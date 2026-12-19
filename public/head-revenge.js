'use strict';

function persistChampionshipPlayer(record, index, update) {
  const saved = readChampionships();
  const target = saved.games.find(entry => entry.id === record.id);
  // The match and champion summary are immutable. Postgame additions live beside them.
  const player = record.players[index];
  if (update.revenge) {
    const awards = ['Unfinished Business', ...(!update.revenge.championSurvived ? ['Revenge Tour'] : [])];
    const earned = Array.isArray(saved.trophies[player.key]) ? saved.trophies[player.key] : [];
    update.summary = { ...player.summary, awards: [...new Set([...player.summary.awards, ...awards])] };
    update.unlocked = [...new Set([...player.unlocked, ...awards.filter(award => !earned.includes(award))])];
    saved.trophies[player.key] = [...new Set([...earned, ...awards])];
  }
  if (target) {
    Object.assign(target.players[index], update);
    try {
      localStorage.setItem(championshipStorage, JSON.stringify(saved));
      Object.assign(player, update, { postgameUnsaved: false });
      renderChampionshipHistory();
      return true;
    } catch {
      // Preserve the session's postgame decision even if storage becomes unavailable.
    }
  }
  Object.assign(player, update, { postgameUnsaved: true });
  return false;
}

function revengeHeadline(revenge) {
  return revenge.championSurvived ? 'THE KING SURVIVES' : 'REVENGE COMPLETE';
}

function championshipReflection(game, record, index, result, recap) {
  const section = document.createElement('section');
  section.className = 'head-spotlight head-reflection';
  section.append(textElement('h3', 'Championship Regret'));
  const player = record.players[index];
  const feedback = textElement('p', '');
  feedback.setAttribute('role', 'status');
  const history = game.histories[index];
  const eliminated = history.filter(round => round.loser && (!result.fixed || round.loser.id !== result.champion.id));
  if (!eliminated.length) return section;
  if (player.revenge) {
    if (player.reflection?.stands != null) section.append(textElement('p', player.reflection.stands
      ? 'Reflection · I stood by my champion.' : 'Reflection · I reconsidered my champion.'));
    section.append(textElement('h4', revengeHeadline(player.revenge)),
      textElement('p', `${headItemLabel(player.revenge.winner)} won the rematch against ${player.revenge.championSurvived ? headItemLabel(player.revenge.challenger) : headItemLabel(result.champion)}. ${headItemLabel(result.champion)} keeps the original title.`));
    return section;
  }
  let pick = eliminated.find(round => round.loser.id === player.reflection?.opponentId);
  let stands = player.reflection?.stands ?? null;
  const question = document.createElement('fieldset');
  question.append(textElement('legend', 'Do you stand by your champion?'));
  for (const [value, label] of [[true, 'I stand by my champion'], [false, 'I’d reconsider']]) {
    const choice = gameButton(label, () => {
      stands = value;
      saveReflection();
    });
    choice.dataset.stands = String(value);
    question.append(choice);
  }
  const panel = document.createElement('div');
  const select = profileSelect(result.fixed ? 'Which opponent deserves another matchup?' : 'Which elimination do you regret most?', [
    ['', 'Choose an elimination'], ...eliminated.map(round => [round.loser.id,
      `${headItemLabel(round.loser)} · lost to ${headItemLabel(round.winner)}`]),
  ], pick?.loser.id ?? '', id => {
    pick = eliminated.find(round => round.loser.id === id);
    saveReflection();
  });
  const rematch = gameButton('Start Revenge Round', () => {
    if (pick && !player.revenge) renderRevengeRound(game, record, index, result.champion, pick.loser, recap);
  });
  function present() {
    for (const button of question.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(String(stands) === button.dataset.stands));
    }
    rematch.disabled = !pick;
    feedback.textContent = pick ? `${headItemLabel(pick.loser)} lost to ${headItemLabel(pick.winner)}. Now there’s a shot at a rematch.`
      : stands === true ? `${headItemLabel(result.champion)} still has your vote.`
        : stands === false ? 'Choose the elimination you would give a second look.' : 'Optional · Bring one eliminated contender back for a rematch.';
  }
  function saveReflection() {
    const saved = persistChampionshipPlayer(record, index, { reflection: { stands, opponentId: pick?.loser.id ?? null } });
    present();
    if (!saved) feedback.append(' Saved for this session only.');
  }
  panel.append(textElement('p', 'Who deserved another chance? Pick one contender for a rematch.'), select, rematch);
  section.append(question, panel, feedback);
  present();
  return section;
}

function renderRevengeRound(game, record, index, champion, challenger, recap) {
  const arena = document.createElement('section');
  arena.className = 'head-arena head-finale';
  const title = textElement('p', 'REVENGE ROUND');
  title.className = 'head-finale-title';
  const board = document.createElement('div');
  board.className = 'head-versus';
  const listening = headListeningDock(game.content, { listening: new Map() });
  for (const [item, label, side] of [
    [champion, 'Original champion', 'champion'], [challenger, 'Returning contender', 'challenger'],
  ]) {
    if (side === 'challenger') {
      const vs = textElement('span', 'VS');
      vs.className = 'head-vs';
      board.append(vs);
    }
    const card = document.createElement('article');
    card.className = `head-competitor head-${side}`;
    const choose = gameButton(`Choose ${item.title}`, () => {
      if (!board.isConnected || record.players[index].revenge) return;
      persistChampionshipPlayer(record, index, { revenge: {
        challenger: championshipCredit(challenger), winner: championshipCredit(item),
        championSurvived: item.id === champion.id,
      } });
      recap();
    });
    card.append(textElement('p', label), rankingArtwork(item), textElement('h3', headItemLabel(item)), choose, listening.button(item));
    board.append(card);
  }
  arena.append(title, textElement('p', `${headItemLabel(challenger)} returns for one last shot. The original title is already on the record.`),
    board, listening.dock, gameButton('Back to Results', recap));
  showGameContent(`Revenge Round · ${record.players[index].name}`, arena);
}
