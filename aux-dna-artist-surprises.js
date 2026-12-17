'use strict';

const major = new Set(['Global Superstar', 'Major Mainstream']);
const niche = new Set(['Regional or Niche Recognition', 'Emerging Artist', 'Underground or Independent Discovery']);
const format = value => value.toLocaleString('en-US');

function artistSurprises(entries, recognize, canonical, artwork) {
  const scopes = new Map();
  for (const entry of entries) {
    const key = entry.row.recap ?? '';
    if (!scopes.has(key)) scopes.set(key, []);
    scopes.get(key).push(entry);
  }
  const candidates = [];
  const add = (name, kind, heading, reaction, evidence, strength) =>
    candidates.push({ name, kind, heading, reaction, evidence, strength, key: canonical(name) });

  for (const scope of scopes.values()) {
    const chart = scope.filter(item => item.row.kind === 'artist').map(item => item.row);
    const songs = scope.filter(item => item.row.kind === 'song');
    const ranked = chart.filter(row => row.rank).sort((a, b) => a.rank - b.rank);
    const chartArtists = new Set(chart.map(row => canonical(row.title)));
    const rankedStars = ranked.filter(row => major.has(recognize(row.title).tier));
    const minutes = chart.filter(row => row.minutes > 0).reduce((sum, row) => sum + row.minutes, 0);
    const credited = new Map();
    const tagged = new Map();
    let taggedCount = 0;
    for (const item of songs) {
      const genres = new Set(item.genres.filter(Boolean));
      if (genres.size) taggedCount++;
      for (const genre of genres) tagged.set(genre, (tagged.get(genre) ?? 0) + 1 / genres.size);
      for (const name of item.credits) {
        const key = canonical(name);
        if (!credited.has(key)) credited.set(key, { name, tracks: new Map() });
        credited.get(key).tracks.set(item.row.id, item);
      }
    }
    const [[dominant, weight] = []] = [...tagged].sort((a, b) => b[1] - a[1]);

    for (const row of chart) {
      const { title: name, rank } = row;
      const info = recognize(name);
      const trackCount = credited.get(canonical(name))?.tracks.size ?? 0;
      const reported = [rank ? `Artist #${rank}` : '', row.minutes != null ? `${format(row.minutes)} reported artist minutes` : ''
      ].filter(Boolean).join(' · ');
      const share = minutes ? (row.minutes ?? 0) / minutes : 0;
      if (niche.has(info.tier) && (rank <= 25 || trackCount >= 2 || row.minutes >= 45 && share >= .015)) {
        add(name, 'discovery', 'Hold Up… YOU Listen to Them?',
          rank > 10 ? `You have to read past the headliners to catch ${name}. That’s where this lineup gets interesting.` :
            `${name} gets a real slot on this aux. Somebody in the group chat is about to ask for the link.`,
          [reported, trackCount > 1 ? `${trackCount} distinct song credits in this recap` : '',
            info.scene ? `Catalog scene: ${info.scene}` : ''].filter(Boolean).join(' · '), 86 + (rank <= 20 ? 5 : 0));
      }

      const passed = rank && info.tier === 'Dedicated Fanbase' ? rankedStars.filter(star => star.rank > rank).slice(0, 4) : [];
      if (passed.length >= 2 && passed.some(star => star.rank - rank >= 2)) {
        add(name, 'ranking', 'You Really Got Them That High?',
          `${passed[0].title} and ${passed[1].title} can have the festival poster. Your aux put ${name} above both.`,
          `${reported}. Ahead of ${passed.map(star => `${star.title} (#${star.rank})`).join(', ')} on the same artist chart.`,
          98 + passed.length);
      }
      if (!major.has(info.tier) && info.tier !== 'Unknown or Insufficient Metadata' &&
          row.minutes >= 60 && share >= .04 && (rank >= 6 || trackCount >= 2)) {
        add(name, 'loyalty', 'We Almost Missed You Here',
          `${name} could sit outside the headline and still have a whole set’s worth of time on your aux.`,
          `${reported} · ${Math.round(100 * share)}% of the reported artist minutes in this recap.`, 87 + Math.min(8, trackCount));
      }
    }

    for (const { name, tracks } of credited.values()) {
      const info = recognize(name);
      const picks = [...tracks.values()].sort((a, b) => (a.row.rank ?? Infinity) - (b.row.rank ?? Infinity));
      const unexpected = taggedCount >= 6 && weight / taggedCount >= .55 && info.genre && info.genre !== dominant &&
        picks.find(item => item.row.rank <= 12 && canonical(item.credits[0]) === canonical(name) &&
          item.genres.includes(info.genre) && !item.genres.includes(dominant));
      if (unexpected) {
        const { row } = unexpected;
        add(name, 'genre', 'We Didn’t Expect to See You Here',
          `${dominant} had most of the slots. ${name} still walked straight into the front row.`,
          `“${row.title}” at song #${row.rank}${row.plays != null ? ` with ${format(row.plays)} plays` : ''} · ${info.genre} (${row.match?.item.genre === info.genre ? 'catalog track genre' : 'credited-artist estimate'}). ${dominant} made up ${Math.round(100 * weight / taggedCount)}% of tagged picks.`,
          103 - row.rank / 2 + (chartArtists.has(canonical(name)) ? 0 : 3));
      }
      if (niche.has(info.tier) && picks.length && (picks[0].row.rank <= 15 || picks.length >= 3)) {
        add(name, 'discovery', 'Somebody Put You On',
          `${name} didn’t turn up by accident. There’s a whole other conversation hiding in these credits.`,
          `${picks.length} distinct song credit${picks.length === 1 ? '' : 's'} · “${picks[0].row.title}”${picks[0].row.rank ? ` at song #${picks[0].row.rank}` : ''}.`, 87);
      }
      if (!major.has(info.tier) && info.tier !== 'Unknown or Insufficient Metadata' && picks.length >= 2) {
        const cuts = picks.filter(item => canonical(item.credits[0]) === canonical(name) &&
          item.row.match?.item.hitStatus === 'deep cut' && item.row.match.item.hitEvidenceUrl);
        const certified = cuts.length >= 2;
        if (!certified && picks.length < 4) continue;
        const examples = (certified ? cuts : picks).slice(0, 3);
        add(name, 'catalog', certified ? 'Certified Deep Cut' : 'Okay, You Know Ball',
          certified ? `You gave more than one documented deep cut a slot. The singles can wait.` :
            `${name} shows up in enough credits to start a set. Handing you one song as a recommendation would be disrespectful.`,
          `${certified ? cuts.length + ' documented deep cuts' : picks.length + ' distinct song credits'} · ${examples.map(({ row }) =>
            `“${row.title}”${row.rank ? ` (#${row.rank})` : ''}`).join(', ')}.`, certified ? 102 : 88 + Math.min(8, picks.length));
      }
    }
  }

  const selected = [];
  const names = new Set();
  const types = new Set();
  candidates.sort((a, b) => b.strength - a.strength || a.key.localeCompare(b.key));
  // Reserve space for different kinds of surprises before adding another of the same kind.
  for (const freshType of [true, false]) for (const item of candidates) {
    if (selected.length >= 5 || names.has(item.key) || freshType && types.has(item.kind)) continue;
    names.add(item.key);
    types.add(item.kind);
    selected.push(item);
  }
  return selected.map(({ key, strength, ...item }) => ({ ...item, artwork: artwork(key) }));
}

module.exports = artistSurprises;
