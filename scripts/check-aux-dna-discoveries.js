'use strict';

const assert = require('node:assert/strict');
const discover = require('../aux-dna-discoveries');
const recognize = name => ({ tier: name === 'Star' ? 'Major Mainstream' : name === 'Local' ? 'Dedicated Fanbase' : 'Unknown' });
const canonical = name => name.toLowerCase();
const artist = (title, minutes, recap = '2025') => ({ row: { kind: 'artist', title, minutes, recap }, credits: [title], genres: [] });
const song = (title, rank, plays, genre, recap = '2025') => ({
  row: { id: title, kind: 'song', title, rank, plays, recap, artist: 'Act ' + rank },
  credits: ['Act ' + rank], genres: [genre],
});
const trackList = [
  song('Top', 1, 97, 'Rap'), song('Runner', 2, 46, 'Rap'), song('Curveball', 3, 44, 'Afropop'),
  song('Fourth', 4, 39, 'Rap'), song('Fifth', 5, 35, 'Rap'), song('Sixth', 6, 30, 'Rap'),
];
const records = [...trackList, artist('Local', 2775), artist('Star', 1400), artist('One', 900), artist('Two', 400)];
const results = discover(records, recognize, canonical);
assert(results.some(item => item.stat === '2.1× as many plays' && /97 plays/.test(item.evidence)));
assert(results.some(item => item.stat === '#3 song' && /44 plays/.test(item.evidence)));
const combined = results.find(item => item.type === 'The People’s Champion');
assert(combined?.evidence.includes('2,700 minutes'));
assert.equal(combined.stat, '75 more minutes');
assert.equal(combined.question.answer, 'Local');
assert.deepEqual(discover([artist('Local', 2775), artist('Star', 1000, '2024')], recognize, canonical), []);
assert.deepEqual(discover([song('Only track', 1, 33, 'Rap')], recognize, canonical), []);
assert(!discover([artist('Unknown', 2775), artist('Star', 1000)], recognize, canonical)
  .some(item => item.type === 'The Biggest Upset'));
console.log('Aux DNA discovery fixtures passed: same-period arithmetic, ratios, genre contrast, unknown artists, and sparse profiles.');
