// Every word the page can use, as [letters, sound] pairs in order.
// null means the letters are silent. Sound names are those in sounds.js, plus
// 'uh' and 'z' for the exceptions. 'th' is the voiced sound in "this".
//
// Everything else (blends, quick starts, which sounds a word needs) is worked
// out from these pairs, so each pair must be how the word is really said.
// Words have one syllable.
export const WORDS = {
  // Short a
  am: [['a', 'a'], ['m', 'm']],
  at: [['a', 'a'], ['t', 't']],
  add: [['a', 'a'], ['d', 'd'], ['d', null]],
  sat: [['s', 's'], ['a', 'a'], ['t', 't']],
  mat: [['m', 'm'], ['a', 'a'], ['t', 't']],
  rat: [['r', 'r'], ['a', 'a'], ['t', 't']],
  cat: [['c', 'k'], ['a', 'a'], ['t', 't']],
  sad: [['s', 's'], ['a', 'a'], ['d', 'd']],
  mad: [['m', 'm'], ['a', 'a'], ['d', 'd']],
  dad: [['d', 'd'], ['a', 'a'], ['d', 'd']],
  ram: [['r', 'r'], ['a', 'a'], ['m', 'm']],
  dam: [['d', 'd'], ['a', 'a'], ['m', 'm']],
  sack: [['s', 's'], ['a', 'a'], ['c', 'k'], ['k', null]],
  tack: [['t', 't'], ['a', 'a'], ['c', 'k'], ['k', null]],
  rack: [['r', 'r'], ['a', 'a'], ['c', 'k'], ['k', null]],
  that: [['th', 'th'], ['a', 'a'], ['t', 't']],
  mass: [['m', 'm'], ['a', 'a'], ['s', 's'], ['s', null]],
  sam: [['s', 's'], ['a', 'a'], ['m', 'm']],

  // Short i
  it: [['i', 'i'], ['t', 't']],
  sit: [['s', 's'], ['i', 'i'], ['t', 't']],
  rid: [['r', 'r'], ['i', 'i'], ['d', 'd']],
  did: [['d', 'd'], ['i', 'i'], ['d', 'd']],
  dim: [['d', 'd'], ['i', 'i'], ['m', 'm']],
  rim: [['r', 'r'], ['i', 'i'], ['m', 'm']],
  mid: [['m', 'm'], ['i', 'i'], ['d', 'd']],
  miss: [['m', 'm'], ['i', 'i'], ['s', 's'], ['s', null]],
  mitt: [['m', 'm'], ['i', 'i'], ['t', 't'], ['t', null]],
  sick: [['s', 's'], ['i', 'i'], ['c', 'k'], ['k', null]],
  tick: [['t', 't'], ['i', 'i'], ['c', 'k'], ['k', null]],
  this: [['th', 'th'], ['i', 'i'], ['s', 's']],

  // Long e
  me: [['m', 'm'], ['e', 'ee']],
  see: [['s', 's'], ['e', 'ee'], ['e', null]],
  sea: [['s', 's'], ['e', 'ee'], ['a', null]],
  eat: [['e', 'ee'], ['a', null], ['t', 't']],
  seat: [['s', 's'], ['e', 'ee'], ['a', null], ['t', 't']],
  meat: [['m', 'm'], ['e', 'ee'], ['a', null], ['t', 't']],
  meet: [['m', 'm'], ['e', 'ee'], ['e', null], ['t', 't']],
  seed: [['s', 's'], ['e', 'ee'], ['e', null], ['d', 'd']],
  seem: [['s', 's'], ['e', 'ee'], ['e', null], ['m', 'm']],
  team: [['t', 't'], ['e', 'ee'], ['a', null], ['m', 'm']],
  tea: [['t', 't'], ['e', 'ee'], ['a', null]],
  read: [['r', 'r'], ['e', 'ee'], ['a', null], ['d', 'd']],
  reed: [['r', 'r'], ['e', 'ee'], ['e', null], ['d', 'd']],
  deed: [['d', 'd'], ['e', 'ee'], ['e', null], ['d', 'd']],
  seam: [['s', 's'], ['e', 'ee'], ['a', null], ['m', 'm']],
  tee: [['t', 't'], ['e', 'ee'], ['e', null]],

  // Blend at the start
  tree: [['t', 't'], ['r', 'r'], ['e', 'ee'], ['e', null]],
  treat: [['t', 't'], ['r', 'r'], ['e', 'ee'], ['a', null], ['t', 't']],
  trick: [['t', 't'], ['r', 'r'], ['i', 'i'], ['c', 'k'], ['k', null]],
  track: [['t', 't'], ['r', 'r'], ['a', 'a'], ['c', 'k'], ['k', null]],
  trim: [['t', 't'], ['r', 'r'], ['i', 'i'], ['m', 'm']],
  tram: [['t', 't'], ['r', 'r'], ['a', 'a'], ['m', 'm']],
  stick: [['s', 's'], ['t', 't'], ['i', 'i'], ['c', 'k'], ['k', null]],
  stack: [['s', 's'], ['t', 't'], ['a', 'a'], ['c', 'k'], ['k', null]],
  steam: [['s', 's'], ['t', 't'], ['e', 'ee'], ['a', null], ['m', 'm']],
  street: [['s', 's'], ['t', 't'], ['r', 'r'], ['e', 'ee'], ['e', null], ['t', 't']],
  stream: [['s', 's'], ['t', 't'], ['r', 'r'], ['e', 'ee'], ['a', null], ['m', 'm']],
  cream: [['c', 'k'], ['r', 'r'], ['e', 'ee'], ['a', null], ['m', 'm']],
  crack: [['c', 'k'], ['r', 'r'], ['a', 'a'], ['c', 'k'], ['k', null]],
  scream: [['s', 's'], ['c', 'k'], ['r', 'r'], ['e', 'ee'], ['a', null], ['m', 'm']],
  dream: [['d', 'd'], ['r', 'r'], ['e', 'ee'], ['a', null], ['m', 'm']],
  smack: [['s', 's'], ['m', 'm'], ['a', 'a'], ['c', 'k'], ['k', null]],

  // Blend at the end
  its: [['i', 'i'], ['t', 't'], ['s', 's']],
  act: [['a', 'a'], ['c', 'k'], ['t', 't']],
  cast: [['c', 'k'], ['a', 'a'], ['s', 's'], ['t', 't']],
  mast: [['m', 'm'], ['a', 'a'], ['s', 's'], ['t', 't']],
  mist: [['m', 'm'], ['i', 'i'], ['s', 's'], ['t', 't']],
  east: [['e', 'ee'], ['a', null], ['s', 's'], ['t', 't']],
  cats: [['c', 'k'], ['a', 'a'], ['t', 't'], ['s', 's']],
  rats: [['r', 'r'], ['a', 'a'], ['t', 't'], ['s', 's']],
  mats: [['m', 'm'], ['a', 'a'], ['t', 't'], ['s', 's']],
  seats: [['s', 's'], ['e', 'ee'], ['a', null], ['t', 't'], ['s', 's']],
  eats: [['e', 'ee'], ['a', null], ['t', 't'], ['s', 's']],
  meets: [['m', 'm'], ['e', 'ee'], ['e', null], ['t', 't'], ['s', 's']],
  sits: [['s', 's'], ['i', 'i'], ['t', 't'], ['s', 's']],
  acts: [['a', 'a'], ['c', 'k'], ['t', 't'], ['s', 's']],
  sacks: [['s', 's'], ['a', 'a'], ['c', 'k'], ['k', null], ['s', 's']],
  ticks: [['t', 't'], ['i', 'i'], ['c', 'k'], ['k', null], ['s', 's']],

  // Blends at both ends
  treats: [['t', 't'], ['r', 'r'], ['e', 'ee'], ['a', null], ['t', 't'], ['s', 's']],
  tricks: [['t', 't'], ['r', 'r'], ['i', 'i'], ['c', 'k'], ['k', null], ['s', 's']],
  tracks: [['t', 't'], ['r', 'r'], ['a', 'a'], ['c', 'k'], ['k', null], ['s', 's']],
  sticks: [['s', 's'], ['t', 't'], ['i', 'i'], ['c', 'k'], ['k', null], ['s', 's']],
  streets: [['s', 's'], ['t', 't'], ['r', 'r'], ['e', 'ee'], ['e', null], ['t', 't'], ['s', 's']],
  strict: [['s', 's'], ['t', 't'], ['r', 'r'], ['i', 'i'], ['c', 'k'], ['t', 't']],

  // Exceptions
  the: [['th', 'th'], ['e', 'uh']],
  is: [['i', 'i'], ['s', 'z']],
  a: [['a', 'uh']],
};
