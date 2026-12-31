import { HAS, phraseValues, tallyKind, tellKind, toValues } from './shared.js';

// Steps in semitones, starting notes in hertz, and note lengths in seconds.
const SHAPES = { climbs: [0, 5, 10], falls: [10, 5, 0], bounces: [0, 10, 0], repeats: [5, 5, 5] };
const PITCHES = { low: 131, middle: 440, high: 1319 };
const BEATS = { even: [0.24, 0.24, 0.24], 'slow start': [0.56, 0.14, 0.14], 'slow end': [0.14, 0.14, 0.56] };
const VOICES = {
  whistle: { type: 'sine', loudness: 0.3, fade: 0.9 },
  buzz: { type: 'sawtooth', loudness: 0.1, fade: 0.9 },
  pluck: { type: 'triangle', loudness: 0.4, fade: 0.05 },
};
let audio;
let playing = [];

function play({ values: { shape, pitch, voice, beat } }) {
  const AudioContext = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContext) return;
  audio ??= new AudioContext();
  audio.resume();
  for (const oscillator of playing) oscillator.stop();
  playing = [];

  const { type, loudness, fade } = VOICES[voice.id];
  let start = audio.currentTime + 0.03;
  SHAPES[shape.id].forEach((step, i) => {
    const length = BEATS[beat.id][i];
    const oscillator = audio.createOscillator();
    const volume = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.value = PITCHES[pitch.id] * 2 ** (step / 12);
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(loudness, start + 0.012);
    volume.gain.exponentialRampToValueAtTime(loudness * fade, start + length * 0.6);
    volume.gain.linearRampToValueAtTime(0, start + length * 0.92);
    oscillator.connect(volume).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + length);
    playing.push(oscillator);
    start += length;
  });
}

const NOTES = {
  whistle: (x, y) => `<circle cx="${x}" cy="${y}" r="5.5" class="hollow"/>`,
  buzz: (x, y) => `<path d="M${x - 6} ${y + 5}L${x} ${y - 7}L${x + 6} ${y + 5}Z"/>`,
  pluck: (x, y) => `<rect x="${x - 5}" y="${y - 5}" width="10" height="10"/>`,
};
/** "One climbs", but "both climb" and "must climb". */
const tellTune = ({ label }, form) => ['', form === 'one' ? label : label.slice(0, -1)];
const LINES = { low: 80, middle: 50, high: 20 };

export default {
  id: 'tunes',
  name: 'Tiny Tunes',
  blurb: 'Three-note tunes (listen and remember - the cards look identical)',
  tip: 'Press ▶ to hear a tune, as often as you like. These pictures show what to listen for, but the cards in the game keep them hidden.',
  goals: ['trio', 'bridge'],
  shape: 1,
  hasSound: true,
  attributes: [
    { id: 'shape', name: 'Tune', tell: tellTune, pool: toValues(...Object.keys(SHAPES)), start: ['climbs', 'falls', 'bounces'] },
    { id: 'pitch', name: 'Pitch', pool: phraseValues({ low: 'low', middle: 'in the middle', high: 'high' }), start: ['low', 'middle', 'high'] },
    { id: 'voice', name: 'Voice', tell: tellKind, tally: tallyKind, pool: toValues(...Object.keys(VOICES)), start: ['whistle', 'buzz', 'pluck'] },
    { id: 'beat', name: 'Beat', verbs: HAS, pool: phraseValues({ even: 'an even beat', 'slow start': 'a slow start', 'slow end': 'a slow end' }), start: ['even'] },
  ],
  play,
  draw({ values: { shape, pitch, voice, beat } }, { notes }) {
    if (!notes) return '<span class="mystery"><b>♪</b><span class="number"></span></span>';
    const lengths = BEATS[beat.id];
    const total = lengths[0] + lengths[1] + lengths[2];
    let time = 0;
    return `<svg class="notes" viewBox="0 0 100 100">
      <path class="staff" d="M4 ${LINES.low}H96M4 ${LINES.middle}H96M4 ${LINES.high}H96"/>
      ${SHAPES[shape.id].map((step, i) => {
        const x = 14 + (time / total) * 100;
        time += lengths[i];
        return NOTES[voice.id](x, LINES[pitch.id] + 10 - step * 2);
      }).join('')}</svg>`;
  },
  say: ({ values: { shape, pitch, voice, beat } }) => ({
    shape: shape.label, pitch: `${pitch.label} pitch`, voice: voice.label, beat: `${beat.label} beat`,
  }),
};
