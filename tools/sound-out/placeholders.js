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

// A voice whose mouth moves. shapes is a list of [seconds, bands], with bands as
// for mix. Negative times count from the end. It moves evenly from each shape to
// the next, and the voice rises from fromLevel over the first 0.1 s.
function moving(rate, shapes, { seconds = 3, fromLevel = 0 } = {}) {
  const length = Math.round(rate * seconds);
  const x = buzz(length, rate);
  const times = shapes.map(([time]) => (time < 0 ? seconds + time : time));
  const out = new Float32Array(length);
  for (let band = 0; band < shapes[0][1].length; band++) {
    let [y1, y2] = [0, 0];
    for (let i = 0; i < length; i++) {
      const now = i / rate;
      const next = Math.max(1, times.findIndex((time) => time > now));
      const last = now >= times.at(-1) ? shapes.length - 1 : next;
      const share = Math.min(1, Math.max(0, (now - times[last - 1]) / (times[last] - times[last - 1])));
      const [frequency, width, gain] = shapes[last][1][band].map(
        (v, j) => shapes[last - 1][1][band][j] * (1 - share) + v * share,
      );
      const r = Math.exp((-Math.PI * width) / rate);
      const y = x[i] * (1 - r) + 2 * r * Math.cos((2 * Math.PI * frequency) / rate) * y1 - r * r * y2;
      [y2, y1] = [y1, y];
      out[i] += y * gain;
    }
  }
  const lead = Math.round(rate * 0.3);
  const recording = new Float32Array(length + lead * 2);
  out.forEach((v, i) => {
    const rise = fromLevel + (1 - fromLevel) * Math.min(1, i / rate / 0.1);
    recording[lead + i] = v * rise * Math.min(1, i / rate / 0.01, (length - i) / rate / 0.08);
  });
  return recording;
}

const shape = (f1, f2, f3, gain2 = 0.7) => [[f1, 80, 1], [f2, 120, gain2], [f3, 170, 0.3]];
const starting = (from, to) => (rate) =>
  moving(rate, [[0, from], [0.05, from], [0.2, to], [3, to]], { fromLevel: 0.3 });
const gliding = (from, to) => (rate) =>
  moving(rate, [[0, from], [-0.28, from], [-0.1, to], [3, to]], { fromLevel: 0.6 });

export const PLACEHOLDERS = {
  m: (rate) => held((n) => mix(buzz(n, rate), rate, [[260, 60, 1], [1100, 200, 0.08]]), rate),
  a: (rate) =>
    held((n) => mix(buzz(n, rate), rate, [[750, 90, 1], [1750, 120, 0.7], [2600, 160, 0.3]]), rate),
  ee: (rate) =>
    held((n) => mix(buzz(n, rate), rate, [[300, 60, 1], [2400, 130, 0.5], [3100, 180, 0.4]]), rate),
  s: (rate) => held((n) => mix(noise(n, 1), rate, [[6200, 1800, 1], [8200, 2500, 1]]), rate),
  t: (rate) => burst(rate, 2, [[4500, 2500, 1], [6500, 3000, 1]], 0.025),
  k: (rate) => burst(rate, 3, [[1700, 500, 1], [3200, 1200, 0.4]], 0.03),
  w: starting(shape(290, 610, 2200), shape(420, 1000, 2300)),
  y: starting(shape(280, 2300, 3000), shape(450, 1700, 2600)),
  yoo: starting(shape(280, 2300, 3000), shape(310, 900, 2250)),
  ay: gliding(shape(520, 1900, 2550), shape(320, 2350, 2950)),
  ie: gliding(shape(760, 1300, 2500), shape(350, 2150, 2800)),
  oh: gliding(shape(520, 950, 2400), shape(330, 760, 2300)),
  ow: gliding(shape(760, 1300, 2500), shape(370, 850, 2350)),
  ar: gliding(shape(730, 1130, 2500), shape(480, 1250, 1650)),
  ing: gliding(shape(420, 2050, 2700), shape(270, 1150, 2400, 0.1)),
};
