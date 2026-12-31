import {
  HAS, NONE, colorBars, colorValues, countValues, phraseValues, tallyWith, toValues,
} from './shared.js';

const EYES = {
  1: [[50, 46, 10]],
  2: [[38, 46, 8], [62, 46, 8]],
  3: [[31, 48, 6.5], [50, 42, 6.5], [69, 48, 6.5]],
};
const MOUTHS = {
  grin: '<path d="M34 61H66Q64 77 50 77T34 61Z" fill="#1c1c22"/><path d="M42 61h7v5h-7zM52 61h7v5h-7z" fill="#fff"/>',
  zigzag: '<path d="M32 68l6-6 6 7 6-7 6 7 6-7 6 6" class="line"/>',
  gasp: '<ellipse cx="50" cy="69" rx="7" ry="8.5" fill="#1c1c22"/>',
};
const TOPS = {
  horns: '<path d="M27 30Q14 22 17 6Q26 16 40 22ZM73 30Q86 22 83 6Q74 16 60 22Z" fill="#fff" class="line"/>',
  feelers: '<path d="M40 24Q38 12 30 9M60 24Q62 12 70 9" class="line"/><circle cx="29" cy="8" r="5" class="dot"/><circle cx="71" cy="8" r="5" class="dot"/>',
  ears: '<circle cx="26" cy="22" r="12" fill="var(--skin)" class="line"/><circle cx="74" cy="22" r="12" fill="var(--skin)" class="line"/>',
  none: '',
};
const ARMS = {
  up: '<path d="M18 62Q3 56 5 38M82 62Q97 56 95 38" class="arm"/>',
  out: '<path d="M18 64H3M82 64H97" class="arm"/>',
  down: '<path d="M18 66Q4 72 6 90M82 66Q96 72 94 90" class="arm"/>',
  none: '',
};
const BELLIES = {
  spots: '<circle cx="32" cy="88" r="3.5" class="dot"/><circle cx="44" cy="86" r="3.5" class="dot"/><circle cx="56" cy="88" r="3.5" class="dot"/><circle cx="68" cy="86" r="3.5" class="dot"/>',
  button: '<circle cx="50" cy="87" r="6" fill="#fff" class="line"/>',
  pocket: '<path d="M34 81H66V88Q66 93 60 93H40Q34 93 34 88Z" fill="#fff" class="line"/>',
  none: '',
};

export default {
  id: 'monsters',
  name: 'Monsters',
  blurb: 'Small monsters with different eyes, mouths, headgear and colors.',
  tip: 'Check one feature at a time: color, then eyes, then mouth, then what is on top.',
  goals: ['trio', 'bridge'],
  hasColor: true,
  shape: 1,
  attributes: [
    { id: 'color', name: 'Color', pool: colorValues(['yellow', 'blue', 'red', 'orange', 'green', 'pink', 'white']), start: ['yellow', 'blue', 'red'] },
    { id: 'eyes', name: 'Eyes', verbs: HAS, tally: tallyWith, pool: countValues([1, 2, 3], 'eye'), start: ['1', '2', '3'] },
    { id: 'mouth', name: 'Mouth', verbs: HAS, tally: tallyWith, pool: phraseValues({ grin: 'a grin', zigzag: 'a zigzag mouth', gasp: 'an open mouth' }), start: ['grin', 'zigzag', 'gasp'] },
    { id: 'top', name: 'Headgear', verbs: HAS, tally: tallyWith, pool: toValues('horns', 'feelers', 'ears'), start: ['horns', 'feelers', 'ears'], off: NONE },
    { id: 'arms', name: 'Arms', verbs: HAS, pool: phraseValues({ up: 'arms up', out: 'arms out', down: 'arms down' }), start: ['none'], off: NONE },
    { id: 'belly', name: 'Tummy', verbs: HAS, tally: tallyWith, pool: phraseValues({ spots: 'spots', button: 'a button', pocket: 'a pocket' }), start: ['none'], off: NONE },
  ],
  draw({ values: chosen }, { bars, built }) {
    const color = built.attributes[0];
    const eyeballs = EYES[chosen.eyes.id].map(([x, y, r]) =>
      `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" class="line"/><circle cx="${x}" cy="${y + 1}" r="${r * 0.42}" class="dot"/>`).join('');
    return `<svg class="monster" viewBox="0 0 100 100" style="--skin:${chosen.color.ink}">
      ${TOPS[chosen.top.id]}${ARMS[chosen.arms.id]}
      <path d="M18 97V52Q18 20 50 20T82 52V97Q74 92 66 97T50 97T34 97T18 97Z" fill="var(--skin)" class="line"/>
      ${BELLIES[chosen.belly.id]}${eyeballs}${MOUTHS[chosen.mouth.id]}</svg>
      ${bars && color.values.length > 1 ? colorBars(color, chosen.color) : ''}`;
  },
  say: ({ values: { color, eyes: count, mouth, top, arms, belly } }) => ({
    color: color.label, eyes: count.label, mouth: `${mouth.label} mouth`, top: top.label,
    arms: `arms ${arms.label}`, belly: `${belly.label} on tummy`,
  }),
};
