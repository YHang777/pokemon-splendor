import React, { useEffect, useRef, useState } from 'react';
import io from 'socket.io-client';
import Lobby from './components/Lobby';
import Room from './components/Room';
import Game from './components/Game';
import { Sky } from './components/Motion';
import './App.css';

// In development the page is on port 3000 and the server on 3001. A built game
// is served by the server itself.
const { protocol, hostname, origin, search } = window.location;
const SERVER_URL = process.env.NODE_ENV === 'production' ? origin : `${protocol}//${hostname}:3001`;

// sessionStorage survives a refresh but is separate for each tab, so two tabs
// can be two players.
const SEAT_KEY = 'pokemon-splendor-seat';
const inviteCode = () => (new URLSearchParams(window.location.search).get('room') || '').toUpperCase().slice(0, 4);

export default function App() {
  const socketRef = useRef(null);
  const inviteRef = useRef(inviteCode());
  const [connected, setConnected] = useState(false);
  const [replaced, setReplaced] = useState(false);
  const [session, setSession] = useState(null);
  const [playerName, setPlayerName] = useState('');
  const [rooms, setRooms] = useState([]);
  const [room, setRoom] = useState(null);
  const [game, setGame] = useState(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const socket = io(SERVER_URL, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;
    const receiveGame = (next) => setGame(next && { ...next, receivedAt: Date.now() });
    socket.on('connect', () => socket.emit('hello', { token: sessionStorage.getItem(SEAT_KEY) }));
    socket.on('session', (data) => {
      sessionStorage.setItem(SEAT_KEY, data.token);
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
    socket.on('room-updated', setRoom);
    socket.on('game-updated', receiveGame);
    socket.on('action-error', setNotice);
    return () => { socket.off(); socket.close(); };
  }, []);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  // Keep the code in the address bar while in a room, so it can be shared.
  const roomCode = room?.code;
  useEffect(() => {
    if (roomCode) {
      inviteRef.current = '';
      window.history.replaceState(null, '', `?room=${roomCode}`);
    }
  }, [roomCode]);

  const emit = (event, data) => socketRef.current.emit(event, data);
  const leave = () => {
    emit('leave-room');
    setRoom(null);
    setGame(null);
    window.history.replaceState(null, '', window.location.pathname);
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

  let view;
  if (session && room && game && room.status !== 'waiting') {
    view = <Game game={game} room={room} send={(action) => emit('game-action', action)} onStart={() => emit('start-game')} onLeave={leave} />;
  } else if (session && room) {
    const isLocal = ['localhost', '127.0.0.1'].includes(hostname);
    const base = isLocal && session.lanAddress ? origin.replace(hostname, session.lanAddress) : origin;
    view = <Room room={room} myId={session.id} inviteUrl={`${base}/?room=${room.code}`} emit={emit} onLeave={leave} />;
  } else {
    view = (
      <Lobby
        playerName={playerName}
        rooms={rooms}
        connected={connected}
        invite={search ? inviteRef.current : ''}
        onName={(name) => {
          setPlayerName(name);
          emit('set-name', name);
          if (inviteRef.current) { emit('join-room', inviteRef.current); inviteRef.current = ''; }
        }}
        onCreate={() => emit('create-room', { maxPlayers: 4 })}
        onJoin={(code) => emit('join-room', code)}
      />
    );
  }

  return (
    <>
      <Sky />
      {view}
      {session && !connected && <div className="notice" role="alert">Connection lost. Getting your seat back…</div>}
      {notice && <div className="notice" role="alert">{notice}</div>}
    </>
  );
}
