// One round, with no drawing or timing, so that the checks can play it too.

import { GOALS, findAnswer } from './rules.js';
import { shuffle } from './stats.js';

const plural = (goal) => `${goal}s`;

/**
 * `boards` gives the starting number of cards for each goal. When goals alternate, the board
 * is the largest that any of them needs.
 */
export function createRound(built, { mode, boards, random = Math.random }) {
  const round = {
    built,
    mode,
    turn: 0,
    pile: shuffle(built.cards, random),
    slots: [],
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

  const goals = () => built.modes[round.mode];
  round.startingSize = (forMode) => Math.max(...built.modes[forMode].map((goal) => boards[goal]));
  const startingSize = () => round.startingSize(round.mode);

  /** Whether nothing has been found, hinted, missed or dealt since the start. */
  round.isUntouched = () =>
    round.hints + round.misses === 0
    && round.slots.length === Math.min(startingSize(), built.cards.length)
    && round.slots.length + round.pile.length === built.cards.length;

  const goalAt = (turn) => goals()[turn % goals().length];
  round.goal = () => goalAt(round.turn);
  round.nextGoal = () => goalAt(round.turn + 1);

  function dealTo(size) {
    round.slots.push(...round.pile.splice(0, Math.max(0, size - round.slots.length)));
  }

  /** Once the pile is empty, skips a goal that can't be met, or ends the round if none can be. */
  function checkForEnd() {
    round.over = false;
    if (round.pile.length > 0 || findAnswer(round.slots, round.goal())) return;
    const stuck = round.goal();
    if (goals().some((goal) => findAnswer(round.slots, goal))) {
      while (!findAnswer(round.slots, round.goal())) round.turn++;
      round.note = `${round.note} No ${plural(stuck)} left, so find a ${round.goal()}.`.trim();
    } else {
      round.over = true;
      round.note = `${round.note} Game over: no ${goals().map(plural).join(' or ')} left!`.trim();
    }
  }

  round.setMode = (nextMode) => {
    round.mode = nextMode;
    round.turn = 0;
    round.selected.clear();
    round.hint = null;
    round.note = '';
    round.explained = null;
    dealTo(startingSize());
    checkForEnd();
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
    if (round.over) return null;
    if (!round.selected.delete(index)) round.selected.add(index);
    const goal = round.goal();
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
    round.selected.clear();
    round.found[goal]++;
    round.turn++;
    round.hint = null;
    round.note = `${goal[0].toUpperCase()}${goal.slice(1)}!`;
    replaceCards(chosen);
    checkForEnd();
    return 'found';
  };

  /** Clears a wrong guess. */
  round.clearGuess = () => {
    round.selected.clear();
  };

  round.dealMore = () => {
    dealTo(round.slots.length + 3);
    if (!round.hint?.answer) round.hint = null;
    round.note = '';
    checkForEnd();
  };

  /** Reveals one more card of an answer, building on the player's selection if possible. */
  round.giveHint = () => {
    const goal = round.goal();
    if (!round.hint) {
      const answer = findAnswer(round.slots, goal, [...round.selected])
        ?? findAnswer(round.slots, goal);
      round.hint = { answer, revealed: new Set() };
      if (!answer) round.hints++;
    }
    const { answer, revealed } = round.hint;
    if (!answer) {
      round.note = `There's no ${goal} on the board. Deal more cards!`;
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

  round.setMode(mode);
  return round;
}
