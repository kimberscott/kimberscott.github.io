import { Ball } from './ball.js';
import { Engine } from './engine.js';
import { drawSymbol } from './letters.js';
import { DEFAULTS, loadSamples, loadSettings, prepare, saveSettings } from './library.js';
import { SOUNDS, WORDS } from './sounds.js';

const $ = (id) => document.getElementById(id);
const letters = $('letters');
const track = $('track');

const settings = loadSettings();
let samples;
let engine;
let word;
let stops = []; // One per sound: { text, sound, letter, mark, caret, x, from }, in order.
let position = -1; // Index into stops, or -1 before the first sound.

const ball = new Ball({
  element: $('ball'),
  track,
  onPickUp() {
    ball.element.classList.remove('nudge');
    engine.context.resume();
    engine.touch();
    measure();
  },
  onMove: moveTo,
  onLetGo() {
    engine.lift();
    position = -1;
    showPosition();
  },
});

function showWord(next) {
  ball.letGo();
  engine?.silence();
  word = next;
  letters.replaceChildren();
  $('marks').replaceChildren();
  letters.setAttribute('aria-label', word);
  stops = [];
  let wordUnits = 0;
  for (const [text, sound] of WORDS[word]) {
    const letter = drawSymbol(text, { line: SOUNDS[sound]?.line, small: !sound });
    const units = letter.viewBox.baseVal.width;
    letter.style.setProperty('--units', units);
    wordUnits += units;
    letters.append(letter);
    if (!sound) continue;
    const mark = document.createElement('div');
    $('marks').append(mark);
    stops.push({ text, sound, letter, mark });
  }
  letters.style.setProperty('--word-units', wordUnits);
  // A quick sound that leads into another gets a caret: go past, don't stop.
  stops.forEach((stop, i) => {
    stop.caret = Boolean(SOUNDS[stop.sound].quick) && i < stops.length - 1;
    stop.mark.className = stop.caret ? 'caret' : 'dot';
  });
  for (const button of $('words').children) {
    button.setAttribute('aria-pressed', String(button.textContent === word));
  }
  ball.element.setAttribute('aria-valuemax', stops.length);
  measure();
  showPosition();
  prepareWord();
}

// Building a loop takes a moment, so only the sounds a word needs are made, and
// before the ball can reach them.
function prepareWord() {
  if (!engine) return;
  for (const id of [...stops.map((stop) => stop.sound), `word-${word}`]) {
    engine.sounds[id] ??= prepare(engine.context, id, samples[id], settings.loopMs);
  }
}

// Each sound's zone starts halfway from the letter before it. A silent letter
// has no zone, so the sound before it carries on underneath. A caret's zone
// starts at the caret, so its sound and the push come together, and the next zone
// starts just after it, so the two sounds join however slowly the ball rolls.
function measure() {
  const left = track.getBoundingClientRect().left;
  const nearest = ball.element.offsetWidth * 0.6; // Room to pick up the ball in silence.
  stops.forEach((stop, i) => {
    const box = stop.letter.getBoundingClientRect();
    const letterBefore = stop.letter.previousElementSibling?.getBoundingClientRect();
    const edge = letterBefore ? (letterBefore.right + box.left) / 2 : box.left;
    stop.x = box.left + box.width / 2 - left;
    if (stop.caret) stop.from = stop.x - 6;
    else if (stops[i - 1]?.caret) stop.from = stops[i - 1].x + 6;
    else stop.from = Math.min(stop.x, Math.max(nearest, edge - left));
    stop.mark.style.left = `${stop.x}px`;
  });
}

// Keeps a ball resting on a boundary from flickering between two sounds.
const STICKY = 5;

function positionAt(x) {
  return stops.findLastIndex((stop, i) => x >= stop.from + (i <= position ? -STICKY : STICKY));
}

function moveTo(x) {
  const target = positionAt(x);
  if (target === position) return;
  const forward = target > position;
  // Visit everything passed on the way, since a fast finger can skip letters
  // between two pointer events.
  while (position !== target) {
    const before = stops[position]?.sound;
    position += forward ? 1 : -1;
    const sound = stops[position]?.sound ?? null;
    // A held sound carries on through a second letter that says the same.
    if (sound !== before || SOUNDS[sound].quick) engine.visit(sound);
  }
  showPosition();
  if (settings.push && forward && stops[position].caret) {
    stops[position].mark.classList.add('pushed');
    ball.push(stops[position + 1].x);
  }
}

