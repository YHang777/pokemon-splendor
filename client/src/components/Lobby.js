import React, { useState } from 'react';
import SoundMenu from './SoundMenu';
import Stone from './Stone';
import { COLOURS, GAME_NAME, WILD } from '../theme';

export default function Lobby({ playerName, rooms, connected, invite, onName, onCreate, onJoin }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');

  return (
    <div className="lobby">
      <div className="lobby-sound"><SoundMenu /></div>
      <div className="brand">
        <div>{[...COLOURS, WILD].map((type) => <Stone key={type} type={type} size={46} />)}</div>
        <h1>{GAME_NAME}</h1>
        <p>Collect Poké Balls, catch Pokémon and evolve your team. Set your own rules and race to win!</p>
      </div>

      {!playerName ? (
        <form className="panel" onSubmit={(e) => { e.preventDefault(); onName(name.trim()); }}>
          <label htmlFor="name">{invite ? `Your name, to join room ${invite}` : 'Your name'}</label>
          <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={16} autoFocus autoComplete="off" />
          <button className="btn btn-big" disabled={!connected || !name.trim()}>{connected ? (invite ? 'Join' : 'Play') : 'Connecting…'}</button>
        </form>
      ) : (
        <>
          <div className="lobby-pair">
            <div className="panel">
              <h2>New room</h2>
              <p>Invite friends with a code, or play against the computer.</p>
              <button className="btn btn-big" onClick={onCreate}>Create room</button>
            </div>
            <form className="panel" onSubmit={(e) => { e.preventDefault(); onJoin(code); }}>
              <label htmlFor="code">Room code</label>
              <input id="code" className="code-input" value={code} maxLength={4} autoComplete="off" placeholder="ABCD"
                onChange={(e) => setCode(e.target.value.toUpperCase())} />
              <button className="btn btn-big" disabled={code.length !== 4}>Join room</button>
            </form>
          </div>
          {rooms.length > 0 && (
            <div className="panel">
              <h2>Open rooms</h2>
              <ul className="list">
                {rooms.map((room) => (
                  <li key={room.code}>
                    <strong>{room.host}'s room</strong>
                    <span>{room.players}/{room.maxPlayers}</span>
                    <button className="btn" disabled={room.players >= room.maxPlayers} onClick={() => onJoin(room.code)}>Join</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
