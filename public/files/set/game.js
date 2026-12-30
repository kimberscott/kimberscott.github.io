import { SHAKE_MS, buttonFor, clearBoard, layOut, shake } from './board.js';
import { countOf, createElement, describe, explainAnswer } from './cards.js';
import { GOALS, createDeck, findAnswer, shuffle } from './rules.js';
import { Stopwatch } from './stopwatch.js';
import { openTutorial } from './tutorial.js';

const ROWS = 3;
const STARTING_CARDS = 12;
const CARDS_PER_DEAL = 3;
const TIMEOUT_MS = 2500;

// The goals in each mode, in the order they take turns.
const MODES = {
  trio: ['trio'],
  bridge: ['bridge'],
  alternating: ['trio', 'bridge'],
};

// By the number of cards that would be dealt.
const DEAL_LABELS = ['No more cards!', 'One more!', 'Two more!', 'Three more!'];

const PAUSE_ICON = 'M8 5v14M16 5v14';
const RESUME_ICON = 'M8 5v14l11-7z';

const EXAMPLE_BRIDGE = [
  { number: 1, color: 'red', texture: 'solid', shape: 'oval' },
  { number: 2, color: 'red', texture: 'solid', shape: 'oval' },
  { number: 3, color: 'red', texture: 'striped', shape: 'oval' },
  { number: 3, color: 'red', texture: 'open', shape: 'oval' },
];

const main = document.querySelector('main');
const board = document.querySelector('#board');
const modes = document.querySelector('#modes');
const goalText = document.querySelector('#goal');
const progress = document.querySelector('#progress');
const pips = document.querySelector('#pips');
const picked = document.querySelector('#picked');
const counts = {
  trio: document.querySelector('#trio_count'),
  bridge: document.querySelector('#bridge_count'),
};
const hintCount = document.querySelector('#hint_count');
const missCount = document.querySelector('#miss_count');
const hintButton = document.querySelector('#hint');
const dealButton = document.querySelector('#deal_more');
const message = document.querySelector('#message');
const lastAnswer = document.querySelector('#last_answer');
const lastAnswerTitle = document.querySelector('#last_answer_title');
const lastAnswerContent = document.querySelector('#last_answer_content');
const timerToggle = document.querySelector('#timer_toggle');
const clock = document.querySelector('#clock');
const time = document.querySelector('#time');
const pauseButton = document.querySelector('#pause');
const rules = document.querySelector('#rules');

let mode = 'trio';
// The game waits while the tutorial is open.
let inTutorial = false;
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
// The answer to explain, as { title, goal, cards }, or null.
let explained;
// Set after a wrong answer, while the player has to wait.
let timeout;
// Whether the timeout has got as far as hiding the cards.
let hidden;
let paused;
const stopwatch = new Stopwatch();

const goalAt = (turnNumber) => MODES[mode][turnNumber % MODES[mode].length];
const currentGoal = () => goalAt(turn);

function startGame() {
  closeTutorial();
  clearTimeout(timeout);
  timeout = undefined;
  hidden = false;
  paused = false;
  stopwatch.reset();
  clearBoard();
  deck = shuffle(createDeck());
  slots = deck.splice(0, STARTING_CARDS);
  found = { trio: 0, bridge: 0 };
  hints = 0;
  misses = 0;
  startMode();
}

function showTutorial() {
  inTutorial = true;
  main.classList.add('learning');
  render();
  openTutorial(() => {
    mode = 'trio';
    closeTutorial();
    startMode();
  });
}

/** Goes back to the game, in the mode that was last played. */
function closeTutorial() {
  inTutorial = false;
  main.classList.remove('learning');
  modes.querySelector(`[value=${mode}]`).checked = true;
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
  if (selected.size === GOALS[currentGoal()].size) checkAnswer();
  render();
}

