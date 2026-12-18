'use strict';

const dna = require('./aux-dna');
const { input, all, canonicalArtist, record, resolve, validateProfile, profileKey, only, genreEntries } = dna;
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

const editorial = require('./data/aux-dna-editorial.json');
const artistEditorial = new Map(Object.entries(editorial.artists).map(([name, values]) => [canonicalArtist(name), values]));
const songEditorial = new Map(Object.entries(editorial.songs).map(([key, values]) => [input.normalize(key), values]));
const axes = { storytelling: 'Storytelling appreciation', melody: 'Melodic preferences', emotion: 'Emotional rotation',
  energy: 'Energy preference', lyricism: 'Lyrical preferences' };
const evenness = map => 1 - total([...share(map).values()].map(value => value ** 2));

const knownArtists = new Map(all.filter(entry => entry.kind === 'artist').map(entry => [canonicalArtist(entry.title), entry]));
const recognition = new Map(Object.entries(require('./data/aux-dna-recognition.json')).map(([name, details]) => [canonicalArtist(name), details]));
const mainstream = new Set(['Global Superstar', 'Major Mainstream']);
const specialized = new Set(['Established Genre Star', 'Dedicated Fanbase', 'Regional or Niche Recognition',
  'Emerging Artist', 'Underground or Independent Discovery']);
const independent = 'Underground or Independent Discovery';

const unknownRecognition = 'Unknown or Insufficient Metadata';
const recognitionCache = new Map();
function artistRecognition(name) {
  const key = canonicalArtist(name);
  if (!recognitionCache.has(key)) {
    const artist = knownArtists.get(key)?.item;
    const curated = recognition.get(key);
    const genre = artist?.genre;
    const info = { tier: curated?.tier ?? unknownRecognition, genre,
      origin: curated?.origin ?? null, scene: curated?.scene ?? artist?.subgenre ?? genre,
      primaryGenres: artist ? [...new Set(genreEntries(artist).map(tag => tag.genre).filter(Boolean))] : [],
      globalRecognition: curated?.globalRecognition ?? null, genreRecognition: curated?.genreRecognition ?? null,
      regionalRecognition: curated?.regionalRecognition ?? null, fanbaseStrength: curated?.fanbaseStrength ?? null,
      culturalInfluence: curated?.culturalInfluence ?? null, commercialProminence: curated?.commercialProminence ?? null,
      metadataConfidence: curated?.metadataConfidence ?? 'unclassified', source: curated?.source, reason: curated?.reason };
    // Keep the cache bounded to catalog and curated identities.
    if (artist || curated) recognitionCache.set(key, info);
    return { name, ...info };
  }
  return { name, ...recognitionCache.get(key) };
}

function creditsFor(row) {
  if (row.kind === 'artist') return [row.title];
  const primary = row.artist ?? row.match?.artist?.name;
  const featured = row.title.match(/(?:\s|[(\[])(?:feat\.?|ft\.?|featuring)\s+(.+?)(?:[)\]]|$)/i)?.[1];
  const split = value => knownArtists.has(canonicalArtist(value)) ? [value] :
    value.split(/\s*[,;]\s*|\s+(?:&|×|x|feat\.?|ft\.?|featuring)\s+/i).map(part => part.trim()).filter(Boolean);
  return [...new Map([primary, featured].filter(Boolean).flatMap(split).map(name => {
    const key = canonicalArtist(name);
    return [key, knownArtists.get(key)?.title ?? name];
  })).values()];
}

