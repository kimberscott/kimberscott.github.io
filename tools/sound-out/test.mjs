// Checks the sound processing on raw samples. Run: node --test tools/sound-out/
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import {
  joinGlide,
  makeGlidingLoop,
  makeLoop,
  makeQuick,
  makeStartingLoop,
  partToKeep,
  removeRumble,
  similarity,
} from '../../public/files/sound-out/dsp.js';
import { Engine } from '../../public/files/sound-out/engine.js';
import { prepare } from '../../public/files/sound-out/library.js';
import { SOUNDS, WORDS } from '../../public/files/sound-out/sounds.js';
import { withFakeAudio } from './fake-audio.mjs';
import { holdVowel } from './hold-vowel.mjs';
import { PLACEHOLDERS } from './placeholders.js';

const LEVEL = 0.13;
const HELD = { m: LEVEL, s: 0.06, a: LEVEL, ee: LEVEL };
const STARTING = ['w', 'y', 'yoo'];
const GLIDING = ['ay', 'ie', 'oh', 'ow', 'ar', 'ing'];
const at = (x, i) => x[(i + x.length) % x.length];
const step = (x, i) => Math.abs(at(x, i) - at(x, i - 1));
const bend = (x, i) => Math.abs(at(x, i + 1) - 2 * at(x, i) + at(x, i - 1));
const largest = (x, f, from, to) => {
  let max = 0;
  for (let i = from; i < to; i++) max = Math.max(max, f(x, i));
  return max;
};

// How the join compares with the rest of the loop. Below 1 means the wave
// moves no more sharply at the join than it does elsewhere.
function joinRoughness(x) {
  return Math.max(
    step(x, 0) / largest(x, step, 1, x.length),
    largest(x, bend, -1, 1) / largest(x, bend, 1, x.length - 1),
  );
}

function levels(x, rate, from, to, size = Math.round(rate * 0.02)) {
  const result = [];
  for (let i = from; i + size <= to; i += size) {
    let sum = 0;
    for (let j = i; j < i + size; j++) sum += at(x, j) ** 2;
    result.push(10 * Math.log10(sum / size));
  }
  return result;
}

for (const rate of [44100, 48000]) {
  for (const [id, level] of Object.entries(HELD)) {
    for (const loopMs of [100, 300, 600, 1000, 2000]) {
      test(`${id} loops cleanly: ${loopMs} ms at ${rate} Hz`, () => {
        const x = makeLoop(PLACEHOLDERS[id](rate), rate, { loopMs, level });
        assert.ok(Math.abs((x.length / rate) * 1000 - loopMs) <= 16, 'close to the length asked for');
        assert.ok(joinRoughness(x) <= 1, `roughness ${joinRoughness(x)}`);
        const nearJoin = levels(x, rate, -Math.round(rate * 0.06), Math.round(rate * 0.06));
        const target = 20 * Math.log10(level);
        for (const near of nearJoin) {
          assert.ok(Math.abs(near - target) < 2.5, `level near join ${near - target} dB from target`);
        }
      });
    }
  }
}

test('the join check catches a plain cut', () => {
  const rate = 48000;
  const recording = PLACEHOLDERS.m(rate);
  const rough = Array.from({ length: 20 }, (_, i) =>
    joinRoughness(recording.slice(48000 + i * 37, 48000 + i * 37 + 28800 + i * 53)),
  );
  assert.ok(rough.filter((r) => r > 1).length >= 10, rough.join(' '));
});

test('quick sounds are short and start and end at silence', () => {
  for (const id of ['t', 'k']) {
    const x = makeQuick(PLACEHOLDERS[id](48000), 48000);
    assert.ok(x.length / 48000 > 0.03 && x.length / 48000 <= 0.3, `${x.length / 48000} s`);
    assert.equal(Math.abs(x[0]), 0);
    assert.equal(Math.abs(x.at(-1)), 0);
  }
});

