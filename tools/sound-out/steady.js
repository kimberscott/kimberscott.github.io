// Finds the steady stretch in a slowly said word, such as the vowel in
// "saaaad", by looking for the longest time its tone hardly changes.
import { peakOf, removeRumble } from '../../public/files/sound-out/dsp.js';

export const HOP_SECONDS = 0.01;
const SIZE = 1024;
const BANDS = 18;
const LOWEST = 120;
const HIGHEST = 8000;
const ABOVE_NOISE = 8; // dB
const TINY = 1e-7; // Keeps the logarithm of silence finite.
const NOTHING = 10 * Math.log10(BANDS * TINY) + 1; // dB
const EMPTY = 0.01; // A recording with a lower peak has only the room in it.
const MAX_CHANGE = 4; // dB, averaged over the bands
const SHORTEST_SECONDS = 0.15;
const MARGIN_SECONDS = 0.04;

const WINDOW = Float32Array.from(
  { length: SIZE },
  (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SIZE),
);

// The turns used at each step of the transform below.
const COS = Float64Array.from({ length: SIZE / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / SIZE));
const SIN = Float64Array.from({ length: SIZE / 2 }, (_, i) => Math.sin((2 * Math.PI * i) / SIZE));

// The power at each frequency in SIZE samples of x, starting at from.
function spectrum(x, from) {
  const re = new Float64Array(SIZE);
  const im = new Float64Array(SIZE);
  for (let i = 0, j = 0; i < SIZE; i++) {
    re[j] = x[from + i] * WINDOW[i];
    let bit = SIZE >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
  }
  for (let half = 1; half < SIZE; half *= 2) {
    for (let k = 0; k < half; k++) {
      const c = COS[(k * SIZE) / (half * 2)];
      const s = -SIN[(k * SIZE) / (half * 2)];
      for (let i = k; i < SIZE; i += half * 2) {
        const r = re[i + half] * c - im[i + half] * s;
        const m = re[i + half] * s + im[i + half] * c;
        re[i + half] = re[i] - r;
        im[i + half] = im[i] - m;
        re[i] += r;
        im[i] += m;
      }
    }
  }
  return re.subarray(0, SIZE / 2).map((v, i) => v * v + im[i] * im[i]);
}

// Band edges are evenly spaced to the ear: narrow when low, wide when high.
const toEar = (hz) => Math.log(1 + hz / 700);
const fromEar = (ear) => (Math.exp(ear) - 1) * 700;

// Each frame's loudness, and its tone: the balance between its bands. In dB.
function describe(x, rate) {
  const edges = Array.from({ length: BANDS + 1 }, (_, i) => {
    const ear = toEar(LOWEST) + ((toEar(HIGHEST) - toEar(LOWEST)) * i) / BANDS;
    return Math.round((fromEar(ear) * SIZE) / rate);
  });
  const hop = Math.round(rate * HOP_SECONDS);
  const frames = [];
  for (let from = 0; from + SIZE <= x.length; from += hop) {
    const power = spectrum(x, from);
    const bands = [];
    for (let b = 0; b < BANDS; b++) {
      let sum = 0;
      for (let i = edges[b]; i < edges[b + 1]; i++) sum += power[i];
      bands.push(sum / (edges[b + 1] - edges[b]) + TINY);
    }
    const db = bands.map((v) => 10 * Math.log10(v));
    const mean = db.reduce((a, b) => a + b) / BANDS;
    frames.push({
      loudness: 10 * Math.log10(bands.reduce((a, b) => a + b)),
      tone: db.map((v) => v - mean),
    });
  }
  return { frames, hop };
}

// Describes a recording for the functions here and in checks.js. heard says
// which frames are clearly louder than the room.
export function listen(recording, rate) {
  const { frames, hop } = describe(removeRumble(recording), rate);
  // Gaps with no sound at all, not even the room's, say nothing about the room.
  const sorted = frames
    .map((f) => f.loudness)
    .filter((loudness) => loudness > NOTHING)
    .sort((a, b) => a - b);
  // A recording with no silence in it has only the voice to go by.
  const room = Math.min(sorted[Math.floor(sorted.length * 0.1)], sorted.at(-1) - 30);
  const heard = frames.map((f) => f.loudness > room + ABOVE_NOISE);
  return { frames, heard, rate, toSamples: (frame) => frame * hop + SIZE / 2 };
}

// Finds the longest steady stretch, as frames { from, to }, or null.
export function steadyFrames({ frames, heard }) {
  let best = { from: 0, to: 0 };
  for (let seed = 0; seed < frames.length; seed += 3) {
    if (!heard[seed]) continue;
    // Grows both ways from the seed while new frames sound like those so far.
    let from = seed;
    let to = seed;
    const sum = new Float64Array(BANDS);
    const add = (i) => frames[i].tone.forEach((v, b) => (sum[b] += v));
    const fits = (i) => {
      if (!heard[i]) return false;
      let change = 0;
      for (let b = 0; b < BANDS; b++) change += Math.abs(frames[i].tone[b] - sum[b] / (to - from));
      return change / BANDS < MAX_CHANGE;
    };
    add(to++);
    for (let grew = true; grew; ) {
      grew = false;
      if (fits(to)) {
        add(to++);
        grew = true;
      }
      if (fits(from - 1)) {
        add(--from);
        grew = true;
      }
    }
    if (to - from > best.to - best.from) best = { from, to };
  }
  return (best.to - best.from) * HOP_SECONDS < SHORTEST_SECONDS ? null : best;
}

// Finds the part of a stretched word to use for a sound, as { start, end } in
// samples, or null. sound is its entry in SOUNDS: a sound that changes as it
// goes keeps its beginning or its glide as well as its steady part.
export function findStretch(recording, rate, sound) {
  if (peakOf(recording) < EMPTY) return null;
  const heardSound = listen(recording, rate);
  const steady = steadyFrames(heardSound);
  if (!steady) return null;
  const { heard, toSamples } = heardSound;
  let { from, to } = steady;
  if (sound.start) while (heard[from - 1]) from--;
  if (sound.end) while (heard[to]) to++;
  // The mouth is still moving where a steady stretch meets another sound.
  const margin = Math.round(rate * MARGIN_SECONDS);
  return {
    start: toSamples(from) + (sound.start ? 0 : margin),
    end: toSamples(to) - (sound.end ? 0 : margin),
  };
}