function summarize(profile) {
  const unique = new Map();
  for (const row of profile.rows) {
    const match = resolve(row);
    const key = profileKey(row, match);
    const id = match?.item.id ?? input.identity(row);
    const prior = unique.get(key);
    if (prior) {
      if (prior.rank === undefined && row.rank !== undefined) prior.rank = row.rank;
      for (const key of ['plays', 'minutes']) if (row[key] !== undefined) prior[key] = Math.max(prior[key] ?? 0, row[key]);
    } else unique.set(key, { ...row, match, id });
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
  let unknownRecognitionWeight = 0;
  const artistGroups = new Map();
  const artistEstimates = new Map();
  const estimateBasis = rows.some(row => row.kind === 'song') ? 'song' : 'album';
  const metadataCounts = { genre: 0, mood: 0, traits: 0, releaseYear: 0, artistFallback: 0 };
  const taggedTiers = new Set();
  const taggedRegions = new Set();
  let taggedStyles = 0;
  const frequency = new Map();
  const kindCounts = Object.fromEntries(input.kinds.map(kind => [kind, rows.filter(row => row.kind === kind).length]));
  const frequencyEvidence = ['plays', 'minutes'].flatMap(key => ['song', 'album', 'artist'].map(kind => ({ key, kind })))
    .find(({ key, kind }) => {
      const same = rows.filter(row => row.kind === kind);
      return same.length >= 5 && same.every(row => Number.isFinite(row[key]) && creditsFor(row).length) &&
        same.some(row => row[key] > 0);
    });
  const { key: measure, kind: frequencyKind } = frequencyEvidence ?? {};
  const maxima = Object.fromEntries(input.kinds.map(kind => [kind, Object.fromEntries(['minutes', 'plays'].map(unit =>
    [unit, Math.max(1, ...rows.filter(row => row.kind === kind).map(row => row[unit] ?? 0))]))]));
  const axisEvidence = Object.fromEntries(Object.keys(axes).map(key => [key, []]));
  const annotated = [];
  const artistChart = new Map();
  const styles = new Map();
  const ranks = { artist: 0, song: 0, album: 0 };
  let resolved = 0;
  let taggedMoods = 0;
  let taggedTraits = 0;
  let dated = 0;
  for (const row of rows) {
    const rank = ranks[row.kind]++;
    const unit = row.kind === 'artist' && row.minutes !== undefined ? 'minutes' : row.plays !== undefined ? 'plays' : 'minutes';
    const evidence = row[unit];
    const max = maxima[row.kind][unit];
    const rankWeight = profile.ranked ? 1 / Math.sqrt(row.rank ?? rank + 1) : 1;
    const weight = rankWeight * (evidence > 0 ? 1 + Math.log1p(evidence) / Math.log1p(max) : 1);
    const entry = row.match;
    const artist = row.artist ?? entry?.artist?.name;
    const title = row.title;
    const label = artist && row.kind !== 'artist' ? title + ' · ' + artist : title;
    const credits = creditsFor(row);
    const artistEntries = credits.map(name => knownArtists.get(canonicalArtist(name))).filter(Boolean);
    add(items[row.kind], row.id, weight);
    titles.set(row.id, label);
    for (const name of credits) {
      add(artists, name, weight / credits.length);
      const group = artistGroups.get(name) ?? new Set();
      if (row.kind !== 'artist') group.add(row.id);
      artistGroups.set(name, group);
      if (measure && row.kind === frequencyKind) add(frequency, canonicalArtist(name), row[measure] / credits.length);
      if (row.kind === estimateBasis) add(artistEstimates, name, weight / credits.length);
    }
    if (row.kind === 'artist') add(artistChart, credits[0], row.minutes ?? row.plays ?? rankWeight);
    const exact = row.kind === 'song' && artist ? songEditorial.get(input.normalize(artist + ' | ' + title)) : undefined;
    const estimates = credits.map(name => [name, artistEditorial.get(canonicalArtist(name))]).filter(([, item]) => item);
    for (const key of Object.keys(axes)) {
      const contributors = estimates.filter(([, item]) => Number.isFinite(item[key]));
      const values = contributors.map(([, item]) => item[key]);
      const direct = exact?.[key];
      if (Number.isFinite(direct) || values.length) axisEvidence[key].push({
        value: direct ?? total(values) / values.length, weight, direct: Number.isFinite(direct), kind: row.kind, row,
        credits: direct != null ? credits : contributors.map(([name]) => name),
      });
    }
    const subgenres = (entry ? genreEntries(entry.item) : artistEntries.flatMap(info => genreEntries(info.item)))
      .map(tag => tag.subgenre).filter(Boolean);
    const distinctStyles = new Set(subgenres);
    if (distinctStyles.size) taggedStyles++;
    for (const style of distinctStyles) add(styles, style, weight / distinctStyles.size);
    if (entry) resolved++;
    else if (artistEntries.length) metadataCounts.artistFallback++;

    const artistItems = artistEntries.map(found => found.item);
    const union = (direct, fallback) => [...new Set(direct?.length ? direct : fallback)];
    const genreList = union(entry && genreEntries(entry.item).map(tag => tag.genre),
      artistItems.flatMap(item => genreEntries(item).map(tag => tag.genre)));
    if (genreList.length) metadataCounts.genre++;
    genreList.forEach(genre => add(genres, genre, weight / genreList.length));
    const moodList = union(entry?.item.moods, artistItems.flatMap(item => item.moods ?? []));
    if (moodList.length) taggedMoods++;
    moodList.forEach(mood => add(moods, mood, weight / moodList.length));
    const tags = union(entry?.item.characteristics, artistItems.flatMap(item => item.characteristics ?? []));
    if (tags.length) taggedTraits++;
    tags.forEach(tag => add(traits, tag, weight));
    const year = row.kind === 'artist' ? undefined : entry?.item.year;
    if (year) { dated++; add(eras, Math.floor(year / 10) * 10 + 's', weight); }
    for (const name of credits) {
      const { tier } = artistRecognition(name);
      if (tier === unknownRecognition) { unknownRecognitionWeight += weight / credits.length; continue; }
      taggedTiers.add(row);
      add(tiers, tier, weight / credits.length);
    }
    const creditedMetadata = artistEntries.length ? artistEntries : entry ? [entry] : [];
    annotated.push({ row, weight, credits, genres: genreList, styles: [...distinctStyles], year,
      regions: creditedMetadata.map(info => info.artist.region).filter(Boolean),
      tiers: credits.map(name => artistRecognition(name).tier) });
    for (const info of artistEntries.length ? artistEntries : entry ? [entry] : []) {
      const influence = weight / (artistEntries.length || 1);
      if (info.artist.region) {
        taggedRegions.add(row);
        const region = /\bUS$/.test(info.artist.region) ? 'United States' : info.artist.region;
        add(regions, region, influence);
      }

    }
  }

  // Every submitted row was validated before analysis. Duplicate rows are combined.
  const complete = 100;
  Object.assign(metadataCounts, { mood: taggedMoods, traits: taggedTraits, releaseYear: dated, popularity: taggedTiers.size, regions: taggedRegions.size, styles: taggedStyles });
  return { profile, rows, artists, items, genres, moods, eras, regions, traits, tiers, artistGroups, frequency,
    frequencyKind, measure, titles, complete, resolved, taggedMoods, taggedTraits, dated, kindCounts,
    artistEstimates, estimateBasis, metadataCounts, axisEvidence, artistChart, styles, annotated, unknownRecognitionWeight };
}

function recommendations(model) {
  const known = new Set(model.rows.map(row => row.id));
  const liked = new Set([...model.artists.keys()].map(input.normalize));
  const topGenres = [...new Set([...ordered(model.genres).map(([name]) => name), ...model.profile.genres])].slice(0, 3);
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
    best('artist', 'Independent discovery', entry => artistRecognition(entry.title).tier === independent && !liked.has(input.normalize(entry.title)), score),
    best('artist', 'Outside your usual genres', entry => !liked.has(input.normalize(entry.title)) &&
      !genreEntries(entry.item).some(genre => topGenres.includes(genre.genre)), score),
    best('album', 'Album to explore', () => true, score),
    best('song', topMoods.length ? 'Mood match' : 'Song to explore', () => true, score),
  ].filter(Boolean).filter((item, i, entries) => entries.findIndex(entry => entry.id === item.id) === i);
}

