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

  const coreProfiles = {
    'artist-future': ['production', 'emotion', 'authenticity'],
    'artist-kendrick-lamar': ['storytelling', 'lyricism', 'creativity'],
    'artist-rod-wave': ['emotion', 'vocals', 'storytelling'],
    'artist-drake': ['hooks', 'versatility', 'emotion'],
    'artist-michael-jackson': ['hooks', 'vocals', 'energy'],
    'artist-lil-poppa': ['storytelling', 'emotion', 'lyricism'],
  };
  const themeGenres = {
    'Greatest Hip-Hop Album': ['Hip-Hop/Rap'], 'Lyrical Masterpiece': ['Hip-Hop/Rap'],
    'R&B Classic': ['R&B'], 'Gospel Masterpiece': ['Gospel'],
    'Trap Masterpiece': ['Hip-Hop/Rap'],
  };
  const titleParts = {
    Intro: ['The Door Opens', 'Opening Credits'], 'Lead single': ['On Repeat', 'All Eyes'],
    'Club anthem': ['After Midnight', 'No Last Call'], 'Emotional centerpiece': ['Unsent Letters', 'Quiet Hours'],
    'Storytelling record': ['Chapter One', 'From the Window'], 'Lyrical showcase': ['Margins', 'No Edits'],
    'Radio hit': ['In Rotation', 'Golden Hour'], 'Experimental record': ['Out of Phase', 'Different Frequency'],
    Interlude: ['Room Tone', 'A Moment Between'], Outro: ['End Credits', 'Leave the Light On'],
  };
  const leadSkills = artist => Object.fromEntries(Object.entries(traits).map(([key, trait]) => [key, artist.ratings[trait]]));
  const specialty = (artist, producer) => producer.genres.length ? Number(producer.genres.some(genre => genresFor(artist).includes(genre))) : .6;

  function corePriorities(artist) {
    return coreProfiles[artist.id] ?? Object.entries(leadSkills(artist)).filter(([key]) => key !== 'familiarity')
      .sort((a, b) => b[1] - a[1]).slice(0, 3).map(([key]) => key);
  }

  function genreContext(lead, feature, producer) {
    return [...new Set([...genresFor(lead), ...(feature ? genresFor(feature) : []),
      ...producer.genres.filter(genre => genresFor(lead).includes(genre) || feature && genresFor(feature).includes(genre))])];
  }

  function trackProjection(project, track, catalog, settings) {
    const lead = catalog.artists.get(project.lead);
    const producer = catalog.producers.get(track.producer);
    const feature = catalog.artists.get(track.feature);
    if (!lead || !producer) return null;
    const base = leadSkills(lead);
    const guest = feature ? leadSkills(feature) : null;
    const style = directions[track.mood] ?? [];
    const purpose = purposes[track.purpose];
    const directionsTogether = track.mood === project.direction || track.mood === project.secondaryDirection;
    const compatibility = specialty(lead, producer);
    const investment = 7 * (1 - Math.exp(-track.investment / 22));
    const blend = (key, mix = .22) => guest ? base[key] * (1 - mix) + guest[key] * mix : base[key];
    const bonus = key => (purpose.includes(key) ? 7 : 0) + (style.includes(key) ? 5 : 0);
    const trap = [lead.subgenre, ...(lead.musicalStyles ?? []), producer.name].some(value => /trap|metro boomin|southside|wheezy|zaytoven|tay keith/i.test(value ?? '')) ||
      ['Future', 'Young Thug', 'Gunna', 'Travis Scott', 'Gucci Mane', 'Jeezy', 'Migos', '21 Savage', 'Chief Keef'].includes(lead.name);
    const genres = genreContext(lead, feature, producer);
    const desired = themeGenres[settings.challenge];
    const expected = corePriorities(lead);
    const score = {
      hooks: blend('hooks') * .83 + producer.skills.commercial * .17 + bonus('hooks'),
      lyricism: blend('lyricism', .28) + bonus('lyricism'),
      storytelling: blend('storytelling') + bonus('storytelling'),
      vocals: blend('vocals', .27) + bonus('vocals'),
      emotion: blend('emotion') * .72 + producer.skills.atmosphere * .28 + bonus('emotion'),
      energy: blend('energy') * .79 + producer.skills.commercial * .21 + bonus('energy'),
      production: producer.skills.quality * .79 + base.production * .21 + compatibility * 6 + investment + bonus('production'),
      creativity: producer.skills.experiment * .58 + blend('versatility') * .42 + bonus('creativity') + (!directionsTogether && base.versatility >= 88 ? 4 : 0) - (project.event === 'Studio package' && !directionsTogether ? 5 : 0),
      versatility: blend('versatility') * .66 + producer.skills.versatility * .34 + (guest && !genresFor(feature).includes(lead.genre) ? 5 : 0),
      authenticity: blend('authenticity') * .7 + compatibility * 11 + 10 +
        (desired && !genres.some(genre => desired.includes(genre)) ? -15 : 0) +
        (settings.challenge === 'Trap Masterpiece' ? trap ? 9 : -8 : 0),
      familiarity: blend('familiarity', .27),
      cohesion: producer.skills.cohesion * .73 + (directionsTogether ? 24 : 12 + base.versatility * .08) + (project.executive === producer.id ? 4 : 0),
    };
    score.replay = mean([score.hooks, score.emotion, score.production]) + bonus('replay') + investment * .35;
    const stats = Object.fromEntries(Object.entries(score).map(([key, value]) => [key, round(value)]));
    const ranked = Object.entries(stats).sort((a, b) => b[1] - a[1]);
    const reasons = [
      compatibility === 1 ? 'The producer specializes in a lead-artist genre.' : compatibility === 0 ?
        'A crossover producer lowers immediate genre chemistry.' : 'A flexible studio team supports this genre.',
      guest ? `${feature.name} contributes ${Object.entries(guest).sort((a, b) => b[1] - a[1])[0][0]}.` :
        'A solo performance keeps the lead artist at the center.',
      directionsTogether ? 'This mood reinforces the album direction.' : 'This mood adds contrast and tests sequencing.',
    ];
    return { ...stats, genres, direct: directionsTogether, familiar: weight(stats, expected), reasons, strongest: ranked[0][0],
      weakest: ranked.at(-1)[0], challengeFit: round(weight(stats, challenges[settings.challenge])) };
  }

  function sequenceScore(project, tracks) {
    const goals = project.tracks.map(track => track.purpose);
    const variety = new Set(goals).size;
    const distinctMoods = new Set(project.tracks.map(track => track.mood)).size;
    let abrupt = 0;
    let repeated = 0;
    for (let i = 1; i < tracks.length; i++) {
      if (Math.abs(tracks[i].energy - tracks[i - 1].energy) >= 22 && ![goals[i], goals[i - 1]].includes('Interlude')) abrupt++;
      if (goals[i] === goals[i - 1] && project.tracks[i].mood === project.tracks[i - 1].mood) repeated++;
    }
    return round(55 + (goals[0] === 'Intro' ? 10 : goals[0] === 'Lead single' ? 6 : 0) +
      (goals.at(-1) === 'Outro' ? 12 : 0) + Math.min(13, variety * 2) +
      (distinctMoods > 1 ? 5 : 0) - 17 * abrupt / (tracks.length - 1) - 25 * repeated / (tracks.length - 1));
  }

  function trackAppeal(track, audience) {
    const [priorities, [, , , , , openness], genres] = audiences[audience];
    const music = weight(track, priorities);
    const genre = genres ? track.genres.some(value => genres.includes(value)) ? 92 : 53 : 78;
    return round(music * .86 + genre * .14 + (openness - 55) / 10 * (track.creativity - 75) / 18);
  }

  function projectAlbum(project, catalog, settings) {
    const lead = catalog.artists.get(project.lead);
    const tracks = project.tracks.map(track => trackProjection(project, track, catalog, settings));
    if (!lead || !tracks.length || tracks.some(track => !track)) return null;
    const sequence = sequenceScore(project, tracks);
    const averages = Object.fromEntries(Object.keys(tracks[0]).filter(key => typeof tracks[0][key] === 'number')
      .map(key => [key, mean(tracks.map(track => track[key]))]));
    const leadSingle = tracks[project.single] ?? tracks[0];
    const secondSingle = tracks[project.secondSingle];
    const singleEffect = secondSingle ? .75 * leadSingle.hooks + .25 * secondSingle.hooks : leadSingle.hooks;
    const directionShare = tracks.filter(track => track.direct).length / tracks.length;
    const cohesion = round(.52 * averages.cohesion + .36 * sequence + .12 * (64 + directionShare * 30));
    const effort = totalCost(project, catalog);
    const spend = Math.min(1, 1 - Math.exp(-(project.marketing + project.video * .66 + project.campaignSpend) / 165));
    const receptions = Object.fromEntries(Object.entries(audiences).map(([audience, [keys, profile]]) => {
      const [size, loyalty, discovery, replay, commercial, openness, sensitivity] = profile;
      const response = tracks.map(track => trackAppeal(track, audience));
      const campaignsMatch = campaigns[project.campaign].includes(audience);
      const releaseMatch = releases[project.release].includes(audience);
      const sequenceFactor = (cohesion - 72) * (keys.includes('cohesion') ? .21 : .11);
      const coreAdjustment = audience === 'Core artist fanbase' ?
        (mean(tracks.map(track => track.familiar)) - 76) * .26 + (project.tracks.filter(track => !track.feature).length / tracks.length - .55) * 5 : 0;
      const change = 1 - directionShare;
      const creative = (averages.creativity - 76) * change * (openness - sensitivity) / 95;
      const expansionIndex = expansions.indexOf(project.expansion);
      const cross = tracks.filter(track => track.genres.some(genre => !genresFor(lead).includes(genre))).length / tracks.length;
      const strategy = [audience === 'Core artist fanbase' ? 6 : -2, audience === 'Mainstream listeners' ? 5 : 0,
        audience === 'Underground listeners' ? 6 : -1, cross * 8 - 3,
        audience === 'International listeners' ? 6 : -1, project.secondaryAudience ? 2 : -3,
        audience === 'Experimental listeners' ? 6 : -2][expansionIndex] ?? 0;
      const singleAppeal = secondSingle ? .75 * trackAppeal(leadSingle, audience) + .25 * trackAppeal(secondSingle, audience) : trackAppeal(leadSingle, audience);
      const satisfaction = round(mean(response) * .82 + singleAppeal * .18 + sequenceFactor + coreAdjustment +
        creative + (campaignsMatch ? 1.5 : 0) + (releaseMatch ? 1.5 : 0) + strategy);
      const reach = round(.23 * discovery + .15 * size + .12 * commercial + .14 * singleEffect +
        .13 * satisfaction + spend * (campaignsMatch ? 18 : 10) + (releaseMatch ? 7 : 0) +
        Math.min(3, project.artwork / 35));
      const retention = round(.66 * satisfaction + .22 * loyalty + .12 * replay);
      return [audience, { satisfaction, reach, retention, size, openness, replay, strongest: response.indexOf(Math.max(...response)),
        weakest: response.indexOf(Math.min(...response)), campaignMatch: campaignsMatch, releaseMatch }];
    }));
    const primary = receptions[project.audience];
    const secondary = receptions[project.secondaryAudience];
    const target = secondary ? .73 * primary.satisfaction + .27 * secondary.satisfaction : primary.satisfaction;
    const reach = round(.65 * primary.reach + .21 * receptions['Mainstream listeners'].reach +
      .14 * (secondary?.reach ?? primary.reach));
    const value = round(97 - effort / 31 + (mean([averages.production, averages.lyricism, averages.emotion]) - 76) * .35);
    const creative = round(mean([averages.production, averages.lyricism, averages.emotion, averages.creativity, cohesion]));
    const fan = round(target * .77 + primary.retention * .23);
    const critic = round(.47 * creative + .29 * cohesion + .24 * averages.storytelling);
    const challenge = round(weight({ ...averages, cohesion, reach, value }, challenges[settings.challenge]));
    const overall = round(.58 * challenge + .29 * target + .13 * creative);
    const scoredTracks = tracks.map(track => ({ ...track, overall: round(mean([track.production, track.emotion, track.replay,
      track.challengeFit, trackAppeal(track, project.audience)])),
      audiences: Object.keys(audiences).map(audience => [audience, trackAppeal(track, audience)]).sort((a, b) => b[1] - a[1]).slice(0, 3) }));
    return { tracks: scoredTracks, receptions, critic, fan, reach, challenge, overall, creative, cohesion, sequence, value,
      target: round(target), retention: primary.retention, expansion: round(.68 * reach + .32 * (secondary?.satisfaction ?? primary.satisfaction)), averages };
  }

  function recommendedDirection(keys) {
    return Object.keys(directions).sort((a, b) => directions[b].filter(key => keys.includes(key)).length -
      directions[a].filter(key => keys.includes(key)).length)[0];
  }

  function generatedTracks(settings, project) {
    const keys = [...audiences[project.audience][0], ...challenges[settings.challenge]];
    const middle = Object.keys(purposes).filter(purpose => !['Intro', 'Outro', 'Lead single', 'Interlude'].includes(purpose))
      .sort((a, b) => purposes[b].filter(key => keys.includes(key)).length - purposes[a].filter(key => keys.includes(key)).length);
    return Array.from({ length: settings.length }, (_, index) => {
      const purpose = index === 0 ? 'Intro' : index === settings.length - 1 ? 'Outro' : index === 1 ? 'Lead single' :
        index === Math.floor(settings.length / 2) && settings.length >= 10 ? 'Interlude' : middle[(index - 2) % Math.min(6, middle.length)];
      const options = titleParts[purpose];
      return { title: options[Math.floor(index / 4) % options.length] + (index > 8 ? ` / ${index + 1}` : ''), purpose,
        mood: project.secondaryDirection && index % 3 === 2 ? project.secondaryDirection : project.direction,
        producer: project.producers[index % project.producers.length] ?? '',
        feature: index % 4 === 3 ? project.features[Math.floor(index / 4) % project.features.length] ?? '' : '',
        investment: 0 };
    });
  }

  function newProject(audience = 'General music listeners', secondaryAudience = '') {
    return { title: '', lead: '', producers: [], executive: '', features: [], audience, secondaryAudience,
      direction: recommendedDirection(audiences[audience][0]), secondaryDirection: '', tracks: [], single: 1, secondSingle: null,
      marketing: 0, video: 0, artwork: 0, campaignSpend: 0, campaign: 'Grassroots',
      release: 'Independent grassroots release', expansion: 'Serve the core', cover: 'Amethyst', event: '' };
  }

  return { budgets, lengths, challenges, audiences, directions, purposes, releases, campaigns, expansions,
    traits, palettes, trim, round, mean, weight, dollars, genresFor, artistCost, producerCost, spending, totalCost,
    corePriorities, trackProjection, trackAppeal, projectAlbum, recommendedDirection, newProject, generatedTracks };
})();

if (typeof module !== 'undefined') module.exports = AlbumRules;
