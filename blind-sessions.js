const { matchesRotation } = require('./blind-rotation');
const { selectedGenres } = require('./music-genres');

const experiences = [
  { id: 'real-ones', label: 'For the Real Ones', genres: ['Hip-Hop/Rap'], tags: ['Urban / Street Rap', 'Underground Street Rap'], excludeHeadliners: true,
    question: 'Whose catalog are you defending when the group chat only knows the hits?' },
  { id: 'pain', label: 'Pain Music Only', genres: ['Hip-Hop/Rap'], tags: ['Melodic / Pain Rap'],
    question: 'Whose music would you play when you need to hear somebody say it first?' },
  { id: 'jersey', label: 'Jersey Stand Up', genres: ['Hip-Hop/Rap'], tags: ['Jersey Rap'],
    question: 'You get one set to represent Jersey. Who headlines?' },
  { id: 'warfare', label: 'Group Chat Warfare', genres: ['Hip-Hop/Rap'], tags: ['Urban / Street Rap'],
    question: 'Whose run has been the most consistent? The group chat wants receipts.' },
  { id: 'late', label: 'After Hours', genres: ['R&B', 'Jazz', 'Reggae'], moods: ['Chill', 'Late-night drive'],
    question: 'Who gets control of the aux after midnight?' },
  { id: 'dance', label: 'One More Song', genres: ['Afrobeats', 'Dancehall', 'Haitian Kompa', 'Latin'], moods: ['Turn-up'], situations: ['Party'],
    question: 'Who do you call for one more song before the dance floor clears?' },
  { id: 'southern', label: 'Southern Rap', genres: ['Hip-Hop/Rap'], tags: ['Southern Rap'], headOnly: true,
    question: 'Who owns the Southern rap aux tonight?' },
  { id: 'chicago', label: 'Chicago Rap', genres: ['Hip-Hop/Rap'], tags: ['Chicago Rap'], headOnly: true,
    question: 'Who gets your vote for a Chicago rap headline set?' },
  { id: 'gems', label: 'Hidden Gems', genres: ['Hip-Hop/Rap', 'R&B', 'Afrobeats', 'Haitian Kompa'], headOnly: true,
    tiers: ['Regional', 'Emerging', 'Underrated'], question: 'Which pick would you put a friend onto first?' },

];
const byId = new Map(experiences.map(experience => [experience.id, experience]));
function validateSession(settings) {
  if (!Object.hasOwn(settings, 'blindExperience') && !Object.hasOwn(settings, 'blindRotationIds')) return;
  if (!['Blind Rankings', 'Head-to-Head'].includes(settings.mode)) return 'Session pools require Blind Rankings or Head-to-Head.';
  if (settings.headVariant === 'Cross-Genre Clash') return 'Cross-Genre Clash uses its own genre-balanced card.';
  if (Object.hasOwn(settings, 'blindExperience')) {
    const experience = byId.get(settings.blindExperience);
    if (!experience || (experience.headOnly && settings.mode !== 'Head-to-Head') || settings.content !== 'Artists' ||
      !selectedGenres(settings).some(genre => experience.genres.includes(genre))) return 'Choose an artist experience for your selected genres.';
  }
  if (Object.hasOwn(settings, 'blindRotationIds')) {
    const ids = settings.blindRotationIds;
    const prefix = settings.content === 'Artists' ? 'artist' : 'song';
    if (settings.blindExperience || !['Artists', 'Songs'].includes(settings.content) || !Array.isArray(ids) ||
      ids.length < 2 || ids.length > 24 || new Set(ids).size !== ids.length ||
      !ids.every(id => typeof id === 'string' && id.length <= 80 && id.startsWith(prefix + '-') && /^[a-z0-9-]+$/.test(id))) {
      return 'Choose a saved rotation with 2–24 distinct catalog matches.';
    }
  }
}

function matchesExperience(experience, entry, artist) {
  if (!experience) return true;
  if (experience.excludeHeadliners && artist.popularity === 'Very mainstream') return false;
  if (experience.tiers) return experience.tiers.includes(artist.popularity);
  if (experience.tags) return matchesRotation(entry, artist, experience.tags);
  return experience.moods.some(mood => entry.moods.includes(mood)) ||
    experience.situations?.some(situation => entry.situations.includes(situation));
}

function paceLineup(lineup) {
  if (lineup.length < 3) return lineup;
  const recognizable = item => ['Very mainstream', 'Low-key mainstream'].includes(item.popularity);
  const opener = lineup.find(recognizable) ?? lineup[0];
  const rest = lineup.filter(item => item !== opener);
  const closer = rest.findLast(recognizable) ?? rest.at(-1);
  return [opener, ...rest.filter(item => item !== closer), closer];
}
module.exports = { experiences, byId, validateSession, matchesExperience, paceLineup };
