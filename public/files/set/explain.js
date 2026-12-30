// Says why cards are or aren't an answer, and what a missing card needs.
//
// An attribute can say how to talk about it:
//   verbs                 for one card, for several, and after "must". Usually ['is', 'are', 'be'].
//   tell(value, form)     instead of verbs, returns [verb, value]. The form is one, all or must.
//   tally(value, count)   how to count cards with a value, as in "two ovals" or "two with 3 eyes"
import { GOALS, missingCode, pairUp } from './rules.js';

const NUMBERS = ['no', 'one', 'two', 'three', 'four'];

/** Joins words as in "color", "color and shape" or "number, color and shape". */
export const listWords = (words) => words.join(', ').replace(/, ([^,]*)$/, ' and $1');

const capitalize = (text) => text[0].toUpperCase() + text.slice(1);

export const nameOf = (attribute) => attribute.name.toLowerCase();

/** How many cards have each value of an attribute, most common first: [[value, count], ...]. */
function countValues({ values }, position, cards) {
  const counts = new Map();
  for (const card of cards) {
    const value = values[card.code[position]];
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts].sort(([, a], [, b]) => b - a);
}

/** For example, "Color: two red, one green." */
function describeMismatch({ name, tally = ({ label }) => label }, counts) {
  return `${name}: ${counts.map(([value, count]) => `${NUMBERS[count]} ${tally(value, count)}`).join(', ')}.`;
}

/**
 * An explanation as { text, rows }. Each row has some `cards` and, for a bridge, the card they
 * need: one row of all four if both pairs need the same card, or else a row for each pair.
 */
export function explainAnswer(built, goal, cards) {
  return goal === 'bridge' ? explainBridge(built, cards) : explainGroup(built, goal, cards);
}

function explainGroup(built, goal, cards) {
  const named = { Same: [], Different: [], 'Two and two:': [] };
  const mismatches = [];
  built.varying.forEach((attribute, i) => {
    const counts = countValues(attribute, i, cards);
    if (!GOALS[goal].isAnswer(cards.map(({ code }) => ({ code: [code[i]] })))) {
      mismatches.push(describeMismatch(attribute, counts));
    } else if (counts.length === 1) {
      named.Same.push(nameOf(attribute));
    } else {
      named[counts.length === cards.length ? 'Different' : 'Two and two:'].push(nameOf(attribute));
    }
  });
  const text = mismatches.length
    ? [`Not a ${goal}.`, ...mismatches]
    : [
        `A ${goal}.`,
        ...Object.entries(named)
          .filter(([, names]) => names.length)
          .map(([kind, names]) => `${kind} ${listWords(names)}.`),
      ];
  return { text: text.join(' '), rows: [{ cards }] };
}

function explainBridge(built, cards) {
  const { pairs: [pair, otherPair], missing, mismatches } = pairUp(cards);
  const [needed, otherNeeded] = missing.map(built.cardFor);
  if (mismatches.length === 0) {
    return {
      text: `Both pairs need the same third card${needed.isMissing ? ', though this deck has no word for it' : ''}.`,
      rows: [{ cards: [...pair, ...otherPair], needed }],
    };
  }
  const names = mismatches.map((i) => nameOf(built.varying[i]));
  return {
    text: `Not a bridge. Even in the closest pairing, the pairs need third cards with different ${listWords(names)}.`,
    rows: [{ cards: pair, needed }, { cards: otherPair, needed: otherNeeded }],
  };
}

/**
 * Says what the missing card of a trio or quartet needs in one attribute, as [reason, value, end].
 * For example, "One is red and one is green, so the third must be ", "purple" and ".".
 */
export function explainMissing(built, position, cards) {
  const attribute = built.varying[position];
  const { verbs: [one, all, must] = ['is', 'are', 'be'] } = attribute;
  const tell = attribute.tell
    ?? ((value, form) => [{ one, all, must }[form], value.phrase ?? value.label]);
  const say = (value, form) => tell(value, form).filter(Boolean).join(' ');

  const counts = countValues(attribute, position, cards);
  const reason = counts.map(([value, count]) => {
    if (count === 1) return `one ${say(value, 'one')}`;
    const howMany = count < cards.length ? NUMBERS[count] : count === 2 ? 'both' : 'all three';
    return `${howMany} ${say(value, 'all')}`;
  });
  const [verb, value] = tell(attribute.values[missingCode(cards)[position]], 'must');
  const isPaired = cards.length === 3 && counts.length === 2;
  return [
    `${capitalize(listWords(reason))}, so the ${cards.length === 2 ? 'third' : 'fourth'} must ${verb}${verb && ' '}`,
    value,
    counts.length === 1 ? ' too.' : isPaired ? ', to make two and two.' : '.',
  ];
}
