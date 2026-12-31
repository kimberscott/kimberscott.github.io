// Lists every word and sentence by the newest sound a child needs to read it.
// Run to rewrite REVIEW.md: node tools/reading-practice/review.js
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NO_LIMITS, parseSentence, sentenceProblems, wordProblems } from '../../public/files/reading-practice/rules.js';
import { DEFAULT_NAME, SENTENCES } from '../../public/files/reading-practice/sentences.js';
import { EXCEPTIONS, KNOWN_AT_START, SOUNDS, soundKey } from '../../public/files/reading-practice/sounds.js';
import { WORDS } from '../../public/files/reading-practice/words.js';

// A child who has been taught the first `count` sounds, with everything else on.
export const child = (count, changes = {}) => ({
  ...NO_LIMITS,
  known: new Set(SOUNDS.slice(0, count).map(soundKey)),
  exceptions: new Set(Object.keys(EXCEPTIONS)),
  ...changes,
});

// The first child who can read each word and sentence, counting from 0.
const children = SOUNDS.map((_, i) => child(i + 1));
const wordStages = new Map(Object.keys(WORDS).map((word) =>
  [word, children.findIndex((can) => !wordProblems(word, WORDS[word], can).length)]));
const sentenceStages = new Map(SENTENCES.map((text) =>
  [text, children.findIndex((can) => !sentenceProblems(text, can).length)]));

const noBlends = child(SOUNDS.length, { blendStart: false, blendEnd: false });
const hasBlend = (word) => wordProblems(word, WORDS[word], noBlends).length > 0;

// What has to be turned on, besides sounds, to see a sentence.
function needs(text) {
  const words = parseSentence(text).map(({ word }) => word).filter((word) => word !== '{name}');
  const notes = [...new Set(words.filter((word) => word in EXCEPTIONS && !EXCEPTIONS[word].on))].map((word) => `"${word}"`);
  if (words.some(hasBlend)) notes.push('blends');
  return notes;
}

const label = ({ label, example }) => `${label} (${example})`;

export function stages() {
  const stage = (title, from, to) => {
    const within = (n) => n >= from && n <= to;
    const sentences = SENTENCES.filter((text) => within(sentenceStages.get(text)));
    return {
      title,
      words: Object.keys(WORDS).filter((word) => !(word in EXCEPTIONS) && within(wordStages.get(word))),
      sentences,
      easySentences: sentences.filter((text) => !needs(text).length),
    };
  };
  return [
    stage(`Starting sounds: ${SOUNDS.slice(0, KNOWN_AT_START).map(label).join(', ')}`, 0, KNOWN_AT_START - 1),
    ...SOUNDS.slice(KNOWN_AT_START).map((s, i) => stage(`Then ${label(s)}`, KNOWN_AT_START + i, KNOWN_AT_START + i)),
  ];
}

export function makeReview() {
  const sections = stages().map(({ title, words, sentences }) => {
    const easy = words.filter((word) => !hasBlend(word)).map((word) => (word === DEFAULT_NAME ? 'Sam' : word));
    const blended = words.filter(hasBlend);
    const lines = sentences.map((text) => {
      const notes = needs(text);
      return `- [ ] ${text.replace('{name}', '**Sam**')}${notes.length ? ` _(needs ${notes.join(', ')})_` : ''}`;
    });
    return [`## ${title}`, `Words: ${easy.join(', ')}`, ...(blended.length ? [`With blends on: ${blended.join(', ')}`] : []), lines.join('\n')].join('\n\n');
  });
  const exceptions = Object.keys(EXCEPTIONS).map((word) => word + (EXCEPTIONS[word].on ? ' (ticked at the start)' : ''));
  return `# Words and sentences to review

Written by \`review.js\` from \`words.js\` and \`sentences.js\`. To remove or change something, edit those files and run it again. **Sam** is swapped for any names the user adds.

${Object.keys(WORDS).length} words and ${SENTENCES.length} sentences, grouped by the newest sound a child needs to read them. Words that break the rules, ticked separately: ${exceptions.join(', ')}.

${sections.join('\n\n')}
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(new URL('REVIEW.md', import.meta.url), makeReview());
}
