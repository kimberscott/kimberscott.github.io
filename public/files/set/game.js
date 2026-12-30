import { GOALS, createDeck, findAnswer, shuffle, splitHyperset } from './rules.js';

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

// By the number of cards that would be dealt.
const DEAL_LABELS = ['No more cards!', 'One more!', 'Two more!', 'Three more!'];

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
const progress = document.querySelector('#progress');
const pips = document.querySelector('#pips');
const picked = document.querySelector('#picked');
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
const explainedPairs = document.querySelector('#pairs');
const rules = document.querySelector('#rules');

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

const goalAt = (turnNumber) => MODES[mode][turnNumber % MODES[mode].length];
const currentGoal = () => goalAt(turn);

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
  explained = null;
  note = checkForEnd();
  render();
}

/**
 * Once the deck is empty, skips a goal that can't be met, or ends the game if none can be.
 * Returns a message for the player, which is empty if nothing changed.
 */
function checkForEnd() {
  const goal = currentGoal();
  over = false;
  if (deck.length > 0 || findAnswer(slots, goal)) return '';

  const goals = MODES[mode];
  const possible = goals.findIndex((other) => findAnswer(slots, other));
  if (possible >= 0) {
    turn = possible;
    return `No ${goal}s left, so find a ${currentGoal()}.`;
  }
  over = true;
  return `Game over: no ${goals.join('s or ')}s left!`;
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
      explained = goal === 'hyperset' ? cards : null;
      replaceCards(chosen);
      note = `${goal === 'set' ? 'Set!' : 'Hyperset!'} ${checkForEnd()}`.trim();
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
  slots.push(...cards);
  while (slots.length % ROWS !== 0) slots.push(null);
  if (!hint?.answer) hint = null;
  note = checkForEnd();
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

  setText(goalText, over ? 'Game over' : `Find a ${goal}`);
  renderProgress(GOALS[goal].size);
  const nextGoal = goalAt(turn + 1);
  setText(message, note || (nextGoal === goal ? '' : `Then a ${nextGoal}`));
  message.classList.toggle('quiet', !note);
  explanation.hidden = !explained;
  explainedPairs.replaceChildren(...(explained ? [renderHyperset(explained)] : []));

  for (const [name, output] of Object.entries(counts)) {
    setText(output, countOf(found[name], name));
    output.hidden = !MODES[mode].includes(name) && found[name] === 0;
  }
  setText(hintCount, countOf(hints, 'hint'));
  setText(missCount, countOf(misses, 'miss', 'misses'));

  modes.disabled = paused;
  hintButton.disabled = paused || over;
  dealButton.disabled = paused || deck.length === 0;
  dealButton.textContent = DEAL_LABELS[Math.min(CARDS_PER_DEAL, deck.length)];
}

function renderProgress(size) {
  progress.hidden = over;
  setText(picked, `${selected.size} of ${size} picked`);
  pips.replaceChildren(
    ...Array.from({ length: size }, (_, i) =>
      Object.assign(document.createElement('span'), { className: i < selected.size ? 'filled' : '' })
    )
  );
}

const countOf = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/** Leaves unchanged text alone, so that screen readers don't announce it again. */
function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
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
  const { pairs: [pair, otherPair], missing } = splitHyperset(cards);

  const drawStatic = (card) => {
    const element = document.createElement('div');
    element.role = 'img';
    drawCard(element, card);
    return element;
  };
  const arrow = (text) =>
    Object.assign(document.createElement('span'), { ariaHidden: 'true', textContent: text });

  const missingCard = drawStatic(missing);
  missingCard.classList.add('missing');
  missingCard.ariaLabel = `both pairs need ${describe(missing)}`;

  const row = Object.assign(document.createElement('div'), {
    className: 'hyperset-pairs',
    role: 'group',
    ariaLabel: 'Hyperset: two pairs that need the same third card',
  });
  row.append(
    ...pair.map(drawStatic), arrow('→'), missingCard, arrow('←'), ...otherPair.map(drawStatic)
  );
  return row;
}

document.querySelector('#how_to_play').addEventListener('click', () => rules.showModal());
document.querySelector('#restart').addEventListener('click', startGame);
hintButton.addEventListener('click', giveHint);
dealButton.addEventListener('click', dealMore);
modes.addEventListener('change', (event) => {
  mode = event.target.value;
  startMode();
});
document.querySelector('#example').append(renderHyperset(EXAMPLE_HYPERSET));
startGame();
