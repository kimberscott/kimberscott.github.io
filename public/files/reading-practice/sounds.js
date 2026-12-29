// The sounds a child can be taught, in the default teaching order.
//
//   letters  how the sound is spelled
//   sound    its name in the word list (words.js)
//   label    shown next to its tick box
//   example  a word that has the sound
//   vowel    true for vowels; used to find blends
//   quick    true if the sound can't be held (t, d, c)
//   line     true to draw a line over the letter
//
// To add a sound, add a line here, then add words to words.js and sentences
// to sentences.js. For example, short o would be:
//   { letters: 'o', sound: 'o', label: 'o', example: 'mom', vowel: true },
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
];

// Vowel sounds that appear in the word list but are not taught.
export const UNTAUGHT_VOWELS = ['uh'];

// Words that break the sound rules but can be ticked as known.
//   on    ticked by default
//   line  index of a letter to draw a line over, whatever its sound
export const EXCEPTIONS = {
  the: { on: true, line: 1 },
  is: { on: true },
  a: { on: false },
};
