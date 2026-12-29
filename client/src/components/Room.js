import React, { useState } from 'react';
import { Avatar } from './PlayerArea';

const TIMERS = [[0, 'Off'], [30, '30s'], [60, '60s'], [90, '90s']];

export default function Room({ room, myId, inviteUrl, emit, onLeave }) {
  const [copied, setCopied] = useState(false);
  const isHost = room.host === myId;
  const ready = room.players.length >= 2;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Browsers block the clipboard on plain http; select the text instead.
      const field = document.getElementById('invite');
      field.focus();
      field.select();
    }
  };

  return (
    <div className="lobby">
      <div className="panel room-code">
        <span>Room code</span>
        <strong>{room.code}</strong>
        <div className="invite">
          <input id="invite" readOnly value={inviteUrl} aria-label="Invite link" onFocus={(e) => e.target.select()} />
          <button className="btn" onClick={copy}>{copied ? 'Copied!' : 'Copy link'}</button>
        </div>
      </div>

      <div className="panel">
        <ul className="list">
          {room.players.map((p) => (
            <li key={p.id}>
              <Avatar player={p} />
              <strong>{p.name}{p.id === myId && ' (you)'}</strong>
              <span>{p.isBot ? 'Computer' : !p.connected ? 'Reconnecting…' : p.id === room.host ? 'Host' : ''}</span>
              {isHost && p.isBot && <button className="btn btn-quiet" onClick={() => emit('remove-bot', p.id)}>Remove</button>}
            </li>
          ))}
          {Array.from({ length: room.maxPlayers - room.players.length }, (_, i) => (
            <li key={i} className="is-open">
              <strong>Open seat</strong>
              {isHost && i === 0 && <button className="btn" onClick={() => emit('add-bot')}>Add computer</button>}
            </li>
          ))}
        </ul>
        <div className="timer-choice" role="group" aria-label="Turn timer">
          <span>Turn timer</span>
          {TIMERS.map(([seconds, label]) => (
            <button key={seconds} className={room.turnSeconds === seconds ? 'is-on' : ''} disabled={!isHost}
              aria-pressed={room.turnSeconds === seconds} onClick={() => emit('set-timer', seconds)}>{label}</button>
          ))}
        </div>
        {isHost
          ? <button className="btn btn-big" disabled={!ready} onClick={() => emit('start-game')}>{ready ? 'Start game' : 'Add a player to start'}</button>
          : <p>Waiting for the host to start.</p>}
        <button className="btn btn-quiet" onClick={onLeave}>Leave</button>
      </div>

      <details className="panel rules">
        <summary>How to play</summary>
        <ol>
          <li><strong>Do one thing:</strong> take 3 different tokens, take 2 the same (if 4 or more are left), reserve a card and gain a Master Ball, or catch a Pokémon.</li>
          <li><strong>Return tokens</strong> if you hold more than 10.</li>
          <li><strong>Evolve one Pokémon</strong> if your bonuses meet its ▲ cost and the next stage is on the table or in your reserve. Tokens can't pay for this.</li>
        </ol>
        <p>Tap a player to see their cards. Every Pokémon you catch makes later ones of its colour cheaper. Master Balls count as any colour. When someone reaches 18 points, finish the round. Ties go to whoever evolved more.</p>
      </details>
    </div>
  );
}
