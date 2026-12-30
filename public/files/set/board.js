// Lays out the cards on the board, and animates cards that arrive, move or leave.
import { pickButton } from './cards.js';

const LEAVE_MS = 350;
const MOVE_MS = 300;
const DEAL_MS = 300;
const DEAL_STAGGER_MS = 40;
export const SHAKE_MS = 500;

// In rem. The room taken up by everything but the board is set in set.css; these repeat it.
const WIDE_PAGE = '(min-width: 48rem)';
const LARGEST_CARD = 8;
const SMALLEST_CARD = 3.4;
const LISTEN_HEIGHT = 2.6;

const board = document.querySelector('#board');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// Each card keeps its element while it is on the board, so that redrawing doesn't cut off its
// animation or lose keyboard focus.
let items = new Map();
// The cards as they were last laid out.
let shown = [];
let deck;

/** Forgets the cards on the board, so that the next ones are all dealt afresh. */
export function clearBoard(newDeck) {
  deck = newDeck;
  items = new Map();
  shown = [];
}

export const itemFor = (card) => items.get(card);
const buttonFor = (card) => pickButton(items.get(card));

/**
 * Lays out `count` cards in a grid, with the rows and columns that give the largest cards that fit
 * the window and a preference for full rows. `otherHeight` is the height of the rest of the page
 * on a narrow screen, in rem.
 */
export function fitGrid(grid, count, { shape, hasSound }, otherHeight = 17.7) {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const isWide = matchMedia(WIDE_PAGE).matches;
  const pageWidth = document.documentElement.clientWidth / rem;
  const width = isWide ? Math.min(pageWidth - 3, 62) - 17 : Math.min(pageWidth - 1.5, 36);
  const height = window.innerHeight / rem - (isWide ? 6.2 : otherHeight);
  const gap = Math.min(0.65, Math.max(0.3, pageWidth * 0.02));
  // Words and faces need more room than plain shapes.
  const smallest = SMALLEST_CARD * Math.max(1, shape * 1.35);

  const layouts = [];
  for (let columns = 3; columns <= 9; columns++) {
    const rows = Math.ceil(count / columns);
    const byWidth = Math.min(LARGEST_CARD, (width - (columns - 1) * gap) / columns);
    const byHeight = ((height - (rows - 1) * gap) / rows - (hasSound ? LISTEN_HEIGHT : 0)) * shape;
    // On a short window it is better to scroll than to have tiny cards.
    const size = Math.min(byWidth, Math.max(smallest, byHeight));
    layouts.push({
      columns,
      rows,
      size,
      score: size * (count % columns === 0 ? 1.15 : 1),
      scrolling: Math.max(0, size - byHeight) * rows,
      shapeError: Math.abs(columns / rows - 4 / 3),
    });
  }
  const top = Math.max(...layouts.map(({ score }) => score)) - 0.01;
  const [best] = layouts
    .filter(({ score }) => score >= top)
    .sort((a, b) => a.scrolling - b.scrolling || a.shapeError - b.shapeError);

  // With three rows, cards go down the columns, so that dealing three more adds a column and
  // leaves the others where they are. Otherwise three more cards mostly add to the last row.
  const isByColumn = best.rows === 3;
  Object.assign(grid.style, {
    gap: `${gap}rem`,
    gridAutoFlow: isByColumn ? 'column' : 'row',
    gridTemplateRows: isByColumn ? 'repeat(3, auto)' : 'none',
    gridTemplateColumns: `repeat(${best.columns}, ${best.size}rem)`,
  });
  grid.style.setProperty('--ratio', shape);
  grid.dataset.step = isByColumn ? '3 1' : `1 ${best.columns}`;
}

