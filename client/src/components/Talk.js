import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Avatar } from './Avatar';
import SoundMenu from './SoundMenu';
import { play } from '../sound';
import { MODES, createVoice } from '../voice';

const TalkContext = createContext(null);
const useTalk = () => useContext(TalkContext);
const QUICK = ['👍', '😂', '😮', '😭', '🔥', 'Nice catch!', 'Hurry up!', 'GG!'];

const Icon = ({ name }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    {name === 'chat' && <path d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm3 5.500v2h2v-2Zm4 0v2h2v-2Zm4 0v2h2v-2Z" />}
    {name === 'send' && <path d="M3 3.500 22 12 3 20.500 5.500 13 14 12 5.500 11Z" />}
    {name === 'close' && <path d="m6 4 6 6 6-6 2 2-6 6 6 6-2 2-6-6-6 6-2-2 6-6-6-6Z" />}
    {(name === 'mic' || name === 'off') && <path d="M12 2a3.500 3.500 0 0 1 3.500 3.500v6a3.500 3.500 0 0 1-7 0v-6A3.500 3.500 0 0 1 12 2Zm-7 9h2a5 5 0 0 0 10 0h2a7 7 0 0 1-6 6.900V22h-2v-4.100A7 7 0 0 1 5 11Z" />}
    {name === 'off' && <path d="m3 4.500 1.500-1.500L21 19.500 19.500 21Z" stroke="#fff" strokeWidth="1.500" />}
  </svg>
);

// Holds the chat and the voice connection, for every screen in a room.
// `listen(socket)` must be called on a new socket, before it connects.
export function useTalkState(socketRef, room, myId) {
  const [messages, setMessages] = useState([]);
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [peek, setPeek] = useState(null);
  const openRef = useRef(false);
  const voiceRef = useRef(null);
  const [voice, setVoice] = useState(null);
  if (!voiceRef.current) {
    voiceRef.current = createVoice({ send: (event, data) => socketRef.current?.emit(event, data), onChange: setVoice });
  }

  const listen = useCallback((socket) => {
    const engine = voiceRef.current;
    let me = null;
    socket.on('session', (session) => {
      me = session.id;
      engine.welcome(session);
      if (!session.room) { setMessages([]); setUnread(0); }
    });
    // Straight from the socket: every change matters, and React may skip some.
    socket.on('room-updated', engine.sync);
    socket.on('sound', engine.receive);
    socket.on('sound-test', engine.testReturned);
    socket.on('chat-history', (all) => setMessages(all));
    socket.on('chat-message', (message) => {
      setMessages((prev) => [...prev, message].slice(-100));
      play(!message.from ? 'note' : message.from === me ? 'sent' : 'message');
      if (message.from === me || openRef.current) return;
      if (message.from) setUnread((n) => n + 1);
      setPeek(message);
    });
  }, []);

  useEffect(() => { openRef.current = open; if (open) { setUnread(0); setPeek(null); } }, [open]);
  useEffect(() => {
    if (!peek) return undefined;
    const timer = setTimeout(() => setPeek(null), 4500);
    return () => clearTimeout(timer);
  }, [peek]);

  const reset = useCallback(() => {
    voiceRef.current.leave();
    setMessages([]);
    setUnread(0);
    setPeek(null);
    setOpen(false);
  }, []);
  useEffect(() => () => voiceRef.current.leave(true), []);

  // Hold V to talk, unless you are typing.
  useEffect(() => {
    const typing = (e) => /^(INPUT|TEXTAREA)$/.test(e.target.tagName);
    const isKey = (e) => e.code === 'KeyV' && !e.ctrlKey && !e.metaKey && !e.altKey;
    const down = (e) => { if (isKey(e) && !typing(e) && !e.repeat) voiceRef.current.hold(true); };
    const up = (e) => { if (e.code === 'KeyV') voiceRef.current.hold(false); };
    const stop = () => voiceRef.current.hold(false);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', stop);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', stop);
    };
  }, []);

  const say = useCallback((text) => socketRef.current?.emit('chat', text), [socketRef]);
  const value = useMemo(() => ({
    messages, open, setOpen, unread, peek, say, room, myId, voice: voice || voiceRef.current.state, engine: voiceRef.current
  }), [messages, open, unread, peek, say, room, myId, voice]);
  return { value, listen, reset };
}

