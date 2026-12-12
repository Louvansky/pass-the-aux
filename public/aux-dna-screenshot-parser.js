'use strict';

const AuxDNAScreenshots = (() => {
  const input = typeof module === 'undefined' ? AuxDNAInput : require('./aux-dna-input');
  const section = /^(?:(?:your|my)\s+)?(?:top|most played|favorite|most listened to)\s*(?:\d+\s*)?(artists?|songs?|tracks?|albums?)\b/i;
  const ranking = /^([#№]?)([0-9]{1,3})(?:([.)\-:|])\s*|\s+)(\S.*)$/u;
  const rankOnly = /^[#№]?([0-9]{1,3})(?:\s*[.)])?$/u;
  const amount = '(\\d+(?:[,   ]\\d{3})*(?:\\.\\d+)?)';
  const units = '(minutes?|mins?|plays?|streams?)';
  const quantity = new RegExp(`^${amount}\\s*${units}(?:\\s+(?:listened|played|of music))?[.!]?$`, 'i');
  const prefixTotal = new RegExp(`^(?:total\\s+)?(minutes listened|listening time|total minutes|total plays|total streams)\\s*[:·-]?\\s*${amount}$`, 'i');
  const playCount = new RegExp(`^play count\\s*[:·-]?\\s*${amount}$`, 'i');
  const totalLabel = /^(?:total\s+(?:listening time|minutes|plays|streams)|minutes listened|listening time)[:.]?$/i;
  const explicitTotal = new RegExp(`(?:you(?:['’]ve)?\\s+listened\\s+for|total\\s+)\\s*(?:over\\s+)?${amount}\\s*${units}\\b`, 'i');
  const noise = /^(?:spotify(?: wrapped)?|apple music(?: replay)?|youtube music(?: recap)?|last\.fm|wrapped|replay|recap|apple music replay|listening history|share(?: this)?|see more|your year in music|play all|shuffle|made for you|listening streak|top listener|all time|view all|see all|\d{1,2}:\d{2})(?:\s*[›>.:!]*|\s+20\d{2})$/i;
  const yearOnly = /^(20\d{2})(?:\s*[-–]\s*20\d{2})?$/;
  const plainNumber = new RegExp(`^${amount}$`);
  const artistAndStat = new RegExp(`^(.+?)\\s*[:·•«+–—-]\\s*${amount}\\s*${units}[.!]?$`, 'i');
  const explicitBadge = /\s*(?:🅴|Ⓔ|\[E\])\s*$/u;
  const kindFor = title => /artist/i.test(title) ? 'artist' : /album/i.test(title) ? 'album' : 'song';
  const tidy = line => line.replace(/^[•▪]\s+/u, '').replace(/\s+[›>»:;]+$/u, '').trim();
  const possibleName = line => input.bounded(line, 120) && /\p{L}/u.test(line) &&
    !noise.test(line) && !/^(?:https?:|@\S+$|top\s+\d[\d.,]*%|(?:this year )?you(?:['’]ve)?$|(?:you(?:['’]ve)?\s+)?listened for$|since\s+20\d{2}\b)/i.test(line);

  function getLayout(text, choice) {
    if (choice && choice !== 'auto') return choice;
    if (/\bspotify wrapped\b/i.test(text)) return 'spotify';
    if (/\byoutube music recap\b/i.test(text)) return 'youtube';
    if (/\b(?:apple music replay|replay[’']\d\d|your top (?:artists|songs|albums) of all time|top (?:artists|songs|albums) of 20\d\d)\b/i.test(text)) return 'apple';
    return 'generic';
  }

  function parse(text, fallback, options = {}) {
    const lines = text.split(/\r?\n/).map(tidy).filter(Boolean);
    const layout = getLayout(text, options.layout);
    const source = { apple: 'Apple Music Replay', spotify: 'Spotify Wrapped', youtube: 'YouTube Music Recap' }[layout] ??
      (/^last\.fm$/im.test(text) ? 'Last.fm' : undefined);
    const rows = [];
    const notices = [];
    const totals = {};
    let kind = fallback;
    let period;
    let pendingRank;
    let last;
    let lastRank;
    let sawChart = false;
    let needsRank = false;

    function setStat(target, raw, unit) {
      const n = Number(raw.replace(/[,\s]/g, ''));
      const field = /min|time/i.test(unit) ? 'minutes' : 'plays';
      if (Number.isFinite(n) && n <= 1e8 && (field === 'minutes' || Number.isInteger(n))) target[field] ??= n;
    }

    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      const next = lines[index + 1];
      const heading = line.match(section);
      if (heading) {
        kind = kindFor(heading[1]);
        period ??= line.match(/\b(?:of|in)\s+(20\d{2})\b/i)?.[1];
        if (/\bof all time\b/i.test(line)) period ??= 'All time';
        sawChart = true;
        needsRank = false;
        pendingRank = last = lastRank = undefined;
        continue;
      }
      if (layout === 'apple' && /^all time$/i.test(line)) period ??= 'All time';
      if (/^(?:listening (?:summary|stats|statistics)|top genres?)$/i.test(line)) {
        kind = pendingRank = last = lastRank = undefined;
        continue;
      }

      const splitTotal = /\blistened\s+for$/i.test(line) && next &&
        `${line} ${next}`.match(explicitTotal);
      const explicit = line.match(explicitTotal) || splitTotal;
      const prefix = line.match(prefixTotal);
      const afterLabel = totalLabel.test(line) && next?.match(plainNumber);
      const beforeLabel = next && totalLabel.test(next) && line.match(plainNumber);
      if (explicit || prefix || afterLabel || beforeLabel) {
        if (explicit) {
          setStat(totals, explicit[1], explicit[2]);
          if (/\bover\b/i.test(explicit[0])) notices.push('The recap describes this total as a lower bound.');
          if (splitTotal) index++;
        }
        else if (prefix) setStat(totals, prefix[2], prefix[1]);
        else { setStat(totals, (afterLabel || beforeLabel)[1], afterLabel ? line : next); index++; }
        last = undefined;
        continue;
      }
      const year = line.match(yearOnly)?.[0] ?? line.match(/^(?:(?:spotify wrapped|apple music replay|youtube music recap|wrapped|replay|recap)\s*[:·-]?\s*(20\d{2})|(20\d{2})\s+(?:spotify wrapped|apple music replay|youtube music recap|wrapped|replay|recap))$/i)?.slice(1).find(Boolean);
      if (year) { period ??= year; continue; }

      const stat = line.match(quantity);
      const labeledPlays = line.match(playCount);
      if (stat || labeledPlays) {
        if (last) {
          setStat(last, stat?.[1] ?? labeledPlays[1], stat?.[2] ?? 'plays');
          if (layout === 'apple' && kind === 'artist' && pendingRank && !last.rank &&
              (lastRank === undefined || pendingRank > lastRank)) {
            last.rank = lastRank = pendingRank;
            pendingRank = undefined;
          }
        }
        else if (!sawChart && !pendingRank) setStat(totals, stat?.[1] ?? labeledPlays[1], stat?.[2] ?? 'plays');
        continue;
      }
      if (!kind || totalLabel.test(line)) continue;

      const standalone = line.match(rankOnly);
      if (standalone && Number(standalone[1]) >= 1 && Number(standalone[1]) <= input.limits[kind]) {
        pendingRank = Number(standalone[1]);
        continue;
      }
      const marker = line.match(ranking);
      const n = Number(marker?.[2]);
      const anchoredRank = (options.structuredChart || layout === 'apple') && lastRank === undefined &&
        (artistAndStat.test(next ?? '') || quantity.test(next ?? ''));
      const printedRank = n >= 1 && n <= input.limits[kind] && (marker[1] || marker[3] || n <= 20 || n === lastRank + 1 || anchoredRank);
      const order = printedRank ? n : pendingRank;
      const body = printedRank ? marker[4] : line;
      if (!possibleName(body) || options.ocr && body.length === 1 && !order) continue;

      const creditStat = line.match(artistAndStat);
      if ((layout === 'apple' || options.structuredChart) && last && creditStat && !order && kind !== 'artist' && !last.artist) {
        if (possibleName(creditStat[1])) {
          last.artist = creditStat[1].normalize('NFC');
          if (last.ocrText) last.ocrText += '\n' + line;
        }
        setStat(last, creditStat[2], creditStat[3]);
        continue;
      }
      const nextIsRow = next && (section.test(next) || rankOnly.test(next) || ranking.test(next));
      const hasFollowingCredit = (options.structuredChart || layout === 'apple') && kind !== 'artist' &&
        artistAndStat.test(next ?? '');
      const canBeCredit = kind !== 'artist' && last && !last.artist && !order &&
        !hasFollowingCredit && (last.rank !== undefined || ((layout === 'spotify' || layout === 'youtube') && options.ocr && nextIsRow));
      if (canBeCredit && (nextIsRow || !next || quantity.test(next) || options.ocr)) {
        last.artist = body;
        if (last.ocrText) last.ocrText += '\n' + line;
        continue;
      }
      const appleArtistLine = layout === 'apple' && kind === 'artist' && (quantity.test(next ?? '') ||
        (rankOnly.test(next ?? '') && quantity.test(lines[index + 2] ?? '')));
      if (options.ocr && needsRank && !order && !appleArtistLine && !hasFollowingCredit) continue;
      const row = options.structuredChart ? {
        kind, title: body.replace(explicitBadge, '').normalize('NFC'),
      } : input.parseList(body, kind).rows[0];
      if (!row) continue;
      if (options.ocr) row.ocrText = body;
      if (options.ocr && layout === 'apple' && !/\s+[–—-]\s+/.test(body) &&
          row.artist && body.includes('|') && possibleName(body)) {
        // A vertical glyph in an Apple title row is not a credit delimiter.
        row.title = body;
        delete row.artist;
      }
      pendingRank = undefined;
      if (order !== undefined) {
        needsRank = true;
        const nextMarker = options.ocr && lines.slice(index + 1, index + 4)
          .find(item => ranking.test(item) || section.test(item));
        const nextRank = Number(nextMarker && nextMarker.match(ranking)?.[2]);
        const conflicts = nextRank >= 1 && nextRank <= 20 && nextRank < order &&
          nextRank > (lastRank ?? 0);
        if (!conflicts && (lastRank === undefined || order > lastRank)) {
          row.rank = order;
          lastRank = order;
        }
      }
      rows.push(row);
      last = row;
    }
    if (rows.some(row => row.kind !== 'artist' && !row.artist)) notices.push('Some titles have no artist credit.');
    if (!rows.length && !Object.keys(totals).length) notices.push('No music or listening stats were extracted. Try selecting a text area, choosing a list type, or pasting text.');
    return { rows, ...totals, period, source, ranked: rows.some(row => row.rank !== undefined), notices };
  }

  return { parse, getLayout, section };
})();
if (typeof module !== 'undefined') module.exports = AuxDNAScreenshots;
