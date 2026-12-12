'use strict';

const dna = require('./aux-dna');
const { input, all, record, resolve, validateProfile, only, genreEntries } = dna;
const add = (map, key, amount) => map.set(key, (map.get(key) ?? 0) + amount);
const total = values => [...values].reduce((sum, value) => sum + value, 0);
const percent = value => Math.round(100 * Math.min(1, Math.max(0, value)));
const ordered = map => [...map].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
const share = map => {
  const sum = total(map.values());
  return new Map(ordered(map).map(([key, count]) => [key, count / sum]));
};
const distribution = map => ordered(share(map)).map(([name, value]) => ({ name, value: percent(value) }));
const overlap = (a, b) => {
  const keys = new Set([...a.keys(), ...b.keys()]);
  return total([...keys].map(key => Math.min(a.get(key) ?? 0, b.get(key) ?? 0))) /
    total([...keys].map(key => Math.max(a.get(key) ?? 0, b.get(key) ?? 0)));
};

function summarize(profile) {
  const unique = new Map();
  for (const row of profile.rows) {
    const match = resolve(row);
    const id = match?.item.id ?? input.identity(row);
    const prior = unique.get(id);
    if (prior) {
      for (const key of ['plays', 'minutes']) if (row[key] !== undefined) prior[key] = Math.max(prior[key] ?? 0, row[key]);
    } else unique.set(id, { ...row, match, id });
  }
  const rows = [...unique.values()];
  const artists = new Map();
  const items = Object.fromEntries(input.kinds.map(kind => [kind, new Map()]));
  const titles = new Map();
  const genres = new Map();
  const moods = new Map();
  const eras = new Map();
  const regions = new Map();
  const traits = new Map();
  const tiers = new Map();
  const artistGroups = new Map();
  const frequency = new Map();
  const kindCounts = Object.fromEntries(input.kinds.map(kind => [kind, rows.filter(row => row.kind === kind).length]));
  const frequencyEvidence = ['plays', 'minutes'].flatMap(key => ['song', 'album', 'artist'].map(kind => ({ key, kind })))
    .find(({ key, kind }) => {
      const same = rows.filter(row => row.kind === kind);
      return same.length >= 5 && same.every(row => Number.isFinite(row[key]) && (row.kind === 'artist' || row.artist || row.match)) &&
        same.some(row => row[key] > 0);
    });
  const { key: measure, kind: frequencyKind } = frequencyEvidence ?? {};
  const max = Math.max(1, ...rows.map(row => row.plays ?? row.minutes ?? 0));
  const ranks = { artist: 0, song: 0, album: 0 };
  let resolved = 0;
  let taggedMoods = 0;
  let taggedTraits = 0;
  let dated = 0;
  for (const row of rows) {
    const rank = ranks[row.kind]++;
    const evidence = row.plays ?? row.minutes;
    const rankWeight = profile.ranked ? 1 / Math.sqrt(rank + 1) : 1;
    const weight = rankWeight * (evidence > 0 ? 1 + Math.log1p(evidence) / Math.log1p(max) : 1);
    const entry = row.match;
    const artist = entry?.artist?.name ?? (row.kind === 'artist' ? row.title : row.artist);
    const title = entry?.title ?? row.title;
    const label = artist && row.kind !== 'artist' ? title + ' · ' + artist : title;
    const artistKey = artist ? input.normalize(artist) : '';
    add(items[row.kind], row.id, weight);
    titles.set(row.id, label);
    if (artistKey) {
      add(artists, artist, weight);
      const group = artistGroups.get(artist) ?? new Set();
      if (row.kind !== 'artist') group.add(row.id);
      artistGroups.set(artist, group);
      if (measure && row.kind === frequencyKind) add(frequency, artistKey, row[measure]);
    }
    if (!entry) continue;
    resolved++;
    const { item } = entry;
    const genreList = genreEntries(item).map(record => record.genre);
    const deduped = [...new Set(genreList)];
    deduped.forEach(genre => add(genres, genre, weight / deduped.length));
    const moodList = item.moods ?? [];
    if (moodList.length) taggedMoods++;
    moodList.forEach(mood => add(moods, mood, weight / moodList.length));
    const tags = item.characteristics ?? [];
    if (tags.length) taggedTraits++;
    tags.forEach(tag => add(traits, tag, weight));
    const year = row.kind === 'artist' ? undefined : item.year;
    if (year) { dated++; add(eras, Math.floor(year / 10) * 10 + 's', weight); }
    if (entry.artist.region) add(regions, entry.artist.region, weight);
    if (entry.artist.popularity) add(tiers, entry.artist.popularity, weight);
  }
  for (const genre of profile.genres) add(genres, genre, .7);
  const complete = percent((resolved / rows.length * .7) + .1 * Number(profile.genres.length > 0) +
    .1 * Number(Boolean(profile.period)) + .1 * Number(Boolean(measure)));
  return { profile, rows, artists, items, genres, moods, eras, regions, traits, tiers, artistGroups, frequency,
    frequencyKind, measure, titles, complete, resolved, taggedMoods, taggedTraits, dated, kindCounts };
}

