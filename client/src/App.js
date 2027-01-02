import React, { useCallback, useEffect, useRef, useState } from 'react';
import io from 'socket.io-client';
import Lobby from './components/Lobby';
import Room from './components/Room';
import Game from './components/Game';
import Home from './Home';
import TideLobby from './tidehaven/Lobby';
import TideRoom from './tidehaven/Room';
import TideGame from './tidehaven/Game';
import { Sky } from './components/Motion';
import { ConfirmLeave, TalkPanel, TalkProvider, useTalkState } from './components/Talk';
import { play, setSong, startSound } from './sound';
import './App.css';
import './home.css';
import './tidehaven/tidehaven.css';

// In development the page is on port 3000 and the server on 3001. A built game
// is served by the server itself.
const { protocol, hostname, origin, search } = window.location;
const SERVER_URL = process.env.NODE_ENV === 'production' ? origin : `${protocol}//${hostname}:3001`;

// sessionStorage survives a refresh but is separate for each tab, so two tabs
// can be two players.
const SEAT_KEY = 'pokemon-splendor-seat';
const inviteCode = () => (new URLSearchParams(window.location.search).get('room') || '').toUpperCase().slice(0, 4);

// Each game's name and screens. The keys match GAMES in server/rooms.js.
const GAMES = {
  splendor: { title: 'Pokemon Splendor', Lobby, Room, Game },
  tidehaven: { title: 'Tidehaven', Lobby: TideLobby, Room: TideRoom, Game: TideGame }
};
// The game in the address, or none for the home page. Invitations from before
// there were other games only have a room, and are for Pokemon Splendor.
function gameInAddress() {
  const query = new URLSearchParams(window.location.search);
  const name = query.get('game');
  if (Object.keys(GAMES).includes(name)) return name;
  return query.get('room') ? 'splendor' : null;
}
function addressOf(name, code) {
  const parts = [name && (name !== 'splendor' || !code) && `game=${name}`, code && `room=${code}`].filter(Boolean);
  return parts.length ? `?${parts.join('&')}` : '';
}
const showAddress = (name, code) => window.history.replaceState(null, '', window.location.pathname + addressOf(name, code));

// This page's own version, by the name of its script. Development has none.
const PAGE = [...document.scripts].map((s) => new URL(s.src || '/', origin).pathname).find((path) => /\/main\.\w+\.js$/.test(path)) || 'development';
const UPDATE_KEY = 'pokemon-splendor-updated-to';
// After an update of the game, a tab left open loads the new page (once).
function isOutdated(page) {
  if (!page || PAGE === 'development' || page === PAGE || sessionStorage.getItem(UPDATE_KEY) === page) return false;
  sessionStorage.setItem(UPDATE_KEY, page);
  return true;
}

