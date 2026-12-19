'use strict';

const championshipStorage = 'pass-the-aux.championships.v1';

function readChampionships() {
  try {
    const saved = JSON.parse(localStorage.getItem(championshipStorage) ?? '{}');
    return { games: Array.isArray(saved.games) ? saved.games.filter(row => typeof row?.id === 'string' &&
      typeof row.challenge === 'string' && Array.isArray(row.players) && row.players.length &&
      row.players.every(player => typeof player?.name === 'string' && typeof player.key === 'string' &&
        player.summary && Array.isArray(player.matches) && player.matches.every(round => round?.incumbent && round.challenger))) : [],
      trophies: saved.trophies && typeof saved.trophies === 'object' ? saved.trophies : {} };
  } catch {
    return { games: [], trophies: {} };
  }
}

function championshipCredit(item) {
  return { id: item.id, artistId: item.artistId, artist: item.artist, title: item.title,
    genre: item.drawGenre ?? item.genre, popularity: item.popularity, year: item.year,
    artwork: rankingArtworkSource(item) || undefined };
}

function saveChampionship(game, results) {
  const saved = readChampionships();
  if (game.championshipRecord) return game.championshipRecord;
  const id = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
  const players = game.names.map((name, index) => {
    const key = championshipPlayerKey(game.names, index);
    const result = results[index];
    const earned = Array.isArray(saved.trophies[key]) ? saved.trophies[key] : [];
    const count = saved.games.filter(record => record.players.some(player => player.key === key &&
      player.matches.some(match => match.winner))).length;
    const awards = result.decided && count >= 9 && !earned.includes('Hall of Famer') ? [...result.awards, 'Hall of Famer'] : result.awards;
    const unlocked = awards.filter(award => !earned.includes(award));
    saved.trophies[key] = [...new Set([...earned, ...awards])];
    return { name, key, unlocked, summary: {
      title: result.title, losses: result.losses, titleDefenses: result.titleDefenses, titleChanges: result.titleChanges,
      champion: result.champion ? championshipCredit(result.champion) : null, wins: result.wins,
      longest: result.longest, awards, headline: result.headline,
    }, matches: game.histories[index].map(round => ({
      incumbent: championshipCredit(round.incumbent), challenger: championshipCredit(round.challenger),
      winner: round.winner ? championshipCredit(round.winner) : null,
      question: round.question, decisionMs: round.decisionMs, rivalry: round.rivalry || undefined,
    })) };
  });
  const record = { id, completedAt: new Date().toISOString(), variant: game.headVariant, challenge: game.challenge, players };
  game.championshipRecord = record;
  if (!saved.games.some(row => row.id === id)) saved.games.unshift(record);
  try {
    localStorage.setItem(championshipStorage, JSON.stringify({ ...saved, games: saved.games.slice(0, 60) }));
    renderChampionshipHistory();
    game.championshipSaved = true;
  } catch {
    game.championshipSaved = false;
  }
  return record;
}

function renderChampionshipHistory() {
  const gallery = document.querySelector('#championship-history');
  const profile = document.querySelector('#championship-profile');
  const { games, trophies } = readChampionships();
  if (!games.length) return;
  const listeners = new Map();
  renderChampionshipHall(gallery, games);
  for (const record of games) {
    for (const player of record.players) {
      const { name, key, summary, matches } = player;
      const listener = listeners.get(key) ?? { name, games: 0, longest: 0, titles: 0,
        acts: new Map(), genres: new Map(), popularity: new Map() };
      listeners.set(key, listener);
      listener.games++;
      listener.titles += Number(Boolean(summary.champion));
      listener.longest = Math.max(listener.longest, summary.longest);
      for (const { incumbent, challenger, winner } of matches) {
        if (!winner) continue;
        for (const [map, key] of [[listener.genres, winner.genre], [listener.popularity, winner.popularity]]) {
          map.set(key, (map.get(key) ?? 0) + 1);
        }
        if (incumbent.artistId === challenger.artistId) continue;
        for (const item of [incumbent, challenger]) {
          const act = listener.acts.get(item.artistId) ?? { name: item.artist, wins: 0, played: 0 };
          act.played++;
          act.wins += Number(item.id === winner.id);
          listener.acts.set(item.artistId, act);
        }
      }
    }
  }
  const selectPanel = document.createElement('div');
  function showListener(id) {
    const listener = listeners.get(id);
    const sorted = map => [...map].sort((a, b) => b[1] - a[1]).map(([name, total]) => `${name} (${total})`).slice(0, 5).join(', ');
    const favorites = [...listener.acts.values()].filter(act => act.wins > 0)
      .sort((a, b) => b.wins - a.wins).slice(0, 8);
    const list = document.createElement('ul');
    for (const { name, wins, played } of favorites) {
      list.append(textElement('li', `${name} · ${wins} of ${played} decisions won${played >= 3 ? ` (${Math.round(100 * wins / played)}%)` : ''}`));
    }
    selectPanel.replaceChildren(
      textElement('p', `${listener.games} completed · ${listener.titles} champions crowned · Longest streak ${listener.longest}`),
      textElement('p', `Most selected genres · ${sorted(listener.genres) || 'No decided matchups'}`),
      textElement('p', `Popularity preferences · ${sorted(listener.popularity) || 'No decided matchups'}`),
      textElement('h4', 'Favorite artists by wins'), favorites.length ? list : textElement('p', 'Choose between different artists to build this list.'),
      textElement('p', `Trophies · ${Array.isArray(trophies[id]) && trophies[id].join(', ') || 'None yet'}`),
      renderHeadRecords(games, id),
    );
  }
  const options = [...listeners].map(([id, listener]) => {
    const occurrence = JSON.parse(id)[1];
    return [id, occurrence > 1 ? `${listener.name} (${occurrence})` : listener.name];
  });
  profile.replaceChildren(profileSelect('Championship listener', options, options[0][0], showListener), selectPanel);
  showListener(options[0][0]);
}

