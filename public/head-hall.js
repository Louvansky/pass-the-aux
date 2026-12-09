'use strict';

function withChampionshipLosers(matches) {
  return matches.map(round => ({ ...round, loser: round.winner
    ? round.winner.id === round.incumbent.id ? round.challenger : round.incumbent : null }));
}

function restoredChampionship(player, variant) {
  const history = withChampionshipLosers(player.matches);
  const summary = summarizeChampionship(history, variant);
  return { history, summary: { ...summary, awards: player.summary.awards ?? summary.awards } };
}

function headRecords(games, playerKey) {
  const pairings = typeof module !== 'undefined' ? require('./head-rivalries').championshipRivalries : championshipRivalries;
  const { headItemLabel: label, championshipTiers: tiers, summarizeChampionship: summarize } = typeof module !== 'undefined'
    ? require('./head-championship') : { headItemLabel, championshipTiers, summarizeChampionship };
  const artists = new Map();
  const genres = new Map();
  let championships = 0;
  let decisions = 0;
  let upset;
  let longest;
  function credit(item) {
    const id = item.artistId ?? item.id;
    if (!artists.has(id)) artists.set(id, { name: item.artist ?? item.title, trophies: 0, titles: 0, plays: 0, losses: 0 });
    return artists.get(id);
  }
  for (const record of games) {
    for (const player of record.players) {
      if (player.key !== playerKey) continue;
      championships++;
      const winner = player.summary.champion;
      if (winner) {
        const artist = credit(winner);
        artist.titles++;
        artist.trophies += summarize(withChampionshipLosers(player.matches), record.variant).championTrophies;
        genres.set(winner.genre, (genres.get(winner.genre) ?? 0) + 1);
      }
      let streak = 0;
      let last;
      for (const { incumbent, challenger, winner } of player.matches) {
        credit(incumbent).plays++;
        if (incumbent.artistId !== challenger.artistId) credit(challenger).plays++;
        if (!winner) {
          streak = 0;
          continue;
        }
        decisions++;
        const loser = winner.id === incumbent.id ? challenger : incumbent;
        if (incumbent.artistId !== challenger.artistId) credit(loser).losses++;
        streak = last === winner.id ? streak + 1 : 1;
        last = winner.id;
        if (!longest || streak > longest.value) longest = { name: label(winner), value: streak };
        const gap = tiers.indexOf(loser.popularity) - tiers.indexOf(winner.popularity);
        if (gap > 0 && (!upset || gap > upset.gap)) upset = { winner, loser, gap };
      }
    }
  }
  const leaders = field => [...artists.values()].filter(artist => artist[field] > 0)
    .sort((a, b) => b[field] - a[field] || a.name.localeCompare(b.name));
  const rivals = [...pairings(games, playerKey).values()].filter(series => series.count >= 3)
    .sort((a, b) => b.count - a.count);
  const best = Math.max(0, ...genres.values());
  const topGenres = [...genres].filter(([, wins]) => wins === best).map(([genre]) => genre);
  const genre = topGenres.length ? [topGenres.join(' & '), best] : null;
  return { championships, decisions, longest, upset, rivals, genre, leaders };
}

function renderHeadRecords(games, playerKey) {
  const stats = headRecords(games, playerKey);
  const panel = document.createElement('section');
  panel.className = 'head-records';
  panel.append(textElement('h4', 'Championship Records'));
  const list = document.createElement('dl');
  list.className = 'head-stat-grid';
  const leader = field => {
    const rows = stats.leaders(field);
    if (!rows.length) return '';
    const top = rows[0][field];
    const tied = rows.filter(row => row[field] === top);
    const names = tied.slice(0, 2).map(row => row.name).join(' & ');
    return `${names}${tied.length > 2 ? ` +${tied.length - 2} tied` : ''} · ${top}`;
  };
  for (const [label, value] of [
    ['Completed championships', stats.championships], ['Matchup decisions', stats.decisions],
    ['Most decorated champion', leader('trophies')], ['Most titles', leader('titles')],
    ['Longest streak', stats.longest && `${stats.longest.name} · ${stats.longest.value}`],
    ['Most matchup appearances', stats.decisions > 1 && leader('plays')],
    ['Most eliminations', stats.decisions > 1 && leader('losses')],
    ['Biggest rivalry', stats.rivals[0] && `${stats.rivals[0].contenders.map(headItemLabel).join(' vs. ')} · ${stats.rivals[0].count}`],
    ['Most successful genre', stats.genre && `${stats.genre[0]} · ${stats.genre[1]} titles`],
    ['Biggest recorded upset', stats.upset && `${headItemLabel(stats.upset.winner)} over ${headItemLabel(stats.upset.loser)} · ${stats.upset.gap} tiers`],
  ]) {
    if (value === '' || value == null || value === false) continue;
    const card = document.createElement('div');
    card.className = 'head-stat';
    card.append(textElement('dt', label), textElement('dd', value));
    list.append(card);
  }
  panel.append(list);
  if (stats.rivals.length) {
    const rivalries = document.createElement('details');
    rivalries.append(textElement('summary', 'Established personal rivalries'));
    for (const series of stats.rivals) rivalries.append(rivalryCard(series, ...series.contenders));
    panel.append(rivalries);
  }
  return panel;
}

