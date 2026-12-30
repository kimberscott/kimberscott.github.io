// Teaches a deck: what is on its cards, a few rounds of choosing the missing card, then finding it
// on full boards.
import { fitGrid, moveWithArrows, shakeElements } from './board.js';
import {
  createElement, drawKey, drawListenButton, drawMarks, drawPickable, drawStatic, labelPickable,
  pickButton, setText,
} from './cards.js';
import { explainMissing, listWords, nameOf } from './explain.js';
import { dealBoard, dealRound, fitsClues, planLessons } from './lessons.js';
import { GOALS, differences } from './rules.js';

const title = document.querySelector('#tutorial_title');
const prompt = document.querySelector('#tutorial_prompt');
const stage = document.querySelector('#tutorial_stage');
const table = document.querySelector('#tutorial_table');
const givenHeading = document.querySelector('#tutorial_given');
const missingHeading = document.querySelector('#tutorial_missing');
const feedback = document.querySelector('#tutorial_feedback');
const backButton = document.querySelector('#tutorial_back');
const nextButton = document.querySelector('#tutorial_next');
const dots = document.querySelector('#tutorial_dots');

let built;
let lessons;
// What to call the thing being completed, and the card that completes it.
let goal;
let ordinal;
let step = 0;
// From lessons.js, or null for a step without one.
let puzzle;
let solved;
// Wrong cards that the player has tried.
let tried;
// How many clues are showing on a full board.
let clues;
let play;
let getOptions;

const lesson = () => lessons[step];
const isBoard = () => lesson().kind === 'board';
const isLastStep = () => step === lessons.length - 1;
const startingClues = () => (isBoard() ? Math.min(lesson().clues, puzzle.clues.length) : 0);
const shownClues = () => puzzle.clues.slice(0, clues);
const capitalize = (text) => text[0].toUpperCase() + text.slice(1);

/**
 * Shows the tutorial for a deck, where the player left it. `options()` says how to draw cards, and
 * `onPlay` is called when the player chooses to play.
 */
export function openTutorial(newBuilt, options, onPlay) {
  play = onPlay;
  getOptions = options;
  if (newBuilt !== built) {
    built = newBuilt;
    lessons = planLessons(built);
    [goal] = built.goals;
    ordinal = GOALS[goal].size === 3 ? 'third' : 'fourth';
    startStep(0);
  } else if (isLastStep() && solved) {
    startStep(0);
  } else {
    render();
  }
}

/** Draws the cards again, after a change to how they look or to the size of the window. */
export function redrawTutorial() {
  render();
}

function startStep(newStep) {
  step = newStep;
  const { kind } = lesson();
  puzzle = null;
  if (kind === 'round') puzzle = dealRound(built, lesson().differences);
  if (isBoard()) puzzle = dealBoard(built);
  solved = kind === 'intro';
  tried = new Set();
  clues = puzzle ? startingClues() : 0;
  feedback.textContent = '';
  render();
}

/** What the missing card needs in one attribute, as text and elements. */
function explain(position) {
  const [reason, value, end] = explainMissing(built, position, puzzle.given);
  return [reason, createElement('strong', {}, value), end];
}

function choose(card) {
  if (solved || puzzle.given.includes(card)) return;
  if (card === puzzle.answer) {
    solved = true;
    feedback.textContent = `That's a ${goal}!${isLastStep() ? " You're ready to play." : ''}`;
  } else {
    const wrong = differences([card, puzzle.answer]);
    tried.add(card);
    feedback.replaceChildren(
      `The ${listWords(wrong.map((i) => nameOf(built.varying[i])))} ${wrong.length > 1 ? "don't" : "doesn't"} fit. `,
      ...explain(wrong[0])
    );
  }
  render();
  if (solved) nextButton.focus();
  else shakeElements([stage.querySelectorAll('button.card')[puzzle.cards.indexOf(card)]]);
}

function render() {
  if (isBoard()) renderBoard();
  else if (puzzle) renderRound();
  else renderIntro();

  const nextClue = isBoard() ? puzzle.clues[clues] : undefined;
  nextButton.hidden = !solved && nextClue === undefined;
  if (solved) nextButton.textContent = isLastStep() ? 'Play' : 'Next';
  else if (nextClue !== undefined) nextButton.textContent = `Clue: ${nameOf(built.varying[nextClue])}`;
  backButton.hidden = solved || clues === startingClues();
  dots.ariaLabel = `Step ${step + 1} of ${lessons.length}`;
  drawMarks(dots, step + 1, lessons.length);
  dots.children[lessons.findIndex(({ kind }) => kind === 'board')].classList.add('new-part');
}

