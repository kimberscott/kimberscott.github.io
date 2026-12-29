import { createDeck, isSet, shuffle } from './rules.js';

const ROWS = 3;
const STARTING_CARDS = 12;
const TIMEOUT_MS = 2500;

const SHAPE_PATHS = {
  oval: 'M13 0H41A13 13 0 0 1 41 26H13A13 13 0 0 1 13 0Z',
  diamond: 'M0 13L27 0L54 13L27 26Z',
  squiggle:
    'M8 6.5C18 -6.5 36 19.5 46 6.5C54 2.2 54 10.8 46 19.5C36 32.5 18 6.5 8 19.5C0 23.8 0 15.2 8 6.5Z',
};

const board = document.querySelector('#board');
const setCount = document.querySelector('#set_count');
const missCount = document.querySelector('#miss_count');
const threeMoreButton = document.querySelector('#three_more');
const message = document.querySelector('#message');

let deck;
// Cards on the board, column by column. Empty slots are null.
let slots;
let selected;
let sets;
let misses;
let timeout;

function startGame() {
  clearTimeout(timeout);
  timeout = undefined;
  deck = shuffle(createDeck());
  slots = deck.splice(0, STARTING_CARDS);
  selected = new Set();
  sets = 0;
  misses = 0;
  render();
}

function toggleCard(index) {
  if (!selected.delete(index)) selected.add(index);

  if (selected.size === 3) {
    const chosen = [...selected];
    selected.clear();
    if (isSet(chosen.map((i) => slots[i]))) {
      sets++;
      replaceCards(chosen);
    } else {
      misses++;
      timeout = setTimeout(() => {
        timeout = undefined;
        render();
      }, TIMEOUT_MS);
    }
  }
  render();
}

function replaceCards(indexes) {
  for (const i of indexes) slots[i] = null;

  // With extra cards on the board, close the gaps from the last column instead of dealing.
  const replacements =
    slots.length > STARTING_CARDS ? slots.splice(-ROWS).filter(Boolean) : deck.splice(0, ROWS);

  slots = slots.map((card) => card ?? replacements.shift() ?? null);
}

function dealThreeMore() {
  slots.push(...deck.splice(0, ROWS));
  render();
}

function render() {
  const focusedIndex = [...board.children].indexOf(document.activeElement);
  const paused = timeout !== undefined;

  board.style.setProperty('--columns', slots.length / ROWS);
  board.classList.toggle('paused', paused);
  board.replaceChildren(...slots.map(renderSlot));
  board.children[focusedIndex]?.focus();

  setCount.textContent = sets;
  missCount.textContent = misses;
  message.textContent = paused ? "Timeout: that's not a set!" : '';
  threeMoreButton.disabled = paused || deck.length === 0;
  threeMoreButton.textContent = deck.length === 0 ? 'No more cards!' : 'Three more!';
}

function renderSlot(card, index) {
  if (!card) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    return empty;
  }

  const { number, color, texture, shape } = card;
  const button = document.createElement('button');
  button.className = `card ${color} ${texture}`;
  button.ariaLabel = `${number} ${texture} ${color} ${shape}${number > 1 ? 's' : ''}`;
  button.ariaPressed = selected.has(index);
  button.innerHTML = `
    <svg viewBox="-1 -1 56 28" aria-hidden="true"><path d="${SHAPE_PATHS[shape]}" /></svg>
  `.repeat(number);
  button.addEventListener('click', () => {
    if (timeout === undefined) toggleCard(index);
  });
  return button;
}

document.querySelector('#restart').addEventListener('click', startGame);
threeMoreButton.addEventListener('click', dealThreeMore);
startGame();
