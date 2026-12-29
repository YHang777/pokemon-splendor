// Turns voices into small pieces for the game server, and back. Speech is made small first: 16,000 samples a second, one byte each.
const RATE = 16000;
const CHUNK = RATE / 10; // a tenth of a second
const DELAY = 0.2; // seconds kept in hand, so an uneven network doesn't crackle

// Runs beside the page: averages the microphone down to 16,000 samples a second.
const WORKLET = `
registerProcessor('voice-chunks', class extends AudioWorkletProcessor {
  constructor() { super(); this.out = new Float32Array(${CHUNK}); this.at = 0; this.total = 0; this.count = 0; this.phase = 0; }
  process([[input]]) {
    if (input) for (const value of input) {
      this.total += value; this.count += 1; this.phase += ${RATE} / sampleRate;
      if (this.phase >= 1) {
        this.phase -= 1;
        this.out[this.at++] = this.total / this.count;
        this.total = 0; this.count = 0;
        if (this.at === ${CHUNK}) { this.port.postMessage(this.out.slice()); this.at = 0; }
      }
    }
    return true;
  }
});`;

// Mu-law, as telephones use: finer steps for quiet sounds than for loud ones.
export function shrink(samples) {
  const bytes = new Uint8Array(samples.length);
  samples.forEach((sample, i) => {
    const size = Math.min(1, Math.abs(sample));
    bytes[i] = Math.round((Math.log1p(255 * size) / Math.log(256)) * 127) + (sample < 0 ? 128 : 0);
  });
  return bytes;
}
export function grow(bytes) {
  const samples = new Float32Array(bytes.length);
  bytes.forEach((byte, i) => {
    const size = (256 ** ((byte & 127) / 127) - 1) / 255;
    samples[i] = byte > 127 ? -size : size;
  });
  return samples;
}

// Calls back with each tenth of a second from the microphone.
export async function capture(sound, stream, onChunk) {
  const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
  try { await sound.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
  const source = sound.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(sound, 'voice-chunks', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' });
  node.port.onmessage = ({ data }) => onChunk(data);
  // It sends out only silence, but some browsers skip parts that lead nowhere.
  source.connect(node).connect(sound.destination);
  return () => { node.port.onmessage = null; source.disconnect(); node.disconnect(); };
}

// Plays one person's chunks one after another. `where()` gives the sound to use.
export function speaker(where) {
  let next = 0;
  return {
    play(samples) {
      const sound = where();
      if (sound.state !== 'running') sound.resume().catch(() => {});
      const now = sound.currentTime;
      if (next < now) next = now + DELAY; // the first words, or after a gap
      if (next > now + 0.8) return; // too far behind: skip ahead
      const buffer = sound.createBuffer(1, samples.length, RATE);
      buffer.getChannelData(0).set(samples);
      const source = sound.createBufferSource();
      source.buffer = buffer;
      source.connect(sound.destination);
      source.start(next);
      next += buffer.duration;
    }
  };
}
export const loudness = (samples) => Math.sqrt(samples.reduce((total, v) => total + v * v, 0) / samples.length);
