// Teaches a deck: what is on its cards, then a few rounds of choosing the missing card.
import { shakeElements } from './board.js';
import {
  createElement, drawKey, drawListenButton, drawMarks, drawPickable, drawStatic, labelPickable,
  pickButton, setText,
} from './cards.js';
import { explainMissing, listWords, nameOf } from './explain.js';
import { dealRound, planLessons } from './lessons.js';
import { GOALS, differences } from './rules.js';

const title = document.querySelector('#tutorial_title');
const prompt = document.querySelector('#tutorial_prompt');
const stage = document.querySelector('#tutorial_stage');
const table = document.querySelector('#tutorial_table');
const givenHeading = document.querySelector('#tutorial_given');
const missingHeading = document.querySelector('#tutorial_missing');
const feedback = document.querySelector('#tutorial_feedback');
const exitButton = document.querySelector('#tutorial_exit');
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
let getOptions;

const lesson = () => lessons[step];
const isLastStep = () => step === lessons.length - 1;
const capitalize = (text) => text[0].toUpperCase() + text.slice(1);

/** Shows the tutorial for a deck, where the player left it. `options()` says how to draw cards. */
export function openTutorial(newBuilt, options) {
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
  exitButton.focus();
}

/** Calls `onExit` when the player leaves the tutorial, partway or at the end. */
export function onTutorialExit(onExit) {
  exitButton.addEventListener('click', onExit);
  nextButton.addEventListener('click', () => {
    if (isLastStep()) {
      onExit();
      return;
    }
    startStep(step + 1);
    stage.querySelector('button.card').focus();
  });
}

/** Draws the cards again, after a change to how they look. */
export function redrawTutorial() {
  render();
}

function startStep(newStep) {
  step = newStep;
  const { kind } = lesson();
  puzzle = kind === 'round' ? dealRound(built, lesson().differences) : null;
  solved = kind === 'intro';
  tried = new Set();
  feedback.textContent = '';
  render();
}

/** What the missing card needs in one attribute, as text and elements. */
function explain(position) {
  const [reason, value, end] = explainMissing(built, position, puzzle.given);
  return [reason, createElement('strong', {}, value), end];
}

function choose(card) {
  if (solved) return;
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
  if (puzzle) renderRound();
  else renderIntro();

  nextButton.hidden = !solved;
  nextButton.textContent = isLastStep() ? 'Play' : 'Next';
  dots.ariaLabel = `Step ${step + 1} of ${lessons.length}`;
  drawMarks(dots, step + 1, lessons.length);
}

function renderIntro() {
  const { deck, varying } = built;
  title.textContent = 'Meet the cards';
  setText(prompt, `Each card has ${varying.length} features. ${deck.tip}`.trim());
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
  const isRuledOut = tried.has(card) || (solved && card !== puzzle.answer);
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
