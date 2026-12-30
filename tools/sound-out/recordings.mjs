// The recordings folder: <sound>-<take>.wav files, best.json with the chosen
// takes, and labels.json naming the takes made by hold-vowel.mjs.
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { MAX_TAKES, PROMPTS } from './prompts.js';

const FOLDER = join(import.meta.dirname, 'recordings');

const readJson = (name) => readFile(join(FOLDER, name), 'utf8').then(JSON.parse, () => ({}));

async function setInJson(name, key, value) {
  const data = await readJson(name);
  data[key] = value;
  await writeFile(join(FOLDER, name), JSON.stringify(data, null, 2));
}

export const chooseBest = (id, take) => setInJson('best.json', id, take);
export const labelTake = (id, take, label) => setInJson('labels.json', `${id}-${take}`, label);

export const readTake = (name) => readFile(join(FOLDER, `${name}.wav`));

export async function saveTake(id, take, bytes) {
  await mkdir(FOLDER, { recursive: true });
  await writeFile(join(FOLDER, `${id}-${take}.wav`), bytes);
}

// The takes of everything recorded, by id. The first take is the best until
// another is chosen.
export async function listRecordings() {
  const files = await readdir(FOLDER).catch(() => []);
  const chosen = await readJson('best.json');
  const allLabels = await readJson('labels.json');
  const result = {};
  for (const { id } of PROMPTS) {
    const takes = [];
    for (let take = 1; take <= MAX_TAKES; take++) {
      if (files.includes(`${id}-${take}.wav`)) takes.push(take);
    }
    if (!takes.length) continue;
    result[id] = {
      takes,
      best: takes.includes(chosen[id]) ? chosen[id] : takes[0],
      labels: Object.fromEntries(takes.map((take) => [take, allLabels[`${id}-${take}`]])),
    };
  }
  return result;
}
