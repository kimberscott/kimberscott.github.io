/* The checks that every generated question has to pass. */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import { timedNotes } from '../../../public/files/music-match/engine/theory.js';
import { PITCH_LEVELS } from '../../../public/files/music-match/engine/levels.js';
import { describeDifferences, differences, notesChanged, rhythmDifference, shapeDifference } from '../../../public/files/music-match/engine/questions.js';
import { drawPhrase, needsTwoLines, spokenNotation } from '../../../public/files/music-match/view/notation.js';
import { schedule } from '../../../public/files/music-match/view/sound.js';
import { LETTER_SEMITONES, label, pairs, questionsFor, soundByTick } from './questions.js';

/* Reads a drawn score back into notes, using only what a reader can see. */
function readScore(svg) {
  const sharpsAndFlats = {};
  const firstLine = svg.split('class="system"')[1];
  for (const [, letter, alter] of firstLine.matchAll(/class="signature" data-letter="(\d)" data-alter="(-?1)"/g)) {
    sharpsAndFlats[letter] = Number(alter);
  }
  const items = [];
  for (const line of svg.split('class="system"').slice(1)) {
    const x = (text) => Number(text.match(/translate\((-?[\d.]+)/)[1]);
    const beams = [...line.matchAll(/class="beam" data-level="(\d)" d="M(-?[\d.]+) (-?[\d.]+)L(-?[\d.]+)/g)]
      .map(([, level, from, , to]) => ({ level: Number(level), from: Number(from), to: Number(to) }));
    const found = [];
    for (const [text] of line.matchAll(/<path class="rest"[^>]*>/g)) {
      found.push({ x: x(text), rest: true, ticks: Number(text.match(/data-ticks="(\d)"/)[1]) });
    }
    for (const [text] of line.matchAll(/<path class="bar"[^>]*>/g)) found.push({ x: Number(text.match(/d="M([\d.]+)/)[1]), bar: true });
    for (const [text] of line.matchAll(/<path class="tie"[^>]*>/g)) found.push({ x: Number(text.match(/d="M([\d.]+)/)[1]), tie: true });
    for (const text of line.split('<g class="note').slice(1)) {
      const [, headX, headY] = text.match(/class="head \w+" transform="translate\((-?[\d.]+) (-?[\d.]+)\)/);
      const stem = Number(text.match(/class="stem" d="M([\d.]+)/)[1]);
      const beamCount = beams.filter(({ from, to }) => stem >= from - 0.2 && stem <= to + 0.2).length;
      const halvings = text.split('<g class="note')[0].includes('class="flag"') ? 1 : beamCount;
      const plain = text.includes('class="head open"') ? 8 : 4 / 2 ** halvings;
      const accidental = text.match(/class="accidental" data-alter="(-?\d)"/);
      found.push({
        x: Number(headX),
        step: 10 - Number(headY) / 5,
        ticks: text.includes('class="dot"') ? plain * 1.5 : plain,
        accidental: accidental && Number(accidental[1]),
      });
    }
    items.push(...found.sort((a, b) => a.x - b.x));
  }

  const notes = [];
  const barLengths = [];
  let now = 0;
  let barStart = 0;
  let accidentals = {};
  let tied = false;
  for (const item of items) {
    if (item.bar) {
      barLengths.push(now - barStart);
      barStart = now;
      accidentals = {};
    } else if (item.tie) {
      tied = true;
    } else if (item.rest) {
      now += item.ticks;
    } else {
      if (item.accidental !== null) accidentals[item.step] = item.accidental;
      const alter = accidentals[item.step] ?? sharpsAndFlats[item.step % 7] ?? 0;
      if (tied) notes.at(-1).duration += item.ticks;
      else notes.push({ onset: now, duration: item.ticks, midi: 60 + 12 * Math.floor(item.step / 7) + LETTER_SEMITONES[item.step % 7] + alter });
      now += item.ticks;
      tied = false;
    }
  }
  return { notes, barLengths };
}

/** Each mode has its own test file, so that Node checks the modes side by side. */
export function checkMode(mode) {
  const questions = questionsFor(mode);

  test(`makes ${questions.length} questions with three or four choices`, () => {
    for (const question of questions) {
      assert.ok([3, 4].includes(question.choices.length), label(question));
      assert.ok(question.answer >= 0 && question.answer < question.choices.length, label(question));
    }
  });

  test('every bar is full, and every phrase has one pitch per note', () => {
    for (const question of questions) {
      for (const phrase of question.choices) {
        const { meter, bars } = phrase.rhythm;
        for (const bar of bars) {
          const length = bar.flatMap(({ events }) => events).reduce((sum, ticks) => sum + Math.abs(ticks), 0);
          assert.equal(length, meter[0] * 4, label(question));
        }
        const { notes, length } = soundByTick(phrase);
        assert.equal(length, bars.length * meter[0] * 4);
        assert.equal(notes.length, phrase.pitches.length, label(question));
        assert.deepEqual(timedNotes(phrase), notes, label(question));
      }
    }
  });

  test('exactly one choice matches what is played, and all choices sound different', () => {
    for (const question of questions) {
      const sounds = question.choices.map((phrase) => soundByTick(phrase).notes);
      const played = JSON.stringify(sounds[question.answer]);
      assert.equal(sounds.filter((notes) => JSON.stringify(notes) === played).length, 1, label(question));
      // Different even if you ignore how long notes are held and what pitch the phrase starts on.
      const outlines = sounds.map((notes) => notes.map(({ onset, midi }) => [onset, midi - notes[0].midi]));
      for (const [a, b] of pairs(outlines)) assert.notDeepEqual(a, b, label(question));
    }
  });

  test('pitch mode changes only pitch, and rhythm mode only rhythm', () => {
    for (const question of questions) {
      for (const [a, b] of pairs(question.choices)) {
        assert.equal(a.pitches.length, b.pitches.length, label(question));
        if (question.setting.mode === 'pitch') assert.deepEqual(a.rhythm, b.rhythm, label(question));
        if (question.setting.mode === 'rhythm') assert.deepEqual(a.pitches, b.pitches, label(question));
        assert.equal(a.key, b.key);
      }
    }
  });

  test('wrong answers are as alike as the level says', () => {
    for (const question of questions) {
      const { mode, pitchLevel, rhythmLevel } = question.setting;
      for (const [a, b] of pairs(question.choices)) {
        if (mode === 'pitch') {
          const changed = notesChanged(a.pitches, b.pitches);
          if (pitchLevel === 1) assert.ok(shapeDifference(a.pitches, b.pitches) >= 2, label(question));
          if (pitchLevel === 2) assert.ok(changed >= 2, label(question));
          if (pitchLevel >= 3) assert.ok(changed <= 2, label(question));
          if (pitchLevel === 4) {
            a.pitches.forEach((pitch, i) => assert.ok(Math.abs(pitch.step - b.pitches[i].step) <= 2, label(question)));
          }
        }
        if (mode === 'rhythm') {
          const { moved, ticks } = rhythmDifference(a.rhythm, b.rhythm);
          if (rhythmLevel === 1) assert.ok(moved >= 2 && ticks >= 8, label(question));
          if (rhythmLevel === 2) assert.ok(ticks >= 4, label(question));
          if (rhythmLevel === 3) assert.ok(ticks <= 8, label(question));
          if (rhythmLevel === 4) assert.ok(ticks <= 4, label(question));
        }
      }
      // At the hardest levels some wrong answer is a single small change away.
      const heard = question.choices[question.answer];
      const others = question.choices.filter((phrase) => phrase !== heard);
      if (mode === 'pitch' && pitchLevel === 4) {
        assert.ok(others.some((phrase) => notesChanged(heard.pitches, phrase.pitches) === 1), label(question));
      }
      if (mode === 'rhythm' && rhythmLevel === 4) {
        assert.ok(others.some((phrase) => rhythmDifference(heard.rhythm, phrase.rhythm).ticks <= 2), label(question));
      }
    }
  });

  test('the right answer is not given away by its position or by being most like the others', () => {
    const group = questions.filter(({ choices }) => choices.length === 4);
    const likeness = ({ choices }, i) =>
      choices.reduce((sum, other) => sum + differences(choices[i], other).length, 0);
    const byPosition = [0, 0, 0, 0];
    let expected = 0;
    let guessed = 0;
    for (const question of group) {
      byPosition[question.answer] += 1;
      const scores = question.choices.map((_, i) => likeness(question, i));
      const best = Math.min(...scores);
      const tied = scores.filter((score) => score === best).length;
      expected += 1 / 4;
      if (scores[question.answer] === best) guessed += 1 / tied;
    }
    for (const count of byPosition) assert.ok(Math.abs(count / group.length - 0.25) < 0.03, `${mode} ${byPosition}`);
    assert.ok(Math.abs(guessed - expected) / group.length < 0.03, `${mode}: guessing gets ${guessed / group.length}`);
  });

  test('phrases stay on or near the staff, and avoid awkward leaps', () => {
    for (const question of questions) {
      for (const { pitches } of question.choices) {
        const steps = pitches.map(({ step }) => step);
        assert.ok(Math.min(...steps) >= 0 && Math.max(...steps) <= 12, label(question));
        assert.ok(Math.max(...steps) - Math.min(...steps) <= PITCH_LEVELS[question.setting.pitchLevel].span);
      }
      for (const phrase of question.choices) {
        const { notes } = soundByTick(phrase);
        notes.slice(1).forEach(({ midi }, i) => {
          const leap = Math.abs(midi - notes[i].midi);
          assert.ok(leap <= 12 && ![6, 10, 11].includes(leap), label(question));
        });
      }
    }
  });

  test('explanations point at the notes that differ', () => {
    for (const question of questions) {
      const heard = question.choices[question.answer];
      for (const phrase of question.choices) {
        const text = describeDifferences(heard, phrase);
        assert.doesNotMatch(text, /undefined|NaN|null/);
        assert.equal(phrase === heard, text === 'This is what you heard.', label(question));
      }
    }
  });

  test('the drawn score reads back as the same notes', () => {
    for (const question of questions) {
      const twoLines = question.choices.some(needsTwoLines);
      for (const phrase of question.choices) {
        for (const split of new Set([twoLines, true])) {
          const read = readScore(drawPhrase(phrase, { twoLines: split }));
          const barLengths = phrase.rhythm.bars.map(() => phrase.rhythm.meter[0] * 4);
          const expected = { notes: soundByTick(phrase).notes, barLengths };
          if (!isDeepStrictEqual(read, expected)) {
            assert.deepEqual(read, expected, `${label(question)}\n${spokenNotation(phrase)}`);
          }
        }
      }
    }
  });

  test('playback counts in one bar, then keeps to the beat at any speed', () => {
    for (const question of questions.filter((_, i) => i % 20 === 0)) {
      const phrase = question.choices[question.answer];
      const [beats] = phrase.rhythm.meter;
      for (const beatsPerMinute of [88, 66, 44]) {
        for (const chordFirst of [false, true]) {
          const beat = 60 / beatsPerMinute;
          const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, label(question));
          const plan = schedule(phrase, { beatsPerMinute, keepBeat: true, chordFirst });
          const clickTimes = plan.clicks.map(({ time }) => time);
          clickTimes.slice(1).forEach((time, i) => close(time - clickTimes[i], beat));
          assert.deepEqual(plan.clicks.map(({ beat: b }) => b === 0), clickTimes.map((_, i) => i % beats === 0));
          soundByTick(phrase).notes.forEach(({ onset, duration, midi }, i) => {
            close(plan.notes[i].time - clickTimes[beats], (onset / 4) * beat);
            close(plan.notes[i].length, (duration / 4) * beat);
            assert.equal(plan.notes[i].midi, midi);
          });
          assert.equal(schedule(phrase, { beatsPerMinute, keepBeat: false, chordFirst }).clicks.length, beats);
        }
      }
    }
  });

  test('notes and clicks are louder on the first beat of each bar, and only there', () => {
    for (const question of questions.filter((_, i) => i % 20 === 0)) {
      const phrase = question.choices[question.answer];
      const [beats] = phrase.rhythm.meter;
      const plan = schedule(phrase, { beatsPerMinute: 88, keepBeat: true, chordFirst: false });
      const { notes } = soundByTick(phrase);
      const groups = [
        plan.notes.map(({ loudness }, i) => [notes[i].onset % (beats * 4) === 0, loudness]),
        plan.clicks.slice(0, beats).map(({ loudness }, i) => [i === 0, loudness]),
        plan.clicks.slice(beats).map(({ loudness }, i) => [i % beats === 0, loudness]),
      ];
      for (const group of groups) {
        const first = group.filter(([isFirst]) => isFirst).map(([, loudness]) => loudness);
        const others = group.filter(([isFirst]) => !isFirst).map(([, loudness]) => loudness);
        assert.ok(Math.min(...first) > Math.max(...others), label(question));
      }
    }
  });

  return questions;
}