function renderIntro() {
  const { deck, varying } = built;
  title.textContent = 'Meet the cards';
  setText(prompt, `Each card has ${varying.length} features. ${deck.tip}`);
  showCards(drawKey(built, { bars: getOptions().bars }));
  table.hidden = true;
}

function renderRound() {
  title.textContent = `Finish the ${goal}`;
  const isPair = puzzle.given.length === 2;
  setText(
    prompt,
    isPair
      ? 'In a trio, each feature is all the same or all different. Which card goes with these two?'
      : 'In a quartet, each feature is all the same, all different, or two and two. Which card goes with these three?'
  );

  const given = createElement('div', { className: 'lesson-row' },
    ...puzzle.given.map(shownCard),
    solved
      ? shownCard(puzzle.answer)
      : createElement('div', { className: 'card unknown', role: 'img', ariaLabel: `${ordinal} card` }, '?'));
  const choices = createElement('div', { className: 'lesson-row', role: 'group', ariaLabel: 'Choices' },
    ...puzzle.cards.map((card, i) => choice(card, i, { bars: getOptions().bars, notes: true })));
  for (const row of [given, choices]) row.style.setProperty('--ratio', built.deck.shape);
  showCards(given, choices);

  const shown = solved ? 'answers' : lesson().table;
  table.hidden = shown === 'hidden';
  givenHeading.textContent = isPair ? 'These two' : 'These three';
  missingHeading.textContent = capitalize(ordinal);
  table.tBodies[0].replaceChildren(...built.varying.map((attribute, i) => tableRow(attribute, i, shown)));
}

function renderBoard() {
  const count = puzzle.given.length === 2 ? 'Two' : 'Three';
  const isLastClue = clues === puzzle.clues.length;
  title.textContent = 'On a full board';
  if (clues === 0) {
    setText(prompt, `${count} cards are picked. Find the ${ordinal} one yourself, or ask for a clue.`);
  } else {
    setText(
      prompt,
      ...(clues === startingClues() ? [`${count} cards are picked. `] : []),
      ...explain(puzzle.clues[clues - 1]),
      ...(isLastClue && !solved ? [' One card is left. Pick it!'] : [])
    );
  }

  const options = getOptions();
  const board = createElement('div', { className: 'board', role: 'group', ariaLabel: 'Cards' },
    ...puzzle.cards.map((card, i) => choice(card, i, { ...options, notes: options.notes || solved })));
  fitGrid(board, puzzle.cards.length, built.deck, 20.5);
  moveWithArrows(board);
  showCards(board);

  table.hidden = true;
}

/** A card that can't be picked, but can be heard if its deck has sound. */
function shownCard(card) {
  const picture = drawStatic(built, card, { bars: getOptions().bars });
  return built.deck.hasSound ? createElement('div', {}, picture, drawListenButton(built, card)) : picture;
}

/** Replaces the cards, keeping keyboard focus on the same button. */
function showCards(...rows) {
  const focused = [...stage.querySelectorAll('button')].indexOf(document.activeElement);
  stage.replaceChildren(...rows);
  if (focused >= 0) stage.querySelectorAll('button')[focused]?.focus();
}

function choice(card, index, options) {
  const item = drawPickable(built, card, options, choose);
  const button = pickButton(item);
  const isAnswer = card === puzzle.answer;
  const isPicked = puzzle.given.includes(card) || (isBoard() && solved && isAnswer);
  if (isBoard()) button.ariaPressed = isPicked;
  const isRuledOut = !isPicked
    && (tried.has(card) || (solved && !isAnswer) || !fitsClues(card, puzzle.answer, shownClues()));
  button.classList.toggle('ruled-out', isRuledOut);
  labelPickable(built, item, card, index, options, isRuledOut ? ' (ruled out)' : '');
  return item;
}

function tableRow({ name, values }, position, shown) {
  return createElement('tr', {},
    createElement('th', { scope: 'row' }, name),
    createElement('td', {}, puzzle.given.map((card) => values[card.code[position]].label).join(', ')),
    createElement('td', {}, shown === 'answers' ? values[puzzle.answer.code[position]].label : '?'));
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
  if (nextButton.hidden) stage.querySelector('button.card:not(.ruled-out, [aria-pressed="true"])').focus();
});

backButton.addEventListener('click', () => {
  clues--;
  feedback.textContent = '';
  render();
  if (backButton.hidden) nextButton.focus();
});
