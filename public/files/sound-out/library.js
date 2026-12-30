// Loads recordings and turns them into playable sounds.
import { makeLoop, makeQuick, makeWord } from './dsp.js';
import { SOUNDS, WORDS } from './sounds.js';

export const DEFAULTS = { loopMs: 1000, fadeMs: 200, push: true };
const SETTINGS_KEY = 'sound-out-settings';
// Without a limit, a poor connection would leave the page loading forever.
const LOAD_LIMIT_MS = 30_000;

export function loadSettings() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY)) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage can be blocked. The settings still apply until the page closes.
  }
}

export function toBuffer(context, samples) {
  const buffer = context.createBuffer(1, samples.length, context.sampleRate);
  buffer.copyToChannel(samples, 0);
  return buffer;
}

export async function fetchSamples(context, url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(LOAD_LIMIT_MS) });
  if (!response.ok) throw new Error(`Could not load ${url}`);
  return (await context.decodeAudioData(await response.arrayBuffer())).getChannelData(0);
}

// Makes the playable form of a sound, or of a whole word.
export function prepare(context, id, samples, loopMs) {
  const rate = context.sampleRate;
  const sound = SOUNDS[id];
  let result;
  if (!sound) result = makeWord(samples, rate);
  else if (sound.quick) result = makeQuick(samples, rate);
  else result = makeLoop(samples, rate, { loopMs, level: sound.level });
  return { held: Boolean(sound && !sound.quick), buffer: toBuffer(context, result) };
}

// The recordings the words need: their sounds, and each whole word as
// word-<word>. Sounds that no word uses may not be recorded yet.
export function neededRecordings() {
  const sounds = Object.values(WORDS)
    .flatMap((parts) => parts.map(([, sound]) => sound))
    .filter((sound) => sound !== null)
    .flatMap((sound) => SOUNDS[sound].parts ?? sound);
  return [...new Set(sounds), ...Object.keys(WORDS).map((word) => `word-${word}`)];
}

// Returns the samples of every recording the words need, by name.
export async function loadSamples(context, onProgress) {
  const ids = neededRecordings();
  let loaded = 0;
  const entries = await Promise.all(
    ids.map(async (id) => {
      const samples = await fetchSamples(context, `sounds/${id}.m4a`);
      onProgress(++loaded, ids.length);
      return [id, samples];
    }),
  );
  return Object.fromEntries(entries);
}
