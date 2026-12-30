// Turns the data in prompts.js into the list of things to record.
import { SOUNDS, WORDS } from '../../public/files/sound-out/sounds.js';
import { BATCHES, HINTS, SAY, SECONDS } from './prompts.js';

// Splits 's[a]d' into what comes before, inside and after the brackets.
const marked = (word) => word.split(/[[\]]/);

// A prompt has:
//   id       names its recordings: a sound, stretch-<sound> or word-<word>
//   kind     quick, held, stretch or word
//   sound    the sound it is for, or null for a whole word
//   text     the main thing to show, as [before, marked, after]
//   example  a word that has the sound, in the same form, or null
//   hint, seconds
function promptsFor(sound) {
  const { quick, start, end } = SOUNDS[sound];
  const { name, as, stretch, stay } = SAY[sound];
  const hint = (key) => HINTS[key].replace('{stay}', stay);
  const prompts = [];
  if (stretch) {
    prompts.push({
      id: `stretch-${sound}`,
      kind: 'stretch',
      sound,
      text: marked(stretch),
      example: null,
      hint: hint(end ? 'stretchEnd' : 'stretch'),
      seconds: SECONDS.stretch,
    });
  }
  const kind = quick ? 'quick' : 'held';
  prompts.push({
    id: sound,
    kind,
    sound,
    text: [name, '', ''],
    example: marked(as),
    hint: hint(quick ? 'quick' : start ? 'start' : end ? 'end' : 'held'),
    seconds: SECONDS[kind],
  });
  return prompts;
}

const promptForWord = (word) => ({
  id: `word-${word}`,
  kind: 'word',
  sound: null,
  text: [word, '', ''],
  example: null,
  hint: HINTS.word,
  seconds: SECONDS.word,
});

const planned = new Set(BATCHES.flatMap(({ words }) => words));
const others = Object.keys(WORDS).filter((word) => !planned.has(word));

// The batches as { name, prompts }. Words the page uses that are in no batch
// come last, so they can be recorded too.
export const BATCH_PROMPTS = [
  ...BATCHES,
  ...(others.length ? [{ name: 'Other words', sounds: [], words: others }] : []),
].map(({ name, sounds, words }) => ({
  name,
  prompts: [...sounds.flatMap(promptsFor), ...words.map(promptForWord)],
}));

export const PROMPTS = new Map(
  BATCH_PROMPTS.flatMap(({ prompts }) => prompts.map((prompt) => [prompt.id, prompt])),
);
