// Checks that work for any deck. The rules are restated here in the slow, obvious way, from the
// values on the cards and not their codes.
import assert from 'node:assert/strict';
import { cleanChoices, fromQuery, toQuery } from '../../../public/files/set/deck.js';
import { explainAnswer, explainMissing } from '../../../public/files/set/explain.js';
import { dealRound, planLessons } from '../../../public/files/set/lessons.js';
import { createRound } from '../../../public/files/set/round.js';
import { GOALS, countAnswers, findAnswer, missingCode } from '../../../public/files/set/rules.js';
import { chooseBoard, draw } from '../../../public/files/set/stats.js';

const everyCard = (built) => [...built.cards, ...built.missing];
const key = (card) => card.code.join('');
const areAlike = (list) => new Set(list).size === 1;
const areDifferent = (list) => new Set(list).size === list.length;

const SLOW = {
  trio: (attributes, cards) => attributes.every(({ id }) => {
    const list = cards.map((card) => card.values[id].id);
    return areAlike(list) || areDifferent(list);
  }),
  quartet: (attributes, cards) => attributes.every(({ id }) => {
    const list = cards.map((card) => card.values[id].id);
    return areAlike(list) || areDifferent(list)
      || list.every((x) => list.filter((y) => x === y).length === 2);
  }),
};

/** All the cards that complete an answer with the given ones. */
const completions = (built, given) =>
  everyCard(built).filter((card) =>
    !given.includes(card) && SLOW[given.length === 2 ? 'trio' : 'quartet'](built.varying, [...given, card]));

function isAnswer(built, goal, cards) {
  if (goal !== 'bridge') return SLOW[goal](built.varying, cards);
  const [a, b, c, d] = cards;
  return [[[a, b], [c, d]], [[a, c], [b, d]], [[a, d], [b, c]]].some(([pair, other]) => {
    const thirds = completions(built, pair);
    return completions(built, other).some((card) => thirds.includes(card));
  });
}

function* groups(items, size, start = 0) {
  if (size === 0) yield [];
  else {
    for (let i = start; i < items.length; i++) {
      for (const rest of groups(items, size - 1, i + 1)) yield [items[i], ...rest];
    }
  }
}

export function checkCards(built) {
  const { deck, cards, choices } = built;
  for (const [what, list] of Object.entries({
    codes: cards.map(key),
    labels: cards.map(built.describe),
    faces: cards.map((card) => deck.draw(card, { built, notes: true })),
  })) assert.equal(new Set(list).size, cards.length, `${deck.id}: two cards have the same ${what}`);

  for (const card of [...cards.slice(0, 9), ...cards.slice(-3), ...built.missing]) {
    for (const bars of [true, false]) {
      assert.doesNotMatch(
        `${deck.draw(card, { built, notes: true, bars })} ${built.describe(card)}`, /undefined|NaN|null/
      );
    }
  }
  const again = fromQuery(toQuery(deck, choices));
  assert.equal(again.deck, deck);
  assert.deepEqual(again.choices, choices);
  assert.equal(built.isCustom, toQuery(deck, choices) !== toQuery(deck, cleanChoices(deck, {})));
}

export function checkRules(built, random) {
  const { size } = GOALS[built.goals[0]];
  for (let i = 0; i < 100; i++) {
    const given = draw(built.cards, size - 1, random);
    assert.deepEqual(completions(built, given).map(key), [missingCode(given).join('')]);
  }
  for (const goal of built.goals) {
    for (let i = 0; i < 2; i++) {
      const board = draw(built.cards, Math.min(9, built.cards.length), random);
      let count = 0;
      for (const group of groups(board, GOALS[goal].size)) {
        const expected = isAnswer(built, goal, group);
        assert.equal(GOALS[goal].isAnswer(group), expected);
        count += expected;
      }
      assert.equal(countAnswers(board, goal), count);
      assert.equal(findAnswer(board, goal) !== null, count > 0);
    }
  }
}

function checkExplanation(built, { goal, cards }, isRight) {
  const { text, rows } = explainAnswer(built, goal, cards);
  assert.equal(isAnswer(built, goal, cards), isRight);
  assert.doesNotMatch(text, /undefined|null/);
  assert.equal(text.startsWith('Not a '), !isRight, text);
  assert.deepEqual(new Set(rows.flatMap((row) => row.cards)), new Set(cards));
  if (goal === 'bridge') {
    assert.equal(rows.length, isRight ? 1 : 2);
    for (const row of rows) {
      for (let i = 0; i < row.cards.length; i += 2) {
        assert.deepEqual(completions(built, row.cards.slice(i, i + 2)), [row.needed]);
      }
    }
    return;
  }
  // A right answer mentions every feature, and a wrong one only those that don't fit.
  for (const attribute of built.varying) {
    const fits = SLOW[goal]([attribute], cards);
    const isMentioned = isRight
      ? text.toLowerCase().includes(attribute.name.toLowerCase())
      : text.includes(`${attribute.name}:`);
    assert.equal(isMentioned, isRight || !fits, `${attribute.name}: ${text}`);
  }
}

