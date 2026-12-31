import { taught } from './rules.js';
import { EXCEPTIONS, SOUNDS } from './sounds.js';

// Draws words as SVG. Letters are drawn as pen strokes rather than set in a
// font, so the marks always line up with them.
//
// Units: the baseline is y = 0, small letters are 100 high, tall ones 200.
// Each letter has a width, and a path. A path starting and ending at the same
// point with a round line cap makes a dot.
const RING = 'M0 -50a50 50 0 1 1 100 0a50 50 0 1 1 -100 0';
const LETTERS = {
  a: [84, 'M8 -82C22 -108 84 -108 84 -62V0M84 -58C36 -62 0 -52 0 -26C0 10 68 8 84 -26'],
  b: [100, `${RING}M0 -200V0`],
  c: [86, 'M85 -85A50 50 0 1 0 85 -15'],
  d: [100, `${RING}M100 -200V0`],
  e: [100, 'M0 -50H100A50 50 0 1 0 85 -15'],
  f: [62, 'M62 -194C38 -204 22 -188 22 -160V0M0 -100H56'],
  g: [100, `${RING}M100 -100V12A48 42 0 0 1 8 32`],
  h: [80, 'M0 -200V0M0 -55A40 45 0 0 1 80 -55V0'],
  i: [14, 'M7 -100V0M7 -143h.1'],
  ı: [48, 'M24 -100V0'], // under a line, i loses its dot
  j: [28, 'M28 -100V22Q28 54 0 52M28 -143h.1'],
  k: [70, 'M0 -200V0M64 -100L0 -40M24 -62L70 0'],
  l: [14, 'M7 -200V0'],
  m: [132, 'M0 -100V0M0 -60A33 40 0 0 1 66 -60V0M66 -60A33 40 0 0 1 132 -60V0'],
  n: [80, 'M0 -100V0M0 -55A40 45 0 0 1 80 -55V0'],
  o: [100, RING],
  p: [100, `${RING}M0 -100V55`],
  q: [100, `${RING}M100 -100V55`],
  r: [54, 'M0 -100V0M0 -55C4 -88 28 -106 54 -95'],
  s: [72, 'M67 -85C55 -103 8 -105 8 -75C8 -44 72 -58 72 -27C72 7 14 6 2 -17'],
  t: [60, 'M26 -160V-26Q26 0 54 -3M0 -100H60'],
  u: [80, 'M0 -100V-45A40 45 0 0 0 80 -45M80 -100V0'],
  v: [80, 'M0 -100L40 0L80 -100'],
  w: [124, 'M0 -100L31 0L62 -100L93 0L124 -100'],
  x: [76, 'M0 -100L76 0M76 -100L0 0'],
  y: [84, 'M0 -100L42 0M84 -100L22 55'],
  z: [76, 'M0 -100H76L0 0H76'],
  A: [130, 'M0 0L65 -200L130 0M24 -72H106'],
  B: [98, 'M0 -104H46A48 48 0 0 0 46 -200H0V0H46A52 52 0 0 0 46 -104'],
  C: [141, 'M141 -165A80 100 0 1 0 141 -35'],
  D: [120, 'M0 0V-200H30A90 100 0 0 1 30 0Z'],
  E: [90, 'M90 -200H0V0H90M0 -104H76'],
  F: [90, 'M90 -200H0V0M0 -104H76'],
  G: [141, 'M141 -165A80 100 0 1 0 141 -35V-92H88'],
  H: [120, 'M0 -200V0M120 -200V0M0 -104H120'],
  I: [56, 'M0 -200H56M28 -200V0M0 0H56'],
  J: [80, 'M80 -200V-42A40 42 0 0 1 0 -42'],
  K: [108, 'M0 -200V0M104 -200L0 -84M36 -122L108 0'],
  L: [86, 'M0 -200V0H86'],
  M: [148, 'M0 0V-200L74 -70L148 -200V0'],
  N: [120, 'M0 0V-200L120 0V-200'],
  O: [160, 'M0 -100a80 100 0 1 1 160 0a80 100 0 1 1 -160 0'],
  P: [98, 'M0 0V-200H44A54 54 0 0 1 44 -92H0'],
  Q: [160, 'M0 -100a80 100 0 1 1 160 0a80 100 0 1 1 -160 0M104 -46L158 6'],
  R: [98, 'M0 0V-200H44A54 54 0 0 1 44 -92H0M40 -92L98 0'],
  S: [104, 'M98 -168C82 -206 12 -210 12 -152C12 -90 104 -114 104 -54C104 14 20 12 0 -36'],
  T: [120, 'M0 -200H120M60 -200V0'],
  U: [116, 'M0 -200V-60A58 60 0 0 0 116 -60V-200'],
  V: [124, 'M0 -200L62 0L124 -200'],
  W: [176, 'M0 -200L44 0L88 -200L132 0L176 -200'],
  X: [116, 'M0 -200L116 0M116 -200L0 0'],
  Y: [112, 'M0 -200L56 -104L112 -200M56 -104V0'],
  Z: [112, 'M0 -200H112L0 0H112'],
  // Joined letters, each pair sharing a stroke
  th: [142, 'M26 -160V0M0 -100H62M62 -200V0M62 -55A40 45 0 0 1 142 -55V0'],
  sh: [166, 'M67 -85C55 -103 8 -105 8 -75C8 -44 72 -58 72 -27C72 7 14 6 2 -17M67 -85L86 -94M86 -200V0M86 -55A40 45 0 0 1 166 -55V0'],
  ch: [184, 'M85 -85A50 50 0 1 0 85 -15L104 -24M104 -200V0M104 -55A40 45 0 0 1 184 -55V0'],
  wh: [204, 'M0 -100L31 0L62 -100L93 0L124 -100M124 -200V0M124 -55A40 45 0 0 1 204 -55V0'],
  qu: [204, `${RING}M100 55V-100H124V-45A40 45 0 0 0 204 -45M204 -100V0`],
  er: [176, 'M0 -50H100A50 50 0 1 0 85 -15L122 -32M122 -100V0M122 -55C126 -88 150 -106 176 -95'],
  oo: [188, `${RING}M88 -50a50 50 0 1 1 100 0a50 50 0 1 1 -100 0`],
  "'": [0, 'M0 -195V-155'],
  '-': [44, 'M0 -50H44'],
  ' ': [40, ''],
};
const MARKS = {
  '.': [0, 'M0 -4h.1'],
  ',': [10, 'M10 -4Q10 14 0 26'],
  '?': [88, 'M14 -160C14 -212 88 -212 88 -160C88 -118 50 -116 50 -60M50 -4h.1'],
};

