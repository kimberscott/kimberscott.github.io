// Turns a deck's description (see decks/) and the player's choices into a list of cards.
//
// A deck description has:
//   id, name, blurb        what the player reads about it
//   goals                  the goals it is made for, from GOALS in rules.js
//   shape                  the width of a card divided by its height
//   attributes             see below
//   draw(card, options)    HTML for the face of a card, from card.values[attributeId]
//   say(card)              what to call each attribute aloud, by attribute id
//                          (or describe(card), for the whole card)
// and optionally:
//   tip                    advice for the start of the tutorial, which then also shows the features
//   title(card)            what to call a card aloud before its attributes
//   lookUp(values, choices)  extra details for a card, or null if there is no such card
//   startingCards          how many cards to deal, instead of working it out
//   clueOrder              attribute ids, in the order for tutorial clues
//   isDark, hasColor       whether cards are dark, and whether color matters
//   hasSound, play(card)   for cards that are heard and not seen
//   wordList(built)        words to look up while playing
//   ownWords, warnings(built)  for the page where players make their own deck
//
// An attribute has:
//   id, name
//   pool                   every value there is, each { id, label, phrase }. The optional `phrase`
//                          is for sentences, such as "a grin" for "grin".
//   start                  the ids in use at first: one id fixes the attribute
//   off                    optional: a value that leaves the attribute out
//   verbs, tell, tally     optional: how to talk about it (see explain.js)

import { DECKS } from './decks/index.js';
import { GOALS, countAnswers, toKey } from './rules.js';

export const valuesPerAttribute = (deck) => GOALS[deck.goals[0]].values;

export const valueById = ({ pool, off }, id) =>
  pool.find((value) => value.id === id) ?? (off?.id === id ? off : undefined);

/** Replaces any choice that wouldn't make a proper deck with the deck's own starting choice. */
export function cleanChoices(deck, choices) {
  const count = valuesPerAttribute(deck);
  const result = { own: deck.ownWords ? choices.own ?? '' : '' };
  for (const attribute of deck.attributes) {
    const ids = choices[attribute.id] ?? [];
    const isFixed = ids.length === 1 && valueById(attribute, ids[0]);
    const isVaried = ids.length === count && new Set(ids).size === count
      && ids.every((id) => attribute.pool.some((value) => value.id === id));
    result[attribute.id] = isFixed || isVaried ? [...ids] : [...attribute.start];
  }
  return result;
}

export function buildDeck(deck, rawChoices = {}) {
  const choices = cleanChoices(deck, rawChoices);
  const attributes = deck.attributes.map((attribute) => ({
    ...attribute,
    values: choices[attribute.id].map((id) => valueById(attribute, id)),
  }));
  const varying = attributes.filter(({ values }) => values.length > 1);
  const count = valuesPerAttribute(deck);

  function makeCard(code) {
    const values = Object.fromEntries(attributes.map(({ id, values: [only] }) => [id, only]));
    varying.forEach((attribute, i) => { values[attribute.id] = attribute.values[code[i]]; });
    const details = deck.lookUp ? deck.lookUp(values, choices) : {};
    return { code, values, ...(details ?? { isMissing: true }) };
  }

  const codes = varying.reduce(
    (list) => list.flatMap((code) => Array.from({ length: count }, (_, i) => [...code, i])),
    [[]]
  );
  const byKey = new Map(codes.map((code) => [toKey(code), makeCard(code)]));
  const all = [...byKey.values()];
  const cards = all.filter((card) => !card.isMissing);

  const goals = varying.length < 2 ? [] : deck.goals.filter((goal) => countAnswers(cards, goal) > 0);
  // The goals in each mode, in the order they take turns.
  const modes = Object.fromEntries(goals.map((goal) => [goal, [goal]]));
  if (goals.length > 1) modes.alternating = goals;

  return {
    deck,
    choices,
    attributes,
    // The attributes that aren't fixed, in the order of the positions in a card's code.
    varying,
    cards,
    missing: all.filter((card) => card.isMissing),
    goals,
    modes,
    isCustom: toQuery(deck, choices) !== toQuery(deck, cleanChoices(deck, {})),
    /** The card with a code, which has `isMissing` set if the deck has no such card. */
    cardFor: (code) => byKey.get(toKey(code)),
    describe(card) {
      if (deck.describe) return deck.describe(card);
      const said = deck.say(card);
      const title = card.isMissing ? 'no such card' : deck.title?.(card);
      return [...(title ? [title] : []), ...varying.map(({ id }) => said[id])].join(', ');
    },
  };
}

/** The part of an address that says which deck to play. */
export function toQuery(deck, choices) {
  const query = new URLSearchParams({ deck: deck.id });
  for (const { id, start } of deck.attributes) {
    if (String(choices[id]) !== String(start)) query.set(id, choices[id].join('.'));
  }
  if (choices.own) query.set('own', choices.own);
  return query.toString();
}

/** The deck and choices in an address, or the first deck if it doesn't have any. */
export function fromQuery(search) {
  const query = new URLSearchParams(search);
  const deck = DECKS.find(({ id }) => id === query.get('deck')) ?? DECKS[0];
  const choices = { own: query.get('own') ?? '' };
  for (const { id } of deck.attributes) {
    if (query.has(id)) choices[id] = query.get(id).split('.');
  }
  return { deck, choices: cleanChoices(deck, choices) };
}
