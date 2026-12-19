'use strict';

function headDebate(left, right) {
  const key = round => JSON.stringify([round.incumbent.id, round.challenger.id].sort());
  const decisions = new Map(right.filter(round => round.winner).map(round => [key(round), round]));
  return left.flatMap(first => {
    const second = decisions.get(key(first));
    return first.winner && second ? [{ first, second, agreed: first.winner.id === second.winner.id }] : [];
  });
}

function headSessionVerdict(history, champion, label, fixed = false) {
  const decided = history.filter(round => round.winner);
  if (!champion || !decided.length) return 'No matchup was decided.';
  if (fixed) {
    const wins = decided.filter(round => round.winner.id === champion.id);
    const last = wins.at(-1);
    return last ? `${label(champion)} led your card with ${wins.length} wins. ${label(last.loser)} has an argument for the rematch.` : 'No winner in the standings.';
  }
  const closer = decided.at(-1);
  if (closer.winner.id === closer.challenger.id && decided.length > 1) {
    const run = decided.slice(0, -1).reverse().findIndex(round => round.winner.id !== closer.loser.id);
    const wins = run === -1 ? decided.length - 1 : run;
    if (wins >= 2) return `${label(champion)} waited until your last decision to end ${label(closer.loser)}’s ${wins}-win run.`;
  }
  if (decided.length >= 2 && decided.every(round => round.winner.id === champion.id)) {
    return `${label(champion)} won every matchup you decided. Nobody got another turn with the crown.`;
  }
  return `${label(champion)} clinched your title over ${label(closer.loser)}. Would you still make that call with both catalogs in front of you?`;
}

function headSessionDebrief(game, record, index, result, status) {
  const section = document.createElement('section');
  section.className = 'head-spotlight';
  const history = game.histories[index];
  const decided = history.filter(round => round.winner);
  const verdict = headSessionVerdict(history, result.champion, headItemLabel, result.fixed);
  const chosen = record.players[index];
  section.append(textElement('h3', 'The aux verdict'), textElement('p', verdict));
  const compare = decided.flatMap(round => {
    const winner = game.session?.ranks?.get(round.winner.id);
    const loser = game.session?.ranks?.get(round.loser.id);
    return winner && loser && winner > loser ? [{ round, winner, loser }] : [];
  }).sort((a, b) => (b.winner - b.loser) - (a.winner - a.loser)).slice(0, 3);
  const championRank = game.session?.ranks?.get(result.champion.id);
  if (compare.length || championRank) {
    section.append(textElement('h4', 'Your picks vs. your imported chart'));
    if (championRank) section.append(textElement('p', `Your champion, ${headItemLabel(result.champion)}, was #${championRank} in the imported chart.`));
    compare.forEach(({ round, winner, loser }) => section.append(textElement('p',
      `You picked ${headItemLabel(round.winner)} (imported #${winner}) over ${headItemLabel(round.loser)} (imported #${loser}).`)));
  }
  if (!decided.length) return section;
  const defense = document.createElement('details');
  defense.append(textElement('summary', 'Defend one matchup'));
  const options = decided.map(round => [round.loser.id, `${headItemLabel(round.winner)} over ${headItemLabel(round.loser)}`]);
  let pick = chosen.defense?.id ?? options.at(-1)[0];
  const reason = document.createElement('textarea');
  reason.maxLength = 160;
  reason.value = chosen.defense?.reason ?? '';
  const field = textElement('label', 'Your case');
  field.append(reason);
  const message = textElement('p', '');
  message.setAttribute('role', 'status');
  defense.append(profileSelect('Decision to defend', options, pick, id => { pick = id; }), field,
    gameButton('Save my defense', () => {
      const value = reason.value.trim();
      if (!value) {
        message.textContent = 'Add a reason for this matchup.';
        return;
      }
      const update = { defense: { id: pick, label: options.find(([id]) => id === pick)[1], reason: value } };
      message.textContent = persistChampionshipPlayer(record, index, update) ? 'Defense saved.' : 'Defense saved for this session.';
    }), message);
  section.append(defense, gameButton('Copy Championship Recap', () => {
    const saved = chosen.defense;
    const lines = [game.challenge, game.names[index], verdict,
      ...decided.map(round => `${headItemLabel(round.winner)} over ${headItemLabel(round.loser)}${game.headPrompts ? ` · ${round.question}` : ''}`)];
    if (saved) lines.push(`My defense for ${saved.label}: ${saved.reason}`);
    copyBlindText(lines.join('\n'), status);
  }));
  return section;
}

if (typeof module !== 'undefined') module.exports = { headDebate, headSessionVerdict };
