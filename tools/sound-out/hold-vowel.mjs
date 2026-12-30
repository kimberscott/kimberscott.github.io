// Makes a long steady vowel from a short stretch of a recorded word, and adds
// it to the recording page as an extra take.
//
//   node hold-vowel.mjs <word recording> <start ms> <end ms> <sound> <take> <label>
//   node hold-vowel.mjs vowel-stretched-1 1250 2050 a 9 "Made from sad"
//
// It cuts the stretch into single voice cycles and lays them down again,
// overlapped, at a steady pitch. Wandering back and forth through the cycles
// keeps it from sounding like one tiny loop.
//
// Add --as-is at the end when the stretch is already long and steady (about a
// second). It is then copied unchanged, which sounds more natural.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { MAX_TAKES, TAKES } from './prompts.js';
import { decodeWav, encodeWav } from './wav.js';

const SECONDS = 4;
const PITCH = 185; // Close to the recorded m, so words sound like one voice.

export function cyclesIn(x, rate, from, to) {
  const alike = (a, b, length) => {
    let ab = 0;
    let aa = 0;
    let bb = 0;
    for (let i = 0; i < length; i++) {
      ab += x[a + i] * x[b + i];
      aa += x[a + i] ** 2;
      bb += x[b + i] ** 2;
    }
    return ab / Math.sqrt(aa * bb + 1e-12);
  };
  const shortest = Math.round(rate / 280);
  const longest = Math.round(rate / 130);
  let mark = from;
  for (let i = from; i < from + longest; i++) if (x[i] > x[mark]) mark = i;
  const cycles = [];
  while (mark < to) {
    let period = shortest;
    let best = -1;
    for (let p = shortest; p <= longest; p++) {
      const score = alike(mark - (p >> 1), mark + (p >> 1), p);
      if (score > best) [best, period] = [score, p];
    }
    cycles.push({ mark, period, score: best });
    mark += period;
  }
  return cycles;
}

export function holdVowel(x, rate, from, to) {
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
  const peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  return out.map((v) => (v * 0.4) / peak);
}

export function copyStretch(x, rate, from, to) {
  const ramp = rate * 0.02;
  const part = x.slice(from, to);
  const peak = part.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  return part.map((v, i) => ((v * 0.4) / peak) * Math.min(1, i / ramp, (part.length - i) / ramp));
}

if (import.meta.main) {
  const [source, startMs, endMs, sound, take, label, mode] = process.argv.slice(2);
  if (!(Number(take) > TAKES && Number(take) <= MAX_TAKES)) {
    throw new Error(`The take must be ${TAKES + 1} to ${MAX_TAKES}, so no recording is replaced`);
  }
  const folder = join(import.meta.dirname, 'recordings');
  const { samples: x, rate } = decodeWav(await readFile(join(folder, `${source}.wav`)));
  const ms = (value) => Math.round((Number(value) / 1000) * rate);
  const make = mode === '--as-is' ? copyStretch : holdVowel;
  const samples = make(x, rate, ms(startMs), ms(endMs));
  await writeFile(join(folder, `${sound}-${take}.wav`), Buffer.from(encodeWav(samples, rate)));
  const labelFile = join(folder, 'labels.json');
  const labels = await readFile(labelFile, 'utf8').then(JSON.parse, () => ({}));
  labels[`${sound}-${take}`] = label;
  await writeFile(labelFile, JSON.stringify(labels, null, 2));
  console.log(`Added ${sound}-${take}`);
}
