import { GOALS, completeSet, createDeck, findAnswer, shuffle, splitHyperset } from './rules.js';

const ROWS = 3;
const STARTING_CARDS = 12;
const CARDS_PER_DEAL = 3;
const TIMEOUT_MS = 2500;

// The goals in each mode, in the order they take turns.
const MODES = {
  set: ['set'],
  hyperset: ['hyperset'],
  alternating: ['set', 'hyperset'],
};

const SMALL_NUMBERS = ['No', 'One', 'Two', 'Three'];

const SHAPE_PATHS = {
  oval: 'M13 0H41A13 13 0 0 1 41 26H13A13 13 0 0 1 13 0Z',
  diamond: 'M0 13L27 0L54 13L27 26Z',
  squiggle:
    'M8 6.5C18 -6.5 36 19.5 46 6.5C54 2.2 54 10.8 46 19.5C36 32.5 18 6.5 8 19.5C0 23.8 0 15.2 8 6.5Z',
};

const EXAMPLE_HYPERSET = [
  { number: 1, color: 'red', texture: 'solid', shape: 'oval' },
  { number: 2, color: 'red', texture: 'solid', shape: 'oval' },
  { number: 3, color: 'red', texture: 'striped', shape: 'oval' },
  { number: 3, color: 'red', texture: 'open', shape: 'oval' },
];

const board = document.querySelector('#board');
const modes = document.querySelector('#modes');
const goalText = document.querySelector('#goal');
const counts = {
  set: document.querySelector('#set_count'),
  hyperset: document.querySelector('#hyperset_count'),
};
const hintCount = document.querySelector('#hint_count');
const missCount = document.querySelector('#miss_count');
const hintButton = document.querySelector('#hint');
const dealButton = document.querySelector('#deal_more');
const message = document.querySelector('#message');
const explanation = document.querySelector('#explanation');

let mode = 'set';
// Which of the mode's goals is current.
let turn;
let deck;
// Cards on the board, column by column. Empty slots are null.
let slots;
let selected;
// The answer that hints are revealing, and the indexes revealed so far. The answer is null if the
// player has been told that there isn't one. No hint has been given if `hint` itself is null.
let hint;
let found;
let hints;
let misses;
let over;
let note;
// Four cards to explain, or null.
let explained;
let timeout;

const currentGoal = () => MODES[mode][turn % MODES[mode].length];

function startGame() {
  clearTimeout(timeout);
  timeout = undefined;
  deck = shuffle(createDeck());
  slots = deck.splice(0, STARTING_CARDS);
  found = { set: 0, hyperset: 0 };
  hints = 0;
  misses = 0;
  startMode();
}

/** Starts looking for the mode's first goal, on whatever board is showing. */
function startMode() {
  turn = 0;
  selected = new Set();
  hint = null;
  note = '';
  explained = null;
  checkForEnd();
  render();
}

/** Once the deck is empty, skips a goal that can't be met, or ends the game if none can be. */
function checkForEnd() {
  over = false;
  if (deck.length > 0 || findAnswer(slots, currentGoal())) return;

  const missing = currentGoal();
  const goals = MODES[mode];
  if (goals.some((goal) => findAnswer(slots, goal))) {
    while (!findAnswer(slots, currentGoal())) turn++;
    note += ` There are no ${missing}s left, so look for a ${currentGoal()}.`;
  } else {
    over = true;
    note += ` Game over: no ${goals.join('s or ')}s left!`;
  }
}

function toggleCard(index) {
  if (!selected.delete(index)) selected.add(index);

  const goal = currentGoal();
  const { size, isAnswer } = GOALS[goal];
  if (selected.size === size) {
    const chosen = [...selected];
    const cards = chosen.map((i) => slots[i]);
    selected.clear();
    if (isAnswer(cards)) {
      found[goal]++;
      turn++;
      hint = null;
      note = goal === 'set' ? 'Set!' : 'Hyperset!';
      explained = goal === 'hyperset' ? cards : null;
      replaceCards(chosen);
      checkForEnd();
    } else {
      misses++;
      note = `Timeout: that's not a ${goal}!`;
      timeout = setTimeout(() => {
        timeout = undefined;
        note = '';
        render();
      }, TIMEOUT_MS);
    }
  }
  render();
}

function replaceCards(indexes) {
  for (const i of indexes) slots[i] = null;

  // Close gaps with cards from any columns past the starting size that are no longer needed, then
  // deal only as many cards as it takes to get back to the starting size.
  const cardCount = slots.filter(Boolean).length;
  const columns = Math.ceil(Math.max(cardCount, STARTING_CARDS) / ROWS);
  const replacements = [
    ...slots.splice(columns * ROWS).filter(Boolean),
    ...deck.splice(0, Math.max(0, STARTING_CARDS - cardCount)),
  ];
  fillGaps(replacements);
}

/** Moves cards from the front of `cards` into empty slots, as far as they go. */
function fillGaps(cards) {
  slots = slots.map((card) => card ?? cards.shift() ?? null);
}

