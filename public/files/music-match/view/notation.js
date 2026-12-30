/* Draws a phrase as SVG text. It needs no browser, so the tests can read the result. */

import {
  alterInKey, pitchName, signatureLetters, writtenEvents, TICKS_PER_BEAT,
} from '../engine/theory.js';
import {
  ACCIDENTALS, ACCIDENTAL_WIDTH, CLEF, DIGITS, FILLED_HEAD, FLAG, HEAD_HALF_WIDTH, OPEN_HEAD, RESTS,
} from './glyphs.js';

/* Ten units are one staff space. The top staff line is y = 0 and the bottom one is y = 40. */
const WIDTH = 460;
const SYSTEM_HEIGHT = 98;
const TOP = -23;
const MARK_Y = 66;
const MIDDLE_LINE_STEP = 6;
const STEM = 34;
const BEAM = 5;
const BEAM_GAP = 7.5;
const CLEF_SPACE = 34;
const BAR_PADDING = 13;

/** Written height of each key signature letter, by custom rather than by rule. */
const SHARP_STEPS = { 3: 10, 0: 7 };
const FLAT_STEPS = { 6: 6, 2: 9 };

const yOf = (step) => (10 - step) * 5;

/** Room for a note before the line is stretched to fill the width. */
const naturalWidth = { 1: 19, 2: 23, 3: 27, 4: 30, 6: 35, 8: 40, 12: 46 };

const isDotted = (ticks) => ticks === 3 || ticks === 6 || ticks === 12;

/** Adds pitches, the accidentals to write, and beam groups to the rhythm's events. */
function prepare({ key, rhythm, pitches }) {
  const events = writtenEvents(rhythm);
  let bar = -1;
  let inForce = {};
  const barTicks = rhythm.meter[0] * TICKS_PER_BEAT;
  for (const event of events) {
    if (event.bar !== bar) {
      bar = event.bar;
      inForce = {};
    }
    event.beat = Math.floor((event.onset % barTicks) / TICKS_PER_BEAT);
    if (event.rest) continue;
    event.pitch = pitches[event.note];
    const { step, alter } = event.pitch;
    // A tie carries its accidental over the bar line.
    if (!event.tiedFrom && alter !== (inForce[step] ?? alterInKey(step, key))) {
      event.accidental = alter;
      inForce[step] = alter;
    }
  }
  return events;
}

/** Eighths and sixteenths next to each other in one beat share a beam. */
function beamGroups(events) {
  const groups = [];
  let group = [];
  const close = () => {
    if (group.length > 1) groups.push(group);
    group = [];
  };
  for (const event of events) {
    const previous = group.at(-1);
    if (previous && (previous.bar !== event.bar || previous.beat !== event.beat)) close();
    if (event.rest || event.ticks >= TICKS_PER_BEAT) close();
    else group.push(event);
  }
  close();
  return groups;
}

const leftOf = (event) => (event.accidental === undefined ? 0 : ACCIDENTAL_WIDTH + 2);

const spaceFor = (event) => naturalWidth[event.ticks] + leftOf(event);

const signatureWidth = (key) => (key.fifths ? Math.abs(key.fifths) * 9.5 + 5 : 0);

/** True if the phrase is too crowded for one line. */
export function needsTwoLines(phrase) {
  const width = prepare(phrase).reduce((sum, event) => sum + spaceFor(event), 0);
  return CLEF_SPACE + signatureWidth(phrase.key) + 22 + width + phrase.rhythm.bars.length * BAR_PADDING > WIDTH;
}

/** Stem directions and ends: `event.stemUp`, `event.stemEnd`, and `group.slope`. */
function setStems(events, groups) {
  const beamed = new Set(groups.flat());
  for (const event of events) {
    if (event.rest || beamed.has(event)) continue;
    event.stemUp = event.pitch.step < MIDDLE_LINE_STEP;
    event.stemEnd = yOf(event.pitch.step) + (event.stemUp ? -STEM : STEM);
  }
  for (const group of groups) {
    const steps = group.map(({ pitch }) => pitch.step - MIDDLE_LINE_STEP);
    const up = Math.max(...steps) + Math.min(...steps) < 0;
    group.forEach((event) => { event.stemUp = up; });
    const sign = up ? -1 : 1;
    const [first, last] = [group[0], group.at(-1)];
    const rise = Math.max(-9, Math.min(9, (yOf(last.pitch.step) - yOf(first.pitch.step)) / 2));
    const slope = rise / (last.x - first.x);
    const offset = (event) => slope * (event.x - first.x);
    const shortest = group.some(({ ticks }) => ticks % 2) ? 32 : 28;
    // Place the beam so the note nearest to it still has a full stem.
    const start = sign * Math.max(...group.map((event) => sign * (yOf(event.pitch.step) - offset(event)) + shortest));
    group.forEach((event) => { event.stemEnd = start + offset(event); });
    group.slope = slope;
  }
}

