'use strict';

const AuxDNAChallenges = (() => {
  const modes = {
    betrayal: { title: 'Replay Betrayal', kinds: ['artist', 'song', 'album'], size: 2 },
    blind: { title: 'Blind Rank Your Rotation', kinds: ['artist', 'song', 'album'], size: 5 },
    eliminate: { title: 'One Gotta Go', kinds: ['artist', 'song'], size: 4 },
    impossible: { title: 'Impossible Cut', kinds: ['artist'], size: 5 },
    defend: { title: 'Defend Your Favorite Artist', kinds: ['artist'], size: 2 },
    lineup: { title: 'Start, Bench, Cut', kinds: ['artist', 'song'], size: 3 },
  };

  function pool(rows, kind) {
    const seen = new Set();
    return rows.filter(row => {
      if (row.kind !== kind) return false;
      const key = JSON.stringify([row.title, row.artist ?? '']);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function evidence(a, b) {
    if ((a.recap ?? '') !== (b.recap ?? '')) return null;
    if (a.rank && b.rank && a.rank !== b.rank) return { preferred: a.rank < b.rank ? a : b, basis: 'recap rank' };
    if (a.rank && a.rank === b.rank) return null;
    const units = a.kind === 'artist' ? ['minutes', 'plays'] : ['plays', 'minutes'];
    for (const unit of units) if (a[unit] !== undefined && b[unit] !== undefined && a[unit] !== b[unit]) {
      return { preferred: a[unit] > b[unit] ? a : b, basis: unit };
    }
    return null;
  }

  function lineup(rows, kind, mode, random = Math.random) {
    const candidates = pool(rows, kind);
    const { size } = modes[mode];
    if (candidates.length < size) return [];
    const scopes = new Map();
    for (const row of candidates) {
      const scope = row.recap ?? '';
      if (!scopes.has(scope)) scopes.set(scope, []);
      scopes.get(scope).push(row);
    }
    const ready = [...scopes.values()].filter(group => group.length >= size);
    const source = ready.length ? ready[Math.floor(random() * ready.length)] : candidates;
    const sorted = source.slice().sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) ||
      ((kind === 'artist' ? b.minutes ?? b.plays : b.plays ?? b.minutes) ?? -1) -
      ((kind === 'artist' ? a.minutes ?? a.plays : a.plays ?? a.minutes) ?? -1));
    const start = Math.floor(random() * Math.min(8, sorted.length - size + 1));
    const picks = sorted.slice(start, start + size);
    for (let i = picks.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [picks[i], picks[j]] = [picks[j], picks[i]];
    }
    return picks;
  }

  function evaluate(preferred, removed = [], ordered = true) {
    const decisions = [];
    for (const [index, a] of preferred.entries()) {
      for (const b of [...(ordered ? preferred.slice(index + 1) : []), ...removed]) {
        const history = evidence(a, b);
        if (history) decisions.push({ kept: a.title, other: b.title, basis: history.basis, aligned: history.preferred === a });
      }
    }
    const aligned = decisions.filter(item => item.aligned).length;
    return { score: decisions.length ? Math.round(100 * aligned / decisions.length) : null, aligned, comparisons: decisions.length, decisions };
  }

  return { modes, pool, lineup, evaluate };
})();

if (typeof module !== 'undefined') module.exports = AuxDNAChallenges;
