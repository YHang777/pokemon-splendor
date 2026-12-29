// Our own clean-up for the microphone, in place of the browser's, which bends
// voices. RNNoise, a small network trained on speech, takes out wind, fans,
// keys and other noise, and says how likely it is that someone is speaking.
// Then every voice is brought to about the same loudness.
//
// It is text because it runs beside the page, in an audio worklet. It works at
// 48,000 samples a second, in steps of 10 ms.
export const CLEANER = `
class Cleaner {
  constructor(bytes) {
    this.step = new Float32Array(480); this.ready = new Float32Array(480);
    this.at = 0; this.speech = 0; this.gain = 1; this.usual = 0; this.heard = 0;
    if (!bytes) return; // could not be loaded: voices still work, uncleaned
    const code = new WebAssembly.Instance(new WebAssembly.Module(bytes), { a: {
      a: () => 0, // never needs more memory
      b: (to, from, size) => { new Uint8Array(this.memory.buffer).copyWithin(to, from, from + size); }
    } }).exports;
    // The short names this build of RNNoise gives its parts.
    this.memory = code.c;
    code.d(); // set up
    this.place = code.e(480 * 4); // malloc
    const state = code.h(0); // rnnoise_create
    this.remove = () => code.j(state, this.place, this.place); // rnnoise_process_frame
  }
  // One sample in, one (slightly older) sample out.
  next(x) {
    const out = this.ready[this.at];
    this.step[this.at] = x;
    this.at += 1;
    if (this.at === 480) { this.at = 0; this.work(); }
    return out;
  }
  work() {
    const { step, ready } = this;
    if (this.remove) {
      const room = new Float32Array(this.memory.buffer, this.place, 480);
      for (let i = 0; i < 480; i += 1) room[i] = step[i] * 32768;
      this.speech = this.remove();
      for (let i = 0; i < 480; i += 1) ready[i] = room[i] / 32768;
    } else ready.set(step);
    let total = 0;
    for (let i = 0; i < 480; i += 1) total += ready[i] * ready[i];
    const loud = Math.sqrt(total / 480);
    // Learns how loud this voice is from speech only, quickly at first.
    if (this.speech > 0.8 && loud > 0.002) {
      this.heard += 1;
      const pace = this.heard < 100 ? 0.05 : 0.006;
      this.usual = this.usual ? this.usual + (loud - this.usual) * pace : loud;
    }
    const from = this.gain;
    if (this.usual) {
      const goal = Math.max(0.4, Math.min(5, 0.09 / this.usual));
      this.gain += (goal - this.gain) * 0.03;
    }
    for (let i = 0; i < 480; i += 1) {
      const v = ready[i] * (from + ((this.gain - from) * i) / 480);
      // Rounds off peaks that would crackle.
      const size = Math.abs(v);
      ready[i] = size < 0.7 ? v : Math.sign(v) * (0.7 + 0.28 * Math.tanh((size - 0.7) / 0.28));
    }
  }
}`;
