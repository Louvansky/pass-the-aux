'use strict';

const AlbumBroadcast = (() => {
  const days = ['Release Night', 'Day 1', 'Day 3', 'Day 5', 'Day 7'];
  const single = album => album.project.tracks[album.project.single].title;
  function standout(album, attribute, indices = album.tracks.map((_, i) => i)) {
    return indices.reduce((best, i) => best === undefined || album.tracks[i][attribute] > album.tracks[best][attribute] ? i : best, undefined);
  }
  function posts(album, day) {
    const { project, tracks, receptions, lead } = album;
    const core = receptions['Core artist fanbase'];
    const best = standout(album, 'replay');
    const bestTitle = project.tracks[best].title;
    const target = receptions[project.audience];
    switch (day) {
      case 0: return [
        ['@needleclub', 'Core fan', core.satisfaction >= 80 ? `${lead.name} sounds at home on this one. Starting with “${project.tracks[0].title}.”` :
          `“${project.tracks[core.weakest].title}” is a bigger left turn than I expected from ${lead.name}.`],
        ['@bsideonly', 'Tracklist watcher', `${project.tracks.length} tracks${project.discBreak ? ', two discs' : ''}. ${project.tracks.at(-1).purpose === 'Outro' ? 'Glad they gave the project a proper closer.' : 'Curious how the last track lands.'}`],
        ['@creditreader', 'Credits reader', album.features.length ? `Seeing ${album.features.join(', ')} in the feature credits caught my eye.` :
          `${lead.name} went solo. That leaves plenty of space for ${album.executive}’s production.`],
      ];
      case 1: return [
        ['@skipless', 'Casual listener', best === project.single ? `I get why they picked “${single(album)}.” It has the highest replay projection here.` :
          `“${bestTitle}” is my sleeper pick. I would’ve put that one out before “${single(album)}.”`],
        ['@versecheck', 'Hip-hop purist', `“${project.tracks[standout(album, 'lyricism')].title}” is where I’d start if you came for the writing.`],
      ];
      case 2: return [
        ['@afterhoursdesk', 'Fictional critic', `${album.critic}/100 from me. ${album.strengths[0]} stands out, but ${album.weakness} needs work.`],
        ['@smallroomfm', 'Underground listener', `“${project.tracks[receptions['Underground listeners'].strongest].title}” is the cut I’d spin first.`],
        ['@sidechainnotes', project.audience, `“${project.tracks[target.strongest].title}” lands for us. “${project.tracks[target.weakest].title}” is a harder sell.`],
      ];
      case 3: return [
        ['@chartcounter', 'Chart watcher', `The simulated week is tracking toward ${Math.round(album.sales * .9).toLocaleString()} units. ${album.reach >= 76 ? 'This one is reaching beyond the listening party.' : 'This looks more like a slow burn.'}`],
        ['@playlistline', 'Mainstream listener', `“${project.tracks[receptions['Mainstream listeners'].strongest].title}” is the one I’d put on a playlist.`],
      ];
      default: return [
        ['@chartcounter', 'Chart watcher', `Fictional debut at #${album.chart}. ${album.streams.toLocaleString()} simulated streams in the first week.`],
        ['@sleepersection', album.surprise, `I wasn’t the intended audience, but “${project.tracks[receptions[album.surprise].strongest].title}” is staying in rotation.`],
      ];
    }
  }
  function weeklyBenchmark(album) {
    const appeal = album.lead.commercialAppeal;
    if (!Number.isFinite(appeal)) return null;
    const expected = Math.round(5000 + (Math.max(0, appeal - 55) / 44) ** 1.8 * 33000);
    const ratio = album.sales / expected;
    return { expected, verdict: ratio >= 1.18 ? 'Above the lead’s benchmark' : ratio <= .82 ?
      'Below the lead’s benchmark' : 'In line with the lead’s benchmark' };
  }
  const grade = score => score >= 97 ? 'Generational masterpiece' : score >= 93 ? 'Certified classic' :
    score >= 88 ? 'Exceptional album' : score >= 80 ? 'Great album' : score >= 70 ? 'Solid album' :
      score >= 60 ? 'Mixed reception' : 'Disappointing release';
  return { days, posts, standout, weeklyBenchmark, grade };
})();