/** In guided mode, two cards are picked if there is an answer, and they always lead to one. */
function checkOpening({ slots, goal, given, isGuided, note }) {
  const hasAnswer = countAnswers(slots, goal) > 0;
  assert.equal(given.length, isGuided && hasAnswer ? 2 : 0);
  if (isGuided && !hasAnswer) assert.match(note, /Deal more cards/);
  if (given.length) assert.ok(findAnswer(slots, goal, given));
  if (given.length && goal === 'bridge') {
    const third = missingCode(given.map((i) => slots[i])).join('');
    assert.ok([...groups([...slots.keys()].filter((i) => !given.includes(i)), 2)]
      .some((pair) => missingCode(pair.map((i) => slots[i])).join('') === third), 'not one of the pairs');
  }
}

/** Plays to the end using only hints, dealing when a hint says to, with some wrong guesses. */
export function playThrough(built, goal, boards, isGuided, random) {
  const round = createRound(built, { goal, boards, isGuided, random });
  assert.ok(round.isUntouched());
  let removed = 0;
  for (let steps = 0; !round.over; steps++) {
    assert.ok(steps < 5000, 'the game never ends');
    const cards = [...round.slots, ...round.pile];
    assert.ok(cards.every(Boolean));
    assert.equal(new Set(cards).size, cards.length, 'a card appears twice');
    assert.equal(cards.length + removed, built.cards.length, 'a card went missing');

    round.clearGuess();
    checkOpening(round);
    if (random() < 0.2 && round.slots.length >= 4) {
      const { given } = round;
      const others = [...round.slots.keys()].filter((i) => !given.includes(i));
      const guess = [...given, ...draw(others, GOALS[goal].size - given.length, random)];
      if (!GOALS[goal].isAnswer(guess.map((i) => round.slots[i]))) {
        assert.equal(guess.map(round.toggle).at(-1), 'miss');
        assert.ok(guess.every((i) => round.selected.has(i)));
        checkExplanation(built, round.explained, false);
        round.clearGuess();
        round.resume();
        assert.deepEqual([...round.selected], given);
      }
    }
    // Hints should build on a card that is picked, or do without it. It mustn't complete a guess.
    if (random() < 0.3 && round.slots.length && round.selected.size + 1 < GOALS[goal].size) round.toggle(Math.floor(random() * round.slots.length));

    round.giveHint();
    const { answer } = round.hint;
    if (!answer) {
      assert.equal(countAnswers(round.slots, goal), 0, 'a hint missed an answer');
      assert.ok(round.pile.length > 0, 'stuck with no cards to deal');
      round.dealMore();
      continue;
    }
    while (round.hint.revealed.size < answer.length) round.giveHint();
    for (const i of [...round.selected]) if (!answer.includes(i)) round.toggle(i);
    assert.equal(answer.filter((i) => !round.selected.has(i)).map(round.toggle).at(-1), 'found', 'a hint was wrong');
    checkExplanation(built, round.explained, true);
    assert.ok(!round.isUntouched());
    removed += answer.length;
  }
  assert.equal(countAnswers(round.slots, goal), 0, 'ended too early');
  return round;
}

export function checkGames(built, random, games) {
  const boards = Object.fromEntries(built.goals.map((goal) => [goal, chooseBoard(built.cards, goal, 100).size]));
  for (const goal of built.goals) {
    for (let i = 0; i < games; i++) playThrough(built, goal, boards, i % 2 === 1, random);
  }
}

export function checkTutorial(built, random, times) {
  const lessons = planLessons(built);
  const { size } = GOALS[built.goals[0]];
  for (const lesson of lessons.filter(({ kind }) => kind !== 'intro')) {
    for (let i = 0; i < times; i++) {
      const { given, answer, cards } = dealRound(built, lesson.differences, random);
      assert.equal(new Set(cards).size, cards.length);
      assert.ok(cards.every((card) => card && !card.isMissing));
      assert.ok(cards.includes(answer) && !given.includes(answer));
      assert.equal(given.length, size - 1);
      assert.deepEqual(completions(built, given), [answer]);
      assert.equal(cards.length, Math.min(4, built.cards.length - given.length));
      assert.ok(!cards.some((card) => given.includes(card)));
      built.varying.forEach((attribute, position) => {
        const [reason, value, end] = explainMissing(built, position, given);
        const sentence = reason + value + end;
        assert.match(sentence, /^[A-Z].* must .*\.$/);
        assert.doesNotMatch(sentence, /undefined|null| {2}/);
      });
    }
  }
}
