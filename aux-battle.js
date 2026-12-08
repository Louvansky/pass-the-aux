const { selectedGenres, genreNames } = require('./music-genres');
const { normalizeSongText, groupAuxSubmissions } = require('./public/aux-ballot');

const prompts = {
  "Heartbreak": [
    "The breakup finally feels real.",
    "You find your ex’s old hoodie.",
    "You see a photo of your ex with someone new.",
    "A song comes on that you used to share.",
    "You are writing an apology you may never send.",
    "You have finally stopped checking their profile.",
    "You are moving out of the place you shared.",
    "Your friend just got dumped and asks you to stay over.",
    "You want to cry it out in the car.",
    "You feel ready to move on.",
  ],
  "Turn-up and party music": [
    "The dance floor is empty and you have the aux.",
    "The party just hit midnight.",
    "The DJ asks you to choose the final song.",
    "Your best friend walks into their surprise party.",
    "The crowd asks for one big singalong.",
    "The house party spills into the backyard.",
    "Everyone is crowded around the kitchen speaker.",
    "Your team just won and the celebration starts now.",
    "You need a track to get a shy crowd moving.",
    "You and your friends are getting ready to go out.",
  ],
  "Late-night drives": [
    "You are driving home under streetlights.",
    "You take the long way home alone.",
    "Everyone in the car has gone quiet after midnight.",
    "Fog rolls over an empty highway.",
    "Rain hits the windshield as you cross the city.",
    "You are driving past your old neighborhood at 2 a.m.",
    "You stop for gas on an overnight road trip.",
    "The sun is just starting to come up after an all-night drive.",
    "You are crossing a bridge with the city lights ahead.",
    "You are giving a friend a ride home after a hard night.",
  ],
  "Motivation": [
    "You need a reset after a setback.",
    "You are about to make a big decision.",
    "You are waking up early to start over.",
    "Your friend is about to give their first big speech.",
    "You just heard no for the third time this week.",
    "You are preparing for a difficult exam.",
    "You are finally starting a project you kept putting off.",
    "You have ten minutes before a job interview.",
    "You are setting a new goal on your birthday.",
    "You are taking the first step toward a comeback.",
  ],
  "Gym music": [
    "You are about to attempt a personal record.",
    "There are two minutes left in your workout.",
    "You need energy for your first set.",
    "You are starting a long run before sunrise.",
    "The last uphill sprint is about to start.",
    "You have to finish your last set without a spotter.",
    "You are starting a jump rope interval.",
    "You are going back to the gym after a long break.",
    "Your training partner is running out of energy.",
    "You need a steady rhythm for the final mile.",
  ],
  "Nostalgia": [
    "You find an old playlist from school.",
    "You are riding through your old neighborhood.",
    "Your friends ask for a song from a shared memory.",
    "You are opening a box of childhood photos.",
    "An old friend texts you out of nowhere.",
    "You are making a playlist for a reunion.",
    "You remember a song that used to play at family parties.",
    "You find the first album you bought.",
    "A song transports you back to the first concert you attended.",
    "You are remembering one perfect summer night.",
  ],
  "Romantic music": [
    "You are making a playlist for a first date.",
    "You are slow dancing in the kitchen.",
    "You want to say how you feel through a song.",
    "You are writing a first-anniversary card.",
    "You are picking a song for a wedding first dance.",
    "You and your crush are sharing headphones.",
    "You are watching the sunset with someone you love.",
    "Your long-distance partner is finally coming home.",
    "You are planning a quiet dinner for two.",
    "You are asking someone to dance for the first time.",
  ],
  "Summer vibes": [
    "You pull up to a cookout just before sunset.",
    "You have the aux on the first beach trip of summer.",
    "You are opening the windows on the first hot day.",
    "You are soundtracking a rooftop hangout.",
    "The pool party is about to start.",
    "You are biking home while it is still light outside.",
    "You are taking a road trip with all the windows down.",
    "Your friends are playing basketball in the park.",
    "You need the last song of a summer festival.",
    "You are sitting outside on the last warm night of the season.",
  ],
  "Storytelling": [
    "You want a song that feels like a short film.",
    "You need a song with a memorable twist.",
    "You want a story that stays with people after it ends.",
    "You need a song that makes a place feel real.",
    "You want to hear a story from an unexpected point of view.",
    "You are picking a song for a discussion about growing up.",
    "You want a song that tells an entire story in one verse.",
    "You need a song about a choice with consequences.",
    "You want a song with a narrator you cannot quite trust.",
    "You want a song that makes an ordinary day sound remarkable.",
  ],
  "Underrated songs": [
    "Everyone knows the artist, but you want to play a deep cut.",
    "You want to share a song that deserved more attention.",
    "You are introducing a friend to a hidden gem.",
    "You are rescuing a forgotten album track from a playlist.",
    "You want to highlight a song you discovered through a local scene.",
    "Someone says an artist only has one good song.",
    "You need a song that an opening act should play to win over the crowd.",
    "Your friends know all the hits and ask for something different.",
    "You want a B-side that could have been the single.",
    "You are making a case for a song that aged better than the hit.",
  ],
};
const freestyle = 'Freestyle situations';
const challengeCategories = [...Object.keys(prompts), freestyle];
function drawAuxChallenges(settings, shuffle) {
  const choices = settings.challengeCategory === freestyle
    ? [...Object.values(prompts).flat(), 'Your group finally gets the aux after an awkward silence.', 'You need a song for the closing credits of your day.']
    : prompts[settings.challengeCategory];
  const unique = shuffle([...choices]);
  const category = settings.challengeCategory;
  const context = [
    selectedGenres(settings).length !== genreNames.length && selectedGenres(settings).join(' / '),
    settings.subgenre && settings.subgenre !== 'Any subgenre' && settings.subgenre,
    settings.era !== 'All Time' && settings.era !== 'All eras' && settings.era,
  ].filter(Boolean).join(' · ');
  return unique.slice(0, settings.rounds).map(prompt => ({ category, context, prompt }));
}

