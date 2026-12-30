// Teaches trios: a few rounds of choosing the third card, then finding it on full boards.
import { shakeElements } from './board.js';
import {
  ATTRIBUTE_NAMES, createElement, drawCard, drawMarks, drawStatic, explainThird, listWords, setText,
} from './cards.js';
import { completeTrio, createDeck, differences, isTrio, shuffle } from './rules.js';

// In how many attributes the two given cards differ, and what the table shows before an answer.
const ROUNDS = [
  { differences: 1, table: 'answers' },
  { differences: 2, table: 'answers' },
  { differences: 2, table: 'questions' },
  { differences: 3, table: 'hidden' },
  { differences: 4, table: 'hidden' },
];
const CHOICES = 4;

// How many clues each full board starts with. The player can ask for the rest one at a time.
const BOARD_CLUES = [1, 0, 0];
const BOARD_CARDS = 12;
const BOARD_COLUMNS = 4;
// Each clue rules out cards by one attribute, in this order.
const CLUES = ['color', 'shape', 'number', 'texture'];

const title = document.querySelector('#tutorial_title');
const prompt = document.querySelector('#tutorial_prompt');
const stage = document.querySelector('#tutorial_stage');
const table = document.querySelector('#tutorial_table');
const feedback = document.querySelector('#tutorial_feedback');
const backButton = document.querySelector('#tutorial_back');
const nextButton = document.querySelector('#tutorial_next');
const dots = document.querySelector('#tutorial_dots');

let step = 0;
// The two given cards, the card that completes the trio, and all the cards to choose from.
let puzzle;
let solved;
// Wrong cards that the player has tried.
let tried;
// How many clues are showing on a full board.
let clues;
let play;

const STEP_COUNT = ROUNDS.length + BOARD_CLUES.length;

const isBoard = () => step >= ROUNDS.length;
const isLastStep = () => step === STEP_COUNT - 1;
const startingClues = () => (isBoard() ? BOARD_CLUES[step - ROUNDS.length] : 0);

/** Shows the tutorial where the player left it. `onPlay` is called when they choose to play. */
export function openTutorial(onPlay) {
  play = onPlay;
  if (!puzzle || (isLastStep() && solved)) startStep(0);
  else render();
}

function startStep(newStep) {
  step = newStep;
  puzzle = isBoard() ? dealBoard() : dealRound(ROUNDS[step].differences);
  solved = false;
  tried = new Set();
  clues = startingClues();
  feedback.textContent = '';
  render();
}

function dealRound(differenceCount) {
  const deck = shuffle(createDeck());
  const first = deck[0];
  const second = deck.find((card) => differences(first, card).length === differenceCount);
  const third = completeTrio(first, second);
  const others = deck.filter(
    (card) =>
      card !== first && card !== second && [1, 2].includes(differences(card, third).length)
  );
  return {
    given: [first, second],
    third,
    cards: shuffle([third, ...others.slice(0, CHOICES - 1)]),
  };
}

/** Deals boards until there is one where every clue rules out at least one more card. */
function dealBoard() {
  for (;;) {
    const cards = shuffle(createDeck()).slice(0, BOARD_CARDS);
    const given = shuffle(cards).slice(0, 2);
    const others = cards.filter((card) => !given.includes(card));
    const third = others.find((card) => isTrio([...given, card]));
    if (!third || differences(...given).length === 1) continue;

    const counts = Array.from(
      { length: CLUES.length + 1 },
      (_, clueCount) => others.filter((card) => fitsClues(card, third, clueCount)).length
    );
    if (counts.every((count, i) => i === 0 || count < counts[i - 1])) return { given, third, cards };
  }
}

const fitsClues = (card, third, count) =>
  CLUES.slice(0, count).every((name) => card[name] === third[name]);

function choose(card) {
  if (solved || puzzle.given.includes(card)) return;
  if (card === puzzle.third) {
    solved = true;
    feedback.textContent = isLastStep()
      ? "That's a trio! You're ready to play."
      : "That's a trio!";
  } else {
    const wrong = differences(card, puzzle.third);
    tried.add(card);
    feedback.replaceChildren(
      `The ${listWords(wrong.map((name) => ATTRIBUTE_NAMES[name]))} ${wrong.length > 1 ? "don't" : "doesn't"} fit. `,
      ...explainThird(wrong[0], ...puzzle.given)
    );
  }
  render();
  if (solved) nextButton.focus();
  else shakeElements([stage.querySelectorAll('button')[puzzle.cards.indexOf(card)]]);
}

