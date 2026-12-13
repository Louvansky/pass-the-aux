'use strict';

const assert = require('node:assert/strict');
const game = require('../public/aux-dna-challenges');
const rows = ['artist', 'song', 'album'].flatMap(kind =>
  Array.from({ length: 12 }, (_, i) => ({ title: kind + ' ' + (i + 1), rank: i + 1, kind, recap: 'a' })));
const original = structuredClone(rows);
for (const [name, mode] of Object.entries(game.modes)) for (const kind of mode.kinds) {
  const picks = game.lineup(rows, kind, name, () => .4);
  assert.equal(picks.length, mode.size);
  assert(picks.every(row => row.kind === kind));
  assert.equal(new Set(picks.map(row => row.title)).size, mode.size);
}
const [first, second, third, fourth] = rows;
assert.equal(game.evaluate([first, second, third]).score, 100);
assert.equal(game.evaluate([third, second, first]).score, 0);
assert.equal(game.evaluate([second, third, fourth], [first], false).comparisons, 3);
assert.equal(game.evaluate([first, { ...second, recap: 'b' }]).score, null);
assert.equal(game.evaluate([{ kind: 'song', plays: 2 }, { kind: 'song', plays: 2 }]).score, null);
assert.deepEqual(rows, original);
assert.equal(game.lineup(rows.slice(0, 1), 'artist', 'blind').length, 0);
console.log('Aux DNA challenge fixtures passed for every supported mode and media type.');
