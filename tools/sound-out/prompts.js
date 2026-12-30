// What to record, and what the recording pages ask for. This file is only
// data: change words and wording freely.

// How many takes the guided run asks for of each prompt.
export const TAKES_EACH = 2;

// Sounds in the order they are recorded, with a few whole words that use them.
// A word is recorded before it is added to WORDS in sounds.js.
export const BATCHES = [
  {
    name: 'First sounds',
    sounds: ['m', 's', 'a', 'ee', 't', 'k'],
    words: ['am', 'see', 'sam', 'sat', 'cat'],
  },
  {
    name: 'Batch A',
    sounds: ['d', 'r', 'i', 'th', 'o', 'n', 'f', 'u', 'l', 'w', 'g', 'ie', 'sh', 'ay', 'h'],
    words: ['sad', 'mud', 'this', 'rock', 'nut', 'leaf', 'win', 'dog', 'fish', 'wait', 'hat'],
  },
  {
    name: 'Batch B',
    sounds: ['oh', 'v', 'p', 'ar', 'ch', 'e', 'b', 'ing', 'y', 'er', 'oo', 'j', 'yoo', 'z', 'ow'],
    words: [
      ...['goat', 'van', 'pig', 'car', 'chip', 'red', 'bug', 'king', 'yes', 'her'],
      ...['moon', 'jet', 'cute', 'zoo', 'loud', 'bike', 'queen', 'fox'],
    ],
  },
];

// How each sound is asked for.
//
//   name     shown when the sound is said alone
//   as       a word that has it, with the sound in [brackets]
//   stretch  a word to say slowly while staying on the sound in [brackets].
//            Choose one where a vowel is not next to m or n, which make it nasal
//   stay     for a sound that glides at the end, the part to stay on
//   breathy  true if the sound is partly or all noise, like f and z
export const SAY = {
  m: { name: 'mmm', as: 'a[m]' },
  s: { name: 'sss', as: '[s]at', breathy: true },
  a: { name: 'short a', as: 'c[a]t', stretch: 's[a]d' },
  ee: { name: 'long e', as: 's[ee]' },
  t: { name: 't', as: 'sa[t]' },
  r: { name: 'rrr', as: '[r]at', stretch: '[r]at' },
  d: { name: 'd', as: 'sa[d]' },
  i: { name: 'short i', as: 's[i]t', stretch: 'h[i]d' },
  th: { name: 'th', as: '[th]is', stretch: '[th]is', breathy: true },
  k: { name: 'c', as: '[c]at' },
  o: { name: 'short o', as: 'r[o]ck', stretch: '[o]dd' },
  n: { name: 'nnn', as: '[n]ut', stretch: '[n]ut' },
  f: { name: 'fff', as: '[f]ish', stretch: '[f]ish', breathy: true },
  u: { name: 'short u', as: 'm[u]d', stretch: 'c[u]b' },
  l: { name: 'lll', as: '[l]eaf', stretch: '[l]eaf' },
  w: { name: 'www', as: '[w]e', stretch: '[w]e' },
  g: { name: 'g', as: 'do[g]' },
  ie: { name: 'long i', as: 't[ie]', stretch: 't[ie]', stay: 'ah' },
  sh: { name: 'shh', as: '[sh]op', stretch: '[sh]op', breathy: true },
  ay: { name: 'long a', as: 'd[ay]', stretch: 'd[ay]', stay: 'eh' },
  h: { name: 'h', as: '[h]at' },
  oh: { name: 'long o', as: 'g[o]', stretch: 'g[o]', stay: 'oh' },
  v: { name: 'vvv', as: '[v]an', stretch: '[v]an', breathy: true },
  p: { name: 'p', as: 'to[p]' },
  ar: { name: 'ar', as: 'c[ar]', stretch: 'c[ar]', stay: 'ah' },
  ch: { name: 'ch', as: '[ch]ip' },
  e: { name: 'short e', as: 'b[e]d', stretch: 'b[e]d' },
  b: { name: 'b', as: 'tu[b]' },
  ing: { name: 'ing', as: 'k[ing]', stretch: 'k[ing]', stay: 'ih' },
  y: { name: 'yyy', as: '[y]es', stretch: '[y]es' },
  er: { name: 'er', as: 'h[er]', stretch: 'h[er]' },
  oo: { name: 'oo', as: 'f[oo]d', stretch: 'f[oo]d' },
  j: { name: 'j', as: '[j]et' },
  yoo: { name: 'long u', as: '[u]se', stretch: '[u]se' },
  z: { name: 'zzz', as: '[z]ip', stretch: '[z]ip', breathy: true },
  ow: { name: 'ow', as: 'c[ow]', stretch: 'c[ow]', stay: 'ah' },
};

// The instructions. {stay} is filled in from SAY.
export const HINTS = {
  quick: 'Say just this sound once, short and crisp, with no “uh” after it.',
  held: 'Say just this sound. Hold it steady, same pitch and loudness, until recording stops.',
  start: 'Say just this sound. Begin it as in the word, then hold it steady until recording stops.',
  end: 'Say just this sound. Stay on “{stay}” for about two seconds, then glide to the end before recording stops.',
  stretch: 'Say the whole word slowly. Stay on the marked sound for about two seconds, then finish the word.',
  stretchEnd: 'Say the whole word slowly. Stay on “{stay}” for about two seconds, then glide to the end.',
  word: 'Say the whole word naturally.',
};

// How long each kind of recording lasts.
export const SECONDS = { quick: 2, held: 4, stretch: 4, word: 2.5 };
