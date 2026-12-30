// The overview: every take of every sound and word, to compare and choose from.
import { BATCH_PROMPTS } from './prompt-list.js';
import {
  button,
  chooseBest,
  collect,
  context,
  explain,
  fetchTake,
  getRecordings,
  openMicrophone,
  playAsUsed,
  playSamples,
  playTake,
  saveRecording,
  saveStretch,
  showMarked,
  stopPlaying,
} from './recorder.js';

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let recorded = {};
let busy = false;

const say = (text) => ($('message').textContent = text);

// Runs an action, one at a time, and shows any error.
async function attempt(action) {
  if (busy) return;
  busy = true;
  try {
    await action();
  } catch (error) {
    console.error(error);
    say(explain(error));
  } finally {
    busy = false;
  }
}

const element = (tag, className, ...children) => {
  const made = document.createElement(tag);
  made.className = className;
  made.append(...children);
  return made;
};

const nameOf = (prompt) =>
  prompt.kind === 'stretch' ? `${prompt.text.join('')}, stretched` : prompt.text[0];

async function record(prompt, group) {
  stopPlaying();
  say('Allow the microphone if the browser asks.');
  await openMicrophone((level) => {
    $('meter').value = Math.max(level, $('meter').value * 0.97);
  });
  say(`Get ready: ${nameOf(prompt)}`);
  // Long enough for the click of the mouse to die away.
  await wait(1200);
  say(`Now: ${nameOf(prompt)}`);
  const samples = await collect(prompt.seconds);
  say('Saving…');
  const result = await saveRecording(prompt.id, samples);
  recorded = result.recordings;
  say(`Saved ${nameOf(prompt)}, take ${result.take}`);
  group.render();
}

function takeRow(prompt, entry, group) {
  const { take, label, made, problems } = entry;
  const title =
    label ?? (prompt.kind === 'stretch' ? `“${prompt.text.join('')}”, take ${take}` : `Take ${take}`);
  const name = `${nameOf(prompt)}, ${title}`;
  const play = (text, how) =>
    button(text, `${text}: ${name}`, () => attempt(() => how(prompt.id, take)));
  const row = element('div', 'take', element('span', 'title', title), play('Play', playTake));

  if (prompt.kind === 'stretch') {
    row.append(
      button('Adjust', `Adjust the part used from ${name}`, () =>
        attempt(async () => {
          if (row.nextElementSibling?.matches('.adjust')) row.nextElementSibling.remove();
          else row.after(await adjuster(prompt, take, group));
        }),
      ),
    );
  } else {
    const best = document.createElement('input');
    best.type = 'radio';
    best.name = `best-${prompt.id}`;
    best.checked = recorded[prompt.id].best === take;
    best.setAttribute('aria-label', `Best: ${name}`);
    best.addEventListener('change', async () => {
      try {
        recorded = (await chooseBest(prompt.id, take)).recordings;
      } catch (error) {
        say(explain(error));
        group.render();
      }
    });
    row.append(play('As used', playAsUsed), element('label', '', best, ' Best'));
  }
  for (const problem of problems) row.append(element('p', 'problem', problem));
  return row;
}

