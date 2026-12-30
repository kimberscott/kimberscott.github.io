// The sounds, by name.
//
//   quick  true if the sound can't be held (t, k)
//   level  the loudness (RMS) a held sound is evened out to
//   start  true if a held sound begins one way, then settles (w, y)
//   end    true if a held sound is steady, then glides at the end (ay, ow)
//   parts  the sounds that make up this one, which has no recording (x is k, s)
//   line   true to draw a line over the letters, for a long vowel
//
// A sound needs a recording in sounds/ once a word below uses it. Recordings
// are made with the tools in tools/sound-out/.
export const SOUNDS = {
  m: { level: 0.13 },
  s: { level: 0.06 },
  a: { level: 0.13 },
  ee: { level: 0.13, line: true },
  t: { quick: true },
  r: { level: 0.13 },
  d: { quick: true },
  i: { level: 0.13 },
  th: { level: 0.08 }, // As in "this".
  k: { quick: true },
  o: { level: 0.13 },
  n: { level: 0.13 },
  f: { level: 0.05 },
  u: { level: 0.13 },
  l: { level: 0.13 },
  w: { level: 0.13, start: true },
  g: { quick: true },
  ie: { level: 0.13, end: true, line: true },
  sh: { level: 0.06 },
  ay: { level: 0.13, end: true, line: true },
  h: { quick: true },
  oh: { level: 0.13, end: true, line: true },
  v: { level: 0.09 },
  p: { quick: true },
  ar: { level: 0.13, end: true },
  ch: { quick: true },
  e: { level: 0.13 },
  b: { quick: true },
  ing: { level: 0.13, end: true, line: true },
  y: { level: 0.13, start: true },
  er: { level: 0.13 },
  oo: { level: 0.13 }, // As in "moon".
  j: { quick: true },
  yoo: { level: 0.13, start: true, line: true },
  kw: { parts: ['k', 'w'] },
  ks: { parts: ['k', 's'] },
  z: { level: 0.08 },
  ow: { level: 0.13, end: true },
};

// Words as [letters, sound] pairs in order. null means the letters are silent:
// they are drawn small, with no mark, and skipped. Each word needs a recording
// of the whole word in sounds/, named word-<word>.
export const WORDS = {
  am: [['a', 'a'], ['m', 'm']],
  see: [['s', 's'], ['e', 'ee'], ['e', null]],
  sam: [['s', 's'], ['a', 'a'], ['m', 'm']],
  sat: [['s', 's'], ['a', 'a'], ['t', 't']],
  cat: [['c', 'k'], ['a', 'a'], ['t', 't']],
};