function renderHeadResults(game, selected = 0) {
  const outcomes = game.histories.map(history => summarizeChampionship(history, game.headVariant));
  const record = saveChampionship(game, outcomes);
  const main = document.createElement('div');
  const stage = document.createElement('div');
  const status = textElement('p', game.championshipSaved ? 'Championship saved on this device.' : 'This device could not save this championship.');
  status.setAttribute('role', 'status');
  main.append(textElement('p', `${game.session?.label ?? game.headVariant} · ${game.challenge}`));
  let viewed = 0;
  function show(index) {
    viewed = index;
    const result = { ...outcomes[index], awards: record.players[index].summary.awards };
    stage.replaceChildren(championshipResult(game.histories[index], result, game.names[index], record.players[index].unlocked, readChampionships().trophies[record.players[index].key] ?? []));
    if (record.players[index].postgameUnsaved) stage.append(textElement('p', 'Postgame choices are available for this session only.'));
    if (result.champion) {
      stage.append(headSessionDebrief(game, record, index, result, status));
      stage.append(championshipReflection(game, record, index, result, () => renderHeadResults(game, viewed)));
      stage.append(championshipShare(game, result, game.names[index], status));
    }
  }
  if (game.names.length > 1) {
    main.append(profileSelect('Player recap', game.names.map((name, i) => [String(i), name]), String(selected), index => show(Number(index))));
  }
  main.append(stage);
  show(selected);
  if (game.names.length > 1) {
    const comparison = document.createElement('section');
    const list = document.createElement('ul');
    outcomes.forEach((result, i) => list.append(textElement('li', `${game.names[i]} · ${result.champion?.title ?? 'No champion'} · Longest streak ${result.longest}`)));
    const details = document.createElement('div');
    details.setAttribute('aria-live', 'polite');
    const pairs = game.names.flatMap((name, a) => game.names.slice(a + 1).map((other, offset) =>
      [`${a}:${a + offset + 1}`, `${name} and ${other}`]));
    const compare = value => {
      const [a, b] = value.split(':').map(Number);
      const debates = headDebate(game.histories[a], game.histories[b]);
      const shared = debates.filter(round => round.agreed);
      const splits = debates.filter(round => !round.agreed);
      details.replaceChildren(textElement('p', debates.length
        ? `${shared.length} of ${debates.length} shared matchups went the same way.${debates.length >= 2 ? ` ${Math.round(100 * shared.length / debates.length)}% agreement.` : ''}`
        : 'These runs took different paths and had no pair both players decided.'),
        ...splits.map(({ first, second }) => textElement('p',
          `Split decision · ${game.names[a]} picked ${headItemLabel(first.winner)} · ${game.names[b]} picked ${headItemLabel(second.winner)}`)),
        ...shared.map(({ first }) => textElement('p',
          `Both picked ${headItemLabel(first.winner)} over ${headItemLabel(first.incumbent.id === first.winner.id ? first.challenger : first.incumbent)}`)));
      const cards = document.createElement('div');
      cards.className = 'blind-results compatibility-rankings';
      for (const index of [a, b]) {
        const column = document.createElement('div');
        const rounds = document.createElement('ol');
        for (const round of game.histories[index]) {
          rounds.append(textElement('li', round.winner
            ? `${headItemLabel(round.winner)} over ${headItemLabel(round.loser)}`
            : `${headItemLabel(round.incumbent)} vs. ${headItemLabel(round.challenger)} · skipped`));
        }
        column.append(textElement('h4', game.names[index]), rounds);
        cards.append(column);
      }
      details.append(cards);
    };
    comparison.className = 'head-breakdown-compare';
    const unanimous = [];
    const splits = new Map();
    const opener = game.histories[0].filter(round => round.winner);
    for (const first of opener) {
      const group = game.histories.slice(1).map(history => headDebate([first], history)[0]?.second);
      if (group.every(round => round?.winner.id === first.winner.id)) unanimous.push(first);
    }
    for (let a = 0; a < game.names.length; a++) {
      for (const history of game.histories.slice(a + 1)) {
        for (const { first, agreed } of headDebate(game.histories[a], history)) {
          if (agreed) continue;
          for (const item of [first.incumbent, first.challenger]) {
            const record = splits.get(item.id) ?? { item, count: 0 };
            record.count++;
            splits.set(item.id, record);
          }
        }
      }
    }
    const top = Math.max(0, ...[...splits.values()].map(entry => entry.count));
    const divisive = [...splits.values()].filter(entry => entry.count === top).slice(0, 3);
    comparison.append(textElement('h3', 'Shared-device comparison'), list,
      ...(unanimous.length ? [textElement('p', `Unanimous picks · ${[...new Set(unanimous.map(round => headItemLabel(round.winner)))].slice(0, 4).join(', ')}`)] : []),
      ...(divisive.length ? [textElement('p', `Most debated · ${divisive.map(entry => headItemLabel(entry.item)).join(', ')}`)] : []),
      profileSelect('Compare players', pairs, '0:1', compare), details);
    compare('0:1');
    main.append(comparison);
  }
  const actions = gameEndActions(undefined, 'Run It Back');
  const link = textElement('a', 'View Championship Profile');
  link.href = '#profile';
  link.addEventListener('click', returnHome);
  actions.append(link);
  showGameContent('Head-to-Head Championship', main, actions, status);
}
