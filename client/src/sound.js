// Background music and sound effects. Everything is original and made here from
// simple waves, so there are no sound files to download.
import { SONGS } from './songs';

const KEY = 'pokemon-splendor-sound';
const STANDARD = { music: 10, effects: 45 }; // percent
const MUSIC_TOP = 0.05; // music at 100%: it plays for hours, so it stays well below voices
const SCALE = 2; // music levels saved before MUSIC_TOP meant something much louder

const Context = window.AudioContext || window.webkitAudioContext;
const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;

// Voices are made of 48,000 samples a second. Working at that speed lets the
// browser do any conversion, which it does best.
export function newContext(options) {
  try { return new Context({ sampleRate: 48000, ...options }); } catch { return new Context(); }
}

function savedLevels() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    const level = (name) => (saved?.[name] >= 0 && saved[name] <= 100 ? saved[name] : STANDARD[name]);
    return { music: saved?.scale === SCALE ? level('music') : STANDARD.music, effects: level('effects') };
  } catch { return { ...STANDARD }; }
}

// Ears don't hear in straight lines: a tenth of the signal still sounds a quarter
// as loud. This makes 10% sound like a tenth of full volume.
const strength = (percent) => (percent / 100) ** (5 / 3);

let levels = savedLevels();
let context = null;
let musicBus = null;
let effectsBus = null;
let song = null; // the one wanted now
let playing = null; // { name, source, gain }
const songs = {}; // name -> promise of its sound
const listeners = new Set();

// --- Making sounds -----------------------------------------------------------

const NOTES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function pitch(name) {
  const [, letter, sign, octave] = /^([A-G])([#b]?)(\d)$/.exec(name);
  const semitone = NOTES[letter] + { '#': 1, b: -1, '': 0 }[sign] + (Number(octave) + 1) * 12;
  return 440 * 2 ** ((semitone - 69) / 12);
}

const waves = new WeakMap();
// The hollow sound of old handheld games.
function pulse(ctx) {
  if (!waves.has(ctx)) {
    const real = new Float32Array(24);
    const imag = new Float32Array(24);
    for (let n = 1; n < 24; n += 1) real[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * 0.25);
    waves.set(ctx, ctx.createPeriodicWave(real, imag));
  }
  return waves.get(ctx);
}

function tone(ctx, out, { at, from, to = from, length, volume, type = 'pulse', attack = 0.008, hold = 0.5 }) {
  const oscillator = ctx.createOscillator();
  if (type === 'pulse') oscillator.setPeriodicWave(pulse(ctx)); else oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, at);
  if (to !== from) oscillator.frequency.exponentialRampToValueAtTime(to, at + length);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(volume, at + attack);
  gain.gain.linearRampToValueAtTime(volume * hold, at + Math.max(attack, length * 0.6));
  gain.gain.linearRampToValueAtTime(0, at + length);
  oscillator.connect(gain).connect(out);
  oscillator.start(at);
  oscillator.stop(at + length + 0.02);
}

const hisses = new WeakMap();
function noise(ctx, out, { at, length, volume, from, to = from, filter = 'bandpass' }) {
  if (!hisses.has(ctx)) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    hisses.set(ctx, buffer);
  }
  const source = ctx.createBufferSource();
  source.buffer = hisses.get(ctx);
  source.loop = true;
  const shape = ctx.createBiquadFilter();
  shape.type = filter;
  shape.frequency.setValueAtTime(from, at);
  if (to !== from) shape.frequency.exponentialRampToValueAtTime(to, at + length);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + length);
  source.connect(shape).connect(gain).connect(out);
  source.start(at);
  source.stop(at + length);
}

// --- Music -------------------------------------------------------------------

const RATE = 32000;