function render() {
  if (isBoard()) renderBoard();
  else renderRound();

  const nextClue = isBoard() ? CLUES[clues] : undefined;
  nextButton.hidden = !solved && !nextClue;
  if (solved) nextButton.textContent = isLastStep() ? 'Play' : 'Next';
  else if (nextClue) nextButton.textContent = `Clue: ${ATTRIBUTE_NAMES[nextClue]}`;
  backButton.hidden = solved || clues === startingClues();
  dots.ariaLabel = `Step ${step + 1} of ${STEP_COUNT}`;
  drawMarks(dots, step + 1, STEP_COUNT);
  dots.children[ROUNDS.length].classList.add('new-part');
}

function renderRound() {
  title.textContent = 'Finish the trio';
  setText(
    prompt,
    'In a trio, each feature is all the same or all different. Which card goes with these two?'
  );

  const given = createElement('div', { className: 'lesson-row' });
  given.append(
    ...puzzle.given.map(drawStatic),
    solved
      ? drawStatic(puzzle.third)
      : createElement('div', { className: 'card unknown', textContent: '?', role: 'img', ariaLabel: 'third card' })
  );
  const choices = createElement('div', { className: 'lesson-row', role: 'group', ariaLabel: 'Choices' });
  choices.append(...puzzle.cards.map(choiceButton));
  showCards(given, choices);

  const shown = solved ? 'answers' : ROUNDS[step].table;
  table.hidden = shown === 'hidden';
  table.tBodies[0].replaceChildren(...Object.keys(ATTRIBUTE_NAMES).map((name) => tableRow(name, shown)));
}

function renderBoard() {
  const lastClue = clues === CLUES.length;
  title.textContent = 'On a full board';
  if (clues === 0) {
    setText(prompt, 'Two cards are picked. Find the third one yourself, or ask for a clue.');
  } else {
    setText(
      prompt,
      ...(clues === startingClues() ? ['Two cards are picked. '] : []),
      ...explainThird(CLUES[clues - 1], ...puzzle.given),
      ...(lastClue && !solved ? [' One card is left. Pick it!'] : [])
    );
  }

  const board = createElement('div', { className: 'board', role: 'group', ariaLabel: 'Cards' });
  board.style.setProperty('--columns', BOARD_COLUMNS);
  board.append(...puzzle.cards.map(choiceButton));
  showCards(board);

  table.hidden = true;
}

/** Replaces the cards, keeping keyboard focus on the same one. */
function showCards(...rows) {
  const focused = [...stage.querySelectorAll('button')].indexOf(document.activeElement);
  stage.replaceChildren(...rows);
  if (focused >= 0) stage.querySelectorAll('button')[focused]?.focus();
}

function choiceButton(card) {
  const button = createElement('button', {});
  drawCard(button, card);
  const isAnswer = card === puzzle.third;
  const isPicked = puzzle.given.includes(card) || (isBoard() && solved && isAnswer);
  if (isBoard()) button.ariaPressed = isPicked;
  const isRuledOut =
    tried.has(card) || (solved && !isAnswer) || !fitsClues(card, puzzle.third, clues);
  if (isRuledOut && !isPicked) ruleOut(button);
  button.addEventListener('click', () => choose(card));
  return button;
}

function ruleOut(button) {
  button.classList.add('ruled-out');
  button.ariaLabel += ' (ruled out)';
}

function tableRow(name, shown) {
  const row = createElement('tr', {});
  row.append(
    createElement('th', { scope: 'row', textContent: ATTRIBUTE_NAMES[name] }),
    createElement('td', { textContent: puzzle.given.map((card) => card[name]).join(', ') }),
    createElement('td', { textContent: shown === 'answers' ? puzzle.third[name] : '?' })
  );
  return row;
}

nextButton.addEventListener('click', () => {
  if (solved && isLastStep()) {
    play();
    return;
  }
  if (solved) {
    startStep(step + 1);
  } else {
    clues++;
    feedback.textContent = '';
    render();
  }
  if (nextButton.hidden) stage.querySelector('button:not(.ruled-out, [aria-pressed="true"])').focus();
});

backButton.addEventListener('click', () => {
  clues--;
  feedback.textContent = '';
  render();
  if (backButton.hidden) nextButton.focus();
});
