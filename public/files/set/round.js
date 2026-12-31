// One round, with no drawing or timing, so that the checks can play it too.

import { GOALS, findAnswer } from './rules.js';
import { shuffle } from './stats.js';

/**
 * `goal` is what to look for: a key of GOALS. `boards` gives the starting number of cards for each
 * goal. If `isGuided` is set, each answer starts with two of its cards selected.
 */
export function createRound(built, { goal, boards, isGuided = false, random = Math.random }) {
  const round = {
    built,
    goal,
    isGuided,
    pile: shuffle(built.cards, random),
    slots: [],
    // The indexes of the cards that guided mode picked, which stay selected until they are used.
    given: [],
    selected: new Set(),
    // The answer that hints are revealing (null if there isn't one) and the indexes shown so far.
    hint: null,
    found: Object.fromEntries(built.goals.map((goal) => [goal, 0])),
    hints: 0,
    misses: 0,
    over: false,
    note: '',
    // The answer to explain, as { title, goal, cards }, or null.
    explained: null,
  };

  const startingSize = () => boards[round.goal];

  /** Whether nothing has been found, hinted, missed or dealt since the start. */
  round.isUntouched = () =>
    round.hints + round.misses === 0
    && round.slots.length === Math.min(startingSize(), built.cards.length)
    && round.slots.length + round.pile.length === built.cards.length;

  function dealTo(size) {
    round.slots.push(...round.pile.splice(0, Math.max(0, size - round.slots.length)));
  }

  const noAnswerNote = () => `There's no ${round.goal} on the board. Deal more cards!`;

  /** Whether guided mode is on, but had no answer on the board to pick cards from. */
  const needsOpening = () => round.isGuided && round.given.length === 0;

  /** Ends the round if there is nothing left to find. Returns a note, which can be empty. */
  function checkBoard() {
    round.over = round.pile.length === 0 && !findAnswer(round.slots, round.goal);
    if (round.over) return `Game over: no ${round.goal}s left!`;
    return needsOpening() ? noAnswerNote() : '';
  }

  /** The indexes of two cards that start a random answer, or none if there is no answer. */
  function findOpening() {
    const cards = shuffle(round.slots, random);
    const answer = findAnswer(cards, round.goal)?.map((i) => cards[i]);
    return answer ? GOALS[round.goal].opening(answer).map((card) => round.slots.indexOf(card)) : [];
  }

  /** Starts looking for the next answer. Returns a note, which can be empty. */
  function startAnswer() {
    round.given = round.isGuided ? findOpening() : [];
    round.selected = new Set(round.given);
    round.hint = null;
    return checkBoard();
  }

  round.setGoal = (nextGoal) => {
    round.goal = nextGoal;
    round.explained = null;
    dealTo(startingSize());
    round.note = startAnswer();
  };

  round.setGuided = (isOn) => {
    round.isGuided = isOn;
    round.note = startAnswer();
  };

  /** Fills the gaps left by found cards from the pile, or from the end of a large board. */
  function replaceCards(indexes) {
    const size = Math.min(startingSize(), round.slots.length - indexes.length + round.pile.length);
    for (const i of indexes) round.slots[i] = null;
    const kept = round.slots.filter(Boolean).length;
    const newCards = round.pile.splice(0, Math.max(0, size - kept));
    for (const i of [...indexes].sort((a, b) => a - b)) {
      if (newCards.length > 0) {
        round.slots[i] = newCards.shift();
        continue;
      }
      while (round.slots.at(-1) === null) round.slots.pop();
      if (i < round.slots.length) round.slots[i] = round.slots.pop();
    }
    round.slots.push(...newCards);
  }

  /** Selects or deselects a card. Returns 'found' or 'miss' if that completes a guess. */
  round.toggle = (index) => {
    if (round.over || round.given.includes(index)) return null;
    if (!round.selected.delete(index)) round.selected.add(index);
    const { goal } = round;
    const { size, isAnswer } = GOALS[goal];
    if (round.selected.size < size) return null;

    const chosen = [...round.selected];
    const cards = chosen.map((i) => round.slots[i]);
    round.explained = { title: 'Last answer', goal, cards };
    if (!isAnswer(cards)) {
      round.misses++;
      round.note = `Timeout: that's not a ${goal}!`;
      return 'miss';
    }
    round.found[goal]++;
    replaceCards(chosen);
    round.note = `${goal[0].toUpperCase()}${goal.slice(1)}! ${startAnswer()}`.trim();
    return 'found';
  };

  /** Clears a wrong guess. */
  round.clearGuess = () => {
    round.selected = new Set(round.given);
  };

  /** Replaces the note about a wrong guess, once the player can go on. */
  round.resume = () => {
    round.note = checkBoard();
  };

  round.dealMore = () => {
    dealTo(round.slots.length + 3);
    if (!round.hint?.answer) round.hint = null;
    round.note = needsOpening() ? startAnswer() : checkBoard();
  };

  /** Reveals one more card of an answer, building on the player's selection if possible. */
  round.giveHint = () => {
    const { goal } = round;
    if (!round.hint) {
      const answer = findAnswer(round.slots, goal, [...round.selected])
        ?? findAnswer(round.slots, goal, round.given);
      round.hint = { answer, revealed: new Set() };
      if (!answer) round.hints++;
    }
    const { answer, revealed } = round.hint;
    if (!answer) {
      round.note = noAnswerNote();
      return;
    }
    if (revealed.size < answer.length) {
      round.hints++;
      for (const i of answer) if (round.selected.has(i)) revealed.add(i);
      const next = answer.find((i) => !revealed.has(i));
      if (next !== undefined) revealed.add(next);
    }
    if (revealed.size < answer.length) {
      round.note = `Hint: ${revealed.size} of the ${answer.length} cards in a ${goal}.`;
    } else {
      round.note = `Hint: here's a whole ${goal}.`;
      round.explained = { title: 'Hint', goal, cards: answer.map((i) => round.slots[i]) };
    }
  };

  round.setGoal(goal);
  return round;
}
