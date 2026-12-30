// The recordings folder. It is outside the repository, so that recordings are
// never committed and outlive any one checkout. One folder holds one voice:
//
//   <id>-<take>.wav  recordings, and takes made from stretched words
//   best.json        the chosen take of each id
//   made.json        how each made take was made, so it can be adjusted
//   labels.json      names of takes made by hand, if there are any
//
// A recording is never replaced: recording again adds a take.
import { existsSync } from 'node:fs';
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { SOUNDS } from '../../public/files/sound-out/sounds.js';
import { findProblems } from './checks.js';
import { copyStretch, holdVoice } from './hold.js';
import { PROMPTS } from './prompt-list.js';
import { SAY } from './prompts.js';
import { findStretch } from './steady.js';
import { decodeWav, encodeWav } from './wav.js';

export const FOLDER = process.env.SOUND_OUT_RECORDINGS || join(homedir(), 'sound-out-recordings');

// Says what to do rather than making the folder, so that a mistyped address
// doesn't look like every recording has gone.
export function requireFolder() {
  if (existsSync(FOLDER)) return;
  throw new Error(`There is no recordings folder. To make one, run:\n\n  mkdir "${FOLDER}"\n`);
}

// A missing file is empty, but a damaged one must not be quietly replaced.
async function readJson(name) {
  const text = await readFile(join(FOLDER, name), 'utf8').catch((error) => {
    if (error.code === 'ENOENT') return '{}';
    throw error;
  });
  return JSON.parse(text);
}

async function setInJson(name, key, value) {
  const data = await readJson(name);
  data[key] = value;
  await writeFile(join(FOLDER, name), JSON.stringify(data, null, 2));
}

export const chooseBest = (id, take) => setInJson('best.json', id, take);

export const readTake = (name) => readFile(join(FOLDER, `${name}.wav`));

const takesOf = (files, id) =>
  files
    .map((file) => file.match(/^(.+)-(\d+)\.wav$/))
    .filter((match) => match?.[1] === id)
    .map((match) => Number(match[2]))
    .sort((a, b) => a - b);

const nextTake = async (id) => Math.max(0, ...takesOf(await readdir(FOLDER), id)) + 1;

const saveNew = (id, take, bytes) =>
  writeFile(join(FOLDER, `${id}-${take}.wav`), bytes, { flag: 'wx' });

// Checking a recording takes a moment, so each is checked once.
const checked = new Map();
async function problemsWith({ id, kind, sound }, take) {
  const name = `${id}-${take}`;
  const { mtimeMs } = await stat(join(FOLDER, `${name}.wav`));
  if (checked.get(name)?.mtimeMs !== mtimeMs) {
    const { samples, rate } = decodeWav(await readTake(name));
    checked.set(name, { mtimeMs, problems: findProblems(samples, rate, kind, SOUNDS[sound]) });
  }
  return checked.get(name).problems;
}

function describeMade({ from, even }) {
  const [, id, take] = from.match(/^(.+)-(\d+)$/);
  const word = PROMPTS.get(id)?.text.join('') ?? id;
  return `${even ? 'Evened out' : 'Cut'} from “${word}”, take ${take}`;
}

// Everything recorded, by id: { best, takes: [{ take, label, made, problems }] }.
// Only takes made from a word have a label. The first take is the best until
// another is chosen.
export async function listRecordings() {
  requireFolder();
  const files = await readdir(FOLDER);
  const [chosen, made, labels] = await Promise.all(
    ['best.json', 'made.json', 'labels.json'].map(readJson),
  );
  const result = {};
  for (const [id, prompt] of PROMPTS) {
    const takes = [];
    for (const take of takesOf(files, id)) {
      const how = made[`${id}-${take}`] ?? null;
      const label = how ? describeMade(how) : (labels[`${id}-${take}`] ?? null);
      takes.push({ take, label, made: how, problems: label ? [] : await problemsWith(prompt, take) });
    }
    if (!takes.length) continue;
    const best = takes.some(({ take }) => take === chosen[id]) ? chosen[id] : takes[0].take;
    result[id] = { best, takes };
  }
  return result;
}

// Makes a take of a sound from part of a stretched word, given in samples.
// There is one for each recording of the word, so adjusting it replaces it.
async function makeTake(prompt, take, { start, end, even }) {
  const from = `${prompt.id}-${take}`;
  const { samples, rate } = decodeWav(await readTake(from));
  // Evening out looks a little way past each end.
  const edge = Math.round(rate * 0.03);
  const first = Math.max(edge, Math.round(start));
  const last = Math.min(samples.length - edge, Math.round(end));
  if (!(last - first > rate * 0.1)) throw new Error('That stretch is too short.');
  const result = (even ? holdVoice : copyStretch)(samples, rate, first, last);

  const made = await readJson('made.json');
  const earlier = Object.keys(made).find((name) => made[name].from === from);
  const id = prompt.sound;
  const target = earlier ? Number(earlier.match(/\d+$/)[0]) : await nextTake(id);
  const bytes = Buffer.from(encodeWav(result, rate));
  if (earlier) await writeFile(join(FOLDER, `${earlier}.wav`), bytes);
  else await saveNew(id, target, bytes);
  await setInJson('made.json', `${id}-${target}`, {
    from,
    start: first / rate,
    end: last / rate,
    even,
  });
  return target;
}

// Uses a part of a stretched word chosen by hand. Times are in seconds.
export async function useStretch(id, take, { start, end, even }) {
  const prompt = PROMPTS.get(id);
  const { rate } = decodeWav(await readTake(`${id}-${take}`));
  await makeTake(prompt, take, { start: start * rate, end: end * rate, even: Boolean(even) });
}

// Saves a new take, and makes a take of the sound if it is a stretched word.
// The newest take with no problems becomes the best, except that a sound said
// alone never takes over from one made from a word, which tends to be better.
export async function saveRecording(id, bytes) {
  const prompt = PROMPTS.get(id);
  const { samples, rate } = decodeWav(bytes);
  if (!samples.length || !rate) throw new Error('That is not a recording.');
  const take = await nextTake(id);
  await saveNew(id, take, bytes);
  const problems = await problemsWith(prompt, take);

  if (prompt.kind === 'stretch') {
    const sound = SOUNDS[prompt.sound];
    const found = findStretch(samples, rate, sound);
    if (found) {
      const even = !sound.start && !sound.end && !SAY[prompt.sound].breathy;
      const made = await makeTake(prompt, take, { ...found, even });
      if (!problems.length) await chooseBest(prompt.sound, made);
    }
  } else if (!problems.length) {
    const all = (await listRecordings())[id];
    const best = all.takes.find((entry) => entry.take === all.best);
    if (!best.label) await chooseBest(id, take);
  }
  return take;
}