function checkAnswer() {
  const goal = currentGoal();
  const chosen = [...selected];
  const cards = chosen.map((i) => slots[i]);
  explained = { title: 'Last answer', goal, cards };

  if (GOALS[goal].isAnswer(cards)) {
    found[goal]++;
    turn++;
    selected.clear();
    hint = null;
    replaceCards(chosen);
    note = `${goal === 'trio' ? 'Trio!' : 'Bridge!'} ${checkForEnd()}`.trim();
  } else {
    misses++;
    note = `Timeout: that's not a ${goal}!`;
    shake(cards);
    timeout = setTimeout(hideCards, SHAKE_MS);
  }
}

function hideCards() {
  selected.clear();
  hidden = true;
  timeout = setTimeout(() => {
    timeout = undefined;
    hidden = false;
    note = '';
    render();
  }, TIMEOUT_MS);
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
      explained = { title: 'Hint', goal, cards: answer.map((i) => slots[i]) };
    }
  }
  render();
}

function render() {
  const blocked = timeout !== undefined || paused;
  const goal = currentGoal();

  layOut(slots, ROWS, (card) => {
    if (timeout === undefined && !paused && !over) toggleCard(slots.indexOf(card));
  });
  slots.forEach((card, i) => {
    if (card) renderState(card, selected.has(i), Boolean(hint?.revealed.has(i)));
  });
  board.classList.toggle('blank', hidden || paused);
  board.inert = paused;

  setText(goalText, over ? 'Game over' : `Find a ${goal}`);
  renderProgress(GOALS[goal].size);
  const nextGoal = goalAt(turn + 1);
  setText(message, paused ? 'Paused' : note || (nextGoal === goal ? '' : `Then a ${nextGoal}`));
  message.classList.toggle('quiet', !note);

  lastAnswer.hidden = !explained;
  if (explained) {
    setText(lastAnswerTitle, explained.title);
    lastAnswerContent.replaceChildren(...explainAnswer(explained.goal, explained.cards));
  }

  for (const [name, output] of Object.entries(counts)) {
    setText(output, countOf(found[name], name));
    output.hidden = !MODES[mode].includes(name) && found[name] === 0;
  }
  setText(hintCount, countOf(hints, 'hint'));
  setText(missCount, countOf(misses, 'miss', 'misses'));

  modes.disabled = blocked;
  hintButton.disabled = blocked || over;
  dealButton.disabled = blocked || deck.length === 0;
  dealButton.textContent = DEAL_LABELS[Math.min(CARDS_PER_DEAL, deck.length)];

  const timed = timerToggle.checked;
  stopwatch.running = timed && !paused && !over && !inTutorial;
  clock.hidden = !timed;
  pauseButton.disabled = timeout !== undefined || over;
  pauseButton.ariaLabel = paused ? 'Resume' : 'Pause';
  pauseButton.querySelector('path').setAttribute('d', paused ? RESUME_ICON : PAUSE_ICON);
  renderTime();
}

const renderTime = () => setText(time, String(stopwatch));

function renderState(card, isSelected, isHinted) {
  const button = buttonFor(card);
  button.ariaPressed = isSelected;
  button.classList.toggle('hinted', isHinted);
  button.ariaLabel = `${describe(card)}${isHinted ? ' (hint)' : ''}`;
}

function renderProgress(size) {
  progress.hidden = over;
  setText(picked, `${selected.size} of ${size} picked`);
  pips.replaceChildren(
    ...Array.from({ length: size }, (_, i) =>
      createElement('span', { className: i < selected.size ? 'filled' : '' })
    )
  );
}

/** Leaves unchanged text alone, so that screen readers don't announce it again. */
function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

document.querySelector('#how_to_play').addEventListener('click', () => rules.showModal());
document.querySelector('#restart').addEventListener('click', startGame);
hintButton.addEventListener('click', giveHint);
dealButton.addEventListener('click', dealMore);
modes.addEventListener('change', (event) => {
  if (event.target.value === 'tutorial') {
    showTutorial();
    return;
  }
  mode = event.target.value;
  closeTutorial();
  startMode();
});
timerToggle.addEventListener('change', () => {
  paused = false;
  render();
});
pauseButton.addEventListener('click', () => {
  paused = !paused;
  render();
});
setInterval(renderTime, 250);
document.querySelector('#example').append(...explainAnswer('bridge', EXAMPLE_BRIDGE));
startGame();
