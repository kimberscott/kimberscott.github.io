import { seededRandom } from './engine/random.js';
import { PITCH_LEVELS, RHYTHM_LEVELS } from './engine/levels.js';
import { describeDifferences, differences, makeQuestion } from './engine/questions.js';
import { drawPhrase, needsTwoLines } from './view/notation.js';
import { play, stop } from './view/sound.js';

const BEATS_PER_MINUTE = 88;
const STORAGE_KEY = 'music-match-settings';
const DEFAULTS = {
  mode: 'pitch', pitchLevel: 1, rhythmLevel: 1, speed: 1, keepBeat: true, chordFirst: false,
};

const $ = (id) => document.getElementById(id);
const form = $('settings');

/* `?seed=5` gives the same questions each time, for testing. */
const seed = new URLSearchParams(location.search).get('seed');
const random = seed === null ? Math.random : seededRandom(Number(seed));

const settings = loadSettings();
let question = null;
let picked = null;
let playing = null;
const score = { right: 0, total: 0 };

/* ---- Settings ---- */

function loadSettings() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {};
  } catch {
    // Storage can be blocked or hold something unreadable; the defaults still work.
  }
  const allowed = {
    mode: ['pitch', 'rhythm', 'both'], pitchLevel: [1, 2, 3, 4], rhythmLevel: [1, 2, 3, 4],
    speed: [1, 0.75, 0.5], keepBeat: [true, false], chordFirst: [true, false],
  };
  return Object.fromEntries(
    Object.entries(DEFAULTS).map(([name, value]) => [name, allowed[name].includes(saved[name]) ? saved[name] : value])
  );
}

function saveSettings() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // The game works without saving.
  }
}

function showSettings() {
  for (const name of ['mode', 'pitchLevel', 'rhythmLevel', 'speed']) form.elements[name].value = String(settings[name]);
  for (const name of ['keepBeat', 'chordFirst']) form.elements[name].checked = settings[name];
  const { mode, pitchLevel, rhythmLevel, speed } = settings;
  const upToChoices = (summary) => summary.split(';')[0];
  const capital = (text) => `${text[0].toUpperCase()}${text.slice(1)}.`;
  const pitch = PITCH_LEVELS[pitchLevel].summary;
  const rhythm = RHYTHM_LEVELS[rhythmLevel].summary;
  $('pitch_help').textContent = capital(mode === 'rhythm' ? `${upToChoices(pitch)} (choices are all the same)` : pitch);
  $('rhythm_help').textContent = capital(mode === 'pitch' ? `${upToChoices(rhythm)} (choices are all the same)` : rhythm);
  const speedName = { 1: '', 0.75: ', slow', 0.5: ', half speed' }[speed];
  $('level_note').textContent = `pitch ${pitchLevel}, rhythm ${rhythmLevel}${speedName}`;
}

form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('change', () => {
  const before = { ...settings };
  settings.mode = form.elements.mode.value;
  settings.pitchLevel = Number(form.elements.pitchLevel.value);
  settings.rhythmLevel = Number(form.elements.rhythmLevel.value);
  settings.speed = Number(form.elements.speed.value);
  settings.keepBeat = form.elements.keepBeat.checked;
  settings.chordFirst = form.elements.chordFirst.checked;
  saveSettings();
  showSettings();
  const isNewKind = ['mode', 'pitchLevel', 'rhythmLevel'].some((name) => before[name] !== settings[name]);
  if (isNewKind) newQuestion();
  else if (playing !== null) start(playing);
});

/* ---- Playing ---- */

/** Plays the question's phrase, or one of the choices by number. */
function start(what) {
  const phrase = question.choices[what === 'question' ? question.answer : what];
  // Follow along on the notation, but only once that can't give the answer away.
  const notation = picked !== null && document.querySelector(`[data-choice="${what === 'question' ? question.answer : what}"]`);
  const dots = [...$('beats').children];
  let shownNote = -1;
  const showNote = (note) => {
    if (!notation || note === shownNote) return;
    notation.querySelectorAll('.sounding').forEach((element) => element.classList.remove('sounding'));
    notation.querySelectorAll(`[data-note="${note}"]`).forEach((element) => element.classList.add('sounding'));
    shownNote = note;
  };
  play(
    phrase,
    { beatsPerMinute: BEATS_PER_MINUTE * settings.speed, keepBeat: settings.keepBeat, chordFirst: settings.chordFirst },
    {
      onProgress: ({ note, beat }) => {
        dots.forEach((dot, i) => dot.classList.toggle('on', i === beat));
        showNote(note);
      },
      onEnd: () => {
        dots.forEach((dot) => dot.classList.remove('on'));
        showNote(-1);
        playing = null;
        showPlaying();
      },
    }
  );
  playing = what;
  showPlaying();
}

