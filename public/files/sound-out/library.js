// Loads recordings and turns them into playable sounds.
import { makeGlidingLoop, makeLoop, makeQuick, makeStartingLoop, makeWord } from './dsp.js';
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

// Makes the playable form of a sound, or of a whole word, for the Engine:
//
//   { held: false, buffer }                   played once
//   { held: true, buffer, loopStart }         played, then looped from loopStart
//   { held: true, buffer, loopStart, glide }  the same, with a glide to leave by
//   { parts }                                 other sounds, one after another
//
// A sound made of parts has no samples, and its parts are prepared separately.
export function prepare(context, id, samples, loopMs) {
  const rate = context.sampleRate;
  const sound = SOUNDS[id];
  if (sound?.parts) return { parts: sound.parts };
  if (!sound) return { held: false, buffer: toBuffer(context, makeWord(samples, rate)) };
  if (sound.quick) return { held: false, buffer: toBuffer(context, makeQuick(samples, rate)) };
  const options = { loopMs, level: sound.level };
  if (sound.start) {
    const { samples: all, loopStart } = makeStartingLoop(samples, rate, options);
    return { held: true, buffer: toBuffer(context, all), loopStart: loopStart / rate };
  }
  if (sound.end) {
    const { loop, glide } = makeGlidingLoop(samples, rate, options);
    const buffer = toBuffer(context, loop);
    return { held: true, buffer, loopStart: 0, glide: toBuffer(context, glide) };
  }
  return { held: true, buffer: toBuffer(context, makeLoop(samples, rate, options)), loopStart: 0 };
}

// Returns the samples of every sound, and of every whole word as word-<word>.
export async function loadSamples(context, onProgress) {
  const ids = [...Object.keys(SOUNDS), ...Object.keys(WORDS).map((word) => `word-${word}`)];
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
