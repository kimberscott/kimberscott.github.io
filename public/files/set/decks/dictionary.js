import { HAS, tallyKind, tallyWith, tellKind, toValues } from './shared.js';
import {
  ENDS, LENGTHS, STARTS, WORD_BANK, bySlot, letters, parseOwn, pattern, toList,
} from './word-bank.js';

const PARTS = ['kind', 'first', 'last', 'length'];
const bank = toList(WORD_BANK);
const bankSlots = bySlot(bank, PARTS);
const SHORT = { noun: 'noun', verb: 'verb', adjective: 'adj.' };

// Reading the player's own words again for every card would be slow.
let lastOwn = { text: null };
function ownSlots(text) {
  if (lastOwn.text !== text) {
    lastOwn = { text, slots: bySlot(parseOwn(text).words, PARTS) };
  }
  return lastOwn.slots;
}

export default {
  id: 'dictionary',
  name: 'Dictionary',
  blurb: 'Every card is a word. Match first letters, last letters, length and part of speech.',
  tip: 'Each card says which part of speech it means, because words like “study” can be more than one.',
  goals: ['trio', 'bridge'],
  shape: 4 / 3,
  attributes: [
    { id: 'first', name: 'First letter', verbs: STARTS, pool: letters('bcdfpst'), start: ['b', 's', 'f'] },
    { id: 'last', name: 'Last letter', verbs: ENDS, pool: letters('etylrn'), start: ['e', 't', 'y'] },
    { id: 'length', name: 'Length', verbs: HAS, tally: tallyWith, pool: LENGTHS, start: ['4', '5', '6'] },
    { id: 'kind', name: 'Part of speech', tell: tellKind, tally: tallyKind, pool: toValues('noun', 'verb', 'adjective'), start: ['noun', 'verb', 'adjective'] },
  ],
  lookUp(chosen, { own }) {
    const slot = PARTS.map((part) => chosen[part].id).join(' ');
    const word = (own && ownSlots(own).get(slot)) || bankSlots.get(slot);
    return word ? { word } : null;
  },
  draw: ({ word, values: chosen }) =>
    `<span class="word"><b>${word ?? pattern(chosen)}</b><i>${SHORT[chosen.kind.id]}</i></span>`,
  title: ({ word }) => word,
  say: ({ values: { first, last, length, kind } }) => ({
    first: `starts with ${first.label}`, last: `ends with ${last.label}`, length: length.label, kind: kind.label,
  }),
  ownWords: {
    hint: 'One per line, 4 to 6 letters, with noun, verb or adjective. For example: fizzy adjective',
    parse: parseOwn,
    /** The words that fit the chosen letters. */
    used: ({ cards }, words) => words.filter(({ word }) => cards.some((card) => card.word === word)),
  },
};
