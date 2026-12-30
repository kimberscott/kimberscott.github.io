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

export function prepare(context, id, samples, loopMs) {
  const { quick, level } = SOUNDS[id];
  const result = quick
    ? makeQuick(samples, context.sampleRate)
    : makeLoop(samples, context.sampleRate, { loopMs, level });
  return { held: !quick, buffer: toBuffer(context, result) };
}

export const prepareAll = (context, samples, loopMs) =>
  Object.fromEntries(
    Object.keys(samples).map((id) => [id, prepare(context, id, samples[id], loopMs)]),
  );

export async function loadLibrary(context, onProgress) {
  const total = Object.keys(SOUNDS).length + Object.keys(WORDS).length;
  let loaded = 0;
  const load = async (id) => {
    const samples = await fetchSamples(context, `sounds/${id}.m4a`);
    onProgress(++loaded, total);
    return samples;
  };
  const collect = async (ids, read) =>
    Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await read(id)])));
  const [samples, words] = await Promise.all([
    collect(Object.keys(SOUNDS), load),
    collect(Object.keys(WORDS), async (word) =>
      toBuffer(context, makeWord(await load(`word-${word}`), context.sampleRate)),
    ),
  ]);
  return { samples, words };
}
