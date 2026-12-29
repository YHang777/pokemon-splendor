import React, { useEffect } from 'react';
import Stone from './Stone';
import CreatureCard, { CardBack, MiniCard } from './CreatureCard';
import { Avatar } from './Avatar';
import { VoiceMark } from './Talk';
import { COLOURS, STONES, WILD, sum } from '../theme';

const cardCount = (n) => `${n} ${n === 1 ? 'card' : 'cards'}`;

// Everything a player has on the table, as you could see it in person.
export function PlayerCards({ rules, player, isMe, isTurn, onClose }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const caught = COLOURS.flatMap((type) => player.caught
    .filter((card) => card.ballType === type).sort((a, b) => (b.vp || 0) - (a.vp || 0)));
  return (
    <div className="viewer" role="dialog" aria-modal="true" aria-label={isMe ? 'Your cards' : `${player.name}'s cards`} onClick={onClose}>
      <div className="viewer-panel" onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>{isMe ? 'Your cards' : `${player.name}'s cards`}{isTurn && <small>It's your turn</small>}</h2>
          <span className="score">{player.points}<small>/{rules.targetPoints}</small></span>
          <button className="btn" autoFocus onClick={onClose}>Close</button>
        </header>
        <div className="viewer-body">
          <div className="viewer-stones">
            {[...COLOURS, WILD].map((type) => (
              <span key={type}>
                <Stone type={type} size={30} />
                <span><b>{player.tokens[type]}</b>{type !== WILD && <small>+{player.bonuses[type]}</small>}</span>
              </span>
            ))}
          </div>
          <p>Tokens held, and + the bonus from cards.</p>
          <h3>Caught ({caught.length})</h3>
          {caught.length > 0
            ? <div className="viewer-cards">{caught.map((card) => <CreatureCard key={card.id} card={card} />)}</div>
            : <p>No Pokémon caught yet.</p>}
          {player.tuckedCount > 0 && <p>{player.tuckedCount} evolved, tucked under their next stage.</p>}
          <h3>Reserved ({player.reserved.length}/{rules.reserveLimit})</h3>
          {player.reserved.length > 0
            ? <div className="viewer-cards">{player.reserved.map((card, i) => (card.hidden && !isMe
              ? <CardBack key={i} tier={card.tier} /> : <CreatureCard key={card.id} card={card} />))}</div>
            : <p>Nothing reserved.</p>}
        </div>
      </div>
    </div>
  );
}

// Your tokens and bonuses beside the action bar, for screens where your area
// is further down the page.
export function MyStrip({ rules, me, returning, onStone }) {
  return (
    <div className="strip" data-player={me.id}>
      {[...COLOURS, WILD].map((type) => {
        const back = returning?.[type] || 0;
        return (
          <button key={type} type="button" data-held={type} disabled={!returning || me.tokens[type] === 0} onClick={() => onStone(type)}
            className={me.tokens[type] || me.bonuses[type] ? '' : 'is-none'}
            aria-label={`You have ${me.tokens[type]} ${STONES[type].label} tokens${type === WILD ? '' : ` and ${me.bonuses[type]} bonus`}${back ? `, returning ${back}` : ''}`}>
            <Stone type={type} size={24} />
            <b>{me.tokens[type] - back}</b>
            {me.bonuses[type] > 0 && <small>+{me.bonuses[type]}</small>}
            {back > 0 && <em>−{back}</em>}
          </button>
        );
      })}
      <span className="score">{me.points}<small>/{rules.targetPoints}</small></span>
    </div>
  );
}

// With 5 or 6 players: a column per colour, with a card over a ball as on the
// table, so five others can be compared at a glance.
function Tally({ player }) {
  const reserved = player.reserved.length;
  return (
    <div className="tally">
      <div>
        <small>Cards</small>
        {COLOURS.map((type) => (
          <b key={type} className={`tally-card is-${type} ${player.bonuses[type] ? '' : 'is-none'}`} title={`${STONES[type].label} cards: +${player.bonuses[type]}`}>{player.bonuses[type]}</b>
        ))}
        <b className={`tally-card is-reserved ${reserved ? '' : 'is-none'}`} title={`Reserved: ${reserved}`}>{reserved}</b>
        <small>Balls</small>
        {[...COLOURS, WILD].map((type) => (
          <b key={type} data-held={type} className={`tally-ball ${player.tokens[type] ? '' : 'is-none'}`} style={{ '--stone': STONES[type].color }}
            title={`${STONES[type].label}: ${player.tokens[type]}`}><Stone type={type} size={17} />{player.tokens[type]}</b>
        ))}
      </div>
    </div>
  );
}

export function Opponent({ player, seat, active, compact, onOpen, children }) {
  const away = !player.left && seat && !seat.connected;
  return (
    <section className={`opponent ${active ? 'is-active' : ''} ${player.left ? 'has-left' : ''}`} data-player={player.id}>
      <header>
        <Avatar player={{ ...player, isBot: seat?.isBot }} />
        <h3>{player.name}{(player.left || away) && <small>{player.left ? 'left' : 'reconnecting…'}</small>}</h3>
        <VoiceMark id={player.id} />
        {children}
        <span className="opponent-more">{cardCount(player.caught.length)} ›</span>
        <span className="score" title="Points"><span key={player.points} className="pop">{player.points}</span></span>
      </header>
      {compact ? <Tally player={player} /> : <div className="opponent-stones">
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
        <span className="opponent-more">{cardCount(player.caught.length)} ›</span>
      </div>}
      <button type="button" className="opponent-open" onClick={onOpen}
        aria-label={`See ${player.name}'s cards: ${player.caught.length} caught, ${player.reserved.length} reserved, ${sum(player.tokens)} balls`} />
    </section>
  );
}

export function MyArea({ rules, me, acting, payments, returning, onStone, selectedId, onCard, onOpen, children }) {
  return (
    <section className="mine" aria-label="Your area" data-player={me.id}>
      <header>
        <Avatar player={me} />
        <h2>{me.name}</h2>
        <VoiceMark id={me.id} />
        <button type="button" className="mine-open" onClick={onOpen}>{cardCount(me.caught.length)} ›</button>
        {children}
        <span className="score"><span key={me.points} className="pop">{me.points}</span><small>/{rules.targetPoints}</small></span>
      </header>
      <div className="progress"><span style={{ width: `${Math.min(100, (me.points / rules.targetPoints) * 100)}%` }} /></div>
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
      <p className="mine-note"><span>{sum(me.tokens)}/{rules.tokenLimit} tokens</span><span>{me.tuckedCount} evolved</span></p>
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
      <div className="mine-reserved" style={{ '--slots': Math.max(3, rules.reserveLimit) }}>
        {me.reserved.map((card) => (
          <CreatureCard key={card.id} card={card} selected={selectedId === card.id}
            glow={acting && !!payments[card.id]} onClick={() => onCard(card)} />
        ))}
        {Array.from({ length: rules.reserveLimit - me.reserved.length }, (_, i) => <span key={i} className="empty-slot">Reserve</span>)}
      </div>
    </section>
  );
}
