// The microphone, playback and saving, shared by the two recording pages.
import { Engine } from '../../public/files/sound-out/engine.js';
import {
  fetchSamples,
  loadSettings,
  prepare,
  toBuffer,
} from '../../public/files/sound-out/library.js';
import { encodeWav } from './wav.js';

// How long a held sound plays, in seconds.
const LISTEN = 4;

export const context = new AudioContext();
const engine = new Engine(context, loadSettings().fadeMs);
let capture = null;
let onSamples = null;
let playing = null;
let letGo;

export async function openMicrophone(onLevel) {
  await context.resume();
  if (capture) return;
  // Voice processing is off because it treats long steady sounds as noise and
  // fades them away.
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  await context.audioWorklet.addModule('capture-worklet.js');
  capture = new AudioWorkletNode(context, 'capture', {
    numberOfOutputs: 0,
    channelCount: 1,
    channelCountMode: 'explicit',
  });
  capture.port.onmessage = ({ data }) => {
    onLevel(data.reduce((m, v) => Math.max(m, Math.abs(v)), 0));
    onSamples?.(data);
  };
  context.createMediaStreamSource(stream).connect(capture);
  // Lets the next recording ask again if the microphone is unplugged.
  stream.getAudioTracks()[0].addEventListener('ended', () => (capture = null));
}

// Records for a number of seconds. stop is an AbortSignal that ends it early,
// giving null.
export function collect(seconds, stop) {
  const samples = new Float32Array(Math.round(seconds * context.sampleRate));
  let filled = 0;
  return new Promise((resolve, reject) => {
    const finish = (settle, value) => {
      onSamples = null;
      clearTimeout(limit);
      settle(value);
    };
    const limit = setTimeout(() => {
      finish(reject, new Error('No sound is arriving from the microphone. Is it plugged in?'));
    }, (seconds + 3) * 1000);
    stop?.addEventListener('abort', () => finish(resolve, null), { once: true });
    onSamples = (data) => {
      const part = data.subarray(0, samples.length - filled);
      samples.set(part, filled);
      filled += part.length;
      if (filled === samples.length) finish(resolve, samples);
    };
  });
}

// Each change gives back { recordings }, the new state of everything.
async function put(path, body) {
  const response = await fetch(path, { method: 'PUT', body }).catch(() => {
    throw new Error('Saving failed. Is the server still running?');
  });
  if (!response.ok) throw new Error(`Saving failed. ${await response.text()}`);
  return response.json();
}

export async function getRecordings() {
  const response = await fetch('/api/recordings');
  if (!response.ok) throw new Error(await response.text());
  return response.json();
}
export const saveRecording = (id, samples) =>
  put(`/api/recordings/${id}`, encodeWav(samples, context.sampleRate));
export const chooseBest = (id, take) => put(`/api/best/${take}/${id}`);
export const saveStretch = (id, take, stretch) =>
  put(`/api/stretch/${take}/${id}`, JSON.stringify(stretch));

export const fetchTake = (id, take) => fetchSamples(context, `/recordings/${id}-${take}.wav`);

export function stopPlaying() {
  clearTimeout(letGo);
  engine.silence();
  playing?.stop();
  playing = null;
}

export async function playSamples(samples) {
  await context.resume();
  stopPlaying();
  playing = new AudioBufferSourceNode(context, { buffer: toBuffer(context, samples) });
  playing.connect(context.destination);
  playing.start();
}

export const playTake = async (id, take) => playSamples(await fetchTake(id, take));

// Plays a sound or word the way the child will hear it.
export async function playAsUsed(id, take) {
  await context.resume();
  const samples = await fetchTake(id, take);
  stopPlaying();
  engine.sounds[id] = prepare(context, id, samples, loadSettings().loopMs);
  engine.touch();
  engine.visit(id);
  letGo = setTimeout(() => engine.lift(), LISTEN * 1000);
}

export function explain(error) {
  if (error.name === 'NotAllowedError') {
    return 'The microphone is blocked. Allow it for this page in the browser and in System Settings.';
  }
  return error.name === 'NotFoundError' ? 'No microphone was found.' : error.message;
}

// Shows a prompt's text or example, with the sound marked.
export function showMarked(element, [before, marked, after]) {
  const mark = document.createElement('mark');
  mark.textContent = marked;
  element.replaceChildren(before, ...(marked ? [mark] : []), after);
}

export function button(text, label, action) {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = text;
  if (label) element.setAttribute('aria-label', label);
  element.addEventListener('click', action);
  return element;
}
