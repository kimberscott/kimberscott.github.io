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

/** The steps for a deck, leaving out rounds with more differences than it has attributes. */
export function planLessons({ deck, varying }) {
  const rounds = ROUNDS.map((round) => ({ ...round, differences: Math.min(round.differences, varying.length) }))
    .filter(({ differences: count, table }, i, all) =>
      table !== 'hidden' || all.findIndex((other) => other.differences === count) === i);
  return [
    ...(deck.tip === undefined ? [] : [{ kind: 'intro' }]),
    ...rounds.map((round) => ({ kind: 'round', ...round })),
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
  return { given, answer, cards: shuffle([answer, ...wrong.slice(0, CHOICES - 1)], random) };
}
