'use strict';

const assert = require('node:assert/strict');
const { analyze } = require('../aux-dna-analysis');
const make = names => ({
  nickname: 'Fixture', source: 'Manual profile', ranked: true, roast: false, genres: [],
  rows: names.map((title, i) => ({ kind: 'artist', title, rank: i + 1, minutes: 500 - i * 22 })),
});
const cases = [
  [['Drake', 'Lil Poppa', 'NoCap', 'Rod Wave', 'Rylo Rodriguez', 'PARTYNEXTDOOR'], /Hunxho|Yungeen Ace|Morray|Toosii|OMB Peezy/],
  [['Klass', 'Carimi', 'T-Vice', 'Nu-Look', 'Yani Martelly'], /Harmonik|Zenglen/],
  [['Wizkid', 'P-Square', 'Rema', 'Tems', 'Carimi'], /Burna Boy/],
  [['SZA', 'PARTYNEXTDOOR', 'Frank Ocean', 'The Weeknd', 'Brandy'], /Brent Faiyaz|Bryson Tiller/],
  [['MF DOOM', 'billy woods', 'Ka', 'Nas', 'G Herbo'], /Aesop Rock/],
  [['Queen', 'Metallica', 'Nirvana', 'Radiohead', 'Foo Fighters'], /Pearl Jam|Soundgarden|Black Sabbath/],
  [['Taylor Swift', 'Olivia Rodrigo', 'Dua Lipa', 'Ariana Grande', 'Billie Eilish'], /Adele|The Weeknd/],
];
for (const [names, expected] of cases) {
  const { recommendations, alternate } = analyze(make(names));
  assert(recommendations.some(item => expected.test(item.title + ' ' + (item.artist ?? ''))), names[0]);
  const newArtists = [...recommendations.filter(item => item.category !== 'Dig Deeper'), ...alternate].map(item => item.artist ?? item.title);
  assert.equal(new Set(newArtists).size, newArtists.length);
  assert(newArtists.every(name => !names.includes(name)));
  assert([...recommendations, ...alternate].every(item => item.kind === 'song' || item.starter?.title));
  assert(alternate.every(item => item.reason.includes('If you come back to')));
}
const profile = make(cases[0][0]);
profile.rows.push(...['Fireworks (feat. Alicia Keys)', 'Keep the Family Close', 'The Resistance'].map(title => ({ title, kind: 'song', artist: 'Drake' })));
assert(!analyze(profile).recommendations.some(item => item.artist === 'Drake' && item.category === 'Dig Deeper'));
assert.deepEqual(analyze(make(['Unknown 1', 'Unknown 2', 'Unknown 3', 'Unknown 4', 'Unknown 5'])).recommendations, []);
console.log('Aux DNA recommendation fixtures passed for seven contrasting rotations, heard cuts, and insufficient evidence.');
