import { HAS, colorBars, countValues, tallyWith, toValues } from './shared.js';

const TURNS = { up: 0, right: 90, down: 180, left: 270 };
const COLORS = [
  { id: 'black', label: 'black', ink: '#26262e', arrow: '#fff' },
  { id: 'blue', label: 'blue', ink: '#2577cf', arrow: '#fff' },
  { id: 'orange', label: 'orange', ink: '#f2972e', arrow: '#1c1c22' },
  { id: 'cream', label: 'cream', ink: '#fbefb4', arrow: '#1c1c22' },
];

export default {
  id: 'signals',
  name: 'Signals',
  blurb: 'Four directions, four colors, four numbers of dots, and groups of four.',
  tip: 'This deck has its own rule. A quartet is four cards where each feature is all the same, all different, or two of one and two of another.',
  goals: ['quartet'],
  shape: 1,
  hasColor: true,
  attributes: [
    { id: 'arrow', name: 'Arrow', verbs: ['points', 'point', 'point'], pool: toValues(...Object.keys(TURNS)), start: Object.keys(TURNS) },
    { id: 'color', name: 'Color', pool: COLORS, start: COLORS.map(({ id }) => id) },
    { id: 'dots', name: 'Dots', verbs: HAS, tally: tallyWith, pool: countValues([1, 2, 3, 4], 'dot'), start: ['1', '2', '3', '4'] },
  ],
  draw({ values: { arrow, color, dots } }, { bars, built }) {
    const count = Number(dots.id);
    const left = 62 - count * 12;
    const circles = Array.from({ length: count }, (_, i) =>
      `<circle cx="${left + i * 24}" cy="88" r="7"/>`).join('');
    return `<svg class="signal" viewBox="0 0 100 100" style="--ink:${color.ink};--arrow:${color.arrow}">
      <rect x="16" y="3" width="68" height="68" rx="12" class="plate"/>
      <path d="M50 12L73 38H59V61H41V38H27Z" transform="rotate(${TURNS[arrow.id]} 50 37)" class="arrow"/>
      ${circles}</svg>${bars && built.attributes[1].values.length > 1 ? colorBars(built.attributes[1], color) : ''}`;
  },
  say: ({ values: { arrow, color, dots } }) => ({
    arrow: `arrow ${arrow.label}`, color: color.label, dots: dots.label,
  }),
};
