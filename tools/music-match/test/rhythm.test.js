import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RHYTHM_LEVELS } from '../../../public/files/music-match/engine/levels.js';
import { checkMode } from './checks.js';
import { LEVELS } from './questions.js';

const questions = checkMode('rhythm');

test('every level uses what it introduces', () => {
  for (const level of LEVELS) {
    const used = new Set(
      questions
        .filter(({ setting }) => setting.rhythmLevel === level)
        .flatMap(({ choices }) => choices.flatMap(({ rhythm }) => rhythm.bars.flat().flatMap(({ events, tie }) => [...events, tie && 'tie'])))
    );
    assert.equal(used.has(2), level >= 2);
    assert.equal(used.has(-4), level >= 2);
    assert.equal(used.has(6), level >= 3);
    assert.equal(used.has(-2), level >= 3);
    assert.equal(used.has(1), level >= 4);
    assert.equal(used.has('tie'), Boolean(RHYTHM_LEVELS[level].ties));
  }
});