// Lets the part of a stretched word that is used be changed by hand.
async function adjuster(prompt, take, group) {
  const samples = await fetchTake(prompt.id, take);
  const length = samples.length / context.sampleRate;
  const from = `${prompt.id}-${take}`;
  const current = recorded[prompt.sound]?.takes.find(({ made }) => made?.from === from)?.made;
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 160;

  const slider = (text, value) => {
    const input = document.createElement('input');
    Object.assign(input, { type: 'range', min: 0, max: length, step: 0.01 });
    input.value = value;
    const output = document.createElement('output');
    input.addEventListener('input', draw);
    return { input, output, label: element('label', '', text, input, output) };
  };
  const start = slider('Start', current?.start ?? length * 0.3);
  const end = slider('End', current?.end ?? length * 0.7);
  const even = document.createElement('input');
  even.type = 'checkbox';
  even.checked = current?.even ?? false;

  const style = getComputedStyle(document.body);
  const peaks = Array.from({ length: canvas.width }, (_, i) => {
    const size = samples.length / canvas.width;
    const part = samples.subarray(Math.floor(i * size), Math.floor((i + 1) * size));
    return part.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  });
  // A stray knock is much louder than a voice, and must not flatten the rest.
  const tall = [...peaks].sort((a, b) => a - b)[Math.floor(peaks.length * 0.95)] || 1;
  function draw() {
    const from = Number(start.input.value);
    const to = Number(end.input.value);
    start.output.textContent = `${from.toFixed(2)} s`;
    end.output.textContent = `${to.toFixed(2)} s`;
    use.disabled = listen.disabled = to - from < 0.15;
    const pen = canvas.getContext('2d');
    pen.clearRect(0, 0, canvas.width, canvas.height);
    peaks.forEach((peak, i) => {
      const seconds = (i / canvas.width) * length;
      const inside = seconds >= from && seconds <= to;
      pen.fillStyle = style.getPropertyValue(inside ? '--accent-drawn' : '--line-drawn');
      const height = Math.max(2, Math.min(1, peak / tall) * canvas.height);
      pen.fillRect(i, (canvas.height - height) / 2, 1, height);
    });
  }

  const listen = button('Play this part', '', () =>
    attempt(() => {
      const at = ({ input }) => Math.round(Number(input.value) * context.sampleRate);
      return playSamples(samples.slice(at(start), at(end)));
    }),
  );
  const use = button('Use this part', '', () =>
    attempt(async () => {
      stopPlaying();
      const result = await saveStretch(prompt.id, take, {
        start: Number(start.input.value),
        end: Number(end.input.value),
        even: even.checked,
      });
      recorded = result.recordings;
      group.render();
      say('Updated. Play it “As used”, and choose it as best if you like it.');
    }),
  );
  const panel = element(
    'div',
    'adjust',
    canvas,
    start.label,
    end.label,
    element('label', '', even, ' Even out the voice (not for noisy or gliding sounds)'),
    element('div', 'take', listen, use),
  );
  draw();
  return panel;
}

// A sound's takes, said alone and in a word, or a whole word's takes.
function makeGroup(prompts) {
  const main = prompts.at(-1);
  const section = document.createElement('section');
  const group = {
    section,
    render() {
      const heading = document.createElement('h2');
      heading.textContent = main.text[0];
      section.replaceChildren(heading);
      if (main.example) {
        const word = document.createElement('span');
        showMarked(word, main.example);
        section.append(element('p', 'quiet', 'as in ', word));
      }
      // The takes to choose from come first, then the words they came from.
      for (const prompt of [...prompts].reverse()) {
        for (const entry of recorded[prompt.id]?.takes ?? []) {
          section.append(takeRow(prompt, entry, group));
        }
        section.append(
          button(`Record ${nameOf(prompt)}`, '', () => attempt(() => record(prompt, group))),
          element('p', 'quiet', prompt.hint),
        );
      }
    },
  };
  return group;
}

function showBatch(name) {
  const { prompts } = BATCH_PROMPTS.find((batch) => batch.name === name);
  const groups = Map.groupBy(prompts, (prompt) => prompt.sound ?? prompt.id);
  $('sections').replaceChildren(
    ...[...groups.values()].map((own) => {
      const group = makeGroup(own);
      group.render();
      return group.section;
    }),
  );
}

try {
  recorded = await getRecordings();
  for (const { name } of BATCH_PROMPTS) $('batch').append(new Option(name));
  const wanted = decodeURIComponent(location.hash.slice(1));
  if (BATCH_PROMPTS.some(({ name }) => name === wanted)) $('batch').value = wanted;
  $('batch').addEventListener('change', () => {
    history.replaceState(null, '', `#${encodeURIComponent($('batch').value)}`);
    showBatch($('batch').value);
  });
  showBatch($('batch').value);
  say('Ready');
} catch (error) {
  console.error(error);
  say(explain(error));
}
