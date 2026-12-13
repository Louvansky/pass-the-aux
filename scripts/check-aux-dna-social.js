'use strict';

const assert = require('node:assert/strict');
const social = require('../public/aux-dna-social');
const rows = Array.from({ length: 14 }, (_, i) => ({
  kind: 'artist', title: 'Fixture ' + i, rank: i + 1, minutes: 140 - i * 10, recap: 'a',
}));
const analysis = value => ({ genres: [], fingerprint: { characteristics: [
  { name: 'Artist variety', confidence: 'High', value },
  { name: 'Underground appreciation', confidence: 'Limited', value },
] } });
const originals = structuredClone(rows);
const bank = social.questions(rows, () => .42);
assert(bank.length >= 15);
assert.equal(new Set(bank.map(item => JSON.stringify(item.choices.slice().sort()))).size, bank.length);
assert(bank.every(item => item.choices.includes(item.answer) && item.choices.length === 2));
assert.equal(social.questions([{ ...rows[0], recap: 'b' }, rows[1]]).length, 0);
assert.deepEqual(rows, originals);
const story = social.rotation({ rows }, analysis(85));
assert(story.bits[0].evidence.includes('140'));
assert.equal(new Set(story.bits[0].lines).size, 3);
const countedSongs = [{ kind: 'song', title: 'Known count', plays: 107 }, { kind: 'song', title: 'Second count', plays: 28 }];
const prediction = social.predictions({ rows: countedSongs }, analysis(85))[0];
assert.equal(prediction.answer, '107');
assert(prediction.choices.includes('107') && new Set(prediction.choices).size === 3);
assert.equal(social.predictions({ rows: countedSongs.map(row => ({ ...row, plays: 107 })) }, analysis(85)).length, 0);
assert.deepEqual(social.court(analysis(75), analysis(85)), [
  { name: 'Artist variety', left: 75, right: 85, winner: -1 },
]);
const group = [85, 75, 85].map((value, i) => ({ profile: { nickname: String(i) }, analysis: analysis(value) }));
assert.deepEqual(social.groupAwards(group)[0].winners, ['0', '2']);
assert.equal(social.groupAwards(group.slice(0, 2)).length, 0);
console.log('Aux DNA social fixtures passed: quiz choices and recap boundaries, roast receipts, court evidence, and group ties.');
