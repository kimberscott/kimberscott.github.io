// Just enough of the Web Audio API to run the page's Engine in Node, and to get
// back the samples it would play. Time moves only when a test says so.
export class FakeContext {
  constructor(rate, timers) {
    this.sampleRate = rate;
    this.currentTime = 0;
    this.destination = {};
    this.timers = timers;
    this.sources = [];
  }

  createBuffer(channels, length, sampleRate) {
    const data = new Float32Array(length);
    return {
      duration: length / sampleRate,
      getChannelData: () => data,
      copyToChannel: (samples) => data.set(samples),
    };
  }

  // Moves on in small steps, as timers can start sounds along the way.
  wait(seconds) {
    const end = this.currentTime + seconds;
    while (this.currentTime < end - 1e-9) {
      this.currentTime = Math.min(end, this.currentTime + 0.001);
      this.timers.tick(1);
    }
  }

  // Everything played so far, as samples from time 0.
  render() {
    const out = new Float32Array(Math.ceil(this.currentTime * this.sampleRate));
    for (const source of this.sources) source.addTo(out, this.sampleRate);
    return out;
  }
}

class FakeNode {
  connect(next) {
    this.next = next;
    return next;
  }

  disconnect() {}
}

export class FakeGain extends FakeNode {
  constructor(context, { gain = 1 } = {}) {
    super();
    this.gain = {
      value: gain,
      setValueCurveAtTime: (values, start, seconds) => (this.curve = { values, start, seconds }),
    };
  }

  at(time) {
    if (!this.curve || time < this.curve.start) return this.gain.value;
    const { values, start, seconds } = this.curve;
    const place = Math.min(1, (time - start) / seconds) * (values.length - 1);
    const i = Math.min(values.length - 2, Math.floor(place));
    return values[i] + (values[i + 1] - values[i]) * (place - i);
  }
}

export class FakeSource extends FakeNode {
  constructor(context, { buffer, loop = false, loopStart = 0, loopEnd = 0 }) {
    super();
    Object.assign(this, { buffer, loop, loopStart, loopEnd, stopTime: Infinity });
    context.sources.push(this);
  }

  start(time, offset = 0) {
    Object.assign(this, { startTime: time, offset });
  }

  stop(time) {
    this.stopTime = time;
  }

  addTo(out, rate) {
    const data = this.buffer.getChannelData(0);
    const gains = [];
    for (let node = this.next; node?.gain; node = node.next) gains.push(node);
    const loopStart = Math.round(this.loopStart * rate);
    const loopEnd = Math.min(data.length, Math.round(this.loopEnd * rate) || data.length);
    let place = Math.round(this.offset * rate);
    const end = Math.min(out.length, Math.round(this.stopTime * rate));
    for (let i = Math.round(this.startTime * rate); i < end; i++, place++) {
      if (this.loop && place >= loopEnd) place = loopStart;
      if (place >= data.length) return;
      out[i] += gains.reduce((v, gain) => v * gain.at(i / rate), data[place]);
    }
  }
}

// Runs use(context) with the browser's audio classes and timers replaced.
export function withFakeAudio(mock, rate, use) {
  const names = { GainNode: FakeGain, AudioBufferSourceNode: FakeSource };
  mock.timers.enable({ apis: ['setTimeout'] });
  Object.assign(globalThis, names);
  try {
    return use(new FakeContext(rate, mock.timers));
  } finally {
    for (const name of Object.keys(names)) delete globalThis[name];
    mock.timers.reset();
  }
}
