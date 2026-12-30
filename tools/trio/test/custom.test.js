// Decks of the kind that players can make.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildDeck, fromQuery, valuesPerAttribute } from '../../../public/files/set/deck.js';
import { DECKS } from '../../../public/files/set/decks/index.js';
import { draw, seeded } from '../../../public/files/set/stats.js';
import { checkCards, checkGames, checkRules, checkTutorial } from './checks.js';

for (const deck of DECKS) {
  test(`random choices for ${deck.name}`, () => {
    const random = seeded(2);
    const count = valuesPerAttribute(deck);
    for (let i = 0; i < 40; i++) {
      const choices = Object.fromEntries(deck.attributes.map(({ id, pool, off }) => {
        const isVaried = random() < 0.6;
        const from = isVaried || !off ? pool : [...pool, off];
        return [id, draw(from, isVaried ? count : 1, random).map((value) => value.id)];
      }));
      const built = buildDeck(deck, choices);
      checkCards(built);
      if (!built.goals.length) {
        assert.ok(built.varying.length < 2 || built.missing.length, 'a full deck has something to find');
        continue;
      }
      checkRules(built, random);
      checkTutorial(built, random, 3);
      checkGames(built, random, built.cards.length > 100 ? 1 : 2);
    }
  });
}

test('bad addresses fall back to what the deck starts with', () => {
  for (const search of [
    '', '?deck=nope', '?deck=monsters&eyes=9.9.9&color=', '?deck=color-clash&word=red.red.blue',
    '?deck=signals&color=blue.black', '?deck=dictionary&own=<b>,zzz&first=',
  ]) {
    const { deck, choices } = fromQuery(search);
    checkCards(buildDeck(deck, choices));
  }
});

test('added words are used, and only if they are plain words', () => {
  const dictionary = DECKS.find(({ id }) => id === 'dictionary');
  const { cards } = buildDeck(dictionary, { own: 'fizzy adj\nzzz\n<b>oo verb\nbonk v' });
  assert.equal(cards.length, 81);
  assert.ok(cards.some(({ word }) => word === 'fizzy'));
  assert.ok(cards.every(({ word }) => /^[a-z]{4,6}$/.test(word)));
});
