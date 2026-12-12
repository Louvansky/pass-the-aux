'use strict';

const AlbumRules = (() => {
  const budgets = { Independent: 60, Established: 78, 'Major Label': 100, Superstar: 150, Sandbox: Infinity };
  const budgetNames = { Easy: 'Independent', Normal: 'Established', Hard: 'Major Label', Expert: 'Superstar', Unlimited: 'Sandbox' };
  const budgetLabels = { Independent: 'Easy · Independent', Established: 'Normal · Established',
    'Major Label': 'Hard · Major Label', Superstar: 'Expert · Superstar', Sandbox: 'Sandbox' };
  const normalizeBudget = name => typeof name === 'string' && Object.hasOwn(budgetNames, name) ? budgetNames[name] : name;
  const budgetFor = name => budgets[normalizeBudget(name)];
  const lengths = Array.from({ length: 26 }, (_, i) => i + 5);
  const presets = { EP: [5, 7], 'Short album': [8, 11], 'Standard album': [12, 16],
    'Extended album': [17, 22], 'Double album': [23, 30], Custom: [5, 30] };
  const producerPlans = { 'Single track': 1, 'Five-track package': 5, Executive: Infinity };
  const featurePlans = { 'Single song': 1, 'Three-song bundle': 3 };
  const requiredArtwork = 2;
  const basicRecording = length => Math.ceil(length * .60);
  const basicMix = length => Math.ceil(length * .25);
  const foundation = length => basicRecording(length) + basicMix(length) + requiredArtwork;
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
    'Experimental record': ['creativity', 'versatility'], Interlude: ['production', 'creativity'], 'Bonus track': ['creativity', 'replay'], Outro: ['emotion', 'cohesion'],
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
  const credits = n => n === Infinity ? 'Unlimited' : `${n} credit${n === 1 ? '' : 's'}`;
  const genresFor = artist => [artist.genre, ...(artist.otherGenres ?? []).map(entry => entry.genre)];
  const fame = { 'Very mainstream': 7, 'Low-key mainstream': 3, Regional: 1, Emerging: 0, Underrated: 0 };
  function artistCost(artist, feature = false) {
    const commercial = Math.max(0, artist.ratings['Commercial appeal'] - 60);
    const specialist = ['Lyricism', 'Melody', 'Storytelling', 'Emotion', 'Production', 'Live performance']
      .some(key => artist.ratings[key] >= 94);
    const bookingTier = fame[artist.popularity] ?? 0;
    const value = bookingTier < 7 ? Math.min(4, Math.max(0, (24 - commercial) / 3)) : 0;
    return Math.round(feature ? 2 + commercial * .26 + bookingTier * .45 + Number(specialist) - value / 2 :
      6 + commercial * .72 + bookingTier + Number(specialist) - value);
  }
  function producerCost(producer, contract = 'Executive') {
    const single = Math.max(1, Math.round(producer.cost / 20));
    if (contract === 'Single track') return single;
    if (contract === 'Five-track package') return Math.max(single + 1, Math.round(single * 1.85 + 1));
    return Math.max(4, Math.round(single * (single <= 4 ? 2.3 : 2.6) + 1));
  }
  const producerPlan = (project, id) => project.producerContracts?.[id] ?? (project.executive === id ? 'Executive' : 'Five-track package');
  const featurePlan = (project, id) => project.featureContracts?.[id] ?? 'Single song';
  const featureCost = (artist, plan) => Math.round(artistCost(artist, true) * (plan === 'Three-song bundle' ? 1.8 : 1));
  const discount = (project, cost) => project.event === 'Studio package' ? Math.ceil(cost * .82) : cost;
  const licensed = project => project.producers.reduce((sum, id) => sum + producerPlans[producerPlan(project, id)], 0);
  const countTrack = (project, field, id) => project.tracks.filter(track => track[field] === id).length;
  const canUse = (project, field, id) => !id || countTrack(project, field, id) <=
    (field === 'producer' ? producerPlans[producerPlan(project, id)] : featurePlans[featurePlan(project, id)]);

  function spending(project, catalog) {
    const lead = catalog.artists.get(project.lead);
    const producers = project.producers.map(id => catalog.producers.get(id)).filter(Boolean);
    return {
      Lead: lead ? artistCost(lead) : 0,
      Producers: discount(project, producers.reduce((sum, producer) => sum + producerCost(producer, producerPlan(project, producer.id)), 0)),
      Features: project.features.reduce((sum, id) => sum + (catalog.artists.has(id) ? featureCost(catalog.artists.get(id), featurePlan(project, id)) : 0), 0),
      Recording: basicRecording(project.tracks.length),
      'Track upgrades': project.tracks.reduce((sum, track) => sum + track.investment, 0),
      'Mixing & mastering': basicMix(project.tracks.length),
      'Cover production': project.tracks.length ? requiredArtwork : 0,
      Marketing: project.marketing, Video: project.video, Artwork: project.artwork,
      Campaign: project.campaignSpend,
    };
  }
  const totalCost = (project, catalog) => Object.values(spending(project, catalog)).reduce((sum, amount) => sum + amount, 0);
  function budgetStatus(project, catalog, settings) {
    const target = project.tracks.length || settings.length;
    const least = Math.min(...[...catalog.producers.values()].filter(producer => !project.producers.includes(producer.id) ||
      producerPlan(project, producer.id) !== 'Executive').map(producer => producerCost(producer)));
    const upgrade = Math.min(least, ...project.producers.map(id =>
      producerCost(catalog.producers.get(id)) - producerCost(catalog.producers.get(id), producerPlan(project, id))));
    const reserve = (!project.lead ? catalog.minLead ?? 0 : 0) + (!project.tracks.length ? foundation(target) : 0) +
      (licensed(project) < target ? Math.max(0, upgrade) : 0);
    const total = budgetFor(settings.budget);
    const spent = totalCost(project, catalog);
    return { total, spent, available: total - spent, reserve, discretionary: total - spent - reserve, completion: spent + reserve };
  }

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
    Interlude: ['Room Tone', 'A Moment Between'], 'Bonus track': ['Hidden Room', 'One More Time'], Outro: ['End Credits', 'Leave the Light On'],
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
    const investment = 12 * (1 - Math.exp(-track.investment / 3));
    const blend = (key, mix = .22) => guest ? base[key] * (1 - mix) + guest[key] * mix : base[key];
    const bonus = key => (purpose.includes(key) ? 6 : 0) + (style.includes(key) ? 4 : 0) - (directionsTogether ? 0 : 3);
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
      production: producer.skills.quality * .79 + base.production * .21 + compatibility * 5 + investment - 7 + bonus('production'),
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
    const split = project.discBreak;
    for (let i = 1; i < tracks.length; i++) {
      if (i === split) continue;
      if (Math.abs(tracks[i].energy - tracks[i - 1].energy) >= 22 && ![goals[i], goals[i - 1]].includes('Interlude')) abrupt++;
      if (goals[i] === goals[i - 1] && project.tracks[i].mood === project.tracks[i - 1].mood) repeated++;
    }
    const sides = !split ? [tracks.length] : [split, tracks.length - split];
    const fatigue = sides.reduce((sum, size) => sum + Math.max(0, size - 11), 0) *
      (repeated / Math.max(1, tracks.length - 1)) * 1.8;
    return round(55 + (goals[0] === 'Intro' ? 10 : goals[0] === 'Lead single' ? 6 : 0) +
      (goals.at(-1) === 'Outro' ? 12 : 0) + Math.min(13, variety * 2) +
      (distinctMoods > 1 ? 5 : 0) - 17 * abrupt / (tracks.length - 1) - 25 * repeated / (tracks.length - 1) - fatigue + (split && ['Outro', 'Interlude'].includes(goals[split - 1]) ? 4 : 0) +
      (split && ['Intro', 'Lead single'].includes(goals[split]) ? 3 : 0));
  }

  function trackAppeal(track, audience) {
    const [priorities, [, , , , , openness], genres] = audiences[audience];
    const music = weight(track, priorities);
    const genre = genres ? track.genres.some(value => genres.includes(value)) ? 92 : 53 : 78;
    return round(music * .86 + genre * .14 + (openness - 55) / 10 * (track.creativity - 75) / 18);
  }

  function competitiveBreakdown(challenge, audience, creative, trackExecution, settings) {
    return settings.scoring === 'competitive' ?
      { challenge: .43 * challenge, audience: .16 * audience, creative: .19 * creative, tracks: .22 * trackExecution } :
      { challenge: .58 * challenge, audience: .29 * audience, creative: .13 * creative };
  }
  function projectAlbum(project, catalog, settings) {
    const competitive = settings.scoring === 'competitive';
    const lead = catalog.artists.get(project.lead);
    const tracks = project.tracks.map(track => trackProjection(project, track, catalog, settings));
    if (!lead || !tracks.length || tracks.some(track => !track)) return null;
    const sequence = sequenceScore(project, tracks);
    const averages = Object.fromEntries(Object.keys(tracks[0]).filter(key => typeof tracks[0][key] === 'number')
      .map(key => [key, mean(tracks.map(track => track[key]))]));
    const singles = [project.single, project.secondSingle, ...(project.extraSingles ?? [])].filter(index => tracks[index]);
    const leadSingle = tracks[singles[0]] ?? tracks[0];
    const otherSingles = singles.slice(1).map(index => tracks[index]);
    const singleEffect = otherSingles.length ? .75 * leadSingle.hooks + .25 * mean(otherSingles.map(track => track.hooks)) : leadSingle.hooks;
    const breakout = Math.max(...tracks.map(track => track.hooks));
    const uniqueStyles = new Set(project.tracks.map(track => `${track.purpose}/${track.mood}`)).size;
    const lengthOpportunity = Math.min(5, Math.max(0, tracks.length - 7) * .3) * (uniqueStyles / Math.min(tracks.length, 12));
    const directionShare = tracks.filter(track => track.direct).length / tracks.length;
    const cohesion = round(.52 * averages.cohesion + .36 * sequence + .12 * (64 + directionShare * 30));
    const effort = totalCost(project, catalog);
    const spend = Math.min(1, 1 - Math.exp(-(project.marketing + project.video * .66 + project.campaignSpend) / 13));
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
      const singleAppeal = otherSingles.length ? .75 * trackAppeal(leadSingle, audience) + .25 * mean(otherSingles.map(track => trackAppeal(track, audience))) : trackAppeal(leadSingle, audience);
      const base = mean(response) * .82 + singleAppeal * .18;
      const soundFit = sequenceFactor + coreAdjustment + creative;
      const campaignFit = (campaignsMatch ? 2 * spend : 0) + (releaseMatch ? 1.5 : 0) + strategy;
      // Direction and promotion reinforce an audience match, with less headroom for already strong matches.
      const supported = bonus => bonus > 0 ? bonus * Math.max(.15, (100 - base) / 35) : bonus;
      const satisfaction = round(base + (competitive ? supported(soundFit) + supported(campaignFit) * .55 : soundFit + campaignFit));
      const reach = round(.19 * discovery + .15 * size + .12 * commercial + .18 * singleEffect +
        .13 * satisfaction + spend * (campaignsMatch ? 18 : 10) + (releaseMatch ? 7 : 0) +
        Math.min(3, project.artwork / 4) + lengthOpportunity + (breakout - 75) * .055);
      const retention = round(.66 * satisfaction + .22 * loyalty + .12 * replay);
      return [audience, { satisfaction, reach, retention, size, openness, replay, strongest: response.indexOf(Math.max(...response)),
        weakest: response.indexOf(Math.min(...response)), campaignMatch: campaignsMatch, releaseMatch }];
    }));
    const primary = receptions[project.audience];
    const secondary = receptions[project.secondaryAudience];
    const target = secondary ? .73 * primary.satisfaction + .27 * secondary.satisfaction : primary.satisfaction;
    const reach = round(.65 * primary.reach + .21 * receptions['Mainstream listeners'].reach +
      .14 * (secondary?.reach ?? primary.reach));
    const value = round(95 - effort * .25 + (mean([averages.production, averages.lyricism, averages.emotion]) - 76) * .35);
    const creative = round(mean([averages.production, averages.lyricism, averages.emotion, averages.creativity, cohesion]));
    const fan = round(target * .77 + primary.retention * .23);
    const critic = round(.47 * creative + .29 * cohesion + .24 * averages.storytelling);
    const measures = { ...averages, cohesion, reach, value };
    const priorities = challenges[settings.challenge];
    const rawChallenge = weight(measures, priorities);
    const challenge = round(competitive ? .84 * rawChallenge + .16 * Math.min(...priorities.map(key => measures[key])) : rawChallenge);
    const scoredTracks = tracks.map((track, index) => ({ ...track, overall: round(.29 * track.production + .16 * track.replay +
      .16 * track.challengeFit + .13 * trackAppeal(track, project.audience) +
      .26 * weight(track, purposes[project.tracks[index].purpose]) - 8 + (track.direct ? 2 : 0)),
      audiences: Object.keys(audiences).map(audience => [audience, trackAppeal(track, audience)]).sort((a, b) => b[1] - a[1]).slice(0, 3) }));
    const trackRatings = scoredTracks.map(track => track.overall).sort((a, b) => a - b);
    const trackExecution = round(competitive ? .7 * mean(trackRatings) +
      .3 * mean(trackRatings.slice(0, Math.ceil(trackRatings.length / 4))) : mean(trackRatings));
    const scoreBreakdown = competitiveBreakdown(challenge, target, creative, trackExecution, settings);
    const overall = round(Object.values(scoreBreakdown).reduce((sum, part) => sum + part, 0));
    return { tracks: scoredTracks, receptions, critic, fan, reach, challenge, overall, creative, cohesion, sequence, value,
      trackExecution, scoreBreakdown,
      target: round(target), retention: primary.retention, expansion: round(.68 * reach + .32 * (secondary?.satisfaction ?? primary.satisfaction)), averages };
  }

  function recommendedDirection(keys) {
    return Object.keys(directions).sort((a, b) => directions[b].filter(key => keys.includes(key)).length -
      directions[a].filter(key => keys.includes(key)).length)[0];
  }

  function generatedTracks(settings, project, length = settings.length) {
    const keys = [...audiences[project.audience][0], ...challenges[settings.challenge]];
    const middle = Object.keys(purposes).filter(purpose => !['Intro', 'Outro', 'Lead single', 'Interlude', 'Bonus track'].includes(purpose))
      .sort((a, b) => purposes[b].filter(key => keys.includes(key)).length - purposes[a].filter(key => keys.includes(key)).length);
    const production = new Map(project.producers.map(id => [id, producerPlans[producerPlan(project, id)]]));
    const features = new Map(project.features.map(id => [id, featurePlans[featurePlan(project, id)]]));
    return Array.from({ length }, (_, index) => {
      const purpose = index === 0 ? 'Intro' : index === length - 1 ? 'Outro' : index === 1 ? 'Lead single' :
        index === Math.floor(length / 2) && length >= 10 ? 'Interlude' : middle[(index - 2) % Math.min(6, middle.length)];
      const preferred = project.producers[index % project.producers.length];
      const producer = production.get(preferred) > 0 ? preferred : project.producers.find(id => production.get(id) > 0) ?? '';
      if (producer) production.set(producer, production.get(producer) - 1);
      const feature = index % 4 === 3 ? project.features.find(id => features.get(id) > 0) ?? '' : '';
      if (feature) features.set(feature, features.get(feature) - 1);
      const options = titleParts[purpose];
      return { title: options[Math.floor(index / 4) % options.length] + (index > 8 ? ` / ${index + 1}` : ''), purpose,
        mood: project.secondaryDirection && index % 3 === 2 ? project.secondaryDirection : project.direction,
        producer, feature,
        investment: 0 };
    });
  }

  function newProject(audience = 'General music listeners', secondaryAudience = '') {
    return { title: '', lead: '', producers: [], producerContracts: {}, executive: '', features: [], featureContracts: {}, audience, secondaryAudience,
      direction: recommendedDirection(audiences[audience][0]), secondaryDirection: '', tracks: [], single: 1, secondSingle: null, extraSingles: [], discBreak: null,
      marketing: 0, video: 0, artwork: 0, campaignSpend: 0, campaign: 'Grassroots',
      release: 'Independent grassroots release', expansion: 'Serve the core', cover: 'Amethyst', event: '' };
  }

  return { budgets, budgetFor, normalizeBudget, budgetLabels, lengths, presets, producerPlans, featurePlans, foundation, challenges, audiences, directions, purposes, releases, campaigns, expansions,
    traits, palettes, trim, round, mean, weight, credits, genresFor, artistCost, producerCost, featureCost, producerPlan, featurePlan, licensed, canUse, budgetStatus, spending, totalCost,
    corePriorities, trackProjection, trackAppeal, competitiveBreakdown, projectAlbum, recommendedDirection, newProject, generatedTracks };
})();

if (typeof module !== 'undefined') module.exports = AlbumRules;