function alternateUniverse(model) {
  const heard = new Set([...model.artists.keys()].map(canonicalArtist));
  const genre = ordered(model.genres)[0]?.[0];
  const mainRegion = ordered(model.regions)[0]?.[0];
  const normalizeRegion = name => /\bUS$/.test(name ?? '') ? 'United States' : name;
  const topMood = ordered(model.moods)[0]?.[0];
  const targets = Object.keys(axes).map(key => {
    const entries = model.axisEvidence[key];
    return [key, entries.length >= 3 ? total(entries.map(item => item.value * item.weight)) /
      total(entries.map(item => item.weight)) : 0];
  }).sort((a, b) => b[1] - a[1]);
  const strongest = targets[0]?.[1] >= .65 ? targets[0][0] : null;
  const recurringStyle = ordered(model.styles)[0]?.[0];
  if (!genre && !topMood && !strongest) return [];
  const included = new Set();
  const artists = all.filter(entry => entry.kind === 'artist' && !heard.has(canonicalArtist(entry.title)));
  const lanes = [
    ['The 1990s timeline', item => item.activeDecades?.includes(1990), () => 'Active in the 1990s'],
    ['The R&B timeline', item => genre !== 'R&B' && genreEntries(item).some(tag => tag.genre === 'R&B'), () => 'Catalog genre: R&B'],
    ['Across the map', item => mainRegion && item.region && normalizeRegion(item.region) !== mainRegion, item => 'Catalog region: ' + item.region],
    ['Below the radar', item => [independent, 'Regional or Niche Recognition', 'Emerging Artist'].includes(artistRecognition(item.name).tier), item => 'Aux DNA recognition: ' + artistRecognition(item.name).tier],
    ['Same sensibility, different genre', item => genre && item.genre !== genre, item => 'Outside your leading genre: ' + item.genre],
    ['The contrast pick', item => genre && item.genre !== genre && !item.moods?.includes(topMood), item => 'A change from your usual ' + genre + ' lane'],
  ];
  return lanes.flatMap(([lane, eligible, label]) => {
    const candidates = artists.filter(entry => !included.has(entry.item.id) && eligible(entry.item)).map(entry => {
      const item = entry.item;
      const sameMood = topMood && item.moods?.includes(topMood);
      const sameStyle = recurringStyle && genreEntries(item).some(tag => tag.subgenre === recurringStyle);
      const assessed = strongest ? artistEditorial.get(canonicalArtist(entry.title))?.[strongest] : null;
      const editorialFit = assessed >= .7;
      const score = Number(Boolean(sameMood)) * 3 + Number(Boolean(sameStyle)) * 2 + Number(editorialFit) * 4 +
        Number(Boolean(item.genre === genre));
      return { entry, score, fit: editorialFit ? `Editorial artist assessment: ${axes[strongest].toLowerCase()}` :
        sameMood ? 'Shared mood tag: ' + topMood : sameStyle ? 'Shared subgenre: ' + recurringStyle : null };
    }).sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title));
    const pick = candidates[0];
    if (!pick) return [];
    included.add(pick.entry.item.id);
    return [{ ...record(pick.entry), lane, reason: [label(pick.entry.item), pick.fit ?? 'Exploratory suggestion'].join(' · '), evidence: pick.fit ? 'Catalog connection' : 'Exploratory' }];
  });
}

