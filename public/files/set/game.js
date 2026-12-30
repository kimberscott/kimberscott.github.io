import { SHAKE_MS, clearBoard, itemFor, layOut, shake } from './board.js';
import {
  countOf, createElement, drawCard, drawExplanation, drawMarks, drawPickable, drawWordList, labelPickable,
  pickButton, setText,
} from './cards.js';
import { buildDeck, cleanChoices, fromQuery, toQuery } from './deck.js';
import { DECKS, DECK_GROUPS } from './decks/index.js';
import { listWords, nameOf } from './explain.js';
import { createRound } from './round.js';
import { GOALS, findAnswer } from './rules.js';
import { chooseBoard, seeded, shuffle } from './stats.js';
import { Stopwatch } from './stopwatch.js';
import { openTutorial, redrawTutorial } from './tutorial.js';

const TIMEOUT_MS = 2500;

const MODE_NAMES = {
  tutorial: 'Tutorial', trio: 'Trio', bridge: 'Bridge', quartet: 'Quartet', alternating: 'Alternate',
};

// By the number of cards that would be dealt.
const DEAL_LABELS = ['No more cards!', 'One more!', 'Two more!', 'Three more!'];

const PAUSE_ICON = 'M8 5v14M16 5v14';
const RESUME_ICON = 'M8 5v14l11-7z';

const play = document.querySelector('#play');
const tutorial = document.querySelector('#tutorial');
const board = document.querySelector('#board');
const modes = document.querySelector('#modes');
const goalText = document.querySelector('#goal');
const progress = document.querySelector('#progress');
const pips = document.querySelector('#pips');
const picked = document.querySelector('#picked');
const score = document.querySelector('#score');
const hintButton = document.querySelector('#hint');
const dealButton = document.querySelector('#deal_more');
const message = document.querySelector('#message');
const lastAnswer = document.querySelector('#last_answer');
const lastAnswerTitle = document.querySelector('#last_answer_title');
const lastAnswerContent = document.querySelector('#last_answer_content');
const wordList = document.querySelector('#word_list');
const wordListContent = document.querySelector('#word_list_content');
const deckMenu = document.querySelector('#deck_menu');
const makeOwnLink = document.querySelector('#make_own');
const sizeMenu = document.querySelector('#size_menu');
const barsToggle = document.querySelector('#bars_toggle');
const notesToggle = document.querySelector('#notes_toggle');
const timerToggle = document.querySelector('#timer_toggle');
const clock = document.querySelector('#clock');
const time = document.querySelector('#time');
const pauseButton = document.querySelector('#pause');
const rules = document.querySelector('#rules');

let built;
// How many cards to start with for each goal, unless the player has chosen.
let suggestedSizes;
let mode = 'trio';
// The game waits while the tutorial is open.
let inTutorial = false;
let round;
// Set after a wrong answer, while the player has to wait.
let timeout;
// Whether the timeout has got as far as hiding the cards.
let hidden;
let paused;
const stopwatch = new Stopwatch();

const drawingOptions = () => ({ bars: barsToggle.checked, notes: notesToggle.checked });

function useDeck(deck, choices) {
  const newBuilt = buildDeck(deck, choices);
  // Only a hand-written address can ask for a deck with nothing to find.
  built = newBuilt.goals.length ? newBuilt : buildDeck(deck);
  suggestedSizes = Object.fromEntries(built.goals.map((goal) => [
    goal,
    built.isCustom || !deck.startingCards ? chooseBoard(built.cards, goal, 500).size : deck.startingCards,
  ]));
  if (!built.modes[mode]) [mode] = Object.keys(built.modes);

  document.title = deck === DECKS[0] && !built.isCustom ? 'Trio game' : `${deck.name} · Trio game`;
  history.replaceState(null, '', built.isCustom || deck !== DECKS[0] ? `?${toQuery(deck, built.choices)}` : location.pathname);
  makeOwnLink.href = `custom.html?${toQuery(deck, built.choices)}`;
  barsToggle.parentElement.hidden = !deck.hasColor;
  notesToggle.parentElement.hidden = !deck.hasSound;
  wordList.hidden = !deck.wordList;
  if (deck.wordList) wordListContent.replaceChildren(drawWordList(built));

  renderDeckMenu();
  renderModes();
  sizeMenu.replaceChildren(
    new Option('Suggested', ''),
    ...[6, 9, 12, 15, 18, 21, 24, 27].filter((size) => size <= built.cards.length).map((size) => new Option(size))
  );
  renderRules();
  startGame();
}

