import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildDeck, cleanChoices } from '../../../public/files/set/deck.js';
import colorClash from '../../../public/files/set/decks/color-clash.js';
import { PLACE_BANK, WORD_BANK, bySlot, toList } from '../../../public/files/set/decks/word-bank.js';

for (const [name, bank, parts] of [
  ['Dictionary', WORD_BANK, ['kind', 'first', 'last', 'length']],
  ['Bear, Bread, Beach', PLACE_BANK, ['kind', 'first', 'length']],
]) {
  test(`${name}: words are listed once, and each has its own place`, () => {
    const list = toList(bank);
    assert.ok(list.every(({ word }) => /^[a-z]{4,6}$/.test(word)));
    assert.equal(new Set(list.map(({ word }) => word)).size, list.length);
    assert.equal(bySlot(list, parts).size, list.length);
  });
}

test('Color Clash: every language has every color, and spells them differently', () => {
  const [words, languages] = colorClash.attributes.map(({ pool }) => pool);
  const wordsIn = Object.fromEntries(languages.map(({ id }) => {
    const table = words.map((word) =>
      colorClash.wordList({ attributes: [{ values: [word] }, { values: [{ id }] }] }).rows[0].words[0]);
    assert.ok(table.every(({ text }) => text));
    assert.equal(new Set(table.map(({ text }) => text)).size, words.length, id);
    // Words that don't use the Latin alphabet come with a romanization, and the others don't.
    for (const { text, romanized } of table) assert.equal(/^[\p{Script=Latin}]+$/u.test(text), !romanized, text);
    return [id, table.map(({ text }) => text)];
  }));
  assert.ok(Object.keys(wordsIn).length >= 9);
});

test('Color Clash: languages are tagged exactly when a spelling is shared', () => {
  for (const [language, isTagged] of [[['en', 'es', 'de'], true], [['uk', 'fa', 'zh'], false], [['en', 'es', 'ht'], false]]) {
    const built = buildDeck(colorClash, cleanChoices(colorClash, { language }));
    for (const card of built.cards) {
      assert.equal(colorClash.draw(card, { built }).includes('<small>'), isTagged, language.join());
    }
  }
});
