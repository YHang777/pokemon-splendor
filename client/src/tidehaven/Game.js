import React, { useEffect, useRef, useState } from 'react';
import { Confetti, TurnBanner, TurnClock } from '../components/Motion';
import { TalkButtons, VoiceMark } from '../components/Talk';
import { play } from '../sound';
import Board from './Board';
import useMedia from './useMedia';
import { Building, Die, Good, Goods, Route } from './Pieces';
import { HowTo } from './Room';
import { CARD, GOOD, GOODS, MAPS, NAME, PIECE, SEATS, sum } from './theme';

const words = (goods) => Object.entries(goods).filter(([, n]) => n > 0).map(([good, n]) => `${n} ${GOOD[good].label}`).join(', ');

function describe(game, a) {
  const name = (id) => (id === game.you.id ? 'you' : game.players.find((p) => p.id === id)?.name);
  const starting = (id) => (id === game.you.id ? 'You' : name(id));
  const who = starting(a.playerId);
  const late = { timeout: ' (time ran out)', away: ' (away)' }[a.reason] || '';
  switch (a.type) {
    case 'roll': {
      const got = Object.entries(a.gains || {}).map(([id, goods]) => `${starting(id)} got ${words(goods)}`).join('. ');
      const lost = Object.entries(a.losses || {}).map(([id, n]) => `${starting(id)} lost ${n}`).join('. ');
      if (a.number === 7) return `${who} rolled 7${late}. Storm!${lost && ` ${lost}.`}`;
      return `${who} rolled ${a.number}${late}. ${got ? `${got}.` : 'Nobody got anything.'}`;
    }
    case 'storm': return `${who} moved the storm${a.victim ? ` and took a good from ${name(a.victim)}` : ''}${late}.`;
    case 'build': return `${who} built a ${a.piece}${late}.`;
    case 'buy_card': return `${who} bought a discovery card.`;
    case 'play_card': return `${who} played ${CARD[a.card].label}${a.good ? ` and got ${a.count} ${GOOD[a.good].label}` : ''}.`;
    case 'bank_trade': return `${who} gave the bank ${a.rate} ${GOOD[a.give].label} for 1 ${GOOD[a.get].label}.`;
    case 'offer': return `${who} offered ${words(a.give)} for ${words(a.get)}.`;
    case 'trade': return `${who} gave ${name(a.with)} ${words(a.give)} for ${words(a.get)}.`;
    default: return `${who} ended the turn.`;
  }
}

const EFFECT = { roll: 'take', storm: 'reserve', buy_card: 'reserve', play_card: 'reserve', bank_trade: 'take', trade: 'take', offer: 'note' };
function Sounds({ game }) {
  const { you, turn, phase, lastAction, id } = game;
  const seen = useRef({ id, seq: lastAction?.seq, turn: you.isTurn ? turn : null, phase });
  useEffect(() => {
    const last = seen.current;
    seen.current = { id, seq: lastAction?.seq, turn: you.isTurn ? turn : null, phase };
    const moved = lastAction && last.id === id && lastAction.seq !== last.seq;
    if (moved && lastAction.type === 'build') play(['camp', 'town'].includes(lastAction.piece) ? 'catch' : 'reserve');
    else if (moved && EFFECT[lastAction.type]) play(EFFECT[lastAction.type]);
    if (phase === 'finished' && last.phase !== 'finished') play(game.winnerIds.includes(you.id) ? 'win' : 'lose', { wait: 0.8 });
    else if (phase === 'playing' && you.isTurn && (last.turn !== turn || last.id !== id)) play('turn', { wait: 0.4 });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game]);
  return null;
}

// Tapping a good adds one; the minus takes one away.
const Picker = ({ label, value, most, onChange, hint }) => (
  <div className="isle-picker" role="group" aria-label={label}>
    <span>{label}</span>
    {GOODS.map((good) => {
      const n = value[good] || 0;
      const set = (next) => onChange(Object.fromEntries(Object.entries({ ...value, [good]: next }).filter(([, count]) => count > 0)));
      return (
        <div key={good} className={n ? 'is-on' : ''}>
          <button type="button" aria-label={`${label}: add ${GOOD[good].label}`} disabled={n >= most(good)} onClick={() => set(n + 1)}><Good type={good} size={28} /><b>{n}</b></button>
          {n > 0 ? <button type="button" className="less" aria-label={`${label}: remove ${GOOD[good].label}`} onClick={() => set(n - 1)}>−</button> : <small>{hint?.(good)}</small>}
        </div>
      );
    })}
  </div>
);