function renderDeckMenu() {
  deckMenu.replaceChildren(
    ...Object.entries(DECK_GROUPS).map(([label, decks]) =>
      createElement('optgroup', { label }, ...decks.map(({ id, name }) => new Option(name, id)))
    )
  );
  if (built.isCustom) deckMenu.prepend(new Option(`${built.deck.name} (your own)`, 'own'));
  deckMenu.value = built.isCustom ? 'own' : built.deck.id;
}

function renderModes() {
  const names = ['tutorial', ...Object.keys(built.modes)];
  modes.replaceChildren(...names.map((value) =>
    createElement('label', {},
      createElement('input', { type: 'radio', name: 'mode', value, autocomplete: 'off' }), MODE_NAMES[value])
  ));
  modes.classList.toggle('few', names.length < 4);
}

function startGame() {
  clearTimeout(timeout);
  timeout = undefined;
  hidden = false;
  paused = false;
  inTutorial = false;
  stopwatch.reset();
  clearBoard(built.deck);
  const size = Number(sizeMenu.value);
  const boards = size ? Object.fromEntries(built.goals.map((goal) => [goal, size])) : suggestedSizes;
  round = createRound(built, { mode, boards });
  render();
}

function showTutorial() {
  inTutorial = true;
  render();
  openTutorial(built, drawingOptions, () => {
    [mode] = Object.keys(built.modes);
    startMode();
  });
}

/** Starts looking for the mode's first goal, on whatever board is showing. */
function startMode() {
  inTutorial = false;
  // Modes can suggest different numbers of cards, so deal again if nothing has happened yet.
  if (round.isUntouched() && round.startingSize(mode) !== round.slots.length) {
    startGame();
    return;
  }
  round.setMode(mode);
  render();
}

function choose(card) {
  if (timeout !== undefined || paused || round.over) return;
  if (round.toggle(round.slots.indexOf(card)) === 'miss') {
    shake(round.explained.cards);
    timeout = setTimeout(hideCards, SHAKE_MS);
  }
  render();
}

function hideCards() {
  round.clearGuess();
  hidden = true;
  timeout = setTimeout(() => {
    timeout = undefined;
    hidden = false;
    round.note = '';
    render();
  }, TIMEOUT_MS);
  render();
}

function render() {
  const { slots, selected, hint, over, note, explained, pile, found } = round;
  const blocked = timeout !== undefined || paused;
  const goal = round.goal();

  play.hidden = inTutorial;
  tutorial.hidden = !inTutorial;
  modes.querySelector(`[value=${inTutorial ? 'tutorial' : mode}]`).checked = true;

  layOut(slots, (card) => drawPickable(built, card, drawingOptions(), choose));
  slots.forEach((card, i) => renderState(card, i, selected.has(i), Boolean(hint?.revealed.has(i))));
  board.classList.toggle('blank', hidden || paused);
  board.inert = paused;

  setText(goalText, over ? 'Game over' : `Find a ${goal}`);
  renderProgress(GOALS[goal].size);
  const nextGoal = round.nextGoal();
  setText(message, paused ? 'Paused' : note || (nextGoal === goal ? '' : `Then a ${nextGoal}`));
  message.classList.toggle('quiet', !note);

  lastAnswer.hidden = !explained;
  if (explained) {
    setText(lastAnswerTitle, explained.title);
    lastAnswerContent.replaceChildren(
      ...drawExplanation(built, explained.goal, explained.cards, { bars: barsToggle.checked })
    );
  }

  score.replaceChildren(
    ...[
      ...built.goals
        .filter((name) => built.modes[mode].includes(name) || found[name] > 0)
        .map((name) => countOf(found[name], name)),
      countOf(round.hints, 'hint'),
      countOf(round.misses, 'miss', 'misses'),
    ].map((text) => createElement('span', {}, text))
  );

  modes.disabled = blocked;
  hintButton.disabled = blocked || over;
  dealButton.disabled = blocked || pile.length === 0;
  dealButton.textContent = DEAL_LABELS[Math.min(3, pile.length)];

  const timed = timerToggle.checked;
  stopwatch.running = timed && !paused && !over && !inTutorial;
  clock.hidden = !timed;
  pauseButton.disabled = timeout !== undefined || over;
  pauseButton.ariaLabel = paused ? 'Resume' : 'Pause';
  pauseButton.querySelector('path').setAttribute('d', paused ? RESUME_ICON : PAUSE_ICON);
  renderTime();
}

