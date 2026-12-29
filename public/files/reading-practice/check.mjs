// Tests the rules, the word list and the sentence bank, then rewrites
// REVIEW.md from them. Run after changing any of them:
//   node public/files/reading-practice/check.mjs
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { countSound, namesFor, parseSentence, sentenceProblems, wordFacts, wordProblems } from './rules.js';
import { DEFAULT_NAME, SENTENCES } from './sentences.js';
import { EXCEPTIONS, SOUNDS, UNTAUGHT_VOWELS } from './sounds.js';
import { WORDS } from './words.js';

const can = (changes = {}) => ({
  known: new Set(SOUNDS.map((s) => s.sound)),
  exceptions: new Set(['the', 'is']),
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

// Sentences Kim has accepted
for (const text of ['sam is sad.', 'the cat is mad at me.', 'did sam eat?', 'dad, meet the rat.', 'is that meat?']) {
  assert.ok(fits(text), text);
}

// Words are judged by sound, even when every letter has been taught.
const extra = [...SOUNDS, { letters: 'h', sound: 'h' }, { letters: 'n', sound: 'n' }];
const extraCan = can({ known: new Set(extra.map((s) => s.sound)) });
const tricky = {
  has: [['h', 'h'], ['a', 'a'], ['s', 'z']],
  thin: [['th', 'th (thin)'], ['i', 'i'], ['n', 'n']],
  red: [['r', 'r'], ['e', 'e (red)'], ['d', 'd']],
  hat: [['h', 'h'], ['a', 'a'], ['t', 't']],
};
for (const word of ['has', 'thin', 'red']) assert.ok(!wordFits(word, extraCan, tricky[word], extra), word);
assert.ok(wordFits('hat', extraCan, tricky.hat, extra));

// Exceptions
assert.ok(wordFits('the') && wordFits('is') && !wordFits('a'));
assert.ok(wordFits('a', can({ exceptions: new Set(['a']) })));
assert.ok(!wordFits('the', can({ exceptions: new Set() })));
assert.ok(!wordFits('the', can({ known: new Set(['m']) })), '"the" still needs th');

// Blends, silent letters and quick starts
assert.ok(wordFits('sick') && wordFits('meat') && wordFits('see'));
assert.ok(!wordFits('tree') && wordFits('tree', can({ blendStart: true })));
assert.ok(!wordFits('rats') && wordFits('rats', can({ blendEnd: true })));
assert.ok(!wordFits('tricks', can({ blendStart: true })) && !wordFits('tricks', can({ blendEnd: true })));
assert.ok(!wordFits('cat', can({ quick: 'no' })) && wordFits('that', can({ quick: 'no' })));
assert.ok(fits('the cat is mad at me.', can({ quick: 'fewer' })) && !fits('did the cat eat the rat?', can({ quick: 'fewer' })));

// Punctuation, length and names
assert.ok(!fits('dad, meet the rat.', can({ commas: false })));
assert.ok(!fits('did sam eat?', can({ questions: false })));
assert.ok(fits('sam is sad.', can({ length: 3 })) && !fits('sam is sad.', can({ length: 2 })));
const noM = new Set(['s', 'a', 'd', 'i']);
assert.ok(!fits('{name} is sad.', can({ known: noM })));
assert.ok(fits('{name} is sad.', can({ known: noM, names: ['zoë'] })), 'names skip the sound rules');
assert.deepEqual(namesFor(can({ names: ['zoë'] }), WORDS, DEFAULT_NAME), ['zoë', 'sam']);

assert.deepEqual(namesFor(can({ names: ['Sam'] }), WORDS, DEFAULT_NAME), ['Sam'], 'an added Sam replaces the built-in one');

// Skipped words
assert.ok(!wordFits('meat', can({ skip: ['meat'] })) && wordFits('meet', can({ skip: ['meat'] })));
assert.ok(!fits('is that meat?', can({ skip: ['meat'] })));
assert.deepEqual(namesFor(can({ skip: ['sam'] }), WORDS, DEFAULT_NAME), []);

// Adding a sound needs only new data.
const withO = [...SOUNDS, { letters: 'o', sound: 'o', vowel: true }];
const mom = [['m', 'm'], ['o', 'o'], ['m', 'm']];
assert.ok(!wordFits('mom', can(), mom, withO));
assert.ok(wordFits('mom', can({ known: new Set(withO.map((s) => s.sound)) }), mom, withO));

// The word list
const names = new Set([...SOUNDS.map((s) => s.sound), ...UNTAUGHT_VOWELS, 'z']);
const vowels = new Set([...SOUNDS.filter((s) => s.vowel).map((s) => s.sound), ...UNTAUGHT_VOWELS]);
for (const [word, units] of Object.entries(WORDS)) {
  assert.equal(units.map(([letters]) => letters).join(''), word);
  for (const [, sound] of units) assert.ok(sound === null || names.has(sound), `${word}: unknown sound ${sound}`);
  assert.equal(units.filter(([, sound]) => vowels.has(sound)).length, 1, `${word}: one syllable`);
}

// The sentence bank: everything fits a child who knows it all, and each
// setting that is off keeps out exactly what it should.
const all = can({ blendStart: true, blendEnd: true, exceptions: new Set(Object.keys(EXCEPTIONS)) });
assert.equal(new Set(SENTENCES).size, SENTENCES.length, 'no repeats');
for (const text of SENTENCES) {
  assert.deepEqual(sentenceProblems(text, all, WORDS, DEFAULT_NAME), [], text);
  assert.match(text, /^[^.?]+[.?]$/);
}
const standard = SENTENCES.filter((text) => fits(text));
assert.ok(standard.length >= 40, `${standard.length} standard sentences`);
const listed = (text) => parseSentence(text).map(({ word }) => word).filter((w) => w !== '{name}');
for (const text of standard) {
  for (const word of listed(text)) {
    assert.ok(!wordFacts(WORDS[word]).blendStart && !wordFacts(WORDS[word]).blendEnd && word !== 'a', text);
  }
}

// ---- REVIEW.md ----

const withA = SENTENCES.filter((text) => listed(text).includes('a') && fits(text, can({ exceptions: all.exceptions })));
const blended = SENTENCES.filter((text) => !standard.includes(text) && !withA.includes(text));
const plainWords = Object.keys(WORDS).filter((word) => wordFits(word));
const blendWords = Object.keys(WORDS).filter((word) => !(word in EXCEPTIONS) && !wordFits(word));
const show = (word) => {
  const silent = WORDS[word].filter(([, sound]) => sound === null).map(([letters]) => letters);
  return `- [ ] ${word === DEFAULT_NAME ? 'Sam' : word}${silent.length ? ` (silent ${silent.join(', ')})` : ''}`;
};
const list = (sentences) => sentences.map((text) => `- [ ] ${text.replace('{name}', '**Sam**')}`).join('\n');
const label = ({ label, example }) => `${label} (${example})`;

writeFileSync(new URL('REVIEW.md', import.meta.url), `# Words and sentences to review

Written by \`check.mjs\` from \`words.js\` and \`sentences.js\`. To remove or change something, edit those files and run it again. **Sam** is swapped for any names the user adds.

Sounds: ${SOUNDS.map(label).join(', ')}.

## Sentences: starting settings (${standard.length})

${list(standard)}

## Sentences: only when "a" is ticked (${withA.length})

${list(withA)}

## Sentences: only when blends are on (${blended.length})

${list(blended)}

## Words: starting settings (${plainWords.filter((w) => !(w in EXCEPTIONS)).length})

${plainWords.filter((w) => !(w in EXCEPTIONS)).map(show).join('\n')}

## Words: only when blends are on (${blendWords.length})

${blendWords.map(show).join('\n')}

## Words that break the rules, ticked separately

${Object.keys(EXCEPTIONS).map((word) => `- [ ] ${word}${EXCEPTIONS[word].on ? '' : ' (not ticked at the start)'}`).join('\n')}

## How many starting sentences use each sound

${SOUNDS.map((s) => `- ${s.label}: ${standard.filter((text) => countSound(text, s.sound, WORDS)).length}`).join('\n')}
`);
console.log(`All checks passed: ${Object.keys(WORDS).length} words, ${SENTENCES.length} sentences. Wrote REVIEW.md.`);