function recommendations(model) {
  const known = new Set(model.rows.map(row => row.id));
  const liked = new Set([...model.artists.keys()].map(input.normalize));
  const topGenres = ordered(model.genres).slice(0, 3).map(([name]) => name);
  const topMoods = ordered(model.moods).slice(0, 3).map(([name]) => name);
  if (!topGenres.length && !topMoods.length) return [];
  const score = entry => 4 * genreEntries(entry.item).filter(tag => topGenres.includes(tag.genre)).length +
    3 * (entry.item.moods ?? []).filter(tag => topMoods.includes(tag)).length + Number(liked.has(input.normalize(entry.artist.name)));
  const best = (kind, title, accept, relevance) => {
    const entry = all.filter(entry => entry.kind === kind && !known.has(entry.item.id) && accept(entry))
      .map(entry => ({ entry, score: relevance(entry) })).filter(row => row.score > 0)
      .sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title))[0]?.entry;
    return entry ? { reason: title, ...record(entry) } : null;
  };
  return [
    best('artist', 'Similar artist', entry => !liked.has(input.normalize(entry.title)), score),
    best('artist', 'Underrated pick', entry => entry.item.popularity === 'Underrated' && !liked.has(input.normalize(entry.title)), score),
    best('artist', 'Outside your usual genres', entry => !liked.has(input.normalize(entry.title)) &&
      !genreEntries(entry.item).some(genre => topGenres.includes(genre.genre)), entry => score(entry) + Number(entry.item.popularity === 'Low-key mainstream')),
    best('album', 'Album to explore', () => true, score),
    best('song', topMoods.length ? 'Mood match' : 'Song to explore', () => true, score),
  ].filter(Boolean).filter((item, i, entries) => entries.findIndex(entry => entry.id === item.id) === i);
}