export const TalkProvider = TalkContext.Provider;

// Shown beside the name of anyone in voice chat; it pulses while they talk.
export function VoiceMark({ id }) {
  const talk = useTalk();
  const player = talk?.room?.players.find((p) => p.id === id);
  if (!player?.voice) return null;
  const { voice } = talk;
  const talking = !!voice.talking[id];
  const label = player.muted ? 'Muted' : talking ? 'Talking' : 'In voice chat';
  return (
    <span className={`voice-mark ${talking ? 'is-talking' : ''} ${player.muted ? 'is-muted' : ''}`} role="img" aria-label={label} title={label}>
      <Icon name={player.muted ? 'off' : 'mic'} />
    </span>
  );
}

const holdProps = (engine) => ({
  onPointerDown: (e) => { e.currentTarget.setPointerCapture?.(e.pointerId); engine.hold(true); },
  onPointerUp: () => engine.hold(false),
  onPointerCancel: () => engine.hold(false),
  onLostPointerCapture: () => engine.hold(false),
  onContextMenu: (e) => e.preventDefault(),
  onKeyDown: (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); engine.hold(true); } },
  onKeyUp: () => engine.hold(false)
});

// The chat and microphone buttons, for any screen.
export function TalkButtons() {
  const { open, setOpen, unread, voice, engine } = useTalk();
  const push = voice.mode === 'push';
  const live = voice.sending && (push || Object.keys(voice.talking).length > 0);
  return (
    <div className="talk-buttons">
      <SoundMenu />
      <button type="button" className="round-btn" onClick={() => setOpen(!open)} aria-expanded={open}
        aria-label={unread ? `Chat, ${unread} new` : 'Chat'}>
        <Icon name="chat" />
        {unread > 0 && <em key={unread}>{unread > 9 ? '9+' : unread}</em>}
      </button>
      {!voice.on && (
        <button type="button" className="round-btn" onClick={() => { setOpen(true); engine.join(); }} disabled={voice.joining}
          aria-label="Join voice chat" title="Join voice chat"><Icon name="mic" /></button>
      )}
      {voice.on && push && (
        <button type="button" className={`round-btn is-voice ${voice.holding ? 'is-live' : ''}`} {...holdProps(engine)}
          aria-label="Hold to talk" title="Hold to talk (or hold V)"><Icon name="mic" /></button>
      )}
      {voice.on && !push && (
        <button type="button" className={`round-btn is-voice ${live ? 'is-live' : ''} ${voice.muted ? 'is-muted' : ''}`}
          onClick={() => engine.setMuted(!voice.muted)} aria-pressed={voice.muted}
          aria-label={voice.muted ? 'Unmute' : 'Mute'} title={voice.muted ? 'Unmute' : 'Mute'}><Icon name={voice.muted ? 'off' : 'mic'} /></button>
      )}
    </div>
  );
}

function Meter({ engine, active }) {
  const bar = useRef(null);
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      if (bar.current) bar.current.style.transform = `scaleX(${engine.level()})`;
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [engine]);
  return <div className={`meter ${active ? 'is-live' : ''}`} aria-hidden="true"><span ref={bar} /></div>;
}

const TEST_SAYS = {
  '': 'Hear yourself as the others hear you.',
  live: 'You’re hearing yourself live. The others can’t hear you now.',
  lost: 'You’re live here, but your voice isn’t reaching the server. Check your connection.',
  howl: 'Stopped: your speaker was feeding your microphone. Use headphones for this test.'
};

