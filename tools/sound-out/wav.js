// Checks recordings, and reads and writes them as WAV files.
import { removeRumble, soundingPart } from '../../public/files/sound-out/dsp.js';

// Reports problems worth re-recording for, or an empty string.
export function recordingProblem(recording, rate, held) {
  const peak = recording.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  if (peak < 0.03) return 'Very quiet. Move closer to the microphone.';
  if (peak > 0.985) return 'Too loud, so it may crackle. Move back a little.';
  if (held) {
    const [from, to] = soundingPart(removeRumble(recording), rate, 0.2, 60);
    if ((to - from) / rate < 1.5) return 'Short or uneven. Try holding it longer and steadier.';
  }
  return '';
}

export function encodeWav(x, rate) {
  const view = new DataView(new ArrayBuffer(44 + x.length * 2));
  const text = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + x.length * 2, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, x.length * 2, true);
  x.forEach((v, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
  return view.buffer;
}

// Reads the 16-bit mono files that encodeWav makes. bytes is a Node Buffer.
export function decodeWav(bytes) {
  const samples = Float32Array.from(
    { length: (bytes.length - 44) / 2 },
    (_, i) => bytes.readInt16LE(44 + i * 2) / 32768,
  );
  return { samples, rate: bytes.readUInt32LE(24) };
}
