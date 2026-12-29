// Voice chat. Everyone's voice goes through the game server, so it works
// wherever the game itself does, whatever network each player is on.
import { capture, knowsOpus, loudness, packer, speaker } from './relay';
import { newContext, output } from './sound';

const MODE_KEY = 'pokemon-splendor-voice';
const MIC_KEY = 'pokemon-splendor-mic';
const PHONES_KEY = 'pokemon-splendor-headphones';
export const MODES = [['push', 'Hold to talk'], ['auto', 'Auto detect'], ['open', 'Always on']];

const TICK = 50; // milliseconds between looks at the sound level
const HANG = 800; // keep sending this long after speech stops, so words aren't cut

function savedMode() {
  try {
    const mode = localStorage.getItem(MODE_KEY);
    if (MODES.some(([name]) => name === mode)) return mode;
  } catch { /* storage can be blocked */ }
  return 'auto';
}

const savedMic = () => { try { return localStorage.getItem(MIC_KEY) || ''; } catch { return ''; } };

// Phones and tablets. Removing echo switches them to telephone sound, which can
// even leave headphones silent, so it is never asked of them.
const isPhone = () => /Android|iPhone|iPad|Mobile/.test(navigator.userAgent) || !!window.matchMedia?.('(pointer: coarse)').matches;

const savedPhones = () => { try { return localStorage.getItem(PHONES_KEY) === 'yes'; } catch { return false; } };

const micProblem = (error) => ({
  NotAllowedError: 'Your browser blocked the microphone. Allow it in the address bar, then try again.',
  NotFoundError: 'No microphone was found.',
  NotReadableError: 'Another app is using your microphone.'
}[error.name] || 'The microphone could not start.');

