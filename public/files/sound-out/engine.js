import { GLIDE_TAIL, joinGlide } from './dsp.js';

// Plays sounds in the order the finger reaches them.
//
// Each visited sound gets a short minimum time, so a fast swipe is still heard
// one sound at a time. The last sound visited is held until the finger lifts.

const MIN_HELD = 0.12;
// Longer than this and the sounds lag behind the finger, however long the fade.
const MAX_MIN_HELD = 0.25;
const MIN_QUICK = 0.12;
const MAX_WAITING = 4;
// Between the parts of one sound, such as the k and s of x.
const PART_FADE_MS = 40;
// How far ahead a glide is scheduled, so that it starts exactly on time.
const GLIDE_LEAD = 0.02;

const curve = (shape) => Float32Array.from({ length: 33 }, (_, i) => shape((i / 32) * (Math.PI / 2)));
const RISE = curve(Math.sin);
const FALL = curve(Math.cos);

// Whether a sound begins with a sharp start of its own, which a fade would hide.
const hasAttack = ({ held, loopStart }) => !held || loopStart > 0;

export class Engine {
  // sounds is { id: what prepare returns }, and can be added to at any time.
  constructor(context, fadeMs) {
    this.context = context;
    this.output = new GainNode(context, { gain: 0.9 });
    this.output.connect(context.destination);
    this.sounds = {};
    this.fadeMs = fadeMs;
    this.afterQuickMs = null; // The fade in after a quick sound, if different.
    this.waiting = [];
    this.parts = []; // Still to play of the sound taken from waiting.
    this.current = null;
    this.lifted = true;
  }

  touch() {
    this.waiting = [];
    this.parts = [];
    this.#fadeCurrent();
    this.current = null;
    this.lifted = false;
  }

  // Pass null for a place with no sound.
  visit(id) {
    this.waiting.push(id);
    if (this.waiting.length > MAX_WAITING) this.waiting.shift();
    this.#advance();
  }

  lift() {
    this.lifted = true;
    this.#advance();
  }

  playOnce(buffer) {
    this.#play({ buffer, held: false }, 0);
  }

  silence() {
    this.touch();
    this.lifted = true;
    clearTimeout(this.timer);
  }

  #advance() {
    clearTimeout(this.timer);
    while (this.parts.length || this.waiting.length || (this.lifted && this.current)) {
      const wait = (this.current?.freeAt ?? 0) - this.context.currentTime;
      if (wait > 0) {
        this.timer = setTimeout(() => this.#advance(), wait * 1000);
        return;
      }
      if (!this.parts.length && this.waiting.length) {
        const id = this.waiting.shift();
        this.parts = [...(this.sounds[id]?.parts ?? [id])];
      }
      if (this.current?.sound.glide && !this.current.gliding) {
        this.#glide(this.sounds[this.parts[0]]);
        continue;
      }
      this.#fadeCurrent();
      this.current = this.parts.length ? this.#start(this.parts.shift()) : null;
    }
  }

  #start(id) {
    const sound = this.sounds[id];
    if (!sound) return null;
    const minimum = sound.held
      ? Math.min(MAX_MIN_HELD, Math.max(MIN_HELD, (this.fadeMs / 1000) * 1.25))
      : Math.min(MIN_QUICK, sound.buffer.duration);
    return {
      freeAt: this.context.currentTime + minimum,
      voice: this.#play(sound, this.#fadeInMs(sound)),
      sound,
      leadsIntoPart: this.parts.length > 0,
    };
  }

  #fadeInMs(sound) {
    if (hasAttack(sound)) return 0;
    const afterQuick = this.current && !this.current.sound.held;
    if (!afterQuick) return this.fadeMs;
    return this.current.leadsIntoPart ? PART_FADE_MS : (this.afterQuickMs ?? this.fadeMs);
  }

  // Separate nodes for fading in and out let a sound fade out smoothly even if
  // it has not finished fading in.
  #play({ buffer, held, loopStart = 0, glide }, fadeInMs) {
    const start = this.context.currentTime + 0.005;
    const source = new AudioBufferSourceNode(this.context, {
      buffer,
      loop: held,
      loopStart,
      loopEnd: buffer.duration,
    });
    const fadeIn = new GainNode(this.context, { gain: fadeInMs ? 0 : 1 });
    const fadeOut = new GainNode(this.context);
    // Fades the loop alone, when a glide takes over from it.
    const loopOut = glide && new GainNode(this.context);
    (glide ? source.connect(loopOut) : source).connect(fadeIn).connect(fadeOut).connect(this.output);
    if (fadeInMs) fadeIn.gain.setValueCurveAtTime(RISE, start, fadeInMs / 1000);
    source.onended = () => fadeOut.disconnect();
    source.start(start);
    return { source, start, loopOut, fadeIn, fadeOut };
  }

  // Quick sounds are left to finish by themselves, and so are glides.
  #fadeCurrent() {
    if (!this.current?.sound.held || this.current.gliding) return;
    const { source, fadeOut } = this.current.voice;
    const start = this.context.currentTime + 0.005;
    const seconds = this.fadeMs / 1000;
    fadeOut.gain.setValueCurveAtTime(FALL, start, seconds);
    source.stop(start + seconds + 0.02);
  }

  // Moves from the loop to the glide. A next sound that fades in can start at
  // once, underneath. One that starts sharply waits for the mouth to arrive, or
  // it would be heard before the glide.
  #glide(next) {
    const { sound, voice } = this.current;
    const { sampleRate } = this.context;
    const start = this.context.currentTime + GLIDE_LEAD;
    const loop = sound.buffer.getChannelData(0);
    const phase = Math.round((start - voice.start) * sampleRate) % loop.length;
    const join = joinGlide(loop, sound.glide.getChannelData(0), phase, sampleRate);

    const glide = new AudioBufferSourceNode(this.context, { buffer: sound.glide });
    const glideIn = new GainNode(this.context, { gain: 0 });
    glide.connect(glideIn).connect(voice.fadeIn);
    voice.loopOut.gain.setValueCurveAtTime(join.down, start, join.seconds);
    glideIn.gain.setValueCurveAtTime(join.up, start, join.seconds);
    voice.source.onended = null;
    voice.source.stop(start + join.seconds + 0.02);
    glide.onended = () => voice.fadeOut.disconnect();
    glide.start(start, join.offset / sampleRate);

    const arrives = start + sound.glide.duration - join.offset / sampleRate - GLIDE_TAIL;
    this.current.gliding = true;
    this.current.freeAt = next && hasAttack(next) ? arrives : 0;
  }
}