function VoicePanel() {
  const { room, voice, engine, myId } = useTalk();
  const inVoice = room.players.filter((p) => p.voice);
  const live = voice.test === 'live' || voice.test === 'lost';
  return (
    <section className={`voice ${voice.on ? 'is-on' : ''}`} aria-label="Voice chat">
      <header>
        <strong>Voice chat</strong>
        {voice.on
          ? <button type="button" className="btn btn-small btn-leave" onClick={() => engine.leave()}>Hang up</button>
          : <button type="button" className="btn btn-small" onClick={engine.join} disabled={voice.joining}>{voice.joining ? 'Allow microphone…' : 'Join'}</button>}
      </header>
      {inVoice.length > 0 && (
        <ul className="voice-people">
          {inVoice.map((p) => (
            <li key={p.id} className={voice.talking[p.id] ? 'is-talking' : ''}>
              <Avatar player={p} /><span>{p.id === myId ? 'You' : p.name}</span>
              {p.muted && <Icon name="off" />}
            </li>
          ))}
        </ul>
      )}
      {voice.on && (
        <>
          <div className="segments" role="group" aria-label="When to send your voice">
            {MODES.map(([mode, label]) => (
              <button key={mode} type="button" className={voice.mode === mode ? 'is-on' : ''} aria-pressed={voice.mode === mode}
                onClick={() => engine.setMode(mode)}>{label}</button>
            ))}
          </div>
          <div className="voice-now">
            <Icon name="mic" />
            <Meter engine={engine} active={voice.sending || live} />
            {voice.mode === 'push'
              ? <button type="button" className={`btn btn-small hold ${voice.holding ? 'is-held' : ''}`} {...holdProps(engine)}>{voice.holding ? 'Talking…' : 'Hold to talk'}</button>
              : <button type="button" className="btn btn-quiet btn-small" onClick={() => engine.setMuted(!voice.muted)}>{voice.muted ? 'Unmute' : 'Mute'}</button>}
          </div>
          {voice.mics.length > 1 && (
            <select className="mic-choice" aria-label="Microphone" value={voice.micId} onChange={(e) => engine.setMic(e.target.value)}>
              {voice.mics.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          )}
          <label className="headphones">
            <input type="checkbox" checked={voice.headphones} onChange={(e) => engine.setHeadphones(e.target.checked)} />
            <span>I’m using headphones <small>(clearest sound)</small></span>
          </label>
          {voice.mode === 'push' && <p className="hint-keys">You can also hold the V key.</p>}
          {inVoice.length < 2 && <p>Nobody else has joined voice yet.</p>}
        </>
      )}
      {voice.on && (
        <div className="voice-test">
          <p role="status" className={['lost', 'howl'].includes(voice.test) ? 'voice-error' : ''}>{TEST_SAYS[voice.test]}</p>
          <button type="button" className={`btn btn-small ${live ? 'is-live' : 'btn-quiet'}`} aria-pressed={live} onClick={engine.test}>{live ? 'Pause' : 'Test voice'}</button>
        </div>
      )}
      {voice.on && voice.blocked && <p className="voice-error" role="alert">Your browser is holding back sound. Tap anywhere on the page to hear the others.</p>}
      {voice.on && voice.unheard && <p className="voice-error" role="alert">No sound is coming from this microphone. Check its mute button{voice.mics.length > 1 ? ', or choose another one above' : ''}.</p>}
      {voice.error && <p className="voice-error" role="alert">{voice.error}</p>}
    </section>
  );
}

function Messages() {
  const { messages, room, myId } = useTalk();
  const list = useRef(null);
  const first = useRef(messages.length ? messages[messages.length - 1].id : 0);
  useLayoutEffect(() => { list.current.scrollTop = list.current.scrollHeight; }, [messages]);
  return (
    <ol className="messages" ref={list} aria-live="polite" aria-label="Messages">
      {messages.length === 0 && <li className="note">Say hello!</li>}
      {messages.map((m, i) => {
        const fresh = m.id > first.current ? 'is-new' : '';
        if (!m.from) return <li key={m.id} className={`note ${fresh}`}>{m.text}</li>;
        const again = i > 0 && messages[i - 1].from === m.from;
        const player = room.players.find((p) => p.id === m.from) || { name: m.name };
        return (
          <li key={m.id} className={`message ${m.from === myId ? 'is-mine' : ''} ${again ? 'is-again' : ''} ${fresh}`}>
            {m.from !== myId && (again ? <span className="avatar-gap" /> : <Avatar player={player} />)}
            <div>
              {m.from !== myId && !again && <small>{m.name}</small>}
              <p className={/^\p{Extended_Pictographic}{1,3}$/u.test(m.text) ? 'is-emoji' : ''}>{m.text}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// One row of ready-made messages. Phones swipe it; a mouse gets arrows, and its
// wheel moves the row too.
function QuickRow({ say }) {
  const row = useRef(null);
  const [more, setMore] = useState({ left: false, right: false });
  const look = useCallback(() => {
    const { scrollLeft, scrollWidth, clientWidth } = row.current;
    const next = { left: scrollLeft > 4, right: scrollLeft < scrollWidth - clientWidth - 4 };
    setMore((prev) => (prev.left === next.left && prev.right === next.right ? prev : next));
  }, []);
  useEffect(() => {
    const node = row.current;
    look();
    const wheel = (e) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault(); // React's own wheel events can't stop the page moving
      node.scrollLeft += e.deltaY;
    };
    node.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('resize', look);
    return () => { node.removeEventListener('wheel', wheel); window.removeEventListener('resize', look); };
  }, [look]);
  const move = (way) => row.current.scrollBy({ left: way * 190, behavior: 'smooth' });
  return (
    <div className={`quick ${more.left ? 'has-left' : ''} ${more.right ? 'has-right' : ''}`}>
      {more.left && <button type="button" className="quick-arrow is-left" onClick={() => move(-1)} aria-label="Earlier shortcuts">‹</button>}
      <div className="quick-row" ref={row} onScroll={look}>
        {QUICK.map((quick) => <button key={quick} type="button" onClick={() => say(quick)}>{quick}</button>)}
      </div>
      {more.right && <button type="button" className="quick-arrow is-right" onClick={() => move(1)} aria-label="More shortcuts">›</button>}
    </div>
  );
}

export function TalkPanel() {
  const { open, setOpen, peek, say, room } = useTalk();
  const [text, setText] = useState('');
  const panel = useRef(null);
  const input = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    if (window.matchMedia?.('(hover: hover)').matches) input.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    // Stay above a phone's on-screen keyboard.
    const view = window.visualViewport;
    const fit = () => {
      if (!panel.current || !view) return;
      panel.current.style.setProperty('--keyboard', `${Math.max(0, window.innerHeight - view.height - view.offsetTop)}px`);
      panel.current.style.setProperty('--view', `${view.height}px`);
    };
    fit();
    view?.addEventListener('resize', fit);
    view?.addEventListener('scroll', fit);
    return () => {
      window.removeEventListener('keydown', onKey);
      view?.removeEventListener('resize', fit);
      view?.removeEventListener('scroll', fit);
    };
  }, [open, setOpen]);

  const submit = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    say(text);
    setText('');
    input.current.focus();
  };

  if (!open) {
    return peek && (
      <button type="button" className={`peek ${peek.from ? '' : 'is-note'}`} key={peek.id} onClick={() => setOpen(true)} role="status">
        {peek.from && <Avatar player={room.players.find((p) => p.id === peek.from) || peek} />}
        <span>{peek.from && <strong>{peek.name}</strong>} {peek.text}</span>
      </button>
    );
  }
  return (
    <section className="talk" ref={panel} role="dialog" aria-label="Chat">
      <header>
        <h2>Chat</h2>
        <button type="button" className="round-btn" onClick={() => setOpen(false)} aria-label="Close chat"><Icon name="close" /></button>
      </header>
      <VoicePanel />
      <Messages />
      <QuickRow say={say} />
      <form onSubmit={submit}>
        <input ref={input} value={text} onChange={(e) => setText(e.target.value)} maxLength={200} placeholder="Message" aria-label="Message" autoComplete="off" enterKeyHint="send" />
        <button className="round-btn is-send" disabled={!text.trim()} aria-label="Send"><Icon name="send" /></button>
      </form>
    </section>
  );
}

export function ConfirmLeave({ room, onStay, onLeave }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onStay(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStay]);
  const people = room.players.filter((p) => !p.isBot).length > 1;
  return (
    <div className="confirm" role="alertdialog" aria-modal="true" aria-labelledby="leave-title" aria-describedby="leave-text" onClick={onStay}>
      <div className="panel" onClick={(e) => e.stopPropagation()}>
        <h2 id="leave-title">Leave the room?</h2>
        <p id="leave-text">
          {room.status === 'playing' && (people ? 'The game goes on without you, and you can’t come back to it.' : 'This game will end.')}
          {room.status === 'waiting' && (people ? `You can come back with the code ${room.code}.` : 'The room will close.')}
          {room.status === 'finished' && (people ? 'The others can keep playing without you.' : 'The room will close.')}
        </p>
        <div>
          <button className="btn btn-quiet" autoFocus onClick={onStay}>Stay</button>
          <button className="btn btn-leave" onClick={onLeave}>Leave</button>
        </div>
      </div>
    </div>
  );
}
