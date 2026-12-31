import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { namesFor, sentenceProblems, wordProblems } from '../../../public/files/reading-practice/rules.js';
import { DEFAULT_NAME, SENTENCES } from '../../../public/files/reading-practice/sentences.js';
import { EXCEPTIONS, KNOWN_AT_START, SOUNDS, soundKey, UNTAUGHT_VOWELS } from '../../../public/files/reading-practice/sounds.js';
import { WORDS } from '../../../public/files/reading-practice/words.js';
import { makeReview, stages } from '../review.js';

const upTo = (count) => new Set(SOUNDS.slice(0, count).map(soundKey));
const standardExceptions = new Set(Object.keys(EXCEPTIONS).filter((word) => EXCEPTIONS[word].on));
const can = (changes = {}) => ({
  known: upTo(KNOWN_AT_START),
  exceptions: standardExceptions,
  names: [],
  skip: [],
  blendStart: false,
  blendEnd: false,
  quick: 'yes',
  commas: true,
  questions: true,
  length: 99,
  ...changes,
});
const wordFits = (word, child = can(), units = WORDS[word], sounds = SOUNDS) =>
  wordProblems(word, units, child, sounds).length === 0;
const fits = (text, child = can(), words = WORDS, sounds = SOUNDS) =>
  sentenceProblems(text, child, words, DEFAULT_NAME, sounds).length === 0;

const everything = can({ known: upTo(SOUNDS.length) });
const blends = { blendStart: true, blendEnd: true };

test('sentences Kim has accepted fit the starting settings', () => {
  for (const text of ['sam is sad.', 'the cat is mad at me.', 'did sam eat?', 'dad, meet the rat.', 'is that meat?']) {
    assert.ok(fits(text), text);
  }
});

test('words are judged by sound, even when every letter has been taught', () => {
  const tricky = {
    has: [['h', 'h'], ['a', 'a'], ['s', 'z']],
    thin: [['th', 'th (thin)'], ['i', 'i'], ['n', 'n']],
    red: [['r', 'r'], ['e', 'e'], ['d', 'd']],
  };
  for (const word of ['has', 'thin']) assert.ok(!wordFits(word, everything, tricky[word]), word);
  assert.ok(!wordFits('red', can(), tricky.red), 'knowing long e is not knowing short e');
  assert.ok(wordFits('red', everything, tricky.red));
});

test('exceptions are allowed only when ticked, and still need their other sounds', () => {
  assert.ok(wordFits('the') && wordFits('is') && !wordFits('a'));
  assert.ok(wordFits('a', can({ exceptions: new Set(['a']) })));
  assert.ok(!wordFits('the', can({ exceptions: new Set() })));
  assert.ok(!wordFits('the', can({ known: new Set(['m=m']) })), '"the" still needs th');
  assert.ok(wordFits('and', can({ known: upTo(12) })) && !wordFits('sand', can({ known: upTo(12) })), 'ticking excuses the blend');
});

test('blends, silent letters and quick starts', () => {
  assert.ok(wordFits('sick') && wordFits('meat') && wordFits('see'));
  assert.ok(!wordFits('tree') && wordFits('tree', can({ blendStart: true })));
  assert.ok(!wordFits('rats') && wordFits('rats', can({ blendEnd: true })));
  assert.ok(!wordFits('tricks', can({ blendStart: true })) && !wordFits('tricks', can({ blendEnd: true })));
  assert.ok(!wordFits('cat', can({ quick: 'no' })) && wordFits('that', can({ quick: 'no' })));
  assert.ok(fits('the cat is mad at me.', can({ quick: 'fewer' })) && !fits('did the cat eat the rat?', can({ quick: 'fewer' })));
});

test('punctuation, length and names', () => {
  assert.ok(!fits('dad, meet the rat.', can({ commas: false })));
  assert.ok(!fits('did sam eat?', can({ questions: false })));
  assert.ok(fits('sam is sad.', can({ length: 3 })) && !fits('sam is sad.', can({ length: 2 })));
  const noM = new Set(['s=s', 'a=a', 'd=d', 'i=i']);
  assert.ok(!fits('{name} is sad.', can({ known: noM })));
  assert.ok(fits('{name} is sad.', can({ known: noM, names: ['zoë'] })), 'names skip the sound rules');
  assert.deepEqual(namesFor(can({ names: ['zoë'] }), WORDS, DEFAULT_NAME), ['zoë', 'sam']);
  assert.deepEqual(namesFor(can({ names: ['Sam'] }), WORDS, DEFAULT_NAME), ['Sam'], 'an added Sam replaces the built-in one');
});

test('skipped words', () => {
  assert.ok(!wordFits('meat', can({ skip: ['meat'] })) && wordFits('meet', can({ skip: ['meat'] })));
  assert.ok(!fits('is that meat?', can({ skip: ['meat'] })));
  assert.deepEqual(namesFor(can({ skip: ['sam'] }), WORDS, DEFAULT_NAME), []);
});

test('adding a sound needs only new data', () => {
  const more = [...SOUNDS, { letters: 'ph', sound: 'f' }];
  const graph = [['g', 'g'], ['r', 'r'], ['a', 'a'], ['ph', 'f']];
  assert.ok(!wordFits('graph', { ...everything, ...blends }, graph, more));
  assert.ok(wordFits('graph', can({ known: new Set(more.map(soundKey)), ...blends }), graph, more));
});

test('every word is spelled and sounded with sounds in the list', () => {
  assert.equal(new Set(SOUNDS.map(soundKey)).size, SOUNDS.length, 'no repeated sounds');
  const keys = new Set(SOUNDS.map(soundKey));
  const vowels = new Set([...SOUNDS.filter((s) => s.vowel).map((s) => s.sound), ...UNTAUGHT_VOWELS]);
  for (const [word, units] of Object.entries(WORDS)) {
    assert.equal(units.map(([letters]) => letters).join(''), word);
    assert.ok(units.some(([, sound]) => vowels.has(sound)), `${word}: has a vowel`);
    if (word in EXCEPTIONS) continue;
    for (const [letters, sound] of units) assert.ok(sound === null || keys.has(soundKey({ letters, sound })), `${word}: ${letters} as ${sound}`);
  }
});

test('every sentence fits a child who knows it all', () => {
  const all = can({ known: upTo(SOUNDS.length), ...blends, exceptions: new Set(Object.keys(EXCEPTIONS)) });
  assert.equal(new Set(SENTENCES).size, SENTENCES.length, 'no repeats');
  for (const text of SENTENCES) {
    assert.deepEqual(sentenceProblems(text, all, WORDS, DEFAULT_NAME), [], text);
    assert.match(text, /^[^.?]+[.?]$/);
  }
});

test('every stage has something to read', () => {
  assert.ok(SENTENCES.filter((text) => fits(text)).length >= 40);
  for (const { title, words, easySentences } of stages()) {
    assert.ok(words.length >= 1, `${title}: words`);
    assert.ok(easySentences.length >= 3, `${title}: sentences`);
  }
});

test('REVIEW.md is up to date (node tools/reading-practice/review.js)', () => {
  assert.equal(readFileSync(new URL('../REVIEW.md', import.meta.url), 'utf8'), makeReview());
});