function toggle(what) {
  if (playing === what) stop();
  else start(what);
}

function showPlaying() {
  $('listen').textContent = playing === 'question' ? 'Stop' : picked === null ? 'Listen' : 'Listen again';
  document.querySelectorAll('[data-hear]').forEach((button) => {
    button.textContent = playing === Number(button.dataset.hear) ? 'Stop' : 'Hear this one';
  });
}

/* ---- Questions and answers ---- */

function newQuestion() {
  stop();
  question = makeQuestion(random, settings);
  question.twoLines = question.choices.some(needsTwoLines);
  picked = null;
  $('message').textContent = 'Listen, then pick the notation that matches.';
  $('message').className = '';
  $('next').hidden = true;
  $('beats').innerHTML = '<i></i>'.repeat(question.choices[0].rhythm.meter[0]);
  showChoices();
  showPlaying();
}

function choiceHtml(phrase, i) {
  const { twoLines, answer, choices } = question;
  const number = `<span class="number">${i + 1}</span>`;
  if (picked === null) {
    return `<li><button type="button" class="card" data-choice="${i}" aria-label="Choice ${i + 1}">${number}${drawPhrase(phrase, { twoLines })}</button></li>`;
  }
  const heard = choices[answer];
  const isAnswer = i === answer;
  const isPicked = i === picked;
  const badge = isAnswer ? (isPicked ? '✓ Right!' : '✓ This is the one') : isPicked ? '✗ Your pick' : '';
  const marks = differences(heard, phrase).map(({ note }) => note);
  return `<li><div class="card ${isAnswer ? 'right' : isPicked ? 'wrong' : ''}" data-choice="${i}">
    ${badge && `<strong class="badge">${badge}</strong>`}
    ${number}${drawPhrase(phrase, { twoLines, marks })}
    <div class="review">
      <button type="button" data-hear="${i}" aria-describedby="about_${i}">Hear this one</button>
      <p id="about_${i}">${describeDifferences(heard, phrase)}</p>
    </div></div></li>`;
}

function showChoices() {
  $('choices').innerHTML = question.choices.map(choiceHtml).join('');
  $('score').textContent = score.total ? `${score.right} right out of ${score.total}` : '';
}

/** The player stays at the top of the screen. Scrolls up if it covers the top of a card, or its badge. */
function uncover(card) {
  const badgeRoom = 14;
  const covered = document.querySelector('.player').getBoundingClientRect().bottom + badgeRoom - card.getBoundingClientRect().top;
  if (covered > 0) scrollBy(0, -covered);
}

function choose(i) {
  stop();
  const cardTop = () => document.querySelector(`[data-choice="${i}"]`).getBoundingClientRect().top;
  const topBefore = cardTop();
  picked = i;
  const isRight = picked === question.answer;
  score.total += 1;
  if (isRight) score.right += 1;
  $('message').textContent = isRight
    ? 'Yes, that’s it! Hear the others to compare, or go on.'
    : `Not this time: it was number ${question.answer + 1}. Triangles mark what differs from what you heard.`;
  $('message').className = isRight ? 'right' : 'wrong';
  $('next').hidden = false;
  showChoices();
  showPlaying();
  $('next').focus({ preventScroll: true });
  // The cards above grow when they show their explanations. Keep the chosen one where the player is looking.
  scrollBy(0, cardTop() - topBefore);
  uncover(document.querySelector(`[data-choice="${i}"]`));
}

function next() {
  newQuestion();
  uncover($('choices').querySelector('.card'));
  $('listen').focus({ preventScroll: true });
  start('question');
}

$('listen').addEventListener('click', () => toggle('question'));
$('next').addEventListener('click', next);
$('choices').addEventListener('click', ({ target }) => {
  const hear = target.closest('[data-hear]');
  const choice = target.closest('button[data-choice]');
  if (hear) toggle(Number(hear.dataset.hear));
  else if (choice) choose(Number(choice.dataset.choice));
});

document.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.target.matches('select')) return;
  const number = Number(event.key) - 1;
  if (question.choices[number]) {
    if (picked === null) choose(number);
    else toggle(number);
  } else if (event.key.toLowerCase() === 'l') {
    toggle('question');
  } else if (event.key.toLowerCase() === 'n' && picked !== null) {
    next();
  } else if (event.key.toLowerCase() === 's') {
    const radios = [...form.elements.speed];
    radios[(radios.findIndex(({ checked }) => checked) + 1) % radios.length].click();
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop();
});

$('more').open = matchMedia('(min-width: 44rem)').matches;
showSettings();
newQuestion();
