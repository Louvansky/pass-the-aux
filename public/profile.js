'use strict';

const listenerSessions = new Map();
const completedChallenges = [];
const profileSummary = document.querySelector('#profile-summary');
const profileContent = document.querySelector('#profile-content');
const comparisonContent = document.querySelector('#compatibility-content');
const profileWindow = 10;
let selectedListener;
let selectedChallenge;
let selectedPair = '0:1';
let challengeNumber = 0;

function recordCompletedRankings(game) {
  const namesSeen = new Map();
  const players = game.names.map((name, index) => {
    const normalized = name.toLowerCase();
    const occurrence = (namesSeen.get(normalized) ?? 0) + 1;
    namesSeen.set(normalized, occurrence);
    const key = JSON.stringify([normalized, occurrence]);
    const label = game.names.filter(candidate => candidate.toLowerCase() === normalized).length > 1
      ? `${name} (Player ${index + 1})` : name;

    const player = listenerSessions.get(key) ?? { rankings: [], version: 0 };
    player.name = label;
    const presented = game.mode === 'Blind Rankings'
      ? game.blindTurns[index].reveals.map(item => item.id).filter(id => game.rankings[index].some(item => item.id === id))
      : game.selections.map(item => item.id);
    player.rankings = [...player.rankings, { content: game.content, presented: [...new Set(presented)],
      ranking: game.rankings[index].map(item => item.id) }].slice(-profileWindow);
    listenerSessions.set(key, player);
    loadListenerProfile(player);
    return { name: label, ranking: game.rankings[index].map(item => ({ id: item.id, label: itemLabel(item) })) };
  });
  selectedListener = JSON.stringify([game.names[0].toLowerCase(), 1]);

  if (players.length > 1) {
    const id = String(++challengeNumber);
    completedChallenges.unshift({ id, label: `${game.mode} · ${game.content} · Game ${id}`, players });
    if (completedChallenges.length > profileWindow) completedChallenges.pop();
    selectedChallenge = id;
    selectedPair = '0:1';
    renderCompatibility();
  }
  renderListenerProfile();
}

async function loadListenerProfile(player) {
  const version = ++player.version;
  player.status = 'loading';
  try {
    const response = await fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rankings: player.rankings }),
    });
    const result = await response.json();
    if (player.version !== version) return;
    if (!response.ok) {
      player.error = result.error ?? 'Could not analyze your rankings.';
      player.status = 'error';
    } else {
      player.result = result;
      player.status = 'ready';
    }
  } catch {
    if (player.version !== version) return;
    player.error = 'Could not reach the server to analyze your rankings.';
    player.status = 'error';
  }
  renderListenerProfile();
}

function profileSelect(label, choices, value, onChange) {
  const field = textElement('label', label);
  field.className = 'profile-select';
  const select = document.createElement('select');
  for (const [optionValue, name] of choices) select.add(new Option(name, optionValue));
  select.value = value;
  select.addEventListener('change', () => onChange(select.value));
  field.append(select);
  return field;
}

function renderListenerProfile() {
  const player = listenerSessions.get(selectedListener);
  if (!player) return;

  const heading = textElement('strong', player.name);
  if (player.status === 'loading') {
    profileSummary.replaceChildren(heading, textElement('p', 'Analyzing your rankings…'));
  } else if (player.status === 'error') {
    profileSummary.replaceChildren(heading, textElement('p', 'Profile unavailable. Open your profile to retry.'));
  } else {
    const summary = player.result.primaryType ?? `${player.result.rankings} completed ranking${player.result.rankings === 1 ? '' : 's'}`;
    profileSummary.replaceChildren(heading, textElement('p', summary));
  }

  const selection = profileSelect('Player', [...listenerSessions].map(([key, entry]) => [key, entry.name]),
    selectedListener, value => {
      selectedListener = value;
      renderListenerProfile();
      profileContent.querySelector('select').focus();
    });
  profileContent.replaceChildren(selection);
  if (player.status === 'loading') {
    profileContent.append(textElement('p', 'Analyzing your completed rankings…'));
    return;
  }
  if (player.status === 'error') {
    profileContent.append(textElement('p', player.error), gameButton('Retry Profile', () => {
      loadListenerProfile(player);
      renderListenerProfile();
    }));
    return;
  }
  const result = player.result;
  profileContent.append(textElement('h3', result.primaryType ?? 'Listener type pending'),
    textElement('p', `${result.rankings} completed ranking${result.rankings === 1 ? '' : 's'} · ${result.placements} placements`));
  if (result.secondaryType) profileContent.append(textElement('p', `Secondary type · ${result.secondaryType}`));
  profileContent.append(textElement('p', result.description), renderProfileScores(result.scores), renderFavorites(result.favorites));
}

