// Teaches trios, in a few rounds of choosing the third card.
import { shakeElements } from './board.js';
import {
  ATTRIBUTE_NAMES, createElement, drawCard, drawMarks, drawStatic, explainThird, listWords,
} from './cards.js';
import { completeTrio, createDeck, differences, shuffle } from './rules.js';

// In how many attributes the two given cards differ, and what the table shows before an answer.
const ROUNDS = [
  { differences: 1, table: 'answers' },
  { differences: 2, table: 'answers' },
  { differences: 2, table: 'questions' },
  { differences: 3, table: 'hidden' },
  { differences: 4, table: 'hidden' },
];
const CHOICES = 4;

const stage = document.querySelector('#tutorial_stage');
const table = document.querySelector('#tutorial_table');
const feedback = document.querySelector('#tutorial_feedback');
const exitButton = document.querySelector('#tutorial_exit');
const nextButton = document.querySelector('#tutorial_next');
const dots = document.querySelector('#tutorial_dots');

let step = 0;
// The two given cards, the card that completes the trio, and all the cards to choose from.
let puzzle;
let solved;
// Wrong cards that the player has tried.
let tried;

const isLastStep = () => step === ROUNDS.length - 1;

/** Shows the tutorial where the player left it. */
export function openTutorial() {
  if (!puzzle || (isLastStep() && solved)) startStep(0);
  exitButton.focus();
}

/** Calls `onExit` when the player leaves the tutorial, partway or at the end. */
export function onTutorialExit(onExit) {
  exitButton.addEventListener('click', onExit);
  nextButton.addEventListener('click', () => {
    if (isLastStep()) onExit();
    else {
      startStep(step + 1);
      stage.querySelector('button').focus();
    }
  });
}

function startStep(newStep) {
  step = newStep;
  puzzle = dealRound(ROUNDS[step].differences);
  solved = false;
  tried = new Set();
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

function choose(card) {
  if (solved) return;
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

  nextButton.hidden = !solved;
  nextButton.textContent = isLastStep() ? 'Play' : 'Next';
  dots.ariaLabel = `Step ${step + 1} of ${ROUNDS.length}`;
  drawMarks(dots, step + 1, ROUNDS.length);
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
  if (tried.has(card) || (solved && card !== puzzle.third)) ruleOut(button);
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
