'use strict';

const assert = require('node:assert/strict');
const surprise = require('../aux-dna-artist-surprises');
const names = {
  'Scene Rapper': ['Dedicated Fanbase', 'Hip-Hop/Rap'],
  'Regional Pick': ['Regional or Niche Recognition', 'Hip-Hop/Rap'],
  'Kompa Artist': ['Regional or Niche Recognition', 'Haitian Kompa'],
  'Star A': ['Major Mainstream', 'Hip-Hop/Rap'],
  'Star B': ['Global Superstar', 'Hip-Hop/Rap'],
  'Catalog Act': ['Dedicated Fanbase', 'Hip-Hop/Rap'],
};
const recognize = name => {
  const [tier, genre] = names[name] ?? ['Unknown or Insufficient Metadata'];
  return { tier, genre, scene: genre };
};
const artist = (title, rank, minutes, recap = '2026') => ({ row: { kind: 'artist', title, rank, minutes, recap } });
const song = (name, rank, status) => ({
  row: { kind: 'song', title: 'Track ' + rank, id: String(rank), rank, plays: 40, recap: '2026',
    match: status ? { item: { hitStatus: status, hitEvidenceUrl: 'https://example.com/track' } } : undefined },
  genres: [recognize(name).genre ?? 'Hip-Hop/Rap'], credits: [name],
});
const run = rows => surprise(rows, recognize, name => name.toLowerCase(), key => key === 'kompa artist' ? '/fixture.png' : undefined);
const entries = [
  artist('Scene Rapper', 2, 800), artist('Star A', 5, 700), artist('Star B', 6, 600),
  artist('Regional Pick', 50, 98), artist('Unknown Act', 10, 230),
  song('Kompa Artist', 6), song('Star A', 4), song('Star A', 7),
  ...[30, 33, 56, 61].map(rank => song('Catalog Act', rank)),
];
const result = run(entries);
assert(result.some(item => item.name === 'Regional Pick' && /#50/.test(item.evidence)));
assert(result.some(item => item.kind === 'ranking' && /Star A \(#5\)/.test(item.evidence)));
assert(result.some(item => item.kind === 'genre' && item.artwork === '/fixture.png'));
assert(result.some(item => item.kind === 'catalog' && item.heading !== 'Certified Deep Cut'));
assert(!result.some(item => item.name === 'Unknown Act'));
assert.equal(new Set(result.map(item => item.name)).size, result.length);
assert(!run([artist('Scene Rapper', 2, 800), artist('Star A', 5, 700, '2024'), artist('Star B', 6, 600, '2024')])
  .some(item => item.kind === 'ranking'));
assert(run([25, 26, 27, 28].map(rank => song('Catalog Act', rank, 'deep cut'))).some(item => item.heading === 'Certified Deep Cut'));
console.log('Aux DNA artist spotlight fixtures passed, including rank 50, scene contrast, evidence gating, and recap boundaries.');
