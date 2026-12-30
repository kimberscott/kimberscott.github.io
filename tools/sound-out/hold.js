// Makes a held sound from the steady stretch of a slowly said word.
import { scaleToPeak, similarity } from '../../public/files/sound-out/dsp.js';

const SECONDS = 4;
const PEAK = 0.4;
const PITCH = 185; // Close to the recorded m, so words sound like one voice.

function cyclesIn(x, rate, from, to) {
  const shortest = Math.round(rate / 280);
  const longest = Math.round(rate / 130);
  let mark = from;
  for (let i = from; i < from + longest; i++) if (x[i] > x[mark]) mark = i;
  const cycles = [];
  while (mark < to) {
    let period = shortest;
    let best = -1;
    for (let p = shortest; p <= longest; p++) {
      const score = similarity(x, mark - (p >> 1), mark + (p >> 1), p);
      if (score > best) [best, period] = [score, p];
    }
    cycles.push({ mark, period });
    mark += period;
  }
  return cycles;
}

// Makes a long, even sound from a stretch of voice. It cuts the stretch into
// single voice cycles and lays them down again, overlapped, at a steady pitch.
// Wandering back and forth through the cycles keeps it from sounding like one
// tiny loop.
export function holdVoice(x, rate, from, to) {
  const cycles = cyclesIn(x, rate, from, to);
  if (cycles.length < 4) throw new Error('That stretch is too short');
  const grains = cycles.map(({ mark, period }) => {
    const grain = new Float32Array(period * 2);
    let sum = 0;
    for (let i = 0; i < grain.length; i++) {
      grain[i] = x[mark - period + i] * (0.5 - 0.5 * Math.cos((Math.PI * i) / period));
      sum += grain[i] ** 2;
    }
    return grain.map((v) => (v * 0.6) / Math.sqrt(sum));
  });
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const out = new Float32Array(SECONDS * rate);
  let place = 0;
  let direction = 1;
  let drift = 0;
  for (let at = rate * 0.2; at < out.length - rate * 0.2; ) {
    const grain = grains[Math.round(place)];
    const start = Math.round(at) - grain.length / 2;
    grain.forEach((v, i) => (out[start + i] += v));
    if (random() < 0.12) direction = -direction;
    place += direction * (0.3 + 0.5 * random());
    if (place < 0 || place > grains.length - 1) direction = -direction;
    place = Math.max(0, Math.min(grains.length - 1, place));
    drift = drift * 0.95 + (random() - 0.5) * 0.006;
    at += (rate / PITCH) * (1 + drift);
  }
  return scaleToPeak(out, PEAK);
}

// Copies a stretch unchanged, apart from its loudness and a short fade at each
// end. This suits sounds made of noise, which have no voice cycles to lay down,
// and sounds that change as they go.
export function copyStretch(x, rate, from, to) {
  const ramp = rate * 0.02;
  return scaleToPeak(x.slice(from, to), PEAK).map(
    (v, i, part) => v * Math.min(1, i / ramp, (part.length - i) / ramp),
  );
}
