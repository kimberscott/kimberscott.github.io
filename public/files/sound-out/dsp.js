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

// While one sound fades in (up, from 0 to 1) as another fades out (1 - up),
// scaling both by this keeps loudness constant, however alike (score) they are.
function blendScale(up, score) {
  const down = 1 - up;
  return 1 / Math.sqrt(up * up + down * down + 2 * up * down * Math.max(0, score));
}

// Finds the best place in x to loop: where the stretch of length blend at start
// is most like the one at start + length, so the wave lines up at the join.
function findLoop(x, rate, loopMs) {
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
  return { ...best, blend };
}

const limitPeak = (x) => (peakOf(x) > MAX_PEAK ? scaleToPeak(x, MAX_PEAK) : x);

// The start and end of a held sound, where the mouth is still moving.
const edgeOf = (from, to) => Math.round((to - from) * 0.15);

function loopBetween(clean, from, to, rate, { loopMs, level }) {
  const edge = edgeOf(from, to);
  const x = evenLevel(clean.subarray(from + edge, to - edge), rate, level);
  const { score, start, length, blend } = findLoop(x, rate, loopMs);
  const loop = x.slice(start, start + length);
  for (let i = 0; i < blend; i++) {
    const up = i / blend;
    loop[i] = (x[start + i] * up + x[start + length + i] * (1 - up)) * blendScale(up, score);
  }
  return loop;
}

// Makes a loop from the steady middle of a held sound. The samples just after
// the loop's end are blended into its beginning, so the last sample leads into
// the first as it did in the recording.
export function makeLoop(recording, rate, options) {
  const clean = removeRumble(recording);
  const [from, to] = heldPart(clean, rate);
  return limitPeak(loopBetween(clean, from, to, rate, options));
}

const EDGE_THRESHOLD = 0.08; // Low enough to keep a soft start or a fading end.
const fullPart = (clean, rate) => soundingPart(clean, rate, EDGE_THRESHOLD, 60);

function fadeEdges(x, fadeIn, fadeOut) {
  for (let i = 0; i < fadeIn && i < x.length; i++) x[i] *= i / fadeIn;
  for (let i = 0; i < fadeOut && i < x.length; i++) x[x.length - 1 - i] *= i / fadeOut;
  return x;
}

// For a sound that starts one way and settles (w). Returns the recording from
// its start, to be played once and then looped from loopStart to the end. The
// loop's end is blended into the samples just before loopStart, so the
// recording runs on untouched from its start into the loop.
export function makeStartingLoop(recording, rate, { loopMs, level }) {
  const clean = removeRumble(recording);
  const [from, to] = fullPart(clean, rate);
  const edge = edgeOf(from, to);
  const settled = clean.subarray(from + edge, to - edge);
  const even = evenLevel(settled, rate, level);
  const { score, start, length, blend } = findLoop(even, rate, loopMs);

  // The start keeps its own rise in loudness, so it all gets the gain that the
  // settled part begins with.
  const begin = Math.max(0, from - Math.round(rate * 0.005));
  const lead = from + edge - begin;
  const gain = level / Math.sqrt(rms(settled, 0, Math.round(rate * 0.06)) ** 2 + 1e-9);
  const samples = new Float32Array(lead + start + length + blend);
  samples.set(clean.subarray(begin, begin + lead).map((v) => v * gain));
  samples.set(even.subarray(0, start + length + blend), lead);
  for (let i = 0; i < blend; i++) {
    const up = i / blend;
    samples[lead + start + length + i] =
      (even[start + i] * up + even[start + length + i] * (1 - up)) * blendScale(up, score);
  }
  fadeEdges(samples, Math.round(rate * 0.005), 0);
  return { samples: limitPeak(samples), loopStart: lead + start + blend };
}

// Describes the mouth's shape at one moment, whatever the pitch or loudness: how
// alike the sound is to itself up to 1.5 ms later.
function mouthShape(x, rate, at) {
  const length = Math.round(rate * 0.03);
  return Array.from({ length: 15 }, (_, i) =>
    similarity(x, at, at + Math.round((rate * (i + 1)) / 10000), length),
  );
}

