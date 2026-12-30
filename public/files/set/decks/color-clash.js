import { colorBars, colorValues, toValues } from './shared.js';

// Each language's words for the colors. Where the writing isn't Latin, a word comes with its
// romanization, for the word list and for reading aloud.
const LANGUAGES = {
  en: { label: 'English', red: 'red', orange: 'orange', yellow: 'yellow', green: 'green', blue: 'blue', pink: 'pink' },
  es: { label: 'Spanish', red: 'rojo', orange: 'naranja', yellow: 'amarillo', green: 'verde', blue: 'azul', pink: 'rosa' },
  de: { label: 'German', red: 'rot', orange: 'orange', yellow: 'gelb', green: 'grün', blue: 'blau', pink: 'rosa' },
  fr: { label: 'French', red: 'rouge', orange: 'orange', yellow: 'jaune', green: 'vert', blue: 'bleu', pink: 'rose' },
  it: { label: 'Italian', red: 'rosso', orange: 'arancione', yellow: 'giallo', green: 'verde', blue: 'blu', pink: 'rosa' },
  ht: { label: 'Haitian Creole', red: 'wouj', orange: 'zoranj', yellow: 'jòn', green: 'vèt', blue: 'ble', pink: 'woz' },
  uk: {
    label: 'Ukrainian',
    red: ['червоний', 'chervonyi'], orange: ['помаранчевий', 'pomaranchevyi'], yellow: ['жовтий', 'zhovtyi'],
    green: ['зелений', 'zelenyi'], blue: ['синій', 'synii'], pink: ['рожевий', 'rozhevyi'],
  },
  fa: {
    label: 'Farsi',
    direction: 'rtl',
    red: ['قرمز', 'qermez'], orange: ['نارنجی', 'nārenji'], yellow: ['زرد', 'zard'],
    green: ['سبز', 'sabz'], blue: ['آبی', 'ābi'], pink: ['صورتی', 'surati'],
  },
  zh: {
    label: 'Mandarin',
    tag: 'zh-Hans',
    red: ['红色', 'hóngsè'], orange: ['橙色', 'chéngsè'], yellow: ['黄色', 'huángsè'],
    green: ['绿色', 'lǜsè'], blue: ['蓝色', 'lánsè'], pink: ['粉色', 'fěnsè'],
  },
};
const COLORS = ['red', 'orange', 'yellow', 'green', 'blue', 'pink'];

const languages = Object.entries(LANGUAGES).map(([id, { label }]) => ({ id, label, phrase: `in ${label}` }));
const colorPhrases = (values, phrase) => values.map((value) => ({ ...value, phrase: phrase(value.id) }));

function look(word, language) {
  const [text, romanized] = [LANGUAGES[language.id][word.id]].flat();
  const { tag = language.id, direction = 'ltr' } = LANGUAGES[language.id];
  return { text, romanized, tag, direction };
}

/** Whether some word is spelled the same in two of the languages, like "orange". */
function needsTags({ attributes: [{ values: words }, { values: chosen }] }) {
  return words.some((word) => new Set(chosen.map((language) => look(word, language).text)).size < chosen.length);
}

export default {
  id: 'color-clash',
  name: 'Color Clash',
  blurb: 'Color words in different languages, printed in the wrong colors.',
  tip: 'What a word means and the color of its ink are separate features, so “red” can be yellow! The word list shows what each word means.',
  goals: ['trio', 'bridge'],
  shape: 1,
  isDark: true,
  hasColor: true,
  attributes: [
    {
      id: 'word', name: 'Meaning', pool: toValues(...COLORS), start: ['red', 'orange', 'yellow'],
      verbs: ['means', 'mean', 'mean'],
    },
    { id: 'language', name: 'Language', pool: languages, start: ['en', 'es', 'de'] },
    {
      id: 'ink', name: 'Ink', pool: colorPhrases(colorValues(COLORS, true), (id) => `in ${id} ink`),
      start: ['red', 'orange', 'yellow'],
    },
    {
      id: 'place', name: 'Place', start: ['top', 'center', 'bottom'],
      pool: [
        { id: 'top', label: 'top', phrase: 'at the top' },
        { id: 'center', label: 'center', phrase: 'in the center' },
        { id: 'bottom', label: 'bottom', phrase: 'at the bottom' },
      ],
    },
  ],
  draw({ values: { word, language, ink, place } }, { bars, built }) {
    const { text, tag, direction } = look(word, language);
    // Chinese characters are twice as wide as letters. Only the longest words need to shrink.
    const letters = language.id === 'zh' ? text.length * 2 : text.length;
    const size = Math.min(language.id === 'zh' ? 24 : 18.5, 140 / letters);
    return `<span class="clash at-${place.id}" style="color:${ink.ink}">
      <span lang="${tag}" dir="${direction}" style="--size:${size}cqw">${text}</span>
      ${bars ? colorBars(built.attributes[2], ink) : ''}
      ${needsTags(built) ? `<small>${language.id}</small>` : ''}</span>`;
  },
  title({ values: { word, language } }) {
    const { text, romanized } = look(word, language);
    return romanized ?? text;
  },
  say: ({ values: { word, language, ink, place } }) => ({
    word: `means ${word.label}`, language: language.label, ink: `${ink.label} ink`, place: place.phrase,
  }),
  /** The words in use, for a table with a row for each meaning and a column for each language. */
  wordList({ attributes: [{ values: words }, { values: chosen }] }) {
    const inks = colorValues(COLORS, false);
    return {
      columns: chosen.map(({ label }) => label),
      rows: words.map((word) => ({
        label: word.label,
        ink: inks.find(({ id }) => id === word.id).ink,
        words: chosen.map((language) => look(word, language)),
      })),
    };
  },
  warnings({ choices }) {
    const isClash = choices.word.some((id) => choices.ink.includes(id));
    return isClash ? [] : ['The clash works best when the words and the inks are the same colors.'];
  },
};