const renderTime = () => setText(time, String(stopwatch));

function renderState(card, index, isSelected, isHinted) {
  const item = itemFor(card);
  pickButton(item).ariaPressed = isSelected;
  pickButton(item).classList.toggle('hinted', isHinted);
  labelPickable(built, item, card, index, drawingOptions(), isHinted ? ' (hint)' : '');
}

function renderProgress(size) {
  progress.hidden = round.over;
  setText(picked, `${round.selected.size} of ${size} picked`);
  drawMarks(pips, round.selected.size, size);
}

/** Draws every card again, after a change to how they look. */
function redraw() {
  for (const card of round.slots) drawCard(pickButton(itemFor(card)), built, card, drawingOptions());
  render();
  renderRules();
  if (inTutorial) redrawTutorial();
}

/** Fills in the rules for the deck, with an example of each goal. */
function renderRules() {
  const features = listWords(built.varying.map(nameOf));
  for (const section of rules.querySelectorAll('[data-goal]')) {
    const { goal } = section.dataset;
    section.hidden = !built.goals.includes(goal);
    if (section.hidden) continue;
    const list = section.querySelector('.features');
    if (list) list.textContent = features;
    section.querySelector('.example').replaceChildren(
      ...drawExplanation(built, goal, exampleOf(goal), { bars: barsToggle.checked })
    );
  }
}

function exampleOf(goal) {
  // Two pairs that differ in one feature each, if the deck has these cards.
  const rest = built.varying.slice(2).map(() => 0);
  const simple = [[0, 0], [1, 0], [2, 1], [2, 2]].map((start) => built.cardFor([...start, ...rest]));
  if (goal === 'bridge' && !simple.some((card) => card.isMissing)) return simple;
  const cards = shuffle(built.cards, seeded(5));
  return findAnswer(cards, goal).map((i) => cards[i]);
}

document.querySelector('#how_to_play').addEventListener('click', () => rules.showModal());
document.querySelector('#restart').addEventListener('click', startGame);
hintButton.addEventListener('click', () => {
  round.giveHint();
  render();
});
dealButton.addEventListener('click', () => {
  round.dealMore();
  render();
});
modes.addEventListener('change', (event) => {
  if (event.target.value === 'tutorial') {
    showTutorial();
    return;
  }
  mode = event.target.value;
  startMode();
});
deckMenu.addEventListener('change', () => {
  if (deckMenu.value === 'own') return;
  const deck = DECKS.find(({ id }) => id === deckMenu.value);
  const wasInTutorial = inTutorial;
  useDeck(deck, cleanChoices(deck, {}));
  if (wasInTutorial) showTutorial();
});
sizeMenu.addEventListener('change', startGame);
barsToggle.addEventListener('change', redraw);
notesToggle.addEventListener('change', redraw);
timerToggle.addEventListener('change', () => {
  paused = false;
  render();
});
pauseButton.addEventListener('click', () => {
  paused = !paused;
  render();
});
window.addEventListener('resize', () => {
  if (inTutorial) redrawTutorial();
});
setInterval(renderTime, 250);

const { deck, choices } = fromQuery(location.search);
useDeck(deck, choices);
