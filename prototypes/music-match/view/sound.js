/*
 * Plays phrases. Every note and click is scheduled ahead on the audio clock, so the rhythm
 * doesn't depend on how busy the page is. The page only follows along.
 */

import { TICKS_PER_BEAT, midiOf, inKey, ticksPerBar, timedNotes } from '../engine/theory.js';

const LEAD_IN = 0.12;
const CHORD_BEATS = 3;

/** Loudness from 0 to 1. The first beat of each bar is a little stronger, so the meter can be heard. */
const LOUDNESS = {
  note: { firstBeat: 0.62, other: 0.46 },
  countIn: { firstBeat: 0.55, other: 0.4 },
  beat: { firstBeat: 0.22, other: 0.14 },
};

/** The tone: quiet overtones over a soft fundamental. */
const PARTIALS = [[1, 1], [2, 0.32], [3, 0.12], [4, 0.05]];

const frequency = (midi) => 440 * 2 ** ((midi - 69) / 12);

let audio = null;
let current = null;

function context() {
  if (!audio) {
    // Lets an iPhone play even when its ring switch is set to silent.
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    audio = new AudioContext({ latencyHint: 'interactive' });
  }
  return audio;
}

function tone(output, midi, start, length, loudness) {
  const envelope = audio.createGain();
  // A short gap before the next note keeps repeated notes apart.
  const end = start + Math.max(0.09, length - Math.min(0.07, length * 0.2));
  envelope.gain.setValueAtTime(0, start);
  envelope.gain.linearRampToValueAtTime(loudness, start + 0.012);
  envelope.gain.setTargetAtTime(loudness * 0.45, start + 0.012, 0.35);
  envelope.gain.setTargetAtTime(0, end, 0.025);
  envelope.connect(output);
  for (const [multiple, level] of PARTIALS) {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = frequency(midi) * multiple;
    gain.gain.value = level;
    oscillator.connect(gain).connect(envelope);
    oscillator.start(start);
    oscillator.stop(end + 0.2);
  }
}

function click(output, start, isDownbeat, loudness) {
  const oscillator = audio.createOscillator();
  const envelope = audio.createGain();
  oscillator.frequency.setValueAtTime(isDownbeat ? 1900 : 1300, start);
  envelope.gain.setValueAtTime(loudness, start);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + 0.05);
  oscillator.connect(envelope).connect(output);
  oscillator.start(start);
  oscillator.stop(start + 0.06);
}

/** When everything happens, in seconds from the start. Kept apart from playing so it can be checked. */
export function schedule(phrase, { beatsPerMinute, keepBeat, chordFirst }) {
  const { key, rhythm } = phrase;
  const beatLength = 60 / beatsPerMinute;
  const [beatsPerBar] = rhythm.meter;
  const chordTime = chordFirst ? CHORD_BEATS * beatLength : 0;
  const phraseStart = chordTime + beatsPerBar * beatLength;
  const phraseBeats = (rhythm.bars.length * ticksPerBar(rhythm.meter)) / TICKS_PER_BEAT;
  const clicks = Array.from({ length: beatsPerBar + (keepBeat ? phraseBeats : 0) }, (_, i) => ({
    time: chordTime + i * beatLength,
    beat: i % beatsPerBar,
    loudness: LOUDNESS[i < beatsPerBar ? 'countIn' : 'beat'][i % beatsPerBar === 0 ? 'firstBeat' : 'other'],
  }));
  const tickLength = beatLength / TICKS_PER_BEAT;
  return {
    chord: chordFirst ? { midis: [0, 2, 4].map((up) => midiOf(inKey(key.tonic + up, key))), length: chordTime * 0.8 } : null,
    clicks,
    notes: timedNotes(phrase).map(({ onset, duration, midi }) => ({
      time: phraseStart + onset * tickLength,
      length: duration * tickLength,
      midi,
      loudness: LOUDNESS.note[onset % ticksPerBar(rhythm.meter) === 0 ? 'firstBeat' : 'other'],
    })),
    beatLength,
    phraseStart,
    beatStart: chordTime,
    end: phraseStart + phraseBeats * beatLength,
  };
}

export function stop() {
  if (!current) return;
  const { output, frame, onEnd } = current;
  current = null;
  cancelAnimationFrame(frame);
  output.gain.setTargetAtTime(0, audio.currentTime, 0.015);
  setTimeout(() => output.disconnect(), 150);
  onEnd();
}

/**
 * Plays a phrase after one bar of counting in, stopping anything already playing.
 * `onProgress({ note, beat })` follows along: `note` is the note sounding, or -1 during the
 * count-in, and `beat` is the beat of the bar, or -1 before the count starts.
 */
export async function play(phrase, options, { onProgress, onEnd }) {
  stop();
  const mine = { output: null, frame: 0, onEnd };
  const { currentTime } = context();
  mine.output = audio.createGain();
  mine.output.gain.setValueAtTime(0.5, currentTime);
  mine.output.connect(audio.destination);
  current = mine;
  if (audio.state !== 'running') await audio.resume();
  if (current !== mine) return;

  const plan = schedule(phrase, options);
  const start = audio.currentTime + LEAD_IN;
  if (plan.chord) {
    for (const midi of plan.chord.midis) tone(mine.output, midi, start, plan.chord.length, 0.2);
  }
  for (const { time, beat, loudness } of plan.clicks) {
    click(mine.output, start + time, beat === 0, loudness);
  }
  for (const { time, length, midi, loudness } of plan.notes) tone(mine.output, midi, start + time, length, loudness);

  const beatsPerBar = phrase.rhythm.meter[0];
  const follow = () => {
    const now = audio.currentTime - start - (audio.outputLatency || 0);
    if (now >= plan.end) {
      stop();
      return;
    }
    onProgress({
      note: plan.notes.findLastIndex(({ time }) => time <= now),
      beat: now < plan.beatStart ? -1 : Math.floor((now - plan.beatStart) / plan.beatLength) % beatsPerBar,
    });
    mine.frame = requestAnimationFrame(follow);
  };
  mine.frame = requestAnimationFrame(follow);
}