function renderChampionshipHall(gallery, games) {
  const entries = games.flatMap(record => record.players.map(player => ({ record, player })));
  const displayName = player => {
    try {
      const occurrence = JSON.parse(player.key)[1];
      return occurrence > 1 ? `${player.name} (${occurrence})` : player.name;
    } catch {
      return player.name;
    }
  };
  const data = ({ record, player }) => {
    const competitors = player.matches.flatMap(round => [round.incumbent, round.challenger]);
    return {
      Player: [displayName(player)], Variation: [record.variant],
      Genre: [...new Set(competitors.map(item => item.genre))],
      Artist: [...new Set(competitors.map(item => item.artist ?? item.title))],
    };
  };
  const output = document.createElement('div');
  const filters = document.createElement('div');
  filters.className = 'head-hall-filters';
  const dimensions = ['Player', 'Genre', 'Artist', 'Variation'];
  function show() {
    const active = [...filters.querySelectorAll('select')].map(select => select.value);
    const rows = entries.filter(entry => dimensions.every((dimension, index) =>
      !active[index] || data(entry)[dimension].includes(active[index])));
    output.replaceChildren(...rows.map(({ record, player }) => {
      const group = document.createElement('details');
      const champion = player.summary.champion;
      const date = record.completedAt ? new Date(record.completedAt) : null;
      const dateLabel = date && Number.isFinite(date.getTime()) ? date.toLocaleDateString() : 'Date unavailable';
      const preview = document.createElement('summary');
      const card = document.createElement('span');
      card.className = 'head-hall-card';
      const copy = document.createElement('span');
      copy.append(textElement('strong', champion ? headItemLabel(champion) : 'No champion'),
        textElement('small', `${displayName(player)} · ${dateLabel} · ${record.variant}`),
        textElement('small', `${record.challenge} · ${player.summary.wins} wins · Streak ${player.summary.longest}`));
      if (player.revenge) copy.append(textElement('small', `Rematch winner · ${headItemLabel(player.revenge.winner)}`));
      if (champion) card.append(rankingArtwork(champion));
      card.append(copy);
      preview.append(card);
      group.append(preview);
      // Load the full recap, timeline and canvas only when a user opens this entry.
      group.addEventListener('toggle', () => {
        if (!group.open || group.dataset.ready) return;
        group.dataset.ready = 'true';
        const { history, summary } = restoredChampionship(player, record.variant);
        const meta = textElement('p', `${dateLabel} · ${champion ? headItemLabel(champion) : 'No champion'} · ${summary.wins} wins · Best streak ${summary.longest}`);
        group.append(meta, championshipResult(history, summary, player.name, []));
        if (player.revenge) group.append(textElement('p',
          `Revenge Round · ${headItemLabel(player.revenge.winner)} won the rematch.`));
        const status = textElement('p', '');
        status.setAttribute('role', 'status');
        if (summary.champion) group.append(championshipShare({ headVariant: record.variant, challenge: record.challenge },
          summary, player.name, status), status);
      });
      group.className = 'head-hall-entry';
      return group;
    }));
    if (!rows.length) output.append(textElement('p', 'No championships match these filters.'));
  }
  for (const dimension of dimensions) {
    const choices = [...new Set(entries.flatMap(entry => data(entry)[dimension]))].filter(Boolean).sort();
    const field = profileSelect(dimension, [['', `All ${dimension.toLowerCase()}s`], ...choices.map(choice => [choice, choice])], '', show);
    field.querySelector('select').setAttribute('aria-label', dimension);
    filters.append(field);
  }
  gallery.replaceChildren(filters, output);
  show();
}

if (typeof module !== 'undefined') module.exports = { headRecords };
