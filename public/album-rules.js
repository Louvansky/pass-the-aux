'use strict';

const AlbumRules = (() => {
  const budgets = { Independent: 500, Established: 1000, 'Major Label': 2500, Superstar: 5000, Unlimited: Infinity };
  const lengths = [7, 10, 12, 15, 18];
  const challenges = {
    'Greatest Hip-Hop Album': ['lyricism', 'replay', 'cohesion'],
    'Generational Heartbreak': ['emotion', 'vocals', 'cohesion'],
    'Dominate the Summer': ['energy', 'hooks', 'reach'],
    'Trap Masterpiece': ['production', 'energy', 'authenticity'],
    'Underground Classic': ['creativity', 'authenticity', 'cohesion'],
    'Lyrical Masterpiece': ['lyricism', 'storytelling', 'creativity'],
    'R&B Classic': ['vocals', 'emotion', 'production'],
    'Commercial Blockbuster': ['reach', 'hooks', 'replay'],
    'Experimental Masterpiece': ['creativity', 'versatility', 'production'],
    'Ultimate Party Album': ['energy', 'hooks', 'replay'],
    'Timeless Album': ['cohesion', 'replay', 'storytelling'],
    'Gospel Masterpiece': ['vocals', 'emotion', 'authenticity'],
    'Global Crossover': ['versatility', 'reach', 'hooks'],
    'Classic on a Budget': ['value', 'cohesion', 'production'],
  };
  // Each row pairs ranked priorities with size, loyalty, discovery, replay, commercial potential,
  // experimental openness, and sensitivity to direction changes. All values are fictional.
  const audiences = {
    'Mainstream listeners': [['hooks', 'familiarity', 'replay'], [98, 47, 90, 66, 95, 35, 63]],
    'Street rap fans': [['authenticity', 'storytelling', 'production'], [62, 85, 54, 88, 61, 54, 72], ['Hip-Hop/Rap']],
    'Hip-hop purists': [['lyricism', 'storytelling', 'creativity'], [49, 86, 49, 85, 47, 68, 64], ['Hip-Hop/Rap']],
    'Underground listeners': [['creativity', 'authenticity', 'cohesion'], [36, 95, 53, 91, 34, 92, 48]],
    'Heartbreak listeners': [['emotion', 'vocals', 'storytelling'], [58, 78, 63, 86, 55, 57, 68]],
    'Club and party crowds': [['energy', 'production', 'hooks'], [76, 50, 76, 76, 80, 56, 73]],
    'R&B enthusiasts': [['vocals', 'emotion', 'cohesion'], [65, 83, 63, 88, 67, 64, 62], ['R&B']],
    'Social media listeners': [['hooks', 'energy', 'creativity'], [91, 38, 98, 59, 83, 78, 45]],
    'Old-school listeners': [['storytelling', 'cohesion', 'authenticity'], [52, 91, 38, 84, 53, 31, 84]],
    'Experimental listeners': [['creativity', 'production', 'versatility'], [34, 84, 64, 76, 40, 99, 29]],
    'International listeners': [['versatility', 'hooks', 'production'], [89, 58, 89, 73, 86, 76, 45]],
    'Core artist fanbase': [['familiarity', 'authenticity', 'replay'], [58, 98, 38, 94, 60, 63, 81]],
    'Gospel listeners': [['vocals', 'emotion', 'authenticity'], [45, 90, 45, 90, 47, 51, 72], ['Gospel']],
    'Afrobeats enthusiasts': [['hooks', 'energy', 'production'], [69, 76, 78, 85, 73, 82, 43], ['Afrobeats']],
    'Caribbean music enthusiasts': [['energy', 'authenticity', 'vocals'], [48, 87, 65, 86, 55, 75, 63], ['Haitian Kompa', 'Dancehall', 'Reggae']],
    'Latin music enthusiasts': [['hooks', 'authenticity', 'energy'], [84, 78, 80, 85, 83, 77, 48], ['Latin']],
    'Pop enthusiasts': [['hooks', 'vocals', 'production'], [86, 61, 84, 77, 87, 62, 54], ['Pop']],
    'General music listeners': [['replay', 'production', 'versatility'], [79, 52, 72, 71, 75, 70, 53]],
  };
  const directions = {
    'Dark and atmospheric': ['production', 'emotion'], 'Emotional and introspective': ['emotion', 'storytelling'],
    'Energetic and aggressive': ['energy', 'lyricism'], 'Soulful and melodic': ['vocals', 'emotion'],
    Experimental: ['creativity', 'versatility'], 'Radio-friendly': ['hooks', 'replay'],
    'Story-driven': ['storytelling', 'lyricism'], 'Luxury and lifestyle': ['production', 'familiarity'],
    'Street-oriented': ['authenticity', 'lyricism'], Romantic: ['emotion', 'vocals'],
    Inspirational: ['vocals', 'storytelling'], Nostalgic: ['replay', 'cohesion'],
  };
  const purposes = {
    Intro: ['production', 'storytelling'], 'Lead single': ['hooks', 'replay'], 'Club anthem': ['energy', 'hooks'],
    'Emotional centerpiece': ['emotion', 'vocals'], 'Storytelling record': ['storytelling', 'lyricism'],
    'Lyrical showcase': ['lyricism', 'storytelling'], 'Radio hit': ['hooks', 'familiarity'],
    'Experimental record': ['creativity', 'versatility'], Interlude: ['production', 'creativity'], Outro: ['emotion', 'cohesion'],
  };
  const releases = {
    'Surprise drop': ['Core artist fanbase', 'Experimental listeners'],
    'Traditional promotional rollout': ['Pop enthusiasts', 'Old-school listeners'],
    'Singles-first rollout': ['Mainstream listeners', 'Social media listeners', 'Club and party crowds'],
    'Independent grassroots release': ['Underground listeners', 'Hip-hop purists', 'Street rap fans'],
    'Major commercial campaign': ['Mainstream listeners', 'International listeners', 'Latin music enthusiasts'],
  };
  const campaigns = {
    'Social media': ['Social media listeners', 'Pop enthusiasts'],
    'Music video': ['Mainstream listeners', 'Club and party crowds', 'Latin music enthusiasts'],
    Radio: ['Mainstream listeners', 'Pop enthusiasts', 'Old-school listeners'],
    Grassroots: ['Underground listeners', 'Hip-hop purists', 'Street rap fans'],
    'Listening parties': ['Heartbreak listeners', 'R&B enthusiasts', 'Experimental listeners'],
    'Genre-focused': ['Gospel listeners', 'Afrobeats enthusiasts', 'Caribbean music enthusiasts', 'Latin music enthusiasts'],
    International: ['International listeners', 'Afrobeats enthusiasts', 'Caribbean music enthusiasts'],
    'Fanbase engagement': ['Core artist fanbase', 'Heartbreak listeners', 'Gospel listeners'],
  };
  const expansions = ['Serve the core', 'Reach a broader market', 'Build a grassroots following', 'Cross into another genre',
    'Find international listeners', 'Balance two audiences', 'Prioritize artistic expression'];
  const traits = { hooks: 'Hitmaking', lyricism: 'Lyricism', vocals: 'Melody', storytelling: 'Storytelling',
    versatility: 'Versatility', emotion: 'Emotion', production: 'Production', energy: 'Live performance',
    authenticity: 'Cultural impact', familiarity: 'Commercial appeal' };
  const palettes = { Amethyst: ['#1a0d2b', '#a775fc'], Gold: ['#29200e', '#f0b65a'],
    Ruby: ['#2e0d22', '#ed6798'], Ocean: ['#082936', '#75daeb'] };
  const trim = n => Math.max(0, Math.min(100, n));
  const round = n => Math.round(trim(n));
  const mean = values => values.length ? values.reduce((sum, n) => sum + n, 0) / values.length : 0;
  const weight = (values, keys) => mean(keys.map((key, index) => (values[key] ?? 65) * (keys.length - index))) * 2 / (keys.length + 1);
  const dollars = n => n === Infinity ? 'Unlimited' : '$' + (n * 1000).toLocaleString('en-US');
  const genresFor = artist => [artist.genre, ...(artist.otherGenres ?? []).map(entry => entry.genre)];
  const artistCost = (artist, feature = false) => Math.round((feature ? 14 : 48) +
    Math.max(0, artist.ratings['Commercial appeal'] - 60) * (feature ? 2.7 : 7.5));
  const producerCost = producer => producer.cost;

  function spending(project, catalog) {
    const lead = catalog.artists.get(project.lead);
    const producers = project.producers.map(id => catalog.producers.get(id)).filter(Boolean);
    const discount = project.event === 'Studio package' ? .82 : 1;
    return {
      Lead: lead ? artistCost(lead) : 0,
      Producers: Math.round(producers.reduce((sum, producer) => sum + producerCost(producer), 0) * discount),
      Features: project.features.reduce((sum, id) => sum + (catalog.artists.has(id) ? artistCost(catalog.artists.get(id), true) : 0), 0),
      Recording: project.tracks.reduce((sum, track) => sum + 4 + track.investment, 0),
      Marketing: project.marketing, Video: project.video, Artwork: project.artwork,
      Campaign: project.campaignSpend,
    };
  }
  const totalCost = (project, catalog) => Object.values(spending(project, catalog)).reduce((sum, amount) => sum + amount, 0);

  return { budgets, lengths, challenges, audiences, directions, purposes, releases, campaigns, expansions,
    traits, palettes, trim, round, mean, weight, dollars, genresFor, artistCost, producerCost, spending, totalCost };
})();

if (typeof module !== 'undefined') module.exports = AlbumRules;
