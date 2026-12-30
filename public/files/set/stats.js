// Random boards: how often there is nothing to find, and so how many cards to start with.

import { countAnswers } from './rules.js';

/** A repeatable random number generator, so that a deck always gets the same starting board. */
export function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The first `count` cards of a shuffled deck. */
export function draw(cards, count, random = Math.random) {
  const rest = [...cards];
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(random() * (rest.length - i));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return rest.slice(0, count);
}

export const shuffle = (cards, random) => draw(cards, cards.length, random);

/** The share of random boards with no answer, and the average number of answers. */
export function boardStats(cards, goal, size, trials = 1000) {
  const random = seeded(size);
  let none = 0;
  let total = 0;
  for (let i = 0; i < trials; i++) {
    const count = countAnswers(draw(cards, size, random), goal);
    total += count;
    none += count === 0;
  }
  return { size, none: none / trials, mean: total / trials };
}

const BOARD_STEP = 3;
const MAX_BOARD = 27;
const MOSTLY = 0.05;

/** The smallest board, in threes, that has an answer at least 95% of the time. */
export function chooseBoard(cards, goal, trials = 1000) {
  const largest = Math.min(MAX_BOARD, cards.length);
  for (let size = 6; size < largest; size += BOARD_STEP) {
    const stats = boardStats(cards, goal, size, trials);
    if (stats.none <= MOSTLY) return stats;
  }
  return boardStats(cards, goal, largest, trials);
}
