// The sounds, by name.
//
//   quick  true if the sound can't be held (t, k)
//   level  the loudness (RMS) a held sound is evened out to
//   line   true to draw a line over the letters, for a long vowel
//
// Each needs a recording in sounds/, made with the tools in tools/sound-out/.
export const SOUNDS = {
  m: { level: 0.13 },
  s: { level: 0.06 },
  a: { level: 0.13 },
  ee: { level: 0.13, line: true },
  t: { quick: true },
  k: { quick: true },
};

// Words as [letters, sound] pairs in order. null means the letters are silent:
// they are drawn small, with no mark, and skipped. Letters that make one sound
// together, such as th or ing, are one pair. A held sound given twice in a row
// has two marks but carries on without a break. Each word needs a recording of
// the whole word in sounds/, named word-<word>.
export const WORDS = {
  am: [['a', 'a'], ['m', 'm']],
  see: [['s', 's'], ['e', 'ee'], ['e', 'ee']],
  sam: [['s', 's'], ['a', 'a'], ['m', 'm']],
  sat: [['s', 's'], ['a', 'a'], ['t', 't']],
  cat: [['c', 'k'], ['a', 'a'], ['t', 't']],
};
