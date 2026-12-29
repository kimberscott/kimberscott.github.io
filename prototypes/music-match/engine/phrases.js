/* Makes rhythms and melodies that follow some simple rules of tune writing. */

import { CELLS, PITCH_LEVELS, RHYTHM_LEVELS } from './levels.js';
import { pick, pickWeighted } from './random.js';
import {
  TICKS_PER_BEAT, attacks, degreeOf, inKey, lengthOf, letterOf, midiOf, ticksPerBar,
} from './theory.js';

/* The treble staff with one ledger line each side: C4 to A5. */
export const LOWEST_STEP = 0;
export const HIGHEST_STEP = 12;

/* ---- Rhythm ---- */

const cellsAt = (tick, room, meter, level) =>
  CELLS.filter(
    (cell) =>
      cell.level <= level &&
      lengthOf(cell.events) <= room &&
      (!cell.starts || cell.starts(tick / TICKS_PER_BEAT, meter[0]))
  );

const toCell = ({ events }) => ({ events, tie: false });

const fillings = new Map();

/** Every way to fill part of a bar with cells from this level. The result is shared: don't change it. */
export function waysToFill(tick, room, meter, level) {
  if (room === 0) return [[]];
  const about = `${tick} ${room} ${meter[0]} ${level}`;
  if (!fillings.has(about)) {
    fillings.set(about, cellsAt(tick, room, meter, level).flatMap((cell) => {
      const length = lengthOf(cell.events);
      return waysToFill(tick + length, room - length, meter, level).map((rest) => [toCell(cell), ...rest]);
    }));
  }
  return fillings.get(about);
}

/** Starts on a note, ends on a plain note of a beat or more, and has only a few separate rests. */
export function isGoodRhythm({ bars }) {
  const { events: ending } = bars.at(-1).at(-1);
  if (bars[0][0].events[0] < 0 || ending.length > 1 || ending[0] < TICKS_PER_BEAT) return false;
  const cells = bars.flat();
  const events = cells.flatMap((cell) => cell.events);
  return (
    events.filter((ticks) => ticks < 0).length <= 2 &&
    events.every((ticks, i) => ticks > 0 || events[i + 1] > 0) &&
    cells.every((cell, i) => !cell.tie || (cell.events.at(-1) > 0 && cells[i + 1]?.events[0] > 0))
  );
}

function randomBar(random, meter, level) {
  const bar = [];
  for (let tick = 0; tick < ticksPerBar(meter);) {
    const cell = pickWeighted(
      random,
      cellsAt(tick, ticksPerBar(meter) - tick, meter, level),
      (option) => option.weight * (option.level === level ? 1.5 : 1)
    );
    bar.push(toCell(cell));
    tick += lengthOf(cell.events);
  }
  return bar;
}

/** Ties a note over a bar line, or over the middle of a 4/4 bar, where one note would be hard to read. */
function addTie(random, rhythm) {
  const spots = [];
  rhythm.bars.forEach((bar, b) => {
    let tick = 0;
    bar.forEach((cell, c) => {
      tick += lengthOf(cell.events);
      const overBarLine = c === bar.length - 1;
      const next = overBarLine ? rhythm.bars[b + 1]?.[0] : bar[c + 1];
      const last = cell.events.at(-1);
      if (!next || last < 2 || next.events[0] < 2) return;
      // A tied note alone in its bar would leave the phrase ending on a bar with nothing new in it.
      if (overBarLine && rhythm.bars[b + 1].length === 1) return;
      if (overBarLine || (last === 2 && rhythm.meter[0] === 4 && tick === 8)) spots.push(cell);
    });
  });
  if (spots.length) pick(random, spots).tie = true;
}

export function randomRhythm(random, meter, barCount, level) {
  for (;;) {
    const bars = [randomBar(random, meter, level)];
    while (bars.length < barCount) {
      bars.push(
        random() < 0.35
          ? bars[bars.length % 2 === 0 ? bars.length - 2 : 0].map((cell) => ({ ...cell }))
          : randomBar(random, meter, level)
      );
    }
    const rhythm = { meter, bars };
    if (RHYTHM_LEVELS[level].ties && random() < 0.4) addTie(random, rhythm);
    if (isGoodRhythm(rhythm)) return rhythm;
  }
}

/** Tries several rhythms and keeps one whose number of notes is in range, or as near as possible. */
export function rhythmWithNotes(random, meter, barCount, level, [fewest, most], mustShowLevel) {
  let best = null;
  let bestMiss = Infinity;
  for (let i = 0; i < 80 && bestMiss > 0; i++) {
    const rhythm = randomRhythm(random, meter, barCount, level);
    const count = attacks(rhythm).length;
    const miss =
      Math.max(0, fewest - count, count - most) +
      (mustShowLevel && !showsLevel(rhythm, level) ? 0.5 : 0);
    if (miss < bestMiss) [best, bestMiss] = [rhythm, miss];
  }
  return best;
}

const showsLevel = (rhythm, level) => {
  const fresh = CELLS.filter((cell) => cell.level === level).map((cell) => String(cell.events));
  return rhythm.bars.flat().some((cell) => fresh.includes(String(cell.events)));
};

