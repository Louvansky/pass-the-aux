'use strict';

const artists = require('../data/artists.json');
const songs = require('../data/songs.json');
const { makeListeningCatalog, verified } = require('../blind-listening');

const priorities = [
  'Hip-Hop/Rap', 'R&B', 'Afrobeats', 'Pop', 'Haitian Kompa', 'Dancehall',
  'Latin', 'Reggae', 'Gospel', 'Rock', 'Jazz',
];
const listening = makeListeningCatalog(songs);
const coverage = artists.map(artist => ({
  ...artist,
  clips: new Set(listening.artistTracks(artist.id).filter(verified).map(track => track.youtubeId)).size,
}));

function groupStats(genre, index) {
  const rows = coverage.filter(artist => artist.genre === genre);
  const major = rows.filter(artist => artist.popularity === 'Very mainstream');
  const other = rows.filter(artist => artist.popularity !== 'Very mainstream');
  const majorGoal = index < 5 ? 8 : 3;
  const otherGoal = index < 5 ? 3 : 1;
  return {
    genre, total: rows.length, covered: rows.filter(artist => artist.clips > 0).length,
    missing: rows.filter(artist => !artist.clips),
    shallow: [...major.filter(artist => artist.clips > 0 && artist.clips < majorGoal),
      ...other.filter(artist => artist.clips > 0 && artist.clips < otherGoal)],
    majorMet: major.filter(artist => artist.clips >= majorGoal).length, majorTotal: major.length,
    otherMet: other.filter(artist => artist.clips >= otherGoal).length, otherTotal: other.length,
  };
}

function names(rows, showCount = false) {
  return [...rows].sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }))
    .map(artist => showCount ? `${artist.name} (${artist.clips})` : artist.name).join(', ') || 'None.';
}

const groups = priorities.map(groupStats);
const covered = groups.reduce((count, group) => count + group.covered, 0);
const lines = [
  '# Playback coverage',
  '',
  `**${covered} of ${coverage.length} artists** have at least one linked video. ${coverage.length - covered} use song-specific YouTube search fallbacks.`,
  '',
  'The order below is the curation priority. Hip-Hop/Rap through Haitian Kompa aim for 8–15 distinct clips for major artists and 3–6 for other artists. The other genres use 1–2 clips for less prominent artists and aim for at least three for major artists. Major means the catalog’s Very mainstream tier. The table counts artists at the lower end of their target or above.',
  '',
  'A linked video is a distinct YouTube ID in the listening catalog. This report checks the local catalog. It does not measure live playback, which can vary by viewer, device, region, or uploader settings. Crossover artists count once under their primary genre.',
  '',
  '| Priority | Genre | Artists | With video | Without video | Major floor met | Other floor met |',
  '| ---: | --- | ---: | ---: | ---: | ---: | ---: |',
];
groups.forEach((group, index) => {
  lines.push(`| ${index + 1} | ${group.genre} | ${group.total} | ${group.covered} | ${group.missing.length} | ${group.majorMet} / ${group.majorTotal} | ${group.otherMet} / ${group.otherTotal} |`);
});
for (const group of groups) {
  lines.push('', `## ${group.genre}`, '', '**No linked video**', '', names(group.missing),
    '', '**Has playback links and falls below the depth floor**', '', names(group.shallow, true));
}
console.log(lines.join('\n'));
