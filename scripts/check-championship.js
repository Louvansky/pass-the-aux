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
  { headVariant: 'Civil War', content: 'Songs' }, { headChallenge: 'custom', headQuestion: '  ' },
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
assert.deepEqual(summary.awards, ['Undisputed', 'Dynasty', 'Giant Killer', 'Genre Loyalist', 'Hidden Gem Hunter', 'Against All Odds']);
const final = [...sweep.slice(0, -1), pull(hero, rivals.at(-1), rivals.at(-1))];
assert.equal(summarizeChampionship(final).headline, 'THE FINAL BOSS');
assert.equal(summarizeChampionship(final).longest, 5);
assert.ok(summarizeChampionship(final).awards.includes('Dynasty Destroyer'));
const legendary = [...sweep, ...sweep.map(round => ({ ...round, rivalry: true }))];
assert.ok(summarizeChampionship(legendary).awards.includes('Legendary Run'));
assert.ok(summarizeChampionship(legendary).awards.includes('Rivalry Renewed'));
const timed = [{ ...sweep[0], decisionMs: 2500 }, { ...sweep[1], decisionMs: 8000 }];
assert.equal(summarizeChampionship(timed).toughest.decisionMs, 8000);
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

const { championshipStatus } = require('../public/head-championship');
const { championshipRivalries, rivalryKey, createDecisionClock } = require('../public/head-rivalries');
const { headRecords } = require('../public/head-hall');
assert.deepEqual([0, 1, 2, 3, 4, 5, 7, 8, 9, 10].map(championshipStatus),
  ['', 'Contender', 'Contender', 'Champion', 'Champion', 'Dominant', 'Dominant', 'Dynasty', 'Dynasty', 'Legendary']);
let now = 0;
const timer = createDecisionClock(() => now, true);
now = 2000;
timer.setActive(false);
now = 9500; // Listening or hidden intervals do not accumulate.
timer.setActive(true);
now = 10500;
assert.equal(timer.finish(), 3000);
const matches = [pull(hero, rivals[0], hero), pull(rivals[0], hero, rivals[0]), pull(hero, rivals[0], hero), ...skipped];
const mockGames = [{ challenge: 'Old question', players: [
  { key: 'A', matches, summary: { champion: hero, awards: ['Dynasty'] } },
  { key: 'B', matches: [matches[0]], summary: { champion: hero, awards: [] } },
] }];
const rivalry = championshipRivalries(mockGames, 'A').get(rivalryKey(hero, rivals[0]));
assert.equal(rivalry.count, 3);
assert.equal(rivalry.streak, 1);
assert.equal(rivalry.wins.get(hero.id), 2);
assert.equal(championshipRivalries(mockGames, 'B').get(rivalryKey(hero, rivals[0])).count, 1);
const records = headRecords(mockGames, 'A');
assert.equal(records.championships, 1);
assert.equal(records.decisions, 3);
assert.equal(records.rivals.length, 1);
assert.equal(records.leaders('titles')[0].titles, 1);
console.log('Belt thresholds, additional trophy rules, decision timing, personal rivalry isolation, and Hall of Fame records passed.');