// `send(event, data)` talks to the server. `onChange(state)` runs when anything
// worth showing changes; the sound level is read with level() instead.
export function createVoice({ send, onChange }) {
  let state = { on: false, joining: false, mode: savedMode(), muted: false, holding: false, sending: false, unheard: false, talking: {}, mics: [], micId: '', blocked: false, test: '', headphones: savedPhones(), error: '' };
  let me = null;
  let sound = null; // AudioContext, for the microphone only
  let mic = null; // { stream, meter, capture, ready }
  let timer = null;
  let attempt = 0;
  let level = 0; // of the microphone itself
  let voice = 0; // of the cleaned voice, for the meter
  let guesses = false; // whether the noise remover tells speech from noise
  let leak = 0.012; // how loud the others get into the microphone from a speaker
  let othersSince = 0; // when the others started talking
  let quiet = 0.004; // background noise, learned while nobody talks
  let lastLoud = 0;
  let lastSound = 0; // when the microphone last gave anything at all
  let clock = { time: 0, at: 0 }; // to notice when the browser's sound gets stuck
  let looked = 0; // when look() last ran
  let restarts = 0;
  let awake = 0; // when this page could last play sound
  let previous = []; // the pieces before you started talking, so words aren't cut
  let opus = false; // whether this browser knows the clearer format
  let everyoneKnowsOpus = false;
  const pack = packer((data) => send(testing?.recording ? 'sound-test' : 'sound', data));
  let testing = null; // while you hear yourself: { recording, back, stop, timer }
  const others = new Map(); // player id -> { speaker, heard }

  const change = (next) => {
    if (Object.keys(next).every((key) => state[key] === next[key])) return;
    state = { ...state, ...next };
    onChange(state);
  };

  function meterFor(stream) {
    const source = sound.createMediaStreamSource(stream);
    const analyser = sound.createAnalyser();
    analyser.fftSize = 4096; // longer than the time between looks, so no sound slips past
    source.connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    return {
      read() {
        analyser.getFloatTimeDomainData(samples);
        return Math.sqrt(samples.reduce((total, v) => total + v * v, 0) / samples.length);
      },
      stop: () => source.disconnect()
    };
  }

  // --- Voices --------------------------------------------------------------

  function talk(samples, speech) {
    guesses = speech !== null;
    if (speech > 0.6) lastLoud = Date.now();
    voice = loudness(samples);
    // During a test the others hear nothing. Its first seconds go to the server
    // and back, to check that way too.
    if (testing) { if (testing.recording) pack.add(samples, opus); return; }
    if (!state.sending || others.size === 0) {
      if (previous.length === 0) pack.flush(); // the end of what you were saying
      previous = [...previous, samples].slice(-3);
      return;
    }
    [...previous, samples].forEach((piece) => pack.add(piece, opus && everyoneKnowsOpus));
    previous = [];
  }

  function receive({ from, data }) {
    if (state.on && data instanceof ArrayBuffer) others.get(from)?.speaker.play(data);
  }

  // The voice test: you hear yourself live, cleaned up as the others hear you,
  // until you stop it.
  async function test() {
    if (testing) { stopTest(); return; }
    if (!state.on) return;
    const mine = { recording: true, back: 0, howl: 0 };
    testing = mine;
    change({ test: 'live' });
    const current = mic;
    await current.ready;
    if (testing !== mine || !current.capture) return;
    pack.flush();
    mine.stop = current.capture.hear(output() || sound);
    mine.timer = setTimeout(() => {
      mine.recording = false;
      mine.timer = setTimeout(() => { if (mine.back < 10) change({ test: 'lost' }); }, 1500);
    }, 3000);
  }
  function stopTest(result = '') {
    if (!testing) return;
    clearTimeout(testing.timer);
    testing.stop?.();
    testing = null;
    previous = [];
    change({ test: result });
  }
  function testReturned(data) { if (testing && data instanceof ArrayBuffer) testing.back += 1; }

  function forget(id) { others.get(id)?.speaker.close(); others.delete(id); }

  // Get ready for everyone in voice, and drop anyone who has gone.
  function sync(room) {
    const people = state.on ? (room?.players || []).filter((p) => p.voice && p.id !== me) : [];
    const ids = people.map((p) => p.id);
    everyoneKnowsOpus = people.every((p) => p.opus);
    [...others.keys()].filter((id) => !ids.includes(id)).forEach(forget);
    // Played where the music plays: the page's own sound, which people do hear.
    ids.filter((id) => !others.has(id)).forEach((id) => {
      const other = { heard: 0 };
      other.speaker = speaker(output() || sound, { onHeard: (loud) => { if (loud > 0.006) other.heard = Date.now(); } });
      others.set(id, other);
    });
  }

  // --- Your microphone -----------------------------------------------------

  // On a phone's speaker, the others' voices get into the microphone and would go
  // back to them. So while they talk, only a voice clearly louder than that is
  // sent: yours, close to the phone.
  function echoes(now) {
    if (!isPhone() || state.headphones || state.mode === 'push') return false;
    const talking = [...others.values()].some((other) => now - other.heard < 500);
    if (!talking) { othersSince = 0; leak = Math.max(0.012, leak * 0.9995); return false; }
    othersSince = othersSince || now;
    if (state.sending && level > leak * 2.5) return false;
    // What is heard first is only them, as people don't start at the same moment.
    const learning = now - othersSince < 400;
    if (learning) leak = Math.max(leak, Math.min(0.2, level));
    else if (level > leak && level <= leak * 2.5) leak += (level - leak) * 0.05;
    return learning || level <= leak * 2.5;
  }

  function look() {
    const now = Date.now();
    // Only a real standstill counts, not a device that is busy for a moment.
    if (sound.currentTime !== clock.time || now - looked > 500) clock = { time: sound.currentTime, at: now };
    looked = now;
    if (now - clock.at > 6000 && restarts < 3) { restarts += 1; restart(); return; }
    // Phones can pause sound when the microphone starts or a call comes in.
    if (sound.state !== 'running') sound.resume().catch(() => {});
    // Voices play through the page's own sound, which must be awake as well.
    const where = output();
    if (where && where.state !== 'running') where.resume().catch(() => {});
    if (!where || where.state === 'running') awake = now;
    level = mic.meter.read();
    if (level > 0.0002) lastSound = now;
    // Background noise is the quietest there has been: it drops at once and
    // rises slowly, so a soft voice isn't mistaken for noise.
    quiet = level < quiet ? Math.max(0.0008, level) : Math.min(0.03, quiet * 1.004);
    const loud = level > Math.max(0.0035, quiet * 2.5);
    if (loud && !guesses) lastLoud = now;
    const speaking = now - lastLoud < HANG;
    const wanted = { push: state.holding, auto: speaking, open: true }[state.mode] && !echoes(now);
    const sending = !!wanted && !testing && !(state.muted && state.mode !== 'push');
    // A speaker feeding the microphone howls: stop before it hurts.
    if (testing) {
      testing.howl = level > 0.35 ? testing.howl + 1 : 0;
      if (testing.howl > 20) stopTest('howl');
    }

    const talking = {};
    if (sending && (speaking || state.mode === 'push')) talking[me] = true;
    others.forEach((other, id) => { if (now - other.heard < 350) talking[id] = true; });
    const same = Object.keys(talking).length === Object.keys(state.talking).length
      && Object.keys(talking).every((id) => state.talking[id]);
    const unheard = lastSound === 0 && now - mic.since > 5000;
    change({ sending, unheard, blocked: now - awake > 1500, talking: same ? state.talking : talking });
  }

  const tell = () => send('voice', { on: state.on, muted: state.muted && state.mode !== 'push', opus });

  async function listMics() {
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const mics = all.filter((d) => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'communications')
        .map((d, i) => ({ id: d.deviceId, name: d.label || `Microphone ${i + 1}` }));
      if (mic) change({ mics, micId: mic.stream.getAudioTracks()[0].getSettings().deviceId || '' });
    } catch { /* the list is only a help */ }
  }

  // Starts again with fresh sound, after a change of microphone or a stuck one.
  async function restart() {
    const wasTesting = !!testing;
    leave();
    sound?.close().catch(() => {});
    sound = null;
    await join();
    if (wasTesting && state.on && !testing) test();
  }

  async function join() {
    if (state.on || state.joining) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) {
      change({ error: 'Voice chat needs the secure https:// address of the game, in an up-to-date browser.' });
      return;
    }
    attempt += 1;
    const mine = attempt;
    change({ joining: true, error: '' });
    // Created during the click, because phones only allow sound after a tap.
    sound = sound || newContext(isPhone() ? { latencyHint: 'balanced' } : {});
    sound.resume();
    let stream;
    try {
      // Our own clean-up does the rest better, but only the browser can remove
      // the echo of a computer's speakers.
      const audio = { echoCancellation: !state.headphones && !isPhone(), noiseSuppression: false, autoGainControl: false, channelCount: 1 };
      const wanted = savedMic();
      const open = (more) => navigator.mediaDevices.getUserMedia({ audio: { ...audio, ...more } });
      // The chosen microphone may be unplugged today.
      stream = await (wanted ? open({ deviceId: { exact: wanted } }).catch((error) => {
        if (error.name === 'NotAllowedError') throw error;
        return open();
      }) : open());
    } catch (error) {
      if (mine === attempt) change({ joining: false, error: micProblem(error) });
      return;
    }
    opus = await knowsOpus();
    if (mine !== attempt) { stream.getTracks().forEach((track) => track.stop()); return; } // left meanwhile
    let meter;
    try { meter = meterFor(stream); } catch {
      // Some browsers want sound at the microphone's own speed.
      sound.close().catch(() => {});
      sound = new (window.AudioContext || window.webkitAudioContext)();
      meter = meterFor(stream);
    }
    mic = { stream, meter, since: Date.now() };
    listMics();
    stream.getAudioTracks()[0].onended = () => { leave(); change({ error: 'The microphone was disconnected.' }); };
    sound.resume().catch(() => {});
    lastSound = 0;
    awake = Date.now();
    clock = { time: -1, at: Date.now() };
    previous = [];
    const current = mic;
    current.ready = capture(sound, stream, talk).then((started) => {
      if (mic === current) mic.capture = started; else started.stop();
    }).catch((error) => {
      console.error(error);
      if (mic === current) { leave(); change({ error: 'Your browser could not send your voice. Updating it may help.' }); }
    });
    timer = setInterval(look, TICK);
    change({ on: true, joining: false });
    tell();
  }

  function leave(quietly) {
    attempt += 1;
    clearInterval(timer);
    [...others.keys()].forEach(forget);
    pack.close();
    stopTest();
    if (mic) {
      mic.stream.getAudioTracks()[0].onended = null;
      mic.stream.getTracks().forEach((track) => track.stop());
      mic.meter.stop();
      mic.capture?.stop();
      mic = null;
    }
    level = 0;
    voice = 0;
    const was = state.on;
    change({ on: false, joining: false, holding: false, sending: false, unheard: false, blocked: false, test: '', talking: {} });
    if (was && !quietly) tell();
  }

  navigator.mediaDevices?.addEventListener?.('devicechange', () => { if (mic) listMics(); });

  return {
    get state() { return state; },
    level: () => Math.min(1, voice * 7),
    join,
    leave,
    sync,
    receive,
    test,
    testReturned,
    // A new or renewed connection to the server.
    welcome(session) {
      me = session.id;
      [...others.keys()].forEach(forget);
      if (!state.on) return;
      if (session.room) tell(); else leave(true);
    },
    setMode(mode) {
      try { localStorage.setItem(MODE_KEY, mode); } catch { /* storage can be blocked */ }
      change({ mode, holding: false });
      if (state.on) tell();
    },
    setMic(id) {
      try { localStorage.setItem(MIC_KEY, id); } catch { /* storage can be blocked */ }
      restarts = 0;
      if (state.on) restart();
    },
    setHeadphones(headphones) {
      try { localStorage.setItem(PHONES_KEY, headphones ? 'yes' : 'no'); } catch { /* storage can be blocked */ }
      restarts = 0;
      change({ headphones });
      if (state.on) restart();
    },
    setMuted(muted) { change({ muted }); if (state.on) tell(); },
    hold(holding) { if (state.on && state.mode === 'push') change({ holding }); }
  };
}
