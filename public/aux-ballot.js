'use strict';

function normalizeSongText(value) {
  return value.normalize('NFKD').toLowerCase()
    .replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function groupAuxSubmissions(submissions) {
  const groups = new Map();
  submissions.forEach((song, player) => {
    const key = JSON.stringify([normalizeSongText(song.title), normalizeSongText(song.artist)]);
    if (!groups.has(key)) groups.set(key, { id: player, ...song, players: [] });
    groups.get(key).players.push(player);
  });
  return [...groups.values()];
}

if (typeof module !== 'undefined') module.exports = { normalizeSongText, groupAuxSubmissions };