const SLOWEST_GLIDE = 0.16; // Any longer and the next sound would have to wait.
// Seconds a glide goes on after the mouth has arrived.
export const GLIDE_TAIL = 0.12;
const MATCH_SEARCH = 0.012; // More than one cycle of a voice.
const MATCH_BLEND = 0.03;

// Finds where a held sound leaves its settled shape, and where it arrives.
function findGlide(clean, rate, from, to) {
  const hop = Math.round(rate * 0.01);
  const shapes = [];
  for (let at = from; at + rate * 0.032 < to; at += hop) shapes.push(mouthShape(clean, rate, at));
  const middle = shapes.slice(Math.floor(shapes.length * 0.3), Math.ceil(shapes.length * 0.6));
  const usual = middle[0].map((_, i) => middle.reduce((sum, s) => sum + s[i], 0) / middle.length);
  const change = shapes.map((s) => Math.hypot(...s.map((v, i) => v - usual[i])));
  const half = Math.floor(shapes.length / 2);
  const most = Math.max(...change.slice(half));
  const arrive = change.findIndex((v, i) => i >= half && v >= most * 0.8);
  let leave = arrive;
  while (leave > half && change[leave] > most * 0.2) leave--;
  return [from + leave * hop, from + arrive * hop];
}

// For a sound that settles and then glides at the end (ay). Returns a loop of
// the settled part, and the glide to play on leaving it. The glide begins with
// a little of the settled part, for joinGlide to choose from.
export function makeGlidingLoop(recording, rate, { loopMs, level }) {
  const clean = removeRumble(recording);
  const [from, to] = fullPart(clean, rate);
  const [leave, arrive] = findGlide(clean, rate, from, to);
  const loop = loopBetween(clean, from, leave, rate, { loopMs, level });

  // A slow glide is joined partway, so the end of it is always heard.
  const begin = Math.max(leave, arrive - Math.round(SLOWEST_GLIDE * rate));
  const room = Math.round((MATCH_SEARCH + MATCH_BLEND) * rate);
  const end = Math.min(to, arrive + Math.round(GLIDE_TAIL * rate));
  const part = clean.slice(begin - room, end);
  const gain = level / Math.max(rms(part, 0, room), 1e-6);
  const glide = fadeEdges(part.map((v) => v * gain), 0, Math.round(rate * 0.06));

  // One scale for both, so they still match.
  const scale = Math.min(1, MAX_PEAK / Math.max(peakOf(loop), peakOf(glide)));
  return { loop: loop.map((v) => v * scale), glide: glide.map((v) => v * scale) };
}

// How to go from a loop to its glide without a jump, when the loop has reached
// sample phase. The glide starts at the offset where its wave lines up with the
// loop's, and the two gain curves are applied over the given seconds.
export function joinGlide(loop, glide, phase, rate) {
  const blend = Math.round(MATCH_BLEND * rate);
  const search = Math.round(MATCH_SEARCH * rate);
  // The next stretch of the loop, then the glide, to compare within one array.
  const x = new Float32Array(blend * 2 + search);
  for (let i = 0; i < blend; i++) x[i] = loop[(phase + i) % loop.length];
  x.set(glide.subarray(0, blend + search), blend);
  let best = { score: -Infinity };
  for (let offset = 0; offset < search; offset++) {
    const score = similarity(x, 0, blend + offset, blend);
    if (score > best.score) best = { score, offset };
  }
  const steps = Array.from({ length: 33 }, (_, i) => i / 32);
  return {
    offset: best.offset,
    seconds: blend / rate,
    down: Float32Array.from(steps, (up) => (1 - up) * blendScale(up, best.score)),
    up: Float32Array.from(steps, (up) => up * blendScale(up, best.score)),
  };
}

// The part of a held sound worth keeping: long enough to make any loop from,
// with the start or end of the sound if it is one that moves there.
export function partToKeep(recording, rate, seconds, { start, end } = {}) {
  const clean = removeRumble(recording);
  const [from, to] = start || end ? fullPart(clean, rate) : heldPart(clean, rate);
  const length = Math.min(to - from, Math.round(seconds * rate));
  const spare = to - from - length;
  const first = from + (start ? 0 : end ? spare : Math.floor(spare / 2));
  return recording.slice(first, first + length);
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