test('a vowel held from 50 ms of speech is steady and loops cleanly', () => {
  const rate = 48000;
  const samples = holdVowel(PLACEHOLDERS.a(rate), rate, rate, rate * 1.05);
  assert.equal(samples.length, rate * 4);
  const loudness = levels(samples, rate, rate * 0.5, rate * 3.5, rate * 0.05);
  assert.ok(Math.max(...loudness) - Math.min(...loudness) < 3, 'steady loudness');
  assert.ok(joinRoughness(makeLoop(samples, rate, { loopMs: 600, level: 0.13 })) <= 1);
});

test('the steady part leaves out the silence around a sound', () => {
  const rate = 48000;
  const recording = new Float32Array(rate * 3.5);
  recording.set(PLACEHOLDERS.m(rate).slice(0, rate * 2.5), rate);
  const part = partToKeep(recording, rate, 1);
  assert.equal(part.length, rate);
  const loudness = levels(part, rate, 0, part.length);
  assert.ok(Math.max(...loudness) - Math.min(...loudness) < 3, 'no silence or fades');
});

const decibels = (ratio) => 20 * Math.log10(ratio);
const furthest = (values, target) => Math.max(...values.map((v) => Math.abs(v - target)));

// What is heard of a starting sound: once through, then the loop again.
const unroll = ({ samples, loopStart }) =>
  Float32Array.from([...samples, ...samples.subarray(loopStart)]);

function startingJoin(sound, rate) {
  const x = unroll(sound);
  const join = sound.samples.length;
  // Compared with the settled part, which moves no more sharply than this.
  const sharpness = (f) =>
    largest(x, f, join - 1, join + 1) / largest(x, f, sound.loopStart, join - 1);
  return {
    roughness: Math.max(sharpness(step), sharpness(bend)),
    unevenness: furthest(
      levels(x, rate, join - Math.round(rate * 0.06), join + Math.round(rate * 0.06)),
      decibels(LEVEL),
    ),
  };
}

for (const rate of [44100, 48000]) {
  for (const id of STARTING) {
    for (const loopMs of [100, 300, 600, 1000, 2000]) {
      test(`${id} starts, then loops cleanly: ${loopMs} ms at ${rate} Hz`, () => {
        const recording = PLACEHOLDERS[id](rate);
        const sound = makeStartingLoop(recording, rate, { loopMs, level: LEVEL });
        const { samples, loopStart } = sound;
        assert.ok(Math.abs(((samples.length - loopStart) / rate) * 1000 - loopMs) <= 16);
        assert.ok(loopStart > rate * 0.2, 'the moving start is not in the loop');
        const { roughness, unevenness } = startingJoin(sound, rate);
        assert.ok(roughness <= 1, `roughness ${roughness}`);
        assert.ok(unevenness < 2.5, `level near join ${unevenness} dB from target`);

        // The placeholder starts 0.3 s in. Its start is played as recorded.
        const clean = removeRumble(recording);
        const begin = Math.round(rate * 0.3);
        const length = Math.round(rate * 0.2);
        const both = Float32Array.from([...clean.slice(begin, begin + length), ...samples]);
        const alike = Math.max(
          ...Array.from({ length: Math.round(rate * 0.02) }, (_, shift) =>
            Math.max(similarity(both, shift, length, length - shift), similarity(both, 0, length + shift, length)),
          ),
        );
        assert.ok(alike > 0.99, `start is ${alike} like the recording`);
      });
    }
  }
}

// The two sides of this join are different moments of a voice, whose pulses vary
// a little. A cut in the wrong place measures 6 or more.
const GLIDE_ROUGHNESS = 1.2;

// What is heard when a gliding sound is left: the loop up to phase and on, with
// the glide taking over from it.
function leave({ loop, glide }, phase, rate, { offset, seconds, down, up }) {
  const gain = (values, share) => {
    const place = Math.min(1, share) * 32;
    const i = Math.min(31, Math.floor(place));
    return values[i] + (values[i + 1] - values[i]) * (place - i);
  };
  const lead = Math.round(rate * 0.1);
  const blend = Math.round(seconds * rate);
  const x = new Float32Array(lead + glide.length - offset);
  for (let i = 0; i < x.length; i++) {
    const after = i - lead;
    if (after < blend) x[i] = at(loop, (phase + after) % loop.length) * (after < 0 ? 1 : gain(down, after / blend));
    if (after >= 0) x[i] += glide[offset + after] * gain(up, after / blend);
  }
  return { x, join: lead, blend };
}

