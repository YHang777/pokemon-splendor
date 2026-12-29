import React from 'react';
import Stone from './Stone';
import CreatureCard, { CardBack, MiniCard } from './CreatureCard';
import { COLOURS, STONES, WILD, sum } from '../theme';

export const Avatar = ({ player }) => (
  <span className="avatar" style={{ '--hue': [...player.name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 7) }}>
    {player.isBot ? '⚙' : player.name[0].toUpperCase()}
  </span>
);

export function Opponent({ player, seat, active, children }) {
  const away = !player.left && seat && !seat.connected;
  return (
    <section className={`opponent ${active ? 'is-active' : ''} ${player.left ? 'has-left' : ''}`} data-player={player.id}>
      <header>
        <Avatar player={{ ...player, isBot: seat?.isBot }} />
        <h3>{player.name}{(player.left || away) && <small>{player.left ? 'left' : 'reconnecting…'}</small>}</h3>
        {children}
        <span className="score" title="Points"><span key={player.points} className="pop">{player.points}</span></span>
      </header>
      <div className="opponent-stones">
        {[...COLOURS, WILD].map((type) => (
          <span key={type} data-held={type} title={`${STONES[type].label}: ${player.bonuses[type] || 0} bonus, ${player.tokens[type]} tokens`}
            className={player.bonuses[type] || player.tokens[type] ? '' : 'is-none'}>
            <Stone type={type} size={19} />
            <b>{player.bonuses[type] || (type === WILD ? '' : 0)}</b>
            <i>{player.tokens[type]}</i>
          </span>
        ))}
        <span className="opponent-reserved" title={`${player.reserved.length} reserved`}>
          {player.reserved.map((card, i) => (card.hidden
            ? <CardBack key={i} tier={card.tier} /> : <MiniCard key={card.id} card={card} />))}
        </span>
      </div>
    </section>
  );
}

export function MyArea({ me, acting, payments, returning, onStone, selectedId, onCard, children }) {
  return (
    <section className="mine" aria-label="Your area" data-player={me.id}>
      <header>
        <Avatar player={me} />
        <h2>{me.name}</h2>
        {children}
        <span className="score"><span key={me.points} className="pop">{me.points}</span><small>/18</small></span>
      </header>
      <div className="progress"><span style={{ width: `${Math.min(100, (me.points / 18) * 100)}%` }} /></div>
      <div className="mine-stones">
        {[...COLOURS, WILD].map((type) => {
          const back = returning?.[type] || 0;
          return (
            <button key={type} type="button" disabled={!returning || me.tokens[type] === 0} onClick={() => onStone(type)}
              aria-label={`${me.tokens[type]} ${STONES[type].label} tokens${back ? `, returning ${back}` : ''}`} data-held={type}
              className={me.tokens[type] ? '' : 'is-none'}>
              <Stone type={type} size={36} />
              <b key={me.tokens[type]} className="pop">{me.tokens[type] - back}</b>
              {back > 0 && <em>−{back}</em>}
            </button>
          );
        })}
      </div>
      <p className="mine-note"><span>{sum(me.tokens)}/10 tokens</span><span>{me.tuckedCount} evolved</span></p>
      <div className="mine-cards">
        {COLOURS.map((type) => {
          const cards = me.caught.filter((card) => card.ballType === type);
          return (
            <div key={type} style={{ '--stone': STONES[type].color, '--n': Math.max(1, cards.length - 1) }}>
              <span className="bonus" title={`${STONES[type].label} bonus`}>+{me.bonuses[type]}</span>
              <span className="pile">
                {cards.map((card, i) => <MiniCard key={card.id} card={card} style={{ '--i': i }} />)}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mine-reserved">
        {me.reserved.map((card) => (
          <CreatureCard key={card.id} card={card} selected={selectedId === card.id}
            glow={acting && !!payments[card.id]} onClick={() => onCard(card)} />
        ))}
        {Array.from({ length: 3 - me.reserved.length }, (_, i) => <span key={i} className="empty-slot">Reserve</span>)}
      </div>
    </section>
  );
}