/* ---- Melody ---- */

const isTonicChord = (step, key) => [0, 2, 4].includes(degreeOf(step, key));

const isRaised = (pitch, key) => pitch.alter > inKey(pitch.step, key).alter;

/** Sizes in semitones of the plain intervals, by number of steps. This leaves out tritones and sevenths. */
const PLAIN_INTERVALS = { 0: [0, 1], 1: [1, 2], 2: [3, 4], 3: [5], 4: [7], 5: [8, 9], 7: [12] };

function isGoodMove(from, to, level) {
  const steps = Math.abs(to.step - from.step);
  const semitones = Math.abs(midiOf(to) - midiOf(from));
  return Boolean(PITCH_LEVELS[level].moves[steps]) && PLAIN_INTERVALS[steps].includes(semitones);
}

export function isGoodMelody(pitches, key, level) {
  const steps = pitches.map(({ step }) => step);
  const low = Math.min(...steps);
  const high = Math.max(...steps);
  return (
    low >= LOWEST_STEP &&
    high <= HIGHEST_STEP &&
    high - low <= PITCH_LEVELS[level].span &&
    new Set(steps).size >= 3 &&
    pitches.every((pitch, i) => i === 0 || isGoodMove(pitches[i - 1], pitch, level)) &&
    steps.every((step, i) => i < 2 || !(step === steps[i - 1] && step === steps[i - 2])) &&
    // A raised note leads up to the next one.
    pitches.every((pitch, i) => !isRaised(pitch, key) || steps[i + 1] === pitch.step + 1)
  );
}

/** Raises the seventh of a minor key where it leads to the tonic. */
function raiseLeadingNotes(pitches, key) {
  pitches.forEach((pitch, i) => {
    if (key.minor && degreeOf(pitch.step, key) === 6 && pitches[i + 1]?.step === pitch.step + 1) {
      if (i === 0 || degreeOf(pitches[i - 1].step, key) !== 5) pitch.alter += 1;
    }
  });
}

/** Raises one note that moves up by a whole step, as in G F♯ G. */
function addChromaticNote(random, pitches) {
  const spots = pitches.filter((pitch, i) => {
    const next = pitches[i + 1];
    const previous = pitches[i - 1];
    return (
      previous && next &&
      next.step === pitch.step + 1 &&
      midiOf(next) - midiOf(pitch) === 2 &&
      (previous.step === next.step || previous.step === pitch.step) &&
      pitch.alter < 1 &&
      !(pitch.alter === 0 && [2, 6].includes(letterOf(pitch.step)))
    );
  });
  if (spots.length) pick(random, spots).alter += 1;
}

/** One pitch for each note of the rhythm. */
export function randomMelody(random, key, rhythm, level) {
  const { reach, moves, accidentals } = PITCH_LEVELS[level];
  const struck = attacks(rhythm);
  for (;;) {
    const tonics = [key.tonic, key.tonic + 7].filter((step) => step <= 8);
    const tonic = pick(random, tonics);
    const [below, above] = pick(random, reach);
    const low = Math.max(LOWEST_STEP, tonic + below);
    const high = Math.min(HIGHEST_STEP, tonic + above);
    const range = Array.from({ length: high - low + 1 }, (_, i) => low + i);

    const steps = [pick(random, range.filter((step) => isTonicChord(step, key)))];
    while (steps.length < struck.length - 1) {
      const at = steps.at(-1);
      const lastMove = steps.length > 1 ? at - steps.at(-2) : 0;
      const onBeat = struck[steps.length].onset % TICKS_PER_BEAT === 0;
      steps.push(
        pickWeighted(random, range, (step) => {
          const move = step - at;
          let weight = moves[Math.abs(move)] ?? 0;
          if (onBeat && isTonicChord(step, key)) weight *= 2.5;
          // Skips sound settled between notes of the chord.
          if (Math.abs(move) >= 2 && !(isTonicChord(step, key) && isTonicChord(at, key))) weight *= 0.4;
          // After a leap, turn back by step; otherwise tend to keep going.
          if (Math.abs(lastMove) >= 3) weight *= Math.abs(move) === 1 && move * lastMove < 0 ? 4 : 0.3;
          else if (move * lastMove > 0) weight *= 1.4;
          if (degreeOf(at, key) === 6 && move === 1) weight *= 4;
          if (move === 0 && lastMove === 0) weight *= 0.2;
          return weight;
        })
      );
    }
    // Close on the tonic most of the time, reached by step, or by a fall from the fifth.
    const at = steps.at(-1);
    const endings = range.filter((step) => {
      const move = Math.abs(step - at);
      if (degreeOf(step, key) === 0) return move === 1 || move === 2 || (move === 4 && step < at);
      return random() < 0.2 && isTonicChord(step, key) && move >= 1 && move <= 2;
    });
    if (!endings.length) continue;
    steps.push(pick(random, endings));

    const pitches = steps.map((step) => inKey(step, key));
    raiseLeadingNotes(pitches, key);
    if (accidentals && random() < 0.6) addChromaticNote(random, pitches);
    if (isGoodMelody(pitches, key, level)) return pitches;
  }
}
