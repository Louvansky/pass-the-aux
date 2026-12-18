'use strict';

function savedBlindRotations(content) {
  const kind = { Artists: 'artist', Songs: 'song' }[content];
  if (!kind) return [];
  try {
    const records = JSON.parse(localStorage.getItem('pass-the-aux.dna.profiles.v1') ?? '[]');
    return records.flatMap(record => {
      const favorites = record.analysis?.favorites?.[kind] ?? [];
      const picks = new Map();
      for (const entry of favorites) {
        if (typeof entry.id === 'string' && entry.id.startsWith(kind + '-')) {
          picks.set(entry.id, Number.isSafeInteger(entry.rank) && entry.rank > 0 ? entry.rank : null);
        }
      }
      return picks.size < 2 ? [] : [{ id: record.id, name: record.profile?.nickname || 'Saved profile',
        picks: new Map([...picks].sort((a, b) => (a[1] ?? Infinity) - (b[1] ?? Infinity)).slice(0, 24)) }];
    });
  } catch {
    return [];
  }
}

function blindPlacementComment(turn, item, position, label) {
  const count = turn.history.length;
  const open = turn.placements.flatMap((pick, index) => pick ? [] : [index + 1]);
  if (!open.length || turn.lastCommentAt === count) return '';
  const top = turn.placements[0];
  const name = label(item);
  let line = '';
  if (position === 0 && count === 1) line = `${name} gets the headline slot on the first reveal. Everyone else is auditioning for second.`;
  else if (open.length === 1) line = `One slot left, #${open[0]}. The next reveal gets whatever the board left behind.`;
  else if (count > 1 && !open.includes(1) && !open.includes(2) && Math.max(0, ...open) >= 4 && count >= (turn.lastCommentAt ?? 0) + 2) {
    line = `${label(top)} still has #1. The best spot you can offer now is #${open[0]}.`;
  }
  if (line) turn.lastCommentAt = count;
  return line;
}

function blindDebate(first, second) {
  const ranks = new Map(second.map((item, index) => [item.id, index + 1]));
  const common = first.flatMap((item, index) => ranks.has(item.id)
    ? [{ label: item.label, first: index + 1, second: ranks.get(item.id) }] : []);
  const gap = item => Math.abs(item.first - item.second);
  const split = Math.max(0, ...common.map(gap));
  return {
    splits: split ? common.filter(item => gap(item) === split) : [],
    agreements: common.filter(item => item.first === item.second)
      .sort((a, b) => a.first - b.first).slice(0, 2),
  };
}

if (typeof module !== 'undefined') module.exports = { blindPlacementComment, blindDebate };
