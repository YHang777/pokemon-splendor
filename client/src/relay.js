// Turns voices into small pieces for the game server, and back into sound.
//
// Pieces are Opus, the format voice apps use, wherever everyone's browser can
// handle it. Older browsers use simple telephone-style bytes at 24,000 samples a
// second instead. The first byte of a piece says which it is.
import { CLEANER } from './cleaner';

const RATE = 48000;
const PIECE = RATE * 0.06; // samples in one piece
const OPUS = 1;
const BYTES = 2;
const BITRATE = 96000; // clear enough that speech sounds natural
const SETUP = { codec: 'opus', sampleRate: RATE, numberOfChannels: 1 };

// These run beside the page, so a busy page can't make voices stutter.
const WORKLETS = `${CLEANER}
// The microphone, cleaned, as pieces at 48,000 samples a second. The same sound
// also comes out here, for hearing yourself.
registerProcessor('voice-chunks', class extends AudioWorkletProcessor {
  constructor({ processorOptions }) { super(); this.speech = 0; this.out = new Float32Array(${PIECE}); this.at = 0; this.phase = 0; this.last = 0; this.cleaner = new Cleaner(processorOptions.cleaner); this.now = 0; }
  process([[input]], [[output]]) {
    if (input) for (let i = 0; i < input.length; i += 1) {
      const value = input[i];
      // Usually one in, one out; other rates are drawn in between.
      for (; this.phase < 1; this.phase += sampleRate / ${RATE}) {
        this.before = this.now;
        this.now = this.cleaner.next(this.last + (value - this.last) * this.phase);
        this.out[this.at++] = this.now;
        this.speech = Math.max(this.speech, this.cleaner.speech);
        if (this.at === ${PIECE}) { this.port.postMessage({ samples: this.out.slice(), speech: this.speech }); this.at = 0; this.speech = 0; }
      }
      this.phase -= 1;
      this.last = value;
      if (output) output[i] = this.now;
    }
    return true;
  }
});

// One person's voice, as one unbroken stream. It keeps a little in hand, so an
// uneven network doesn't leave gaps, and fades instead of clicking at the ends.
registerProcessor('voice-player', class extends AudioWorkletProcessor {
  constructor({ processorOptions: { most } }) {
    super();
    this.queue = []; this.waiting = 0; this.at = 0; this.playing = false; this.since = 0; this.gain = 0; this.last = 0; this.open = true;
    this.keep = 0.15; this.ranOut = -9; // seconds kept in hand, and when they last ran out
    this.port.onmessage = ({ data }) => {
      if (data === 'stop') { this.open = false; return; }
      if (this.waiting === 0) {
        this.since = currentTime;
        // Running out in the middle of speech means the network is uneven: keep more.
        if (currentTime - this.ranOut < 0.35) this.keep = Math.min(0.4, this.keep + 0.07);
      }
      this.queue.push(data); this.waiting += data.length;
      // Too far behind, after a network hiccup: catch up.
      while (this.waiting > most * ${RATE} && this.queue.length > 3) { this.waiting -= this.queue.shift().length; this.at = 0; }
    };
  }
  process(inputs, [[output]]) {
    if (!this.playing && this.waiting > 0 && (this.waiting >= ${RATE} * this.keep || currentTime - this.since > this.keep + 0.05)) this.playing = true;
    const step = ${RATE} / sampleRate;
    for (let i = 0; i < output.length; i += 1) {
      while (this.queue.length && this.at >= this.queue[0].length) { this.at -= this.queue[0].length; this.waiting -= this.queue.shift().length; }
      if (this.queue.length === 0) { if (this.playing) this.ranOut = currentTime; this.playing = false; this.waiting = 0; this.at = 0; }
      if (this.playing) {
        const now = this.queue[0]; const index = Math.floor(this.at); const part = this.at - index;
        const after = index + 1 < now.length ? now[index + 1] : this.queue[1] ? this.queue[1][0] : now[index];
        this.last = now[index] + (after - now[index]) * part;
        this.at += step;
        this.gain = Math.min(1, this.gain + 1 / 240);
        output[i] = this.last * this.gain;
      } else {
        this.gain = Math.max(0, this.gain - 1 / 240);
        output[i] = this.last * this.gain;
      }
    }
    return this.open;
  }
});`;

const ready = new WeakMap(); // AudioContext -> promise that the parts above are there
function prepare(sound) {
  if (!ready.has(sound)) {
    const url = URL.createObjectURL(new Blob([WORKLETS], { type: 'text/javascript' }));
    ready.set(sound, sound.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url)));
  }
  return ready.get(sound);
}

export const loudness = (samples) => Math.sqrt(samples.reduce((total, v) => total + v * v, 0) / samples.length);

// Whether this browser can make and play Opus.
export async function knowsOpus() {
  try {
    const [out, back] = await Promise.all([
      window.AudioEncoder.isConfigSupported({ ...SETUP, bitrate: BITRATE }),
      window.AudioDecoder.isConfigSupported(SETUP)
    ]);
    return !!(out.supported && back.supported);
  } catch { return false; }
}

// The noise remover, fetched once, when someone first joins voice.
let noiseRemover = null;
function loadNoiseRemover() {
  noiseRemover = noiseRemover || fetch('/voice/rnnoise.wasm').then((answer) => {
    if (!answer.ok) throw new Error('No noise remover');
    return answer.arrayBuffer();
  }).catch((error) => { console.warn(error); noiseRemover = null; return null; });
  return noiseRemover;
}

