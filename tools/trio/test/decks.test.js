import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildDeck } from '../../../public/files/set/deck.js';
import { DECKS } from '../../../public/files/set/decks/index.js';
import { seeded } from '../../../public/files/set/stats.js';
import { checkCards, checkGames, checkRules, checkTutorial } from './checks.js';

const ALL_ARMS = ['up', 'out', 'down'];
const ALL_BELLIES = ['spots', 'button', 'pocket'];
const CASES = [
  ...DECKS.map((deck) => [deck.name, deck, {}]),
  ['Monsters with 5 features', 'monsters', { arms: ALL_ARMS }],
  ['Monsters with 6 features', 'monsters', { arms: ALL_ARMS, belly: ALL_BELLIES }],
  ['Color Clash in other alphabets', 'color-clash', { language: ['uk', 'fa', 'zh'] }],
  ['Dictionary with gaps', 'dictionary', { first: ['c', 'd', 't'], last: ['t', 'r', 'n'] }],
];

for (const [name, deckOrId, choices] of CASES) {
  test(name, () => {
    const random = seeded(1);
    const deck = typeof deckOrId === 'string' ? DECKS.find(({ id }) => id === deckOrId) : deckOrId;
    const built = buildDeck(deck, choices);
    assert.ok(built.goals.length > 0);
    checkCards(built);
    checkRules(built, random);
    checkTutorial(built, random, 20);
    checkGames(built, random, built.cards.length > 300 ? 2 : 15);
  });
}

test('decks have no gaps to begin with', () => {
  for (const deck of DECKS) assert.equal(buildDeck(deck).missing.length, 0, deck.name);
});
