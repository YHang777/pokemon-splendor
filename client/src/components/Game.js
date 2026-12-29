import React, { useCallback, useEffect, useState } from 'react';
import Stone from './Stone';
import Creature from './Creature';
import CreatureCard, { CardBack } from './CreatureCard';
import { Confetti, EvolveMoment, Flights, GameSounds, TurnBanner, TurnClock } from './Motion';
import { MyArea, MyStrip, Opponent, PlayerCards } from './PlayerArea';
import { TalkButtons } from './Talk';
import { COLOURS, GAME_NAME, STONES, TIERS, WILD, sortedCost, sum } from '../theme';

const ROWS = ['tier3', 'tier2', 'tier1'];
const SPECIAL = ['legendary', 'rare'];

const StoneCount = ({ type, count }) => <span className="stone-count"><b>{count}</b><Stone type={type} size={24} /></span>;

function describeAction(game, a) {
  const who = a.playerId === game.you.id ? 'You' : game.players.find((p) => p.id === a.playerId)?.name;
  const why = { timeout: ' (time ran out)', away: ' (away)' }[a.reason] || '';
  switch (a.type) {
    case 'take': return `${who} took ${a.tokens.map((t) => STONES[t].label).join(', ')}${why}.`;
    case 'reserve': return `${who} reserved ${a.card || `a hidden ${TIERS[a.tier].label} card`}${why}.`;
    case 'catch': return `${who} caught ${a.card}${why}.`;
    case 'evolve': return `${who} evolved ${a.from} into ${a.card}${why}.`;
    default: return `${who} passed.`;
  }
}

