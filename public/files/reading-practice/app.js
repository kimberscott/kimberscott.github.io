import { drawWord } from './notation.js';
import { countSound, namesFor, NO_LIMITS, parseSentence, sentenceProblems, wordFacts, wordProblems } from './rules.js';
import { DEFAULT_NAME, SENTENCES } from './sentences.js';
import { EXCEPTIONS, KNOWN_AT_START, SOUNDS, soundKey } from './sounds.js';
import { WORDS } from './words.js';

const STORAGE_KEY = 'reading-practice';
const $ = (selector) => document.querySelector(selector);

// Names start with a capital, as does each part of a name like Mary-Jo.
const capitalize = (name) => name.replace(/(^|[ -])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase());

// ---- Settings ----

const defaults = () => ({
  order: SOUNDS.map(soundKey),
  known: SOUNDS.slice(0, KNOWN_AT_START).map(soundKey),
  exceptions: Object.keys(EXCEPTIONS).filter((word) => EXCEPTIONS[word].on),
  names: [],
  skip: [],
  blendStart: false,
  blendEnd: false,
  quick: 'yes',
  commas: true,
  questions: true,
  wordCount: 8,
  count: 8,
  length: 99,
  feature: '',
  size: 'large',
});

function load() {
  const settings = defaults();
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch { /* unreadable or blocked: use the defaults */ }
  for (const key of Object.keys(settings)) {
    if (saved && typeof saved[key] === typeof settings[key]) settings[key] = saved[key];
  }
  // Fit the saved order to the current sound list, adding new sounds last.
  const all = SOUNDS.map(soundKey);
  settings.order = [...new Set([...settings.order, ...all])].filter((s) => all.includes(s));
  const known = settings.known.filter((s) => all.includes(s));
  // An empty list is a choice; a list of nothing but unknown sounds is not.
  settings.known = known.length || !settings.known.length ? known : defaults().known;
  settings.names = settings.names.map(capitalize);
  return settings;
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch { /* storage is blocked: settings last until the page closes */ }
}

let settings = load();
const soundFor = (key) => SOUNDS.find((s) => soundKey(s) === key);
const optionFor = (key) => new Option(`${soundFor(key).label} (${soundFor(key).example})`, key);
const can = () => ({
  ...settings,
  known: new Set(settings.known),
  exceptions: new Set(settings.exceptions),
});

// ---- Choosing words and sentences ----

let words = [];
let sentences = []; // { text, name }
let removed = new Set(); // sentences not to bring back until the next mix
let gap = 0; // sentences removed and not replaced

function shuffle(list) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Shuffled, with those using the featured sound most coming first.
function featuredFirst(list, count) {
  const mixed = shuffle(list);
  if (!settings.feature) return mixed;
  const counts = new Map(mixed.map((item) => [item, count(item)]));
  return mixed.sort((a, b) => counts.get(b) - counts.get(a));
}

function availableWords() {
  const child = can();
  return Object.keys(WORDS).filter((word) => !wordProblems(word, WORDS[word], child).length);
}

function availableSentences() {
  const child = can();
  return SENTENCES.filter((text) => !sentenceProblems(text, child).length);
}

const sentencePool = (available = availableSentences()) => featuredFirst(
  available.filter((text) => !removed.has(text) && !sentences.some((s) => s.text === text)),
  (text) => countSound(text, settings.feature),
);
const sentenceTarget = () => settings.count - gap;

function withName(text) {
  return { text, name: text.includes('{name}') ? shuffle(namesFor(can()))[0] : null };
}

// Keeps what still fits the settings, then fills up or trims to the count.
function refresh() {
  const okWords = availableWords();
  const kept = words.filter((word) => okWords.includes(word));
  const pool = featuredFirst(okWords.filter((word) => !kept.includes(word)),
    (word) => Number(wordFacts(WORDS[word]).keys.has(settings.feature)));
  const quickLimit = settings.quick === 'fewer' ? Math.floor(settings.wordCount / 4) : Infinity;
  let quickStarts = 0;
  words = [];
  for (const word of [...kept, ...pool]) {
    if (words.length >= settings.wordCount) break;
    if (wordFacts(WORDS[word]).quickStart && ++quickStarts > quickLimit) continue;
    words.push(word);
  }

  const okSentences = availableSentences();
  const okNames = namesFor(can());
  sentences = sentences
    .filter((s) => okSentences.includes(s.text))
    .map((s) => (s.name && !okNames.includes(s.name) ? withName(s.text) : s));
  sentences = [...sentences, ...sentencePool(okSentences).slice(0, sentenceTarget()).map(withName)]
    .slice(0, sentenceTarget());
  showResults();
}

function newMix() {
  words = [];
  sentences = [];
  removed = new Set();
  gap = 0;
  refresh();
}

