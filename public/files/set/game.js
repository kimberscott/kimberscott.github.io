import { SHAKE_MS, buttonFor, clearBoard, layOut, shake } from './board.js';
import { countOf, describe, drawMarks, explainAnswer, setText } from './cards.js';
import { GOALS, createDeck, findAnswer, findOpening, shuffle } from './rules.js';
import { Stopwatch } from './stopwatch.js';
import { onTutorialExit, openTutorial } from './tutorial.js';

const ROWS = 3;
const STARTING_CARDS = 12;
const CARDS_PER_DEAL = 3;
const TIMEOUT_MS = 2500;

// By the number of cards that would be dealt.
const DEAL_LABELS = ['No more cards!', 'One more!', 'Two more!', 'Three more!'];

const PAUSE_ICON = 'M8 5v14M16 5v14';
const RESUME_ICON = 'M8 5v14l11-7z';

// The examples in the rules, by the name in their `data-example`.
const EXAMPLES = {
  trio: {
    goal: 'trio',
    cards: [
      { number: 1, color: 'red', texture: 'striped', shape: 'oval' },
      { number: 2, color: 'green', texture: 'striped', shape: 'oval' },
      { number: 3, color: 'purple', texture: 'striped', shape: 'oval' },
    ],
  },
  notTrio: {
    goal: 'trio',
    cards: [
      { number: 2, color: 'red', texture: 'solid', shape: 'diamond' },
      { number: 2, color: 'red', texture: 'solid', shape: 'squiggle' },
      { number: 2, color: 'green', texture: 'solid', shape: 'oval' },
    ],
  },
  bridge: {
    goal: 'bridge',
    cards: [
      { number: 1, color: 'red', texture: 'solid', shape: 'oval' },
      { number: 2, color: 'red', texture: 'solid', shape: 'oval' },
      { number: 3, color: 'red', texture: 'striped', shape: 'oval' },
      { number: 3, color: 'red', texture: 'open', shape: 'oval' },
    ],
  },
};

const play = document.querySelector('#play');
const tutorial = document.querySelector('#tutorial');
const board = document.querySelector('#board');
const modes = document.querySelector('#modes');
const howToPlayButton = document.querySelector('#how_to_play');
const guidedToggle = document.querySelector('#guided_toggle');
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
const rulesTitle = document.querySelector('#rules_title');

// What the player is looking for: a key of GOALS.
let mode = 'trio';
// The game waits while the tutorial is open.
let inTutorial = false;
let deck;
// Cards on the board, column by column. Empty slots are null.
let slots;
// The indexes of the cards that guided mode picked, which stay selected until they are used.
let given;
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

function startGame() {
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
  render();
  openTutorial();
}

function closeTutorial() {
  inTutorial = false;
  render();
  howToPlayButton.focus();
}

/** Starts looking for the mode's goal, on whatever board is showing. */
function startMode() {
  inTutorial = false;
  explained = null;
  note = startRound();
  render();
}

/** Starts looking for the next answer. Returns a message for the player, which can be empty. */
function startRound() {
  given = guidedToggle.checked ? findOpening(slots, mode) : [];
  selected = new Set(given);
  hint = null;
  return checkBoard();
}

/** Ends the game if there is nothing left to find. Returns a message, which can be empty. */
function checkBoard() {
  over = deck.length === 0 && !findAnswer(slots, mode);
  if (over) return `Game over: no ${mode}s left!`;
  return needsOpening() ? noAnswerNote() : '';
}

/** Whether guided mode is on, but had no answer on the board to pick cards from. */
const needsOpening = () => guidedToggle.checked && given.length === 0;

const noAnswerNote = () => `There's no ${mode} on the board. Deal more cards!`;

function toggleCard(index) {
  if (given.includes(index)) return;
  if (!selected.delete(index)) selected.add(index);
  if (selected.size === GOALS[mode].size) checkAnswer();
  render();
}

