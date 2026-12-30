/*
 * Makes a question: a few phrases that all sound different, one of which is played.
 *
 * The phrase to play is drawn at random once all the choices exist. If the wrong answers were
 * made from the right one, the right one would be the choice most like all the others, and
 * could be picked without listening.
 */

import { KEYS, attacks, degreeOf, heardAs, inKey, lengthOf, midiOf, pitchName, TICKS_PER_BEAT } from './theory.js';
import { PITCH_LEVELS, RHYTHM_LEVELS } from './levels.js';
import { isGoodMelody, isGoodRhythm, randomMelody, randomRhythm, rhythmWithNotes, waysToFill } from './phrases.js';
import { between, pick, shuffled } from './random.js';

export const MODES = ['pitch', 'rhythm', 'both'];
const METERS = [[2, 4], [3, 4], [4, 4]];
const TRIES = 60;

/** How far to move a note, in steps, when the change should be easy to hear. */
const NOTE_MOVES = [-3, -2, -1, 1, 2, 3];

/* ---- Changing a melody ---- */

const direction = (pitches) => pitches.slice(1).map((pitch, i) => Math.sign(midiOf(pitch) - midiOf(pitches[i])));

/** How many moves between notes go a different way: up, down or level. */
export const shapeDifference = (a, b) => {
  const other = direction(b);
  return direction(a).filter((way, i) => way !== other[i]).length;
};

export const notesChanged = (a, b) => a.filter((pitch, i) => midiOf(pitch) !== midiOf(b[i])).length;

const hasClearlyDifferentShape = (a, b) => shapeDifference(a, b) >= Math.max(2, 0.4 * (a.length - 1));

/** Ends on a note of the tonic chord, or on the second as an unfinished ending. */
const hasGoodEnding = (pitches, key) => [0, 1, 2, 4].includes(degreeOf(pitches.at(-1).step, key));

const isUsable = (pitches, key, level) => isGoodMelody(pitches, key, level) && hasGoodEnding(pitches, key);

/** All melodies made by moving one note: by a single step, or by an amount that is easier to hear. */
function singleNoteChanges(pitches, key, level) {
  const byStep = PITCH_LEVELS[level].change === 'step';
  const sizes = byStep ? [-1, 1] : NOTE_MOVES;
  return pitches.flatMap((pitch, index) =>
    sizes
      .map((size) => {
        const changed = pitches.with(index, inKey(pitch.step + size, key));
        return { index, size, pitch: changed[index], changed };
      })
      .filter(({ size, changed }) =>
        isUsable(changed, key, level) &&
        (byStep || Math.abs(size) > 1 || shapeDifference(pitches, changed) > 0)
      )
  );
}

/** Moves two or three notes in a row, so that the shape changes. */
function changeRun(random, pitches, key, level) {
  const length = between(random, 2, 3);
  const start = between(random, 1, pitches.length - length);
  const changed = pitches.map((pitch, i) =>
    i < start || i >= start + length ? pitch : inKey(pitch.step + pick(random, NOTE_MOVES), key)
  );
  return isUsable(changed, key, level) && shapeDifference(pitches, changed) > 0 ? changed : null;
}

function otherMelody(random, pitches, key, rhythm, level) {
  const { change } = PITCH_LEVELS[level];
  if (change === 'note' || change === 'step') {
    const options = singleNoteChanges(pitches, key, level);
    return options.length ? pick(random, options).changed : null;
  }
  for (let i = 0; i < TRIES; i++) {
    if (change === 'run') {
      const other = changeRun(random, pitches, key, level);
      if (other) return other;
    } else {
      const other = randomMelody(random, key, rhythm, level);
      if (hasClearlyDifferentShape(pitches, other)) return other;
    }
  }
  return null;
}

function melodySet(random, pitches, key, rhythm, level) {
  const { change } = PITCH_LEVELS[level];
  if (change === 'note' || change === 'step') {
    // Two separate changes, each made or not, give four melodies.
    const options = shuffled(random, singleNoteChanges(pitches, key, level));
    for (const first of options) {
      for (const second of options) {
        if (first.index === second.index) continue;
        const both = first.changed.with(second.index, second.pitch);
        if (isUsable(both, key, level)) return [pitches, first.changed, second.changed, both];
      }
    }
    return null;
  }
  const isApart = change === 'shape' ? hasClearlyDifferentShape : (a, b) => notesChanged(a, b) >= 2;
  return collect(change === 'shape' ? 3 : 4, pitches, isApart, () =>
    otherMelody(random, pitches, key, rhythm, level)
  );
}

