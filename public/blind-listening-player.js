'use strict';

const hasYouTubeVideo = track => /^[\w-]{11}$/.test(track?.youtubeId ?? '');
let blindYouTubeReady;

function loadBlindYouTube() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  blindYouTubeReady ??= new Promise(resolve => {
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    script.addEventListener('error', () => {
      blindYouTubeReady = undefined;
      resolve(null);
    }, { once: true });
    document.head.append(script);
  });
  return blindYouTubeReady;
}

function blindSoundtrack(item, turn, tracks, duration, remember) {
  const state = turn.listening.get(item.id) ?? { track: null, seen: new Set(), failed: new Set() };
  turn.listening.set(item.id, state);
  const uniqueVideos = new Map();
  for (const track of tracks) {
    if (hasYouTubeVideo(track) && !uniqueVideos.has(track.youtubeId)) uniqueVideos.set(track.youtubeId, track);
  }
  const playable = [...uniqueVideos.values()];
  const available = () => playable.filter(track => !state.failed.has(track.youtubeId));
  state.track ??= playable[0] ?? tracks[0];

  const panel = document.createElement('details');
  panel.className = 'blind-soundtrack';
  panel.open = !turn.closedListening?.has(item.id);
  panel.append(textElement('summary', 'Listen before you rank'));
  const preview = document.createElement('section');
  preview.className = 'song-preview';
  preview.setAttribute('aria-label', 'Song preview');
  const metadata = document.createElement('div');
  metadata.className = 'blind-track-meta';
  metadata.setAttribute('aria-live', 'polite');
  const title = textElement('h4', '');
  const artist = textElement('p', '');
  const art = rankingArtwork(item);
  const thumbnail = document.createElement('img');
  thumbnail.alt = '';
  thumbnail.loading = 'lazy';
  thumbnail.hidden = true;
  thumbnail.addEventListener('error', () => { thumbnail.hidden = true; });
  art.append(thumbnail);
  const caption = document.createElement('div');
  caption.append(title, artist);
  metadata.append(art, caption);

  const feedback = textElement('small', '');
  feedback.setAttribute('role', 'status');
  const controls = document.createElement('div');
  controls.className = 'blind-listen-actions';
  const another = gameButton('Another Song', () => nextTrack());
  another.classList.add('blind-another-song');
  const browse = document.createElement('details');
  browse.className = 'blind-track-list';
  browse.append(textElement('summary', game.content === 'Artists' ? 'Browse Discography' : 'Browse Album Tracks'));
  const trackList = document.createElement('ul');
  const choices = tracks.map(track => {
    const row = document.createElement('li');
    const button = gameButton(track.title, () => select(track));
    row.append(button);
    trackList.append(row);
    return { track, button };
  });
  browse.append(trackList);
  const fallback = document.createElement('div');
  controls.append(another, browse, fallback);
  panel.append(preview, metadata, feedback, controls);

  let frame;
  let player;
  let ready = false;
  let observer;

  function stop() {
    observer?.disconnect();
    player?.destroy();
    frame?.remove();
    frame = player = undefined;
    ready = false;
  }

  function update() {
    const track = state.track;
    const remaining = available().length;
    const inline = remaining > 0;
    metadata.hidden = !track;
    preview.hidden = !inline;
    title.textContent = track?.title ?? '';
    artist.textContent = track?.artist ?? '';
    if (hasYouTubeVideo(track) && inline) {
      thumbnail.hidden = false;
      thumbnail.src = `https://i.ytimg.com/vi/${track.youtubeId}/mqdefault.jpg`;
    } else {
      thumbnail.hidden = true;
      thumbnail.removeAttribute('src');
    }
    feedback.textContent = inline ? 'If autoplay is blocked, tap play in the video.' :
      track ? 'No playable in-game previews are available.' : 'No catalog tracks are available for this pick.';
    another.hidden = remaining < 2;
    browse.hidden = remaining < 2 && (inline || tracks.length < 2);
    for (const { track: option, button } of choices) {
      button.parentElement.hidden = inline && uniqueVideos.get(option.youtubeId) !== option;
      button.disabled = inline && state.failed.has(option.youtubeId);
      if (option === track) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    }

    fallback.replaceChildren();
    if (!inline && track) fallback.append(listeningLink(track));
    if (!inline && game.content === 'Albums') {
      const full = listeningLink({ title: `${item.title} full album`, artist: item.artist });
      full.textContent = 'Listen to Full Album (opens in a new tab)';
      fallback.append(full);
    }
  }

  function nextTrack() {
    const candidates = available();
    if (!candidates.length) {
      stop();
      update();
      return;
    }
    if (candidates.every(track => state.seen.has(track.youtubeId))) state.seen.clear();
    const index = playable.indexOf(state.track);
    const ordered = [...playable.slice(index + 1), ...playable.slice(0, index + 1)];
    const next = ordered.find(track => !state.failed.has(track.youtubeId) && !state.seen.has(track.youtubeId));
    if (next) select(next);
  }

  function select(track) {
    if (track === state.track) return;
    state.track = track;
    update();
    if (panel.open) play();
  }

  function play() {
    if (!panel.isConnected || !panel.open || preview.hidden) return;
    const track = state.track;
    state.seen.add(track.youtubeId);
    remember(track);
    const start = Number.isSafeInteger(track.youtubeStart) && track.youtubeStart >= 0 ? track.youtubeStart : 45;
    const options = { videoId: track.youtubeId, startSeconds: start };
    const params = new URLSearchParams({
      autoplay: '1', playsinline: '1', enablejsapi: '1', origin: location.origin, start: String(start),
    });
    if (duration) {
      options.endSeconds = start + duration;
      params.set('end', String(options.endSeconds));
    }
    if (!frame) {
      frame = document.createElement('iframe');
      frame.allow = 'autoplay; fullscreen; encrypted-media';
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      preview.append(frame);
      const activeFrame = frame;
      loadBlindYouTube().then(api => {
        if (!api || frame !== activeFrame || !panel.isConnected || !panel.open) return;
        player = new api.Player(activeFrame, { events: {
          onReady: () => { if (frame === activeFrame) ready = true; },
          onError: () => {
            if (frame !== activeFrame || !panel.isConnected || !panel.open) return;
            state.failed.add(state.track.youtubeId);
            nextTrack();
          },
        } });
      });
    }
    frame.title = `YouTube preview for ${track.title} — ${track.artist}`;
    if (ready) player.loadVideoById(options);
    else frame.src = `https://www.youtube-nocookie.com/embed/${track.youtubeId}?${params}`;
  }

  function observe() {
    if (preview.hidden || frame) return;
    observer?.disconnect();
    observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < .5) return;
      observer.disconnect();
      play();
    }, { threshold: .5 });
    observer.observe(preview);
  }

  panel.addEventListener('toggle', () => {
    if (!panel.isConnected) return;
    if (panel.open) {
      turn.closedListening?.delete(item.id);
      observe();
    } else {
      (turn.closedListening ??= new Set()).add(item.id);
      stop();
    }
  });
  update();
  return { panel, start: () => { if (panel.open) observe(); }, stop };
}
