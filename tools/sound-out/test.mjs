// Checks the sound processing on raw samples. Run: node --test tools/sound-out/
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { makeLoop, makeQuick, steadyPart } from '../../public/files/sound-out/dsp.js';
import { neededRecordings } from '../../public/files/sound-out/library.js';
import { SOUNDS, WORDS } from '../../public/files/sound-out/sounds.js';
import { holdVoice } from './hold.js';
import { PLACEHOLDERS } from './placeholders.js';

const HELD = Object.keys(PLACEHOLDERS).filter((id) => !SOUNDS[id].quick);
const at = (x, i) => x[(i + x.length) % x.length];
const step = (x, i) => Math.abs(at(x, i) - at(x, i - 1));
const bend = (x, i) => Math.abs(at(x, i + 1) - 2 * at(x, i) + at(x, i - 1));
const largest = (x, f, from, to) => {
  let max = 0;
  for (let i = from; i < to; i++) max = Math.max(max, f(x, i));
  return max;
};

// How the join compares with the rest of the loop. Below 1 means the wave
// moves no more sharply at the join than it does elsewhere.
function joinRoughness(x) {
  return Math.max(
    step(x, 0) / largest(x, step, 1, x.length),
    largest(x, bend, -1, 1) / largest(x, bend, 1, x.length - 1),
  );
}

function levels(x, rate, from, to, size = Math.round(rate * 0.02)) {
  const result = [];
  for (let i = from; i + size <= to; i += size) {
    let sum = 0;
    for (let j = i; j < i + size; j++) sum += at(x, j) ** 2;
    result.push(10 * Math.log10(sum / size));
  }
  return result;
}

for (const rate of [44100, 48000]) {
  for (const id of HELD) {
    for (const loopMs of [100, 300, 600, 1000, 2000]) {
      test(`${id} loops cleanly: ${loopMs} ms at ${rate} Hz`, () => {
        const x = makeLoop(PLACEHOLDERS[id](rate), rate, { loopMs, level: SOUNDS[id].level });
        assert.ok(Math.abs((x.length / rate) * 1000 - loopMs) <= 16, 'close to the length asked for');
        assert.ok(joinRoughness(x) <= 1, `roughness ${joinRoughness(x)}`);
        const nearJoin = levels(x, rate, -Math.round(rate * 0.06), Math.round(rate * 0.06));
        const target = 20 * Math.log10(SOUNDS[id].level);
        for (const level of nearJoin) {
          assert.ok(Math.abs(level - target) < 2.5, `level near join ${level - target} dB from target`);
        }
      });
    }
  }
}

test('the join check catches a plain cut', () => {
  const rate = 48000;
  const recording = PLACEHOLDERS.m(rate);
  const rough = Array.from({ length: 20 }, (_, i) =>
    joinRoughness(recording.slice(48000 + i * 37, 48000 + i * 37 + 28800 + i * 53)),
  );
  assert.ok(rough.filter((r) => r > 1).length >= 10, rough.join(' '));
});

test('quick sounds are short and start and end at silence', () => {
  for (const id of ['t', 'k']) {
    const x = makeQuick(PLACEHOLDERS[id](48000), 48000);
    assert.ok(x.length / 48000 > 0.03 && x.length / 48000 <= 0.3, `${x.length / 48000} s`);
    assert.equal(Math.abs(x[0]), 0);
    assert.equal(Math.abs(x.at(-1)), 0);
  }
});

test('a vowel held from 50 ms of speech is steady and loops cleanly', () => {
  const rate = 48000;
  const samples = holdVoice(PLACEHOLDERS.a(rate), rate, rate, rate * 1.05);
  assert.equal(samples.length, rate * 4);
  const loudness = levels(samples, rate, rate * 0.5, rate * 3.5, rate * 0.05);
  assert.ok(Math.max(...loudness) - Math.min(...loudness) < 3, 'steady loudness');
  assert.ok(joinRoughness(makeLoop(samples, rate, { loopMs: 600, level: 0.13 })) <= 1);
});

test('the steady part leaves out the silence around a sound', () => {
  const rate = 48000;
  const recording = new Float32Array(rate * 3.5);
  recording.set(PLACEHOLDERS.m(rate).slice(0, rate * 2.5), rate);
  const part = steadyPart(recording, rate, 1);
  assert.equal(part.length, rate);
  const loudness = levels(part, rate, 0, part.length);
  assert.ok(Math.max(...loudness) - Math.min(...loudness) < 3, 'no silence or fades');
});

test('every word uses known sounds, and has the recordings it needs', () => {
  for (const [word, parts] of Object.entries(WORDS)) {
    for (const [, sound] of parts) assert.ok(sound === null || SOUNDS[sound], `${word}: ${sound}`);
  }
  for (const id of neededRecordings()) {
    const file = new URL(`../../public/files/sound-out/sounds/${id}.m4a`, import.meta.url);
    assert.ok(existsSync(file), id);
  }
});
