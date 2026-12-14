'use strict';

const format = value => value.toLocaleString('en-US');
const major = new Set(['Global Superstar', 'Major Mainstream']);
const specialist = new Set(['Dedicated Fanbase', 'Established Genre Star', 'Regional or Niche Recognition',
  'Emerging Artist', 'Underground or Independent Discovery']);

function discover(entries, recognize, canonical) {
  const groups = new Map();
  for (const entry of entries) {
    const scope = entry.row.recap ?? '';
    if (!groups.has(scope)) groups.set(scope, []);
    groups.get(scope).push(entry);
  }
  const candidates = [];
  function add(type, headline, stat, evidence, quip, weight, artists, question) {
    const subjects = [...new Set(artists.map(canonical).filter(Boolean))];
    candidates.push({ type, headline, stat, evidence, quip, weight, subjects, question });
  }

  for (const group of groups.values()) {
    const chart = group.filter(item => item.row.kind === 'artist').map(item => item.row);
    const songs = group.filter(item => item.row.kind === 'song');
    const artistFor = row => canonical(row.title);
    const byArtist = new Map(chart.map(row => [artistFor(row), row]));
    const minutes = chart.filter(row => row.minutes > 0).sort((a, b) => b.minutes - a.minutes);
    const played = songs.filter(item => item.row.plays > 0).sort((a, b) => b.row.plays - a.row.plays);
    const rankedSongs = songs.filter(item => item.row.rank).sort((a, b) => a.row.rank - b.row.rank);
    const distinctSongs = rows => new Map(rows.map(item => [item.row.id, item]));
    const [first, second] = minutes;
    const [hit, runner] = played.map(item => item.row);
    if (minutes.length >= 3 && first.minutes >= 1.4 * second.minutes) {
      add('The Numbers Don’t Lie', first.title + ' opened a gap', format(first.minutes - second.minutes) + ' more minutes',
        `${first.title} logged ${format(first.minutes)} minutes and ${second.title} logged ${format(second.minutes)} in the same recap.`,
        'Second place could see the stage. Barely.', 69, [first.title, second.title]);
    }
    if (played.length >= 3 && hit.plays >= 1.5 * runner.plays && hit.plays - runner.plays >= 10) {
      add('The Stat Nobody Expected', `“${hit.title}” lapped the field`, (hit.plays / runner.plays).toFixed(1) + '× as many plays',
        `“${hit.title}” had ${format(hit.plays)} plays. The next highest reported count was ${format(runner.plays)} for “${runner.title}.”`,
        'The rest of the queue was playing for second.', 88, [hit.artist, runner.artist].filter(Boolean));
    }

    const stars = minutes.filter(row => major.has(recognize(row.title).tier));
    for (const row of minutes.filter(item => specialist.has(recognize(item.title).tier))) {
      const beaten = stars.filter(star => star.minutes < row.minutes);
      if (!beaten.length) continue;
      const target = beaten[0];
      const losingChoices = minutes.filter(item => item.minutes < target.minutes).slice(0, 2);
      const question = losingChoices.length ? {
        prompt: `Who got more of your listening time than ${target.title}?`,
        choices: [...losingChoices.map(item => item.title), row.title],
        answer: row.title, evidence: `${row.title}: ${format(row.minutes)} minutes. ${target.title}: ${format(target.minutes)}.`,
      } : undefined;
      add('The Biggest Upset', row.title + ' took the better slot', format(row.minutes - target.minutes) + ' more minutes',
        `${row.title} logged ${format(row.minutes)} minutes, ahead of ${target.title} at ${format(target.minutes)} in this recap.`,
        'The headliner billing did not survive your Replay.', 85 + Math.min(8, beaten.length), [row.title, target.title], question);
      const lower = minutes.filter(item => item.minutes < row.minutes).slice(0, 16);
      let combined = [], sum = 0;
      function consider(picks) {
        const minutes = picks.reduce((total, pick) => total + pick.minutes, 0);
        if (minutes >= row.minutes || !picks.some(pick => major.has(recognize(pick.title).tier))) return;
        if (picks.length > combined.length || picks.length === combined.length && minutes > sum) {
          combined = picks;
          sum = minutes;
        }
      }
      for (const [i, a] of lower.entries()) for (const [offset, b] of lower.slice(i + 1).entries()) {
        consider([a, b]);
        for (const c of lower.slice(i + offset + 2)) consider([a, b, c]);
      }
      if (combined.length >= 2 && sum >= row.minutes * .6) {
        add('The People’s Champion', row.title + ' took on the lineup', format(row.minutes - sum) + ' more minutes',
          `${row.title} had ${format(row.minutes)} minutes, ahead of ${combined.map(item => item.title).join(', ')} combined (${format(sum)} minutes).`,
          'They brought a whole lineup and still lost the slot.', 94, [row.title, ...combined.map(item => item.title)], question);
      }
    }

    for (const row of chart.filter(item => item.rank && specialist.has(recognize(item.title).tier))) {
      const outranked = chart.filter(star => star.rank > row.rank && (!Number.isFinite(star.minutes) || !Number.isFinite(row.minutes)) && major.has(recognize(star.title).tier))
        .sort((a, b) => a.rank - b.rank)[0];
      if (!outranked) continue;
      add('The Industry vs. Your Rotation', row.title + ' got the higher billing', '#' + row.rank + ' vs. #' + outranked.rank,
        `${row.title} ranked #${row.rank}, ahead of ${outranked.title} at #${outranked.rank} on the same submitted artist chart.`,
        'Your lineup had its own booking committee.', 80, [row.title, outranked.title]);
    }
    if (first && major.has(recognize(first.title).tier)) {
      const supporting = minutes.filter(item => specialist.has(recognize(item.title).tier)).slice(0, 3);
      const combined = supporting.reduce((sum, row) => sum + row.minutes, 0);
      if (supporting.length >= 2 && combined > first.minutes) add('The Real Reason Your Aux Is Different',
        'The supporting lineup beat the headliner together', format(combined - first.minutes) + ' more minutes',
        `${supporting.map(row => row.title + ' (' + format(row.minutes) + ')').join(', ')} total ${format(combined)} minutes, against ${format(first.minutes)} for ${first.title}.`,
        'The headliner won the solo slot. The supporting acts won the group project.', 87, [...supporting.map(row => row.title), first.title]);
    }

    const firstRanked = chart.filter(row => row.rank).sort((a, b) => a.rank - b.rank)[0];
    const topSong = rankedSongs.find(item => item.row.rank === 1);
    if (firstRanked?.rank === 1 && topSong && topSong.credits.length === 1 && canonical(topSong.credits[0]) !== canonical(firstRanked.title)) {
      const artist = topSong.credits[0];
      const rank = byArtist.get(canonical(artist))?.rank;
      add('The Biggest Plot Twist', 'The artist and song crowns went to different acts', 'Two #1s',
        `${firstRanked.title} ranked #1 on your artist chart. “${topSong.row.title}” by ${artist}${rank ? ` (artist #${rank})` : ''} ranked #1 on your song chart.`,
        'One took the festival billing. The other took the encore.', 77 + Math.min(rank ?? 0, 10), [firstRanked.title, artist]);
    }

    const genreCounts = new Map();
    const tagged = songs.filter(item => item.genres.length);
    for (const item of tagged) for (const genre of item.genres) {
      genreCounts.set(genre, (genreCounts.get(genre) ?? 0) + 1 / item.genres.length);
    }
    const [[dominant, genreCount] = []] = [...genreCounts].sort((a, b) => b[1] - a[1]);
    const outside = rankedSongs.find(item => item.row.rank <= 5 && item.genres.length && !item.genres.includes(dominant));
    if (outside && tagged.length >= 6 && genreCount / tagged.length >= .55) {
      const { row } = outside;
      const basis = row.match ? 'Catalog classification' : 'Estimate from credited artist metadata';
      add('The Artist That Snuck In', `${outside.credits[0] ?? '“' + row.title + '”'} changed the set`, '#' + row.rank + ' song',
        `${basis}: ${outside.genres.join(' / ')}. ${dominant} accounts for ${Math.round(100 * genreCount / tagged.length)}% of genre-tagged songs in this recap, and “${row.title}” landed at #${row.rank}${row.plays != null ? ` with ${format(row.plays)} plays` : ''}.`,
        'Somebody let a different genre into the booth and it took a seat up front.', row.match ? 96 : 91, outside.credits);
    }

    const credits = new Map();
    const pairs = new Map();
    for (const item of distinctSongs(songs).values()) {
      for (const [i, artist] of item.credits.entries()) {
        const name = canonical(artist);
        if (!credits.has(name)) credits.set(name, { artist, songs: [] });
        credits.get(name).songs.push(item.row);
        for (const partner of item.credits.slice(i + 1)) {
          const key = [name, canonical(partner)].sort().join('|');
          if (!pairs.has(key)) pairs.set(key, { artists: [artist, partner], songs: [] });
          pairs.get(key).songs.push(item.row.title);
        }
      }
    }
    for (const [key, item] of credits) {
      const artistRow = byArtist.get(key);
      const top = item.songs.filter(row => row.rank && row.rank <= 20);
      if (artistRow?.rank >= 7 && top.length >= 2) {
        add('The Silent MVP', item.artist + ' got more songs through than the artist chart suggests', top.length + ' top-20 song credits',
          `Your artist chart had ${item.artist} at #${artistRow.rank}. They are credited on ${top.slice(0, 3).map(row => `“${row.title}” (#${row.rank})`).join(', ')}.`,
          'Check the credits before you check the standings.', 78 + Math.min(top.length, 6), [item.artist]);
      }
      if (item.songs.length >= 4 && songs.length >= 8) {
        const share = Math.round(100 * item.songs.length / distinctSongs(songs).size);
        add('The Hidden Obsession', item.artist + ' kept turning up in the credits', share + '% of listed songs',
          `${item.artist} appears on ${item.songs.length} distinct songs in this recap, including ${item.songs.slice(0, 3).map(row => `“${row.title}”`).join(', ')}. Collaboration credits may overlap.`,
          'At some point, it stopped being a cameo.', 71 + Math.min(share / 3, 13), [item.artist]);
      }
    }
    for (const pair of pairs.values()) if (pair.songs.length >= 2) {
      add('The Unexpected Carry', pair.artists.join(' and ') + ' kept getting booked together', pair.songs.length + ' shared credits',
        `Both are credited on ${pair.songs.slice(0, 3).map(title => `“${title}”`).join(', ')} in this recap.`,
        'The guest list is starting to look like a duo.', 76 + Math.min(pair.songs.length, 5), pair.artists);
    }
    const dated = songs.filter(item => Number.isInteger(item.year));
    const decadeCounts = new Map();
    for (const item of dated) {
      const decade = Math.floor(item.year / 10) * 10;
      decadeCounts.set(decade, (decadeCounts.get(decade) ?? 0) + 1);
    }
    const [[decade, datedCount] = []] = [...decadeCounts].sort((a, b) => b[1] - a[1]);
    if (dated.length >= 6 && dated.length >= songs.length / 2 && decadeCounts.size >= 2 && datedCount / dated.length >= .65) {
      add('The Real Reason Your Aux Is Different', `The ${decade}s took over the dated songs`, datedCount + ' of ' + dated.length + ' dated songs',
        `Catalog release years place ${datedCount} of ${dated.length} dated songs in the ${decade}s. ${songs.length - dated.length} songs had no verified year here.`,
        'Apparently this stretch of the calendar got a residency.', 70, dated.filter(item => Math.floor(item.year / 10) * 10 === decade).slice(0, 2).flatMap(item => item.credits));
    }
  }

  const chosen = [];
  const used = new Map();
  const limit = entries.length >= 20 ? 6 : entries.length >= 10 ? 4 : 2;
  while (chosen.length < limit && candidates.length) {
    const score = item => item.weight - item.subjects.reduce((sum, name) => sum + 14 * (used.get(name) ?? 0), 0);
    candidates.sort((a, b) => score(b) - score(a) || a.headline.localeCompare(b.headline));
    const winner = candidates.shift();
    if (score(winner) < 58) break;
    if (chosen.some(item => item.type === winner.type ||
        [item.type, winner.type].every(type => type === 'The Biggest Upset' || type === 'The People’s Champion') &&
        item.subjects[0] === winner.subjects[0])) continue;
    chosen.push(winner);
    for (const name of winner.subjects) used.set(name, (used.get(name) ?? 0) + 1);
  }
  return chosen.map(({ weight, subjects, ...item }) => item);
}

module.exports = discover;