function scoreAuxRound(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).some(key => !['submissions', 'votes'].includes(key))) {
    return { error: 'Send only the submissions and votes for one Aux Battle round.' };
  }
  const { submissions, votes } = body;
  if (!Array.isArray(submissions) || submissions.length < 2 || submissions.length > 6) {
    return { error: 'Send one submission per player for 2–6 players.' };
  }
  const cleanSubmissions = [];
  for (const song of submissions) {
    if (!song || typeof song !== 'object' || Array.isArray(song) ||
        Object.keys(song).some(key => !['title', 'artist'].includes(key)) ||
        ![song.title, song.artist].every(value => typeof value === 'string' &&
          value.length <= 100 && normalizeSongText(value))) {
      return { error: 'Each submission needs a song title and an artist, up to 100 characters each.' };
    }
    cleanSubmissions.push({ title: song.title.trim(), artist: song.artist.trim() });
  }

  if (!Array.isArray(votes) || votes.length !== submissions.length) {
    return { error: 'Send exactly one vote per player.' };
  }
  const groups = groupAuxSubmissions(cleanSubmissions).map(group => ({ ...group, votes: 0 }));
  for (const [player, choice] of votes.entries()) {
    if (groups.length === 1 && choice === null) continue;
    const group = groups.find(candidate => candidate.id === choice);
    if (!group || group.players.includes(player)) {
      return { error: 'Vote for another song. A vote can be skipped only when everyone submitted the same song.' };
    }
    group.votes++;
  }
  const highest = Math.max(...groups.map(group => group.votes));
  const winners = highest ? groups.filter(group => group.votes === highest) : [];
  const points = submissions.map((_, player) => Number(winners.some(group => group.players.includes(player))));
  return { groups, points };
}

module.exports = { challengeCategories, drawAuxChallenges, scoreAuxRound };
