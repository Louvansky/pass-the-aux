'use strict';

const assert = require('node:assert/strict');
const { generate, validateSettings } = require('../music');
const { summarizeChampionship, matchupAgreement } = require('../public/head-championship');

const settings = { mode: 'Head-to-Head', content: 'Artists', genres: ['Hip-Hop/Rap', 'R&B'],
  era: 'All Time', category: 'Best overall', popularity: 'Balanced mix', players: 2, rounds: 5 };

for (const variant of ['King of the Hill', 'Civil War', 'Quick Fire', 'Cross-Genre Clash', 'Heavyweight Battles']) {
  const candidate = { ...settings, headVariant: variant };
  if (variant === 'Civil War') Object.assign(candidate, { content: 'Songs', artist: 'Kendrick Lamar', rounds: 3 });
  if (variant === 'King of the Hill') candidate.rounds = 20;
  assert.equal(validateSettings(candidate), undefined);
  const result = generate(candidate);
  assert.equal(result.matchupCount, candidate.rounds);
  assert.equal(new Set(result.selections.map(item => item.id)).size, result.selections.length);
  if (variant === 'Cross-Genre Clash') {
    const opener = result.selections[0];
    const lanes = new Set(result.selections.map(item => item.drawGenre));
    assert.equal(lanes.size, 2);
    assert.equal(result.selections.filter(item => item.drawGenre === opener.drawGenre).length, 6);
    assert.equal(result.selections.filter(item => item.drawGenre !== opener.drawGenre).length, 5);
    for (const replace of [true, false]) {
      const visited = new Set([opener.id]);
      let incumbent = opener;
      for (let i = 0; i < result.matchupCount; i++) {
        const challenger = result.selections.find(item => item.drawGenre !== incumbent.drawGenre && !visited.has(item.id));
        assert.ok(challenger, 'an opposite-genre opponent must remain in either path');
        visited.add(challenger.id);
        if (replace) incumbent = challenger;
      }
    }
  }
  if (variant === 'Civil War') assert.ok(result.selections.every(item => item.artist === 'Kendrick Lamar'));
}

for (const invalid of [
  { headVariant: 'Unknown' }, { headVariant: 'Cross-Genre Clash', genres: ['Jazz'] },
  { headVariant: 'Civil War' }, { headChallenge: 'custom', headQuestion: '  ' },
  { headChallenge: 'custom', headQuestion: 'x'.repeat(161) }, { headQuestion: 'Unexpected' },
  { headVariant: 'King of the Hill', rounds: 7 }, { mode: 'Blind Rankings', headVariant: 'Quick Fire' },
]) assert.ok(validateSettings({ ...settings, ...invalid }), JSON.stringify(invalid));

const act = (id, popularity, genre, year = 1996) => ({ id, title: id, popularity, genre, year });
const hero = act('hero', 'Regional', 'R&B');
const rivals = Array.from({ length: 6 }, (_, i) => act(`rival ${i}`, 'Very mainstream', 'Pop', 2015));
const pull = (incumbent, challenger, winner) => ({ incumbent, challenger, winner,
  loser: winner === incumbent ? challenger : winner === challenger ? incumbent : null });
const sweep = rivals.map(rival => pull(hero, rival, hero));
const summary = summarizeChampionship(sweep, 'Cross-Genre Clash');
assert.equal(summary.headline, 'UNDISPUTED CHAMPION');
assert.equal(summary.wins, 6);
assert.equal(summary.longest, 6);
assert.equal(summary.upset.gap, 2);
assert.deepEqual(summary.awards, ['Undisputed', 'Dynasty', 'Giant Killer', 'Genre Loyalist', 'Hidden Gem Hunter']);
const final = [...sweep.slice(0, -1), pull(hero, rivals.at(-1), rivals.at(-1))];
assert.equal(summarizeChampionship(final).headline, 'THE FINAL BOSS');
assert.equal(summarizeChampionship(final).longest, 5);
const newerPeers = rivals.map(rival => ({ ...rival, popularity: hero.popularity }));
assert.ok(summarizeChampionship(newerPeers.map(peer => pull(hero, peer, hero))).awards.includes('Music Historian'));
const turnover = rivals.map((rival, i) => pull(i ? rivals[i - 1] : hero, rival, rival));
assert.ok(summarizeChampionship(turnover).awards.includes('No Allegiance'));
const skipped = [pull(hero, rivals[0], null)];
assert.equal(summarizeChampionship(skipped).champion, undefined);
assert.equal(matchupAgreement(skipped, sweep).total, 0);
assert.equal(summarizeChampionship([sweep[0], ...skipped, sweep[1]]).longest, 1);
assert.equal(matchupAgreement(sweep, final).agreed, 5);
assert.equal(matchupAgreement(sweep, final).total, 6);
assert.equal(matchupAgreement(sweep, [pull(rivals[0], hero, hero)]).agreed, 1);
assert.equal(matchupAgreement(sweep, [pull(rivals[0], rivals[1], rivals[0])]).total, 0);
console.log('Five variations, input validation, 20 matchups, streaks, upsets, eight award rules, and comparison eligibility passed.');
