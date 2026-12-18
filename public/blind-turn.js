'use strict';

const blindPowers = [
  ['second', 'Second Chance', 'Undo your latest placement.'],
  ['skip', 'Skip', 'Replace this pick with the reserve pick.'],
  ['switch', 'The Switch', 'Swap two locked spots.'],
  ['peek', 'Sneak Peek', 'See the next pick.'],
  ['double', 'Double Trouble', 'See two picks and choose which to place first.'],
];

function createBlindTurn(items, reserve) {
  return { queue: [...items], reserve, placements: Array(items.length).fill(null),
    history: [], powers: [], peeked: new Set(), reveals: [], pair: false, revealed: false, autoPlaced: 0,
    listening: new Map() };
}

function canUseBlindPower(turn, power) {
  if (turn.powers.length >= 3 || turn.powers.includes(power)) return false;
  switch (power) {
    case 'second': return turn.history.length > 0;
    case 'skip': return turn.revealed && turn.queue.length > 0 && Boolean(turn.reserve);
    case 'switch': return turn.history.length >= 2;
    case 'peek': return turn.revealed && turn.queue.length > 1 && !turn.peeked.has(turn.queue[1].id);
    case 'double': return turn.revealed && turn.queue.length > 1;
    default: return false;
  }
}

function useBlindPower(turn, power, slots = []) {
  if (!canUseBlindPower(turn, power)) return false;
  if (power === 'switch') {
    const [a, b] = slots;
    if (!Number.isInteger(a) || !Number.isInteger(b) || a === b || !turn.placements[a] || !turn.placements[b]) return false;
    [turn.placements[a], turn.placements[b]] = [turn.placements[b], turn.placements[a]];
    turn.history = turn.history.map(position => position === a ? b : position === b ? a : position);
  } else if (power === 'second') {
    const slot = turn.history.pop();
    turn.queue.unshift(turn.placements[slot]);
    turn.placements[slot] = null;
    turn.pair = false;
    turn.revealed = true;
  } else if (power === 'skip') {
    turn.queue[0] = turn.reserve;
    turn.reserve = null;
    turn.revealed = false;
    turn.pair = false;
  } else {
    turn.peeked.add(turn.queue[1].id);
    if (power === 'double') turn.pair = true;
  }
  turn.comment = null;
  turn.powers.push(power);
  return true;
}

function placeBlindPick(turn, slot, itemId) {
  if (!turn.revealed || !turn.queue.length || turn.queue[0].id !== itemId || turn.placements[slot] !== null) return false;
  turn.placements[slot] = turn.queue.shift();
  turn.reveals.push(turn.placements[slot]);
  turn.history.push(slot);
  turn.revealed = turn.pair && turn.queue.length > 0;
  turn.pair = false;
  return true;
}

if (typeof module !== 'undefined') module.exports = { createBlindTurn, canUseBlindPower, useBlindPower, placeBlindPick };
