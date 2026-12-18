'use strict';
const assert = require('node:assert/strict');
const { categories, generate, validateSettings } = require('../music');
const { headDebate, headSessionVerdict } = require('../public/head-session');
const { verified } = require('../blind-listening');

const base = { mode: 'Head-to-Head', content: 'Artists', headVariant: 'King of the Hill',
  era: 'All Time', category: 'Best overall', popularity: 'Balanced mix', players: 2, rounds: 5 };
const play = (card, takeChallenger) => {
  let incumbent = card[0];
  return card.slice(1).map((challenger, index) => {
    const winner = takeChallenger(index) ? challenger : incumbent;
    const loser = winner === challenger ? incumbent : challenger;
    const round = { incumbent, challenger, winner, loser };
    incumbent = winner;
    return round;
  });
};
let sessions = 0;
for (const experience of categories.blindExperiences) {
  for (const genre of experience.genres) {
    const settings = { ...base, genres: [genre], blindExperience: experience.id };
    assert.equal(validateSettings(settings), undefined);
    for (let repeat = 0; repeat < 10; repeat++) {
      const { selections, headChallenge, matchupCount } = generate(settings);
      assert(selections.length >= 3);
      assert(headChallenge.text);
      assert.equal(matchupCount, selections.length - 1);
      assert(selections.every(item => verified(item.previewTrack)));
      const first = play(selections, index => index === matchupCount - 1);
      const second = play(selections, index => index === 0);
      assert.deepEqual(first.map(round => round.challenger.id), second.map(round => round.challenger.id));
      assert.equal(headDebate(first, second)[0].agreed, false);
      assert.match(headSessionVerdict(first, first.at(-1).winner, item => item.title), /ended|end .*win run/);
      sessions++;
    }
  }
}
const personal = { ...base, genres: ['Hip-Hop/Rap'], blindRotationIds: ['artist-drake', 'artist-kendrick-lamar', 'artist-lil-baby'] };
assert.equal(validateSettings(personal), undefined);
assert.deepEqual(new Set(generate(personal).selections.map(item => item.id)), new Set(personal.blindRotationIds));
assert(validateSettings({ ...personal, genres: ['Hip-Hop/Rap', 'R&B'], headVariant: 'Cross-Genre Clash' }));
assert.equal(generate({ ...personal, genres: ['Jazz'] }), null);
assert.equal(generate({ ...base, genres: ['Hip-Hop/Rap'], blindExperience: 'jersey', headChallenge: 'custom',
  headQuestion: 'Who gets my aux?' }).headChallenge.text, 'Who gets my aux?');
console.log(`${sessions} complete shared-device card simulations passed, plus personal, custom-question and variant validation.`);
