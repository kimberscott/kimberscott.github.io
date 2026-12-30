/* The questions to check, and an independent way to work out their sound. */

import { seededRandom } from '../../../public/files/music-match/engine/random.js';
import { MODES, makeQuestion } from '../../../public/files/music-match/engine/questions.js';

const PER_SETTING = 250;
export const LEVELS = [1, 2, 3, 4];

/** Every pair of levels in one mode, many times over. The seeds are fixed, so a failure can be repeated. */
export const questionsFor = (mode) =>
  LEVELS.flatMap((pitchLevel) => LEVELS.map((rhythmLevel) => ({ mode, pitchLevel, rhythmLevel }))).flatMap((setting, s) =>
    Array.from({ length: PER_SETTING }, (_, i) => {
      const seed = (MODES.indexOf(mode) * 16 + s) * 100003 + i;
      return { setting, seed, ...makeQuestion(seededRandom(seed), setting) };
    })
  );

export const label = ({ setting, seed }) => `${JSON.stringify(setting)} seed ${seed}`;

export const pairs = (items) => items.flatMap((a, i) => items.slice(i + 1).map((b) => [a, b]));

/* A second way to work out the sound, sharing no code with the engine: play the bars one tick at a time. */
export const LETTER_SEMITONES = [0, 2, 4, 5, 7, 9, 11];
export function soundByTick({ rhythm, pitches }) {
  const ticks = [];
  let note = -1;
  let held = false;
  for (const { events, tie } of rhythm.bars.flat()) {
    events.forEach((event, i) => {
      for (let t = 0; t < Math.abs(event); t++) {
        const starts = event > 0 && t === 0 && !held;
        if (starts) note += 1;
        const pitch = pitches[note];
        const midi = event > 0 ? 60 + 12 * Math.floor(pitch.step / 7) + LETTER_SEMITONES[pitch.step % 7] + pitch.alter : null;
        ticks.push({ starts, midi });
      }
      held = tie && i === events.length - 1;
    });
  }
  const notes = [];
  ticks.forEach(({ starts, midi }, onset) => {
    if (starts) notes.push({ onset, duration: 1, midi });
    else if (midi !== null) notes.at(-1).duration += 1;
  });
  return { notes, length: ticks.length };
}
