/*
 * What a phrase is, and what it sounds like.
 *
 * Time is counted in whole ticks, four to a quarter note, so nothing is rounded.
 *
 * Pitch:  { step, alter }  step counts letter names up from middle C (C4 = 0, D4 = 1, C5 = 7);
 *                          alter is -1 for flat, 0 for natural, 1 for sharp.
 * Rhythm: { meter, bars }  each bar is a list of cells { events, tie }. An event is a number of
 *                          ticks, negative for a rest. `tie` joins a cell's last note to the
 *                          first note of the next cell.
 * Phrase: { key, rhythm, pitches }  one pitch per note struck; tied notes share one.
 */

export const TICKS_PER_BEAT = 4;

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const SEMITONES = [0, 2, 4, 5, 7, 9, 11];
const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6];
const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3];

/** `fifths` is the number of sharps in the key signature, or minus the number of flats. */
export const KEYS = {
  C: { name: 'C major', tonic: 0, fifths: 0, minor: false },
  G: { name: 'G major', tonic: 4, fifths: 1, minor: false },
  F: { name: 'F major', tonic: 3, fifths: -1, minor: false },
  D: { name: 'D major', tonic: 1, fifths: 2, minor: false },
  Bb: { name: 'B♭ major', tonic: 6, fifths: -2, minor: false },
  Am: { name: 'A minor', tonic: 5, fifths: 0, minor: true },
  Em: { name: 'E minor', tonic: 2, fifths: 1, minor: true },
  Dm: { name: 'D minor', tonic: 1, fifths: -1, minor: true },
};

export const letterOf = (step) => ((step % 7) + 7) % 7;

export const degreeOf = (step, key) => letterOf(step - key.tonic);

/** Letters changed by the key signature, in the order they are written. */
export const signatureLetters = (key) =>
  key.fifths >= 0 ? SHARP_ORDER.slice(0, key.fifths) : FLAT_ORDER.slice(0, -key.fifths);

export const alterInKey = (step, key) =>
  signatureLetters(key).includes(letterOf(step)) ? Math.sign(key.fifths) : 0;

export const inKey = (step, key) => ({ step, alter: alterInKey(step, key) });

export const midiOf = ({ step, alter }) =>
  60 + 12 * Math.floor(step / 7) + SEMITONES[letterOf(step)] + alter;

export const pitchName = ({ step, alter }) =>
  LETTERS[letterOf(step)] + { '-1': '♭', 0: '', 1: '♯' }[alter];

export const ticksPerBar = (meter) => meter[0] * TICKS_PER_BEAT;

export const lengthOf = (events) => events.reduce((sum, ticks) => sum + Math.abs(ticks), 0);

/**
 * Every written note and rest in order: { bar, onset, ticks, rest, note, tiedFrom, tiedTo }.
 * Onsets count from the start of the phrase. `note` numbers the notes struck, so a tied
 * continuation has the same number as the note it continues.
 */
export function writtenEvents(rhythm) {
  const written = [];
  let note = -1;
  let tied = false;
  rhythm.bars.forEach((cells, bar) => {
    let onset = bar * ticksPerBar(rhythm.meter);
    for (const { events, tie } of cells) {
      events.forEach((ticks, i) => {
        const rest = ticks < 0;
        if (!rest && !tied) note += 1;
        const tiedTo = Boolean(tie) && i === events.length - 1;
        written.push({ bar, onset, ticks: Math.abs(ticks), rest, note: rest ? null : note, tiedFrom: tied, tiedTo });
        tied = tiedTo;
        onset += Math.abs(ticks);
      });
    }
  });
  return written;
}

/** The notes struck, as { onset, duration }, with ties joined. */
export function attacks(rhythm) {
  const struck = [];
  for (const { rest, tiedFrom, onset, ticks } of writtenEvents(rhythm)) {
    if (rest) continue;
    if (tiedFrom) struck.at(-1).duration += ticks;
    else struck.push({ onset, duration: ticks });
  }
  return struck;
}

/** What the phrase plays: { onset, duration, midi } for each note. */
export const timedNotes = ({ rhythm, pitches }) =>
  attacks(rhythm).map((attack, i) => ({ ...attack, midi: midiOf(pitches[i]) }));

/**
 * What a listener can rely on: when each note starts, and how far it is from the first note.
 * Two phrases with the same value count as the same sound. This leaves out
 *  - how long each note is held, as a half note and a quarter note with a rest are hard to tell apart;
 *  - the pitch of the whole phrase, as few people can tell C D E from F G A without a reference.
 */
export function heardAs(phrase) {
  const notes = timedNotes(phrase);
  return notes.map(({ onset, midi }) => `${onset}:${midi - notes[0].midi}`).join(' ');
}
