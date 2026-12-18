'use strict';
const assert = require('node:assert/strict');
const { categories, generate, validateSettings } = require('../music');
const { createBlindTurn, placeBlindPick } = require('../public/blind-turn');
const { blindPlacementComment, blindDebate } = require('../public/blind-session');
const { calculateRankingRegret } = require('../public/ranking-regret');
const { verified } = require('../blind-listening');

const base = { mode: 'Blind Rankings', content: 'Artists', era: 'All Time', category: 'Best overall',
  popularity: 'Balanced mix', players: 2, rounds: 7, blindChallenge: 'random', blindVariant: 'Classic Mode' };
let sessions = 0;
for (const experience of categories.blindExperiences) {
  for (const genre of experience.genres) {
    const settings = { ...base, genres: [genre], blindExperience: experience.id };
    assert.equal(validateSettings(settings), undefined);
    let recentArtistIds = [];
    for (let i = 0; i < 10; i++) {
      const result = generate({ ...settings, recentArtistIds });
      const { selections } = result;
      assert(selections.length >= 2);
      assert(selections.every(item => verified(item.previewTrack)));
      assert.equal(new Set(selections.map(item => item.id)).size, selections.length);
      const turns = [createBlindTurn(selections), createBlindTurn(selections)];
      for (const [player, turn] of turns.entries()) {
        let comments = 0;
        for (const [index, item] of selections.entries()) {
          assert.equal(turn.queue[0].id, item.id);
          turn.revealed = true;
          const position = player ? selections.length - index - 1 : index;
          assert(placeBlindPick(turn, position, item.id));
          if (blindPlacementComment(turn, item, position, entry => entry.title)) comments++;
        }
        assert(comments > 0 && comments < selections.length);
        assert.equal(turn.queue.length, 0);
      }
      const ranks = turns.map(turn => turn.placements.map(item => ({ ...item, label: item.title })));
      assert.deepEqual(turns[0].reveals, turns[1].reveals);
      assert.equal(blindDebate(...ranks).splits.length, 2);
      assert.equal(calculateRankingRegret(...ranks).score, 100);
      recentArtistIds = selections.map(item => item.id);
      sessions++;
    }
  }
}
const personal = { ...base, genres: ['Hip-Hop/Rap'],
  blindRotationIds: ['artist-drake', 'artist-kendrick-lamar', 'artist-lil-baby'] };
assert.equal(validateSettings(personal), undefined);
assert.deepEqual(new Set(generate(personal).selections.map(item => item.id)), new Set(personal.blindRotationIds));
assert.equal(generate({ ...personal, genres: ['Jazz'] }), null);
assert(validateSettings({ ...personal, blindRotationIds: ['artist-drake', 'artist-drake'] }));
assert(validateSettings({ ...personal, blindExperience: 'jersey' }));
assert(validateSettings({ ...base, genres: ['R&B'], blindExperience: 'jersey' }));
console.log(`${sessions} complete simulated two-player sessions passed across all curated genre combinations, plus saved-rotation validation.`);
