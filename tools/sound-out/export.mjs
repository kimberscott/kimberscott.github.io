// Makes the small sound files the page uses, from the best take of each
// recording. Run on a Mac, whose afconvert does the compressing:
//
//   node tools/sound-out/export.mjs        exports everything recorded
//   node tools/sound-out/export.mjs m ee   exports only these
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makeQuick, makeWord, partToKeep, scaleToPeak } from '../../public/files/sound-out/dsp.js';
import { SOUNDS, WORDS } from '../../public/files/sound-out/sounds.js';
import { listRecordings, readTake } from './recordings.mjs';
import { decodeWav, encodeWav } from './wav.js';

const SOUND_FILES = join(import.meta.dirname, '../../public/files/sound-out/sounds');
const HELD_SECONDS = 2.5;

// Sounds built from others have no recording of their own.
const single = Object.keys(SOUNDS).filter((id) => !SOUNDS[id].parts);
const all = [...single, ...Object.keys(WORDS).map((word) => `word-${word}`)];
const wanted = process.argv.length > 2 ? process.argv.slice(2) : all;
const recorded = await listRecordings();
const work = await mkdtemp(join(tmpdir(), 'sound-out-'));

for (const id of wanted) {
  const take = recorded[id]?.best;
  if (!all.includes(id) || !take) {
    console.log(`${id}: no recording, skipped`);
    continue;
  }
  const { samples, rate } = decodeWav(await readTake(`${id}-${take}`));
  const sound = SOUNDS[id];
  let part;
  if (!sound) part = makeWord(samples, rate);
  else if (sound.quick) part = makeQuick(samples, rate);
  else part = partToKeep(samples, rate, HELD_SECONDS, sound);

  // Even volume suits the compression, and silence either side protects the edges.
  const edge = Math.round(rate * 0.06);
  const padded = new Float32Array(part.length + edge * 2);
  padded.set(scaleToPeak(part, 0.6), edge);

  const wav = join(work, `${id}.wav`);
  await writeFile(wav, Buffer.from(encodeWav(padded, rate)));
  execFileSync('/usr/bin/afconvert', [
    ...['-f', 'm4af', '-d', 'aac', '-b', '96000'],
    ...[wav, join(SOUND_FILES, `${id}.m4a`)],
  ]);
  console.log(`${id}: take ${take}, ${(part.length / rate).toFixed(2)} s`);
}
await rm(work, { recursive: true });
