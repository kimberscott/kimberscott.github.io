// Tests the rules, the word list and the sentence bank, then rewrites
// REVIEW.md from them. Run after changing any of them:
//   node public/files/reading-practice/check.mjs
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { namesFor, parseSentence, sentenceProblems, wordFacts, wordProblems } from './rules.js';
import { DEFAULT_NAME, SENTENCES } from './sentences.js';
import { EXCEPTIONS, KNOWN_AT_START, SOUNDS, soundKey, UNTAUGHT_VOWELS } from './sounds.js';
import { WORDS } from './words.js';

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

// Sentences Kim has accepted
for (const text of ['sam is sad.', 'the cat is mad at me.', 'did sam eat?', 'dad, meet the rat.', 'is that meat?']) {
  assert.ok(fits(text), text);
}

// Words are judged by sound, even when every letter has been taught.
const everything = can({ known: upTo(SOUNDS.length) });
const tricky = {
  has: [['h', 'h'], ['a', 'a'], ['s', 'z']],
  thin: [['th', 'th (thin)'], ['i', 'i'], ['n', 'n']],
  red: [['r', 'r'], ['e', 'e'], ['d', 'd']],
};
for (const word of ['has', 'thin']) assert.ok(!wordFits(word, everything, tricky[word]), word);
assert.ok(!wordFits('red', can(), tricky.red), 'knowing long e is not knowing short e');
assert.ok(wordFits('red', everything, tricky.red));

// Exceptions
assert.ok(wordFits('the') && wordFits('is') && !wordFits('a'));
assert.ok(wordFits('a', can({ exceptions: new Set(['a']) })));
assert.ok(!wordFits('the', can({ exceptions: new Set() })));
assert.ok(!wordFits('the', can({ known: new Set(['m=m']) })), '"the" still needs th');

assert.ok(wordFits('and', can({ known: upTo(12) })) && !wordFits('sand', can({ known: upTo(12) })), 'ticking excuses the blend');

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
const noM = new Set(['s=s', 'a=a', 'd=d', 'i=i']);
assert.ok(!fits('{name} is sad.', can({ known: noM })));
assert.ok(fits('{name} is sad.', can({ known: noM, names: ['zoë'] })), 'names skip the sound rules');
assert.deepEqual(namesFor(can({ names: ['zoë'] }), WORDS, DEFAULT_NAME), ['zoë', 'sam']);

assert.deepEqual(namesFor(can({ names: ['Sam'] }), WORDS, DEFAULT_NAME), ['Sam'], 'an added Sam replaces the built-in one');

// Skipped words
assert.ok(!wordFits('meat', can({ skip: ['meat'] })) && wordFits('meet', can({ skip: ['meat'] })));
assert.ok(!fits('is that meat?', can({ skip: ['meat'] })));
assert.deepEqual(namesFor(can({ skip: ['sam'] }), WORDS, DEFAULT_NAME), []);

// Adding a sound needs only new data.
const more = [...SOUNDS, { letters: 'ph', sound: 'f' }];
const graph = [['g', 'g'], ['r', 'r'], ['a', 'a'], ['ph', 'f']];
const blends = { blendStart: true, blendEnd: true };
assert.ok(!wordFits('graph', { ...everything, ...blends }, graph, more));
assert.ok(wordFits('graph', can({ known: new Set(more.map(soundKey)), ...blends }), graph, more));

// The word list
assert.equal(new Set(SOUNDS.map(soundKey)).size, SOUNDS.length, 'no repeated sounds');
const keys = new Set(SOUNDS.map(soundKey));
const vowels = new Set([...SOUNDS.filter((s) => s.vowel).map((s) => s.sound), ...UNTAUGHT_VOWELS]);
for (const [word, units] of Object.entries(WORDS)) {
  assert.equal(units.map(([letters]) => letters).join(''), word);
  assert.ok(units.some(([, sound]) => vowels.has(sound)), `${word}: has a vowel`);
  if (word in EXCEPTIONS) continue;
  for (const [letters, sound] of units) assert.ok(sound === null || keys.has(soundKey({ letters, sound })), `${word}: ${letters} as ${sound}`);
}

