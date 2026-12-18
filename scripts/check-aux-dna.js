'use strict';

const assert = require('node:assert/strict');
const { once } = require('node:events');
const app = require('../server');
const input = require('../public/aux-dna-input');
const imports = require('../public/aux-dna-imports');
const screenshots = require('../public/aux-dna-screenshot-parser');

async function run() {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api/aux-dna/';
  const post = async (route, body, expected = 200, raw = false, type = 'application/json') => {
    const response = await fetch(base + route, { method: 'POST', headers: { 'Content-Type': type },
      body: raw ? body : JSON.stringify(body) });
    const result = await response.json();
    assert.equal(response.status, expected, result.error);
    return result;
  };
  const make = (names, overrides = {}) => ({ nickname: 'Fixture', source: 'Manual profile', period: '2025',
    genres: [], ranked: true, roast: false, rows: names.map(title => ({ kind: 'artist', title })), ...overrides });
  try {
    assert.deepEqual(input.parseList('1. California Love — Tupac | 25 plays\n2. If You Know You Know — Pusha T (10 minutes)', 'song').rows,
      [{ kind: 'song', title: 'California Love', artist: 'Tupac', plays: 25 },
        { kind: 'song', title: 'If You Know You Know', artist: 'Pusha T', minutes: 10 }]);
    assert.equal(input.dedupe([{ kind: 'artist', title: 'Beyoncé' }, { kind: 'artist', title: 'BEYONCE' }]).duplicates, 1);
    const localCsv = imports.parseHistory('track,artist,plays,minutes\n"Hello, Again",Example Artist,3,12.2\n"Hello, Again",Example Artist,2,3', true);
    assert.deepEqual(localCsv.rows, [{ kind: 'song', title: 'Hello, Again', artist: 'Example Artist', plays: 5, minutes: 15.2 }]);
    const localJson = imports.parseHistory(JSON.stringify([
      { master_metadata_track_name: 'California Love', master_metadata_album_artist_name: 'Tupac', ms_played: 120000, ip_addr: 'private' },
      { master_metadata_track_name: 'California Love', master_metadata_album_artist_name: 'Tupac', ms_played: 60000, ts: 'private' },
    ]), false);
    assert.deepEqual(localJson.rows, [{ kind: 'song', title: 'California Love', artist: 'Tupac', plays: 2, minutes: 3 }]);
    const lastFm = imports.parseHistory(JSON.stringify({ recenttracks: { track: [
      { name: 'California Love', artist: { '#text': 'Tupac' }, date: { uts: '1234' } },
    ] } }), false);
    assert.deepEqual(lastFm.rows, [{ kind: 'song', title: 'California Love', artist: 'Tupac', plays: 1 }]);
    assert.throws(() => imports.parseHistory('[{"email":"inapplicable"}]', false));
    const replay = screenshots.parse('Apple Music Replay 2025\n12,500\nMinutes listened\nTop Songs\n1\nCalifornia Love\nTupac\n2. Unlisted Song — Unknown Artist\nTop Albums\n1. SOS — SZA', 'artist');
    assert.equal(replay.minutes, 12500);
    assert.equal(replay.source, 'Apple Music Replay');
    assert.equal(replay.period, '2025');
    assert.deepEqual(replay.rows.map(({ kind, artist, rank }) => [kind, artist, rank]),
      [['song', 'Tupac', 1], ['song', 'Unknown Artist', 2], ['album', 'SZA', 1]]);
    const appleSongs = screenshots.parse('Your Top Songs of All Time ›\n1 stupid song\nOlivia Rodrigo + 675 plays\n2 2SIDED\nArlo Parks - 588 plays\n3 the cure\nOlivia Rodrigo · 491 plays\n4 Man | Need\nOlivia Dean « 212 plays', undefined,
      { layout: 'apple', ocr: true });
    assert.equal(appleSongs.period, 'All time');
    const continuation = Array.from({ length: 21 }, (_, i) =>
      `${22 + i} Replay Track ${22 + i}\nSample Artist · 40 Plays`).join('\n');
    const later = screenshots.parse(continuation, 'song', { layout: 'apple', ocr: true, structuredChart: true });
    assert.deepEqual(later.rows.map(row => row.rank), Array.from({ length: 21 }, (_, i) => i + 22));
    assert(later.rows.every(row => row.plays === 40));
    const original = { kind: 'song', title: 'Unlisted Rotation', artist: 'First & Second', rank: 22, plays: 40, recap: 'Example / 2026' };
    const overlap = input.dedupe([original, { ...original }, { ...original, recap: 'Example / 2025' },
      { ...original, title: 'Unlisted Rotation (Remix)' }, { ...original, artist: 'First & Third' }]);
    assert.equal(overlap.rows.length, 4);
    assert.equal(overlap.duplicates, 1);
    assert(overlap.rows.every(row => row.plays === 40));
    assert.equal(appleSongs.plays, undefined);
    assert.deepEqual(appleSongs.rows.map(({ title, artist, rank, plays }) => [title, artist, rank, plays]),
      [['stupid song', 'Olivia Rodrigo', 1, 675], ['2SIDED', 'Arlo Parks', 2, 588],
        ['the cure', 'Olivia Rodrigo', 3, 491], ['Man | Need', 'Olivia Dean', 4, 212]]);
    const appleArtists = screenshots.parse('Top Artists of 2025\n1 Tame Impala\n343 minutes\nFlorence + the Machine\n5 .\n128 minutes',
      undefined, { layout: 'apple', ocr: true });
    assert.equal(appleArtists.minutes, undefined);
    assert.deepEqual(appleArtists.rows.map(row => [row.rank, row.minutes]), [[1, 343], [5, 128]]);
    assert.equal(screenshots.parse('You’ve listened for\nover 771,456 minutes\nsince 2022.').minutes, 771456);
    const wrapped = screenshots.parse('Spotify Wrapped 2025\nTop Songs\n1. SOS\nSZA\n2. California Love — Tupac\nMinutes Listened\n5,600',
      undefined, { layout: 'spotify', ocr: true });
    assert.deepEqual(wrapped.rows.map(row => [row.artist, row.rank]), [['SZA', 1], ['Tupac', 2]]);
    assert.equal(wrapped.minutes, 5600);
    const multilingual = screenshots.parse('Top Songs of 2026\n1 Kè m’ — Étoile (feat. A & B) 🅴\nCœur, Òd & Ñu · 7 Plays\n2 L’été [live] | Acústico\nDúo Ñ · 5 Plays',
      undefined, { layout: 'apple', ocr: true, structuredChart: true });
    assert.deepEqual(multilingual.rows.map(({ title, artist, plays }) => [title, artist, plays]),
      [['Kè m’ — Étoile (feat. A & B)', 'Cœur, Òd & Ñu', 7], ['L’été [live] | Acústico', 'Dúo Ñ', 5]]);
    assert.match(multilingual.rows[0].ocrText, /🅴\nCœur/);
    const overlapping = input.dedupe([...multilingual.rows, { ...multilingual.rows[0], plays: 8 }]);
    assert.equal(overlapping.duplicates, 1);
    assert.equal(overlapping.rows[0].plays, 8);
    const scannedWithGaps = screenshots.parse('Top Songs of 2026\n7 Song A\nArtist A · 8 plays\n8 Song B\nArtist B\nSong C\nArtist C · 3 plays\n10 Song D\nArtist D · 2 plays',
      undefined, { layout: 'apple', ocr: true, structuredChart: true });
    assert.deepEqual(scannedWithGaps.rows.map(row => [row.title, row.rank, row.plays]), [
      ['Song A', 7, 8], ['Song B', 8, undefined], ['Song C', undefined, 3], ['Song D', 10, 2],
    ]);
    const history = [
      { trackName: 'Track One', artistName: 'Artist One', endTime: '2025-01-05 09:00', msPlayed: 60000, ip_addr: 'private' },
      { trackName: 'Track Two', artistName: 'Artist Two', endTime: '2025-02-03 09:00', msPlayed: 90000 },
    ];
    const january = imports.parseHistory(JSON.stringify([history[0], history[0], history[1]]), false,
      { from: '2025-01-01', to: '2025-01-31' });
    assert.deepEqual(january.rows, [{ kind: 'song', title: 'Track One', artist: 'Artist One', plays: 1, minutes: 1 }]);
    assert.equal(january.period, '2025-01-01 to 2025-01-31');
    assert.match(january.notices.join(' '), /1 duplicate listening events ignored/);
    assert.throws(() => imports.parseHistory(JSON.stringify(history), false, { from: '2026-01-01' }), /No dated music records/);
    const apple = imports.parseHistory('Song Name\tArtist Name\tEvent Start Timestamp\tPlay Duration Milliseconds\nSOS\tSZA\t2025-08-01T12:00:00Z\t90000', true);
    assert.deepEqual(apple.rows, [{ kind: 'song', title: 'SOS', artist: 'SZA', plays: 1, minutes: 1.5 }]);

    const recognition = await post('recognize', { rows: [
      { kind: 'artist', title: 'NBA YoungBoy' },
      { kind: 'artist', title: 'beyonce' },
      { kind: 'song', title: 'California Love (feat. Dr. Dre)', artist: 'Tupac' },
      { kind: 'song', title: 'California Love' },
      { kind: 'artist', title: 'Unlisted Fixture Name' },
      { kind: 'artist', title: 'Kendrck Lamar' },
      { kind: 'song', title: 'HUMBLE.', artist: 'Kendrick Lamaar' },
      { kind: 'song', title: 'HUMBLE.', artist: 'Kendrick Lamar & Example Artist' },
    ] });
    assert.equal(recognition.matches[0].match.title, 'YoungBoy Never Broke Again');
    assert.equal(recognition.matches[1].match.title, 'Beyoncé');
    assert.equal(recognition.matches[2].match.title, 'California Love');
    assert.equal(recognition.matches[3].match, null);
    assert(recognition.matches[3].choices.length > 0);
    assert.equal(recognition.matches[4].match, null);
    assert.equal(recognition.matches[5].match, null);
    assert(recognition.matches[5].choices.some(choice => choice.title === 'Kendrick Lamar'));
    assert.equal(recognition.matches[6].match, null);
    assert(recognition.matches[6].choices.some(choice => choice.artist === 'Kendrick Lamar'));
    assert.equal(recognition.matches[7].match, null);
    assert(recognition.matches[7].choices.some(choice => choice.artist === 'Kendrick Lamar'));

    const rotation = make(['NBA YoungBoy', 'NoCap', 'SZA', 'Beyoncé', 'The Weeknd', 'Unlisted Fixture Name']);
    const analysis = await post('analyze', rotation);
    assert.deepEqual(await post('analyze', rotation), analysis);
    assert.equal(analysis.matched, 5);
    assert.equal(analysis.favorites.artist.at(-1).title, 'Unlisted Fixture Name');
    assert(!analysis.metrics.some(item => item.name === 'Listening concentration'));
    const tracked = { ...rotation, rows: rotation.rows.map((row, index) => ({ ...row, plays: [40, 12, 9, 7, 5, 2][index] })) };
    assert((await post('analyze', tracked)).metrics.some(item => item.name === 'Listening concentration' && item.value === 53));
    assert(analysis.recommendations.every(item => item.id && item.title));
    const styles = [
      ['mainstream rap', ['Drake', 'Future', 'Kendrick Lamar', 'Lil Wayne', 'Jay-Z'], 'Hip-Hop/Rap'],
      ['melodic rap', ['Lil Poppa', 'Rod Wave', 'NoCap', 'Rylo Rodriguez', 'Lil Durk'], 'Hip-Hop/Rap'],
      ['underground hip-hop', ['MF DOOM', 'Aesop Rock', 'El-P', 'Ka', 'billy woods'], 'Hip-Hop/Rap'],
      ['R&B', ['SZA', 'Aaliyah', 'D’Angelo', 'Brandy', 'Toni Braxton'], 'R&B'],
      ['Afrobeats and Kompa', ['Burna Boy', 'Wizkid', 'Davido', 'Carimi', 'Klass'], 'Afrobeats'],
      ['rock', ['Queen', 'Metallica', 'Radiohead', 'Nirvana', 'The Beatles'], 'Rock'],
      ['pop', ['Taylor Swift', 'Adele', 'Madonna', 'Lady Gaga', 'Britney Spears'], 'Pop'],
      ['mixed genres', ['Drake', 'Burna Boy', 'Carimi', 'Aaliyah', 'Queen'], null],
    ];
    styles.push(['Kompa', ['Carimi', 'Klass', 'T-Vice', 'Nu-Look', 'Tabou Combo', 'Harmonik', 'Zenglen', 'Disip'], 'Haitian Kompa'],
      ['Afrobeats', ['Burna Boy', 'Wizkid', 'Davido', 'Rema', 'Tems', 'P-Square', 'Tekno', 'Olamide'], 'Afrobeats']);
    const signatures = new Set();
    for (const [label, names, genre] of styles) {
      const result = await post('analyze', make(names));
      assert.equal(result.picks, names.length, label);
      assert.equal(new Set(result.awards.map(award => award.id)).size, result.awards.length, label);
      assert(result.awards.every(award => award.rule && award.evidence && award.glyph), label);
      signatures.add(JSON.stringify([result.archetypes.map(item => item.name), result.awards.map(item => item.id)]));
      if (result.voices.analyst.length) assert.notDeepEqual(result.voices.analyst, result.voices.roast);
      assert.equal(result.fingerprint.version, 2, label);
      if (genre) assert.equal(result.genres[0]?.name, genre, label);
      const shares = new Set(['Mainstream familiarity', 'Underground appreciation', 'Dedicated fanbase appreciation',
        'Scene and regional appreciation', 'Nostalgia', 'Artist loyalty']);
      assert(result.metrics.every(item => item.evidence && item.confidence && (item.value !== 100 || shares.has(item.name))), label);
      if (label === 'melodic rap') {
        const narrative = result.metrics.find(item => item.name === 'Storytelling appreciation');
        assert(narrative.value >= 70 && narrative.evidence.direct === 0, label);
        const detail = result.explanations['Storytelling appreciation'];
        assert(detail.examples.length >= 3 && detail.examples.every(item => names.includes(item.title) && !item.direct), label);
        assert(detail.balance.includes('assessed picks'), label);
      }
    }
    assert(signatures.size >= 5);
    const specialist = await post('analyze', make([], { rows:
      ['Drake', 'Lil Poppa', 'Future', 'Lil Baby', 'NoCap', 'Rylo Rodriguez', 'P-Square', 'Carimi', 'Unknown Fixture'].map((title, i) =>
        ({ kind: 'artist', title, rank: i + 1, minutes: 340 - i * 28 })) }));
    assert.equal(specialist.recognition.standout[0].name, 'Lil Poppa');
    assert.deepEqual(specialist.recognition.standout[0].outranks, ['Future', 'Lil Baby']);
    assert.equal(specialist.recognition.standout.find(row => row.name === 'P-Square').tier, 'Established Genre Star');
    assert(specialist.metrics.find(item => item.name === 'Mainstream familiarity').value > 0);
    assert(specialist.metrics.find(item => item.name === 'Dedicated fanbase appreciation').value > 0);
    assert.equal(specialist.metrics.find(item => item.name === 'Underground appreciation').value, null);
    assert(!specialist.recognition.tiers.some(item => item.name === 'Unknown or Insufficient Metadata'));
    const { artistRecognition } = require('../aux-dna-analysis');
    for (const [tier, names] of [
      ['Global Superstar', ['Drake', 'Beyoncé', 'Rihanna', 'Michael Jackson', 'Bad Bunny', 'Taylor Swift']],
      ['Major Mainstream', ['Future', 'Lil Baby', 'Lil Durk', 'Travis Scott', '21 Savage']],
      ['Established Genre Star', ['Gunna', 'G Herbo', 'A Boogie wit da Hoodie', 'Polo G']],
      ['Dedicated Fanbase', ['Lil Poppa', 'NoCap', 'Rylo Rodriguez', 'Hotboii']],
      ['Regional or Niche Recognition', ['Lil Zay Osama', 'Lil Kee', 'OMB Peezy', 'Lil Reese']],
    ]) for (const name of names) assert.equal(artistRecognition(name).tier, tier, name);
    const { canonicalArtist } = require('../aux-dna');
    const curatedKeys = new Set(Object.keys(require('../data/aux-dna-recognition.json')).map(canonicalArtist));
    for (const { name } of require('../data/artists.json')) {
      assert.equal(artistRecognition(name).metadataConfidence === 'unclassified', !curatedKeys.has(canonicalArtist(name)), name);
    }
    const thinRecognition = await post('analyze', make(['Drake', 'Future', 'Lil Baby',
      ...Array.from({ length: 20 }, (_, i) => 'Unclassified Artist ' + i)], { ranked: false }));
    assert(thinRecognition.recognition.classifiedWeight < 30);
    assert.equal(thinRecognition.metrics.find(item => item.name === 'Mainstream familiarity').value, null);
    const recognitionReplay = await post('analyze', make([], { rows: [
      ['Drake', 1, 3971], ['Lil Poppa', 2, 2775], ['Lil Durk', 4, 2178],
      ['Lil Baby', 6, 1134], ['Future', 8, 958], ['Rylo Rodriguez', 11, 858],
      ['Lil Zay Osama', 12, 634], ['Lil Kee', 20, 290],
    ].map(([title, rank, minutes]) => ({ kind: 'artist', title, rank, minutes })) }));
    assert(recognitionReplay.artistSurprises.some(item => item.name === 'Lil Poppa' && item.kind === 'ranking' && item.evidence.includes('Future')));
    assert(recognitionReplay.artistSurprises.some(item => item.name === 'Lil Kee' && item.kind === 'discovery' && item.evidence.includes('#20')));
    const independent = await post('analyze', make(['billy woods', 'Armand Hammer', 'Nas', 'Ka', 'MF DOOM']));
    assert(independent.recognition.tiers.some(item => item.name === 'Underground or Independent Discovery'));
    const relative = make(['SZA', 'Beyoncé', 'J. Cole', 'Drake', '2Pac', 'Nas', 'Wizkid']);
    const identical = await post('compare', { profiles: [rotation, rotation] });
    assert.equal(identical.score, 100);
    const pair = await post('compare', { profiles: [rotation, relative] });
    const reversed = await post('compare', { profiles: [relative, rotation] });
    assert.equal(pair.score, reversed.score);
    assert.deepEqual(pair.components, reversed.components);
    assert(pair.score < identical.score && pair.sharedArtists.includes('SZA'));
    const other = make(['Miles Davis', 'John Coltrane', 'Ella Fitzgerald', 'Queen', 'Metallica']);
    assert(pair.components.some(item => item.name === 'Subgenres'));
    assert(!pair.components.some(item => item.name === 'Albums'));
    assert(pair.similarities.length);
    const albumRow = { kind: 'album', title: 'Fixture Shared Album', artist: 'Fixture Artist' };
    const albumPair = await post('compare', { profiles: [rotation, relative].map(profile =>
      ({ ...profile, rows: [...profile.rows, albumRow] })) });
    assert.equal(albumPair.components.find(item => item.name === 'Albums').similarity, 100);
    assert(albumPair.sharedAlbums[0].includes(albumRow.title));
    assert(analysis.alternate.length >= 3);
    assert(analysis.alternate.every(item => item.id && item.lane && item.reason && !rotation.rows.some(row => row.title === item.title)));
    const sorted = await post('match', { profile: rotation, candidates: [other, relative, rotation] });
    assert.deepEqual(sorted.matches.map(item => item.index), [2, 1, 0]);
    const veryThin = make([], { rows: Array.from({ length: 5 }, (_, i) => ({ kind: 'song', title: 'Unlisted title ' + i, artist: 'Single unlisted artist' })) });
    const limited = await post('analyze', veryThin);
    assert(Number.isInteger(limited.overall));
    assert.equal(limited.matched, 0);
    assert.equal(limited.metrics.find(item => item.name === 'Storytelling appreciation').value, null);
    assert.equal(limited.completeness, 100);
    assert.equal(limited.metadataCounts.releaseYear, 0);
    assert.equal((await post('analyze', { ...veryThin, rows: veryThin.rows.map(({ artist, ...row }) => row) })).overall, null);
    assert.equal((await post('compare', { profiles: [veryThin, rotation] })).score, null);
    function songs(count) {
      return Array.from({ length: count }, (_, i) => ({
        kind: 'song', title: 'Kreyòl inédit ' + (i + 1), rank: i + 1,
        artist: i % 2 ? 'Veeze, Lil Baby & Rylo Rodriguez' : 'Artiste inconnu', plays: i + 1,
      }));
    }
    for (const size of [20, 50, 100, 200]) {
      const rows = songs(size);
      const result = await post('analyze', make([], { rows }));
      assert.equal(result.picks, size);
      assert.equal(result.matched, 0);
      assert.equal(result.completeness, 100);
      assert.equal(result.metadataCounts.artistFallback, size / 2);
      assert.equal(result.favorites.song.at(-1).rank, size);
      assert.equal(result.favorites.song[1].artist, 'Veeze, Lil Baby & Rylo Rodriguez');
      assert(result.topArtistCards.some(artist => artist.title === 'Rylo Rodriguez'));
      assert(result.topArtistCards.some(artist => artist.title === 'Artiste inconnu'));
      assert(!result.topArtistCards.some(artist => artist.title.includes(' & ')));
      assert.equal(result.frequencyTotals.song.plays.total, size * (size + 1) / 2);
      assert(Number.isInteger(result.overall));
    }
    const mixedRows = [...songs(200), ...['artist', 'album'].flatMap(kind => Array.from({ length: 100 }, (_, i) => ({
      kind, title: kind + ' international ' + i, rank: i + 1, ...(kind === 'album' ? { artist: 'Grupo Ñ' } : {}),
    })))];
    const mixed = await post('analyze', make([], { rows: mixedRows }));
    assert.equal(mixed.picks, 400);
    assert.deepEqual(mixed.counts, { artist: 100, song: 200, album: 100 });
    assert.equal(mixed.favorites.album.length, 100);
    const overlapRows = songs(20);
    const overlapped = await post('analyze', make([], { rows: [...overlapRows, ...overlapRows.slice(5, 10)] }));
    assert.equal(overlapped.picks, 20);
    assert.equal(overlapped.frequencyTotals.song.plays.total, 210);
    await post('analyze', make([], { rows: [...songs(200), { kind: 'song', title: 'Over limit' }] }), 400);

    await post('analyze', make(['2Pac', 'Tupac', 'Drake', 'Nas', 'SZA']), 400);
    await post('analyze', { ...rotation, rawHistory: [] }, 400);
    await post('analyze', { ...rotation, rows: [{ kind: 'artist', title: 'SZA', plays: -1 }] }, 400);
    await post('recognize', { rows: Array.from({ length: 101 }, (_, i) => ({ kind: 'artist', title: String(i) })) }, 400);
    await post('match', { profile: rotation, candidates: [] }, 400);
    await post('analyze', '', 400, true);
    await post('analyze', '{', 400, true);
    await post('analyze', 'x'.repeat(1024 * 1024 + 20), 413, true);
    await post('analyze', '{}', 415, true, 'text/plain');
    console.log(`Aux DNA fixtures passed: aliases, ambiguity, unknown retention, local parsing, deterministic metrics, privacy schema, symmetry, matching, and rejection. Fixture similarity: self ${identical.score}, partial ${pair.score}, distant ${sorted.matches.at(-1).score}.`);
  } finally {
    server.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