export default function App() {
  const socketRef = useRef(null);
  const inviteRef = useRef(inviteCode());
  const leftRef = useRef(null); // a room just left: news already on its way must not reopen it
  const [connected, setConnected] = useState(false);
  const [replaced, setReplaced] = useState(false);
  const [session, setSession] = useState(null);
  const [playerName, setPlayerName] = useState('');
  const [rooms, setRooms] = useState([]);
  const [room, setRoom] = useState(null);
  const [game, setGame] = useState(null);
  const [notice, setNotice] = useState('');
  const [leaving, setLeaving] = useState(false);
  const [picked, setPicked] = useState(gameInAddress);
  const stay = useCallback(() => setLeaving(false), []);
  const talk = useTalkState(socketRef, room, session?.id);
  const { listen } = talk;

  useEffect(() => {
    const socket = io(SERVER_URL, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;
    const receiveGame = (next) => setGame(next && { ...next, receivedAt: Date.now() });
    socket.on('connect', () => socket.emit('hello', { token: sessionStorage.getItem(SEAT_KEY), page: PAGE }));
    socket.on('session', (data) => {
      leftRef.current = null;
      sessionStorage.setItem(SEAT_KEY, data.token);
      if (isOutdated(data.page)) { window.location.reload(); return; }
      setSession(data);
      setPlayerName(data.name);
      setRooms(data.rooms);
      setRoom(data.room);
      receiveGame(data.game);
      setConnected(true);
      if (data.name && !data.room && inviteRef.current) socket.emit('join-room', inviteRef.current);
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('replaced', () => setReplaced(true));
    socket.on('rooms-updated', setRooms);
    socket.on('room-updated', (next) => { if (next.code !== leftRef.current) setRoom(next); });
    socket.on('game-updated', receiveGame);
    socket.on('action-error', setNotice);
    listen(socket);
    return () => { socket.off(); socket.close(); };
  }, [listen]);

  useEffect(startSound, []);
  const inGame = !!game && !!room && room.status === 'playing';
  useEffect(() => setSong(inGame ? 'adventure' : 'town'), [inGame]);

  useEffect(() => {
    if (!notice) return undefined;
    play('error');
    const timer = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  // Keep the code in the address bar while in a room, so it can be shared.
  const roomCode = room?.code;
  const roomGame = room?.gameName;
  useEffect(() => {
    if (roomCode) {
      inviteRef.current = '';
      setPicked(roomGame);
      showAddress(roomGame, roomCode);
    }
  }, [roomCode, roomGame]);

  const gameName = roomGame || picked;
  useEffect(() => { document.title = GAMES[gameName]?.title || 'Board Games'; }, [gameName]);
  const pick = (name) => {
    inviteRef.current = '';
    setPicked(name);
    showAddress(name);
    window.scrollTo(0, 0);
  };

  const emit = (event, data) => socketRef.current.emit(event, data);
  const leave = () => {
    setLeaving(false);
    leftRef.current = room.code;
    emit('leave-room');
    talk.reset();
    setRoom(null);
    setGame(null);
    showAddress(room.gameName);
  };

  if (replaced) {
    return (
      <div className="lobby"><div className="panel">
        <h2>Opened somewhere else</h2>
        <p>Your seat is now in a newer tab.</p>
        <button className="btn" onClick={() => window.location.reload()}>Play here instead</button>
      </div></div>
    );
  }

  const Screens = GAMES[gameName];
  let view;
  if (session && room && game && room.status !== 'waiting') {
    view = <Screens.Game game={game} room={room} send={(action) => emit('game-action', action)} onStart={() => emit('start-game')} onRoom={() => emit('back-to-room')} onLeave={() => setLeaving(true)} />;
  } else if (session && room) {
    const isLocal = ['localhost', '127.0.0.1'].includes(hostname);
    const base = isLocal && session.lanAddress ? origin.replace(hostname, session.lanAddress) : origin;
    view = <Screens.Room room={room} myId={session.id} inviteUrl={`${base}/${addressOf(gameName, room.code)}`} emit={emit} onLeave={() => setLeaving(true)} />;
  } else if (!Screens) {
    view = <Home onPick={pick} />;
  } else {
    view = (
      <Screens.Lobby
        playerName={playerName}
        rooms={rooms.filter((open) => open.gameName === gameName)}
        connected={connected}
        invite={search ? inviteRef.current : ''}
        onName={(name) => {
          setPlayerName(name);
          emit('set-name', name);
          if (inviteRef.current) { emit('join-room', inviteRef.current); inviteRef.current = ''; }
        }}
        onCreate={() => emit('create-room', { maxPlayers: 4, game: gameName })}
        onJoin={(code) => { leftRef.current = null; emit('join-room', code); }}
      />
    );
  }

  return (
    <TalkProvider value={talk.value}>
      {gameName !== 'tidehaven' && <Sky peekers={gameName === 'splendor' && !(session && room && game && room.status !== 'waiting')} />}
      {Screens && !room && <button className="btn btn-quiet all-games" onClick={() => pick(null)}>← All games</button>}
      {gameName === 'tidehaven' ? <div className="is-tidehaven">{view}</div> : view}
      {session && room && <TalkPanel />}
      {leaving && room && <ConfirmLeave room={room} onStay={stay} onLeave={leave} />}
      {session && !connected && <div className="notice" role="alert">Connection lost. Getting your seat back…</div>}
      {notice && <div className="notice" role="alert">{notice}</div>}
    </TalkProvider>
  );
}
