// What the recording page asks for.
import { WORDS } from '../../public/files/sound-out/sounds.js';

export const TAKES = 3;

// Takes above TAKES are made from words by hold-vowel.mjs, not recorded.
export const MAX_TAKES = 9;

const HOLD = 'Hold it steady, same pitch and loudness, until recording stops.';
const QUICK = 'Say it once, short and crisp, with no “uh” after it.';

export const PROMPTS = [
  { id: 'm', label: 'mmm', hint: `As in “am”. ${HOLD}`, seconds: 4 },
  { id: 's', label: 'sss', hint: `As in “sat”. ${HOLD}`, seconds: 4 },
  { id: 'a', label: 'aaa', hint: `Short a, as in “cat”. ${HOLD}`, seconds: 4 },
  { id: 'ee', label: 'eee', hint: `Long e, as in “see”. ${HOLD}`, seconds: 4 },
  { id: 't', label: 't', hint: `As in “sat”. ${QUICK}`, seconds: 2 },
  { id: 'k', label: 'c', hint: `As in “cat”. ${QUICK}`, seconds: 2 },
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
