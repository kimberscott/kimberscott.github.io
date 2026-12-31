import { DEFAULT_NAME } from './sentences.js';
import { EXCEPTIONS, SOUNDS, soundKey, UNTAUGHT_VOWELS } from './sounds.js';
import { WORDS } from './words.js';

// Decides which words and sentences suit a child, given the child's `can`:
//   known       Set of the soundKeys the child has been taught
//   exceptions  Set of ticked exception words
//   names       array of names known by sight
//   skip        array of words to leave out
//   blendStart, blendEnd, commas, questions   booleans
//   quick       'yes', 'fewer' or 'no': words starting with a quick sound
//   length      most words in a sentence

// A child with nothing ruled out except by the sounds and exceptions they know.
export const NO_LIMITS = {
  names: [],
  skip: [],
  blendStart: true,
  blendEnd: true,
  commas: true,
  questions: true,
  quick: 'yes',
  length: Infinity,
};

export const taught = (sounds, [letters, sound]) =>
  sounds.find((s) => s.letters === letters && s.sound === sound);

// A blend is two or more consonant sounds together at the start or end of a
// word. Those in the middle, as in "sister", split between syllables.
export function wordFacts(units, sounds = SOUNDS) {
  const vowels = new Set([...UNTAUGHT_VOWELS, ...sounds.filter((s) => s.vowel).map((s) => s.sound)]);
  const said = units.filter(([, sound]) => sound);
  const isVowel = said.map(([, sound]) => vowels.has(sound));
  return {
    blendStart: isVowel.indexOf(true) > 1,
    blendEnd: said.length - 1 - isVowel.lastIndexOf(true) > 1,
    quickStart: Boolean(taught(sounds, said[0])?.quick),
    keys: new Set(said.map(([letters, sound]) => soundKey({ letters, sound }))),
  };
}

// Reasons a word doesn't suit the child; an empty list means it does.
export function wordProblems(word, units, can, sounds = SOUNDS) {
  if (!units) return [`"${word}" is not in the word list`];
  const problems = [];
  if (can.skip.includes(word)) problems.push('is on the skip list');
  // Ticking an exception excuses its odd sounds and blends, but not its other
  // sounds: "the" still needs th.
  const excused = word in EXCEPTIONS && can.exceptions.has(word);
  for (const unit of units) {
    const [letters, sound] = unit;
    if (sound === null) continue;
    const match = taught(sounds, unit);
    if (match ? !can.known.has(soundKey(match)) : !excused) {
      problems.push(`${letters} says "${sound}", which is not a known sound`);
    }
  }
  const facts = wordFacts(units, sounds);
  if (facts.blendStart && !can.blendStart && !excused) problems.push('starts with a blend');
  if (facts.blendEnd && !can.blendEnd && !excused) problems.push('ends with a blend');
  if (facts.quickStart && can.quick === 'no') problems.push('starts with a quick sound');
  return problems;
}

// 'sit, {name}.' → [{ word: 'sit', mark: ',' }, { word: '{name}', mark: '.' }]
export function parseSentence(text) {
  return text.split(' ').map((token) => {
    const [, word, mark] = token.match(/^(.*?)([.,?]?)$/);
    return { word, mark };
  });
}

// Names that can fill {name}: the user's, and the default when it can be read.
export function namesFor(can) {
  const readable = !wordProblems(DEFAULT_NAME, WORDS[DEFAULT_NAME], can).length;
  const added = can.names.some((name) => name.toLowerCase() === DEFAULT_NAME);
  return readable && !added ? [...can.names, DEFAULT_NAME] : can.names;
}

export function sentenceProblems(text, can) {
  const tokens = parseSentence(text);
  const problems = [];
  if (tokens.length > can.length) problems.push('too long');
  if (!can.commas && text.includes(',')) problems.push('has a comma');
  if (!can.questions && text.includes('?')) problems.push('has a question mark');
  let quickStarts = 0;
  for (const { word } of tokens) {
    if (word === '{name}') {
      if (!namesFor(can).length) problems.push('needs a name');
      continue;
    }
    problems.push(...wordProblems(word, WORDS[word], can).map((p) => `${word}: ${p}`));
    if (WORDS[word] && wordFacts(WORDS[word]).quickStart) quickStarts++;
  }
  if (can.quick === 'fewer' && quickStarts > 1) problems.push('has several quick starts');
  return problems;
}

// How many words in the sentence use the sound.
export function countSound(text, key) {
  return parseSentence(text)
    .filter(({ word }) => WORDS[word] && wordFacts(WORDS[word]).keys.has(key)).length;
}
