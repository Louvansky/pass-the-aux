'use strict';

function championshipPlayerKey(names, index) {
  const nickname = names[index].trim().toLowerCase();
  return JSON.stringify([nickname, names.slice(0, index + 1)
    .filter(name => name.trim().toLowerCase() === nickname).length]);
}

function rivalryKey(left, right) {
  return JSON.stringify([left.id, right.id].sort());
}

function championshipRivalries(games, playerKey) {
  const rivalries = new Map();
  for (const record of [...games].reverse()) {
    for (const player of record.players.filter(player => player.key === playerKey)) {
      for (const round of player.matches) {
        if (!round.winner) continue;
        const key = rivalryKey(round.incumbent, round.challenger);
        const line = rivalries.get(key) ?? {
          contenders: [round.incumbent, round.challenger], wins: new Map(), count: 0, streak: 0,
        };
        line.count++;
        line.wins.set(round.winner.id, (line.wins.get(round.winner.id) ?? 0) + 1);
        line.streak = line.latest?.id === round.winner.id ? line.streak + 1 : 1;
        line.latest = round.winner;
        line.challenge = record.challenge;
        rivalries.set(key, line);
      }
    }
  }
  return rivalries;
}

function rivalryCard(series, left, right) {
  const panel = document.createElement('section');
  panel.className = 'head-spotlight head-rivalry';
  const first = series.wins.get(left.id) ?? 0;
  const second = series.wins.get(right.id) ?? 0;
  const leftShare = Math.round(100 * first / series.count);
  const rightShare = 100 - leftShare;
  const bar = document.createElement('progress');
  bar.max = series.count;
  bar.value = first;
  bar.setAttribute('aria-label', `${headItemLabel(left)} wins in this rivalry`);
  panel.append(textElement('h3', 'Personal Rivalry'),
    headDuel(left, right, null, null, null, [`${first} wins · ${leftShare}%`, `${second} wins · ${rightShare}%`]),
    bar, textElement('p', `${series.count} decided encounters · ${headItemLabel(series.latest)} won the last ${series.streak}.`),
    textElement('p', `Last challenge · ${series.challenge}`));
  return panel;
}

function createDecisionClock(now, visible) {
  let elapsed = 0;
  let since = null;
  function setActive(active) {
    if (active && since === null) since = now();
    if (!active && since !== null) {
      elapsed += now() - since;
      since = null;
    }
  }
  setActive(visible);
  return {
    setActive,
    finish() {
      setActive(false);
      return Math.round(elapsed);
    },
  };
}

if (typeof module !== 'undefined') module.exports = { championshipPlayerKey, rivalryKey, championshipRivalries, createDecisionClock };