function analyze(profile) {
  const error = validateProfile(profile);
  if (error) return { error };
  const m = summarize(profile);
  const fraction = (map, predicate) => total([...share(map)].filter(([key]) => predicate(key)).map(([, value]) => value));
  const concentration = m.measure && m.frequency.size ? Math.max(...share(m.frequency).values()) : null;
  const strongestRepeat = Math.max(0, ...[...m.artistGroups.values()].map(group => group.size));
  const hits = [];
  const addMetric = (name, value, explanation, observed = m.rows.length, direct = observed, denominator = m.rows.length) => {
    const coverage = denominator ? percent(observed / denominator) : 0;
    const confidence = observed < 3 || value == null ? 'Unavailable' :
      observed >= 10 && coverage >= 70 && direct >= observed * .75 ? 'High' :
      observed >= 5 && coverage >= 40 ? 'Moderate' : 'Limited';
    hits.push({ name, value: confidence === 'Unavailable' ? null : percent(value), explanation, confidence,
      evidence: { observed, direct, denominator, coverage } });
  };
  const genreMix = share(m.genres);
  const genreRows = m.metadataCounts.genre;
  addMetric('Genre diversity', evenness(m.genres), 'Probability that two weighted picks come from different genres.', genreRows);
  if (concentration !== null) addMetric('Listening concentration', concentration,
    `Largest credited artist share of ${m.frequencyKind} ${m.measure}. Collaborations split their weight.`,
    m.kindCounts[m.frequencyKind], m.kindCounts[m.frequencyKind], m.kindCounts[m.frequencyKind]);
  const depths = ordered(new Map([...m.artistGroups].map(([name, picks]) => [name, picks.size])));
  const [deepArtist, depth = 0] = depths[0] ?? [];
  const media = m.kindCounts.song + m.kindCounts.album;
  const repeated = m.rows.filter(row => row.kind !== 'artist' && creditsFor(row).some(name => m.artistGroups.get(name)?.size >= 2)).length;
  addMetric('Artist loyalty', media ? repeated / media : null,
    'Share of submitted tracks and albums featuring an artist credited on at least two distinct picks. Measures catalog return within this sample.', media, media, media);
  const knownRecognitionWeight = total(m.tiers.values());
  const recognitionCoverage = knownRecognitionWeight > 0 ?
    percent(knownRecognitionWeight / (knownRecognitionWeight + m.unknownRecognitionWeight)) : 0;
  const recognitionRows = recognitionCoverage >= 30 ? m.metadataCounts.popularity : 0;
  addMetric('Mainstream familiarity', fraction(m.tiers, key => mainstream.has(key)),
    'Weighted share of assessed artist credits with major or global mainstream recognition.', recognitionRows);
  addMetric('Dedicated fanbase appreciation', fraction(m.tiers, key => key === 'Dedicated Fanbase'),
    'Weighted share of assessed credits with a dedicated following. This can coexist with mainstream listening.', recognitionRows);
  addMetric('Scene and regional appreciation', fraction(m.tiers, key => key === 'Established Genre Star' || key === 'Regional or Niche Recognition'),
    'Weighted share of assessed credits with established genre or regional recognition.', recognitionRows);
  const verifiedIndependent = m.tiers.has(independent);
  addMetric('Underground appreciation', verifiedIndependent ? fraction(m.tiers, key => key === independent) : null,
    'Supported underground or independent credits only. Unclassified names and scene stars do not count as underground.', recognitionRows);
  addMetric('Era diversity', evenness(m.eras), 'Evenness across decades among dated songs and albums.', m.dated);
  addMetric('Nostalgia', fraction(m.eras, decade => Number(decade.slice(0, 4)) < 2000), 'Share of dated picks released before 2000.', m.dated);
  addMetric('International rotation', evenness(m.regions), 'How evenly weighted picks span catalog regions. No home region is assumed.',
    m.metadataCounts.regions);
  addMetric('Musical versatility', evenness(m.styles), 'Variety across observed subgenres, including styles within the same genre.', m.metadataCounts.styles);
  for (const [key, label] of Object.entries(axes)) {
    const samples = m.axisEvidence[key];
    const chosen = samples.filter(item => item.kind === (m.kindCounts.song ? 'song' : m.kindCounts.album ? 'album' : 'artist'));
    const weight = total(chosen.map(item => item.weight));
    const direct = chosen.filter(item => item.direct).length;
    const count = m.kindCounts.song || m.kindCounts.album || m.kindCounts.artist;
    addMetric(label, weight ? total(chosen.map(item => item.value * item.weight)) / weight : null,
      `${direct} song assessments and ${chosen.length - direct} artist-based estimates. Unassessed picks are excluded.`,
      chosen.length, direct, count);
  }
  const creditWeights = m.artistEstimates.size ? m.artistEstimates : m.artists;
  addMetric('Artist variety', evenness(creditWeights), 'Evenness across credited artists within the available category.',
    creditWeights.size ? m.rows.length : 0);
  const metrics = Object.fromEntries(hits.map(item => [item.name, item.value]));
  const measuredTop = ordered(m.artistChart.size ? m.artistChart : creditWeights);
  const top = measuredTop.slice(0, 5).map(([name]) => name);
  const lead = top[0];
  const genre = ordered(m.genres)[0]?.[0];
  const mood = ordered(m.moods)[0]?.[0];
  const style = ordered(m.styles)[0]?.[0];
  const bestSong = m.rows.filter(row => row.kind === 'song' && row.plays !== undefined).sort((a, b) => b.plays - a.plays)[0];
  const collaborators = new Map();
  for (const row of m.rows.filter(row => row.kind === 'song')) {
    const credits = creditsFor(row).sort();
    for (let i = 0; i < credits.length; i++) for (const partner of credits.slice(i + 1)) add(collaborators, credits[i] + ' and ' + partner, 1);
  }
  const [pair, appearances] = ordered(collaborators)[0] ?? [];
  const genreShare = percent(genreMix.get(genre) ?? 0);
  const anchors = top.slice(0, 3).join(', ');
  const options = [
    ['The Melodic Storyteller', Math.min(metrics['Melodic preferences'], metrics['Storytelling appreciation']), `${anchors} anchor the rotation, and the available editorial evidence points to both melody and narrative.`],
    ['The Street Rap Specialist', percent(fraction(m.styles, key => /street|drill|trap/i.test(key))), `${style} leads the style mix. Your leading artists include ${anchors}.`],
    ['The Emotional Listener', metrics['Emotional rotation'], `The assessed rotation leans toward emotional expression, with ${lead} among its anchors.`],
    ['The Catalog Deep Diver', depth >= 4 ? 65 + Math.min(20, depth) : 0, `${deepArtist} appears on ${depth} distinct tracks or albums you supplied.`],
    ['The Underground Scout', metrics['Underground appreciation'], `${metrics['Underground appreciation']}% of popularity-tagged listening falls in the curated underground or independent tier.`],
    ['The Global Listener', metrics['International rotation'], `Your weighted listening spans ${m.regions.size} catalog regions, including ${ordered(m.regions).slice(0, 2).map(([name]) => name).join(' and ')}.`],
    ['The R&B Romantic', mood && /romantic|heartbreak/i.test(mood) ? percent(genreMix.get('R&B') ?? 0) : 0, `R&B and ${mood} lead the tagged mix, with ${lead} among your top artists.`],
    ['The Cultural Crossover', Math.min(metrics['International rotation'], metrics['Genre diversity']), `${genre} leads a rotation spanning ${m.genres.size} genres and ${m.regions.size} catalog regions.`],
    ['The Lyrical Purist', metrics['Lyrical preferences'], `Lyricism scores strongly among your assessed picks. Your leading artists include ${anchors}.`],
    ['The Mainstream Connoisseur', metrics['Mainstream familiarity'], `${metrics['Mainstream familiarity']}% of your popularity-tagged rotation is among major mainstream artists and global stars.`],
    ['The Genre Explorer', metrics['Genre diversity'], `${genre} accounts for ${genreShare}% of tagged listening across ${m.genres.size} genres.`],
    ['The Late-Night Curator', m.taggedMoods >= 3 ? percent(fraction(m.moods, key => /chill|late-night/i.test(key))) : 0, `${mood} leads the tagged mood mix, with ${lead} anchoring the rotation.`],
    ['The Loyalist', metrics['Artist loyalty'], `${repeated} submitted tracks or albums feature a repeat artist, led by ${deepArtist} on ${depth} picks.`],
    ['The Musical Historian', metrics.Nostalgia, `${metrics.Nostalgia}% of weighted dated listening is from before 2000.`],
  ].filter(([, score]) => score >= 55).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, , reason]) => ({ name, reason }));
  const detail = [
    { name: 'Artist variety', value: metrics['Artist variety'] },
    { name: 'Catalog exploration', value: media >= 3 && depth ? percent(depth / (depth + 4)) : null },
    { name: 'Genre breadth', value: metrics['Genre diversity'] },
  ];
  const scores = detail.filter(item => item.value != null);
  const overall = scores.length && (creditWeights.size || genreRows) ? Math.round(50 + .5 * total(scores.map(item => item.value)) / scores.length) : null;
  const commentary = [
    lead && (m.artistChart.size ? `${lead} leads your submitted artist chart.` : `${lead} leads the artist estimates from your submitted credits.`),
    bestSong && `“${bestSong.title}”${bestSong.artist ? ' by ' + bestSong.artist : ''} has the highest submitted song count at ${bestSong.plays} plays.`,
    depth >= 2 && `${deepArtist} appears on ${depth} distinct tracks or albums in this profile.`,
    genreRows >= 3 && `${genre} accounts for ${genreShare}% of catalog-tagged listening. ${style ? style + ' leads the subgenre mix.' : ''}`,
    m.artistChart.size && bestSong?.artist && canonicalArtist(bestSong.artist) !== canonicalArtist(lead) &&
      `Your leading artist is ${lead}, while your most-played submitted track is credited to ${bestSong.artist}.`,
    appearances >= 2 && `${pair} share credits on ${appearances} submitted songs.`,
    profile.roast && lead && `${lead} might have a reserved parking spot in your queue.`,
  ].filter(Boolean);
  const unavailable = hits.filter(item => item.value === null).map(item => `${item.name} has insufficient evidence.`);
  const artistMinutes = m.rows.filter(row => row.kind === 'artist' && row.minutes !== undefined);
  const leadMinutes = artistMinutes.find(row => canonicalArtist(row.title) === canonicalArtist(lead ?? ''))?.minutes;
  const songCounts = m.rows.filter(row => row.kind === 'song' && row.plays !== undefined);
  const leadShare = artistMinutes.length >= 5 && total(artistMinutes.map(row => row.minutes)) ?
    percent((leadMinutes ?? 0) / total(artistMinutes.map(row => row.minutes))) : null;
  const songShare = songCounts.length >= 5 && total(songCounts.map(row => row.plays)) ?
    percent(bestSong.plays / total(songCounts.map(row => row.plays))) : null;
  const narratives = [
    lead && leadMinutes !== undefined && {
      analyst: `${lead} led the artist chart with ${leadMinutes.toLocaleString('en-US')} reported minutes.`,
      hype: `${lead} headlined your rotation for ${leadMinutes.toLocaleString('en-US')} minutes.`,
      roast: `${lead} got ${leadMinutes.toLocaleString('en-US')} minutes. Send the invoice for your feature.`,
    },
    bestSong && {
      analyst: `“${bestSong.title}” led the submitted songs at ${bestSong.plays} plays${songShare !== null ? `, or ${songShare}% of counted plays` : ''}.`,
      hype: `“${bestSong.title}” went number one on your chart with ${bestSong.plays} plays.`,
      roast: `${bestSong.plays} plays of “${bestSong.title}.” The skip button was on leave.`,
    },
    depth >= 2 && {
      analyst: `${deepArtist} appears across ${depth} distinct tracks or albums, the widest catalog footprint in this profile.`,
      hype: `${depth} different picks with ${deepArtist}. You went past the obvious singles.`,
      roast: `You picked ${depth} different ${deepArtist} credits and called it browsing.`,
    },
    lead && m.artistChart.size && bestSong?.artist && canonicalArtist(bestSong.artist) !== canonicalArtist(lead) && {
      analyst: `${lead} led artist listening, while ${bestSong.artist} recorded your highest-played submitted song.`,
      hype: `${lead} owned the artist chart, but ${bestSong.artist} still walked away with the song crown.`,
      roast: `${lead} got the big stage. ${bestSong.artist} grabbed the trophy on the way out.`,
    },
    appearances >= 2 && {
      analyst: `${pair} share credits on ${appearances} submitted songs.`,
      hype: `${pair} were a winning combination on ${appearances} picks.`,
      roast: `${pair} linked up ${appearances} times in your list. Just name the duo already.`,
    },
    m.regions.size >= 2 && {
      analyst: `${ordered(m.regions)[1][0]} is the second-largest regional influence at ${percent(share(m.regions).get(ordered(m.regions)[1][0]))}% of tagged weight.`,
      hype: `Your rotation takes in ${m.regions.size} catalog regions, including ${ordered(m.regions)[1][0]}.`,
      roast: `${m.regions.size} catalog regions got the aux. The queue needed a travel agent.`,
    },
    genre && style && {
      analyst: `${genre} represents ${genreShare}% of the weighted genre evidence, with ${style} leading the subgenre mix.`,
      hype: `${style} is your signature lane, with ${genre} at ${genreShare}% of tagged listening.`,
      roast: `${style} took the front seat. ${genre} got ${genreShare}% of the tagged rotation and still asked for the aux.`,
    },
    metrics['Melodic preferences'] >= 70 && metrics['Storytelling appreciation'] >= 70 && {
      analyst: `Melody scored ${metrics['Melodic preferences']} and storytelling scored ${metrics['Storytelling appreciation']} on the assessed picks.`,
      hype: 'The hook and the story both carried weight in your rotation.',
      roast: 'You came for the hook and stayed for the plot.',
    },
  ].filter(Boolean);
  const voices = Object.fromEntries(['analyst', 'hype', 'roast'].map(voice => [voice, narratives.map(item => item[voice])]));
  const fingerprint = { version: 2, artists: distribution(creditWeights), songs: distribution(m.items.song),
    albums: distribution(m.items.album), genres: distribution(m.genres), subgenres: distribution(m.styles),
    moods: distribution(m.moods), regions: distribution(m.regions), eras: distribution(m.eras),
    characteristics: [...hits.map(({ name, value, confidence }) => ({ name, value, confidence })),
      { name: 'Catalog depth', value: media >= 3 ? percent(depth / (depth + 4)) : null, confidence: media >= 3 ? 'Measured sample' : 'Unavailable' },
      { name: 'Replay habits', value: songShare, confidence: songShare === null ? 'Unavailable' : 'Reported play counts' }],
    communityComparison: null };
  const describe = ({ row, credits, value, direct, styles }) => ({
    title: row.title, artist: row.artist, kind: row.kind, rank: row.rank, minutes: row.minutes, plays: row.plays,
    credits, styles: styles ?? m.annotated.find(item => item.row === row)?.styles ?? [],
    assessment: value == null ? undefined : percent(value), direct,
  });
  const explanations = {};
  const evidenceKey = row => row.match?.item.id ?? input.identity(row);
  const usedSongs = new Map();
  const usedArtists = new Map();
  const selectEvidence = (candidates, relevance, limit) => {
    const fresh = candidates.slice();
    const chosen = [];
    const seen = new Set();
    while (chosen.length < limit && fresh.length) {
      function score(item) {
        const artist = canonicalArtist(item.credits[0] ?? '');
        const key = evidenceKey(item.row);
        return relevance(item) / (1 + .4 * (usedSongs.get(key) ?? 0) + .22 * (usedArtists.get(artist) ?? 0));
      }
      fresh.sort((a, b) => score(b) - score(a));
      const item = fresh.shift();
      const artist = canonicalArtist(item.credits[0] ?? '');
      if (seen.has(artist)) continue;
      seen.add(artist);
      chosen.push(item);
      add(usedSongs, evidenceKey(item.row), 1);
      add(usedArtists, artist, 1);
    }
    return chosen;
  };
  for (const [key, name] of Object.entries(axes)) {
    const category = m.kindCounts.song ? 'song' : m.kindCounts.album ? 'album' : 'artist';
    const samples = m.axisEvidence[key].filter(item => item.kind === category);
    const maximum = Math.max(0, ...samples.map(item => item.value));
    const relevant = samples.filter(item => item.value >= maximum - .23);
    const examples = selectEvidence(relevant, item => item.value * 4 + Number(item.direct) * .65 + item.weight * .55, 3);
    const contrast = samples.filter(item => !examples.includes(item) && item.value < maximum - .16);
    examples.push(...selectEvidence(contrast, item => (maximum - item.value) * 3 + item.weight * .35, 1));
    const high = samples.reduce((best, item) => !best || item.value > best.value ? item : best, null);
    const low = samples.reduce((best, item) => !best || item.value < best.value ? item : best, null);
    const range = high && low && high.value !== low.value ?
      ` The assessments span ${percent(low.value)} for “${low.row.title}” to ${percent(high.value)} for “${high.row.title}.” Both contribute to the result.` : '';
    const styleNotes = examples.filter(item => !item.direct).slice(0, 3).map(item => {
      const artist = item.credits[0];
      const tags = artistEditorial.get(canonicalArtist(artist));
      const [strongest] = Object.entries(tags ?? {}).sort((a, b) => b[1] - a[1])[0] ?? [];
      return strongest && strongest !== key ? `${artist}’s strongest assessed trait is ${axes[strongest].toLowerCase()}.` : '';
    }).filter(Boolean);
    explanations[name] = {
      examples: examples.map(describe),
      balance: samples.length ? `The estimate uses ${samples.length} assessed picks. Higher-ranked or more-played picks can have more influence. Unassessed picks stay out of the average.${range}` :
        'There is no supported editorial evidence for this trait in the active listening category.',
      connections: [...new Set(styleNotes)],
    };
  }
  const find = predicate => selectEvidence(m.annotated.filter(predicate), item => 1 + item.weight, 3).map(describe);
  const mostConcentrated = ordered(m.frequency)[0]?.[0];
  const groups = [
    ['Genre diversity', item => item.genres.length, distribution(m.genres)],
    ['Musical versatility', item => item.styles.length, distribution(m.styles)],
    ['International rotation', item => item.regions.length, distribution(m.regions)],
    ['Mainstream familiarity', item => item.tiers.some(tier => mainstream.has(tier)), distribution(m.tiers)],
    ['Dedicated fanbase appreciation', item => item.tiers.includes('Dedicated Fanbase'), distribution(m.tiers)],
    ['Scene and regional appreciation', item => item.tiers.includes('Established Genre Star') || item.tiers.includes('Regional or Niche Recognition'), distribution(m.tiers)],
    ['Underground appreciation', item => item.tiers.includes(independent), distribution(m.tiers)],
    ['Era diversity', item => item.year, distribution(m.eras)],
    ['Nostalgia', item => item.year && item.year < 2000, distribution(m.eras)],
    ['Artist loyalty', item => item.row.kind !== 'artist' && item.credits.some(name => m.artistGroups.get(name)?.size > 1), []],
    ['Artist variety', item => item.credits.length && item.row.kind === (m.artistEstimates.size ? m.estimateBasis : 'artist'), distribution(creditWeights)],
    ['Catalog depth', item => item.row.kind !== 'artist' && item.credits.includes(deepArtist), []],
    ['Replay habits', item => item.row === bestSong, []],
    ['Listening concentration', item => item.row.kind === m.frequencyKind && item.credits.some(name =>
      canonicalArtist(name) === mostConcentrated), []],
  ];
  for (const [name, predicate, breakdown] of groups) {
    const details = breakdown.slice(0, 3).map(item => `${item.name} ${item.value}%`).join(' · ');
    explanations[name] = { examples: find(predicate), balance: details ? `Weighted breakdown · ${details}.` :
      name === 'Catalog depth' && deepArtist ? `${deepArtist} appears on ${depth} distinct submitted tracks or albums.` :
        name === 'Replay habits' && songShare != null ? `The leading song accounts for ${songShare}% of submitted song plays with known counts.` : '' };
  }
  const chart = m.rows.filter(row => row.kind === 'artist' && (row.rank || row.minutes > 0));
  const depthByArtist = new Map([...m.artistGroups].map(([name, picks]) => [canonicalArtist(name), picks.size]));
  const standout = [];
  const chartOrder = (a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || (b.minutes ?? 0) - (a.minutes ?? 0);
  for (const row of chart.slice().sort(chartOrder)) {
    const info = artistRecognition(row.title);
    if (!specialized.has(info.tier)) continue;
    const outranks = chart.filter(other => (other.recap ?? '') === (row.recap ?? '') &&
      (row.rank && other.rank ? row.rank < other.rank : row.minutes > other.minutes) &&
      mainstream.has(artistRecognition(other.title).tier)).sort(chartOrder).slice(0, 2).map(other => other.title);
    const creditCount = depthByArtist.get(canonicalArtist(row.title)) ?? 0;
    if (row.rank > 20 && !outranks.length && creditCount < 3 || standout.some(item => canonicalArtist(item.name) === canonicalArtist(row.title))) continue;
    standout.push({ ...info, rank: row.rank, minutes: row.minutes, outranks, creditCount });
    if (standout.length === 5) break;
  }
  for (const [name, creditCount] of depths) {
    if (standout.length === 5 || creditCount < 2) break;
    const info = artistRecognition(name);
    if (specialized.has(info.tier) && !standout.some(item => canonicalArtist(item.name) === canonicalArtist(name))) {
      standout.push({ ...info, outranks: [], creditCount });
    }
  }
  const taggedGenres = distribution(m.genres);
  const alternateGenre = taggedGenres[1]?.value >= 6 ? taggedGenres[1].name : null;
  const specialist = standout[0];
  const contrastingArtist = chart.slice().sort(chartOrder).find(row => {
    const info = artistRecognition(row.title);
    return row.rank <= 20 && info.genre && info.genre !== genre && info.tier === 'Established Genre Star';
  });
  const major = top.find(name => mainstream.has(artistRecognition(name).tier));
  const verdict = [
    major && specialist ? `${major} is a familiar anchor, and ${specialist.name}${specialist.rank ? ` sits at #${specialist.rank} on your own chart` : ' keeps showing up deeper in your picks'}.` :
      specialist ? `${specialist.name} helps define this rotation through ${specialist.scene ?? 'a scene with its own following'}.` : genre ? `${genre} sets the baseline for this rotation.` : null,
    specialist?.outranks.length ? `${specialist.name} sits ahead of ${specialist.outranks.join(' and ')} here${specialist.minutes != null ? ` with ${specialist.minutes.toLocaleString('en-US')} reported minutes` : ''}.` : null,
    contrastingArtist ? `${contrastingArtist.title} brings ${artistRecognition(contrastingArtist.title).genre} into the artist chart at #${contrastingArtist.rank}.` :
      alternateGenre && genre ? `${genre} leads, with ${alternateGenre} accounting for ${taggedGenres[1].value}% of the tagged mix.` : null,
    depth >= 3 ? `${deepArtist} also turns up on ${depth} distinct tracks or albums, so the story goes deeper than the artist chart.` : null,
  ].filter(Boolean).join(' ');
  const earned = require('./aux-dna-awards')({ metrics, rows: m.rows, lead, depth, deepArtist, leadShare, bestSong,
    songShare, genre, genreShare, genres: m.genres.size, styles: m.styles.size, regions: m.regions.size, moods: distribution(m.moods),
    repeated, pair, appearances });
  const favorites = Object.fromEntries(input.kinds.map(kind => [kind, m.rows.filter(row => row.kind === kind)
    .map(row => ({ ...(row.match ? record(row.match) : {}), kind, title: row.title, artist: row.artist ?? row.match?.artist.name,
      rank: row.rank, plays: row.plays, minutes: row.minutes }))]));
  const inferred = ordered(m.artistEstimates).slice(0, input.limits.artist);
  const frequencyTotals = Object.fromEntries(input.kinds.map(kind => [kind, Object.fromEntries(['plays', 'minutes'].flatMap(key => {
    const measured = m.rows.filter(row => row.kind === kind && row[key] !== undefined);
    return measured.length ? [[key, { total: total(measured.map(row => row[key])), entries: measured.length }]] : [];
  }))]));
  const confidence = !scores.length ? 'Limited evidence for a rating' :
    m.rows.length >= 10 && m.measure && m.metadataCounts.genre >= m.rows.length / 2 ? 'Listening and metadata evidence' :
    m.measure ? 'Measured listening sample' : 'Based on available rankings and credits';
  return { completeness: m.complete, confidence,
    counts: m.kindCounts, matched: m.resolved, picks: m.rows.length, submitted: profile.rows.length,
    metadataCounts: m.metadataCounts, frequencyTotals, artistEstimateSource: m.estimateBasis,
    overall, components: detail, metrics: hits, archetypes: options, commentary, favorites, topArtists: top, fingerprint, explanations, artistSurprises: require('./aux-dna-artist-surprises')(m.annotated, artistRecognition, canonicalArtist,
      key => knownArtists.has(key) ? record(knownArtists.get(key)).artwork : undefined),
    discoveries: require('./aux-dna-discoveries')(m.annotated, artistRecognition, canonicalArtist), recognition: { version: 2, tiers: distribution(m.tiers),
      classifiedWeight: recognitionCoverage,
      standout, verdict }, awards: earned, voices,
    spotlight: lead ? (knownArtists.has(canonicalArtist(lead)) ? record(knownArtists.get(canonicalArtist(lead))) : { title: lead }) : null,
    topArtistCards: inferred.map(([title]) => {
      const found = knownArtists.get(canonicalArtist(title));
      return found ? record(found) : { title };
    }),
    genres: distribution(m.genres), moods: m.taggedMoods >= 3 ? distribution(m.moods) : [],
    eras: m.dated >= 3 ? distribution(m.eras) : [], unavailable,
    listening: { reportedMinutes: profile.minutes, reportedPlays: profile.plays, frequencyField: m.measure, frequencyCategory: m.frequencyKind },
    recommendations: recommendations(m), alternate: alternateUniverse(m) };
}