function analyze(profile) {
  const error = validateProfile(profile);
  if (error) return { error };
  const m = summarize(profile);
  const fraction = (map, predicate) => total([...share(map)].filter(([key]) => predicate(key)).map(([, value]) => value));
  const concentration = m.measure && m.frequency.size ? Math.max(...share(m.frequency).values()) : null;
  const strongestRepeat = Math.max(0, ...[...m.artistGroups.values()].map(group => group.size));
  const hits = [];
  const addMetric = (name, value, explanation, available = true) => {
    if (available) hits.push({ name, value: percent(value), explanation });
  };
  addMetric('Genre diversity', 1 - total([...share(m.genres).values()].map(value => value ** 2)),
    'Evenness across submitted and catalog genres. Genre count alone earns no bonus.', m.genres.size > 0);
  addMetric('Listening concentration', concentration, `Largest artist share of submitted ${m.measure ?? 'frequency'} in one complete category.`, concentration !== null);
  addMetric('Artist loyalty', concentration, 'The biggest artist share in your measured category. This describes this sample.', concentration !== null);
  addMetric('Mainstream familiarity', fraction(m.tiers, key => key === 'Very mainstream'), 'Weighted share tagged Very mainstream.', m.resolved >= 3);
  addMetric('Underground appreciation', fraction(m.tiers, key => ['Underrated', 'Regional', 'Emerging'].includes(key)),
    'Weighted share of catalog picks tagged underrated, regional, or emerging.', m.resolved >= 3);
  addMetric('Era diversity', 1 - total([...share(m.eras).values()].map(value => value ** 2)), 'Evenness across dated songs and albums.', m.dated >= 3);
  addMetric('Nostalgia', fraction(m.eras, decade => Number(decade.slice(0, 4)) < 2000), 'Share of dated tracks and albums released before 2000.', m.dated >= 3);
  addMetric('Catalog depth', strongestRepeat / 6, 'Distinct submitted tracks or albums by the most represented artist, capped at six.', m.kindCounts.song + m.kindCounts.album >= 3);
  addMetric('Musical versatility', (m.genres.size + m.moods.size) / 9, 'Breadth of observed genre and mood labels.', m.resolved >= 4 && m.taggedMoods >= 3);
  addMetric('International rotation', (m.regions.size - 1) / 6, 'Breadth of regions in catalog entries. Your location is never used.', m.regions.size > 0 && m.resolved >= 4);
  for (const [label, map, words, evidence] of [
    ['Emotional rotation', m.moods, /heartbreak|romantic/i, m.taggedMoods],
    ['Energy preference', m.moods, /turn-up|motivation/i, m.taggedMoods],
    ['Storytelling appreciation', m.traits, /storytelling/i, m.taggedTraits],
    ['Melodic preferences', m.traits, /melody|vocals/i, m.taggedTraits],
  ]) addMetric(label, fraction(map, key => words.test(key)), 'Share of observed editorial tags in this group.', evidence >= 3);
  const metrics = Object.fromEntries(hits.map(item => [item.name, item.value]));
  const genre = ordered(m.genres)[0]?.[0];
  const top = ordered(m.artists).slice(0, 5).map(([name]) => name);
  const topMood = m.taggedMoods >= 3 ? ordered(m.moods)[0]?.[0] : null;
  const options = [
    ['The Loyalist', metrics['Listening concentration'], 'one artist accounts for a large share of your measured rotation'],
    ['The Underground Scout', metrics['Underground appreciation'], 'your submitted rotation favors regional, emerging, and underrated catalog artists'],
    ['The Hitmaker', metrics['Mainstream familiarity'], 'your rotation consistently picks out familiar mainstream talent'],
    ['The Catalog Deep Diver', metrics['Catalog depth'], `you went back to the same artist’s catalog for ${strongestRepeat} different picks`],
    ['The Genre Explorer', metrics['Genre diversity'], 'your rotation distributes its attention across genres'],
    ['The Old Head', metrics.Nostalgia, 'pre-2000 releases carry a large share of the dated picks'],
    ['The Turn-Up Specialist', metrics['Energy preference'], 'your tagged tracks lean toward turn-up and motivation'],
    ['The Melodic Storyteller', metrics['Melodic preferences'], 'melody or vocals dominate the available editorial tags'],
    ['The Lyricist', metrics['Storytelling appreciation'], 'storytelling appears frequently among your observed tags'],
    ['The Emotional Rotation Specialist', metrics['Emotional rotation'], 'your tagged rotation leans toward heartbreak and romance'],
    ['The Album Purist', m.kindCounts.album >= 3 ? percent(m.kindCounts.album / m.rows.length) : 0, 'albums make up most of the project choices you submitted'],
    ['The Late-Night Listener', m.taggedMoods >= 3 ? percent(fraction(m.moods, key => /chill|late-night/i.test(key))) : 0, 'chill or late-night tags recur in the submitted rotation'],
    ['The R&B Connoisseur', m.resolved >= 3 ? percent(fraction(m.genres, key => key === 'R&B')) : 0, 'R&B carries much of your genre mix'],
    ['The Global Listener', metrics['International rotation'], 'your picks include catalog artists associated with several regions'],
  ].filter(([, score]) => score >= 58).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([name, , reason]) => ({ name, reason }));
  const detail = [
    ['Musical diversity', metrics['Genre diversity']],
    ['Artist appreciation', strongestRepeat >= 2 ? 64 + Math.min(33, strongestRepeat * 6) : undefined],
    ['Depth of rotation', strongestRepeat >= 2 ? 55 + Math.min(43, strongestRepeat * 8) : undefined],
    ['Discovery proxy', metrics['Underground appreciation'] == null ? undefined : 55 + .42 * metrics['Underground appreciation']],
    ['Distinctiveness', m.resolved < 4 ? undefined : 60 + .23 * fraction(m.tiers, key => key !== 'Very mainstream') * 100 +
      Math.min(13, m.regions.size * 3)],
    ['Musical consistency', genre && m.resolved >= 4 ? 60 + 38 * (share(m.genres).get(genre) ?? 0) : undefined],
  ].map(([name, value]) => ({ name, value: value == null ? null : Math.round(value) }));
  const evidence = detail.filter(row => row.value !== null && row.name !== 'Musical diversity');
  const breadthAlternative = detail[0].value === null ? null : 55 + .45 * detail[0].value;
  const scores = evidence.map(row => row.name === 'Musical consistency' ? Math.max(row.value, breadthAlternative ?? 0) : row.value);
  const overall = scores.length >= 2 && m.resolved >= 4 ? Math.round(total(scores) / scores.length) : null;
  const commentary = [top.length ? `${top.slice(0, 3).join(', ')} ${top.length === 1 ? 'anchors' : 'anchor'} this rotation.` :
    `“${m.rows[0].title}” opens the submitted rotation.`,
  genre ? `${genre} leads the genre mix${topMood ? `, with ${topMood.toLowerCase()} prominent among tagged picks` : ''}.` : 'These picks have limited catalog metadata.',
  ...(strongestRepeat >= 3 ? [`At least one artist appears on ${strongestRepeat} distinct submitted tracks or albums.`] : []),
  ...(profile.roast ? [top.length ? `${top[0]} might have a reserved parking spot in your queue.` : 'Your queue refuses to give the catalog an easy assignment.'] : [])];
  const unavailable = [
    ...(!m.measure ? ['Measured loyalty and concentration need a complete set of play counts or minutes in one category.'] : []),
    ...(m.dated < 3 ? ['Era diversity and nostalgia need at least three dated songs or albums.'] : []),
    ...(m.taggedMoods < 3 ? ['Mood preferences need at least three mood-tagged picks.'] : []),
    'Discovery over time needs chronological evidence. The discovery proxy uses editorial popularity tags.',
  ];
  const favorites = Object.fromEntries(input.kinds.map(kind => [kind, m.rows.filter(row => row.kind === kind).slice(0, 10)
    .map(row => ({ ...(row.match ? record(row.match) : { kind, title: row.title, artist: row.artist }), plays: row.plays, minutes: row.minutes }))]));
  return { completeness: m.complete, confidence: m.resolved >= 10 && m.resolved >= m.rows.length * .65 ? 'Strong catalog coverage' :
    m.resolved >= 4 ? 'Partial catalog coverage' : 'Limited catalog coverage', counts: m.kindCounts, matched: m.resolved, picks: m.rows.length,
    overall, components: detail, metrics: hits, archetypes: options, commentary, favorites, topArtists: top,
    topArtistCards: top.map(title => {
      const found = resolve({ kind: 'artist', title });
      return found ? record(found) : { title };
    }),
    genres: distribution(m.genres), moods: m.taggedMoods >= 3 ? distribution(m.moods) : [],
    eras: m.dated >= 3 ? distribution(m.eras) : [], unavailable,
    listening: { reportedMinutes: profile.minutes, reportedPlays: profile.plays, frequencyField: m.measure, frequencyCategory: m.frequencyKind },
    recommendations: recommendations(m) };
}

