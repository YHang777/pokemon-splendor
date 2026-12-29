// Our own clean-up for the microphone. The browser's noise removal bends the
// voice itself; this one learns the steady background (fans, hiss) and only
// turns that down, by 10 dB at most, so speech keeps its natural sound.
//
// It is text because it runs beside the page, in an audio worklet. It works at
// 48,000 samples a second and holds sound back by 21 ms.
export const CLEANER = `
class Cleaner {
  constructor() {
    const n = 1024;
    this.n = n; this.hop = 256; this.half = n / 2 + 1;
    this.window = Float64Array.from({ length: n }, (_, i) => Math.sqrt(0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)));
    this.cos = Float64Array.from({ length: n / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / n));
    this.sin = Float64Array.from({ length: n / 2 }, (_, i) => -Math.sin((2 * Math.PI * i) / n));
    this.input = new Float64Array(n); this.sum = new Float64Array(n);
    this.re = new Float64Array(n); this.im = new Float64Array(n);
    this.power = new Float64Array(this.half); // smoothed loudness of each tone
    this.low = new Float64Array(this.half).fill(Infinity); // its quietest lately
    this.lowBefore = new Float64Array(this.half).fill(Infinity);
    this.clean = new Float64Array(this.half); // the last estimate of the voice alone
    this.gain = new Float64Array(this.half).fill(1);
    this.at = 0; this.frames = 0;
    this.x1 = 0; this.x2 = 0; this.y1 = 0; this.y2 = 0;
    // Cuts rumble and desk bumps below 50 Hz, under any voice.
    const w = (2 * Math.PI * 50) / 48000; const a = Math.sin(w) / Math.SQRT2; const c = Math.cos(w);
    this.b = (1 + c) / 2 / (1 + a); this.a1 = (-2 * c) / (1 + a); this.a2 = (1 - a) / (1 + a);
  }
  // One sample in, one (older) sample out.
  next(x) {
    const y = this.b * (x - 2 * this.x1 + this.x2) - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    const place = this.n - this.hop + this.at;
    this.input[place] = y;
    const out = this.sum[this.at];
    this.at += 1;
    if (this.at === this.hop) { this.at = 0; this.frame(); }
    // Rounds off peaks that would crackle.
    const size = Math.abs(out);
    return size < 0.8 ? out : Math.sign(out) * (0.8 + 0.19 * Math.tanh((size - 0.8) / 0.19));
  }
  fft(re, im) {
    const n = this.n;
    for (let i = 1, j = 0; i < n; i += 1) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { const r = re[i]; re[i] = re[j]; re[j] = r; const m = im[i]; im[i] = im[j]; im[j] = m; }
    }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size / 2; const step = n / size;
      for (let i = 0; i < n; i += size) for (let k = 0; k < half; k += 1) {
        const c = this.cos[k * step]; const s = this.sin[k * step]; const j = i + k + half;
        const r = re[j] * c - im[j] * s; const m = re[j] * s + im[j] * c;
        re[j] = re[i + k] - r; im[j] = im[i + k] - m; re[i + k] += r; im[i + k] += m;
      }
    }
  }
  frame() {
    const { n, hop, half, re, im, gain } = this;
    for (let i = 0; i < n; i += 1) { re[i] = this.input[i] * this.window[i]; im[i] = 0; }
    this.fft(re, im);
    this.frames += 1;
    const turn = this.frames % 230 === 0; // about every 1.2 seconds
    for (let k = 0; k < half; k += 1) {
      const now = re[k] * re[k] + im[k] * im[k];
      this.power[k] = this.frames === 1 ? now : this.power[k] * 0.9 + now * 0.1;
      if (this.power[k] < this.low[k]) this.low[k] = this.power[k];
      // Speech has gaps, so whatever never goes away is background.
      const noise = this.lowBefore[k] === Infinity ? 0 : Math.min(this.low[k], this.lowBefore[k]) * 2;
      if (turn) { this.lowBefore[k] = this.low[k]; this.low[k] = this.power[k]; }
      if (noise < 1e-9) { gain[k] = 1; this.clean[k] = now; continue; }
      const ratio = 0.94 * (this.clean[k] / noise) + 0.06 * Math.max(0, now / noise - 1);
      const g = ratio / (1 + ratio);
      this.clean[k] = g * g * now;
      gain[k] = Math.max(0.32, g);
    }
    let before = gain[0];
    for (let k = 0; k < half; k += 1) {
      // Neighbouring tones move together, which avoids watery sounds.
      const g = before * 0.25 + gain[k] * 0.5 + gain[Math.min(half - 1, k + 1)] * 0.25;
      before = gain[k];
      re[k] *= g; im[k] *= g;
      if (k > 0 && k < n / 2) { re[n - k] = re[k]; im[n - k] = -im[k]; }
    }
    // Back to sound: the same step with the imaginary part turned around.
    for (let i = 0; i < n; i += 1) im[i] = -im[i];
    this.fft(re, im);
    this.sum.copyWithin(0, hop); this.sum.fill(0, n - hop);
    for (let i = 0; i < n; i += 1) this.sum[i] += (re[i] / n) * this.window[i] / 2;
    this.input.copyWithin(0, hop);
  }
}`;
