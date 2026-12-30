// The guided run: asks for one recording at a time and moves on by itself,
// stopping only when a take has a problem.
import { BATCH_PROMPTS } from './prompt-list.js';
import { TAKES_EACH } from './prompts.js';
import {
  collect,
  explain,
  getRecordings,
  openMicrophone,
  playAsUsed,
  playTake,
  saveRecording,
  showMarked,
  stopPlaying,
} from './recorder.js';

// Seconds to read a new prompt, and to get ready for one just read. Both are
// long enough for the click of a mouse or key to die away.
const READ = 4;
const READY = 1.8;
const SHOW_RESULT = 1;

const $ = (id) => document.getElementById(id);
let recorded = {};
let batch;
let running = false;
let last = null; // The prompt and take recorded last.
let shown = null;
const skipped = new Set();
const extra = {}; // How many more takes than usual to ask for, by prompt id.

// What a button or key asks for: go, redo or skip. One request is waited for
// at a time.
let asked = null;
let onAsk = null;
function ask(what) {
  if (!running) {
    if (what === 'go') run();
    return;
  }
  asked = what;
  onAsk?.();
}

// Waits until something is asked for, or for a number of seconds.
function pause(seconds) {
  return new Promise((resolve) => {
    if (asked) return resolve();
    const timer = seconds === undefined ? null : setTimeout(done, seconds * 1000);
    function done() {
      clearTimeout(timer);
      onAsk = null;
      resolve();
    }
    onAsk = done;
  });
}

function takeAsked() {
  const what = asked;
  asked = null;
  return what;
}

const takesOf = ({ id }) =>
  recorded[id]?.takes.filter(({ label }) => label === null).length ?? 0;
const missing = (prompt) =>
  Math.max(0, TAKES_EACH + (extra[prompt.id] ?? 0) - takesOf(prompt));
const nextPrompt = () => batch.prompts.find((p) => missing(p) && !skipped.has(p.id));

function showCount() {
  const { prompts } = batch;
  const done = prompts.filter((prompt) => !missing(prompt)).length;
  const seconds = prompts
    .filter((prompt) => missing(prompt) && !skipped.has(prompt.id))
    .reduce((sum, p) => sum + READ - READY + missing(p) * (READY + p.seconds + SHOW_RESULT), 0);
  const left = seconds ? `, about ${Math.ceil(seconds / 60)} min left` : '';
  $('progress').max = prompts.length;
  $('progress').value = done;
  $('count').textContent = `${done} of ${prompts.length} done${left}`;
}

function setPhase(name, message) {
  document.body.dataset.phase = name;
  $('phase').textContent = message;
}

function setBar(seconds) {
  const [animation] = $('bar').firstElementChild.getAnimations();
  animation?.cancel();
  if (!seconds) return;
  $('bar').firstElementChild.animate([{ width: '0' }, { width: '100%' }], seconds * 1000);
}

function showProblems(problems) {
  $('problems').replaceChildren(
    ...problems.map((text) => Object.assign(document.createElement('li'), { textContent: text })),
  );
}

function show(prompt) {
  shown = prompt;
  showMarked($('text'), prompt.text);
  $('example').replaceChildren();
  if (prompt.example) {
    const word = document.createElement('span');
    showMarked(word, prompt.example);
    $('example').append('as in ', word);
  }
  $('hint').textContent = prompt.hint;
}

function showButtons() {
  const phase = document.body.dataset.phase;
  $('go').textContent = !running
    ? 'Start'
    : phase === 'paused'
      ? 'Continue'
      : phase === 'problem'
        ? 'Keep it (P)'
        : 'Pause (P)';
  $('redo').classList.toggle('main', phase === 'problem');
  $('go').classList.toggle('main', phase !== 'problem');
  $('redo').disabled = !running || !last;
  $('skip').disabled = !running || phase === 'problem';
  $('play').disabled = !last || (running && phase !== 'paused' && phase !== 'problem');
}

function enter(phase, message) {
  setPhase(phase, message);
  showButtons();
}

