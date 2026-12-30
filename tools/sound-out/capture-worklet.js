// Passes microphone samples to the page exactly as they arrive.
registerProcessor(
  'capture',
  class extends AudioWorkletProcessor {
    process([input]) {
      if (input[0]) this.port.postMessage(input[0].slice());
      return true;
    }
  },
);
