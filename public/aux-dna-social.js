'use strict';

const AuxDNASocial = (() => {
  const count = value => value.toLocaleString('en-US');
  const title = row => [row.title, row.artist].filter(Boolean).join(' · ');
  const pickLine = (key, options) => options[[...key].reduce((sum, letter) => (sum * 31 + letter.codePointAt(0)) >>> 0, 0) % options.length];
  const order = (rows, field) => rows.filter(row => Number.isFinite(row[field])).sort((a, b) =>
    field === 'rank' ? a.rank - b.rank : b[field] - a[field]);
  const metrics = analysis => new Map((analysis.fingerprint?.characteristics ?? []).filter(item =>
    item.value != null && !['Limited', 'Unavailable'].includes(item.confidence)).map(item => [item.name, item.value]));

  function rotation(profile, analysis) {
    const artists = profile.rows.filter(row => row.kind === 'artist');
    const songs = profile.rows.filter(row => row.kind === 'song');
    const [lead, runner] = order(artists, 'minutes');
    const [track, next] = order(songs, 'plays');
    const genre = analysis.genres[0];
    const side = analysis.genres[1];
    const supporters = new Map();
    for (const song of songs) {
      const credit = song.artist?.trim();
      if (credit) {
        if (!supporters.has(credit)) supporters.set(credit, new Set());
        supporters.get(credit).add(song.title);
      }
    }
    const [deep, depth] = [...supporters].sort((a, b) => b[1].size - a[1].size)[0] ?? [];
    const [feature, featureCount] = [...supporters].filter(([name]) => /[,;&]|\s+x\s+/i.test(name))
      .sort((a, b) => b[1].size - a[1].size)[0] ?? [];
    const bits = [];
    const add = (category, evidence, friendly, chat, mercy) => bits.push({ category, evidence, lines: [friendly, chat, mercy] });
    if (lead && lead.minutes > 0 && (!runner || lead.minutes > runner.minutes)) add('Artist obsession', `${lead.title} led reported minutes with ${count(lead.minutes)}.`,
      `${lead.title} has ${count(lead.minutes)} minutes on your chart${runner ? ` to ${runner.title}’s ${count(runner.minutes)}` : ''}. That’s your headliner.`,
      runner && lead.minutes >= runner.minutes * 2 ? `${runner.title} finished second and still needed binoculars to see ${lead.title}.` :
        `${lead.title} got ${count(lead.minutes)} minutes. You’re one extended edition away from picking up A&R duties.`,
      pickLine(lead.title, [`${count(lead.minutes)} minutes for ${lead.title}. At this point the aux has a residency contract.`,
        `${lead.title} got ${count(lead.minutes)} minutes. Whoever pays royalties owes you a thank-you note.`,
        `${lead.title}: ${count(lead.minutes)} minutes. The rest of the lineup was apparently there for soundcheck.`]));
    if (track && track.plays > 0 && (!next || track.plays > next.plays)) add('Most overplayed song', `${track.title} led counted songs with ${count(track.plays)} plays.`,
      `“${track.title}” deserved its encore.`, `You gave “${track.title}” ${count(track.plays)} encores. The opening act is still waiting.`,
      pickLine(track.title, [`“${track.title}” clocked ${count(track.plays)} plays. That repeat button wants workers’ comp.`,
        `${count(track.plays)} plays of “${track.title}.” The rest of the album would like a word.`,
        `“${track.title}” got ${count(track.plays)} plays. You turned a song into a standing appointment.`]));
    if (lead && track?.artist && !track.artist.toLowerCase().includes(lead.title.toLowerCase())) add('Plot twist', `${lead.title} led minutes. “${track.title}” by ${track.artist} led counted songs.`,
      `${lead.title} took the artist crown. ${track.artist} took the single.`, `${track.artist} walked off with the song trophy at ${lead.title}’s award show.`,
      `You booked ${lead.title} to headline and gave the whole encore to ${track.artist}. Tremendous scheduling.`);
    if (depth?.size >= 3) add('Catalog addiction', `${deep} appears as the exact credit on ${depth.size} distinct song titles.`,
      `${depth.size} different songs with ${deep} in the credits. The commitment is to the catalog.`,
      `${depth.size} different ${deep} picks and somebody still thinks you only know the single.`,
      `You don’t need a ${deep} recommendation. You need liner-note credits for the work you’ve put in.`);
    if (featureCount?.size >= 2) add('Feature obsession', `${feature} share ${featureCount.size} exact song credits.`,
      `${feature} work well together in your rotation.`, `${feature} are basically a package deal on your aux.`,
      `Book ${feature} separately challenge: failed ${featureCount.size} times.`);
    if (genre?.value >= 65) add('Comfort zone', `${genre.value}% of genre-tagged weight went to ${genre.name}.`,
      `${genre.name} is your home base.`, `The aux took one look at ${genre.name} and renewed the lease.`,
      `${genre.name} took ${genre.value}% of your tagged rotation and still asked for extra legroom.`);
    if (side && side.value >= 8) add('Unexpected turn', `${side.name} makes up ${side.value}% of tagged listening behind ${genre.name}.`,
      `${side.name} is the surprise second act.`, `${genre.name} hosted the party. ${side.name} showed up and took over a room.`,
      `Your ${genre.name} aux was so sure of itself until ${side.name} showed up with a guest list.`);
    const disruptor = analysis.recognition?.standout.find(item => item.outranks.length && item.rank <= 10);
    if (disruptor) {
      const rivals = disruptor.outranks.join(' and ');
      add('Your chart, your rules', `${disruptor.name} ranked #${disruptor.rank}, ahead of ${rivals} in the same recap.`,
        `${disruptor.name} beat ${rivals} on your own chart. That tells me more than the biggest name on it.`,
        `${rivals} brought the headliner billing. Your Replay gave the better slot to ${disruptor.name}.`,
        `${rivals} can bring up the charts if they want. In this house ${disruptor.name} already has their parking spot.`);
    }
    const moodShare = name => analysis.moods?.find(item => item.name === name)?.value ?? 0;
    const heartbreak = moodShare('Heartbreak'), turnUp = moodShare('Turn-up');
    if (heartbreak >= 10 && turnUp >= 10) add('Two sides of the aux',
      `Heartbreak takes ${heartbreak}% of mood-tagged listening, alongside ${turnUp}% turn-up.`,
      'Your tagged rotation makes room for heartbreak and the party.',
      'This aux can clear the dance floor for a confession and fill it back up one track later.',
      'The aux is asking the party to hold for a moment of silence. The bass comes back in eight bars.');
    const trait = [...metrics(analysis)].filter(([name]) => /storytelling|melodic|lyrical|energy|emotional/i.test(name))
      .sort((a, b) => b[1] - a[1])[0]?.[0];
    const twist = bits.find(item => item.category === 'Your chart, your rules') ?? bits.find(item => item.category === 'Plot twist') ?? bits.find(item => item.category === 'Unexpected turn') ?? bits[0];
    return { bits, trait, twist, track, reputation: depth?.size >= 5 ? 'Catalog Regular' : side?.value >= 18 ? 'Wildcard on the Aux' :
      genre?.value >= 65 ? 'Scene Captain' : bits.length ? 'Rotation With Receipts' : 'Rookie on the Aux',
    theme: genre?.name === 'R&B' ? 'rose' : ['Afrobeats', 'Haitian Kompa'].includes(genre?.name) ? 'gold' :
      trait === 'Storytelling appreciation' ? 'teal' : 'violet' };
  }

  function questions(rows, random = Math.random) {
    const groups = new Map();
    for (const row of rows) {
      const key = JSON.stringify([row.kind, row.recap ?? '']);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(row);
    }
    const result = [];
    const seen = new Set();
    const add = (prompt, a, b, evidence) => {
      if (title(a) === title(b)) return;
      const key = JSON.stringify([title(a), title(b)].sort());
      if (seen.has(key)) return;
      seen.add(key);
      result.push({ prompt, choices: random() < .5 ? [title(a), title(b)] : [title(b), title(a)], answer: title(a), evidence });
    };
    for (const group of groups.values()) {
      const kind = group[0].kind;
      const ranked = order(group, 'rank');
      const threshold = kind === 'artist' ? 20 : kind === 'song' ? 100 : 0;
      if (threshold) {
        const inside = ranked.filter(row => row.rank <= threshold).slice(-3);
        const outside = ranked.filter(row => row.rank > threshold).slice(0, 3);
        inside.forEach((row, i) => {
          const other = outside[i % outside.length];
          if (other) add(`Which ${kind} made my top ${threshold}?`, row, other,
            `${row.title} ranked #${row.rank}. ${other.title} ranked #${other.rank}.`);
        });
      }
      for (const field of kind === 'artist' ? ['minutes', 'rank'] : ['plays', 'rank']) {
        const sorted = order(group, field);
        for (let i = 0; i < Math.min(sorted.length, 35); i++) for (const b of sorted.slice(i + 1, i + 4)) {
          const a = sorted[i];
          if (a[field] === b[field]) continue;
          add(field === 'rank' ? `Which ${kind} ranked higher?` : field === 'plays' ? 'Which pick did I play more?' : 'Who had more listening minutes?',
            a, b, `${a.title}: ${a[field]} · ${b.title}: ${b[field]} ${field}`);
        }
      }
    }
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
  function predictions(profile, analysis) {
    const story = rotation(profile, analysis);
    const result = [];
    if (story.track?.plays > 0 && story.bits.some(bit => bit.category === 'Most overplayed song')) {
      const { title, plays } = story.track;
      const offset = Math.max(1, Math.round(plays * .22));
      result.push({ prompt: `How many times did you play “${title}”?`,
        choices: [...new Set([Math.max(0, plays - offset), plays, plays + offset])].map(String),
        answer: String(plays), evidence: `${count(plays)} plays on your submitted chart.` });
    }
    const traits = [...metrics(analysis)].filter(([name]) => /storytelling|melodic|lyrical|energy|emotional/i.test(name))
      .sort((a, b) => b[1] - a[1]);
    if (traits.length >= 3 && traits[0][1] > traits[1][1]) result.push({
      prompt: 'Which assessed musical trait came out on top?', choices: [traits[1][0], traits[2][0], traits[0][0]],
      answer: traits[0][0], evidence: `${traits[0][0]} led the available assessments at ${traits[0][1]}/100.`,
    });
    return result;
  }

  const courtCategories = ['Catalog depth', 'Artist variety', 'Genre diversity', 'International rotation',
    'Underground appreciation', 'Mainstream familiarity', 'Melodic preferences', 'Storytelling appreciation',
    'Artist loyalty', 'Musical versatility'];
  function court(left, right) {
    const a = metrics(left), b = metrics(right);
    return courtCategories.filter(name => a.has(name) && b.has(name)).map(name => ({
      name, left: a.get(name), right: b.get(name), winner: Math.sign(a.get(name) - b.get(name)),
    }));
  }
  function groupAwards(records) {
    const titles = new Map([['Catalog depth', 'The Catalog Professor'], ['Mainstream familiarity', 'The Biggest Hit Merchant'],
      ['Underground appreciation', 'The Underground Plug'], ['International rotation', 'The International DJ'],
      ['Artist loyalty', 'The Most Loyal Fan'], ['Genre diversity', 'The Group’s Musical Wildcard'],
      ['Musical versatility', 'The Road Trip DJ'], ['Artist variety', 'The Open Invite']]);
    const assessed = records.map(record => ({ name: record.profile.nickname, metrics: metrics(record.analysis) }));
    return [...titles].flatMap(([metric, award]) => {
      const eligible = assessed.filter(row => row.metrics.has(metric));
      if (eligible.length < 3) return [];
      const best = Math.max(...eligible.map(row => row.metrics.get(metric)));
      return [{ award, metric, value: best, assessed: eligible.length, winners: eligible.filter(row => row.metrics.get(metric) === best).map(row => row.name) }];
    });
  }
  return { rotation, predictions, questions, court, groupAwards };
})();
if (typeof module !== 'undefined') module.exports = AuxDNASocial;
