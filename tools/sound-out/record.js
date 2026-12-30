import { makeWord } from '../../public/files/sound-out/dsp.js';
import { fetchSamples, loadSettings, prepare, toBuffer } from '../../public/files/sound-out/library.js';
import { SOUNDS } from '../../public/files/sound-out/sounds.js';
import { PROMPTS, TAKES } from './prompts.js';
import { encodeWav, recordingProblem } from './wav.js';

const message = document.getElementById('message');
const meter = document.getElementById('meter');
const context = new AudioContext();
let capture;
let onSamples = null;
let busy = false;
let recorded = {};
let playing = null;

const isHeld = (id) => Boolean(SOUNDS[id] && !SOUNDS[id].quick);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function openMicrophone() {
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
    meter.value = data.reduce((m, v) => Math.max(m, Math.abs(v)), meter.value * 0.97);
    onSamples?.(data);
  };
  context.createMediaStreamSource(stream).connect(capture);
}

function collect(seconds) {
  const samples = new Float32Array(Math.round(seconds * context.sampleRate));
  let filled = 0;
  return new Promise((resolve) => {
    onSamples = (data) => {
      const part = data.subarray(0, samples.length - filled);
      samples.set(part, filled);
      filled += part.length;
      if (filled === samples.length) {
        onSamples = null;
        resolve(samples);
      }
    };
  });
}

async function put(path, body) {
  const response = await fetch(path, { method: 'PUT', body });
  if (!response.ok) throw new Error('Saving failed. Is the server still running?');
  recorded = await response.json();
}

async function record(prompt, take) {
  if (busy) return;
  busy = true;
  stopPlaying();
  try {
    message.textContent = 'Allow the microphone if the browser asks.';
    await openMicrophone();
    message.textContent = `Get ready: ${prompt.label}`;
    // Long enough for the click of the mouse to die away.
    await wait(1200);
    message.textContent = `Now: ${prompt.label}`;
    const samples = await collect(prompt.seconds);
    message.textContent = 'Saving…';
    await put(`/api/recordings/${prompt.id}/${take}`, encodeWav(samples, context.sampleRate));
    message.textContent = `Saved ${prompt.label}, take ${take}`;
    render(prompt);
    showProblem(prompt, take, samples);
  } catch (error) {
    message.textContent =
      error.name === 'NotAllowedError'
        ? 'The microphone is blocked. Allow it for this page in the browser and in System Settings.'
        : error.name === 'NotFoundError'
          ? 'No microphone was found.'
          : error.message;
  } finally {
    busy = false;
  }
}

function stopPlaying() {
  playing?.stop();
  playing = null;
}

async function play(prompt, take, asUsed) {
  if (busy) return;
  await context.resume();
  const samples = await fetchSamples(context, `/recordings/${prompt.id}-${take}.wav`);
  stopPlaying();
  const held = isHeld(prompt.id);
  let buffer = toBuffer(context, samples);
  if (asUsed) {
    buffer = SOUNDS[prompt.id]
      ? prepare(context, prompt.id, samples, loadSettings().loopMs).buffer
      : toBuffer(context, makeWord(samples, context.sampleRate));
  }
  playing = new AudioBufferSourceNode(context, { buffer, loop: asUsed && held });
  playing.connect(context.destination);
  playing.start();
  if (asUsed && held) playing.stop(context.currentTime + 5);
}

function button(text, label, action) {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = text;
  element.setAttribute('aria-label', label);
  element.addEventListener('click', () =>
    Promise.resolve(action()).catch((error) => (message.textContent = error.message)),
  );
  return element;
}

function showProblem(prompt, take, samples) {
  const problem = recordingProblem(samples, context.sampleRate, isHeld(prompt.id));
  if (!problem) return;
  const note = document.createElement('p');
  note.className = 'problem';
  note.textContent = problem;
  document.getElementById(`${prompt.id}-${take}`).append(note);
}

function render(prompt) {
  const section = document.getElementById(prompt.id);
  section.querySelectorAll('.take').forEach((row) => row.remove());
  const entry = recorded[prompt.id];
  const own = Array.from({ length: TAKES }, (_, i) => i + 1);
  const made = entry?.takes.filter((take) => take > TAKES) ?? [];
  for (const take of [...own, ...made]) {
    const row = document.createElement('div');
    row.className = 'take';
    row.id = `${prompt.id}-${take}`;
    const name = `${prompt.label}, take ${take}`;
    const done = entry?.takes.includes(take);
    row.append(
      take > TAKES
        ? (entry.labels[take] ?? `Take ${take}`)
        : button(done ? `Record ${take} again` : `Record ${take}`, `Record ${name}`, () =>
            record(prompt, take),
          ),
    );
    if (done) {
      const best = document.createElement('input');
      best.type = 'radio';
      best.name = `best-${prompt.id}`;
      best.checked = entry.best === take;
      best.addEventListener('change', () =>
        put(`/api/best/${prompt.id}/${take}`).catch((error) => {
          message.textContent = error.message;
        }),
      );
      const label = document.createElement('label');
      label.append(best, ' Best');
      row.append(
        button('Play', `Play ${name}`, () => play(prompt, take, false)),
        button('As used', `Play ${name} as used`, () => play(prompt, take, true)),
        label,
      );
    }
    section.append(row);
  }
}

recorded = await (await fetch('/api/recordings')).json();
for (const prompt of PROMPTS) {
  const section = document.createElement('section');
  section.id = prompt.id;
  const heading = document.createElement('h2');
  heading.textContent = prompt.label;
  const hint = document.createElement('p');
  hint.textContent = prompt.hint;
  section.append(heading, hint);
  document.getElementById('prompts').append(section);
  render(prompt);
}
