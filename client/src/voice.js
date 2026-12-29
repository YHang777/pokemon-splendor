// Voice chat. Sound goes straight between the players' browsers when their
// networks allow it, and through the game server (relay.js) whenever they don't.
import { capture, grow, loudness, shrink, speaker } from './relay';

const MODE_KEY = 'pokemon-splendor-voice';
const MIC_KEY = 'pokemon-splendor-mic';
export const MODES = [['push', 'Hold to talk'], ['auto', 'Auto detect'], ['open', 'Always on']];

const TICK = 50; // milliseconds between looks at the sound level
const HANG = 600; // keep sending this long after speech stops, so words aren't cut
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function savedMode() {
  try {
    const mode = localStorage.getItem(MODE_KEY);
    if (MODES.some(([name]) => name === mode)) return mode;
  } catch { /* storage can be blocked */ }
  return 'auto';
}

const savedMic = () => { try { return localStorage.getItem(MIC_KEY) || ''; } catch { return ''; } };

const micProblem = (error) => ({
  NotAllowedError: 'Your browser blocked the microphone. Allow it in the address bar, then try again.',
  NotFoundError: 'No microphone was found.',
  NotReadableError: 'Another app is using your microphone.'
}[error.name] || 'The microphone could not start.');

// `send(event, data)` talks to the server. `onChange(state)` runs when anything
// worth showing changes; the sound level is read with level() instead.
export function createVoice({ send, onChange }) {
  let state = { on: false, joining: false, mode: savedMode(), muted: false, holding: false, sending: false, unheard: false, talking: {}, problems: {}, routes: {}, mics: [], micId: '', error: '' };
  let me = null;
  let room = null;
  let iceServers = [];
  let sound = null; // AudioContext
  let mic = null; // { stream, track, meter }
  let timer = null;
  let attempt = 0;
  let level = 0;
  let quiet = 0.004; // background noise, learned while nobody talks
  let lastLoud = 0;
  let lastSound = 0; // when the microphone last gave anything at all
  let clock = { time: 0, at: 0 }; // to notice when the browser's sound gets stuck
  let restarts = 0;
  let previous = null; // the chunk before you started talking, so words aren't cut
  const links = new Map(); // player id -> connection

  const change = (next) => {
    if (Object.keys(next).every((key) => state[key] === next[key])) return;
    state = { ...state, ...next };
    onChange(state);
  };

  // `aloud` also plays it. Voices are played like the music is, because Chrome
  // sends call audio to the speaker that belongs to the microphone, which may be
  // a socket nobody is listening to.
  function meterFor(stream, aloud) {
    const source = sound.createMediaStreamSource(stream);
    const analyser = sound.createAnalyser();
    analyser.fftSize = 4096; // longer than the time between looks, so no sound slips past
    source.connect(analyser);
    if (aloud) source.connect(sound.destination);
    const samples = new Float32Array(analyser.fftSize);
    return {
      read() {
        analyser.getFloatTimeDomainData(samples);
        return Math.sqrt(samples.reduce((total, v) => total + v * v, 0) / samples.length);
      },
      stop: () => source.disconnect()
    };
  }

  // --- Connections ---------------------------------------------------------

  function unlink(id) {
    const link = links.get(id);
    if (!link) return;
    links.delete(id);
    clearTimeout(link.retry);
    link.pc.onconnectionstatechange = null;
    link.pc.close();
    link.meter?.stop();
    link.audio.srcObject = null;
    link.audio.remove();
    const { [id]: gone, ...problems } = state.problems;
    change({ problems });
  }

  function link(id, tries = 0) {
    unlink(id);
    const pc = new RTCPeerConnection({ iceServers });
    const audio = document.createElement('audio');
    audio.autoplay = true;
    audio.playsInline = true;
    audio.muted = true; // it only keeps the sound flowing; meterFor plays it
    audio.hidden = true;
    document.body.appendChild(audio);
    const made = { pc, audio, tries, meter: null, heard: 0, retry: null, speaker: speaker(sound) };
    links.set(id, made);
    pc.addTrack(mic.track, mic.outgoing);
    pc.ontrack = ({ track }) => {
      const stream = new MediaStream([track]);
      audio.srcObject = stream;
      audio.play().catch(() => {});
      made.meter?.stop();
      made.meter = meterFor(stream, true);
    };
    pc.onconnectionstatechange = () => {
      if (links.get(id) !== made) return;
      if (pc.connectionState === 'connected') {
        made.tries = 0;
        const { [id]: fixed, ...problems } = state.problems;
        change({ problems });
      }
      if (pc.connectionState === 'failed') {
        // The game server carries the sound instead, if this browser can do that.
        if (!mic?.stopCapture) change({ problems: { ...state.problems, [id]: true } });
        // Only one side calls again, or the two calls would collide.
        if (me < id && made.tries < 3) made.retry = setTimeout(() => call(id, made.tries + 1), 1500);
      }
    };
    return made;
  }

  // Sends one complete message, once the browser knows how it can be reached.
  async function describe(id, made, description) {
    const { pc } = made;
    await pc.setLocalDescription(description);
    if (pc.iceGatheringState !== 'complete') {
      await Promise.race([wait(2000), new Promise((resolve) => {
        pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') resolve(); });
      })]);
    }
    if (links.get(id) === made) send('signal', { to: id, type: pc.localDescription.type, sdp: pc.localDescription.sdp });
  }

  async function call(id, tries) {
    const made = link(id, tries);
    try { await describe(id, made, await made.pc.createOffer()); } catch (error) { console.error(error); }
  }

  async function signal({ from, type, sdp }) {
    if (!state.on) return;
    try {
      if (type === 'offer') {
        const made = link(from);
        await made.pc.setRemoteDescription({ type, sdp });
        await describe(from, made, await made.pc.createAnswer());
      } else {
        const made = links.get(from);
        if (made?.pc.signalingState === 'have-local-offer') await made.pc.setRemoteDescription({ type, sdp });
      }
    } catch (error) { console.error(error); }
  }

  // Sends your voice through the server to everyone without a direct connection.
  function relay(samples) {
    const to = [...links].filter(([, { pc }]) => pc.connectionState !== 'connected').map(([id]) => id);
    if (!state.sending || to.length === 0) { previous = samples; return; }
    if (previous) send('sound', { to, data: shrink(previous) });
    previous = null;
    send('sound', { to, data: shrink(samples) });
  }

  function receive({ from, data }) {
    const other = links.get(from);
    if (!state.on || !other || !(data instanceof ArrayBuffer)) return;
    const bytes = new Uint8Array(data);
    if (loudness(grow(bytes)) > 0.008) other.heard = Date.now();
    other.speaker.play(bytes);
  }

  // Connect to everyone in voice, and drop anyone who has gone.
  function sync(nextRoom) {
    room = nextRoom;
    if (!state.on) return;
    const others = (room?.players || []).filter((p) => p.voice && p.id !== me).map((p) => p.id);
    [...links.keys()].filter((id) => !others.includes(id)).forEach(unlink);
    // Both sides see each other arrive, so the lower id makes the call.
    // The other side gets ready too, to hear them through the server meanwhile.
    if (room?.players.some((p) => p.id === me && p.voice)) {
      others.filter((id) => !links.has(id)).forEach((id) => { if (me < id) call(id, 0); else link(id); });
    }
  }

  // --- Your microphone -----------------------------------------------------

  function look() {
    const now = Date.now();
    if (sound.currentTime !== clock.time) clock = { time: sound.currentTime, at: now };
    else if (now - clock.at > 2500 && restarts < 3) { restarts += 1; restart(); return; }
    // Phones can pause sound when the microphone starts or a call comes in.
    if (sound.state !== 'running') sound.resume().catch(() => {});
    level = mic.meter.read();
    if (level > 0.0002) lastSound = now;
    // Background noise is the quietest there has been: it drops at once and
    // rises slowly, so a soft voice isn't mistaken for noise.
    quiet = level < quiet ? Math.max(0.0008, level) : Math.min(0.03, quiet * 1.004);
    const loud = level > Math.max(0.0035, quiet * 2.5);
    if (loud) lastLoud = now;
    const talk = now - lastLoud < HANG;
    const wanted = { push: state.holding, auto: talk, open: true }[state.mode];
    const sending = !!wanted && !(state.muted && state.mode !== 'push');
    mic.track.enabled = sending;

    const talking = {};
    if (sending && (talk || state.mode === 'push')) talking[me] = true;
    links.forEach((other, id) => {
      if (other.meter?.read() > 0.004) other.heard = now;
      if (now - other.heard < 350) talking[id] = true;
    });
    const same = Object.keys(talking).length === Object.keys(state.talking).length
      && Object.keys(talking).every((id) => state.talking[id]);
    const unheard = lastSound === 0 && now - mic.since > 5000;
    // How each voice travels: straight to them, or through the server.
    const routes = {};
    links.forEach(({ pc }, id) => { routes[id] = pc.connectionState === 'connected' ? 'direct' : 'server'; });
    const sameRoutes = Object.keys({ ...routes, ...state.routes }).every((id) => routes[id] === state.routes[id]);
    change({ sending, unheard, routes: sameRoutes ? state.routes : routes, talking: same ? state.talking : talking });
  }

  const tell = () => send('voice', { on: state.on, muted: state.muted && state.mode !== 'push' });

  async function listMics() {
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const mics = all.filter((d) => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'communications')
        .map((d, i) => ({ id: d.deviceId, name: d.label || `Microphone ${i + 1}` }));
      if (mic) change({ mics, micId: mic.stream.getAudioTracks()[0].getSettings().deviceId || '' });
    } catch { /* the list is only a help */ }
  }

  // Starts again with fresh sound, after a change of microphone or a stuck one.
  function restart() {
    leave();
    sound?.close().catch(() => {});
    sound = null;
    join();
  }

  async function join() {
    if (state.on || state.joining) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
      change({ error: 'Voice chat needs the secure https:// address of the game, in an up-to-date browser.' });
      return;
    }
    attempt += 1;
    const mine = attempt;
    change({ joining: true, error: '' });
    // Created during the click, because phones only allow sound after a tap.
    sound = sound || new (window.AudioContext || window.webkitAudioContext)();
    sound.resume();
    let stream;
    try {
      const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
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
    if (mine !== attempt) { stream.getTracks().forEach((track) => track.stop()); return; } // left meanwhile
    // One copy is always listened to here; the other is switched on to be sent.
    const track = stream.getAudioTracks()[0].clone();
    track.enabled = false;
    mic = { stream, track, outgoing: new MediaStream([track]), meter: meterFor(stream), since: Date.now() };
    listMics();
    stream.getAudioTracks()[0].onended = () => { leave(); change({ error: 'The microphone was disconnected.' }); };
    sound.resume().catch(() => {});
    lastSound = 0;
    clock = { time: -1, at: Date.now() };
    previous = null;
    const current = mic;
    capture(sound, stream, relay).then((stop) => {
      if (mic === current) mic.stopCapture = stop; else stop();
    }).catch((error) => console.warn('No voice through the server:', error));
    timer = setInterval(look, TICK);
    change({ on: true, joining: false });
    tell();
  }

  function leave(quietly) {
    attempt += 1;
    clearInterval(timer);
    [...links.keys()].forEach(unlink);
    if (mic) {
      mic.stream.getAudioTracks()[0].onended = null;
      mic.track.stop();
      mic.stream.getTracks().forEach((track) => track.stop());
      mic.meter.stop();
      mic.stopCapture?.();
      mic = null;
    }
    level = 0;
    const was = state.on;
    change({ on: false, joining: false, holding: false, sending: false, unheard: false, talking: {}, problems: {}, routes: {} });
    if (was && !quietly) tell();
  }

  navigator.mediaDevices?.addEventListener?.('devicechange', () => { if (mic) listMics(); });

  return {
    get state() { return state; },
    level: () => Math.min(1, level * 9),
    join,
    leave,
    sync,
    signal,
    receive,
    // A new or renewed connection to the server.
    welcome(session) {
      me = session.id;
      iceServers = session.iceServers || [];
      [...links.keys()].forEach(unlink);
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
    setMuted(muted) { change({ muted }); if (state.on) tell(); },
    hold(holding) { if (state.on && state.mode === 'push') change({ holding }); }
  };
}
