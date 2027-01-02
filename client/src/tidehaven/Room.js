import React, { useState } from 'react';
import { Avatar } from '../components/Avatar';
import { TalkButtons, VoiceMark } from '../components/Talk';
import { MAPS, SEATS } from './theme';

const SIZES = [[4, 'Up to 4'], [5, '5'], [6, '6']];
const TIMERS = [[0, 'Off'], [60, '60s'], [90, '90s'], [120, '2 min']];
// The values must match RULE_CHOICES in server/tidehaven/logic.js.
const RULES = [
  ['targetPoints', 'Points to win', [8, 10, 12, 14]],
  ['safeGoods', 'Goods safe from the storm', [7, 9, 12]]
];

const Choice = ({ label, options, value, disabled, least = -Infinity, onPick }) => (
  <div className="timer-choice" role="group" aria-label={label}>
    <span>{label}</span>
    {options.map(([option, text]) => (
      <button key={option} className={value === option ? 'is-on' : ''} disabled={disabled || option < least} aria-pressed={value === option} onClick={() => onPick(option)}>{text}</button>
    ))}
  </div>
);

export const HowTo = ({ rules }) => (
  <>
    <ol>
      <li><strong>Start:</strong> everyone places a camp with a trail beside it, twice. The second camp brings your first goods.</li>
      <li><strong>Roll:</strong> every tile with that number gives a good to each camp beside it, and two to each town.</li>
      <li><strong>Trade and build:</strong> as much as you like, in any order. Then end your turn.</li>
    </ol>
    <p><strong>A 7 brings the storm.</strong> Anyone holding more than {rules.safeGoods} goods loses half. Whoever rolled moves the storm: that tile stops giving, and they take a good from someone beside it.</p>
    <p><strong>Points:</strong> a camp is 1 and a town is 2. The longest route (at least 5) is 2, and so is the most Storm Keepers (at least 3). Your first camp on an island where you didn't start gives 2 extra. Camps must be at least two paths apart.</p>
    <p><strong>Trading:</strong> the bank takes 4 of one good for 1 of another. A port beside your camp makes that 3, or 2 for the good it shows. Or ask the other players.</p>
    <p>The first to reach {rules.targetPoints} points on their own turn wins.</p>
  </>
);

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
          {room.players.map((p, i) => (
            <li key={p.id}>
              <i className="seat-color" style={{ background: SEATS[i] }} />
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
        <h2>Map</h2>
        <div className="map-choice" role="group" aria-label="Map">
          {Object.entries(MAPS).map(([id, [label, text]]) => (
            <button key={id} type="button" className={rules.map === id ? 'is-on' : ''} aria-pressed={rules.map === id} disabled={!isHost} onClick={() => emit('set-rule', { name: 'map', value: id })}>
              <strong>{label}</strong><small>{text}</small>
            </button>
          ))}
        </div>
        {room.maxPlayers > 4 && <p>With 5 or 6 people playing, every map is bigger and has more goods and cards.</p>}
      </div>

      <div className="panel">
        <h2>Game rules</h2>
        <Choice label="Players" options={SIZES} value={Math.max(4, room.maxPlayers)} disabled={!isHost} least={room.players.length} onPick={(seats) => emit('set-size', seats)} />
        {RULES.map(([name, label, values]) => (
          <Choice key={name} label={label} options={values.map((n) => [n, n])} value={rules[name]} disabled={!isHost} onPick={(value) => emit('set-rule', { name, value })} />
        ))}
        <Choice label="Turn timer" options={TIMERS} value={room.turnSeconds} disabled={!isHost} onPick={(seconds) => emit('set-timer', seconds)} />
      </div>

      <div className="panel">
        {isHost
          ? <button className="btn btn-big" disabled={!ready} onClick={() => emit('start-game')}>{ready ? 'Start game' : 'Add a player to start'}</button>
          : <p>Waiting for the host to start.</p>}
        <button className="btn btn-quiet" onClick={onLeave}>Leave</button>
      </div>
      <details className="panel rules"><summary>How to play</summary><HowTo rules={rules} /></details>
    </div>
  );
}
