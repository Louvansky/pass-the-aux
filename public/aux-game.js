'use strict';

function startAuxBattle(challenges, names) {
  const scores = names.map(() => 0);
  let round = 0;
  let submissions;
  let votes;
  let ballot;

  function render(title, ...elements) {
    const challenge = challenges[round];
    const label = [challenge.category, challenge.context].filter(Boolean).join(' · ');
    showGameContent(`Aux Battle · Round ${round + 1} of ${challenges.length} · ${title}`,
      textElement('p', label), textElement('h3', challenge.prompt), ...elements);
  }

  function handoff(player, action, next) {
    render(`Pass the device to ${names[player]}`,
      textElement('p', action),
      gameButton(`Ready, ${names[player]}`, next));
  }

  function formField(form, label, name, required = false) {
    const field = textElement('label', label);
    const input = document.createElement('input');
    input.type = 'text';
    input.name = name;
    input.maxLength = 100;
    input.autocomplete = 'off';
    input.required = required;
    field.append(input);
    form.append(field);
    return input;
  }

  function newStatus() {
    const status = document.createElement('div');
    status.setAttribute('role', 'status');
    return status;
  }

  function submissionTurn(player) {
    const search = document.createElement('form');
    search.className = 'aux-form';
    const query = formField(search, 'Search by song or artist', 'query', true);
    const searchButton = textElement('button', 'Search catalog');
    searchButton.className = 'primary';
    const matches = document.createElement('div');
    matches.className = 'aux-search-results';
    const searchStatus = newStatus();
    search.append(searchButton, searchStatus, matches);

    const entry = document.createElement('form');
    entry.className = 'aux-form';
    const title = formField(entry, 'Song title', 'title', true);
    const artist = formField(entry, 'Artist', 'artist', true);
    const submit = textElement('button', 'Submit Song');
    submit.className = 'primary';
    const entryStatus = newStatus();
    entry.append(submit, entryStatus);

    let selected;
    let activeSearch;
    search.addEventListener('submit', async event => {
      event.preventDefault();
      activeSearch?.abort();
      const request = new AbortController();
      activeSearch = request;
      matches.replaceChildren();
      searchStatus.textContent = 'Searching…';
      try {
        const response = await fetch(`/api/songs?${new URLSearchParams({ q: query.value })}`,
          { signal: request.signal });
        const result = await response.json();
        if (request.signal.aborted || !search.isConnected) return;
        if (!response.ok) {
          searchStatus.textContent = result.error;
          return;
        }
        searchStatus.textContent = result.songs.length
          ? 'Choose a song to fill in its details.' : 'No matches. Enter your song and artist below.';
        for (const song of result.songs) {
          matches.append(gameButton(`${song.title} — ${song.artist}`, () => {
            selected = song;
            title.value = song.title;
            artist.value = song.artist;
            matches.replaceChildren();
            searchStatus.textContent = 'Song selected. Review the details and submit below.';
            submit.focus();
          }));
        }
      } catch {
        if (!request.signal.aborted) searchStatus.textContent = 'Catalog search failed. Try again or enter the song manually.';
      }
    });

    entry.addEventListener('submit', event => {
      event.preventDefault();
      if (!entry.isConnected) return;
      const song = { title: title.value.trim(), artist: artist.value.trim() };
      if (![song.title, song.artist].every(value => value.length <= 100 && normalizeSongText(value))) {
        entryStatus.textContent = 'Enter a song title and artist of up to 100 characters each.';
        return;
      }
      activeSearch?.abort();
      if (selected?.title === song.title && selected.artist === song.artist && selected.youtubeId) {
        song.youtubeId = selected.youtubeId;
      }
      submissions.push(song);
      if (player + 1 < names.length) prepareSubmission(player + 1);
      else prepareBallot();
    });

    render(`${names[player]}, submit your song`, search,
      textElement('p', 'Pick a catalog result or enter a song manually.'), entry);
  }

  function prepareSubmission(player) {
    handoff(player, 'Keep your choice private until voting begins.', () => submissionTurn(player));
  }

  function prepareBallot() {
    ballot = groupAuxSubmissions(submissions);
    for (let index = ballot.length - 1; index > 0; index--) {
      const next = Math.floor(Math.random() * (index + 1));
      [ballot[index], ballot[next]] = [ballot[next], ballot[index]];
    }
    if (ballot.length === 1) {
      votes = names.map(() => null);
      requestResults();
    } else {
      prepareVote(0);
    }
  }

  function prepareVote(player) {
    handoff(player, 'Your vote is private. Choose one song from the anonymous ballot.', () => voteTurn(player));
  }

  function voteTurn(player) {
    const cards = document.createElement('div');
    cards.className = 'blind-results aux-ballot';
    for (const song of ballot) {
      const card = document.createElement('div');
      const own = song.players.includes(player);
      card.append(textElement('h3', `${song.title} — ${song.artist}`), listeningLink(song));
      const vote = gameButton(own ? 'Your submission' : 'Vote for this song', () => {
        if (!cards.isConnected) return;
        votes.push(song.id);
        if (player + 1 < names.length) prepareVote(player + 1);
        else requestResults();
      });
      vote.disabled = own;
      vote.setAttribute('aria-label', own ? 'Your submission' : `Vote for ${song.title}`);
      card.append(vote);
      cards.append(card);
    }
    render(`${names[player]}, cast your vote`, cards);
  }

  async function requestResults() {
    const status = newStatus();
    status.textContent = 'Counting votes…';
    const retry = gameButton('Retry Results', requestResults);
    retry.hidden = true;
    render('Counting votes', status, retry);
    try {
      const response = await fetch('/api/results', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ submissions: submissions.map(({ title, artist }) => ({ title, artist })), votes }),
      });
      const result = await response.json();
      if (!response.ok) {
        status.textContent = result.error ?? 'Could not count the votes.';
        retry.hidden = false;
        return;
      }
      result.points.forEach((points, player) => { scores[player] += points; });
      showRoundResults(result);
    } catch {
      status.textContent = 'Could not reach the server. Retry to count the same votes.';
      retry.hidden = false;
    }
  }

  function leaderboard() {
    const list = document.createElement('ol');
    list.className = 'rank-cards aux-leaderboard';
    list.setAttribute('role', 'list');
    const standings = names.map((name, player) => ({ name, points: scores[player] }))
      .sort((a, b) => b.points - a.points);
    for (const { name, points } of standings) {
      const row = textElement('li', `${name} · ${points} ${points === 1 ? 'point' : 'points'}`);
      row.dataset.rank = String(standings.findIndex(entry => entry.points === points) + 1);
      list.append(row);
    }
    return list;
  }

  function showRoundResults({ groups, points }) {
    const list = document.createElement('div');
    list.className = 'blind-results aux-ballot';
    const winners = names.filter((_, player) => points[player] === 1);
    for (const song of groups) {
      const card = document.createElement('div');
      card.append(textElement('h3', `${song.title} — ${song.artist}`),
        textElement('p', `Submitted by ${song.players.map(player => names[player]).join(', ')}`),
        textElement('p', `${song.votes} ${song.votes === 1 ? 'vote' : 'votes'}`),
        listeningLink(ballot.find(option => option.id === song.id)));
      list.append(card);
    }
    const summary = !winners.length ? 'Everyone picked the same song. No points awarded.' :
      winners.length === 1 ? `${winners[0]} wins the round.` : `Round winners: ${winners.join(', ')} each earn a point.`;
    const final = round + 1 === challenges.length;
    const next = gameButton(final ? 'Show Aux Champion' : 'Next Round', () => {
      if (final) showChampion();
      else {
        round++;
        startRound();
      }
    });
    render('Round results', textElement('p', summary), list,
      textElement('h3', 'Leaderboard'), leaderboard(), next);
  }

  function showChampion() {
    const highest = Math.max(...scores);
    const winners = names.filter((_, player) => scores[player] === highest);
    const title = highest === 0 ? 'No Aux Champion this game' :
      winners.length === 1 ? `Aux Champion · ${winners[0]}` : `Co-Champions · ${winners.join(', ')}`;
    showGameContent(title, leaderboard(), gameEndActions());
  }

  function startRound() {
    submissions = [];
    votes = [];
    ballot = [];
    prepareSubmission(0);
  }

  startRound();
}
