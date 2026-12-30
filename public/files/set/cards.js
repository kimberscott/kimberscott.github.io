// Draws cards, and rows of cards with explanations.
import { explainAnswer } from './explain.js';

export function createElement(tag, properties = {}, ...children) {
  const element = Object.assign(document.createElement(tag), properties);
  element.append(...children);
  return element;
}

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

/** Draws the face of a card. `options` can turn on color bars, and notes for cards with sound. */
export function drawCard(element, built, card, options = {}) {
  const { deck } = built;
  element.classList.add('card');
  element.classList.toggle('dark', Boolean(deck.isDark));
  element.innerHTML = `<span class="face" aria-hidden="true">${deck.draw(card, { built, ...options })}</span>`;
  element.ariaLabel = built.describe(card);
}

/** A card that is only to be looked at. */
export function drawStatic(built, card, options) {
  const element = createElement('div', { role: 'img' });
  drawCard(element, built, card, { notes: true, ...options });
  element.style.setProperty('--ratio', built.deck.shape);
  return element;
}

export const drawListenButton = (built, card) =>
  createElement('button', {
    className: 'listen',
    ariaLabel: `Listen: ${built.describe(card)}`,
    onclick: () => built.deck.play(card),
  }, '▶');

/**
 * A card to pick. That is a button or, for cards with sound, a box with a button and a listen
 * button below it.
 */
export function drawPickable(built, card, options, onPick) {
  const button = createElement('button', {
    onclick() {
      built.deck.play?.(card);
      onPick(card);
    },
  });
  drawCard(button, built, card, options);
  if (!built.deck.hasSound) return button;
  return createElement('div', {}, button, drawListenButton(built, card));
}

/** The part of drawPickable()'s element that picks the card. */
export const pickButton = (item) => (item.matches('.card') ? item : item.querySelector('.card'));

/** Labels a pickable card by its number, if its deck has sound and the notes are hidden. */
export function labelPickable(built, item, card, index, { notes }, suffix = '') {
  const isHidden = built.deck.hasSound && !notes;
  const button = pickButton(item);
  button.ariaLabel = `${isHidden ? `Tune ${index + 1}` : built.describe(card)}${suffix}`;
  if (isHidden) button.querySelector('.number').textContent = index + 1;
  if (built.deck.hasSound) item.querySelector('.listen').ariaLabel = `Listen to tune ${index + 1}`;
}

/** Elements that show an attempted answer and say what makes it right or wrong. */
export function drawExplanation(built, goal, cards, options) {
  const { text, rows } = explainAnswer(built, goal, cards);
  const arrow = (symbol) => createElement('span', { ariaHidden: 'true' }, symbol);
  const drawn = rows.map(({ cards: [first, second, ...rest], needed }) => {
    const draw = (card) => drawStatic(built, card, options);
    const row = createElement('div', { className: 'card-row' }, draw(first), draw(second));
    if (needed) {
      const missing = draw(needed);
      missing.classList.add('missing');
      missing.ariaLabel = `${rows.length === 1 ? 'both pairs need' : 'this pair needs'} ${built.describe(needed)}`;
      row.append(arrow('→'), missing, ...(rest.length ? [arrow('←')] : []));
    }
    row.append(...rest.map(draw));
    return row;
  });
  return [
    ...(drawn.length > 1 ? [createElement('div', { className: 'pairings' }, ...drawn)] : drawn),
    createElement('p', {}, text),
  ];
}

/** A row for each feature, showing its values with the other features held still. */
export function drawKey(built, options) {
  const key = createElement('div', { className: 'key' });
  built.varying.forEach(({ name, values }, row) => {
    key.append(createElement('strong', {}, name));
    values.forEach((value, i) => {
      const card = built.cardFor(built.varying.map((_, n) => (n === row ? i : 0)));
      const figure = createElement('figure', {}, drawStatic(built, card, options), value.label);
      if (built.deck.hasSound) figure.append(drawListenButton(built, card));
      key.append(figure);
    });
    key.style.setProperty('--values', values.length);
  });
  return key;
}

/** Four different-looking cards or so, for the page where players make their own deck. */
export const drawSamples = (built, cards) =>
  createElement('div', { className: 'samples' }, ...cards.map((card) => drawStatic(built, card)));

/** The words that a deck uses, as a table. */
export function drawWordList(built) {
  const { columns, rows } = built.deck.wordList(built);
  const heading = (scope, ...contents) => createElement('th', { scope }, ...contents);
  return createElement('table', {},
    createElement('thead', {}, createElement('tr', {}, createElement('td'), ...columns.map((name) => heading('col', name)))),
    createElement('tbody', {}, ...rows.map(({ label, ink, words }) => {
      const swatch = createElement('span', { className: 'swatch' });
      swatch.style.background = ink;
      return createElement('tr', {}, heading('row', swatch, label), ...words.map(({ text, romanized, tag, direction }) =>
        createElement('td', {}, createElement('span', { lang: tag, dir: direction }, text),
          ...(romanized ? [createElement('small', {}, romanized)] : []))));
    })));
}
