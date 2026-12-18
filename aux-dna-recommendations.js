'use strict';

const { all, input, canonicalArtist, record } = require('./aux-dna');
const curated = require('./data/aux-dna-recommendations.json');
const profiles = new Map(Object.entries(curated).map(([name, item]) => [canonicalArtist(name), { name, ...item }]));
const artists = new Map(all.filter(entry => entry.kind === 'artist').map(entry => [canonicalArtist(entry.title), entry]));
const library = [...all.filter(entry => entry.kind === 'song').map(entry => ({ ...record(entry), artistId: entry.artist.id, year: entry.item.year })),
  ...require('./data/listening-tracks.json')];
const songKey = title => input.normalize(title
  .replace(/\s*[(\[]\s*(?:feat\.?|ft\.?|featuring)\b.*$/i, '')
  .replace(/\s*(?:[(\[]| - )\s*(?:\d{4}\s+)?remaster(?:ed)?\b.*$/i, ''));
const add = (map, key, value) => map.set(key, (map.get(key) ?? 0) + value);
const smallerTiers = ['Dedicated Fanbase', 'Regional or Niche Recognition', 'Emerging Artist', 'Underground or Independent Discovery'];

function starterFor(profile, heard, accept = () => true, tracks = profile.tracks) {
  const key = canonicalArtist(profile.name);
  const artist = artists.get(key);
  for (const track of tracks) {
    const title = typeof track === 'string' ? track : track.title;
    if (heard.get(key)?.has(songKey(title))) continue;
    const entry = artist && library.find(item => item.artistId === artist.item.id && input.normalize(item.title) === input.normalize(title));
    const verified = entry ?? (typeof track === 'object' && track.source ? track : null);
    if (verified && accept(verified)) return { ...verified, id: verified.id ?? 'aux-starter-' + key + '-' + songKey(title),
      kind: 'song', title: verified.title, artist: profile.name };
  }
  return null;
}

function recommend(model, recognition) {
  const totals = new Map();
  for (const item of model.annotated) if (item.credits.length) add(totals, item.row.kind, item.weight);
  const taste = new Map();
  const heard = new Map();
  const categoryWeight = { artist: .5, song: .4, album: .1 };
  const available = [...totals.keys()].reduce((sum, kind) => sum + categoryWeight[kind], 0);
  for (const { row, credits, weight } of model.annotated) for (const name of credits) {
    const key = canonicalArtist(name);
    add(taste, key, weight / totals.get(row.kind) * categoryWeight[row.kind] / available / credits.length);
    if (row.kind === 'song') {
      if (!heard.has(key)) heard.set(key, new Set());
      heard.get(key).add(songKey(row.title));
    }
  }
  const anchors = [...taste].filter(([key]) => profiles.has(key)).sort((a, b) => b[1] - a[1]);
  const laneWeights = new Map();
  for (const [key, weight] of anchors) add(laneWeights, profiles.get(key).lane, weight);
  const [leading] = [...laneWeights].sort((a, b) => b[1] - a[1])[0] ?? [];
  if (!leading || anchors.reduce((sum, [, weight]) => sum + weight, 0) < .2) return { recommendations: [], alternate: [] };

  const candidates = [...profiles].filter(([key]) => !taste.has(key)).flatMap(([key, profile]) => {
    const starter = starterFor(profile, heard);
    if (!starter) return [];
    const matches = anchors.flatMap(([anchor, weight]) => {
      const related = profiles.get(anchor);
      const styles = profile.styles.filter(style => related.styles.includes(style));
      const score = styles.length ? weight * (styles.length === 1 ? .65 : 1) : 0;
      return score ? [{ related, styles, score }] : [];
    }).sort((a, b) => b.score - a.score);
    const score = matches.reduce((sum, item) => sum + item.score, 0);
    return score >= .065 ? [{ key, profile, starter, matches, score }] : [];
  }).sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));

  const used = new Set();
  function card(candidate, category, kind = 'artist', starter = candidate.starter) {
    const { key, profile, matches } = candidate;
    const artist = artists.get(key);
    const [best, second] = matches;
    const supporting = second?.styles.includes(best.styles[0]) ? ` and ${second.related.name}` : '';
    return { ...(artist ? record(artist) : { id: 'aux-rec-' + key }), ...(kind === 'song' ? starter : {}),
      kind, title: kind === 'song' ? starter.title : profile.name, category,
      reason: `If you come back to ${best.related.name}${supporting} for ${best.styles[0]}, try ${profile.name}.`,
      ...(kind === 'artist' ? { starter } : {}) };
  }
  const recommendations = [];
  function choose(category, predicate, kind) {
    const candidate = candidates.find(item => !used.has(item.key) && predicate(item));
    if (!candidate) return;
    used.add(candidate.key);
    recommendations.push(card(candidate, category, kind));
  }

  choose('You Might Mess With This', item => item.profile.lane === leading && item.score >= .12);
  choose('Let Me Put You On', item => item.profile.lane === leading && item.score >= .09 &&
    smallerTiers.includes(recognition(item.profile.name).tier));
  for (const [key, weight] of anchors) {
    if (weight < .08) break;
    const profile = profiles.get(key);
    const song = starterFor(profile, heard, undefined, profile.albumCuts ?? []);
    if (!song) continue;
    recommendations.push({ ...song, category: 'Dig Deeper',
      reason: `${profile.name} carries real weight in your rotation. This catalog cut didn’t appear in your import.` });
    break;
  }
  choose('Trust Me on This One', item => item.profile.lane !== leading && item.score >= .09);
  choose('Your Next Rotation Addition', item => item.profile.lane === leading && item.score >= .09, 'song');

  const alternate = [];
  const routes = [
    ['If you grew up on 2000s music', item => starterFor(item.profile, heard, track => track.year >= 2000 && track.year <= 2009)],
    ['If you leaned into your R&B side', item => item.profile.lane === 'R&B' && (leading !== 'R&B' || item.profile.styles.includes('rhythmic contemporary R&B')) && item.starter],
    ['If you explored your Caribbean or African side', item => ['Afrobeats', 'Kompa', 'Dancehall'].includes(item.profile.lane) && item.starter],
    ['If you went deeper into independent rap', item => item.profile.lane === 'underground rap' && item.starter],
    ['If you traded melody for street storytelling', item => leading === 'melodic rap' && ['Southern rap', 'East Coast rap'].includes(item.profile.lane) &&
      item.matches.some(match => match.styles.some(style => style.includes('storytelling'))) && item.starter],
  ];
  for (const [lane, qualify] of routes) {
    for (const item of candidates) {
      if (used.has(item.key)) continue;
      const starter = qualify(item);
      if (!starter) continue;
      used.add(item.key);
      alternate.push({ ...card(item, lane, 'artist', starter), lane });
      break;
    }
  }
  return { recommendations, alternate };
}

module.exports = recommend;