const compatibilityLabel = score => score >= 95 ? 'Musical Twins' : score >= 85 ? 'Elite Aux Chemistry' :
  score >= 70 ? 'Same Vibe, Different Rotation' : score >= 55 ? 'Compatible With Differences' :
    score >= 40 ? 'Aux Negotiations Required' : 'Completely Different Rotations';
const artistWeights = model => {
  const weights = new Map();
  model.artists.forEach((weight, name) => add(weights, input.normalize(name), weight));
  return share(weights);
};
function comparison(a, b) {
  const l = artistWeights(a);
  const r = artistWeights(b);
  const fields = [
    ['Artists', 30, l, r], ['Songs', 25, share(a.items.song), share(b.items.song)],
    ['Genres', 15, share(a.genres), share(b.genres)],
    ['Moods', 15, a.taggedMoods >= 3 ? share(a.moods) : new Map(), b.taggedMoods >= 3 ? share(b.moods) : new Map()],
    ['Eras', 10, a.dated >= 3 ? share(a.eras) : new Map(), b.dated >= 3 ? share(b.eras) : new Map()],
  ];
  const pattern = a.measure && a.measure === b.measure && a.frequencyKind === b.frequencyKind ?
    1 - Math.abs(Math.max(0, ...share(a.frequency).values()) - Math.max(0, ...share(b.frequency).values())) : null;
  const components = fields.filter(([, , left, right]) => left.size && right.size)
    .map(([name, weight, left, right]) => ({ name, weight, similarity: overlap(left, right) }));
  if (pattern !== null) components.push({ name: 'Listening patterns', weight: 5, similarity: pattern });
  const coverage = total(components.map(item => item.weight));
  const adequate = coverage >= 25 && (Math.min(l.size, r.size) >= 3 || Math.min(a.items.song.size, b.items.song.size) >= 5);
  const raw = adequate ? total(components.map(item => item.weight * item.similarity)) / coverage : null;
  const confidence = !adequate ? 'Insufficient overlap in available data categories' :
    coverage >= 65 && Math.min(a.rows.length, b.rows.length) >= 10 ? 'High' :
      coverage >= 40 && Math.min(a.rows.length, b.rows.length) >= 7 ? 'Moderate' : 'Limited';
  // Round limited-evidence comparisons to five-point increments.
  const score = raw === null ? null : confidence === 'Limited' ? Math.round(raw * 20) * 5 : percent(raw);
  const common = (left, right) => ordered(left).filter(([key]) => right.has(key)).slice(0, 8).map(([key]) => key);
  const names = new Map([...a.artists.keys(), ...b.artists.keys()].map(name => [input.normalize(name), name]));
  const sharedArtists = common(l, r).map(key => names.get(key));
  const sharedSongs = common(a.items.song, b.items.song).map(id => a.titles.get(id) ?? b.titles.get(id));
  const suggestions = [
    ...[...a.items.song.keys()].filter(id => !b.items.song.has(id)),
    ...[...b.items.song.keys()].filter(id => !a.items.song.has(id)),
  ].slice(0, 6).map(id => a.titles.get(id) ?? b.titles.get(id));
  const sharedGenres = common(a.genres, b.genres);
  const playlist = [...new Set([...sharedSongs, ...suggestions])];
  if (playlist.length < 4) {
    const picks = all.filter(entry => entry.kind === 'song' && (sharedArtists.includes(entry.artist.name) ||
      genreEntries(entry.item).some(tag => sharedGenres.includes(tag.genre))))
      .sort((x, y) => Number(!sharedArtists.includes(x.artist.name)) - Number(!sharedArtists.includes(y.artist.name)) ||
        x.title.localeCompare(y.title));
    for (const entry of picks) {
      const label = entry.title + ' · ' + entry.artist.name;
      if (!playlist.includes(label)) playlist.push(label);
      if (playlist.length >= 6) break;
    }
  }
  return { score, label: score === null ? null : compatibilityLabel(score), confidence, coverage,
    completeness: [a.complete, b.complete], components: components.map(item => ({ ...item, similarity: percent(item.similarity) })),
    sharedArtists, sharedSongs, sharedGenres, sharedMoods: common(a.moods, b.moods),
    unique: [ordered(l).filter(([key]) => !r.has(key)).slice(0, 5).map(([key]) => names.get(key)),
      ordered(r).filter(([key]) => !l.has(key)).slice(0, 5).map(([key]) => names.get(key))],
    differences: [...components].sort((x, y) => x.similarity - y.similarity).slice(0, 2).map(item => item.name),
    exchange: suggestions, playlist: playlist.slice(0, 8) };
}

function compare(body) {
  if (!only(body, ['profiles']) || !Array.isArray(body.profiles) || body.profiles.length !== 2) return { error: 'Choose two profiles.' };
  const invalid = body.profiles.map(validateProfile).find(Boolean);
  if (invalid) return { error: invalid };
  return comparison(...body.profiles.map(summarize));
}
function match(body) {
  if (!only(body, ['profile', 'candidates']) || !Array.isArray(body.candidates) || body.candidates.length < 1 || body.candidates.length > 10) {
    return { error: 'Send one profile and 1–10 local candidate profiles.' };
  }
  const invalid = [body.profile, ...body.candidates].map(validateProfile).find(Boolean);
  if (invalid) return { error: invalid };
  const source = summarize(body.profile);
  return { matches: body.candidates.map((candidate, index) => ({ index, ...comparison(source, summarize(candidate)) }))
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || b.coverage - a.coverage || a.index - b.index) };
}
module.exports = { analyze, compare, match };