const stemX = (event) => event.x + (event.stemUp ? HEAD_HALF_WIDTH - 0.7 : -HEAD_HALF_WIDTH + 0.7);

const n = (value) => Math.round(value * 10) / 10;

function drawBeam(from, to, slope, level) {
  const y = (x, end) => end.stemEnd + slope * (x - stemX(end));
  const inward = from.event.stemUp ? 1 : -1;
  const shift = inward * level * BEAM_GAP;
  const [y1, y2] = [y(from.x, from.event) + shift, y(to.x, from.event) + shift];
  const thick = inward * BEAM;
  return `<path class="beam" data-level="${level + 1}" d="M${n(from.x)} ${n(y1)}L${n(to.x)} ${n(y2)}v${thick}L${n(from.x)} ${n(y1 + thick)}Z"/>`;
}

function drawBeams(group) {
  const at = (event, dx = 0) => ({ event, x: stemX(event) + dx });
  const { slope } = group;
  let svg = drawBeam(at(group[0], -0.6), at(group.at(-1), 0.6), slope, 0);
  // Second beams join each run of sixteenths. A lone one gets a stub toward its neighbor.
  for (let i = 0; i < group.length; i++) {
    if (group[i].ticks !== 1) continue;
    const first = i;
    while (group[i + 1]?.ticks === 1) i += 1;
    const isAlone = first === i;
    svg += drawBeam(
      at(group[first], isAlone && first > 0 ? -8.5 : -0.6),
      at(group[i], isAlone && first === 0 ? 8.5 : 0.6),
      slope,
      1
    );
  }
  return svg;
}

function drawNote(event, isBeamed) {
  const { x, ticks, pitch, stemUp, stemEnd } = event;
  const y = yOf(pitch.step);
  let svg = '';
  for (let step = 0; step >= pitch.step; step -= 2) svg += ledger(x, yOf(step));
  for (let step = 12; step <= pitch.step; step += 2) svg += ledger(x, yOf(step));
  if (event.accidental !== undefined) {
    svg += `<path class="accidental" data-alter="${event.accidental}" transform="translate(${n(x - HEAD_HALF_WIDTH - ACCIDENTAL_WIDTH - 2.5)} ${y})" fill-rule="evenodd" d="${ACCIDENTALS[event.accidental]}"/>`;
  }
  svg += `<g class="head ${ticks >= 8 ? 'open' : 'filled'}" transform="translate(${n(x)} ${y})">${ticks >= 8 ? OPEN_HEAD : FILLED_HEAD}</g>`;
  // The dot sits in a space, just above a note that is on a line.
  if (isDotted(ticks)) {
    svg += `<circle class="dot" cx="${n(x + 11.5)}" cy="${pitch.step % 2 === 0 ? y - 5 : y}" r="1.9"/>`;
  }
  const stem = stemX(event);
  svg += `<path class="stem" d="M${n(stem)} ${y + (stemUp ? -1.6 : 1.6)}V${n(stemEnd)}"/>`;
  if (!isBeamed && ticks < TICKS_PER_BEAT) {
    svg += `<path class="flag" transform="translate(${n(stem + 0.6)} ${n(stemEnd)})${stemUp ? '' : ' scale(1 -1)'}" d="${FLAG}"/>`;
  }
  return svg;
}

const ledger = (x, y) => `<path class="ledger" d="M${n(x - 10)} ${y}h20"/>`;

function drawTie(from, toX, fromX = from.x) {
  const below = from.stemUp;
  const sign = below ? 1 : -1;
  const y = yOf(from.pitch.step) + sign * 7.5;
  const [x1, x2] = [fromX + 2, toX - 2];
  const third = (x2 - x1) / 4;
  const curve = (depth) => `${n(x1 + third)} ${n(y + sign * depth)} ${n(x2 - third)} ${n(y + sign * depth)}`;
  return `<path class="tie" d="M${n(x1)} ${y}C${curve(9)} ${n(x2)} ${y}C${n(x2 - third)} ${n(y + sign * 6.6)} ${n(x1 + third)} ${n(y + sign * 6.6)} ${n(x1)} ${y}Z"/>`;
}

function drawStart(key, meter) {
  let svg = `<path class="clef" transform="translate(4 30)" d="${CLEF}"/>`;
  let x = CLEF_SPACE;
  const alter = Math.sign(key.fifths);
  for (const letter of signatureLetters(key)) {
    const step = (alter > 0 ? SHARP_STEPS : FLAT_STEPS)[letter];
    svg += `<path class="signature" data-letter="${letter}" data-alter="${alter}" transform="translate(${n(x)} ${yOf(step)})" fill-rule="evenodd" d="${ACCIDENTALS[alter]}"/>`;
    x += 9.5;
  }
  if (key.fifths) x += 5;
  if (meter) {
    svg += `<path class="meter" transform="translate(${n(x)} 0)" d="${DIGITS[meter[0]]}"/>`;
    svg += `<path class="meter" transform="translate(${n(x)} 20)" d="${DIGITS[meter[1]]}"/>`;
    x += 22;
  }
  return { svg, x };
}