function renderProfileScores(scores) {
  const stats = document.createElement('div');
  stats.className = 'stats profile-stats';
  for (const { label, score, games } of scores) {
    const row = document.createElement('div');
    row.className = 'profile-score';
    const labelText = textElement('span', label);
    if (score === null) {
      row.append(labelText, textElement('small', 'No comparable picks yet'));
    } else {
      const meter = document.createElement('meter');
      meter.max = 100;
      meter.value = score;
      meter.setAttribute('aria-label', label);
      row.append(labelText, meter, textElement('span', `${score}%`),
        textElement('small', `Based on ${games} ranking${games === 1 ? '' : 's'}`));
    }
    stats.append(row);
  }
  return stats;
}

function renderFavorites(favorites) {
  const section = document.createElement('section');
  section.append(textElement('h3', 'Favorites from your rankings'));
  const grid = document.createElement('div');
  grid.className = 'blind-results';
  for (const [key, name] of [['artists', 'Artists'], ['songs', 'Songs'], ['albums', 'Albums'], ['genres', 'Genres'], ['moods', 'Moods']]) {
    const card = document.createElement('div');
    card.append(textElement('h4', name));
    if (favorites[key].length) {
      const list = document.createElement('ul');
      for (const favorite of favorites[key]) list.append(textElement('li', favorite));
      card.append(list);
    } else {
      card.append(textElement('p', 'No favorites from ranked picks yet.'));
    }
    grid.append(card);
  }
  section.append(grid);
  return section;
}

function compareOrders(first, second) {
  const positions = new Map(second.map((item, index) => [item.id, index]));
  if (first.length !== second.length || first.some(item => !positions.has(item.id))) return null;
  const movement = first.map((item, index) => ({
    label: item.label, first: index + 1, second: positions.get(item.id) + 1,
  }));
  const distance = movement.reduce((sum, item) => sum + Math.abs(item.first - item.second), 0);
  const maximum = Math.floor(first.length ** 2 / 2);
  const top = Math.min(3, Math.floor(first.length / 2));
  const favorites = movement.filter(item => item.first <= top && item.second <= top);
  const disagreements = movement.filter(item => Math.abs(item.first - item.second) >= Math.ceil(first.length / 2));
  const biggest = movement.filter(item => item.first !== item.second)
    .sort((a, b) => Math.abs(b.first - b.second) - Math.abs(a.first - a.second)).slice(0, 3);
  return { score: Math.round((1 - distance / maximum) * 100), favorites, disagreements, biggest };
}

function renderCompatibility() {
  const challenge = completedChallenges.find(entry => entry.id === selectedChallenge);
  const challengeField = profileSelect('Challenge', completedChallenges.map(entry => [entry.id, entry.label]),
    selectedChallenge, value => {
      selectedChallenge = value;
      selectedPair = '0:1';
      renderCompatibility();
      comparisonContent.querySelector('select').focus();
    });
  const pairs = challenge.players.flatMap((player, a) => challenge.players.slice(a + 1)
    .map((other, offset) => [`${a}:${a + offset + 1}`, `${player.name} and ${other.name}`]));
  const pairField = profileSelect('Compare players', pairs, selectedPair, value => {
    selectedPair = value;
    renderCompatibility();
    comparisonContent.querySelectorAll('select')[1].focus();
  });
  const [first, second] = selectedPair.split(':').map(index => challenge.players[Number(index)]);
  const comparison = compareOrders(first.ranking, second.ranking);
  const rankings = document.createElement('div');
  rankings.className = 'blind-results compatibility-rankings';
  for (const player of [first, second]) {
    const card = document.createElement('div');
    const list = document.createElement('ol');
    list.className = 'rank-cards';
    list.setAttribute('role', 'list');
    for (const item of player.ranking) list.append(textElement('li', item.label));
    card.append(textElement('h3', player.name), list);
    rankings.append(card);
  }
  comparisonContent.replaceChildren(challengeField, pairField, ...comparisonDetails(comparison), rankings);
}

function comparisonDetails(comparison) {
  if (!comparison) return [textElement('p', 'Skip changed the selection pool. These rankings can be viewed side by side.')];
  const differences = comparison.disagreements.length ? comparison.disagreements : comparison.biggest;
  const label = !comparison.disagreements.length && differences.length ? 'Biggest differences' : 'Major disagreements';
  return [
    textElement('h3', `${comparison.score}% compatibility`),
    textElement('p', `Shared favorites · ${comparison.favorites.map(item => item.label).join(', ') || 'None in both players’ top picks'}`),
    textElement('p', `${label} · ${differences.map(item =>
      `${item.label} (#${item.first} vs #${item.second})`).join(', ') || 'None'}`)];
}