function checkAnswer() {
  const chosen = [...selected];
  const cards = chosen.map((i) => slots[i]);
  explained = { title: 'Last answer', goal: mode, cards };

  if (GOALS[mode].isAnswer(cards)) {
    found[mode]++;
    replaceCards(chosen);
    note = `${mode === 'trio' ? 'Trio!' : 'Bridge!'} ${startRound()}`.trim();
  } else {
    misses++;
    note = `Timeout: that's not a ${mode}!`;
    shake(cards);
    timeout = setTimeout(hideCards, SHAKE_MS);
  }
}

function hideCards() {
  selected = new Set(given);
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
  if (hint && !hint.answer) hint = null;
  note = needsOpening() ? startRound() : checkBoard();
  render();
}

/** Reveals one more card of an answer, building on the player's selection if possible. */
function giveHint() {
  if (!hint) {
    const answer = findAnswer(slots, mode, [...selected]) ?? findAnswer(slots, mode, given);
    hint = { answer, revealed: new Set() };
    if (!answer) hints++;
  }

  const { answer, revealed } = hint;
  if (!answer) {
    note = noAnswerNote();
  } else {
    if (revealed.size < answer.length) {
      hints++;
      for (const i of answer) if (selected.has(i)) revealed.add(i);
      const next = answer.find((i) => !revealed.has(i));
      if (next !== undefined) revealed.add(next);
    }
    if (revealed.size < answer.length) {
      note = `Hint: ${revealed.size} of the ${answer.length} cards in a ${mode}.`;
    } else {
      note = `Hint: here's a whole ${mode}.`;
      explained = { title: 'Hint', goal: mode, cards: answer.map((i) => slots[i]) };
    }
  }
  render();
}

function render() {
  const blocked = timeout !== undefined || paused;

  play.hidden = inTutorial;
  tutorial.hidden = !inTutorial;
  modes.hidden = inTutorial;
  setText(howToPlayButton, `How to play ${mode}`);

  layOut(slots, ROWS, (card) => {
    if (timeout === undefined && !paused && !over) toggleCard(slots.indexOf(card));
  });
  slots.forEach((card, i) => {
    if (card) renderState(card, selected.has(i), Boolean(hint?.revealed.has(i)));
  });
  board.classList.toggle('blank', hidden || paused);
  board.inert = paused;

  setText(goalText, over ? 'Game over' : `${given.length ? 'Finish the' : 'Find a'} ${mode}`);
  renderProgress(GOALS[mode].size);
  setText(message, paused ? 'Paused' : note);

  lastAnswer.hidden = !explained;
  if (explained) {
    setText(lastAnswerTitle, explained.title);
    lastAnswerContent.replaceChildren(...explainAnswer(explained.goal, explained.cards));
  }

  for (const [name, output] of Object.entries(counts)) {
    setText(output, countOf(found[name], name));
    output.hidden = name !== mode && found[name] === 0;
  }
  setText(hintCount, countOf(hints, 'hint'));
  setText(missCount, countOf(misses, 'miss', 'misses'));

  modes.disabled = blocked;
  guidedToggle.disabled = blocked;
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
  drawMarks(pips, selected.size, size);
}

howToPlayButton.addEventListener('click', () => {
  setText(rulesTitle, `How to play ${mode}`);
  for (const part of rules.querySelectorAll('[data-mode]')) part.hidden = part.dataset.mode !== mode;
  rules.showModal();
});
document.querySelector('#start_tutorial').addEventListener('click', showTutorial);
onTutorialExit(closeTutorial);
document.querySelector('#restart').addEventListener('click', startGame);
hintButton.addEventListener('click', giveHint);
dealButton.addEventListener('click', dealMore);
modes.addEventListener('change', (event) => {
  mode = event.target.value;
  startMode();
});
guidedToggle.addEventListener('change', () => {
  note = startRound();
  render();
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
for (const element of document.querySelectorAll('[data-example]')) {
  const { goal, cards } = EXAMPLES[element.dataset.example];
  element.append(...explainAnswer(goal, cards));
}
startGame();
