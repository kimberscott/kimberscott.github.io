import { HAS, colorBars, toValues } from './shared.js';

const PATHS = {
  oval: 'M13 0H41A13 13 0 0 1 41 26H13A13 13 0 0 1 13 0Z',
  diamond: 'M0 13L27 0L54 13L27 26Z',
  squiggle:
    'M6 3.4C16 -8.1 38 14.9 48 3.4C53 -2.4 58 11.1 48 22.6C38 34.1 16 11.1 6 22.6C1 28.4 -4 14.9 6 3.4Z',
};
const all = (values) => values.map(({ id }) => id);
const numbers = toValues('1', '2', '3');
const colors = toValues('red', 'green', 'purple');
const textures = toValues('solid', 'striped', 'open');
const shapes = Object.keys(PATHS).map((id) => ({ id, label: id, phrase: `${id}s` }));

export default {
  id: 'shapes',
  name: 'Shapes',
  blurb: 'One, two or three shapes, in three colors and three shadings.',
  goals: ['trio', 'bridge'],
  shape: 2 / 3,
  hasColor: true,
  startingCards: 12,
  attributes: [
    { id: 'number', name: 'Number', pool: numbers, start: all(numbers), verbs: HAS, tally: ({ label }) => `with ${label}` },
    { id: 'color', name: 'Color', pool: colors, start: all(colors) },
    { id: 'texture', name: 'Shading', pool: textures, start: all(textures) },
    { id: 'shape', name: 'Shape', pool: shapes, start: all(shapes), verbs: ['shows', 'show', 'show'], tally: ({ label }, count) => (count === 1 ? label : `${label}s`) },
  ],
  clueOrder: ['color', 'shape', 'number', 'texture'],
  draw({ values: { number, color, texture, shape } }, { bars, built }) {
    const drawing = `<svg viewBox="-1 -1 56 28"><path d="${PATHS[shape.id]}"/></svg>`;
    return `<span class="shapes ${color.id} ${texture.id}">${drawing.repeat(Number(number.id))}</span>
      ${bars ? colorBars(built.attributes[1], color) : ''}`;
  },
  describe: ({ values: { number, color, texture, shape } }) =>
    `${number.id} ${texture.id} ${color.id} ${shape.id}${number.id === '1' ? '' : 's'}`,
};