const compatibilityLabel = score => score >= 96 ? 'Musical Soulmates' : score >= 85 ? 'Certified Aux Partners' :
  score >= 70 ? 'Same Rotation, Different Favorites' : score >= 55 ? 'Road Trip Compatible' :
    score >= 40 ? 'Opposites Attract' : score >= 25 ? 'Aux Cord Rivals' : 'Keep Your Playlists Separate';
const artistWeights = model => {
  const weights = new Map();
  model.artists.forEach((weight, name) => add(weights, input.normalize(name), weight));
  return share(weights);
};
function recognitionDistribution(model) {
  const classified = total(model.tiers.values());
  return model.metadataCounts.popularity >= 3 && classified >= .3 * (classified + model.unknownRecognitionWeight)
    ? share(model.tiers) : new Map();
}

function comparison(a, b) {
  const l = artistWeights(a);
  const r = artistWeights(b);
  const fields = [
    ['Artists', 25, l, r], ['Songs', 20, share(a.items.song), share(b.items.song)],
    ['Albums', 10, share(a.items.album), share(b.items.album)],
    ['Genres', 10, share(a.genres), share(b.genres)],
    ['Subgenres', 8, share(a.styles), share(b.styles)],
    ['Moods', 7, a.taggedMoods >= 3 ? share(a.moods) : new Map(), b.taggedMoods >= 3 ? share(b.moods) : new Map()],
    ['Eras', 5, a.dated >= 3 ? share(a.eras) : new Map(), b.dated >= 3 ? share(b.eras) : new Map()],
    ['Popularity tiers', 5, recognitionDistribution(a), recognitionDistribution(b)],
  ];
  const components = fields.filter(([, , left, right]) => left.size && right.size)
    .map(([name, weight, left, right]) => ({ name, weight, similarity: overlap(left, right) }));
  const axisAverage = items => total(items.map(item => item.value * item.weight)) / total(items.map(item => item.weight));
  const sharedAxes = Object.keys(axes).filter(key => a.axisEvidence[key].length >= 3 && b.axisEvidence[key].length >= 3);
  if (sharedAxes.length) components.push({ name: 'Musical characteristics', weight: 7,
    similarity: 1 - total(sharedAxes.map(key => Math.abs(axisAverage(a.axisEvidence[key]) - axisAverage(b.axisEvidence[key])))) / sharedAxes.length });
  const chartDepth = model => Math.max(0, ...[...model.artistGroups.values()].map(group => group.size));
  if ([a, b].every(model => model.kindCounts.song + model.kindCounts.album >= 3)) {
    const depthScore = model => chartDepth(model) / (chartDepth(model) + 4);
    components.push({ name: 'Catalog exploration', weight: 3, similarity: 1 - Math.abs(depthScore(a) - depthScore(b)) });
  }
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
  const sharedAlbums = common(a.items.album, b.items.album).map(id => a.titles.get(id) ?? b.titles.get(id));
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
    sharedArtists, sharedSongs, sharedAlbums, sharedGenres, sharedSubgenres: common(a.styles, b.styles), sharedMoods: common(a.moods, b.moods),
    unique: [ordered(l).filter(([key]) => !r.has(key)).slice(0, 5).map(([key]) => names.get(key)),
      ordered(r).filter(([key]) => !l.has(key)).slice(0, 5).map(([key]) => names.get(key))],
    similarities: [...components].sort((x, y) => y.similarity - x.similarity).slice(0, 2).map(item => item.name),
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
module.exports = { artistRecognition, analyze, compare, match };