const Icon = ({ piece, color }) => (
  <svg viewBox="-16 -17 32 30" width="30" height="28" aria-hidden="true">
    {(piece === 'trail' || piece === 'boat') && <Route kind={piece} a={[-10, 0]} b={[10, 0]} color={color} />}
    {(piece === 'camp' || piece === 'town') && <Building kind={piece} color={color} />}
    {piece === 'card' && <g stroke="#2b2f55" strokeWidth="2" strokeLinejoin="round"><rect x="-9" y="-13" width="18" height="24" rx="3" fill="#8b7bf0" /><path d="m0-8 2 5 5 0-4 3 2 5-5-3-5 3 2-5-4-3 5 0Z" fill="#ffd23f" strokeWidth="1.300" /></g>}
  </svg>
);

export default function Game({ game, room, send, onStart, onRoom, onLeave }) {
  const { you, step, players, offer } = game;
  const [mode, setMode] = useState(null); // a piece to build, 'trade', 'cards', 'bounty' or 'fair'
  const [chosen, setChosen] = useState(null);
  const [giving, setGiving] = useState({});
  const [getting, setGetting] = useState({});
  const [help, setHelp] = useState(false);
  const compact = useMedia('(max-width: 900px), (max-height: 520px)'); // your own score moves beside your goods
  const clear = () => { setMode(null); setChosen(null); setGiving({}); setGetting({}); };
  // Start fresh whenever the turn or its step changes, or after a move of yours.
  const mine = game.lastAction?.playerId === you.id ? game.lastAction.seq : null;
  useEffect(clear, [game.id, game.turn, step, mine]);

  const colorOf = (id) => SEATS[players.findIndex((p) => p.id === id)];
  const me = players.find((p) => p.id === you.id);
  const current = players.find((p) => p.id === game.currentPlayerId);
  const playing = game.phase === 'playing';

  let piece = null; // what is being placed now
  if (playing && you.spots) {
    if (step === 'camp') piece = 'camp';
    else if (step === 'route') piece = mode === 'boat' || !you.spots.trail.length ? 'boat' : 'trail';
    else if (you.spots[mode]) piece = mode;
  }
  let spots = null;
  if (piece) spots = { kind: piece === 'trail' || piece === 'boat' ? 'path' : 'corner', ids: you.spots[piece], label: `Place for a ${piece}` };
  else if (you.victims) spots = { kind: 'tile', ids: Object.keys(you.victims), label: 'Send the storm to tile' };
  const isReady = !!chosen && !!spots && spots.ids.includes(chosen);

  const build = <button className="btn" disabled={!isReady} onClick={() => send({ type: 'build', piece, at: chosen })}>{isReady ? `Build ${piece} here` : 'Choose a place'}</button>;
  const cancel = <button className="btn btn-quiet" onClick={clear}>Cancel</button>;

  const renderOffer = () => {
    if (offer.from === you.id) {
      return (
        <>
          <p>You offer <Goods goods={offer.give} /> for <Goods goods={offer.get} /></p>
          {players.filter((p) => p.id !== you.id && !p.left).map((p) => (offer.yes.includes(p.id)
            ? <button key={p.id} className="btn" onClick={() => send({ type: 'accept', with: p.id })}>Trade with {p.name}</button>
            : <span key={p.id} className="isle-reply">{p.name}: {offer.no.includes(p.id) ? 'no' : 'thinking…'}</span>))}
          <button className="btn btn-quiet" onClick={() => send({ type: 'cancel_offer' })}>Withdraw</button>
        </>
      );
    }
    const can = Object.entries(offer.get).every(([good, n]) => you.goods[good] >= n);
    const agreed = offer.yes.includes(you.id);
    return (
      <>
        <p><strong>{current.name}</strong> gives <Goods goods={offer.give} /> for your <Goods goods={offer.get} /></p>
        {!me.left && agreed && <span className="isle-reply">You said yes. {current.name} decides.</span>}
        {!me.left && !agreed && <button className="btn" disabled={!can} onClick={() => send({ type: 'answer_offer', yes: true })}>{can ? 'Yes, trade' : "You don't have that"}</button>}
        {!me.left && !offer.no.includes(you.id) && <button className="btn btn-quiet" onClick={() => send({ type: 'answer_offer', yes: false })}>No</button>}
      </>
    );
  };

  const renderTrade = () => {
    const give = Object.keys(giving);
    const get = Object.keys(getting);
    const clash = give.some((good) => getting[good]);
    const forBank = give.length === 1 && get.length === 1 && !clash && getting[get[0]] === 1 && giving[give[0]] === you.rates[give[0]];
    return (
      <div className="isle-trade">
        <Picker label="You give" value={giving} onChange={setGiving} most={(good) => Math.min(8 - sum(giving) + (giving[good] || 0), you.goods[good])} hint={(good) => `bank ${you.rates[good]}:1`} />
        <Picker label="You get" value={getting} onChange={setGetting} most={(good) => 8 - sum(getting) + (getting[good] || 0)} />
        <div>
          <button className="btn" disabled={!give.length || !get.length || clash} onClick={() => send({ type: 'offer', give: giving, get: getting })}>Ask players</button>
          <button className="btn" disabled={!forBank || game.bank[get[0]] < 1} onClick={() => send({ type: 'bank_trade', give: give[0], get: get[0] })}>Trade with bank</button>
          {cancel}
        </div>
      </div>
    );
  };

  const startCard = (card) => {
    if (card === 'bounty' || card === 'fair') { setMode(card); setGetting({}); } else send({ type: 'play_card', card });
  };
  const renderCards = () => (
    <div className="isle-cards">
      {[...new Set([...you.cards, ...you.fresh])].map((card) => {
        const old = you.cards.filter((c) => c === card).length;
        const count = old + you.fresh.filter((c) => c === card).length;
        const canPlay = old > 0 && !you.cardPlayed && (step === 'main' || card === 'keeper');
        return (
          <div key={card}>
            <strong>{CARD[card].label}{count > 1 && ` ×${count}`}</strong><small>{CARD[card].text}</small>
            {card !== 'landmark' && <button className="btn btn-small" disabled={!canPlay} onClick={() => startCard(card)}>{old === 0 ? 'Next turn' : you.cardPlayed ? 'One each turn' : canPlay ? 'Play' : 'Roll first'}</button>}
          </div>
        );
      })}
      {cancel}
    </div>
  );

  const held = you.cards.length + you.fresh.length;
  const cardButton = held > 0 && <button className="btn btn-quiet" onClick={() => setMode('cards')}>Cards ({held})</button>;

  const renderActions = () => {
    if (!playing) return <p>The game is over.</p>;
    if (offer) return renderOffer();
    if (!you.isTurn) return <p><strong>{current.name}</strong> is {{ camp: 'placing a camp', route: 'placing a trail', roll: 'about to roll', storm: 'moving the storm' }[step] || 'trading and building'}<span className="dots"><i>.</i><i>.</i><i>.</i></span></p>;
    if (step === 'camp') return <><p><strong>Place a camp.</strong> Look for likely numbers (6 and 8) and different goods.</p>{build}</>;
    if (step === 'route') {
      return (
        <>
          <p><strong>Now a {piece}</strong> beside that camp.</p>
          {build}
          {you.spots.trail.length > 0 && you.spots.boat.length > 0 && <button className="btn btn-quiet" onClick={() => { setChosen(null); setMode(piece === 'boat' ? 'trail' : 'boat'); }}>Use a {piece === 'boat' ? 'trail' : 'boat'}</button>}
        </>
      );
    }
    if (step === 'storm') {
      if (!isReady) return <p><strong>Move the storm.</strong> Tap a tile to stop it giving goods.</p>;
      const victims = you.victims[chosen];
      return (
        <>
          <p>{victims.length ? 'Take a good from:' : 'Nobody there has goods to take.'}</p>
          {victims.map((id) => <button key={id} className="btn" onClick={() => send({ type: 'move_storm', tile: chosen, victim: id })}>{players.find((p) => p.id === id).name}</button>)}
          {victims.length === 0 && <button className="btn" onClick={() => send({ type: 'move_storm', tile: chosen })}>Move it here</button>}
        </>
      );
    }
    if (mode === 'cards') return renderCards();
    if (step === 'roll') return <><p><strong>Your turn.</strong></p>{cardButton}<button className="btn btn-big" onClick={() => send({ type: 'roll' })}>Roll the dice</button></>;
    if (mode === 'trade') return renderTrade();
    if (mode === 'bounty') {
      return (
        <div className="isle-trade">
          <Picker label="Take two" value={getting} onChange={setGetting} most={(good) => Math.min(2 - sum(getting) + (getting[good] || 0), game.bank[good])} />
          <div><button className="btn" disabled={sum(getting) !== 2} onClick={() => send({ type: 'play_card', card: 'bounty', goods: getting })}>Take them</button>{cancel}</div>
        </div>
      );
    }
    if (mode === 'fair') {
      return <><p>Ask everyone for:</p>{GOODS.map((good) => <button key={good} className="btn btn-quiet" onClick={() => send({ type: 'play_card', card: 'fair', good })}><Good type={good} />{GOOD[good].label}</button>)}{cancel}</>;
    }
    if (piece) return <><p><strong>{PIECE[piece]}</strong>{you.freeRoutes > 0 && ` · ${you.freeRoutes} free`}</p>{build}{cancel}</>;
    return (
      <>
        <div className="isle-build">
          {['trail', 'boat', 'camp', 'town', 'card'].filter((kind) => kind !== 'boat' || game.sea).map((kind) => {
            const left = kind === 'card' ? game.deckCount : you.left[kind];
            const open = kind === 'card' || you.spots[kind].length > 0;
            const why = !left ? 'None left' : !open ? 'No place for it yet' : !you.affords[kind] ? 'You need more goods' : '';
            return (
              <button key={kind} type="button" disabled={!!why} title={why || undefined} onClick={() => (kind === 'card' ? send({ type: 'buy_card' }) : setMode(kind))}>
                <Icon piece={kind} color={colorOf(you.id)} /><strong>{PIECE[kind]}</strong>
                {you.freeRoutes > 0 && (kind === 'trail' || kind === 'boat') ? <span>Free: {you.freeRoutes}</span> : <Goods goods={game.costs[kind]} size={17} />}
              </button>
            );
          })}
        </div>
        <div className="isle-more">
          <button className="btn btn-quiet" disabled={sum(you.goods) === 0} onClick={() => setMode('trade')}>Trade</button>
          {cardButton}
          <button className="btn" onClick={() => send({ type: 'end_turn' })}>End turn</button>
        </div>
      </>
    );
  };

  const renderScores = (p) => (
    <small>
      <span>{p.goodsCount} goods</span><span>{p.cardCount} cards</span>
      <span className={p.hasRoute ? 'is-best' : ''} title={p.hasRoute ? 'Longest route: 2 points' : 'Longest route'}>route {p.route}</span>
      <span className={p.hasKeepers ? 'is-best' : ''} title={p.hasKeepers ? 'Most Storm Keepers: 2 points' : 'Storm Keepers played'}>keepers {p.keepers}</span>
    </small>
  );
  const renderClock = (p) => p.id === current.id && <TurnClock game={game} turnSeconds={room.turnSeconds} />;
  const ranking = [...players].sort((a, b) => game.winnerIds.includes(b.id) - game.winnerIds.includes(a.id) || a.left - b.left || b.points - a.points);
  const winners = ranking.filter((p) => game.winnerIds.includes(p.id)).map((p) => (p.id === you.id ? 'You' : p.name));

  return (
    <div className="isle-table">
      <header className="isle-top">
        <div className="topbar-title"><h1>{NAME}</h1><p>{MAPS[game.rules.map][0]} · First to {game.rules.targetPoints}</p></div>
        <button className="round-btn" aria-label="How to play" onClick={() => setHelp(true)}><b>?</b></button>
        <TalkButtons />
        <button className="btn btn-quiet leave" onClick={onLeave} aria-label="Leave">
          <span>Leave</span>
          <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h10v4h-2.500V5.500h-5v13h5V17H14v4H4Zm12 4.500L21 12l-5 4.500V13.500H9.500v-3H16Z" /></svg>
        </button>
      </header>

      <ul className="isle-players" aria-label="Players">
        {players.filter((p) => !compact || p.id !== you.id).map((p) => (
          <li key={p.id} className={`${p.id === current.id && playing ? 'is-active' : ''} ${p.left ? 'is-left' : ''}`}>
            <i className="seat-color" style={{ background: colorOf(p.id) }} />
            <strong>{p.id === you.id ? `${p.name} (you)` : p.name}</strong>
            <VoiceMark id={p.id} />
            {renderClock(p)}
            <b className="isle-points" title="Points">{p.points}</b>
            {p.left ? <small>Left the game</small> : renderScores(p)}
          </li>
        ))}
      </ul>

      <main className="isle-map">
        <Board game={game} colorOf={colorOf} spots={spots} chosen={chosen} onPick={setChosen} />
        {game.dice && <div className="isle-dice" key={`${game.turn}-${step === 'roll'}`} role="img" aria-label={`Dice: ${game.dice[0]} and ${game.dice[1]}`}><Die n={game.dice[0]} /><Die n={game.dice[1]} /></div>}
      </main>

      <ol className="isle-log" aria-live="polite" aria-label="Latest moves">
        {game.log.length === 0 && <li>A new map. Who will settle it?</li>}
        {[...game.log].reverse().map((a) => <li key={a.seq}>{describe(game, a)}</li>)}
      </ol>

      <section className={`isle-hand ${you.isTurn || offer ? 'is-active' : ''}`}>
        {compact && me && (
          <div className="isle-me">
            <i className="seat-color" style={{ background: colorOf(you.id) }} />
            <strong>You</strong>{renderScores(me)}{playing && renderClock(me)}
            <b className="isle-points" title="Points">{me.points}<small>/{game.rules.targetPoints}</small></b>
          </div>
        )}
        <div className="isle-goods" aria-label="Your goods">
          {GOODS.map((good) => <span key={good} className={you.goods[good] ? '' : 'is-none'} style={{ '--good': GOOD[good].color }}><Good type={good} size={28} /><b key={you.goods[good]} className="pop">{you.goods[good]}</b><small>{GOOD[good].label}</small></span>)}
        </div>
        <div className="isle-actions">{renderActions()}</div>
      </section>

      <Sounds game={game} />
      <TurnBanner game={game} />
      {help && (
        <div className="viewer" role="dialog" aria-label="How to play" onClick={(e) => { if (e.target === e.currentTarget) setHelp(false); }}>
          <div className="viewer-panel"><header><h2>How to play</h2><button className="btn btn-quiet" autoFocus onClick={() => setHelp(false)}>Close</button></header><div className="viewer-body isle-help"><HowTo rules={game.rules} /></div></div>
        </div>
      )}
      {!playing && (
        <div className="overlay" role="dialog" aria-label="Game over">
          <Confetti />
          <div className="panel">
            <h2>{winners.length > 1 ? `${winners.join(' and ')} win!` : winners[0] === 'You' ? 'You win!' : `${winners[0]} wins`}</h2>
            <ol className="list ranking">{ranking.map((p, i) => <li key={p.id} style={{ '--i': i }}><strong>{p.name}{p.left && ' (left)'}</strong><b>{p.points}</b></li>)}</ol>
            {room.host === you.id && room.players.length > 1
              ? <><button className="btn" onClick={onStart}>Play again</button><button className="btn btn-quiet" onClick={onRoom}>Change rules</button></>
              : room.players.length > 1 && <p>The host can start another game.</p>}
            <button className="btn btn-quiet" onClick={onLeave}>Leave</button>
          </div>
        </div>
      )}
    </div>
  );
}
