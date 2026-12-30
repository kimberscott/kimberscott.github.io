// Deals the puzzles in the tutorial: some given cards, and the one card that completes the answer.
import { GOALS, differences, missingCode } from './rules.js';
import { shuffle } from './stats.js';

const CHOICES = 4;

// In how many attributes the given cards differ, and what the table shows before an answer.
const ROUNDS = [
  { differences: 1, table: 'answers' },
  { differences: 2, table: 'answers' },
  { differences: 2, table: 'questions' },
  { differences: 3, table: 'hidden' },
  { differences: Infinity, table: 'hidden' },
];

// How many clues each full board starts with. The player can ask for the rest one at a time.
const BOARD_CLUES = [1, 0, 0];

/** The steps for a deck, leaving out rounds with more differences than it has attributes. */
export function planLessons({ deck, varying }) {
  const rounds = ROUNDS.map((round) => ({ ...round, differences: Math.min(round.differences, varying.length) }))
    .filter(({ differences: count, table }, i, all) =>
      table !== 'hidden' || all.findIndex((other) => other.differences === count) === i);
  return [
    ...(deck.tip ? [{ kind: 'intro' }] : []),
    ...rounds.map((round) => ({ kind: 'round', ...round })),
    ...BOARD_CLUES.map((clues) => ({ kind: 'board', clues })),
  ];
}

/** Picks cards for all but one place in an answer, where the last card is in the deck too. */
function pickGiven(built, random, isWanted) {
  const { size } = GOALS[built.goals[0]];
  const cards = shuffle(built.cards, random);
  for (const first of cards) {
    // For quartets, the second card can be any other card.
    const start = size === 4 ? [first, cards.find((card) => card !== first)] : [first];
    for (const card of cards) {
      if (start.includes(card)) continue;
      const given = [...start, card];
      const answer = built.cardFor(missingCode(given));
      if (!answer.isMissing && isWanted(differences(given).length)) return { given, answer };
    }
  }
  return null;
}

export function dealRound(built, count, random = Math.random) {
  const { given, answer } = pickGiven(built, random, (found) => found === count)
    ?? pickGiven(built, random, () => true);
  const others = shuffle(built.cards.filter((card) => card !== answer && !given.includes(card)), random);
  const isClose = (card) => differences([card, answer]).length <= 2;
  const wrong = [...others.filter(isClose), ...others.filter((card) => !isClose(card))];
  return { given, answer, cards: shuffle([answer, ...wrong.slice(0, CHOICES - 1)], random), clues: [] };
}

/**
 * Deals a board with an answer on it. `clues` are the positions of attributes that each rule out
 * more of the cards, until only the answer is left.
 */
export function dealBoard(built, random = Math.random) {
  const { varying, deck } = built;
  const { given, answer } = pickGiven(built, random, (found) => found > 1)
    ?? pickGiven(built, random, () => true);
  const order = [...varying.keys()];
  if (deck.clueOrder) {
    order.sort((a, b) => deck.clueOrder.indexOf(varying[a].id) - deck.clueOrder.indexOf(varying[b].id));
  }

  // A card for each clue to rule out, if there is one, and then any cards.
  const rest = shuffle(built.cards.filter((card) => card !== answer && !given.includes(card)), random);
  const others = [];
  order.forEach((position, i) => {
    const card = rest.find((other) =>
      !others.includes(other)
      && other.code[position] !== answer.code[position]
      && fitsClues(other, answer, order.slice(0, i)));
    if (card) others.push(card);
  });
  const size = varying.length > 3 ? 12 : 9;
  others.push(...rest.filter((card) => !others.includes(card))
    .slice(0, Math.max(0, size - given.length - 1 - others.length)));

  const clues = [];
  let left = others;
  for (const position of order) {
    const next = left.filter((card) => card.code[position] === answer.code[position]);
    if (next.length < left.length) clues.push(position);
    left = next;
  }
  return { given, answer, cards: shuffle([...given, answer, ...others], random), clues };
}

export const fitsClues = (card, answer, clues) =>
  clues.every((position) => card.code[position] === answer.code[position]);
