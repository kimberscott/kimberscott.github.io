// Finds problems with a recording that are worth recording it again for.
import { heldPart, peakOf, removeRumble } from '../../public/files/sound-out/dsp.js';
import { HOP_SECONDS, listen, steadyFrames } from './steady.js';

const QUIET = 0.03;
const CLIPPED = 0.985;
const EDGE_FRAMES = 3;
const SHORTEST_HELD = 1.5; // Seconds. Loops are made from the middle of this.
const SHORTEST_STRETCH = 0.8;
const LONGEST_QUICK = 0.25;
const MOST_FADING = 9; // dB

const average = (values) => values.reduce((a, b) => a + b, 0) / values.length;

// How much quieter the last part of a stretch is than its loudest part, in dB.
function fading(frames) {
  const third = Math.floor(frames.length / 3);
  const parts = [0, 1, 2].map((i) =>
    average(frames.slice(i * third, (i + 1) * third).map((f) => f.loudness)),
  );
  return Math.max(...parts) - parts[2];
}

// Returns a list of messages, empty if the recording looks fine. sound is the
// prompt's entry in SOUNDS, or undefined for a whole word.
export function findProblems(recording, rate, kind, sound) {
  const peak = peakOf(recording);
  if (peak < QUIET) return ['Very quiet. Move closer to the microphone.'];
  const problems = [];
  if (peak > CLIPPED) problems.push('Too loud, so it may crackle. Move back a little.');

  const heardSound = listen(recording, rate);
  const { frames, heard } = heardSound;
  if (heard.slice(0, EDGE_FRAMES).every(Boolean)) {
    problems.push('It began before recording did, so the start may be missing. Wait for “Now”.');
  }
  const holdsToTheEnd = kind === 'held' && !sound.end;
  if (!holdsToTheEnd && heard.slice(-EDGE_FRAMES).every(Boolean)) {
    problems.push('Something was still sounding when recording stopped, so the end may be missing.');
  }

  if (kind === 'quick') {
    let longest = 0;
    let run = 0;
    for (const h of heard) longest = Math.max(longest, (run = h ? run + 1 : 0));
    if (longest * HOP_SECONDS > LONGEST_QUICK) {
      problems.push('Long for a quick sound. Listen for an “uh” after it.');
    }
  } else if (kind !== 'word') {
    const steady = steadyFrames(heardSound);
    const steadySeconds = steady ? (steady.to - steady.from) * HOP_SECONDS : 0;
    if (kind === 'stretch' || sound.start || sound.end) {
      if (steadySeconds < SHORTEST_STRETCH) problems.push('Short. Stay on the sound for longer.');
    } else {
      const [from, to] = heldPart(removeRumble(recording), rate);
      if ((to - from) / rate < SHORTEST_HELD) problems.push('Short. Hold it for longer.');
      else if (steadySeconds < SHORTEST_HELD) {
        problems.push('Unsteady: the sound changes. Keep your mouth still.');
      } else if (fading(frames.slice(steady.from, steady.to)) > MOST_FADING) {
        problems.push('Unsteady: it fades away. Keep the same loudness.');
      }
    }
  }
  return problems;
}
