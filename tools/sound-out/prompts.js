// What the recording page asks for.
import { SOUNDS, WORDS } from '../../public/files/sound-out/sounds.js';

export const TAKES = 3;

// Takes above TAKES are made from words by hold-vowel.mjs, not recorded.
export const MAX_TAKES = 9;

const HOLD = 'Hold it steady, same pitch and loudness, until recording stops.';
const QUICK = 'Say it once, short and crisp, with no “uh” after it.';

// How each sound is shown, and a word that has it. Every sound needs a line.
const SAY = {
  m: ['mmm', 'As in “am”.'],
  s: ['sss', 'As in “sat”.'],
  a: ['aaa', 'Short a, as in “cat”.'],
  ee: ['eee', 'Long e, as in “see”.'],
  t: ['t', 'As in “sat”.'],
  k: ['c', 'As in “cat”.'],
};

export const PROMPTS = [
  ...Object.entries(SOUNDS).map(([id, { quick }]) => {
    const [label, example] = SAY[id];
    return { id, label, hint: `${example} ${quick ? QUICK : HOLD}`, seconds: quick ? 2 : 4 };
  }),
  ...Object.keys(WORDS).map((word) => ({
    id: `word-${word}`,
    label: word,
    hint: 'Say the whole word naturally.',
    seconds: 2,
  })),
  // A vowel is hard to say naturally alone, so hold-vowel.mjs can take it from
  // a word. It is longest before d, and m or n would make it nasal.
  {
    id: 'vowel-stretched',
    label: 'saaaad',
    hint: 'Say “sad”, but stay on the vowel for about two seconds before the d.',
    seconds: 4,
  },
];
