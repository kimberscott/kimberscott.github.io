// Checks the recording tools. Run: node --test tools/sound-out/
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { SOUNDS } from '../../public/files/sound-out/sounds.js';
import { findProblems } from './checks.js';
import { PLACEHOLDERS } from './placeholders.js';
import { PROMPTS } from './prompt-list.js';
import { BATCHES, SAY } from './prompts.js';
import { findStretch } from './steady.js';
import { encodeWav } from './wav.js';

const folder = await mkdtemp(join(tmpdir(), 'sound-out-test-'));
after(() => rm(folder, { recursive: true }));
process.env.SOUND_OUT_RECORDINGS = folder;
const { chooseBest, listRecordings, saveRecording, useStretch } = await import('./recordings.mjs');

const RATE = 48000;

// A quiet room with sounds in it, each as [sound, start, seconds, loudness].
function recording(seconds, parts) {
  const x = PLACEHOLDERS.s(RATE).slice(RATE, RATE * 2);
  const room = Float32Array.from({ length: seconds * RATE }, (_, i) => x[i % x.length] * 0.01);
  for (const [sound, start, length, gain] of parts) {
    const source = PLACEHOLDERS[sound](RATE);
    const from = SOUNDS[sound].quick ? 0 : RATE * 0.5;
    const ramp = RATE * 0.02;
    const count = Math.min(length * RATE, source.length - from);
    for (let i = 0; i < count; i++) {
      const fade = Math.min(1, i / ramp, (count - i) / ramp);
      room[Math.round(start * RATE) + i] += source[from + i] * fade * gain;
    }
  }
  return room;
}
const slowWord = recording(4, [['s', 0.8, 0.4, 1], ['a', 1.2, 1.5, 1], ['t', 2.8, 0.4, 1]]);
const bytes = (samples) => Buffer.from(encodeWav(samples, RATE));

test('every sound is asked for once, or built from ones that are', () => {
  const asked = BATCHES.flatMap(({ sounds }) => sounds);
  const recordable = Object.keys(SOUNDS).filter((id) => !SOUNDS[id].parts);
  assert.deepEqual([...asked].sort(), recordable.sort());
  assert.deepEqual(Object.keys(SAY).sort(), recordable.sort());
  for (const { parts } of Object.values(SOUNDS)) {
    for (const part of parts ?? []) assert.ok(asked.includes(part), part);
  }
  for (const [id, { text, hint }] of PROMPTS) {
    assert.ok(text.length === 3 && !hint.includes('undefined'), id);
  }
});

test('the vowel is found in a slowly said word', () => {
  const { start, end } = findStretch(slowWord, RATE, SOUNDS.a);
  assert.ok(start / RATE > 1.2 && start / RATE < 1.35, `starts at ${start / RATE}`);
  assert.ok(end / RATE > 2.55 && end / RATE < 2.7, `ends at ${end / RATE}`);
});

test('a sound that changes keeps its beginning or its glide', () => {
  const moving = recording(4, [['ee', 1, 0.25, 1], ['a', 1.23, 1.2, 1], ['ee', 2.41, 0.25, 1]]);
  const start = findStretch(moving, RATE, { start: true });
  assert.ok(Math.abs(start.start / RATE - 1) < 0.06 && start.end / RATE < 2.45);
  const end = findStretch(moving, RATE, { end: true });
  assert.ok(end.start / RATE > 1.23 && Math.abs(end.end / RATE - 2.66) < 0.06);
});

test('nothing steady is found in an empty room', () => {
  assert.equal(findStretch(new Float32Array(RATE * 2), RATE, SOUNDS.a), null);
});

test('problems are found, and only where there are some', () => {
  const problems = (samples, kind, sound) => findProblems(samples, RATE, kind, SOUNDS[sound]).join();
  const held = recording(4, [['a', 0.8, 3.2, 1]]);
  assert.equal(problems(held, 'held', 'a'), '');
  assert.equal(problems(slowWord, 'stretch', 'a'), '');
  assert.equal(problems(recording(2, [['t', 0.8, 0.4, 1]]), 'quick', 't'), '');
  assert.match(problems(held.map((v) => v * 0.02), 'held', 'a'), /quiet/);
  assert.match(problems(held.map((v) => Math.max(-1, Math.min(1, v * 50))), 'held', 'a'), /loud/);
  assert.match(problems(recording(4, [['a', 1, 0.8, 1]]), 'held', 'a'), /Short/);
  const changing = recording(4, [['a', 0.8, 1.2, 1], ['ee', 1.98, 1.2, 1]]);
  assert.match(problems(changing, 'held', 'a'), /Unsteady/);
  assert.match(problems(recording(2, [['a', 0, 0.8, 1]]), 'word'), /began before/);
  assert.match(problems(recording(2, [['a', 1.2, 0.8, 1]]), 'word'), /still sounding/);
  assert.match(problems(recording(2, [['a', 0.8, 0.5, 1]]), 'quick', 'd'), /uh/);
});

test('silence with no room noise in it is not mistaken for a quiet room', () => {
  const word = recording(2.5, [['a', 0.8, 0.5, 1]]).fill(0, RATE * 2);
  assert.deepEqual(findProblems(word, RATE, 'word'), []);
});

test('recording again keeps earlier takes, and a word gives a take of its sound', async () => {
  const alone = bytes(recording(4, [['a', 0.8, 3.2, 1]]));
  assert.equal(await saveRecording('a', alone), 1);
  assert.equal(await saveRecording('a', alone), 2);
  assert.equal((await listRecordings()).a.best, 2, 'the newest is the best');

  await saveRecording('stretch-a', bytes(slowWord));
  let { a } = await listRecordings();
  assert.equal(a.best, 3, 'the take from the word is the best');
  assert.equal(a.takes[2].label, 'Evened out from “sad”, take 1');

  await saveRecording('a', alone);
  assert.equal((await listRecordings()).a.best, 3, 'one said alone does not take over');
  await chooseBest('a', 1);

  await useStretch('stretch-a', 1, { start: 1.5, end: 2, even: false });
  ({ a } = await listRecordings());
  assert.equal(a.takes.length, 4, 'adjusting replaces the take it made');
  assert.deepEqual(a.takes[2].made, { from: 'stretch-a-1', start: 1.5, end: 2, even: false });
  assert.equal(a.best, 1, 'adjusting does not change the choice');

  for (const take of [1, 2, 4]) {
    assert.deepEqual(await readFile(join(folder, `a-${take}.wav`)), alone, `take ${take} is kept`);
  }
  assert.ok((await readdir(folder)).includes('stretch-a-1.wav'));
});
