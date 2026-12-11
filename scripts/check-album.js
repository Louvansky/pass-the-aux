'use strict';

const assert = require('node:assert/strict');
const { once } = require('node:events');
const app = require('../server');
const r = require('../public/album-rules');
const studio = require('../dream-album');
const { projectCatalog } = require('../album-project');
const { genreNames } = require('../music-genres');

const baseline = { challenge: 'Generational Heartbreak', budget: 'Independent', length: 7, genres: ['Hip-Hop/Rap', 'R&B'],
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
    const spent = await preview({ ...project, marketing: 100, campaign: 'Listening parties', campaignSpend: 25 });
    assert.deepEqual(first.tracks, spent.tracks);
    assert.equal(first.critic, spent.critic);
    assert(spent.receptions['Heartbreak listeners'].reach > first.receptions['Heartbreak listeners'].reach);
    const changedCampaign = await preview({ ...project, marketing: 100, campaign: 'Radio', campaignSpend: 25 });
    assert(changedCampaign.receptions['Heartbreak listeners'].reach < spent.receptions['Heartbreak listeners'].reach);
    const shuffled = await preview({ ...project, tracks: [...project.tracks].reverse() });
    assert(shuffled.sequence < first.sequence);
    const weakestHook = first.tracks.reduce((min, track, index, all) => track.hooks < all[min].hooks ? index : min, 0);
    const reordered = await preview({ ...project, single: weakestHook });
    assert(reordered.reach < first.reach);
    const changeTarget = await preview({ ...project, audience: 'Club and party crowds', secondaryAudience: 'Mainstream listeners' });
    assert.notEqual(changeTarget.target, first.target);
    const packageProducer = setup.producers.find(item => item.id !== producer.id && item.cost < 70);
    const bundle = { ...project, producers: [producer.id, packageProducer.id], event: 'Studio package' };
    const accepted = await call('preview', { settings: baseline, project: bundle });
    assert(accepted.spending.Producers < producer.cost + packageProducer.cost);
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
      const settings = { ...baseline, genres: [genreNames[index]], length: r.lengths[index % r.lengths.length],
        challenge: Object.keys(r.challenges)[index % Object.keys(r.challenges).length], cpus: 5 };
      const catalog = projectCatalog(settings);
      const artist = catalog.artists.values().next().value;
      const data = await call('release', { settings, projects: [build(settings, artist.id)], seed: setup.seed });
      assert.equal(data.albums.length, 6);
      assert.equal(new Set(data.albums.filter(album => album.cpu).map(album => album.player)).size, 5);
      data.albums.forEach(album => {
        assert.equal(album.project.tracks.length, settings.length);
        assert(r.totalCost(album.project, catalog) <= r.budgets.Independent);
      });
    }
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
    await call('release', 'x'.repeat(42000), 413, true);
    await call('setup', '{}', 415, true, 'text/plain');
    console.log('Dream Album API passed: 11 genres, all five lengths, 18 audiences, 14 briefs, six-executive CPU draws, campaign and sequencing effects, deterministic release, voting and validation.');
  } finally { server.close(); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
