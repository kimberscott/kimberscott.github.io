import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KEYS, heardAs } from '../../../public/files/music-match/engine/theory.js';

test('phrases that only look different count as the same sound', () => {
  const phrase = (bar, pitches, tie = false) => ({
    key: KEYS.C,
    rhythm: { meter: [4, 4], bars: [bar.map((events, i) => ({ events, tie: tie && i === 0 }))] },
    pitches: pitches.map(([step, alter = 0]) => ({ step, alter })),
  });
  const plain = heardAs(phrase([[2, 4, 2], [8]], [[0], [1], [2], [0]]));
  assert.equal(plain, heardAs(phrase([[2, 4, 2], [4], [-4]], [[0], [1], [2], [0]])), 'rest at the end');
  assert.equal(plain, heardAs(phrase([[2, 4, 2], [8]], [[7], [8], [9], [7]])), 'moved up an octave');
  assert.equal(
    heardAs(phrase([[4], [4], [8]], [[0], [0, 1], [1]])),
    heardAs(phrase([[4], [4], [8]], [[0], [1, -1], [1]])),
    'C sharp and D flat'
  );
  assert.equal(
    heardAs(phrase([[2, 2], [2, 2], [8]], [[0], [1], [2], [0]], true)),
    heardAs(phrase([[2, 4, 2], [8]], [[0], [1], [2], [0]])),
    'tied eighths and a quarter'
  );
  assert.notEqual(plain, heardAs(phrase([[2, 2], [4], [8]], [[0], [1], [2], [0]])));
});