/** Shows `cards`, using makeItem(card) to draw each new one. */
export function layOut(cards, makeItem) {
  if (cards.length === shown.length && cards.every((card, i) => card === shown[i])) return;

  const before = new Map(shown.map((card) => [card, placeOf(items.get(card))]));
  const focusedIndex = [...board.children].findIndex((item) => item.contains(document.activeElement));

  for (const card of cards) if (!items.has(card)) items.set(card, makeItem(card));
  fitGrid(board, cards.length, deck);
  board.replaceChildren(...cards.map((card) => items.get(card)));
  if (focusedIndex >= 0 && cards.length) {
    buttonFor(cards[Math.min(focusedIndex, cards.length - 1)]).focus();
  }

  const leaving = [...before.keys()].filter((card) => !cards.includes(card));
  for (const card of leaving) {
    animateLeaving(items.get(card), before.get(card));
    items.delete(card);
  }
  animateArrivals(cards, before, leaving.length ? LEAVE_MS * 0.6 : 0);
  shown = [...cards];
}

/** Layout position, which unlike getBoundingClientRect() is not affected by animations. */
function placeOf({ offsetLeft: left, offsetTop: top, offsetWidth: width, offsetHeight: height }) {
  return { left, top, width, height };
}

function animateLeaving(item, { left, top, width, height }) {
  if (reducedMotion.matches) return;
  item.inert = true;
  pickButton(item).ariaPressed = 'true';
  pickButton(item).classList.remove('hinted');
  item.classList.add('leaving');
  item.style.setProperty('--ratio', deck.shape);
  Object.assign(item.style, {
    left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`,
  });
  board.after(item);
  item.animate(
    [{}, { offset: 0.35, opacity: 1, scale: 1.06 }, { opacity: 0, scale: 0.8, translate: '0 -2rem' }],
    { duration: LEAVE_MS, easing: 'ease-in', fill: 'forwards' }
  ).onfinish = () => item.remove();
}

function animateArrivals(cards, before, delay) {
  if (reducedMotion.matches) return;
  let dealt = 0;
  for (const card of cards) {
    const item = items.get(card);
    const from = before.get(card);
    if (!from) {
      item.animate([{ opacity: 0, translate: '0 -1.5rem', rotate: '-4deg' }, {}], {
        duration: DEAL_MS,
        delay: delay + DEAL_STAGGER_MS * dealt++,
        easing: 'ease-out',
        fill: 'backwards',
      });
      continue;
    }
    const to = placeOf(item);
    // A board that was out of sight has no positions to move from.
    if (!from.width || (from.left === to.left && from.top === to.top && from.width === to.width)) continue;
    const x = from.left + from.width / 2 - to.left - to.width / 2;
    const y = from.top + from.height / 2 - to.top - to.height / 2;
    item.animate([{ translate: `${x}px ${y}px`, scale: from.width / to.width }, {}], {
      duration: MOVE_MS,
      delay,
      easing: 'ease-in-out',
      fill: 'backwards',
    });
  }
}

export const shake = (cards) => shakeElements(cards.map(itemFor));

export function shakeElements(elements) {
  if (reducedMotion.matches) return;
  for (const element of elements) {
    element.animate(
      { translate: ['0', '-6px', '6px', '-5px', '5px', '-2px', '0'] },
      { duration: SHAKE_MS * 0.8 }
    );
  }
}

/** Lets the arrow keys move between cards, or between their listen buttons. */
export function moveWithArrows(grid) {
  grid.addEventListener('keydown', (event) => {
    const [across, down] = grid.dataset.step.split(' ').map(Number);
    const step = { ArrowLeft: -across, ArrowRight: across, ArrowUp: -down, ArrowDown: down }[event.key];
    if (!step) return;
    event.preventDefault();
    const index = [...grid.children].findIndex((item) => item.contains(event.target));
    const next = grid.children[index + step];
    if (next) (event.target.matches('.listen') ? next.querySelector('.listen') : pickButton(next)).focus();
  });
}

moveWithArrows(board);
window.addEventListener('resize', () => {
  if (shown.length) fitGrid(board, shown.length, deck);
});