// Draws one bar, with a little extra for notes that ring on.
async function renderBar([chord, melody], { tempo, lead, rock, soft }) {
  const beat = 60 / tempo;
  const ctx = new Offline(1, Math.round((4 * beat + 0.5) * RATE), RATE);
  let at = 0;
  melody.split(' ').forEach((step) => {
    const [name, beats] = step.split(':');
    const length = Number(beats) * beat;
    if (name !== 'R') tone(ctx, ctx.destination, { at, from: pitch(name), length: length * 0.94, volume: soft ? 0.26 : 0.2, type: lead, hold: 0.55, attack: soft ? 0.03 : 0.008 });
    at += length;
  });
  const [root, ...rest] = chord.split(' ');
  const steps = soft ? [0, 2] : [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5];
  steps.forEach((step) => tone(ctx, ctx.destination, { at: step * beat, from: pitch(root), length: beat * (soft ? 1.8 : 0.42), volume: 0.26, type: 'triangle' }));
  for (let i = 0; i < 8; i += 1) {
    tone(ctx, ctx.destination, { at: i * beat * 0.5, from: pitch(rest[[0, 1, 2, 1][i % 4]]), length: beat * 0.45, volume: soft ? 0.05 : 0.045, type: soft ? 'triangle' : 'pulse', hold: 0.3 });
  }
  if (rock) {
    // Buzzing guitar chords on the strong beats, like a cartoon opening.
    [0, 1.5, 2.5].forEach((step) => [pitch(root), pitch(root) * 1.5, pitch(root) * 2].forEach((from) => {
      tone(ctx, ctx.destination, { at: step * beat, from, length: beat * (step ? 0.9 : 1.4), volume: 0.05, type: 'sawtooth', hold: 0.6 });
    }));
    [0, 1.5, 2].forEach((step) => tone(ctx, ctx.destination, { at: step * beat, from: 150, to: 45, length: 0.14, volume: 0.32, type: 'sine', hold: 0.4 }));
    [1, 3].forEach((step) => noise(ctx, ctx.destination, { at: step * beat, length: 0.15, volume: 0.24, from: 1900 }));
    for (let i = 0; i < 8; i += 1) noise(ctx, ctx.destination, { at: i * beat * 0.5, length: 0.04, volume: i % 2 ? 0.07 : 0.04, from: 8000, filter: 'highpass' });
  }
  return (await ctx.startRendering()).getChannelData(0);
}

// Draws a whole song once, so it can loop without any work while you play. Bar
// by bar, because phones are slow at drawing it in one piece.
async function render(tune) {
  const drawn = new Map();
  for (const bar of tune.bars) if (!drawn.has(bar)) drawn.set(bar, await renderBar(bar, tune));
  const barTime = (240 / tune.tempo) * RATE;
  const size = Math.round(tune.bars.length * barTime);
  const buffer = context.createBuffer(1, size, RATE);
  const data = buffer.getChannelData(0);
  tune.bars.forEach((bar, i) => {
    const start = Math.round(i * barTime);
    drawn.get(bar).forEach((value, at) => { data[(start + at) % size] += value; }); // the last note rings into the start
  });
  const peak = data.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
  for (let i = 0; i < size; i += 1) data[i] /= peak; // so every song is equally loud
  return buffer;
}

function fadeOut({ source, gain }) {
  gain.gain.setTargetAtTime(0, context.currentTime, 0.25);
  source.stop(context.currentTime + 1.5);
}

async function playSong() {
  if (!context) return;
  const wanted = levels.music > 0 && !document.hidden ? song : null;
  if (playing?.name === wanted) return;
  if (playing) { fadeOut(playing); playing = null; }
  if (!wanted) return;
  const started = { name: wanted };
  songs[wanted] = songs[wanted] || render(SONGS[wanted]);
  let buffer;
  try { buffer = await songs[wanted]; } catch (error) { console.warn('No music:', error); return; }
  const still = levels.music > 0 && !document.hidden && song === wanted;
  if (!still || playing) return;
  started.source = context.createBufferSource();
  started.source.buffer = buffer;
  started.source.loop = true;
  started.gain = context.createGain();
  started.gain.gain.setValueAtTime(0, context.currentTime);
  started.gain.gain.linearRampToValueAtTime(1, context.currentTime + 1.2);
  started.source.connect(started.gain).connect(musicBus);
  started.source.start();
  playing = started;
}

function applyLevels() {
  if (!context) return;
  musicBus.gain.setTargetAtTime(strength(levels.music) * MUSIC_TOP, context.currentTime, 0.1);
  effectsBus.gain.setTargetAtTime(strength(levels.effects), context.currentTime, 0.1);
}

export function setSong(name) { song = name; playSong(); }

// The sound the whole page plays through, once there has been a tap.
export const output = () => context;

export const getLevels = () => levels;
export function setLevel(name, value) {
  levels = { ...levels, [name]: value };
  try { localStorage.setItem(KEY, JSON.stringify({ ...levels, scale: SCALE })); } catch { /* storage can be blocked */ }
  applyLevels();
  playSong();
  listeners.forEach((listener) => listener());
}
export const onLevels = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };

// --- Effects -----------------------------------------------------------------

const run = (names, gap, options) => (play) => names.forEach((name, i) => play.tone({ after: i * gap, from: pitch(name), ...options, ...(i === names.length - 1 && options.last) }));

