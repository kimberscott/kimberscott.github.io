// Draws cards, and explains why cards are or aren't an answer.
import { compareCards, completeTrio, pairUp } from './rules.js';

const SHAPE_PATHS = {
  oval: 'M13 0H41A13 13 0 0 1 41 26H13A13 13 0 0 1 13 0Z',
  diamond: 'M0 13L27 0L54 13L27 26Z',
  squiggle:
    'M6 3.4C16 -8.1 38 14.9 48 3.4C53 -2.4 58 11.1 48 22.6C38 34.1 16 11.1 6 22.6C1 28.4 -4 14.9 6 3.4Z',
};

export const ATTRIBUTE_NAMES = { number: 'number', color: 'color', texture: 'shading', shape: 'shape' };

export const createElement = (tag, properties) =>
  Object.assign(document.createElement(tag), properties);

export const countOf = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/**
 * Sets text, which can include elements. Leaves it alone if it already reads the same, so that
 * screen readers don't announce it again.
 */
export function setText(element, ...contents) {
  const text = contents.map((content) => content.textContent ?? content).join('');
  if (element.textContent !== text) element.replaceChildren(...contents);
}

/** Shows progress as `total` marks, with the first ones filled in. */
export function drawMarks(element, filledCount, total) {
  element.replaceChildren(
    ...Array.from({ length: total }, (_, i) =>
      createElement('span', { className: i < filledCount ? 'filled' : '' })
    )
  );
}

export function drawCard(element, card) {
  const { number, color, texture, shape } = card;
  element.className = `card ${color} ${texture}`;
  element.ariaLabel = describe(card);
  element.innerHTML = `
    <svg viewBox="-1 -1 56 28" aria-hidden="true"><path d="${SHAPE_PATHS[shape]}" /></svg>
  `.repeat(number);
}

export function describe({ number, color, texture, shape }) {
  return countOf(number, `${texture} ${color} ${shape}`);
}

export function drawStatic(card) {
  const element = createElement('div', { role: 'img' });
  drawCard(element, card);
  return element;
}

function drawMissing(card, label) {
  const element = drawStatic(card);
  element.classList.add('missing');
  element.ariaLabel = `${label} ${describe(card)}`;
  return element;
}

function cardRow(...contents) {
  const row = createElement('div', { className: 'card-row' });
  row.append(...contents);
  return row;
}

const arrow = (text) => createElement('span', { ariaHidden: 'true', textContent: text });

const paragraph = (textContent) => createElement('p', { textContent });

/** Joins words as in "color", "color and shape" or "number, color and shape". */
export const listWords = (words) => words.join(', ').replace(/, ([^,]*)$/, ' and $1');

const capitalize = (text) => text[0].toUpperCase() + text.slice(1);

/** Elements that show an attempted answer and say what makes it right or wrong. */
export function explainAnswer(goal, cards) {
  return goal === 'trio' ? explainTrio(cards) : explainBridge(cards);
}

// How to say what cards have, for one card, for two, and after "must".
const VERBS = {
  number: ['has', 'have', 'have'],
  color: ['is', 'are', 'be'],
  texture: ['is', 'are', 'be'],
  shape: ['shows', 'show', 'show'],
};

/**
 * Says what a third card needs in one attribute to make a trio with two cards, as text and elements.
 * For example, "One is red and one is green, so the third must be purple."
 */
export function explainThird(name, first, second) {
  const [one, both, must] = VERBS[name];
  const value = (card) => (name === 'shape' ? `${card.shape}s` : String(card[name]));
  const isSame = first[name] === second[name];
  const reason = isSame
    ? `Both ${both} ${value(first)}`
    : `One ${one} ${value(first)} and one ${one} ${value(second)}`;
  return [
    `${reason}, so the third must ${must} `,
    createElement('strong', { textContent: value(completeTrio(first, second)) }),
    isSame ? ' too.' : '.',
  ];
}

function explainTrio(cards) {
  const comparison = compareCards(cards);
  const named = (count) =>
    comparison.filter(({ values }) => values.size === count).map(({ name }) => ATTRIBUTE_NAMES[name]);
  const mismatches = comparison.filter(({ values }) => values.size === 2);

  const text = mismatches.length
    ? ['Not a trio.', ...mismatches.map(({ name, values }) => describeMismatch(name, values))]
    : [
        'A trio.',
        named(1).length ? `Same ${listWords(named(1))}.` : '',
        named(3).length ? `Different ${listWords(named(3))}.` : '',
      ];
  return [cardRow(...cards.map(drawStatic)), paragraph(text.filter(Boolean).join(' '))];
}

/** For example, "Color: two red, one green." `values` maps each value to how many cards have it. */
function describeMismatch(name, values) {
  const [[pair], [odd]] = [...values].sort(([, a], [, b]) => b - a);
  const phrases = {
    number: `two with ${pair}, one with ${odd}`,
    shape: `two ${pair}s, one ${odd}`,
  };
  return `${capitalize(ATTRIBUTE_NAMES[name])}: ${phrases[name] ?? `two ${pair}, one ${odd}`}.`;
}

/** Shows two pairs of cards, and the card or cards that would complete a trio with each. */
function explainBridge(cards) {
  const { pairs: [pair, otherPair], missing: [card, otherCard], mismatches } = pairUp(cards);

  if (mismatches.length === 0) {
    return [
      cardRow(
        ...pair.map(drawStatic),
        arrow('→'),
        drawMissing(card, 'both pairs need'),
        arrow('←'),
        ...otherPair.map(drawStatic)
      ),
      paragraph('Both pairs need the same third card.'),
    ];
  }

  const pairings = createElement('div', { className: 'pairings' });
  pairings.append(
    cardRow(...pair.map(drawStatic), arrow('→'), drawMissing(card, 'this pair needs')),
    cardRow(...otherPair.map(drawStatic), arrow('→'), drawMissing(otherCard, 'this pair needs'))
  );
  const names = mismatches.map((name) => ATTRIBUTE_NAMES[name]);
  return [
    pairings,
    paragraph(
      `Not a bridge. Even in the closest pairing, the pairs need third cards with different ${listWords(names)}.`
    ),
  ];
}
