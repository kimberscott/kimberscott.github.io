// Rough computer-made sounds for test.mjs. They are not a model of how the
// sounds should be said.

function randomSource(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 31 - 1;
  };
}

function resonate(x, rate, frequency, width) {
  const r = Math.exp((-Math.PI * width) / rate);
  const a = 2 * r * Math.cos((2 * Math.PI * frequency) / rate);
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    y[i] = x[i] * (1 - r) + a * (y[i - 1] ?? 0) - r * r * (y[i - 2] ?? 0);
  }
  return y;
}

function mix(x, rate, bands) {
  const out = new Float32Array(x.length);
  for (const [frequency, width, gain] of bands) {
    resonate(x, rate, frequency, width).forEach((v, i) => (out[i] += v * gain));
  }
  return out;
}

const noise = (length, seed) => Float32Array.from({ length }, randomSource(seed));

// Pulses at a slightly wandering pitch, like a voice.
function buzz(length, rate) {
  const x = new Float32Array(length);
  let phase = 0;
  for (let i = 0; i < length; i++) {
    phase += (190 + 3 * Math.sin((i / rate) * 7) + 2 * Math.sin((i / rate) * 17)) / rate;
    if (phase >= 1) {
      phase -= 1;
      x[i] = 1;
    }
  }
  return x;
}

function held(make, rate) {
  const x = make(Math.round(rate * 4));
  const ramp = rate * 0.15;
  return x.map((v, i) => v * Math.min(1, i / ramp, (x.length - i) / ramp));
}

function burst(rate, seed, bands, decaySeconds) {
  const lead = Math.round(rate * 0.1);
  const shaped = noise(Math.round(rate * 0.5), seed).map((v, i) =>
    i < lead ? 0 : v * Math.exp(-(i - lead) / rate / decaySeconds),
  );
  return mix(shaped, rate, bands);
}

export const PLACEHOLDERS = {
  m: (rate) => held((n) => mix(buzz(n, rate), rate, [[260, 60, 1], [1100, 200, 0.08]]), rate),
  a: (rate) =>
    held((n) => mix(buzz(n, rate), rate, [[750, 90, 1], [1750, 120, 0.7], [2600, 160, 0.3]]), rate),
  ee: (rate) =>
    held((n) => mix(buzz(n, rate), rate, [[300, 60, 1], [2400, 130, 0.5], [3100, 180, 0.4]]), rate),
  s: (rate) => held((n) => mix(noise(n, 1), rate, [[6200, 1800, 1], [8200, 2500, 1]]), rate),
  t: (rate) => burst(rate, 2, [[4500, 2500, 1], [6500, 3000, 1]], 0.025),
  k: (rate) => burst(rate, 3, [[1700, 500, 1], [3200, 1200, 0.4]], 0.03),
};
