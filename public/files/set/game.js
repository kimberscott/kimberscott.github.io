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
import { onTutorialExit, openTutorial, redrawTutorial } from './tutorial.js';

const TIMEOUT_MS = 2500;

const MODE_NAMES = { trio: 'Trio', bridge: 'Bridge', quartet: 'Quartet' };

// By the number of cards that would be dealt.
const DEAL_LABELS = ['No more cards!', 'One more!', 'Two more!', 'Three more!'];

const PAUSE_ICON = 'M8 5v14M16 5v14';
const RESUME_ICON = 'M8 5v14l11-7z';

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
const rulesTitle = document.querySelector('#rules_title');
const examples = document.querySelector('#examples');
const startTutorialButton = document.querySelector('#start_tutorial');

let built;
// How many cards to start with for each goal, unless the player has chosen.
let suggestedSizes;
// What the player is looking for: a key of GOALS.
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
  if (!built.goals.includes(mode)) [mode] = built.goals;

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
  modes.replaceChildren(...built.goals.map((value) =>
    createElement('label', {},
      createElement('input', { type: 'radio', name: 'mode', value, autocomplete: 'off' }), MODE_NAMES[value])
  ));
}

/** How many cards to start with for each goal. */
function boardSizes() {
  const size = Number(sizeMenu.value);
  return size ? Object.fromEntries(built.goals.map((goal) => [goal, size])) : suggestedSizes;
}

function startGame() {
  clearTimeout(timeout);
  timeout = undefined;
  hidden = false;
  paused = false;
  inTutorial = false;
  stopwatch.reset();
  clearBoard(built.deck);
  round = createRound(built, { goal: mode, boards: boardSizes(), isGuided: guidedToggle.checked });
  render();
}

function showTutorial() {
  inTutorial = true;
  render();
  openTutorial(built, drawingOptions);
}

function closeTutorial() {
  inTutorial = false;
  render();
  howToPlayButton.focus();
}

/** Starts looking for the mode's goal, on whatever board is showing. */
function startMode() {
  // Modes can suggest different numbers of cards, so deal again if nothing has happened yet.
  if (round.isUntouched() && Math.min(boardSizes()[mode], built.cards.length) !== round.slots.length) {
    startGame();
    return;
  }
  round.setGoal(mode);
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
    round.resume();
    render();
  }, TIMEOUT_MS);
  render();
}

function render() {
  const { slots, given, selected, hint, over, note, explained, pile, found } = round;
  const blocked = timeout !== undefined || paused;

  play.hidden = inTutorial;
  tutorial.hidden = !inTutorial;
  // A deck with only one thing to look for has nothing to choose.
  modes.hidden = inTutorial || built.goals.length === 1;
  modes.querySelector(`[value=${mode}]`).checked = true;
  setText(howToPlayButton, `How to play ${mode}`);

  layOut(slots, (card) => drawPickable(built, card, drawingOptions(), choose));
  slots.forEach((card, i) => renderState(card, i, selected.has(i), Boolean(hint?.revealed.has(i))));
  board.classList.toggle('blank', hidden || paused);
  board.inert = paused;

  setText(goalText, over ? 'Game over' : `${given.length ? 'Finish the' : 'Find a'} ${mode}`);
  renderProgress();
  setText(message, paused ? 'Paused' : note);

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
        .filter((name) => name === mode || found[name] > 0)
        .map((name) => countOf(found[name], name)),
      countOf(round.hints, 'hint'),
      countOf(round.misses, 'miss', 'misses'),
    ].map((text) => createElement('span', {}, text))
  );

  modes.disabled = blocked;
  guidedToggle.disabled = blocked;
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

function renderProgress() {
  const { size } = GOALS[mode];
  progress.hidden = round.over;
  setText(picked, `${round.selected.size} of ${size} picked`);
  drawMarks(pips, round.selected.size, size);
}

/** Draws every card again, after a change to how they look. */
function redraw() {
  for (const card of round.slots) drawCard(pickButton(itemFor(card)), built, card, drawingOptions());
  render();
  if (inTutorial) redrawTutorial();
}

/** Fills in the rules for what the player is looking for, with examples from the deck. */
function renderRules() {
  setText(rulesTitle, `How to play ${mode}`);
  for (const part of rules.querySelectorAll('[data-mode]')) part.hidden = part.dataset.mode !== mode;
  const features = listWords(built.varying.map(nameOf));
  for (const list of rules.querySelectorAll('.features')) list.textContent = features;
  examples.replaceChildren(...[exampleOf(mode), nearMissOf(mode)].filter(Boolean).map((cards) =>
    createElement('div', { className: 'example' },
      ...drawExplanation(built, mode, cards, { bars: barsToggle.checked }))
  ));
  // The tutorial teaches the first thing there is to find, which the others build on.
  startTutorialButton.hidden = mode !== built.goals[0];
}

/** The cards with codes that start with these numbers and end in zeros, if the deck has them all. */
function cardsStarting(...starts) {
  const cards = starts.map((start) => built.cardFor(built.varying.map((_, i) => start[i] ?? 0)));
  return cards.some((card) => card.isMissing) ? null : cards;
}

function exampleOf(goal) {
  const simple = {
    trio: [[0], [1], [2]],
    // Two pairs that differ in one feature each.
    bridge: [[0, 0], [1, 0], [2, 1], [2, 2]],
    quartet: [[0, 0], [1, 0], [2, 1], [3, 1]],
  };
  const cards = shuffle(built.cards, seeded(5));
  return cardsStarting(...simple[goal]) ?? findAnswer(cards, goal).map((i) => cards[i]);
}

/** Cards that would be an answer but for one feature, or null for a goal that isn't about features. */
function nearMissOf(goal) {
  if (goal === 'bridge') return null;
  const [first, second, third] = [[0, 0], [0, 1], [1, 2]];
  const simple = goal === 'trio' ? [first, second, third] : [first, second, third, [2, 3]];
  return cardsStarting(...simple);
}

howToPlayButton.addEventListener('click', () => {
  renderRules();
  rules.showModal();
});
startTutorialButton.addEventListener('click', showTutorial);
onTutorialExit(closeTutorial);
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
  mode = event.target.value;
  startMode();
});
guidedToggle.addEventListener('change', () => {
  round.setGuided(guidedToggle.checked);
  render();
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
setInterval(renderTime, 250);

const { deck, choices } = fromQuery(location.search);
useDeck(deck, choices);
