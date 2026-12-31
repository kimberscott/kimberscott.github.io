// Values and drawing helpers that several decks use.

// Each color has an ink for pale cards and one for dark cards.
const INKS = {
  red: ['#d3222a', '#ff5247'],
  orange: ['#e27100', '#ffa21f'],
  yellow: ['#f2c500', '#ffee4a'],
  green: ['#168a45', '#4fd672'],
  blue: ['#1a7fd4', '#62b0ff'],
  pink: ['#e0569b', '#ff9bd2'],
  black: ['#1c1c22', '#1c1c22'],
  white: ['#ffffff', '#ffffff'],
};

export const colorValues = (ids, isDark) =>
  ids.map((id) => ({ id, label: id, ink: INKS[id][isDark ? 1 : 0] }));

/** One, two or more bars, so that colors can be told apart without seeing color. */
export function colorBars({ values }, value) {
  const count = values.indexOf(value) + 1;
  return `<span class="bars">${'<i></i>'.repeat(count)}</span>`;
}

export const toValues = (...labels) => labels.map((label) => ({ id: label, label }));

/** Values counted as in "1 eye" and "2 eyes". */
export const countValues = (counts, one, many = `${one}s`) =>
  counts.map((count) => ({ id: String(count), label: `${count} ${count === 1 ? one : many}` }));

/** Values with a longer way to say each, from an object such as { grin: 'a grin' }. */
export const phraseValues = (phrases) =>
  Object.entries(phrases).map(([id, phrase]) => ({ id, label: id, phrase }));

export const NONE = { id: 'none', label: 'none' };

// For an attribute's `verbs`: how to say what one card has, what several have, and what one must.
export const HAS = ['has', 'have', 'have'];

/** For an attribute's `tally`, to count cards as in "two with 3 eyes". */
export const tallyWith = ({ label, phrase = label }) => `with ${phrase}`;

const plural = (word) => (/[sz]$/.test(word) ? `${word}es` : `${word}s`);

/** For an attribute whose values are kinds of thing: "is a noun", "are nouns", "be a noun". */
export const tellKind = ({ label }, form) => [
  { one: 'is', all: 'are', must: 'be' }[form],
  form === 'all' ? plural(label) : `${/^[aeiou]/.test(label) ? 'an' : 'a'} ${label}`,
];
export const tallyKind = ({ label }, count) => (count === 1 ? label : plural(label));