// ---- Showing the results ----

// The built-in name is stored in lowercase, like the rest of the word list.
const shown = (word) => (word === DEFAULT_NAME ? capitalize(word) : word);
const plain = ({ text, name }) => text.replace('{name}', () => shown(name));

function element(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const drawing = (ariaLabel, innerHTML, className = '') =>
  element('div', { role: 'img', ariaLabel, innerHTML, className });

function showResults() {
  $('#results').dataset.size = settings.size;
  $('#word-section').hidden = !words.length;
  $('#sentence-section').hidden = !sentences.length;
  $('#words').replaceChildren(...words.map((word) =>
    element('li', {}, drawing(shown(word), drawWord(shown(word), WORDS[word])))));
  $('#sentences').replaceChildren(...sentences.map((sentence, i) => {
    const label = plain(sentence);
    const html = parseSentence(sentence.text).map(({ word, mark }) => (word === '{name}'
      ? drawWord(shown(sentence.name), sentence.name === DEFAULT_NAME ? WORDS[DEFAULT_NAME] : null, mark)
      : drawWord(word, WORDS[word], mark))).join('');
    const tool = (name, onclick) => element('button', { type: 'button', textContent: name, ariaLabel: `${name}: ${label}`, onclick });
    const swap = tool('Swap', () => swapSentence(i));
    const remove = tool('Remove', () => removeSentence(i));
    return element('li', {}, drawing(label, html, 'text'), element('div', { className: 'tools' }, swap, remove));
  }));

  if (!words.length && !sentences.length && settings.wordCount + settings.count > gap) {
    say('Nothing fits these settings yet. Try ticking more sounds.');
    return;
  }
  const notes = [];
  if (words.length < settings.wordCount) notes.push(`${words.length} of ${settings.wordCount} words`);
  const target = sentenceTarget();
  if (sentences.length < target) notes.push(`${sentences.length} of ${target} sentences`);
  say(notes.length ? `Only ${notes.join(' and ')} fit these settings.` : '');
}

function say(message) {
  $('#status').textContent = message;
}

function focusTool(row, column) {
  const rows = $('#sentences').children;
  const target = rows[Math.min(row, rows.length - 1)]?.querySelectorAll('.tools button')[column];
  (target ?? $('#mix')).focus();
}

function removeSentence(i) {
  removed.add(sentences[i].text);
  gap++;
  const label = plain(sentences[i]);
  sentences.splice(i, 1);
  showResults();
  say(`Removed “${label}”`);
  focusTool(i, 1);
}

function swapSentence(i) {
  const [next] = sentencePool();
  if (!next) {
    say('No other sentences fit these settings. New mix brings back ones you swapped or removed.');
    return;
  }
  removed.add(sentences[i].text);
  sentences[i] = withName(next);
  showResults();
  say(`Now “${plain(sentences[i])}”`);
  focusTool(i, 0);
}

// ---- Showing and changing the settings ----

let editingOrder = false;

// A tick box for one item in settings[key], which keeps the order of `all`.
function tickBox(key, all, item, onTick) {
  return element('input', {
    type: 'checkbox',
    checked: settings[key].includes(item),
    onchange: ({ target }) => {
      settings[key] = all.filter((x) => (x === item ? target.checked : settings[key].includes(x)));
      onTick();
    },
  });
}

function showSounds() {
  $('#sounds').classList.toggle('editing', editingOrder);
  $('#edit-order').setAttribute('aria-pressed', editingOrder);
  $('#edit-order').textContent = editingOrder ? 'Done' : 'Change the order';
  $('#sounds').replaceChildren(...settings.order.map((sound, i) => {
    const { label, example } = soundFor(sound);
    const box = tickBox('known', settings.order, sound, soundsChanged);
    const item = element('li', {}, element('label', {}, box, element('b', { textContent: label }), element('small', { textContent: example })));
    if (editingOrder) {
      for (const [step, arrow, way] of [[-1, '↑', 'earlier'], [1, '↓', 'later']]) {
        item.append(element('button', {
          type: 'button',
          textContent: arrow,
          ariaLabel: `Move ${label} ${way}`,
          disabled: !settings.order[i + step],
          onclick: () => moveSound(i, step),
        }));
      }
    }
    return item;
  }));

  $('#through').replaceChildren(
    new Option('choose…', ''),
    ...settings.order.map(optionFor),
  );
}

function moveSound(i, step) {
  const [sound] = settings.order.splice(i, 1);
  settings.order.splice(i + step, 0, sound);
  save();
  showSounds();
  showFeature();
  const buttons = [...$('#sounds').children[i + step].querySelectorAll('button')];
  const sameWay = buttons[step < 0 ? 0 : 1];
  (sameWay.disabled ? buttons.find((b) => !b.disabled) : sameWay).focus();
}

// Only a ticked sound can be featured.
function showFeature() {
  const known = settings.order.filter((s) => settings.known.includes(s));
  if (!known.includes(settings.feature)) settings.feature = '';
  $('#feature').replaceChildren(
    new Option('None', ''),
    ...known.map(optionFor),
  );
  $('#feature').value = settings.feature;
}

function soundsChanged() {
  showFeature();
  showExceptions();
  save();
  refresh();
}

// Shows settings[key], a list of words, as buttons that remove them.
function showList(key, list, input, describe) {
  $(list).replaceChildren(...settings[key].map((word) => {
    const button = element('button', {
      type: 'button',
      textContent: `${word} ×`,
      ariaLabel: describe(word),
      onclick: () => {
        settings[key] = settings[key].filter((w) => w !== word);
        save();
        showLists();
        refresh();
        $(input).focus();
      },
    });
    return element('li', {}, button);
  }));
}

function showLists() {
  showList('names', '#names', '#name', (name) => `Remove the name ${name}`);
  showList('skip', '#skips', '#skip', (word) => `Stop skipping ${word}`);
  $('#skip-hint').textContent = 'Sentences with these words are left out too.';
}

function addName() {
  const name = capitalize($('#name').value.normalize('NFC').replaceAll('’', "'")
    .replace(/[^\p{L}\p{M}' -]/gu, '').replace(/\s+/g, ' ').trim());
  $('#name').value = '';
  $('#name').focus();
  if (!name || settings.names.some((n) => n.toLowerCase() === name.toLowerCase())) return;
  settings.names.push(name);
  save();
  showLists();
  refresh();
}

function addSkips() {
  const typed = $('#skip').value.split(/[^a-z]+/i).filter(Boolean);
  const inList = (word) => Object.keys(WORDS).find((w) => w.toLowerCase() === word.toLowerCase());
  const unknown = typed.filter((word) => !inList(word));
  settings.skip = [...new Set([...settings.skip, ...typed.map(inList).filter(Boolean)])];
  $('#skip').value = '';
  $('#skip').focus();
  save();
  showLists();
  refresh();
  if (unknown.length) $('#skip-hint').textContent = `This page never uses “${unknown.join('”, “')}”, so there’s nothing to skip.`;
}

function onEnter(input, action) {
  $(input).addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    action();
  });
}

// Offers only exceptions whose other sounds are ticked.
function showExceptions() {
  const ticked = { ...NO_LIMITS, known: new Set(settings.known), exceptions: new Set(Object.keys(EXCEPTIONS)) };
  const needsMet = (word) => !wordProblems(word, WORDS[word], ticked).length;
  $('#exceptions').replaceChildren(...Object.keys(EXCEPTIONS).filter(needsMet).map((word) => {
    const box = tickBox('exceptions', Object.keys(EXCEPTIONS), word, () => {
      save();
      refresh();
    });
    return element('label', {}, box, word);
  }));
}

function showSettings() {
  showSounds();
  showFeature();
  showLists();
  showExceptions();
  for (const input of document.querySelectorAll('[data-setting]')) {
    const value = settings[input.dataset.setting];
    if (input.type === 'checkbox') input.checked = value;
    else input.value = value;
  }
}

function settingChanged({ target: input }) {
  const key = input.dataset.setting;
  if (!key) return;
  if (input.type === 'checkbox') {
    settings[key] = input.checked;
  } else if (typeof settings[key] === 'number') {
    const number = Math.round(Number(input.value));
    settings[key] = input.type === 'number' ? Math.min(Number(input.max), Math.max(0, number)) : number;
    input.value = settings[key];
  } else {
    settings[key] = input.value;
  }
  save();
  if (key === 'count') gap = 0;
  if (key === 'feature') newMix();
  else refresh();
}

$('#settings').addEventListener('change', settingChanged);
$('#settings').addEventListener('submit', (event) => event.preventDefault());
$('#through').addEventListener('change', ({ target }) => {
  if (!target.value) return;
  settings.known = settings.order.slice(0, settings.order.indexOf(target.value) + 1);
  showSounds();
  soundsChanged();
});
$('#edit-order').addEventListener('click', () => {
  editingOrder = !editingOrder;
  showSounds();
});
$('#add-name').addEventListener('click', addName);
onEnter('#name', addName);
$('#add-skip').addEventListener('click', addSkips);
onEnter('#skip', addSkips);
$('#mix').addEventListener('click', newMix);
$('#print').addEventListener('click', () => window.print());
$('#reset').addEventListener('click', () => {
  if (!confirm('Clear the names and skipped words, and go back to the starting settings?')) return;
  settings = defaults();
  save();
  showSettings();
  newMix();
});

showSettings();
newMix();