// Records one take of a prompt. Returns false if something was asked for
// before it finished.
async function recordTake(prompt) {
  const isNew = prompt !== shown;
  show(prompt);
  const take = takesOf(prompt) + 1;
  enter('ready', take > 1 ? `Get ready: take ${take}` : 'Get ready');
  await pause(isNew ? READ : READY);
  if (asked) return false;

  enter('now', 'Now');
  setBar(prompt.seconds);
  const stop = new AbortController();
  onAsk = () => stop.abort();
  let samples;
  try {
    samples = await collect(prompt.seconds, stop.signal);
  } finally {
    onAsk = null;
    setBar(0);
  }
  if (!samples) return false;

  enter('saving', 'Saving…');
  const result = await saveRecording(prompt.id, samples);
  recorded = result.recordings;
  last = { prompt, take: result.take };
  showCount();
  const { problems } = recorded[prompt.id].takes.find((entry) => entry.take === result.take);
  if (problems.length) {
    showProblems(problems);
    enter('problem', 'Saved, but check this one');
    await pause();
    // Keeping it moves on, so it is not a request to pause.
    if (asked === 'go') takeAsked();
    stopPlaying();
    showProblems([]);
  } else {
    enter('good', 'Good');
    await pause(SHOW_RESULT);
  }
  return !asked;
}

async function run() {
  running = true;
  $('batch').disabled = true;
  let redo = null;
  try {
    enter('ready', 'Allow the microphone if the browser asks.');
    await openMicrophone((level) => {
      $('meter').value = Math.max(level, $('meter').value * 0.97);
    });
    for (let prompt = nextPrompt(); prompt; prompt = redo ?? nextPrompt()) {
      stopPlaying();
      if (await recordTake(prompt)) {
        redo = null;
        continue;
      }
      let what = takeAsked();
      if (what === 'go') {
        enter('paused', 'Paused');
        await pause();
        stopPlaying();
        what = takeAsked();
      }
      if (what === 'redo' && last) {
        redo = last.prompt;
        // Asks for one more take than there would have been.
        if (!missing(redo)) extra[redo.id] = takesOf(redo) + 1 - TAKES_EACH;
        else extra[redo.id] = (extra[redo.id] ?? 0) + 1;
        skipped.delete(redo.id);
      } else if (what === 'skip') {
        skipped.add(shown.id);
        redo = null;
      }
      showCount();
    }
    finish();
  } catch (error) {
    console.error(error);
    showProblems([explain(error)]);
    setPhase('paused', 'Stopped');
  } finally {
    running = false;
    asked = null;
    $('batch').disabled = false;
    showButtons();
  }
}

function clearPrompt() {
  shown = null;
  for (const id of ['text', 'example', 'hint']) $(id).replaceChildren();
}

function finish() {
  clearPrompt();
  setPhase('idle', skipped.size ? 'Finished, apart from skipped ones' : 'All recorded');
  $('hint').textContent = skipped.size
    ? 'Press Start to go back to the ones you skipped, or compare takes.'
    : 'Next, compare takes and choose the best of each by ear.';
  // Skipped prompts come back on the next run.
  skipped.clear();
}

function chooseBatch(chosen) {
  batch = chosen;
  $('compare').href = `record.html#${encodeURIComponent(batch.name)}`;
  skipped.clear();
  last = null;
  clearPrompt();
  showProblems([]);
  if (nextPrompt()) {
    setPhase('idle', `Ready to record: ${batch.name}`);
    $('hint').textContent =
      'Use a quiet room, and keep the same distance from the microphone. Read each prompt, wait for “Now”, then speak. It moves on by itself. You can stop at any time and carry on later.';
  } else finish();
  showCount();
  showButtons();
}

$('go').addEventListener('click', () => ask('go'));
$('redo').addEventListener('click', () => ask('redo'));
$('skip').addEventListener('click', () => ask('skip'));
$('play').addEventListener('click', () => {
  const { prompt, take } = last;
  const listen = prompt.kind === 'stretch' ? playTake : playAsUsed;
  listen(prompt.id, take).catch((error) => showProblems([explain(error)]));
});
const KEYS = { p: 'go', r: 'redo', s: 'skip', l: 'play' };
addEventListener('keydown', (event) => {
  if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
  // Letters choose from the list of batches when it has the focus.
  if (event.target === $('batch')) return;
  const id = KEYS[event.key.toLowerCase()];
  if (id) $(id).click();
});
document.addEventListener('visibilitychange', () => {
  const phase = document.body.dataset.phase;
  if (document.hidden && running && phase !== 'paused' && phase !== 'problem') ask('go');
});

try {
  recorded = await getRecordings();
  for (const { name } of BATCH_PROMPTS) $('batch').append(new Option(name));
  const isDone = ({ prompts }) => prompts.every((prompt) => !missing(prompt));
  const first = BATCH_PROMPTS.find((candidate) => !isDone(candidate)) ?? BATCH_PROMPTS[0];
  $('batch').value = first.name;
  $('batch').addEventListener('change', () => {
    chooseBatch(BATCH_PROMPTS.find(({ name }) => name === $('batch').value));
  });
  chooseBatch(first);
  $('go').disabled = false;
} catch (error) {
  console.error(error);
  setPhase('idle', explain(error));
}
