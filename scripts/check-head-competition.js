'use strict';

const assert = require('node:assert/strict');
const { generate, validateSettings } = require('../music');
const { summarizeChampionship } = require('../public/head-championship');
const { verified } = require('../blind-listening');

const base = { mode: 'Head-to-Head', content: 'Artists', genres: ['Hip-Hop/Rap'], era: 'All Time',
  category: 'Best overall', popularity: 'Balanced mix', players: 2, rounds: 5 };
const cases = [
  { headVariant: 'King of the Hill', genres: ['R&B'] },
  { headVariant: 'King of the Hill', blindExperience: 'gems', genres: ['Afrobeats'] },
  { headVariant: 'Quick Fire', blindExperience: 'dance', genres: ['Dancehall'], players: 1 },
  { headVariant: 'Quick Fire', blindExperience: 'late', genres: ['Jazz'], players: 6 },
  { headVariant: 'Civil War', rotationTags: ['Jersey Rap'] },
  { headVariant: 'Civil War', content: 'Songs', artist: 'Kendrick Lamar', rounds: 3 },
  { headVariant: 'Heavyweight Battles', genres: ['Pop'] },
  { headVariant: 'Cross-Genre Clash', genres: ['R&B', 'Hip-Hop/Rap'] },
  { headVariant: 'No Easy Answers', blindExperience: 'chicago', headChangingCriteria: true, rounds: 10, players: 4 },
  { headVariant: 'No Easy Answers', blindExperience: 'pain', rounds: 7 },
];
let games = 0;
for (const change of cases) {
  const settings = { ...base, ...change };
  assert.equal(validateSettings(settings), undefined);
  for (let i = 0; i < 12; i++) {
    const result = generate(settings);
    const { selections, matchupCount, headPairs, headPrompts } = result;
    assert.equal(matchupCount, settings.rounds);
    assert.equal(new Set(selections.map(item => item.id)).size, selections.length);
    if (change.blindExperience || change.rotationTags) assert(selections.every(item => verified(item.previewTrack)));
    if (change.headVariant === 'Heavyweight Battles') assert(selections.every(item =>
      ['Very mainstream', 'Low-key mainstream'].includes(item.popularity)));
    if (change.rotationTags) {
      assert.match(result.headChallenge.text, /Jersey Rap/);
      assert(!selections.some(item => ['Sha EK', 'Sha Gz'].includes(item.artist)));
    }
    if (headPairs) {
      const appearances = new Map();
      for (const pair of headPairs) for (const index of pair) appearances.set(index, (appearances.get(index) ?? 0) + 1);
      assert.equal(new Set(appearances.values()).size, 1);
      assert.equal(new Set(headPairs.map(pair => [...pair].sort().join(':'))).size, headPairs.length);
    }
    if (settings.headChangingCriteria) {
      assert.equal(headPrompts.length, matchupCount);
      assert(new Set(headPrompts).size > 2);
    }
    const paths = Array.from({ length: settings.players }, (_, player) => {
      let leader = selections[0];
      const used = new Set([leader.id]);
      const history = Array.from({ length: matchupCount }, (_, index) => {
        const [incumbent, challenger] = headPairs ? headPairs[index].map(id => selections[id])
          : [leader, change.headVariant === 'Cross-Genre Clash' ?
            selections.find(item => item.drawGenre !== leader.drawGenre && !used.has(item.id)) : selections[index + 1]];
        assert(incumbent && challenger);
        used.add(challenger.id);
        const winner = (index + player) % 2 ? incumbent : challenger;
        const loser = winner === incumbent ? challenger : incumbent;
        leader = winner;
        return { incumbent, challenger, winner, loser };
      });
      const recap = summarizeChampionship(history, settings.headVariant);
      assert(recap.champion && recap.title);
      assert.equal(recap.path.length, recap.wins);
      if (headPairs) {
        assert.equal(recap.titleDefenses, null);
        assert.equal(recap.standings.rows[0].wins, recap.wins);
        assert.equal(recap.standings.rows.reduce((total, row) => total + row.wins, 0), headPairs.length);
      } else {
        assert.equal(recap.champion, leader);
        assert(recap.titleDefenses < recap.wins);
      }
      return history;
    });
    if (headPairs) assert(paths.every(path => path.every((round, index) =>
      round.incumbent === paths[0][index].incumbent && round.challenger === paths[0][index].challenger)));
    games++;
  }
}
const withHistory = { ...base, genres: ['Hip-Hop/Rap'], headVariant: 'King of the Hill' };
const first = generate(withHistory).selections;
const second = generate({ ...withHistory, recentArtistIds: first.map(item => item.id) }).selections;
assert(!second.some(item => first.some(previous => previous.id === item.id)));
assert(validateSettings({ ...withHistory, headChangingCriteria: 'true' }));
assert(validateSettings({ ...withHistory, mode: 'Blind Rankings', headChangingCriteria: true }));
console.log(`${games} complete cards across six formats, including 1–6 players, rotation filters, championship math, and repeat prevention.`);
