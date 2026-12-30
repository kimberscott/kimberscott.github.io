import { seededRandom } from '../../public/files/music-match/engine/random.js';
import { KEYS } from '../../public/files/music-match/engine/theory.js';
import { RHYTHM_LEVELS } from '../../public/files/music-match/engine/levels.js';
import { randomMelody, rhythmWithNotes } from '../../public/files/music-match/engine/phrases.js';
import { drawPhrase } from '../../public/files/music-match/view/notation.js';

const seed = Number(new URLSearchParams(location.search).get('seed') ?? 1);
const random = seededRandom(seed);
const samples = document.getElementById('samples');

for (const level of [1, 2, 3, 4]) {
  for (const key of Object.values(KEYS)) {
    for (const meter of [[2, 4], [3, 4], [4, 4]]) {
      const { bars, notes } = RHYTHM_LEVELS[level];
      const rhythm = rhythmWithNotes(random, meter, bars[meter[0]].at(-1), level, notes, true);
      const phrase = { key, rhythm, pitches: randomMelody(random, key, rhythm, level) };
      const figure = document.createElement('figure');
      figure.innerHTML = `${drawPhrase(phrase)}<figcaption>${key.name}, ${meter.join('/')}, level ${level}</figcaption>`;
      samples.append(figure);
    }
  }
}
