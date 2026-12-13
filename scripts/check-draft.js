'use strict';

const assert = require('node:assert/strict');
const { once } = require('node:events');
const app = require('../server');
const rules = require('../public/draft-rules');
const artistCatalog = require('../data/artists.json');
const curated = { ...require('../data/draft-ratings.json'), ...require('../data/draft-ratings-expanded.json') };
const { rateArtist, challengeFit } = require('../draft-ratings');
const { genreNames, entryGenres } = require('../music-genres');

const participants = Array.from({ length: 6 }, (_, index) =>
  ({ name: `Player ${index + 1}`, label: `Label ${index + 1}`, cpu: index > 0 }));
const settings = { genres: genreNames, era: 'All Time', popularity: 'Balanced mix',
  challenge: Object.keys(rules.challenges)[0], size: 3, timer: 0, order: 'manual',
  difficulty: 'Expert', showdown: 'score', participants: participants.slice(0, 2) };

async function run() {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const root = `http://127.0.0.1:${server.address().port}`;
  const post = async (path, value, status = 200, encoded = false, type = 'application/json') => {
    const response = await fetch(root + path, { method: 'POST', headers: { 'Content-Type': type },
      body: encoded ? value : JSON.stringify(value) });
    const data = await response.json();
    assert.equal(response.status, status, data.error);
    if (status >= 400) assert.equal(typeof data.error, 'string');
    return data;
  };

  async function play(options, manage = false) {
    const { board, seed, lineup, priorities } = await post('/api/draft', options);
    assert.equal(new Set(board.map(artist => artist.id)).size, board.length);
    assert.equal(new Set(lineup.filter(player => player.cpu).map(player => player.personality)).size,
      lineup.filter(player => player.cpu).length);
    const rosters = lineup.map(() => []);
    const remaining = [...board];
    const picks = rules.order(lineup.length, options.size).map(player => {
      const artist = rules.cpuPick(remaining, rosters[player], lineup[player], priorities, options.difficulty);
      remaining.splice(remaining.indexOf(artist), 1);
      rosters[player].push(artist);
      return artist.id;
    });
    const moves = [];
    if (manage) {
      moves.push({ type: 'sign', player: 0, give: rosters[0][0].id, receive: remaining[0].id },
        { type: 'trade', player: 0, partner: 1, give: remaining[0].id, receive: rosters[1][0].id });
      const managed = rules.rosterMoves(picks, moves, lineup.length, options.size, board.map(artist => artist.id));
      assert(!managed.error);
      assert.equal(new Set(managed.rosters.flat()).size, picks.length);
      managed.rosters.forEach((ids, player) => { rosters[player] = ids.map(id => board.find(artist => artist.id === id)); });
    }
    const rounds = [];
    const used = new Map();
    for (let index = 0; index < rules.categories.length; index++) {
      const representatives = rosters.map(roster => {
        const available = roster.filter(artist => (used.get(artist.id) ?? 0) < rules.usageLimit(options.size));
        const artist = rules.cpuRepresentative(available, roster, index, priorities, options.difficulty);
        used.set(artist.id, (used.get(artist.id) ?? 0) + 1);
        return artist.id;
      });
      rounds.push({ representatives, ...(options.showdown === 'vote' ?
        { votes: lineup.map((_, index) => (index + 1) % lineup.length) } : {}) });
    }
    const payload = { settings: { ...options, participants: lineup.map(({ name, label, cpu }) => ({ name, label, cpu })) },
      seed, picks, moves, rounds };
    const result = await post('/api/draft/showdown', payload);
    result.rounds.forEach(({ category, scores }, index) => {
      assert.equal(category, rules.categories[index]);
      assert.deepEqual(scores, rosters.map((roster, player) => options.showdown === 'vote' ? 1 :
        rules.roundScore(category, roster.find(artist => artist.id === rounds[index].representatives[player]), roster, priorities)));
    });
    return { payload, result };
  }

  try {
    assert.equal(rules.cpuAcceptsTrade(-3), false);
    assert.equal(rules.cpuAcceptsTrade(.4), true);
    const testRounds = [[90, 80], [58, 65], [50, 60], [90, 88], [83, 81], [75, 82], [60, 92]];
    assert.equal(rules.scoreMatch(testRounds, 2, true)[0].wins, 5);
    const byId = new Map(artistCatalog.map(artist => [artist.id, artist]));
    assert(Object.entries(curated).every(([id, record]) => byId.has(id) && record.career.length === rules.attributes.length));
    assert.deepEqual(new Set(Object.keys(curated).map(id => byId.get(id).genre)), new Set(genreNames));
    for (const artist of artistCatalog) {
      const career = rateArtist(artist, { evaluation: 'Career', calibration: 'Expanded' });
      for (const value of Object.values(career.ratings)) assert(Number.isInteger(value) && value >= 1 && value <= 99);
      assert.deepEqual(career.ratings, rateArtist(artist, { evaluation: 'Career', calibration: 'Expanded', challenge: 'Ultimate Trap Roster' }).ratings);
      const loweredTier = rateArtist({ ...artist, popularity: 'Underrated' }, { evaluation: 'Career', calibration: 'Expanded' });
      for (const key of ['Lyricism', 'Emotion', 'Versatility', 'Storytelling']) assert.equal(career.ratings[key], loweredTier.ratings[key]);
    }
    const rate = id => rateArtist(byId.get(`artist-${id}`), { calibration: 'Expanded' });
    for (const id of ['the-weeknd', 'bruno-mars', 'rihanna', 'elton-john']) assert(rate(id).ratings.Hitmaking >= 97);
    assert.equal(rate('mf-doom').ratings.Lyricism, 99);
    assert.equal(rate('chief-keef').ratings['Cultural impact'], 98);
    assert.equal(rules.archetype({ id: 'artist-dj-khaled', ...rate('dj-khaled') }), 'Creative executive');
    const carti = byId.get('artist-playboi-carti');
    assert(rules.isTrap(carti));
    const oldCareer = rateArtist(carti, { evaluation: 'Career' });
    assert.equal(oldCareer.ratingSource, 'Estimated career');
    assert.equal(rate('playboi-carti').ratingSource, 'Curated career');
    const michael = byId.get('artist-michael-jackson');
    assert.equal(rateArtist(michael, {}).ratings.Hitmaking, 99);
    assert.equal(rateArtist(michael, { evaluation: 'Current' }).eligible, false);
    assert.equal(rateArtist(michael, { evaluation: 'Prime' }).ratings.Melody, 99);
    const future = byId.get('artist-future');
    assert.equal(challengeFit({ ...future, ...rateArtist(future, {}) }, 'trap', ['Production', 'Hitmaking'], true), 99);
    assert.equal(challengeFit({ ...michael, ...rateArtist(michael, {}) }, 'trap', ['Production', 'Hitmaking'], false), 35);
    const newer = await play({ ...settings, evaluation: 'Career', overrides: {
      'artist-michael-jackson': { Production: 77 },
    } }, true);
    const badMove = structuredClone(newer.payload);
    badMove.moves[1].receive = badMove.moves[1].give;
    await post('/api/draft/showdown', badMove, 400);
    const duplicateSign = structuredClone(newer.payload);
    duplicateSign.moves.push({ type: 'sign', player: 0, give: duplicateSign.moves[1].receive, receive: duplicateSign.moves[0].give });
    await post('/api/draft/showdown', duplicateSign, 400);
    await post('/api/draft', { ...settings, evaluation: 'Prime', overrides: { 'artist-michael-jackson': { Melody: 100 } } }, 400);
    await post('/api/draft', { ...settings, evaluation: 'Career', overrides: { 'unknown-artist': { Melody: 92 } } }, 400);
    const lookup = await fetch(root + '/api/draft/artists?q=Michael%20Jackson&evaluation=Career');
    assert.equal((await lookup.json()).artists[0].ratings.Hitmaking, 99);
    const badLookup = await fetch(root + '/api/draft/artists?q=&evaluation=Career');
    assert.equal(badLookup.status, 400);
    assert.deepEqual(rules.order(3, 3), [0, 1, 2, 2, 1, 0, 0, 1, 2]);
    const profiles = new Set();
    for (const challenge of Object.keys(rules.challenges)) {
      const custom = challenge === 'Custom Draft Challenge';
      const filters = { ...settings, challenge, ...(custom ? { priorities: ['Production', 'Emotion'] } : {}) };
      const draw = await post('/api/draft', filters);
      assert.equal(draw.board.length >= 6, true);
      profiles.add(draw.eligible);
    }
    assert(profiles.size >= 9);
    for (const genre of genreNames) {
      const { board } = await post('/api/draft', { ...settings, genres: [genre] });
      assert(board.every(artist => entryGenres(artist, [genre]).length));
    }
    const multi = ['R&B', 'Hip-Hop/Rap'];
    const { board } = await post('/api/draft', { ...settings, genres: multi });
    assert(multi.every(genre => board.some(artist => entryGenres(artist, [genre]).length)));
    assert(board.every(artist => entryGenres(artist, multi).length));
    const later = await post('/api/draft', { ...settings, genres: multi, recent: board.map(artist => artist.id) });
    assert(!later.board.some(artist => board.some(previous => previous.id === artist.id)));
    for (const size of rules.sizes) await play({ ...settings, size, participants, order: 'random', evaluation: 'Career', calibration: 'Expanded' });
    const rotation = artistCatalog.slice(0, 8).map(item => item.id);
    const rotationBoard = await post('/api/draft', { ...settings, rotation });
    assert.deepEqual(rotationBoard.board.map(item => item.id).sort(), rotation.slice().sort());
    await play({ ...settings, rotation });
    await post('/api/draft', { ...settings, rotation: [...rotation.slice(1), 'missing-artist'] }, 400);
    const { payload } = await play(settings);
    const duplicate = structuredClone(payload);
    duplicate.picks[1] = duplicate.picks[0];
    await post('/api/draft/showdown', duplicate, 400);
    const invalidPick = structuredClone(payload);
    invalidPick.picks[0] = 'unknown-artist';
    await post('/api/draft/showdown', invalidPick, 400);
    const badRound = structuredClone(payload);
    badRound.rounds[0].representatives.reverse();
    await post('/api/draft/showdown', badRound, 400);
    const overused = structuredClone(payload);
    overused.rounds.forEach(round => { round.representatives[0] = payload.picks[0]; });
    await post('/api/draft/showdown', overused, 400);
    const { payload: vote } = await play({ ...settings, showdown: 'vote',
      participants: participants.slice(0, 3).map(player => ({ ...player, cpu: false })) });
    vote.rounds[0].votes[0] = 0;
    await post('/api/draft/showdown', vote, 400);
    await post('/api/draft', { ...settings, genres: [] }, 400);
    await post('/api/draft', { ...settings, genres: ['Jazz'], challenge: 'Ultimate Trap Roster' }, 422);
    await post('/api/draft', { ...settings, challenge: { toString: null } }, 400);
    await post('/api/draft', { ...settings, order: 'unknown' }, 400);
    await post('/api/draft', { ...settings, participants: participants.map(player => ({ ...player, cpu: true })) }, 400);
    await post('/api/draft', '', 400, true);
    await post('/api/draft', '{"broken":', 400, true);
    await post('/api/draft', 'x'.repeat(29 * 1024), 413, true);
    await post('/api/draft', '{}', 415, true, 'text/plain');
    console.log('Music Draft API passed: 12 challenges, 11 genres, genre balance, recency, five roster sizes, six players, voting, scoring parity, and bad inputs.');
    console.log('Rating and management audit passed: 1,510 career ratings, 11 curated genres, calibration anchors, period fallback, overrides, and server trade replay.');
  } finally {
    server.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
