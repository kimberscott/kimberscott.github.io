// Teaches trios: a few rounds of choosing the third card, then one guided turn on a full board.
import { shakeElements } from './board.js';
import { ATTRIBUTE_NAMES, createElement, describe, drawCard, explainThird, listWords } from './cards.js';
import { compareCards, completeTrio, createDeck, shuffle } from './rules.js';

// In how many attributes the two given cards differ, and what the table shows before an answer.
const ROUNDS = [
  { differences: 1, table: 'answers' },
  { differences: 2, table: 'answers' },
  { differences: 2, table: 'questions' },
  { differences: 3, table: 'hidden' },
  { differences: 4, table: 'hidden' },
];
const CHOICES = 4;
const GUIDED_CARDS = 12;
const GUIDED_COLUMNS = 4;
// The order in which the guided turn rules out cards.
const GUIDED_ATTRIBUTES = ['color', 'shape', 'number', 'texture'];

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
// How many attributes the guided turn has gone through.
let clues;
let play;

const isGuided = () => step === ROUNDS.length;

const isSame = (a, b) => describe(a) === describe(b);

const differences = (a, b) =>
  compareCards([a, b]).filter(({ values }) => values.size > 1).map(({ name }) => name);

/** Shows the tutorial where the player left it. `onPlay` is called when they choose to play. */
export function openTutorial(onPlay) {
  play = onPlay;
  if (!puzzle || (isGuided() && solved)) startStep(0);
  else render();
}

function startStep(newStep) {
  step = newStep;
  puzzle = isGuided() ? dealGuidedTurn() : dealRound(ROUNDS[step].differences);
  solved = false;
  tried = [];
  clues = 1;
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
function dealGuidedTurn() {
  for (;;) {
    const cards = shuffle(createDeck()).slice(0, GUIDED_CARDS);
    const given = shuffle(cards).slice(0, 2);
    const third = completeTrio(...given);
    const others = cards.filter((card) => !given.includes(card));
    const counts = [0, 1, 2, 3, 4].map(
      (clueCount) => others.filter((card) => fitsClues(card, third, clueCount)).length
    );
    if (
      differences(...given).length > 1 &&
      counts[4] === 1 &&
      counts.every((count, i) => i === 0 || count < counts[i - 1])
    ) {
      return { given, third, cards };
    }
  }
}

const fitsClues = (card, third, count) =>
  GUIDED_ATTRIBUTES.slice(0, count).every((name) => card[name] === third[name]);

function choose(card, button) {
  if (solved || puzzle.given.includes(card)) return;
  if (isSame(card, puzzle.third)) {
    solved = true;
    feedback.textContent = isGuided()
      ? "You found it! That's all there is to finding trios."
      : "That's a trio!";
  } else {
    const wrong = differences(card, puzzle.third);
    if (!tried.includes(card)) tried.push(card);
    feedback.replaceChildren(
      `The ${listWords(wrong.map((name) => ATTRIBUTE_NAMES[name]))} ${wrong.length > 1 ? "don't" : "doesn't"} fit. `,
      ...explainThird(wrong[0], ...puzzle.given)
    );
    shakeElements([button]);
  }
  render();
  if (solved) nextButton.focus();
}

function render() {
  if (isGuided()) renderGuidedTurn();
  else renderRound();

  backButton.hidden = !isGuided() || solved || clues === 1;
  dots.ariaLabel = `Step ${step + 1} of ${ROUNDS.length + 1}`;
  dots.replaceChildren(
    ...Array.from({ length: ROUNDS.length + 1 }, (_, i) =>
      createElement('span', { className: i <= step ? 'filled' : '' })
    )
  );
}

function renderRound() {
  title.textContent = 'Finish the trio';
  prompt.textContent =
    'In a trio, each feature is all the same or all different. Which card goes with these two?';

  const given = createElement('div', { className: 'lesson-row' });
  given.append(
    ...puzzle.given.map((card) => cardElement('div', card)),
    solved
      ? cardElement('div', puzzle.third)
      : createElement('div', { className: 'card unknown', textContent: '?', role: 'img', ariaLabel: 'third card' })
  );
  const choices = createElement('div', { className: 'lesson-row', role: 'group', ariaLabel: 'Choices' });
  choices.append(...puzzle.cards.map(choiceButton));
  showCards(given, choices);

  const shown = solved ? 'answers' : ROUNDS[step].table;
  table.hidden = shown === 'hidden';
  table.tBodies[0].replaceChildren(...compareCards(puzzle.given).map(({ name }) => tableRow(name, shown)));

  nextButton.hidden = !solved;
  nextButton.textContent = 'Next';
}

function renderGuidedTurn() {
  const lastClue = clues === GUIDED_ATTRIBUTES.length;
  title.textContent = 'Now on a full board';
  prompt.replaceChildren(
    ...(clues === 1 ? ['Two cards are picked. '] : []),
    ...explainThird(GUIDED_ATTRIBUTES[clues - 1], ...puzzle.given),
    ...(lastClue && !solved ? [' One card is left. Pick it!'] : [])
  );

  const board = createElement('div', { className: 'board', role: 'group', ariaLabel: 'Cards' });
  board.style.setProperty('--columns', GUIDED_COLUMNS);
  board.append(...puzzle.cards.map(choiceButton));
  showCards(board);

  table.hidden = true;
  nextButton.hidden = lastClue && !solved;
  nextButton.textContent = solved
    ? 'Play'
    : `Next: ${ATTRIBUTE_NAMES[GUIDED_ATTRIBUTES[clues]]}`;
}

/** Replaces the cards, keeping keyboard focus on the same one. */
function showCards(...rows) {
  const focused = [...stage.querySelectorAll('button')].indexOf(document.activeElement);
  stage.replaceChildren(...rows);
  if (focused >= 0) stage.querySelectorAll('button')[focused]?.focus();
}

function cardElement(tag, card) {
  const element = createElement(tag, tag === 'div' ? { role: 'img' } : {});
  drawCard(element, card);
  return element;
}

function choiceButton(card) {
  const button = cardElement('button', card);
  if (isGuided()) {
    const isPicked = puzzle.given.includes(card) || (solved && isSame(card, puzzle.third));
    button.ariaPressed = isPicked;
    if (!isPicked && !fitsClues(card, puzzle.third, clues)) ruleOut(button);
  } else if (tried.includes(card) || (solved && !isSame(card, puzzle.third))) {
    ruleOut(button);
  }
  button.addEventListener('click', () => choose(card, button));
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
  if (!isGuided()) {
    startStep(step + 1);
  } else if (solved) {
    play();
    return;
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
