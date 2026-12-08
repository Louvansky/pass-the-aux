const extraTracks = require('./data/listening-tracks.json');

function trackTitleKey(title) {
  return title.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '')
    .replace(/\s*[\[(](?:feat\.?|ft\.?)\s[^\])]*[\])]/gu, '')
    .replace(/[^\p{L}\p{N}]/gu, '');
}

function verified(track) {
  return /^[\w-]{11}$/.test(track.youtubeId ?? '');
}

function mergeTrackMetadata(track, same) {
  if (!same) return track;
  return {
    ...track,
    youtubeId: track.youtubeId ?? same.youtubeId,
    youtubeStart: track.youtubeStart ?? same.youtubeStart,
    moods: [...new Set([...(track.moods ?? []), ...(same.moods ?? [])])],
    situations: [...new Set([...(track.situations ?? []), ...(same.situations ?? [])])],
    characteristics: [...new Set([...(track.characteristics ?? []), ...(same.characteristics ?? [])])],
  };
}

function makeListeningCatalog(songs) {
  const tracksByArtist = new Map();
  const tracksByAlbum = new Map();
  const trackByTitle = new Map();
  for (const track of [...extraTracks, ...songs]) {
    const key = JSON.stringify([track.artistId, trackTitleKey(track.title)]);
    const same = trackByTitle.get(key);
    const merged = mergeTrackMetadata(track, same);
    trackByTitle.set(key, merged);
    if (!tracksByArtist.has(track.artistId)) tracksByArtist.set(track.artistId, new Map());
    tracksByArtist.get(track.artistId).set(key, merged);
    if (track.albumId) {
      if (!tracksByAlbum.has(track.albumId)) tracksByAlbum.set(track.albumId, new Map());
      tracksByAlbum.get(track.albumId).set(key, track);
    }
  }

  function withVideo(track) {
    const found = trackByTitle.get(JSON.stringify([track.artistId, trackTitleKey(track.title)]));
    return mergeTrackMetadata(track, found);
  }

  return {
    artistTracks: id => [...(tracksByArtist.get(id)?.values() ?? [])],
    albumTracks: id => [...(tracksByAlbum.get(id)?.values() ?? [])].map(withVideo),
    withVideo,
  };
}

const criterionTraits = {
  'Lyrical content': 'Lyrical ability',
  'Lyrical ability': 'Lyrical ability',
  Production: 'Production',
  Storytelling: 'Storytelling',
  Vocals: 'Vocals',
};

function listeningContextScore(track, settings, challenge, matchesEra) {
  const moods = track.moods ?? [];
  const situations = track.situations ?? [];
  const traits = track.characteristics ?? [];
  const trait = criterionTraits[settings.category];
  const challengeTrait = criterionTraits[challenge?.criterion];
  return Number(moods.includes(settings.mood)) * 4 +
    Number(moods.includes(challenge?.mood)) * 3 +
    Number(situations.includes(settings.situation)) * 2 +
    Number(trait && traits.includes(trait) || false) * 4 +
    Number(challengeTrait && traits.includes(challengeTrait) || false) * 3 +
    Number((settings.category === 'Features' || challenge?.criterion === 'Features') &&
      /\b(?:feat|ft)\b/i.test(track.title)) * 3 +
    Number(matchesEra(settings.era, track.year) && !['All Time', 'All eras'].includes(settings.era)) * 2 +
    Number(verified(track));
}

function orderListeningTracks(tracks, entry, settings, challenge, matchesEra, shuffle) {
  const recent = new Set(settings.recentTrackIds);
  const trackOrder = shuffle([...tracks]).sort((a, b) =>
    Number(recent.has(a.id)) - Number(recent.has(b.id)) ||
    listeningContextScore(b, settings, challenge, matchesEra) -
      listeningContextScore(a, settings, challenge, matchesEra));
  if (settings.previewOnly) {
    const fresh = trackOrder.some(track => !recent.has(track.id));
    const firstVerified = trackOrder.findIndex(track => verified(track) && (!fresh || !recent.has(track.id)));
    if (firstVerified > 0) trackOrder.unshift(trackOrder.splice(firstVerified, 1)[0]);
  }
  return trackOrder.map(({ id, title, youtubeId, youtubeStart }) =>
    ({ id, title, artist: entry.artist, youtubeId, youtubeStart }));
}

module.exports = { makeListeningCatalog, orderListeningTracks, verified };
