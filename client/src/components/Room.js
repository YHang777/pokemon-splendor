import React, { useState } from 'react';
import { Avatar } from './Avatar';
import { TalkButtons, VoiceMark } from './Talk';

const TIMERS = [[0, 'Off'], [30, '30s'], [60, '60s'], [90, '90s']];
// The values must match RULE_CHOICES in server/gameLogic.js.
const RULES = [
  ['targetPoints', 'Points to win', [[12, '12'], [18, '18'], [24, '24'], [30, '30']]],
  ['tokenLimit', 'Most balls held', [[8, '8'], [10, '10'], [12, '12'], [15, '15']]],
  ['reserveLimit', 'Reserved cards', [[1, '1'], [2, '2'], [3, '3'], [5, '5']]],
  ['evolutions', 'Evolve per turn', [[1, 'Once'], [0, 'No limit']]]
];

function Choice({ label, options, value, disabled, onPick }) {
  return (
    <div className="timer-choice" role="group" aria-label={label}>
      <span>{label}</span>
      {options.map(([option, text]) => (
        <button key={option} className={value === option ? 'is-on' : ''} disabled={disabled}
          aria-pressed={value === option} onClick={() => onPick(option)}>{text}</button>
      ))}
    </div>
  );
}

export default function Room({ room, myId, inviteUrl, emit, onLeave }) {
  const [copied, setCopied] = useState(false);
  const isHost = room.host === myId;
  const ready = room.players.length >= 2;
  const { rules } = room;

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
        <TalkButtons />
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
              <VoiceMark id={p.id} />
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
      </div>

      <div className="panel">
        <h2>Game rules</h2>
        {RULES.map(([name, label, options]) => (
          <Choice key={name} label={label} options={options} value={rules[name]} disabled={!isHost}
            onPick={(value) => emit('set-rule', { name, value })} />
        ))}
        <Choice label="Turn timer" options={TIMERS} value={room.turnSeconds} disabled={!isHost}
          onPick={(seconds) => emit('set-timer', seconds)} />
      </div>

      <div className="panel">
        {isHost
          ? <button className="btn btn-big" disabled={!ready} onClick={() => emit('start-game')}>{ready ? 'Start game' : 'Add a player to start'}</button>
          : <p>Waiting for the host to start.</p>}
        <button className="btn btn-quiet" onClick={onLeave}>Leave</button>
      </div>

      <details className="panel rules">
        <summary>How to play</summary>
        <ol>
          <li><strong>Do one thing:</strong> take 3 different tokens, take 2 the same (if 4 or more are left), reserve a card and gain a Master Ball, or catch a Pokémon.</li>
          <li><strong>Return tokens</strong> if you hold more than {rules.tokenLimit}.</li>
          <li><strong>{rules.evolutions === 1 ? 'Evolve one Pokémon' : 'Evolve as many Pokémon as you can'}</strong> if your bonuses meet its ▲ cost and the next stage is on the table or in your reserve. Tokens can't pay for this.</li>
        </ol>
        <p>Tap a player to see their cards. Every Pokémon you catch makes later ones of its colour cheaper. Master Balls count as any colour. When someone reaches {rules.targetPoints} points, finish the round. Ties go to whoever evolved more. If the cards run out, or nobody catches, reserves or evolves for 10 rounds, the most points wins.</p>
      </details>
    </div>
  );
}