function glideJoin(sound, phase, rate, change = {}) {
  const how = { ...joinGlide(sound.loop, sound.glide, phase, rate), ...change };
  const { x, join, blend } = leave(sound, phase, rate, how);
  // Compared with the loop and the recorded glide, each on its own.
  const { loop, glide } = sound;
  const sharpness = (f) =>
    largest(x, f, join - 1, join + blend + 1) /
    Math.max(largest(loop, f, 0, loop.length), largest(glide, f, 1, glide.length - 1));
  return {
    roughness: Math.max(sharpness(step), sharpness(bend)),
    unevenness: furthest(levels(x, rate, join - blend, join + blend), decibels(LEVEL)),
  };
}

const phasesOf = ({ loop }) => Array.from({ length: 40 }, (_, i) => Math.floor((loop.length * i) / 40));

for (const rate of [44100, 48000]) {
  for (const id of GLIDING) {
    test(`${id} loops cleanly and glides out from anywhere at ${rate} Hz`, () => {
      const recording = PLACEHOLDERS[id](rate);
      for (const loopMs of [100, 1000]) {
        const sound = makeGlidingLoop(recording, rate, { loopMs, level: LEVEL });
        assert.ok(joinRoughness(sound.loop) <= 1);
        assert.equal(Math.abs(sound.glide.at(-1)), 0);
        assert.ok(sound.glide.length <= rate * 0.35, 'short enough to not delay the next sound');
        for (const phase of phasesOf(sound)) {
          const { roughness, unevenness } = glideJoin(sound, phase, rate);
          assert.ok(roughness <= GLIDE_ROUGHNESS, `roughness ${roughness} at ${phase}`);
          assert.ok(unevenness < 2.5, `level near join ${unevenness} dB from target`);
        }
      }
    });
  }
}

test('the checks catch a loop that starts again in the wrong place', () => {
  const rate = 48000;
  for (const id of STARTING) {
    const sound = makeStartingLoop(PLACEHOLDERS[id](rate), rate, { loopMs: 1000, level: LEVEL });
    const caught = Array.from({ length: 20 }, (_, i) =>
      startingJoin({ ...sound, loopStart: sound.loopStart + 60 + i * 7 }, rate),
    ).filter(({ roughness }) => roughness > 1);
    assert.ok(caught.length >= 10, `${id}: caught ${caught.length} of 20`);
  }
});

test('the checks catch a glide that is out of step, or cut in', () => {
  const rate = 48000;
  // Where in the first 12 ms of the glide the wave is least like the loop's.
  const worstOffset = ({ loop, glide }, phase) => {
    const length = Math.round(rate * 0.03);
    const next = Array.from({ length }, (_, i) => at(loop, (phase + i) % loop.length));
    const x = Float32Array.from([...next, ...glide]);
    const scores = Array.from({ length: Math.round(rate * 0.012) }, (_, i) =>
      similarity(x, 0, length + i, length),
    );
    return scores.indexOf(Math.min(...scores));
  };
  for (const id of GLIDING) {
    const sound = makeGlidingLoop(PLACEHOLDERS[id](rate), rate, { loopMs: 1000, level: LEVEL });
    const count = (change) =>
      phasesOf(sound).filter((phase) => {
        const { roughness, unevenness } = glideJoin(sound, phase, rate, change(phase));
        return roughness > GLIDE_ROUGHNESS || unevenness >= 2.5;
      }).length;
    const outOfStep = count((phase) => ({ offset: worstOffset(sound, phase) }));
    const cut = count((phase) => ({ offset: worstOffset(sound, phase), seconds: 1 / rate }));
    assert.ok(outOfStep >= 20, `${id}: caught ${outOfStep} of 40 out of step`);
    assert.ok(cut >= 20, `${id}: caught ${cut} of 40 cut in`);
  }
});

