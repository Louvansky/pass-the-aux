'use strict';

const assert = require('node:assert/strict');
const { once } = require('node:events');
const app = require('../server');
const r = require('../public/album-rules');
const studio = require('../dream-album');
const { projectCatalog } = require('../album-project');
const { genreNames } = require('../music-genres');

const baseline = { challenge: 'Generational Heartbreak', budget: 'Established', length: 7, genres: ['Hip-Hop/Rap', 'R&B'],
  era: 'All Time', popularity: 'Balanced mix', players: ['Alex'], cpus: 1, voting: false, events: true };
const producer = [...studio.producerMap.values()].find(item => !item.genres.length);
const build = (settings, lead, title = 'Studio notes', audience = 'Heartbreak listeners') => {
  const p = { ...r.newProject(audience), title, lead, producers: [producer.id], executive: producer.id };
  p.tracks = r.generatedTracks(settings, p);
  return p;
};

async function main() {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const call = async (path, body, expected = 200, raw = false, type = 'application/json') => {
    const response = await fetch(base + '/api/album/' + path, { method: 'POST',
      headers: { 'Content-Type': type }, body: raw ? body : JSON.stringify(body) });
    const data = await response.json();
    assert.equal(response.status, expected, data.error);
    return data;
  };
  try {
    const setup = await call('setup', baseline);
    const { artists } = await call('artists', { settings: baseline, query: 'Rod Wave', page: 0 });
    assert.equal(artists[0].name, 'Rod Wave');
    const project = build(baseline, artists[0].id);
    const bySearch = await call('artists', { settings: baseline, query: '', ids: [artists[0].id], page: 0 });
    assert.equal(bySearch.count, 1);
    const preview = async (p, settings = baseline) => (await call('preview', { settings, project: p })).projection;
    const first = await preview(project);
    const targeted = first.receptions['Heartbreak listeners'].satisfaction;
    assert(targeted > first.receptions['Club and party crowds'].satisfaction);
    assert.notEqual(targeted, first.receptions['Mainstream listeners'].satisfaction);
    assert.notEqual(first.receptions['Core artist fanbase'].retention, first.receptions['Social media listeners'].retention);
    assert.equal(Object.keys(first.receptions).length, 18);
    const spent = await preview({ ...project, marketing: 9, campaign: 'Listening parties', campaignSpend: 3 });
    assert.deepEqual(first.tracks, spent.tracks);
    assert.equal(first.critic, spent.critic);
    assert(spent.receptions['Heartbreak listeners'].reach > first.receptions['Heartbreak listeners'].reach);
    const changedCampaign = await preview({ ...project, marketing: 9, campaign: 'Radio', campaignSpend: 3 });
    assert(changedCampaign.receptions['Heartbreak listeners'].reach < spent.receptions['Heartbreak listeners'].reach);
    const shuffled = await preview({ ...project, tracks: [...project.tracks].reverse() });
    assert(shuffled.sequence < first.sequence);
    const weakestHook = first.tracks.reduce((min, track, index, all) => track.hooks < all[min].hooks ? index : min, 0);
    const bestHook = first.tracks.reduce((max, track, index, all) => track.hooks > all[max].hooks ? index : max, 0);
    const weaker = await preview({ ...project, single: weakestHook });
    const stronger = await preview({ ...project, single: bestHook });
    assert(first.tracks[bestHook].hooks > first.tracks[weakestHook].hooks);
    assert(stronger.reach >= weaker.reach);
    const changeTarget = await preview({ ...project, audience: 'Club and party crowds', secondaryAudience: 'Mainstream listeners' });
    assert.notEqual(changeTarget.target, first.target);
    const packageProducer = setup.producers.find(item => item.id !== producer.id && item.cost > 75);
    const bundle = { ...project, producers: [producer.id, packageProducer.id], event: 'Studio package' };
    const accepted = await call('preview', { settings: baseline, project: bundle });
    assert(accepted.spending.Producers < r.producerCost(producer) + r.producerCost(packageProducer, 'Five-track package'));
    await call('preview', { settings: { ...baseline, events: false }, project: bundle }, 400);

    const full = { settings: baseline, projects: [project], seed: setup.seed };
    const released = await call('release', full);
    assert.deepEqual(released, await call('release', full));
    assert(released.albums.some(album => album.cpu));
    assert(!released.awards.some(award => award.category === 'Best feature') ||
      released.albums.some(album => album.project.tracks.some(track => track.feature)));
    assert(Number.isInteger(released.albums[0].streams));

    const voting = { ...baseline, players: ['One', 'Two', 'Three'], cpus: 0, voting: true };
    const ballots = { settings: voting, projects: ['One', 'Two', 'Three'].map(title => ({ ...project, title })), seed: setup.seed };
    assert((await call('release', ballots)).votePending);
    const voted = await call('release', { ...ballots, votes: [1, 0, 0] });
    assert.deepEqual(voted.leaders, [0]);
    await call('release', { ...ballots, votes: [0, 0, 0] }, 400);

    for (let index = 0; index < genreNames.length; index++) {
      const settings = { ...baseline, budget: ['Independent', 'Established', 'Major Label', 'Superstar', 'Sandbox'][index % 5],
        genres: [genreNames[index]], length: [5, 11, 15, 23, 30, 7, 12, 16, 22, 29, 10][index],
        challenge: Object.keys(r.challenges)[index % Object.keys(r.challenges).length], cpus: 5 };
      const catalog = projectCatalog(settings);
      const artist = [...catalog.artists.values()].sort((a, b) => r.artistCost(a) - r.artistCost(b))[0];
      const data = await call('release', { settings, projects: [build(settings, artist.id)], seed: setup.seed });
      assert.equal(data.albums.length, 6);
      assert.equal(new Set(data.albums.filter(album => album.cpu).map(album => album.player)).size, 5);
      data.albums.forEach(album => {
        assert.equal(album.project.tracks.length, settings.length);
        assert(r.totalCost(album.project, catalog) <= r.budgetFor(settings.budget));
      });
    }
    assert.equal(r.lengths.length, 26);
    const drake = projectCatalog(baseline).artists.get('artist-drake');
    assert(r.artistCost(drake) >= 35 && r.artistCost(drake) <= 45);
    const major = { ...baseline, budget: 'Major Label', length: 15 };
    const star = build(major, drake.id);
    const bigTeam = [setup.producers[0], setup.producers[8], setup.producers[10]];
    const luxe = { ...star, producers: bigTeam.map(item => item.id), executive: bigTeam[0].id, features: ['artist-future'],
      marketing: 12, video: 10 };
    luxe.tracks = r.generatedTracks(major, luxe);
    await call('preview', { settings: major, project: luxe }, 400);
    const indie = { ...baseline, budget: 'Independent', challenge: 'Underground Classic', length: 15 };
    const lowCost = build(indie, 'artist-rylo-rodriguez', 'Indie', 'Underground listeners');
    const lean = await call('preview', { settings: indie, project: lowCost });
    assert(lean.budget.discretionary >= 0);
    assert(lean.projection.tracks.every(track => track.overall < 95));
    const long = { ...star, tracks: r.generatedTracks(major, star, 25), discBreak: 12, extraSingles: [2, 4, 6] };
    const [shortCheck, longCheck] = await Promise.all([
      call('preview', { settings: major, project: star }),
      call('preview', { settings: major, project: long }),
    ]);
    assert(longCheck.budget.spent > shortCheck.budget.spent);
    assert.equal(longCheck.budget.total, shortCheck.budget.total);
    assert.equal(longCheck.projection.tracks.length, 25);
    await call('preview', { settings: major, project: { ...long, discBreak: 2 } }, 400);
    await call('preview', { settings: major, project: { ...long, extraSingles: [1, 2, 3] } }, 400);
    await call('preview', { settings: major, project: { ...long, producerContracts: { [producer.id]: 'Five-track package' } } }, 400);
    const guest = { ...star, features: ['artist-rod-wave'], featureContracts: { 'artist-rod-wave': 'Single song' },
      tracks: star.tracks.map((track, index) => index < 2 ? { ...track, feature: 'artist-rod-wave' } : track) };
    await call('preview', { settings: major, project: guest }, 400);
    await call('preview', { settings: { ...major, budget: 'Superstar' }, project: { ...guest, featureContracts: { 'artist-rod-wave': 'Three-song bundle' } } });
    const deluxeProject = { ...star, title: 'Studio notes (Deluxe)', marketing: 3,
      tracks: [...star.tracks, ...star.tracks.slice(0, 3).map(track => ({ ...track, purpose: 'Bonus track' }))] };
    const deluxe = { settings: major, original: star, project: deluxeProject, seed: setup.seed, index: 0 };
    const edition = await call('deluxe', deluxe);
    assert.equal(edition.deluxe.added, 3);
    assert(edition.deluxe.spent > 3);
    assert.equal(edition.albums[0].project.tracks.length, 18);
    assert.deepEqual(star, deluxe.original);
    await call('deluxe', { ...deluxe, project: { ...deluxeProject, tracks: deluxeProject.tracks.slice(0, -1) } }, 400);
    const changedOriginal = structuredClone(deluxeProject);
    changedOriginal.tracks[0].title = 'Changed track';
    await call('deluxe', { ...deluxe, project: changedOriginal }, 400);
    assert.deepEqual(['Easy', 'Normal', 'Hard', 'Expert', 'Sandbox'].map(r.budgetFor), [60, 78, 100, 150, Infinity]);
    const poppaSettings = { ...baseline, budget: 'Easy', length: 15 };
    const poppaCatalog = projectCatalog(poppaSettings);
    const alchemist = setup.producers.find(item => item.name === 'The Alchemist');
    const metro = setup.producers.find(item => item.name === 'Metro Boomin');
    for (const item of setup.producers) {
      assert(r.producerCost(item, 'Five-track package') < 5 * r.producerCost(item, 'Single track'));
      assert(r.producerCost(item) < 15 * r.producerCost(item, 'Single track'));
    }
    for (const length of [12, 15]) {
      const settings = { ...poppaSettings, length };
      await call('setup', settings);
      const album = { ...build(settings, 'artist-lil-poppa'), producers: [alchemist.id], executive: alchemist.id,
        features: ['artist-nocap', 'artist-saba', 'artist-mick-jenkins'], marketing: 5, campaignSpend: 2,
        campaign: 'Listening parties' };
      album.tracks = r.generatedTracks(settings, album);
      const easy = await call('preview', { settings, project: album });
      assert(easy.budget.discretionary >= 3);
      assert.equal(easy.spending.Lead, 15);
      assert.equal(easy.spending.Recording + easy.spending['Mixing & mastering'] + easy.spending['Cover production'], r.foundation(length));
      assert.equal(easy.spending['Track upgrades'], 0);
      assert.equal(easy.spending.Video, 0);
      assert.equal(new Set(album.tracks.map(track => track.feature).filter(Boolean)).size, 3);
      const expanded = { ...album, producers: [metro.id, alchemist.id], executive: metro.id, marketing: 8, video: 3 };
      expanded.tracks = r.generatedTracks(settings, expanded);
      await call('preview', { settings, project: expanded }, 400);
      const normal = await call('preview', { settings: { ...settings, budget: 'Normal' }, project: expanded });
      assert(normal.budget.discretionary >= 0 && normal.budget.discretionary <= 5);
      await call('preview', { settings: { ...settings, budget: 'Normal' }, project: { ...expanded, video: 12 } }, 400);
      const superstar = { ...album, lead: drake.id };
      await call('preview', { settings, project: superstar }, 400);
      const leanStar = build(settings, drake.id);
      const starCost = r.totalCost(leanStar, poppaCatalog);
      assert(starCost >= 58);
      await call('preview', { settings, project: leanStar }, starCost <= 60 ? 200 : 400);
      console.log(`${length} tracks: Lil Poppa Easy plan ${easy.budget.spent}/60, expanded Normal plan ${normal.budget.spent}/78, Drake with house production ${starCost}/60`);
    }
    assert(r.artistCost(poppaCatalog.artists.get('artist-nocap')) < r.artistCost(drake) / 2);
    const matrix = [
      ['Independent solo', 'Independent', 7, 'artist-rylo-rodriguez', 'Underground Classic', 'Underground listeners', 0, 0],
      ['Established production-first', 'Established', 12, 'artist-nocap', 'Lyrical Masterpiece', 'Hip-hop purists', 2, 0],
      ['Major Label commercial', 'Major Label', 15, 'artist-drake', 'Commercial Blockbuster', 'Mainstream listeners', 1, 12],
      ['Superstar feature-heavy', 'Superstar', 25, 'artist-drake', 'Global Crossover', 'International listeners', 2, 5],
      ['Sandbox long solo', 'Sandbox', 30, 'artist-kendrick-lamar', 'Timeless Album', 'Core artist fanbase', 2, 0],
    ];
    const simulation = [];
    for (const [strategy, budget, length, lead, challenge, audience, investment, marketing] of matrix) {
      const settings = { ...baseline, budget, length, challenge };
      const project = build(settings, lead, strategy, audience);
      if (strategy.includes('production-first')) {
        project.producers = [setup.producers[5].id];
        project.executive = project.producers[0];
        project.tracks = r.generatedTracks(settings, project);
      }
      if (strategy.includes('feature')) {
        project.features = ['artist-rod-wave', 'artist-kendrick-lamar'];
        project.featureContracts = Object.fromEntries(project.features.map(id => [id, 'Three-song bundle']));
        project.tracks = r.generatedTracks(settings, project);
      }
      [1, Math.floor(length / 2), length - 1].forEach(index => { project.tracks[index].investment = investment; });
      project.marketing = marketing;
      if (marketing) { project.campaign = 'Radio'; project.release = 'Singles-first rollout'; }
      if (length >= 23) project.discBreak = Math.floor(length / 2);
      const response = await call('preview', { settings, project });
      assert.equal(response.projection.tracks.length, length);
      assert(response.budget.discretionary >= 0 || budget === 'Sandbox');
      const ratings = response.projection.tracks.map(track => track.overall);
      assert(Math.max(...ratings) - Math.min(...ratings) >= 3, strategy + ': ' + ratings.join(','));
      simulation.push({ strategy, spending: response.budget.spent, low: Math.min(...ratings),
        high: Math.max(...ratings), target: response.projection.target, reach: response.projection.reach });
    }
    console.table(simulation);
    const competitive = { ...baseline, budget: 'Major Label', length: 15, cpus: 5, scoring: 'competitive' };
    const rivals = await call('setup', competitive);
    assert.equal(rivals.rivals.length, 5);
    const reference = build(competitive, 'artist-partynextdoor');
    const payload = { settings: competitive, seed: rivals.seed, projects: [reference] };
    const published = await call('release', payload);
    const edited = await call('release', { ...payload, projects: [{ ...reference, audience: 'Hip-hop purists',
      tracks: reference.tracks.slice(0, 10), marketing: 5 }] });
    assert.deepEqual(published.albums.slice(1), edited.albums.slice(1));
    rivals.rivals.forEach((rival, index) => {
      const album = published.albums[index + 1];
      assert.equal(album.identity.label, rival.label);
      assert.equal(album.lead.name, rival.lead.name);
      assert.equal(album.project.tracks.length, rival.tracks);
      assert.deepEqual(album.producers, rival.producers);
      assert.deepEqual(album.features, rival.features);
    });
    const calibration = [];
    for (const [index, challenge] of ['Generational Heartbreak', 'Commercial Blockbuster', 'Lyrical Masterpiece',
      'Experimental Masterpiece', 'Classic on a Budget'].entries()) {
      const settings = { ...competitive, challenge };
      const seed = index.toString(16).padStart(16, '0');
      const fields = { settings, projects: [reference], seed };
      const [newResult, originalResult] = await Promise.all([call('release', fields),
        call('release', { ...fields, settings: { ...settings, scoring: undefined } })]);
      newResult.albums.forEach((album, i) => {
        assert.equal(album.overall, r.round(Object.values(album.scoreBreakdown).reduce((sum, part) => sum + part, 0)));
        assert.deepEqual(album.project, originalResult.albums[i].project);
        assert.deepEqual(album.spending, originalResult.albums[i].spending);
        calibration.push({ new: album.overall, old: originalResult.albums[i].overall });
      });
    }
    const high = key => calibration.filter(row => row[key] >= 93).length;
    assert(high('new') < high('old'));
    console.log(`30-album calibration: original ${Math.min(...calibration.map(row => row.old))}–${Math.max(...calibration.map(row => row.old))}, ${high('old')} at 93+; competitive ${Math.min(...calibration.map(row => row.new))}–${Math.max(...calibration.map(row => row.new))}, ${high('new')} at 93+.`);
    assert.equal(Object.keys(r.challenges).length, 14);
    await call('setup', { ...baseline, genres: [] }, 400);
    await call('setup', { ...baseline, cpus: 0 }, 400);
    await call('preview', { settings: baseline, project: { ...project, marketing: 1500 } }, 400);
    await call('preview', { settings: baseline, project: { ...project, marketing: -1 } }, 400);
    await call('preview', { settings: baseline, project: { ...project, features: [project.lead] } }, 400);
    await call('preview', { settings: baseline, project: { ...project, tracks: [{ ...project.tracks[0], feature: 'artist-drake' }, ...project.tracks.slice(1)] } }, 400);
    await call('preview', { settings: baseline, project: { ...project, titles: [] } }, 400);
    await call('preview', { settings: baseline, project: { ...project, secondaryAudience: project.audience } }, 400);
    await call('release', { ...full, seed: 'bad' }, 400);
    await call('release', '}', 400, true);
    await call('release', 'x'.repeat(66000), 413, true);
    await call('setup', '{}', 415, true, 'text/plain');
    console.log('Dream Album API passed: 11 genres, all budget tiers and 5–30 track support, 18 audiences, 14 briefs, six-executive CPU draws, campaign and sequencing effects, contracts, deluxe integrity, deterministic release, voting and validation.');
  } finally { server.close(); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