const GAP = 32; // between sounds
const TIGHT = 24; // between the letters of one sound
const PEN = 14;
const TOP = -215;
const ARROW_Y = 72;
const DOT_Y = 100;
const BOTTOM = 116;
const SMALL = 0.58; // silent letters

let measure;
function otherLetter(char) {
  measure ??= document.createElement('canvas').getContext('2d');
  measure.font = '185px sans-serif';
  return measure.measureText(char).width;
}

const escapeHtml = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

// `units` is a word's [letters, sound] pairs, or null for a name, which gets
// an arrow without dots. If `word` starts with a capital, so does the drawing.
export function drawWord(word, units, mark = '') {
  const pairs = units ?? [...word].map((char) => [char, undefined]);
  const overline = units && EXCEPTIONS[word]?.line;
  const lastSound = pairs.findLastIndex(([, sound]) => sound);
  // A repeated letter is drawn like the one before, not as a silent letter.
  const parts = pairs.map(([text, sound], i) =>
    (sound === null && pairs[i - 1]?.[0] === text ? [text, pairs[i - 1][1]] : [text, sound]));
  let letters = '';
  let dots = '';
  let x = 0;
  const capital = word[0] !== word[0].toLowerCase();
  parts.forEach(([text, sound], i) => {
    const known = taught(SOUNDS, [text, sound]);
    const lined = known?.line || i === overline;
    let drawn = capital && i === 0 ? text.toUpperCase() : text;
    if (lined) drawn = drawn.replace('i', 'ı');
    const scale = sound === null ? SMALL : 1;
    const start = x;
    for (const glyph of drawn in LETTERS ? [drawn] : drawn) {
      if (glyph in LETTERS) {
        const [width, path] = LETTERS[glyph];
        letters += `<path d="${path}" transform="translate(${x} 0) scale(${scale})" stroke-width="${scale === 1 ? PEN : 11 / scale}"/>`;
        x += width * scale + TIGHT;
      } else {
        const width = otherLetter(glyph);
        letters += `<text x="${x}" y="0" font-size="185" font-family="sans-serif">${escapeHtml(glyph)}</text>`;
        x += width + TIGHT;
      }
    }
    const end = x - TIGHT;
    x = end + GAP;
    const middle = (start + end) / 2;
    if (lined) {
      letters += `<path d="M${start + 8} -130H${end - 8}" stroke-width="${PEN - 2}"/>`;
    }
    if (sound) {
      dots += known?.quick && i < lastSound
        ? `<path class="solid" d="M${middle - 11} ${DOT_Y - 13}L${middle + 15} ${DOT_Y}L${middle - 11} ${DOT_Y + 13}Z"/>`
        : `<circle class="solid" cx="${middle}" cy="${DOT_Y}" r="9"/>`;
    }
  });
  const end = x - GAP;
  const tip = end + 40;
  let right = tip;
  if (mark) {
    const [width, path] = MARKS[mark];
    letters += `<path d="${path}" transform="translate(${end + 36} 0)" stroke-width="${PEN + (mark === '.' ? 6 : 0)}"/>`;
    right = Math.max(right, end + 36 + width);
  }
  const left = -48;
  const width = Math.round(right + 10 - left);
  return `<svg class="word" aria-hidden="true" style="--w:${width}" viewBox="${left} ${TOP} ${width} ${BOTTOM - TOP}">`
    + `<g class="letters">${letters}</g>`
    + `<g class="arrow"><circle class="solid" cx="-34" cy="${ARROW_Y}" r="13"/>`
    + `<path d="M-34 ${ARROW_Y}H${tip}M${tip - 20} ${ARROW_Y - 17}L${tip} ${ARROW_Y}L${tip - 20} ${ARROW_Y + 17}"/>${dots}</g></svg>`;
}
