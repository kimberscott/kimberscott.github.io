// Plays sounds in the order the finger reaches them.
//
// Each visited sound gets a short minimum time, so a fast swipe is still heard
// one sound at a time. The last sound visited is held until the finger lifts.

const MIN_HELD = 0.12;
// Longer than this and the sounds lag behind the finger, however long the fade.
const MAX_MIN_HELD = 0.25;
const MIN_QUICK = 0.12;
const MAX_WAITING = 4;

const curve = (shape) => Float32Array.from({ length: 33 }, (_, i) => shape((i / 32) * (Math.PI / 2)));
const RISE = curve(Math.sin);
const FALL = curve(Math.cos);

export class Engine {
  // sounds is { id: { held, buffer } }, and can be added to at any time.
  constructor(context, fadeMs) {
    this.context = context;
    this.output = new GainNode(context, { gain: 0.9 });
    this.output.connect(context.destination);
    this.sounds = {};
    this.fadeMs = fadeMs;
    this.waiting = [];
    this.current = null;
    this.lifted = true;
  }

  touch() {
    this.waiting = [];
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
    this.#play(buffer, false);
  }

  silence() {
    this.touch();
    this.lifted = true;
    clearTimeout(this.timer);
  }

  #advance() {
    clearTimeout(this.timer);
    while (this.waiting.length || (this.lifted && this.current)) {
      const wait = (this.current?.freeAt ?? 0) - this.context.currentTime;
      if (wait > 0) {
        this.timer = setTimeout(() => this.#advance(), wait * 1000);
        return;
      }
      this.#fadeCurrent();
      this.current = this.waiting.length ? this.#start(this.waiting.shift()) : null;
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
      voice: this.#play(sound.buffer, sound.held),
      held: sound.held,
    };
  }

  // Separate nodes for fading in and out let a sound fade out smoothly even if
  // it has not finished fading in.
  #play(buffer, held) {
    const start = this.context.currentTime + 0.005;
    const source = new AudioBufferSourceNode(this.context, { buffer, loop: held });
    const fadeIn = new GainNode(this.context, { gain: held ? 0 : 1 });
    const fadeOut = new GainNode(this.context);
    source.connect(fadeIn).connect(fadeOut).connect(this.output);
    if (held) fadeIn.gain.setValueCurveAtTime(RISE, start, this.fadeMs / 1000);
    source.onended = () => fadeOut.disconnect();
    source.start(start);
    return { source, fadeOut };
  }

  // Quick sounds are left to finish by themselves.
  #fadeCurrent() {
    if (!this.current?.held) return;
    const { source, fadeOut } = this.current.voice;
    const start = this.context.currentTime + 0.005;
    const seconds = this.fadeMs / 1000;
    fadeOut.gain.setValueCurveAtTime(FALL, start, seconds);
    source.stop(start + seconds + 0.02);
  }
}