function showPosition() {
  stops.forEach((stop, i) => {
    stop.letter.classList.toggle('on', i === position);
    stop.mark.classList.toggle('on', i === position);
    if (i > position) stop.mark.classList.remove('pushed');
  });
  ball.element.setAttribute('aria-valuenow', position + 1);
  ball.element.setAttribute('aria-valuetext', stops[position]?.text ?? 'start');
}

ball.element.addEventListener('keydown', (event) => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (event.key === 'Escape') ball.letGo();
  if (!step || ball.pointer !== null) return;
  event.preventDefault();
  if (!ball.held) ball.pickUp();
  const next = Math.min(stops.length - 1, position + step);
  if (next < 0) ball.letGo();
  else ball.moveTo(stops[next].x);
});
ball.element.addEventListener('blur', () => ball.letGo());

// Touching anywhere else on the arrow points back to the ball.
track.addEventListener('pointerdown', (event) => {
  if (event.target === ball.element || ball.held) return;
  ball.element.classList.remove('nudge');
  void ball.element.offsetWidth; // Restarts the animation.
  ball.element.classList.add('nudge');
});

// A long press would otherwise open a menu or select text.
$('stage').addEventListener('contextmenu', (event) => event.preventDefault());

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  ball.letGo();
  engine?.silence();
});
addEventListener('resize', () => {
  ball.letGo();
  measure();
});

for (const name of Object.keys(WORDS)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = name;
  button.addEventListener('click', () => showWord(name));
  $('words').append(button);
}

$('whole').addEventListener('click', () => {
  engine.context.resume();
  engine.silence();
  engine.playOnce(engine.sounds[`word-${word}`].buffer);
});

function showSettings() {
  $('push').checked = settings.push;
  $('loop').value = settings.loopMs;
  $('fade').value = settings.fadeMs;
  $('loop-value').textContent = `${settings.loopMs} ms`;
  $('fade-value').textContent = `${settings.fadeMs} ms`;
}

function changeSettings(change) {
  const newLoops = 'loopMs' in change && change.loopMs !== settings.loopMs;
  Object.assign(settings, change);
  saveSettings(settings);
  showSettings();
  engine.fadeMs = settings.fadeMs;
  if (newLoops) {
    engine.sounds = {};
    prepareWord();
  }
}

// Rebuilding the loops takes a moment, so it waits until the slider is released.
$('loop').addEventListener('input', () => {
  $('loop-value').textContent = `${$('loop').value} ms`;
});
$('loop').addEventListener('change', () => changeSettings({ loopMs: Number($('loop').value) }));
$('fade').addEventListener('input', () => changeSettings({ fadeMs: Number($('fade').value) }));
$('push').addEventListener('change', () => changeSettings({ push: $('push').checked }));
$('reset').addEventListener('click', () => changeSettings({ ...DEFAULTS }));

const behindCover = document.querySelectorAll('nav, main, footer');
behindCover.forEach((element) => (element.inert = true));

$('start').addEventListener('click', async () => {
  $('start').disabled = true;
  $('start-message').textContent = 'Loading sounds…';
  let context;
  try {
    // Created and resumed during the press, which is what unlocks sound.
    context = new AudioContext({ latencyHint: 'interactive' });
    await context.resume();
    samples = await loadSamples(context, (loaded, total) => {
      $('start-message').textContent = `Loading sounds… ${loaded} of ${total}`;
    });
    engine = new Engine(context, settings.fadeMs);
    prepareWord();
    globalThis.soundOut = { engine }; // For looking into problems from the console.
    $('cover').remove();
    behindCover.forEach((element) => (element.inert = false));
    measure();
  } catch (error) {
    console.error(error);
    context?.close();
    $('start').disabled = false;
    $('start-message').textContent =
      'The sounds did not load. Check the connection, then press Start again.';
  }
});

showSettings();
showWord(Object.keys(WORDS)[0]);