// Calls back with each cleaned piece from the microphone, and how likely it is to
// be speech (null without the noise remover). `hear` plays the same sound
// straight away through `where`, and returns a function that stops it.
export async function capture(sound, stream, onPiece) {
  const [cleaner] = await Promise.all([loadNoiseRemover(), prepare(sound)]);
  const source = sound.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(sound, 'voice-chunks', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit', processorOptions: { cleaner } });
  node.port.onmessage = ({ data }) => onPiece(data.samples, cleaner ? data.speech : null);
  // It sends out only silence, but some browsers skip parts that lead nowhere.
  const silence = sound.createGain();
  silence.gain.value = 0;
  source.connect(node).connect(silence).connect(sound.destination);
  return {
    stop() { node.port.onmessage = null; source.disconnect(); node.disconnect(); silence.disconnect(); },
    hear(where) {
      try {
        // Through the page's own sound, exactly where the others' voices play.
        const bridge = sound.createMediaStreamDestination();
        const back = where.createMediaStreamSource(bridge.stream);
        node.connect(bridge);
        back.connect(where.destination);
        return () => { node.disconnect(bridge); back.disconnect(); };
      } catch {
        node.connect(sound.destination);
        return () => node.disconnect(sound.destination);
      }
    }
  };
}

// Mu-law, as telephones use: finer steps for quiet sounds than for loud ones.
function toBytes(samples) {
  const bytes = new Uint8Array(1 + samples.length / 2);
  bytes[0] = BYTES;
  for (let i = 0; i < samples.length; i += 2) {
    // Half the samples, smoothed over their neighbours first.
    const v = (samples[i - 1] ?? samples[i]) * 0.25 + samples[i] * 0.5 + samples[i + 1] * 0.25;
    bytes[1 + i / 2] = Math.round((Math.log1p(255 * Math.min(1, Math.abs(v))) / Math.log(256)) * 127) + (v < 0 ? 128 : 0);
  }
  return bytes;
}
function fromBytes(bytes) {
  const samples = new Float32Array(bytes.length * 2);
  let last = 0;
  bytes.forEach((byte, i) => {
    const size = (256 ** ((byte & 127) / 127) - 1) / 255;
    const v = byte > 127 ? -size : size;
    samples[i * 2] = (last + v) / 2;
    samples[i * 2 + 1] = v;
    last = v;
  });
  return samples;
}

// Packs pieces for sending. `flush` sends what is left when you stop talking.
export function packer(send) {
  let encoder = null;
  let time = 0;
  let frames = [];
  const post = () => {
    if (frames.length === 0) return;
    const packet = new Uint8Array(1 + frames.reduce((total, f) => total + 2 + f.length, 0));
    packet[0] = OPUS;
    let at = 1;
    frames.forEach((f) => { packet[at] = f.length >> 8; packet[at + 1] = f.length & 255; packet.set(f, at + 2); at += 2 + f.length; });
    frames = [];
    send(packet);
  };
  const start = () => {
    encoder = new window.AudioEncoder({
      output: (chunk) => {
        const frame = new Uint8Array(chunk.byteLength);
        chunk.copyTo(frame);
        frames.push(frame);
        if (frames.length === 3) post();
      },
      error: (error) => { console.error(error); encoder = null; }
    });
    encoder.configure({ ...SETUP, bitrate: BITRATE, opus: { frameDuration: 20000, application: 'audio', complexity: 10 } });
  };
  return {
    add(samples, useOpus) {
      if (!useOpus) { send(toBytes(samples)); return; }
      if (!encoder) start();
      const data = new window.AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: samples.length, numberOfChannels: 1, timestamp: time, data: samples });
      time += (samples.length / RATE) * 1e6;
      encoder.encode(data);
      data.close();
    },
    flush: () => post(),
    close() { if (encoder && encoder.state !== 'closed') encoder.close(); encoder = null; frames = []; }
  };
}

// Plays one person's pieces through `sound`. `onHeard` gets each part's loudness.
// Voices more than `most` seconds behind skip ahead.
export function speaker(sound, { onHeard, most = 0.8 } = {}) {
  let node = null;
  let decoder = null;
  let time = 0;
  let closed = false;
  const early = [];
  prepare(sound).then(() => {
    if (closed) return;
    node = new AudioWorkletNode(sound, 'voice-player', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1], processorOptions: { most } });
    node.connect(sound.destination);
    early.splice(0).forEach((samples) => node.port.postMessage(samples));
  }).catch((error) => console.error(error));
  const play = (samples) => {
    onHeard?.(loudness(samples));
    if (node) node.port.postMessage(samples); else if (early.length < 100) early.push(samples);
  };
  const start = () => {
    decoder = new window.AudioDecoder({
      output: (data) => {
        const samples = new Float32Array(data.numberOfFrames);
        data.copyTo(samples, { planeIndex: 0, format: 'f32-planar' });
        data.close();
        play(samples);
      },
      error: (error) => { console.error(error); decoder = null; }
    });
    decoder.configure(SETUP);
  };
  return {
    play(buffer) {
      if (sound.state !== 'running') sound.resume().catch(() => {});
      const bytes = new Uint8Array(buffer);
      if (bytes[0] === BYTES) { play(fromBytes(bytes.subarray(1))); return; }
      if (bytes[0] !== OPUS || !window.AudioDecoder) return;
      if (!decoder) start();
      for (let at = 1; at + 2 < bytes.length;) {
        const size = bytes[at] * 256 + bytes[at + 1];
        decoder.decode(new window.EncodedAudioChunk({ type: 'key', timestamp: time, data: bytes.slice(at + 2, at + 2 + size) }));
        time += 20000;
        at += 2 + size;
      }
    },
    close() {
      closed = true;
      if (decoder && decoder.state !== 'closed') decoder.close();
      decoder = null;
      if (node) { node.port.postMessage('stop'); node.disconnect(); }
    }
  };
}