export default function Game({ game, room, send, onStart, onRoom, onLeave }) {
  const { you, rules } = game;
  const me = game.players.find((p) => p.id === you.id);
  const [picked, setPicked] = useState([]);
  const [target, setTarget] = useState(null); // { cardId } or { deck }
  const [returning, setReturning] = useState({});
  const [viewing, setViewing] = useState(null); // whose cards are open
  const closeViewer = useCallback(() => setViewing(null), []);

  const clear = () => { setPicked([]); setTarget(null); setReturning({}); };
  // Any move can change what is on the table. A card you are only reading stays
  // open while others play, until it is taken.
  useEffect(() => {
    setPicked([]);
    setReturning({});
    if (game.lastAction?.playerId === game.you.id) setTarget(null);
  }, [game]);

  const acting = you.isTurn && game.step === 'action';
  const discarding = you.isTurn && game.step === 'discard';
  const evolving = you.isTurn && game.step === 'evolve';
  const current = game.players.find((p) => p.id === game.currentPlayerId);
  const cards = [...Object.values(game.display).flat(), ...me.reserved, ...me.caught];
  const cardById = (id) => cards.find((card) => card.id === id);
  const chosenCard = target?.cardId && [...Object.values(game.display).flat(), ...me.reserved].find((card) => card.id === target.cardId);
  const viewed = game.players.find((p) => p.id === viewing);

  const available = COLOURS.filter((type) => game.tokenSupply[type] > 0).length;
  const needed = Math.min(3, available);
  const isPair = picked.length === 2 && picked[0] === picked[1];
  const canTake = isPair || (picked.length > 0 && picked.length === needed);

  const pickStone = (type) => {
    setTarget(null);
    setPicked((prev) => {
      if (prev.length === 1 && prev[0] === type && game.tokenSupply[type] >= 4) return [type, type];
      if (prev.includes(type)) return prev.filter((t) => t !== type);
      if (prev.length === 2 && prev[0] === prev[1]) return [type];
      return prev.length < 3 ? [...prev, type] : prev;
    });
  };

  const choose = (next) => {
    setPicked([]);
    setTarget((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? null : next));
  };

  const returnStone = (type) => setReturning((prev) => {
    const count = prev[type] || 0;
    if (sum(prev) < you.excessTokens && count < me.tokens[type]) return { ...prev, [type]: count + 1 };
    return { ...prev, [type]: 0 };
  });

  const renderActions = () => {
    if (game.phase === 'finished') return <p>The game is over.</p>;
    if (!you.isTurn && chosenCard) {
      return (
        <>
          <span className="preview"><CreatureCard card={chosenCard} /></span>
          <p><strong>{chosenCard.name}</strong> costs {sortedCost(chosenCard.cost).map(([t, n]) => <StoneCount key={t} type={t} count={n} />)}</p>
          <button className="btn btn-quiet" onClick={clear}>Close</button>
        </>
      );
    }
    if (!you.isTurn) return <p><strong>{current.name}</strong> is choosing<span className="dots"><i>.</i><i>.</i><i>.</i></span></p>;

    if (discarding) {
      return (
        <>
          <p>You can keep {rules.tokenLimit} tokens. Tap {you.excessTokens} of yours to return.</p>
          <button className="btn" disabled={sum(returning) !== you.excessTokens}
            onClick={() => send({ type: 'discard_tokens', tokens: returning })}>
            Return {sum(returning)}/{you.excessTokens}
          </button>
        </>
      );
    }

    if (evolving) {
      return (
        <>
          <p>{rules.evolutions === 1 ? 'You can evolve one Pokémon.' : 'You can evolve as many Pokémon as you like.'}</p>
          {you.evolutions.map(({ fromId, toId }) => (
            <button key={fromId + toId} className="btn" data-evolve={toId}
              onClick={() => send({ type: 'evolve_pokemon', fromId, toId })}>
              {cardById(fromId).name} → {cardById(toId).name} (+{(cardById(toId).vp || 0) - (cardById(fromId).vp || 0)})
            </button>
          ))}
          <button className="btn btn-quiet" onClick={() => send({ type: 'skip_evolve' })}>{game.lastAction?.type === 'evolve' && game.lastAction.playerId === you.id ? 'Done' : 'Skip'}</button>
        </>
      );
    }

    const full = me.reserved.length >= rules.reserveLimit;
    if (chosenCard) {
      const card = chosenCard;
      const payment = you.payments[card.id];
      const reservable = !SPECIAL.includes(card.tier) && !me.reserved.includes(card);
      return (
        <>
          <span className="preview"><CreatureCard card={card} /></span>
          <p><strong>{card.name}</strong>{' '}
            {!payment && 'is out of reach for now.'}
            {payment && sum(payment) === 0 && 'is free with your bonuses.'}
            {payment && sum(payment) > 0 && <>costs you {sortedCost(payment).map(([t, n]) => <StoneCount key={t} type={t} count={n} />)}</>}
          </p>
          <button className="btn" disabled={!payment} onClick={() => send({ type: 'catch_pokemon', cardId: card.id })}>Catch</button>
          {reservable && (
            <button className="btn btn-quiet" disabled={full} onClick={() => send({ type: 'reserve_card', cardId: card.id })}>
              {full ? 'Reserve is full' : 'Reserve'}{!full && game.tokenSupply[WILD] > 0 && <> +<Stone type={WILD} size={20} /></>}
            </button>
          )}
          <button className="btn btn-quiet" onClick={clear}>Cancel</button>
        </>
      );
    }

    if (target?.deck) {
      return (
        <>
          <p>Reserve the top {TIERS[target.deck].label} card without seeing it first.</p>
          <button className="btn" disabled={full} onClick={() => send({ type: 'reserve_card', tier: target.deck })}>
            {full ? 'Reserve is full' : 'Reserve it'}
          </button>
          <button className="btn btn-quiet" onClick={clear}>Cancel</button>
        </>
      );
    }

    if (picked.length > 0) {
      return (
        <>
          <p>Taking {picked.map((type, i) => <Stone key={i} type={type} size={28} />)}
            {!canTake && ` Choose ${needed} different, or tap one twice for a pair.`}
          </p>
          <button className="btn" disabled={!canTake}
            onClick={() => send(isPair
              ? { type: 'take_two_same', ballType: picked[0] }
              : { type: 'take_different', ballTypes: picked })}>
            Take {picked.length}
          </button>
          <button className="btn btn-quiet" onClick={clear}>Cancel</button>
        </>
      );
    }

    if (you.mustPass) {
      return <><p>You have no possible move.</p><button className="btn" onClick={() => send({ type: 'pass' })}>Pass</button></>;
    }
    return <p><strong>Your turn.</strong> Take tokens, or choose a card to catch or reserve.</p>;
  };

  const evolveTargets = you.evolutions.map((option) => option.toId);
  const renderCard = (card) => (
    <CreatureCard
      key={card.id}
      card={card}
      selected={chosenCard?.id === card.id}
      glow={(acting && !!you.payments[card.id]) || evolveTargets.includes(card.id)}
      onClick={() => choose({ cardId: card.id })}
    />
  );

  const ranking = [...game.players].sort((a, b) =>
    game.winnerIds.includes(b.id) - game.winnerIds.includes(a.id) || a.left - b.left || b.points - a.points
    || b.tuckedCount - a.tuckedCount || b.caught.length - a.caught.length);
  const winners = ranking.filter((p) => game.winnerIds.includes(p.id)).map((p) => (p.id === you.id ? 'You' : p.name))
    .sort((a, b) => (b === 'You') - (a === 'You'));

  const champion = ranking[0];
  const team = [...champion.caught].sort((a, b) => (b.vp || 0) - (a.vp || 0)).slice(0, 4);

  const seatOf = (id) => room.players.find((p) => p.id === id);
  const clockFor = (id) => id === game.currentPlayerId && <TurnClock game={game} turnSeconds={room.turnSeconds} />;

  return (
    <div className="table">
      <header className="topbar">
        <div className="topbar-title">
          <h1>{GAME_NAME}</h1>
          <p>Round {game.round} · First to {rules.targetPoints}{game.finalRound && <strong> · Final round!</strong>}</p>
        </div>
        <div className={`opponents ${game.players.length > 4 ? 'is-many' : ''}`} data-count={game.players.length - 1} aria-label="Opponents">
          {game.players.filter((p) => p.id !== you.id).map((player) => (
            <Opponent key={player.id} player={player} seat={seatOf(player.id)} active={player.id === game.currentPlayerId} compact={game.players.length > 4}
              onOpen={() => setViewing(player.id)}>
              {clockFor(player.id)}
            </Opponent>
          ))}
        </div>
        <TalkButtons />
        <button className="btn btn-quiet leave" onClick={onLeave} aria-label="Leave">
          <span>Leave</span>
          <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h10v4h-2.500V5.500h-5v13h5V17H14v4H4Zm12 4.500L21 12l-5 4.500V13.500H9.500v-3H16Z" /></svg>
        </button>
      </header>

      <main className="market">
        {ROWS.map((tier) => (
          <div className="market-row" key={tier}>
            <CardBack tier={tier} count={game.deckCounts[tier]} selected={target?.deck === tier}
              onClick={() => acting && game.deckCounts[tier] > 0 && choose({ deck: tier })} />
            {game.display[tier].map(renderCard)}
            {Array.from({ length: 4 - game.display[tier].length }, (_, i) => <span key={i} className="empty-slot" />)}
          </div>
        ))}
      </main>

      <aside className="specials" aria-label="Legendary and rare">
        {SPECIAL.map((tier) => (
          <div key={tier}>
            {game.display[tier].length ? game.display[tier].map(renderCard) : <span className="empty-slot" />}
          </div>
        ))}
        <ol className="log" aria-live="polite" aria-label="Latest moves">
          {game.log.length === 0 && <li>The table is set.</li>}
          {[...game.log].reverse().map((a) => <li key={a.seq}>{describeAction(game, a)}</li>)}
        </ol>
      </aside>

      <aside className="supply" aria-label="Token supply">
        {[...COLOURS, WILD].map((type) => {
          const chosen = picked.filter((t) => t === type).length;
          const count = game.tokenSupply[type];
          return (
            <button key={type} type="button" data-supply={type}
              className={`${chosen ? 'is-selected' : ''} ${count ? '' : 'is-none'}`}
              disabled={!acting || type === WILD || count === 0}
              onClick={() => pickStone(type)}
              aria-label={`${STONES[type].label}, ${count} left`}>
              <Stone type={type} size={52} stack={count} />
              <b key={count} className="pop">{count}</b>
              {chosen > 0 && <em>+{chosen}</em>}
            </button>
          );
        })}
      </aside>

      <div className={`actions ${you.isTurn ? 'is-active' : ''}`}>
        {renderActions()}
        <MyStrip rules={rules} me={me} returning={discarding ? returning : null} onStone={returnStone} />
      </div>

      <MyArea rules={rules} me={me} acting={acting} payments={you.payments} returning={discarding ? returning : null}
        onStone={returnStone} selectedId={chosenCard?.id} onCard={(card) => choose({ cardId: card.id })} onOpen={() => setViewing(you.id)}>
        {clockFor(you.id)}
      </MyArea>

      {viewed && game.phase !== 'finished' && (
        <PlayerCards rules={rules} player={viewed} isMe={viewed.id === you.id} isTurn={you.isTurn} onClose={closeViewer} />
      )}

      <Flights action={game.lastAction} gameId={game.id} players={game.players} />
      <GameSounds game={game} />
      <TurnBanner game={game} />
      <EvolveMoment action={game.lastAction} gameId={game.id} />

      {game.phase === 'finished' && (
        <div className="overlay" role="dialog" aria-label="Game over">
          <Confetti />
          <div className="panel">
            <h2>{winners.length > 1 ? `${winners.slice(0, -1).join(', ')} and ${winners[winners.length - 1]} win!`
              : winners[0] === 'You' ? 'You win!' : `${winners[0]} wins`}</h2>
            <div className="podium" aria-hidden="true">
              {team.map((card, i) => <span key={card.id} style={{ '--i': i }}><Creature image={card.image} moving leapAfter={1.2 + i * 0.25} /></span>)}
            </div>
            <ol className="list ranking">
              {ranking.map((p, i) => (
                <li key={p.id} style={{ '--i': i }}><strong>{p.name}{p.left && ' (left)'}</strong><small>{p.tuckedCount} evolved</small><b>{p.points}</b></li>
              ))}
            </ol>
            {room.host === you.id && room.players.length > 1
              ? <><button className="btn" onClick={onStart}>Play again</button><button className="btn btn-quiet" onClick={onRoom}>Change rules</button></>
              : room.players.length > 1 && <p>The host can start another game.</p>}
            <button className="btn btn-quiet" onClick={onLeave}>Leave</button>
            <TalkButtons />
          </div>
        </div>
      )}
    </div>
  );
}