function dealMore() {
  const cards = deck.splice(0, CARDS_PER_DEAL);
  fillGaps(cards);
  if (cards.length > 0) {
    while (cards.length < ROWS) cards.push(null);
    slots.push(...cards);
  }
  if (!hint?.answer) hint = null;
  note = '';
  checkForEnd();
  render();
}

/** Reveals one more card of an answer, building on the player's selection if possible. */
function giveHint() {
  const goal = currentGoal();
  if (!hint) {
    const answer = findAnswer(slots, goal, [...selected]) ?? findAnswer(slots, goal);
    hint = { answer, revealed: new Set() };
    if (!answer) hints++;
  }

  const { answer, revealed } = hint;
  if (!answer) {
    note = `There's no ${goal} on the board. Deal more cards!`;
  } else {
    if (revealed.size < answer.length) {
      hints++;
      for (const i of answer) if (selected.has(i)) revealed.add(i);
      const next = answer.find((i) => !revealed.has(i));
      if (next !== undefined) revealed.add(next);
    }
    if (revealed.size < answer.length) {
      note = `Hint: ${revealed.size} of the ${answer.length} cards in a ${goal}.`;
    } else {
      note = `Hint: here's a whole ${goal}.`;
      if (goal === 'hyperset') explained = answer.map((i) => slots[i]);
    }
  }
  render();
}

function render() {
  const focusedIndex = [...board.children].indexOf(document.activeElement);
  const paused = timeout !== undefined;
  const goal = currentGoal();

  board.style.setProperty('--columns', slots.length / ROWS);
  board.classList.toggle('paused', paused);
  board.replaceChildren(...slots.map(renderSlot));
  if (focusedIndex >= 0) {
    const sameSlot = board.children[focusedIndex];
    (sameSlot?.matches('button') ? sameSlot : board.querySelector('button'))?.focus();
  }

  setText(goalText, over ? 'Game over' : `Find a ${goal} (${GOALS[goal].size} cards)`);
  goalText.classList.toggle('hyperset', !over && goal === 'hyperset');
  setText(message, note.trim());
  explanation.replaceChildren(...(explained ? [renderHyperset(explained)] : []));

  for (const [name, output] of Object.entries(counts)) {
    setText(output, found[name]);
    output.parentElement.hidden = !MODES[mode].includes(name) && found[name] === 0;
  }
  setText(hintCount, hints);
  setText(missCount, misses);

  modes.disabled = paused;
  hintButton.disabled = paused || over;
  dealButton.disabled = paused || deck.length === 0;
  const dealSize = Math.min(CARDS_PER_DEAL, deck.length);
  dealButton.textContent = dealSize === 0 ? 'No more cards!' : `${SMALL_NUMBERS[dealSize]} more!`;
}

/** Leaves unchanged text alone, so that screen readers don't announce it again. */
function setText(element, text) {
  if (element.textContent !== String(text)) element.textContent = text;
}

function renderSlot(card, index) {
  if (!card) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    return empty;
  }

  const button = document.createElement('button');
  drawCard(button, card);
  button.ariaPressed = selected.has(index);
  if (hint?.revealed.has(index)) {
    button.classList.add('hinted');
    button.ariaLabel += ' (hint)';
  }
  button.addEventListener('click', () => {
    if (timeout === undefined && !over) toggleCard(index);
  });
  return button;
}

function drawCard(element, card) {
  const { number, color, texture, shape } = card;
  element.className = `card ${color} ${texture}`;
  element.ariaLabel = describe(card);
  element.innerHTML = `
    <svg viewBox="-1 -1 56 28" aria-hidden="true"><path d="${SHAPE_PATHS[shape]}" /></svg>
  `.repeat(number);
}

function describe({ number, color, texture, shape }) {
  return `${number} ${texture} ${color} ${shape}${number > 1 ? 's' : ''}`;
}

/** Shows a hyperset as two pairs of cards pointing at the card that completes a set with each. */
function renderHyperset(cards) {
  const [pair, otherPair] = splitHyperset(cards);
  const missing = completeSet(...pair);

  const drawStatic = (card) => {
    const element = document.createElement('div');
    element.role = 'img';
    drawCard(element, card);
    return element;
  };
  const arrow = (text) => {
    const element = document.createElement('span');
    element.ariaHidden = 'true';
    element.textContent = text;
    return element;
  };

  const missingCard = drawStatic(missing);
  missingCard.classList.add('missing');
  missingCard.ariaLabel = `both pairs need ${describe(missing)}`;

  const row = document.createElement('div');
  row.className = 'hyperset-pairs';
  row.role = 'group';
  row.ariaLabel = 'Hyperset: two pairs that need the same third card';
  row.append(
    ...pair.map(drawStatic), arrow('→'), missingCard, arrow('←'), ...otherPair.map(drawStatic)
  );
  return row;
}

document.querySelector('#restart').addEventListener('click', startGame);
hintButton.addEventListener('click', giveHint);
dealButton.addEventListener('click', dealMore);
modes.addEventListener('change', (event) => {
  mode = event.target.value;
  startMode();
});
document.querySelector('#example').append(renderHyperset(EXAMPLE_HYPERSET));
startGame();
