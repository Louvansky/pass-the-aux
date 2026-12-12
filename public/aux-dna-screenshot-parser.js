'use strict';

const AuxDNAScreenshots = (() => {
  const input = typeof module === 'undefined' ? AuxDNAInput : require('./aux-dna-input');
  const section = /^(?:(?:your|my)\s+)?(?:top|most played|favorite|most listened to)\s*(?:\d+\s*)?(artists?|songs?|tracks?|albums?)\b/i;
  const ranking = /^\s*[#№]?([0-9]{1,3})\s*(?:[.)\-:|]\s*|\s{1,})(.*)$/u;
  const rankOnly = /^\s*[#№]?([0-9]{1,3})[.)]?\s*$/u;
  const stats = /^\s*(?:total\s+|you listened for\s+)?([\d][\d,.\s]*)\s*(minutes?|mins?|plays?|streams?)\s*(?:listened|played|of music)?\s*$/i;
  const noise = /^(?:spotify|apple music|youtube music|last\.fm|wrapped|replay|recap|listening history|listening time|minutes listened|total minutes|total plays|share(?: this)?|see more|your year in music|play all|shuffle|made for you|listening streak|top listener|top [\d.,]+%|\d{1,2}:\d{2})\b/i;
  const yearOnly = /^(?:20\d{2})(?:\s*[-–]\s*20\d{2})?$/;
  const kindFor = title => /artist/i.test(title) ? 'artist' : /album/i.test(title) ? 'album' : 'song';

  function parse(text, fallback) {
    const lines = text.split(/\r?\n/).map(line => line.replace(/^[•▪]\s+/u, '').trim()).filter(Boolean);
    const rows = [];
    const notices = [];
    let current = fallback;
    let period;
    let source;
    let minutes;
    let plays;
    let ranked = false;
    let pendingRank;
    let last;
    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      const provider = line.match(/^(?:(?:20\d{2})\s+)?(Spotify Wrapped|Apple Music Replay|YouTube Music Recap|Last\.fm)(?:\s*[:·-]?\s*20\d{2})?$/i);
      if (provider) source ??= input.sources.find(name => name.toLowerCase() === provider[1].toLowerCase());
      const heading = line.match(section);
      if (heading) { current = kindFor(heading[1]); pendingRank = undefined; last = undefined; continue; }
      if (/^\s*(?:listening (?:summary|stats|statistics)|minutes listened|total listening time)\s*$/i.test(line)) {
        current = undefined;
        last = undefined;
        pendingRank = undefined;
        continue;
      }
      const date = yearOnly.test(line) ? line : line.match(/^(?:spotify wrapped|apple music replay|youtube music recap|wrapped|replay|recap)\s*[:·-]?\s*(20\d{2})\s*$/i)?.[1];
      if (date) { period ??= date; continue; }
      const datedHeading = line.match(/^(20\d{2})\s+(?:spotify wrapped|apple music replay|youtube music recap|wrapped|replay|recap)$/i);
      if (datedHeading) { period ??= datedHeading[1]; continue; }
      const next = lines[index + 1];
      if (/^\d[\d,.]*$/.test(line) && /^(?:minutes listened|total listening time|total plays|total streams)$/i.test(next ?? '')) {
        const amount = Number(line.replace(/,/g, ''));
        if (Number.isFinite(amount) && amount <= 1e8) {
          if (/listening|min/i.test(next)) minutes = Math.max(minutes ?? 0, amount);
          else if (Number.isInteger(amount)) plays = Math.max(plays ?? 0, amount);
        }
        index++;
        last = undefined;
        continue;
      }
      if (/^(?:total\s+)?(?:minutes listened|total plays|total streams)$/i.test(line) && /^[\d,.]+$/.test(next ?? '')) {
        const amount = Number(next.replace(/,/g, ''));
        if (Number.isFinite(amount) && amount <= 1e8) {
          if (/min/i.test(line)) minutes = Math.max(minutes ?? 0, amount);
          else if (Number.isInteger(amount)) plays = Math.max(plays ?? 0, amount);
        }
        index++;
        last = undefined;
        continue;
      }
      const stat = line.match(stats) ?? line.match(/^(?:total\s+)?(minutes listened|play count|total streams)\s*[:·-]?\s*([\d,.]+)$/i)?.map((value, i, parts) => i === 1 ? parts[2] : i === 2 ? parts[1] : value);
      if (stat) {
        const amount = Number(stat[1].replace(/[,\s]/g, ''));
        const isMinutes = /min/i.test(stat[2]);
        if (Number.isFinite(amount) && amount <= 1e8) {
          if (last && !/^total\b|^you listened/i.test(line)) {
            if (isMinutes) last.minutes ??= amount;
            else if (Number.isInteger(amount)) last.plays ??= amount;
          } else if (isMinutes) minutes = Math.max(minutes ?? 0, amount);
          else if (Number.isInteger(amount)) plays = Math.max(plays ?? 0, amount);
        }
        continue;
      }
      if (noise.test(line) || /^https?:|^@\S+$|^\d+%$/i.test(line)) continue;
      const single = line.match(rankOnly);
      if (single) {
        if (Number(single[1]) <= 100) pendingRank = Number(single[1]);
        else if (/^total listening time|^minutes listened/i.test(lines[index + 1] ?? '')) minutes = Math.max(minutes ?? 0, Number(single[1]));
        continue;
      }
      if (!current) continue;
      const rank = line.match(ranking);
      const boundedRank = rank && Number(rank[1]) >= 1 && Number(rank[1]) <= 100;
      const order = boundedRank ? Number(rank[1]) : pendingRank;
      const body = boundedRank ? rank[2] : line;
      const following = lines[index + 1];
      const nextLooksCredit = current !== 'artist' && order !== undefined && following && !rankOnly.test(following) &&
        !ranking.test(following) && !section.test(following) && !stats.test(following) && !noise.test(following) &&
        !yearOnly.test(following) && (index + 2 === lines.length || ranking.test(lines[index + 2] ?? '') || rankOnly.test(lines[index + 2] ?? ''));
      const parsed = input.parseList(body, current).rows[0];
      pendingRank = undefined;
      if (!parsed) continue;
      if (nextLooksCredit && !parsed.artist && input.bounded(following, 120)) { parsed.artist = following; index++; }
      if (order !== undefined) { ranked = true; parsed.rank = order; }
      rows.push(parsed);
      last = parsed;
    }
    if (rows.some(row => row.kind !== 'artist' && !row.artist)) notices.push('Some titles have no artist credit.');
    if (!rows.length) notices.push('No music entries were extracted. Try a tighter crop, choose the list type, or paste text.');
    return { rows, minutes, plays, period, source, ranked, notices };
  }
  return { parse };
})();
if (typeof module !== 'undefined') module.exports = AuxDNAScreenshots;