/** Sets `event.x` across the line and returns where the bar lines go. */
function spaceOut(bars, startX) {
  const natural = bars.flat().reduce((sum, event) => sum + spaceFor(event), 0);
  const stretch = (WIDTH - 1 - startX - bars.length * BAR_PADDING) / natural;
  let x = startX;
  return bars.map((events) => {
    x += BAR_PADDING - 5;
    for (const event of events) {
      event.x = x + leftOf(event) + HEAD_HALF_WIDTH;
      x += spaceFor(event) * stretch;
    }
    x += 5;
    return x;
  });
}

const valueName = (ticks) =>
  ({ 1: 'sixteenth', 2: 'eighth', 3: 'dotted eighth', 4: 'quarter', 6: 'dotted quarter', 8: 'half', 12: 'dotted half' })[ticks];

/** The phrase in words, for screen readers. */
export function spokenNotation(phrase) {
  const bars = phrase.rhythm.bars.map(() => []);
  for (const event of prepare(phrase)) {
    const name = event.rest ? 'rest' : pitchName(event.pitch).replace('♯', ' sharp').replace('♭', ' flat') + (Math.floor(event.pitch.step / 7) + 4);
    bars[event.bar].push(`${event.tiedFrom ? 'tied to ' : ''}${valueName(event.ticks)} ${name}`);
  }
  return `${phrase.rhythm.meter.join(' ')} time. ${bars.map((bar, i) => `Bar ${i + 1}: ${bar.join(', ')}.`).join(' ')}`;
}

/**
 * Options: `twoLines` splits the bars over two lines; `marks` is a list of note numbers to point out.
 * Each written note is a <g class="note" data-note="number">.
 */
export function drawPhrase(phrase, { twoLines = needsTwoLines(phrase), marks = [] } = {}) {
  const events = prepare(phrase);
  const { key, rhythm } = phrase;
  const barCount = rhythm.bars.length;
  const perLine = twoLines ? Math.ceil(barCount / 2) : barCount;
  const marked = new Set(marks);
  let svg = '';
  let line = 0;
  for (let first = 0; first < barCount; first += perLine, line += 1) {
    const bars = rhythm.bars.slice(first, first + perLine).map((_, i) => events.filter(({ bar }) => bar === first + i));
    const start = drawStart(key, line === 0 && rhythm.meter);
    const barLines = spaceOut(bars, start.x);
    const shown = bars.flat();
    const groups = beamGroups(shown);
    const beamed = new Set(groups.flat());
    setStems(shown, groups);

    svg += `<g class="system" transform="translate(0 ${line * SYSTEM_HEIGHT})">`;
    for (let y = 0; y <= 40; y += 10) svg += `<path class="line" d="M0 ${y}H${WIDTH}"/>`;
    svg += start.svg;
    barLines.forEach((x, i) => {
      const isEnd = first + i === barCount - 1;
      svg += isEnd
        ? `<path class="bar" d="M${WIDTH - 7} 0V40"/><path class="end-bar" d="M${WIDTH - 2} 0V40"/>`
        : `<path class="bar" d="M${n(Math.min(x, WIDTH - 0.6))} 0V40"/>`;
    });
    shown.forEach((event, i) => {
      if (event.rest) {
        svg += `<path class="rest" data-ticks="${event.ticks}" transform="translate(${n(event.x - 5)} 20)" d="${RESTS[event.ticks]}"/>`;
        return;
      }
      const isMarked = marked.has(event.note) && !event.tiedFrom;
      svg += `<g class="note${isMarked ? ' differs' : ''}" data-note="${event.note}">${drawNote(event, beamed.has(event))}`;
      if (isMarked) svg += `<path class="mark" d="M${n(event.x)} ${MARK_Y - 8}l5.5 9h-11z"/>`;
      svg += '</g>';
      if (event.tiedTo) svg += drawTie(event, shown[i + 1]?.x ?? WIDTH + 2);
      if (event.tiedFrom && i === 0) svg += drawTie(event, event.x, event.x - 24);
    });
    groups.forEach((group) => { svg += drawBeams(group); });
    svg += '</g>';
  }
  const height = SYSTEM_HEIGHT * (line - 1) + MARK_Y + 4 - TOP;
  return `<svg class="notation" viewBox="0 ${TOP} ${WIDTH} ${height}" role="img" aria-label="${spokenNotation(phrase)}">${svg}</svg>`;
}
