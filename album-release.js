'use strict';

const studio = require('./dream-album');
const { isDeepStrictEqual } = require('node:util');
const { validateProject, projectCatalog } = require('./album-project');
const rules = require('./public/album-rules');

const executives = [
  ['Commercial Executive', 'Mainstream listeners', 'Reach a broader market', 'Radio', 'Major commercial campaign', 'Glass Marquee'],
  ['Artistic Visionary', 'Experimental listeners', 'Prioritize artistic expression', 'Listening parties', 'Surprise drop', 'Light in the Room'],
  ['Underground Purist', 'Underground listeners', 'Build a grassroots following', 'Grassroots', 'Independent grassroots release', 'Pressed in the Basement'],
  ['Superstar Collector', 'Pop enthusiasts', 'Serve the core', 'Fanbase engagement', 'Traditional promotional rollout', 'City of Headliners'],
  ['Budget Genius', 'Core artist fanbase', 'Serve the core', 'Fanbase engagement', 'Independent grassroots release', 'Late Fees'],
  ['Experimental Producer', 'International listeners', 'Cross into another genre', 'International', 'Surprise drop', 'Other Frequencies'],
  ['Hitmaking Specialist', 'Club and party crowds', 'Reach a broader market', 'Music video', 'Singles-first rollout', 'Out Past Midnight'],
  ['Storytelling Specialist', 'Hip-hop purists', 'Balance two audiences', 'Listening parties', 'Traditional promotional rollout', 'What We Kept'],
];

const identities = [
  ['Avery Sterling', 'Marquee Records', 'Gold', 'Hooks first, then a campaign big enough to put them everywhere.'],
  ['Morgan Vale', 'Soft Focus', 'Amethyst', 'Build an album critics want to revisit.'],
  ['Ellis Moss', 'Basement Press', 'Ocean', 'Earn loyalty through a distinct sound and grassroots promotion.'],
  ['Jules Sterling', 'Crownline', 'Ruby', 'Build around headlining talent and a recognizable voice.'],
  ['Remy Ledger', 'In the Black', 'Gold', 'Save on talent where possible and spend where the record benefits.'],
  ['Sasha Echo', 'Signal Works', 'Amethyst', 'Take creative risks and give listeners a reason to discover a new sound.'],
  ['Dani Tempo', 'After Midnight', 'Ruby', 'Give clubs a single that can anchor the entire campaign.'],
  ['Cameron Page', 'Chapter House', 'Ocean', 'Make sequencing and songwriting do the talking.'],
];