/* ---- Changing a rhythm ---- */

/** How many notes start at a different time, and by how many ticks in total. */
export function rhythmDifference(a, b) {
  const other = attacks(b);
  const shifts = attacks(a).map(({ onset }, i) => Math.abs(onset - other[i].onset));
  return { moved: shifts.filter(Boolean).length, ticks: shifts.reduce((sum, shift) => sum + shift, 0) };
}

const countAttacks = (rhythm) => attacks(rhythm).length;

/** Replaces the cells numbered `from` to `to` in one bar. */
const rewrite = (rhythm, { bar, from, to, cells }) => ({
  ...rhythm,
  bars: rhythm.bars.with(bar, rhythm.bars[bar].toSpliced(from, to - from + 1, ...cells)),
});

/** All rhythms made by rewriting a short stretch of one bar with the same number of notes. */
function localRhythmChanges(rhythm, level) {
  const { window, shift } = RHYTHM_LEVELS[level];
  const count = countAttacks(rhythm);
  const changes = [];
  rhythm.bars.forEach((bar, b) => {
    let tick = 0;
    bar.forEach((firstCell, from) => {
      let room = 0;
      for (let to = from; to < bar.length; to++) {
        room += lengthOf(bar[to].events);
        const before = from > 0 ? bar[from - 1] : rhythm.bars[b - 1]?.at(-1);
        if (room > window || bar[to].tie || before?.tie) break;
        for (const cells of waysToFill(tick, room, rhythm.meter, level)) {
          const change = { bar: b, from, to, cells };
          const changed = rewrite(rhythm, change);
          if (!isGoodRhythm(changed) || countAttacks(changed) !== count) continue;
          const { ticks } = rhythmDifference(rhythm, changed);
          if (ticks >= shift[0] && ticks <= shift[1]) changes.push({ ...change, changed });
        }
      }
      tick += lengthOf(firstCell.events);
    });
  });
  return changes;
}

const areFarApart = (a, b) => {
  const { moved, ticks } = rhythmDifference(a, b);
  return moved >= 2 && ticks >= 2 * TICKS_PER_BEAT;
};

function otherRhythm(random, rhythm, level) {
  if (RHYTHM_LEVELS[level].change !== 'whole') {
    const options = localRhythmChanges(rhythm, level);
    return options.length ? pick(random, options).changed : null;
  }
  for (let i = 0; i < TRIES; i++) {
    const other = randomRhythm(random, rhythm.meter, rhythm.bars.length, level);
    if (countAttacks(other) === countAttacks(rhythm) && areFarApart(rhythm, other)) return other;
  }
  return null;
}

function rhythmSet(random, rhythm, level) {
  const { change } = RHYTHM_LEVELS[level];
  if (change === 'whole') {
    return collect(3, rhythm, areFarApart, () => otherRhythm(random, rhythm, level));
  }
  const options = localRhythmChanges(rhythm, level);
  if (!options.length) return null;
  if (change === 'stretch') {
    const isApart = (a, b) => rhythmDifference(a, b).ticks >= TICKS_PER_BEAT;
    return collect(4, rhythm, isApart, () => pick(random, options).changed);
  }
  // Two separate changes, each made or not, give four rhythms.
  const inOrder = shuffled(random, options);
  for (const first of inOrder) {
    for (const second of inOrder) {
      if (first.bar > second.bar || (first.bar === second.bar && first.to >= second.from)) continue;
      // The later stretch is already in, so the earlier one's cell numbers still hold.
      const both = rewrite(second.changed, first);
      if (isGoodRhythm(both)) return [rhythm, first.changed, second.changed, both];
    }
  }
  return null;
}

/* ---- Putting a question together ---- */

function collect(count, first, isApart, make) {
  const found = [first];
  for (let i = 0; i < TRIES && found.length < count; i++) {
    const next = make();
    if (next && found.every((item) => isApart(item, next))) found.push(next);
  }
  return found.length === count ? found : null;
}