// Runs the page's Engine on placeholder sounds. use gets the engine and context,
// and the result is what would be heard.
function hear(mock, ids, use) {
  const kinds = {
    ...Object.fromEntries(STARTING.map((id) => [id, { level: LEVEL, start: true }])),
    ...Object.fromEntries(GLIDING.map((id) => [id, { level: LEVEL, end: true }])),
    kw: { parts: ['k', 'w'] },
    ks: { parts: ['k', 's'] },
  };
  const added = Object.keys(kinds).filter((id) => !SOUNDS[id]);
  for (const id of added) SOUNDS[id] = kinds[id];
  try {
    return withFakeAudio(mock, 48000, (context) => {
      const engine = new Engine(context, 200);
      for (const id of ids.flatMap((id) => [id, ...(SOUNDS[id].parts ?? [])])) {
        engine.sounds[id] = prepare(context, id, PLACEHOLDERS[id]?.(48000), 1000);
      }
      engine.touch();
      use(engine, context);
      return { x: context.render(), sources: context.sources, engine };
    });
  } finally {
    for (const id of added) delete SOUNDS[id];
  }
}

const loudest = (x, from, to) => Math.max(...levels(x, 48000, from * 48000, to * 48000));
const quietest = (x, from, to) => Math.min(...levels(x, 48000, from * 48000, to * 48000));

for (const id of ['m', ...STARTING, ...GLIDING, 'kw', 'ks']) {
  test(`${id} holds while the ball is there, then ends in silence`, ({ mock }) => {
    const { x } = hear(mock, [id], (engine, context) => {
      engine.visit(id);
      context.wait(3);
      engine.lift();
      context.wait(1);
    });
    assert.ok(quietest(x, 0.5, 3) > -30, 'held without a gap');
    assert.ok(loudest(x, 3.5, 4) < -100, 'silent soon after');
  });
}

test('a sharp sound waits for a glide, but not for long, and a soft one does not wait', ({ mock }) => {
  const startOf = (next) => {
    const { sources } = hear(mock, ['ay', next], (engine, context) => {
      engine.visit('ay');
      context.wait(1);
      engine.visit(next);
      context.wait(1);
    });
    assert.equal(sources.length, 3, 'the loop, its glide and the next sound');
    return sources[2].startTime - 1;
  };
  assert.ok(startOf('m') < 0.01);
  assert.ok(startOf('t') > 0.05 && startOf('t') < 0.2, `${startOf('t')} s`);
});

test('a fast swipe plays every sound, with both parts of a built one', ({ mock }) => {
  const { sources, engine } = hear(mock, ['kw', 'ay', 't'], (engine, context) => {
    for (const id of ['kw', 'ay', 't']) engine.visit(id);
    engine.lift();
    context.wait(2);
  });
  const { k, w, ay, t } = engine.sounds;
  assert.deepEqual(
    sources.map(({ buffer }) => buffer),
    [k.buffer, w.buffer, ay.buffer, ay.glide, t.buffer],
  );
});

test('a faster fade in after a quick sound is off unless asked for', ({ mock }) => {
  const dip = (afterQuickMs) => {
    const { x } = hear(mock, ['k', 'a'], (engine, context) => {
      if (afterQuickMs) engine.afterQuickMs = afterQuickMs;
      engine.visit('k');
      engine.visit('a');
      context.wait(1);
    });
    return quietest(x, 0.12, 0.3);
  };
  assert.equal(dip(200), dip(null));
  assert.ok(dip(60) > dip(null) + 3, `${dip(60)} and ${dip(null)} dB`);
});

test('every sound and word has a recording, and every word uses known sounds', () => {
  const has = (id) =>
    existsSync(new URL(`../../public/files/sound-out/sounds/${id}.m4a`, import.meta.url));
  for (const id of Object.keys(SOUNDS)) assert.ok(has(id), id);
  for (const [word, parts] of Object.entries(WORDS)) {
    assert.ok(has(`word-${word}`), word);
    for (const [, sound] of parts) assert.ok(sound === null || SOUNDS[sound], `${word}: ${sound}`);
  }
});