function seeded(seed) {
  let state = 2166136261;
  for (const character of seed) state = Math.imul(state ^ character.charCodeAt(0), 16777619);
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function byScore(items, score) {
  return items.map(item => ({ item, score: score(item) })).sort((a, b) => b.score - a.score).map(({ item }) => item);
}

function buildCpu(settings, catalog, profile, random) {
  const [personality, audience, expansion, campaign, release, title] = profile;
  const secondary = ['Generational Heartbreak', 'R&B Classic'].includes(settings.challenge) ? 'Heartbreak listeners' :
    settings.challenge === 'Gospel Masterpiece' ? 'Gospel listeners' :
      settings.challenge === 'Global Crossover' ? 'International listeners' : 'General music listeners';
  const p = { ...rules.newProject(audience, secondary === audience ? '' : secondary), title, expansion, campaign, release };
  const budget = rules.budgetFor(settings.budget);
  const envelope = Number.isFinite(budget) ? budget : 150;
  const preferences = [...rules.challenges[settings.challenge], ...rules.audiences[audience][0]];
  p.direction = rules.recommendedDirection(preferences);
  p.secondaryDirection = personality === 'Experimental Producer' && p.direction !== 'Experimental' ? 'Experimental' : '';
  const favoriteGenres = rules.audiences[audience][2] ?? [];
  const artists = [...catalog.artists.values()];
  const length = settings.length;
  const mandatory = rules.foundation(length);
  const leads = artists.filter(artist => rules.artistCost(artist) + 4 + mandatory <= budget);
  const { traits } = rules;
  const leadScore = artist => rules.mean(preferences.map(key => artist.ratings[traits[key]] ?? 75)) +
    (rules.genresFor(artist).some(genre => favoriteGenres.includes(genre)) ? 5 : 0) -
    rules.artistCost(artist) / (personality === 'Budget Genius' ? 1.6 : envelope < 70 ? 2.6 : 7.5) +
    (personality === 'Superstar Collector' ? .34 * artist.ratings['Commercial appeal'] : 0) + random() * 6;
  const lead = byScore(leads, leadScore)[0];
  p.lead = lead.id;
  const room = envelope - rules.artistCost(lead) - mandatory;
  const productionKeys = preferences.map(key => ({ production: 'quality', emotion: 'atmosphere', creativity: 'experiment',
    hooks: 'commercial', versatility: 'versatility', cohesion: 'cohesion' })[key]).filter(Boolean);
  const rankedProducers = byScore([...catalog.producers.values()].filter(producer => rules.producerCost(producer) <= room),
    producer => .5 * producer.skills.quality + .35 * rules.mean((productionKeys.length ? productionKeys : ['cohesion'])
      .map(key => producer.skills[key])) + (producer.genres.some(genre => rules.genresFor(lead).includes(genre)) ? 14 : 0) -
      rules.producerCost(producer) * (personality === 'Budget Genius' ? 1.4 : budget < 70 ? .85 : .4));
  p.producers = [rankedProducers[0].id];
  p.executive = p.producers[0];
  if (room >= 30 && ['Experimental Producer', 'Artistic Visionary', 'Superstar Collector'].includes(personality)) {
    const extra = rankedProducers.find(producer => producer.id !== p.executive && rules.producerCost(producer, 'Five-track package') + rules.producerCost(rankedProducers[0]) < room * .64);
    if (extra) p.producers.push(extra.id);
  }
  let remaining = envelope - rules.artistCost(lead) -
    p.producers.reduce((sum, id) => sum + rules.producerCost(catalog.producers.get(id), rules.producerPlan(p, id)), 0) - mandatory;
  const guest = byScore(artists.filter(artist => artist.id !== p.lead && rules.artistCost(artist, true) <= remaining * .39),
    artist => rules.mean(preferences.map(key => artist.ratings[traits[key]] ?? 75)) +
      (expansion === 'Cross into another genre' && artist.genre !== lead.genre ? 9 : 0) -
      rules.artistCost(artist, true) / 5)[0];
  if (guest && !['Underground Purist', 'Budget Genius', 'Storytelling Specialist'].includes(personality)) {
    p.features.push(guest.id);
    remaining -= rules.artistCost(guest, true);
  }
  p.tracks = rules.generatedTracks(settings, p);
  if (length >= 23) p.discBreak = Math.floor(length / 2);
  const pool = Math.floor(remaining * (personality === 'Commercial Executive' ? .25 : .52));
  const priorities = [...p.tracks].sort((a, b) => Number(b.purpose === 'Lead single') - Number(a.purpose === 'Lead single') ||
    Number(b.purpose === 'Emotional centerpiece' || b.purpose === 'Lyrical showcase') -
      Number(a.purpose === 'Emotional centerpiece' || a.purpose === 'Lyrical showcase'));
  for (let i = 0; i < pool; i++) priorities[i % priorities.length].investment++;
  remaining -= pool;
  const projection = rules.projectAlbum(p, catalog, settings);
  p.single = projection.receptions[audience].strongest;
  p.secondSingle = ['Commercial Executive', 'Hitmaking Specialist'].includes(personality) && p.single !== 1 ? 1 : null;
  p.marketing = Math.min(35, Math.floor(remaining * (personality === 'Commercial Executive' ? .46 : .24)));
  p.video = Math.min(30, Math.floor(remaining * (campaign === 'Music video' ? .26 : .09)));
  p.campaignSpend = Math.min(28, Math.floor(remaining * (personality === 'Commercial Executive' ? .24 : .15)));
  p.artwork = Math.min(10, Math.floor(remaining * .07));
  p.cover = Object.keys(rules.palettes)[Math.floor(random() * 4)];
  return p;
}

function bestValue(project, catalog, settings, projected) {
  const impact = (track, alternate) => {
    const score = rules.trackProjection(project, alternate, catalog, settings);
    return rules.mean(['production', 'emotion', 'lyricism', 'creativity', 'replay'].map(key => track[key] - score[key]));
  };
  const acquisitions = project.features.map(id => {
    const artist = catalog.artists.get(id);
    const gain = project.tracks.reduce((sum, track, i) => sum + (track.feature === id ?
      impact(projected.tracks[i], { ...track, feature: '' }) : 0), 0);
    return { name: artist.name, cost: rules.featureCost(artist, rules.featurePlan(project, id)), gain };
  });
  const baseline = [...catalog.producers.values()].find(producer => producer.name === 'House studio team');
  project.producers.filter(id => id !== baseline.id).forEach(id => {
    const producer = catalog.producers.get(id);
    const gain = project.tracks.reduce((sum, track, i) => sum + (track.producer === id ?
      impact(projected.tracks[i], { ...track, producer: baseline.id }) : 0), 0);
    acquisitions.push({ name: producer.name, cost: Math.ceil(rules.producerCost(producer, rules.producerPlan(project, id)) * (project.event ? .82 : 1)), gain });
  });
  const best = acquisitions.filter(item => item.gain >= 1).sort((a, b) => b.gain / b.cost - a.gain / a.cost)[0];
  return best ? { ...best, gain: Math.round(best.gain) } : null;
}

function review(project, settings, catalog, random) {
  const estimate = rules.projectAlbum(project, catalog, settings);
  const swing = () => Math.floor(random() * 5) - 2;
  const dimensions = { production: estimate.averages.production, lyricism: estimate.averages.lyricism,
    emotion: estimate.averages.emotion, replay: estimate.averages.replay, cohesion: estimate.cohesion,
    creativity: estimate.averages.creativity, commercial: estimate.reach, challenge: estimate.challenge };
  const receptions = Object.fromEntries(Object.entries(estimate.receptions).map(([label, entry]) =>
    [label, { ...entry, satisfaction: rules.round(entry.satisfaction + swing()) }]));
  const primary = receptions[project.audience];
  const secondary = receptions[project.secondaryAudience];
  const target = rules.round(secondary ? primary.satisfaction * .73 + secondary.satisfaction * .27 : primary.satisfaction);
  const challenge = rules.round(estimate.challenge + swing());
  const scoreBreakdown = rules.competitiveBreakdown(challenge, target, estimate.creative, estimate.trackExecution, settings);
  const overall = rules.round(Object.values(scoreBreakdown).reduce((sum, part) => sum + part, 0));
  const reach = rules.round(estimate.reach + swing());
  const streams = Math.round((reach / 100) ** 2.55 * (1.3 + primary.size / 50) * (1 + Math.min(.22, Math.max(0, project.tracks.length - 7) * .012) * estimate.sequence / 100) * 3500000 / 1000) * 1000;
  const sales = Math.round(streams / (100 + primary.replay) * (.52 + reach / 155));
  const chart = Math.max(1, Math.round(103 - reach * .99 - target * .055));
  const strongest = Object.entries(dimensions).sort((a, b) => b[1] - a[1]);
  const lead = catalog.artists.get(project.lead);
  const hits = estimate.tracks.map(track => track.overall);
  const raw = new Set([project.audience, project.secondaryAudience, 'Core artist fanbase', 'Mainstream listeners']);
  const surprise = Object.keys(receptions).filter(audience => !raw.has(audience))
    .sort((a, b) => receptions[b].satisfaction - receptions[a].satisfaction)[0];
  const title = reach >= 84 && overall >= 83 ? 'A commercial monster' : target >= 88 && project.audience === 'Underground listeners' ?
    'An underground favorite' : overall >= 92 ? 'You created a classic' : estimate.critic >= 89 ? 'The critics love it' :
      target >= 85 && primary.retention >= 86 ? 'A cult classic in the making' : 'The potential was there';
  return { project: { ...project, title: project.title.trim() }, title, overall, challenge, target, reach, scoreBreakdown, value: estimate.value, trackExecution: estimate.trackExecution,
    creative: estimate.creative, critic: rules.round(estimate.critic + swing()), fan: rules.round(.77 * target + .23 * primary.retention),
    sequence: estimate.sequence, dimensions, receptions, retention: estimate.retention, expansion: estimate.expansion,
    tracks: estimate.tracks, best: hits.indexOf(Math.max(...hits)), weakest: hits.indexOf(Math.min(...hits)), surprise,
    strengths: strongest.slice(0, 2).map(([key]) => key), weakness: strongest.at(-1)[0], streams, sales, chart,
    lead: { name: lead.name, genre: lead.genre, commercialAppeal: lead.ratings['Commercial appeal'], artwork: lead.resultArtwork ?? lead.artwork },
    producers: project.producers.map(id => catalog.producers.get(id).name),
    executive: catalog.producers.get(project.executive).name,
    bestValue: bestValue(project, catalog, settings, estimate),
    features: project.features.map(id => catalog.artists.get(id).name),
    credits: project.tracks.map(track => ({ producer: catalog.producers.get(track.producer).name,
      feature: track.feature ? catalog.artists.get(track.feature).name : null })), spending: rules.spending(project, catalog) };
}

function compete(albums) {
  const feature = album => Math.max(-1, ...album.tracks.filter((_, i) => album.project.tracks[i].feature).map(track => track.overall));
  const metrics = {
    'Best intro': album => album.project.tracks[0].purpose === 'Intro' ? album.tracks[0].overall : album.tracks[0].overall * .92,
    'Best single': album => album.tracks[album.project.single].hooks,
    'Best feature': feature,
    'Best songwriting': album => rules.mean([album.dimensions.lyricism, ...album.tracks.map(track => track.storytelling)]),
    'Best audience reception': album => album.target,
    'Best production': album => album.dimensions.production,
    'Best emotional track': album => Math.max(...album.tracks.map(track => track.emotion)),
    'Best sequencing': album => album.sequence,
    'Best overall album': album => album.overall,
    'Best challenge execution': album => album.challenge,
  };
  return Object.entries(metrics).flatMap(([category, score]) => {
    const scores = albums.map(score);
    const best = Math.max(...scores);
    return best < 0 ? [] : [{ category, winners: scores.flatMap((score, i) => score === best ? [i] : []), score: rules.round(best) }];
  });
}

function rivalPlans(settings, seed, catalog) {
  const random = seeded(seed);
  const budget = rules.budgetFor(settings.budget);
  const minLead = Math.min(...[...catalog.artists.values()].map(artist => rules.artistCost(artist)));
  const length = rules.lengths.filter(n => minLead + rules.foundation(n) + 4 <= budget)
    .sort((a, b) => Math.abs(a - settings.length) - Math.abs(b - settings.length))[0];
  return byScore(executives, () => random()).slice(0, settings.cpus).map(profile => {
    const [name, label, palette, philosophy] = identities[executives.indexOf(profile)];
    const project = buildCpu({ ...settings, length }, catalog, profile, random);
    return { project, identity: { name, label, palette, philosophy, personality: profile[0] } };
  });
}

function scoutRivals(settings, seed) {
  if (!settings.cpus) return [];
  const catalog = projectCatalog(settings);
  return rivalPlans(settings, seed, catalog).map(({ project, identity }) => {
    const lead = catalog.artists.get(project.lead);
    const forecast = rules.projectAlbum(project, catalog, settings);
    const rank = ['production', 'lyricism', 'emotion', 'creativity', 'replay'].sort((a, b) => forecast.averages[b] - forecast.averages[a]);
    return { ...identity, title: project.title, audience: project.audience, cover: project.cover,
      lead: { name: lead.name, artwork: lead.resultArtwork ?? lead.artwork, tier: lead.popularity },
      producers: project.producers.map(id => catalog.producers.get(id).name),
      features: project.features.map(id => catalog.artists.get(id).name),
      direction: project.direction, tracks: project.tracks.length,
      promotion: project.marketing + project.campaignSpend + project.video, strategy: project.release,
      reach: forecast.reach, hype: rules.round(.29 * lead.ratings['Commercial appeal'] + .26 * forecast.target + .45 * forecast.reach),
      strength: rank[0], weakness: rank.at(-1) };
  });
}

function releaseAlbums(body) {
  if (!studio.allowed(body, ['settings', 'projects', 'seed', 'votes']) || typeof body.seed !== 'string' ||
      !/^[a-f0-9]{16}$/.test(body.seed)) return { error: 'Send a valid studio project and release draw.' };
  const { settings, projects, seed, votes } = body;
  const error = studio.validateSetup(settings);
  if (error) return { error };
  const catalog = projectCatalog(settings);
  if (!Array.isArray(projects) || projects.length !== settings.players.length) return { error: 'Complete every human album before release.' };
  for (const [index, project] of projects.entries()) {
    const error = validateProject(project, settings, catalog);
    if (error) return { error: `${settings.players[index]} · ${error}` };
  }
  if (votes !== undefined && (!settings.voting || !Array.isArray(votes) || votes.length !== projects.length ||
      votes.some((vote, voter) => !studio.int(vote, 0, projects.length - 1) || vote === voter))) {
    return { error: 'Each player can vote once for another album.' };
  }
  const albums = projects.map((project, index) => ({ ...review(project, settings, catalog, seeded(seed + index)),
    player: settings.players[index].trim(), cpu: false }));
  for (const [index, { project, identity }] of rivalPlans(settings, seed, catalog).entries()) {
    const error = validateProject(project, settings, catalog);
    if (error) throw new Error(error);
    albums.push({ ...review(project, settings, catalog, seeded(seed + 'cpu' + index)), player: identity.personality,
      identity, cpu: true });
  }
  const standings = albums.map((album, index) => ({ index, score: settings.voting && votes ?
    votes.filter(vote => vote === index).length : album.overall }))
    .sort((a, b) => b.score - a.score || (!settings.voting ? albums[b.index].challenge - albums[a.index].challenge : 0));
  const leaders = standings.filter(entry => entry.score === standings[0].score &&
    (settings.voting || albums[entry.index].challenge === albums[standings[0].index].challenge)).map(entry => entry.index);
  return { economy: 'credits', albums, standings, leaders, awards: compete(albums), votePending: settings.voting && votes === undefined };
}

function releaseDeluxe(body) {
  if (!studio.allowed(body, ['settings', 'original', 'project', 'seed', 'index']) ||
      typeof body.seed !== 'string' || !/^[0-9a-f]{16}$/.test(body.seed) || !studio.int(body.index, 0, 5)) {
    return { error: 'Send the original release and its deluxe edition.' };
  }
  const { settings, original, project, seed, index } = body;
  const error = studio.validateSetup(settings);
  if (error) return { error };
  if (index >= settings.players.length) return { error: 'Choose a human release to expand.' };
  const catalog = projectCatalog(settings);
  const invalid = validateProject(original, settings, catalog) ?? validateProject(project, settings, catalog, 40);
  if (invalid) return { error: invalid };
  const added = project.tracks.length - original.tracks.length;
  if (added < 3 || added > 10 || !isDeepStrictEqual(original.tracks, project.tracks.slice(0, original.tracks.length))) {
    return { error: 'Keep the original tracks and append 3–10 new tracks, up to 40 total.' };
  }
  const fixedKeys = Object.keys(original).filter(key => !['title', 'tracks', 'extraSingles', 'discBreak', 'producerContracts', 'marketing', 'video', 'campaignSpend', 'artwork', 'cover'].includes(key));
  const downgraded = original.producers.some(id => rules.producerPlans[rules.producerPlan(project, id)] <
    rules.producerPlans[rules.producerPlan(original, id)]);
  if (downgraded || fixedKeys.some(key => !isDeepStrictEqual(original[key], project[key])) ||
      ['marketing', 'video', 'artwork', 'campaignSpend'].some(key => project[key] < original[key])) {
    return { error: 'Keep your original agreements and spending. The deluxe uses the budget left over from that release.' };
  }
  const before = review(original, settings, catalog, seeded(seed + index));
  const after = { ...review(project, settings, catalog, seeded(seed + index)), player: settings.players[index], cpu: false };
  const budgetChange = rules.totalCost(project, catalog) - rules.totalCost(original, catalog);
  const deltas = { challenge: after.challenge - before.challenge, target: after.target - before.target,
    reach: after.reach - before.reach, cohesion: after.dimensions.cohesion - before.dimensions.cohesion,
    streams: after.streams - before.streams };
  return { economy: 'credits', albums: [after], standings: [], leaders: [], awards: [], votePending: false,
    deluxe: { added, spent: budgetChange, deltas, original: original.title } };
}

module.exports = { releaseAlbums, releaseDeluxe, scoutRivals };
