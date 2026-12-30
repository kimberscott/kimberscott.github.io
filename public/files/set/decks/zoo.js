import {
  HAS, colorBars, colorValues, tallyKind, tallyWith, tellKind, toValues,
} from './shared.js';
import { LENGTHS, PLACE_BANK, STARTS, bySlot, letters, pattern, toList } from './word-bank.js';

const PARTS = ['kind', 'first', 'length'];
const slots = bySlot(toList(PLACE_BANK), PARTS);

export default {
  id: 'zoo',
  name: 'Bear, Bread, Beach',
  blurb: 'Animals, foods and places, with three first letters and three lengths.',
  tip: 'Nothing on a card says whether it is an animal, a food or a place. You have to know! Counting letters helps too.',
  goals: ['trio', 'bridge'],
  shape: 4 / 3,
  hasColor: true,
  attributes: [
    { id: 'kind', name: 'Category', tell: tellKind, tally: tallyKind, pool: toValues('animal', 'food', 'place'), start: ['animal', 'food', 'place'] },
    { id: 'first', name: 'First letter', verbs: STARTS, pool: letters('bcpst'), start: ['b', 'c', 's'] },
    { id: 'length', name: 'Length', verbs: HAS, tally: tallyWith, pool: LENGTHS, start: ['4', '5', '6'] },
    { id: 'ink', name: 'Color', pool: colorValues(['black', 'blue', 'orange', 'red', 'green', 'pink']), start: ['black'] },
  ],
  lookUp(chosen) {
    const word = slots.get(PARTS.map((part) => chosen[part].id).join(' '));
    return word ? { word } : null;
  },
  draw({ word, values: chosen }, { bars, built }) {
    const ink = built.attributes.find(({ id }) => id === 'ink');
    return `<span class="word" style="color:${chosen.ink.ink}"><b>${word ?? pattern(chosen)}</b>
      ${bars && ink.values.length > 1 ? colorBars(ink, chosen.ink) : ''}</span>`;
  },
  title: ({ word }) => word,
  say: ({ values: { kind, first, length, ink } }) => ({
    kind: kind.label, first: `starts with ${first.label}`, length: length.label, ink: ink.label,
  }),
};