const EFFECTS = {
  tap: (play) => play.tone({ from: 620, to: 880, length: 0.05, volume: 0.16, type: 'triangle' }),
  take: (play, count = 3) => { for (let i = 0; i < Math.min(3, count); i += 1) { play.tone({ after: 0.3 + i * 0.09, from: pitch(['E6', 'G6', 'C7'][i]), length: 0.12, volume: 0.22, type: 'triangle' }); play.noise({ after: 0.3 + i * 0.09, length: 0.03, volume: 0.2, from: 5000 }); } },
  reserve: (play) => { play.noise({ length: 0.24, volume: 0.35, from: 700, to: 3800 }); play.tone({ after: 0.3, from: pitch('G4'), length: 0.12, volume: 0.24, type: 'triangle' }); },
  // A throw, a pop, two wobbles and the click of a catch.
  catch: (play) => {
    play.noise({ length: 0.28, volume: 0.3, from: 900, to: 4200 });
    play.tone({ after: 0.5, from: 900, to: 260, length: 0.12, volume: 0.36, type: 'triangle' });
    [0.72, 0.94].forEach((after) => play.tone({ after, from: 240, to: 180, length: 0.09, volume: 0.36, type: 'triangle' }));
    ['C5', 'E5', 'G5', 'C6'].forEach((name, i) => play.tone({ after: 1.16 + i * 0.07, from: pitch(name), length: i === 3 ? 0.38 : 0.1, volume: 0.2 }));
  },
  // Rises until the flash, then bursts, in step with the evolution scene.
  evolve: (play) => {
    for (let i = 0; i < 12; i += 1) play.tone({ after: i * 0.08, from: 260 * 1.09 ** i, length: 0.1, volume: 0.09 + i * 0.009 });
    play.noise({ after: 0.96, length: 0.9, volume: 0.32, from: 6000, to: 700 });
    ['G4', 'C5', 'E5', 'G5', 'E5', 'G5', 'C6'].forEach((name, i) => play.tone({ after: 1.12 + i * 0.12, from: pitch(name), length: i === 6 ? 0.8 : 0.16, volume: 0.22 }));
    ['C4', 'E4', 'G4'].forEach((name) => play.tone({ after: 1.84, from: pitch(name), length: 0.8, volume: 0.13, type: 'triangle' }));
  },
  turn: run(['G5', 'C6'], 0.13, { length: 0.16, volume: 0.24, type: 'triangle', last: { length: 0.4 } }),
  tick: (play) => play.tone({ from: 1250, length: 0.045, volume: 0.2, type: 'triangle' }),
  message: run(['A5', 'D6'], 0.07, { length: 0.1, volume: 0.2, type: 'sine' }),
  sent: (play) => play.tone({ from: 480, to: 820, length: 0.09, volume: 0.16, type: 'sine' }),
  note: run(['D5', 'A5'], 0.1, { length: 0.14, volume: 0.17, type: 'triangle' }),
  error: run(['E4', 'C4'], 0.11, { length: 0.13, volume: 0.2 }),
  win: (play) => {
    [['C5', 0], ['C5', 0.15], ['C5', 0.3], ['E5', 0.45], ['D5', 0.75], ['E5', 0.9], ['G5', 1.05]].forEach(([name, after], i) => {
      play.tone({ after, from: pitch(name), length: i === 6 ? 1.1 : 0.16, volume: 0.22 });
    });
    ['C4', 'E4', 'G4'].forEach((name) => play.tone({ after: 1.05, from: pitch(name), length: 1.2, volume: 0.13, type: 'triangle' }));
    for (let i = 0; i < 6; i += 1) play.tone({ after: 1.3 + i * 0.09, from: pitch(['C6', 'E6', 'G6', 'C7', 'G6', 'C7'][i]), length: 0.14, volume: 0.09, type: 'triangle' });
  },
  lose: run(['G4', 'E4', 'D4', 'C4'], 0.2, { length: 0.22, volume: 0.22, type: 'triangle', last: { length: 0.7 } })
};

export function play(name, { wait = 0, count } = {}) {
  if (context?.state !== 'running' || levels.effects === 0) return;
  const start = context.currentTime + 0.01 + wait;
  EFFECTS[name]({
    tone: ({ after = 0, last, ...options }) => tone(context, effectsBus, { at: start + after, ...options }),
    noise: ({ after = 0, ...options }) => noise(context, effectsBus, { at: start + after, ...options })
  }, count);
}

// Browsers only allow sound after a tap or a key press. Returns a stop function.
export function startSound() {
  if (!Context || !Offline) return () => {};
  const wake = () => {
    if (!context) {
      context = newContext();
      musicBus = context.createGain();
      effectsBus = context.createGain();
      musicBus.gain.value = 0;
      effectsBus.gain.value = strength(levels.effects);
      musicBus.connect(context.destination);
      effectsBus.connect(context.destination);
      applyLevels();
      playSong();
    }
    if (context.state !== 'running') context.resume().catch(() => {});
  };
  // A light tap for every button, except the one held down to talk.
  const click = (e) => {
    const button = e.target.closest?.('button');
    if (button && !button.disabled && !button.matches('.hold, .is-voice')) play('tap');
  };
  const events = ['pointerup', 'keydown', 'click'];
  events.forEach((event) => window.addEventListener(event, wake, true));
  window.addEventListener('click', click, true);
  document.addEventListener('visibilitychange', playSong);
  return () => {
    events.forEach((event) => window.removeEventListener(event, wake, true));
    window.removeEventListener('click', click, true);
    document.removeEventListener('visibilitychange', playSong);
  };
}
