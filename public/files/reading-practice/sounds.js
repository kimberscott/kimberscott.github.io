// The sounds a child can be taught, in the default teaching order.
//
//   letters  how the sound is spelled
//   sound    its name in the word list (words.js); c and k share one
//   label    shown next to its tick box
//   example  a word that has the sound
//   vowel    true if it is or contains a vowel; used to find blends
//   quick    true if the sound can't be held
//   line     true to draw a line over the letters
//
// To add a sound, add a line here, then add words to words.js and sentences
// to sentences.js.
export const SOUNDS = [
  { letters: 'm', sound: 'm', label: 'm', example: 'mat' },
  { letters: 's', sound: 's', label: 's', example: 'sat' },
  { letters: 'a', sound: 'a', label: 'a', example: 'and', vowel: true },
  { letters: 'e', sound: 'ee', label: 'ē', example: 'eat', vowel: true, line: true },
  { letters: 't', sound: 't', label: 't', example: 'tea', quick: true },
  { letters: 'r', sound: 'r', label: 'r', example: 'rat' },
  { letters: 'd', sound: 'd', label: 'd', example: 'dad', quick: true },
  { letters: 'i', sound: 'i', label: 'i', example: 'if', vowel: true },
  { letters: 'th', sound: 'th', label: 'th', example: 'this' },
  { letters: 'c', sound: 'k', label: 'c', example: 'cat', quick: true },
  { letters: 'o', sound: 'o', label: 'o', example: 'mom', vowel: true },
  { letters: 'n', sound: 'n', label: 'n', example: 'nut' },
  { letters: 'f', sound: 'f', label: 'f', example: 'fan' },
  { letters: 'u', sound: 'u', label: 'u', example: 'sun', vowel: true },
  { letters: 'l', sound: 'l', label: 'l', example: 'leaf' },
  { letters: 'w', sound: 'w', label: 'w', example: 'win' },
  { letters: 'g', sound: 'g', label: 'g', example: 'dog', quick: true },
  { letters: 'I', sound: 'ie', label: 'I', example: 'I am', vowel: true },
  { letters: 'sh', sound: 'sh', label: 'sh', example: 'fish' },
  { letters: 'a', sound: 'ay', label: 'ā', example: 'game', vowel: true, line: true },
  { letters: 'h', sound: 'h', label: 'h', example: 'hat', quick: true },
  { letters: 'k', sound: 'k', label: 'k', example: 'kid', quick: true },
  { letters: 'o', sound: 'oh', label: 'ō', example: 'go', vowel: true, line: true },
  { letters: 'v', sound: 'v', label: 'v', example: 'van' },
  { letters: 'p', sound: 'p', label: 'p', example: 'pig', quick: true },
  { letters: 'ar', sound: 'ar', label: 'ar', example: 'car', vowel: true },
  { letters: 'ch', sound: 'ch', label: 'ch', example: 'chin', quick: true },
  { letters: 'e', sound: 'e', label: 'e', example: 'hen', vowel: true },
  { letters: 'b', sound: 'b', label: 'b', example: 'bug', quick: true },
  { letters: 'ing', sound: 'ing', label: 'ing', example: 'king', vowel: true, line: true },
  { letters: 'i', sound: 'ie', label: 'ī', example: 'kite', vowel: true, line: true },
  { letters: 'y', sound: 'y', label: 'y', example: 'yes' },
  { letters: 'er', sound: 'er', label: 'er', example: 'her', vowel: true },
  { letters: 'oo', sound: 'oo', label: 'oo', example: 'moon', vowel: true },
  { letters: 'j', sound: 'j', label: 'j', example: 'jam', quick: true },
  { letters: 'wh', sound: 'w', label: 'wh', example: 'when' },
  { letters: 'y', sound: 'ie', label: 'ȳ', example: 'my', vowel: true, line: true },
  { letters: 'u', sound: 'yoo', label: 'ū', example: 'cute', vowel: true, line: true },
  { letters: 'qu', sound: 'kw', label: 'qu', example: 'queen' },
  { letters: 'x', sound: 'ks', label: 'x', example: 'fox' },
  { letters: 'z', sound: 'z', label: 'z', example: 'zoo' },
  { letters: 'ou', sound: 'ow', label: 'ou', example: 'loud', vowel: true },
];

// How many sounds, from the top, are ticked on a first visit.
export const KNOWN_AT_START = 10;

// Letters and sound together identify a sound: a says "a" or "ay", and
// c and k both say "k".
export const soundKey = ({ letters, sound }) => `${letters}=${sound}`;

// Vowel sounds that appear in the word list but are not taught.
export const UNTAUGHT_VOWELS = ['uh'];

// Words that break the sound rules, or the "no blends" rule, but can be
// ticked as known.
//   on    ticked by default
//   line  index of a letter to draw a line over, whatever its sound
export const EXCEPTIONS = {
  the: { on: true, line: 1 },
  is: { on: true },
  a: { on: false },
  and: { on: true },
  was: { on: false },
  has: { on: false },
  his: { on: false },
  to: { on: false },
  of: { on: false },
  do: { on: false },
};
