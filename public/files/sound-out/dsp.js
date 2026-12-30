// Turns recordings into playable sounds. Works on plain sample arrays, with no
// browser APIs, so tools/sound-out/ can use and test it too.

const rms = (x, from = 0, to = x.length) => {
  let sum = 0;
  for (let i = from; i < to; i++) sum += x[i] * x[i];
  return Math.sqrt(sum / Math.max(1, to - from));
};

export function removeRumble(x) {
  const y = new Float32Array(x.length);
  for (let i = 1; i < x.length; i++) y[i] = x[i] - x[i - 1] + 0.995 * y[i - 1];
  return y;
}

// Finds the stretch of sound around the loudest moment, as [from, to) samples.
// Dips shorter than gapMs count as part of the sound.
function soundingPart(x, rate, threshold, gapMs) {
  const size = Math.round(rate * 0.005);
  const levels = [];
  for (let i = 0; i + size <= x.length; i += size) levels.push(rms(x, i, i + size));
  const peak = levels.reduce((best, v, i) => (v > levels[best] ? i : best), 0);
  const limit = levels[peak] * threshold;
  const maxGap = gapMs / 5;
  const reach = (step) => {
    let edge = peak;
    for (let i = peak; i >= 0 && i < levels.length && Math.abs(i - edge) <= maxGap; i += step) {
      if (levels[i] >= limit) edge = i;
    }
    return edge;
  };
  return [reach(-1) * size, (reach(1) + 1) * size];
}

// Evens out slow changes in loudness, so the loop does not pulse.
function evenLevel(x, rate, level) {
  const half = Math.round(rate * 0.06);
  const sums = new Float64Array(x.length + 1);
  for (let i = 0; i < x.length; i++) sums[i + 1] = sums[i] + x[i] * x[i];
  return x.map((v, i) => {
    const from = Math.max(0, i - half);
    const to = Math.min(x.length, i + half);
    return (v * level) / Math.sqrt((sums[to] - sums[from]) / (to - from) + 1e-9);
  });
}

// How alike two stretches of x are, from -1 to 1.
export function similarity(x, a, b, length) {
  let ab = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < length; i++) {
    ab += x[a + i] * x[b + i];
    aa += x[a + i] ** 2;
    bb += x[b + i] ** 2;
  }
  return ab / Math.sqrt(aa * bb + 1e-12);
}

const MAX_PEAK = 0.9; // Loops louder than this could distort when they overlap.

export function peakOf(x) {
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  return peak;
}

export function scaleToPeak(x, peak) {
  const scale = peak / Math.max(peakOf(x), 1e-6);
  return x.map((v) => v * scale);
}

// The part of a held sound where it can be heard, from samples without rumble.
export const heldPart = (clean, rate) => soundingPart(clean, rate, 0.2, 60);

// Makes a loop from the steady middle of a held sound. The samples just after
// the loop's end are blended into its beginning, so the last sample leads into
// the first as it did in the recording. The exact length is chosen so the wave
// lines up at the join.
export function makeLoop(recording, rate, { loopMs, level }) {
  const clean = removeRumble(recording);
  const [from, to] = heldPart(clean, rate);
  // Leave out the start and end, where the mouth is still moving.
  const edge = Math.round((to - from) * 0.15);
  const x = evenLevel(clean.subarray(from + edge, to - edge), rate, level);

  const search = Math.round(Math.min(rate * 0.015, x.length / 10));
  const blend = Math.round(Math.min(rate * 0.06, x.length / 5, (loopMs / 1000) * rate * 0.4));
  const target = Math.min(
    Math.round((loopMs / 1000) * rate),
    x.length - blend - search,
  );
  const spare = x.length - blend - search - target;

  let best = { score: -Infinity };
  for (const position of [0.5, 0.35, 0.65, 0.2, 0.8]) {
    const start = Math.floor(spare * position);
    for (let length = target - search; length <= target + search; length++) {
      const score = similarity(x, start, start + length, blend);
      if (score > best.score) best = { score, start, length };
    }
  }

  const { score, start, length } = best;
  const loop = x.slice(start, start + length);
  for (let i = 0; i < blend; i++) {
    const up = i / blend;
    const down = 1 - up;
    // Keeps loudness constant through the blend, however alike the two sides are.
    const scale = 1 / Math.sqrt(up * up + down * down + 2 * up * down * Math.max(0, score));
    loop[i] = (x[start + i] * up + x[start + length + i] * down) * scale;
  }
  return peakOf(loop) > MAX_PEAK ? scaleToPeak(loop, MAX_PEAK) : loop;
}

// The middle of a held sound, long enough to make any loop from.
export function steadyPart(recording, rate, seconds) {
  const [from, to] = heldPart(removeRumble(recording), rate);
  const length = Math.min(to - from, Math.round(seconds * rate));
  const start = from + Math.floor((to - from - length) / 2);
  return recording.slice(start, start + length);
}

function trim(recording, rate, { threshold, gapMs, maxMs, peak }) {
  const clean = removeRumble(recording);
  const [from, to] = soundingPart(clean, rate, threshold, gapMs);
  const lead = Math.round(rate * 0.005);
  const start = Math.max(0, from - lead);
  const end = Math.min(clean.length, to + lead, start + Math.round((rate * maxMs) / 1000));
  const clip = clean.slice(start, end);
  const fadeIn = Math.round(rate * 0.003);
  const fadeOut = Math.min(Math.round(rate * 0.03), Math.floor(clip.length / 2));
  for (let i = 0; i < fadeIn && i < clip.length; i++) clip[i] *= i / fadeIn;
  for (let i = 0; i < fadeOut; i++) clip[clip.length - 1 - i] *= i / fadeOut;
  return scaleToPeak(clip, peak);
}

export const makeQuick = (recording, rate) =>
  trim(recording, rate, { threshold: 0.08, gapMs: 40, maxMs: 300, peak: 0.6 });

export const makeWord = (recording, rate) =>
  trim(recording, rate, { threshold: 0.04, gapMs: 200, maxMs: 2000, peak: 0.7 });
