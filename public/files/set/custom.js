// The page where players make their own deck.
import { countOf, createElement, drawSamples, drawWordList } from './cards.js';
import { buildDeck, cleanChoices, fromQuery, toQuery, valueById, valuesPerAttribute } from './deck.js';
import { DECKS } from './decks/index.js';
import { chooseBoard, draw, seeded } from './stats.js';

const deckMenu = document.querySelector('#deck');
const attributes = document.querySelector('#attributes');
const ownWords = document.querySelector('#own_words');
const ownHint = document.querySelector('#own_hint');
const own = document.querySelector('#own');
const ownResult = document.querySelector('#own_result');
const countText = document.querySelector('#count');
const notes = document.querySelector('#notes');
const samples = document.querySelector('#samples');
const odds = document.querySelector('#odds');
const playLink = document.querySelector('#play_link');
const wordList = document.querySelector('#word_list');

let { deck, choices } = fromQuery(location.search);

/** What to vary an attribute over, given that it was fixed. */
function varyingChoice(attribute) {
  const count = valuesPerAttribute(deck);
  if (attribute.start.length === count) return [...attribute.start];
  const ids = attribute.pool.map(({ id }) => id);
  const kept = choices[attribute.id].filter((id) => ids.includes(id));
  return [...new Set([...kept, ...ids])].slice(0, count);
}

function menu(id, label, options, onChange) {
  const select = createElement('select', { id, ariaLabel: label }, ...options);
  select.addEventListener('change', () => {
    onChange(select.value);
    update();
  });
  return select;
}

const option = (text, value, isSelected) => new Option(text, value, isSelected, isSelected);

function attributeControls(attribute) {
  const { id, name, pool, off } = attribute;
  const chosen = choices[id];
  const isVaried = chosen.length > 1;
  const row = createElement('div', { className: 'row' },
    menu(`use_${id}`, `${name}: use`, [
      option('Varies', 'vary', isVaried),
      ...pool.map((value) => option(`Always ${value.label}`, value.id, !isVaried && chosen[0] === value.id)),
      ...(off ? [option('Leave out', off.id, chosen[0] === off.id)] : []),
    ], (value) => {
      choices[id] = value === 'vary' ? varyingChoice(attribute) : [value];
    }));

  if (isVaried && pool.length === chosen.length) {
    row.append(chosen.map((value) => valueById(attribute, value).label).join(', '));
  } else if (isVaried) {
    row.append(...chosen.map((current, i) =>
      menu(`value_${id}_${i}`, `${name}: value ${i + 1}`,
        pool.map((value) => option(value.label, value.id, value.id === current)),
        (value) => {
          // Choosing a value that is already in use swaps the two, so values never repeat.
          const other = chosen.indexOf(value);
          if (other >= 0) chosen[other] = current;
          chosen[i] = value;
        })
    ));
  }
  return createElement('fieldset', {}, createElement('legend', {}, name), row);
}

function update() {
  const focusedId = document.activeElement.id;
  attributes.replaceChildren(...deck.attributes.map(attributeControls));
  if (focusedId) document.getElementById(focusedId)?.focus();
  showDeck();
}

function showDeck() {
  const built = buildDeck(deck, choices);
  const { cards, missing, varying, goals } = built;
  const product = varying.map(({ values }) => values.length).join(' × ');
  countText.textContent = varying.length > 1 && !missing.length
    ? `${product} = ${cards.length} cards`
    : countOf(cards.length, 'card');

  const isPlayable = goals.length > 0;
  notes.replaceChildren(...[
    varying.length < 2 && ['problem', 'Let at least two features vary to make a game.'],
    varying.length >= 2 && !isPlayable && ['problem', 'There is nothing to match in this deck. Try other choices.'],
    missing.length > 0 && ['quiet', `${missing.length} of the ${cards.length + missing.length} combinations have no word, so some pairs have no third card. The game still works, and hints only use real cards.`],
    ...(deck.warnings?.(built) ?? []).map((warning) => ['quiet', warning]),
  ].filter(Boolean).map(([className, text]) => createElement('p', { className }, text)));
  samples.replaceChildren(drawSamples(built, draw(cards, Math.min(4, cards.length), seeded(7))));

  odds.hidden = !isPlayable;
  odds.tBodies[0].replaceChildren(...goals.map((goal) => {
    const { size, none, mean } = chooseBoard(cards, goal, 400);
    return createElement('tr', {}, ...[`${goal}s`, size, mean.toFixed(1), `${Math.round(none * 100)}%`]
      .map((text) => createElement('td', {}, text)));
  }));

  const query = toQuery(deck, choices);
  playLink.hidden = !isPlayable;
  playLink.href = `setgame.html?${query}`;
  history.replaceState(null, '', `?${query}`);
  wordList.replaceChildren(...(deck.wordList ? [drawWordList(built)] : []));
  showOwnWords(built);
}

function showOwnWords(built) {
  ownWords.hidden = !deck.ownWords;
  if (!deck.ownWords) return;
  ownHint.textContent = deck.ownWords.hint;
  const { words, problems } = deck.ownWords.parse(choices.own);
  ownResult.textContent = [
    words.length && `${deck.ownWords.used(built, words).length} of ${countOf(words.length, 'word')} fit this deck.`,
    problems.length && `Couldn’t use: ${problems.join(', ')}.`,
  ].filter(Boolean).join(' ');
}

function start(newDeck, newChoices) {
  deck = newDeck;
  choices = newChoices;
  own.value = choices.own;
  update();
}

deckMenu.replaceChildren(...DECKS.map(({ id, name }) => option(name, id, id === deck.id)));
deckMenu.addEventListener('change', () => {
  const next = DECKS.find(({ id }) => id === deckMenu.value);
  start(next, cleanChoices(next, {}));
});
own.addEventListener('input', () => {
  choices.own = own.value;
  showDeck();
});
document.querySelector('#reset').addEventListener('click', () => start(deck, cleanChoices(deck, {})));
document.querySelector('#form').addEventListener('submit', (event) => event.preventDefault());
start(deck, choices);