function tryQuestion(random, { mode, pitchLevel, rhythmLevel }) {
  const key = KEYS[pick(random, PITCH_LEVELS[pitchLevel].keys)];
  const meter = pick(random, METERS);
  const barCount = pick(random, RHYTHM_LEVELS[rhythmLevel].bars[meter[0]]);
  const range = {
    pitch: PITCH_LEVELS[pitchLevel].notes,
    rhythm: RHYTHM_LEVELS[rhythmLevel].notes,
    both: (pitchLevel > rhythmLevel ? PITCH_LEVELS[pitchLevel] : RHYTHM_LEVELS[rhythmLevel]).notes,
  }[mode];
  const rhythm = rhythmWithNotes(random, meter, barCount, rhythmLevel, range, mode !== 'pitch');
  const pitches = randomMelody(random, key, rhythm, pitchLevel);

  let phrases = null;
  if (mode === 'pitch') {
    phrases = melodySet(random, pitches, key, rhythm, pitchLevel)?.map((melody) => ({ key, rhythm, pitches: melody }));
  } else if (mode === 'rhythm') {
    phrases = rhythmSet(random, rhythm, rhythmLevel)?.map((variant) => ({ key, rhythm: variant, pitches }));
  } else {
    const melody = otherMelody(random, pitches, key, rhythm, pitchLevel);
    const variant = otherRhythm(random, rhythm, rhythmLevel);
    if (melody && variant) {
      phrases = [rhythm, variant].flatMap((r) => [pitches, melody].map((p) => ({ key, rhythm: r, pitches: p })));
    }
  }
  return phrases && new Set(phrases.map(heardAs)).size === phrases.length ? phrases : null;
}

/** Returns { choices, answer }, where `answer` is the index of the phrase to play. */
export function makeQuestion(random, settings) {
  for (let i = 0; i < 500; i++) {
    const phrases = tryQuestion(random, settings);
    if (phrases) return { choices: shuffled(random, phrases), answer: between(random, 0, phrases.length - 1) };
  }
  throw new Error(`No question found for ${JSON.stringify(settings)}`);
}

/* ---- Explaining a wrong answer ---- */

/** Notes of `choice` that differ from `heard`, as { note, pitch, ticks }; ticks above 0 means later. */
export function differences(heard, choice) {
  const heardAttacks = attacks(heard.rhythm);
  return attacks(choice.rhythm)
    .map(({ onset }, note) => ({
      note,
      pitch: midiOf(choice.pitches[note]) - midiOf(heard.pitches[note]),
      ticks: onset - heardAttacks[note].onset,
    }))
    .filter(({ pitch, ticks }) => pitch || ticks);
}

const beats = (ticks) => {
  const whole = Math.floor(ticks / TICKS_PER_BEAT);
  const amount = `${whole || ''}${['', '¼', '½', '¾'][ticks % TICKS_PER_BEAT]}`;
  return `${amount} beat${ticks > TICKS_PER_BEAT ? 's' : ''}`;
};

const howMany = (changed, total) => (changed === total ? `All ${total} notes` : `${changed} of ${total} notes`);

export function describeDifferences(heard, choice) {
  const found = differences(heard, choice);
  if (!found.length) return 'This is what you heard.';
  const total = choice.pitches.length;
  const describe = (changes, whatDiffers, describeOne) =>
    changes.length > 2
      ? [`${howMany(changes.length, total)} ${whatDiffers}, starting with note ${changes[0].note + 1}.`]
      : changes.map(describeOne);
  return [
    ...describe(found.filter(({ pitch }) => pitch), 'have a different pitch', ({ note, pitch }) =>
      `Note ${note + 1} is ${pitchName(choice.pitches[note])}, ${pitch > 0 ? 'higher' : 'lower'} than the ${pitchName(heard.pitches[note])} you heard.`
    ),
    ...describe(found.filter(({ ticks }) => ticks), 'come at a different time', ({ note, ticks }) =>
      `Note ${note + 1} comes ${beats(Math.abs(ticks))} ${ticks > 0 ? 'later' : 'earlier'} than you heard.`
    ),
  ].join(' ');
}