// The sentence bank: everything fits a child who knows it all.
const all = can({ known: upTo(SOUNDS.length), ...blends, exceptions: new Set(Object.keys(EXCEPTIONS)) });
assert.equal(new Set(SENTENCES).size, SENTENCES.length, 'no repeats');
for (const text of SENTENCES) {
  assert.deepEqual(sentenceProblems(text, all, WORDS, DEFAULT_NAME), [], text);
  assert.match(text, /^[^.?]+[.?]$/);
}

// Which sound, counting from 0, a word or sentence has to wait for.
const stage = (test) => SOUNDS.findIndex((_, i) => test({ ...all, known: upTo(i + 1) }));
const wordStage = (word) => stage((child) => wordFits(word, child));
const sentenceStage = (text) => stage((child) => fits(text, child));
const standard = SENTENCES.filter((text) => fits(text));
assert.ok(standard.length >= 40, `${standard.length} standard sentences`);
const used = (text) => parseSentence(text).map(({ word }) => word).filter((w) => w !== '{name}');
const hasBlend = (word) => !(word in EXCEPTIONS) && (wordFacts(WORDS[word]).blendStart || wordFacts(WORDS[word]).blendEnd);

// ---- REVIEW.md ----

// What has to be turned on, besides sounds, to see these words.
const needs = (words) => {
  const notes = [...new Set(words.filter((w) => w in EXCEPTIONS && !EXCEPTIONS[w].on))].map((w) => `"${w}"`);
  if (words.some(hasBlend)) notes.push('blends');
  return notes.length ? ` _(needs ${notes.join(', ')})_` : '';
};
const wordLine = (word) => (word === DEFAULT_NAME ? 'Sam' : word);
const section = (title, from, to) => {
  const inStage = (n) => n >= from && n <= to;
  const words = Object.keys(WORDS).filter((w) => !(w in EXCEPTIONS) && inStage(wordStage(w)));
  const sentences = SENTENCES.filter((text) => inStage(sentenceStage(text)));
  const plainOnes = sentences.filter((text) => !needs(used(text)));
  if (to >= KNOWN_AT_START) assert.ok(words.length && plainOnes.length >= (SOUNDS[to].letters === 'I' ? 1 : 3), `${title}: enough to read`);
  const easy = words.filter((w) => !hasBlend(w)).map(wordLine).join(', ');
  const blended = words.filter(hasBlend).join(', ');
  return `## ${title}

Words: ${easy || 'none'}${blended ? `\n\nWith blends on: ${blended}` : ''}

${sentences.map((text) => `- [ ] ${text.replace('{name}', '**Sam**')}${needs(used(text))}`).join('\n')}
`;
};
const label = ({ label, example }) => `${label} (${example})`;

writeFileSync(new URL('REVIEW.md', import.meta.url), `# Words and sentences to review

Written by \`check.mjs\` from \`words.js\` and \`sentences.js\`. To remove or change something, edit those files and run it again. **Sam** is swapped for any names the user adds.

${Object.keys(WORDS).length} words and ${SENTENCES.length} sentences, grouped by the newest sound a child needs to read them. Words that break the rules, ticked separately: ${Object.keys(EXCEPTIONS).map((w) => w + (EXCEPTIONS[w].on ? ' (ticked at the start)' : '')).join(', ')}.

${section(`Starting sounds: ${SOUNDS.slice(0, KNOWN_AT_START).map(label).join(', ')}`, 0, KNOWN_AT_START - 1)}
${SOUNDS.slice(KNOWN_AT_START).map((s, i) => section(`Then ${label(s)}`, KNOWN_AT_START + i, KNOWN_AT_START + i)).join('\n')}`);
console.log(`All checks passed: ${Object.keys(WORDS).length} words, ${SENTENCES.length} sentences. Wrote REVIEW.md.`);
