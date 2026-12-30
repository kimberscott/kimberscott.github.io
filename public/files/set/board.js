// Lays out the cards on the board, and animates cards that arrive, move or leave.
import { createElement, drawCard } from './cards.js';

const LEAVE_MS = 350;
const MOVE_MS = 300;
const DEAL_MS = 300;
const DEAL_STAGGER_MS = 40;
export const SHAKE_MS = 500;

const board = document.querySelector('#board');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// Each card keeps its button while it is on the board, so that redrawing doesn't cut off its
// animation or lose keyboard focus.
let buttons = new Map();
// The slots as they were last laid out.
let shown = [];

/** Forgets the cards on the board, so that the next ones are all dealt afresh. */
export function clearBoard() {
  buttons = new Map();
  shown = [];
}

export const buttonFor = (card) => buttons.get(card);

/** Shows `slots`, in columns of `rows` cards. Empty slots are null. */
export function layOut(slots, rows, onClick) {
  if (slots.length === shown.length && slots.every((card, i) => card === shown[i])) return;

  const before = new Map(shown.filter(Boolean).map((card) => [card, placeOf(buttons.get(card))]));
  const focusedIndex = [...board.children].indexOf(document.activeElement);

  for (const card of slots) {
    if (!card || buttons.has(card)) continue;
    const button = createElement('button', {});
    drawCard(button, card);
    button.addEventListener('click', () => onClick(card));
    buttons.set(card, button);
  }
  board.style.setProperty('--columns', slots.length / rows);
  board.replaceChildren(
    ...slots.map((card) => (card ? buttons.get(card) : createElement('div', { className: 'empty' })))
  );
  if (focusedIndex >= 0) {
    const sameSlot = board.children[focusedIndex];
    (sameSlot?.matches('button') ? sameSlot : board.querySelector('button'))?.focus();
  }

  const leaving = [...before.keys()].filter((card) => !slots.includes(card));
  for (const card of leaving) {
    animateLeaving(buttons.get(card), before.get(card));
    buttons.delete(card);
  }
  animateArrivals(slots.filter(Boolean), before, leaving.length ? LEAVE_MS * 0.6 : 0);
  shown = [...slots];
}

/** Layout position, which unlike getBoundingClientRect() is not affected by animations. */
function placeOf({ offsetLeft: left, offsetTop: top, offsetWidth: width, offsetHeight: height }) {
  return { left, top, width, height };
}

function animateLeaving(button, { left, top, width, height }) {
  if (reducedMotion.matches) return;
  button.inert = true;
  button.ariaPressed = 'true';
  button.classList.remove('hinted');
  button.classList.add('leaving');
  Object.assign(button.style, {
    left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`,
  });
  board.after(button);
  button.animate(
    [{}, { offset: 0.35, opacity: 1, scale: 1.06 }, { opacity: 0, scale: 0.8, translate: '0 -2rem' }],
    { duration: LEAVE_MS, easing: 'ease-in', fill: 'forwards' }
  ).onfinish = () => button.remove();
}

function animateArrivals(cards, before, delay) {
  if (reducedMotion.matches) return;
  let dealt = 0;
  for (const card of cards) {
    const button = buttons.get(card);
    const from = before.get(card);
    if (!from) {
      button.animate([{ opacity: 0, translate: '0 -1.5rem', rotate: '-4deg' }, {}], {
        duration: DEAL_MS,
        delay: delay + DEAL_STAGGER_MS * dealt++,
        easing: 'ease-out',
        fill: 'backwards',
      });
      continue;
    }
    const to = placeOf(button);
    if (from.left === to.left && from.top === to.top && from.width === to.width) continue;
    const x = from.left + from.width / 2 - to.left - to.width / 2;
    const y = from.top + from.height / 2 - to.top - to.height / 2;
    button.animate([{ translate: `${x}px ${y}px`, scale: from.width / to.width }, {}], {
      duration: MOVE_MS,
      delay,
      easing: 'ease-in-out',
      fill: 'backwards',
    });
  }
}

export const shake = (cards) => shakeElements(cards.map(buttonFor));

export function shakeElements(elements) {
  if (reducedMotion.matches) return;
  for (const element of elements) {
    element.animate(
      { translate: ['0', '-6px', '6px', '-5px', '5px', '-2px', '0'] },
      { duration: SHAKE_MS * 0.8 }
    );
  }
}
