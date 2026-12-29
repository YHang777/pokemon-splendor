import React, { useEffect, useRef, useState } from 'react';
import Creature from './Creature';
import { play } from '../sound';

const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
// Some things are drawn twice, for wide and narrow screens. Use the one on show.
const find = (selector) => [...document.querySelectorAll(selector)].find((node) => node.getClientRects().length > 0);

const centre = (r) => [r.left + r.width / 2, r.top + r.height / 2];

// Moves a copy of something across the screen, then removes it.
function fly(copy, from, to, { delay = 0, duration = 620, land } = {}) {
  ['data-card', 'data-deck', 'data-held'].forEach((name) => copy.removeAttribute(name));
  copy.setAttribute('aria-hidden', 'true');
  copy.classList.add('flying');
  Object.assign(copy.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
  document.body.appendChild(copy);
  const [x, y] = centre(to).map((value, i) => value - centre(from)[i]);
  const scale = Math.max(0.2, Math.min(1, Math.min(to.width, 120) / from.width));
  copy.animate([
    { transform: 'none', opacity: 1 },
    { transform: `translate(${x * 0.3}px, ${y * 0.3 - 40}px) scale(1.12) rotate(-4deg)`, opacity: 1, offset: 0.35 },
    { transform: `translate(${x}px, ${y}px) scale(${scale})`, opacity: 0.7 }
  ], { duration, delay, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'both' });
  setTimeout(() => { copy.remove(); land?.(); }, delay + duration);
}

function addPiece(className, x, y, text) {
  const node = document.createElement('span');
  node.className = className;
  node.setAttribute('aria-hidden', 'true');
  node.textContent = text;
  Object.assign(node.style, { left: `${x}px`, top: `${y}px` });
  document.body.appendChild(node);
  return node;
}

function burst(rect, count = 10) {
  const [x, y] = centre(rect);
  for (let i = 0; i < count; i += 1) {
    const star = addPiece('burst', x, y, '★');
    const angle = (i / count) * Math.PI * 2;
    const reach = 46 + (i % 3) * 18;
    star.animate([
      { transform: 'translate(-50%, -50%) scale(.3)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(angle) * reach}px), calc(-50% + ${Math.sin(angle) * reach}px)) scale(${1 + (i % 2) * 0.5}) rotate(140deg)`, opacity: 0 }
    ], { duration: 650, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'both' });
    setTimeout(() => star.remove(), 650);
  }
}

function floatPoints(playerId, gained) {
  const rect = find(`[data-player="${playerId}"] .score`)?.getBoundingClientRect();
  if (!rect) return;
  const label = addPiece('points-gained', rect.left + rect.width / 2, rect.top, `+${gained}`);
  label.animate([
    { transform: 'translate(-50%, 10px) scale(.4)', opacity: 0 },
    { transform: 'translate(-50%, 0) scale(1.4)', opacity: 1, offset: 0.25 },
    { transform: 'translate(-50%, 0) scale(1)', opacity: 1, offset: 0.7 },
    { transform: 'translate(-50%, -14px) scale(1)', opacity: 0 }
  ], { duration: 1300, fill: 'both' });
  setTimeout(() => label.remove(), 1300);
}

// Flies whatever changed hands: cards to their new owner, and stones between
// the supply and the players. It has to be a class: getSnapshotBeforeUpdate
// sees the table before React changes it.
export class Flights extends React.Component {
  getSnapshotBeforeUpdate(prev) {
    const { action, gameId } = this.props;
    if (!action?.type || gameId !== prev.gameId || action.seq === prev.action?.seq || calm()) return null;
    let node = null;
    if (action.cardId) node = find(`[data-card="${action.cardId}"]`) || find(`[data-mini="${action.cardId}"]`);
    else if (action.type === 'reserve') node = find(`[data-deck="${action.tier}"]`);
    return node && { rect: node.getBoundingClientRect(), copy: node.cloneNode(true) };
  }

  componentDidUpdate(prev, state, card) {
    const { action, gameId, players } = this.props;
    if (players === prev.players || gameId !== prev.gameId || calm() || !document.body.animate) return;
    if (card) {
      const goal = find(`[data-mini="${action.cardId}"]`) || find(`.mine [data-card="${action.cardId}"]`)
        || find(`[data-player="${action.playerId}"]`);
      const celebrate = action.type === 'catch' || action.type === 'evolve';
      if (goal) {
        const to = goal.getBoundingClientRect();
        fly(card.copy, card.rect, to, { land: celebrate ? () => burst(to) : undefined });
      }
    }
    players.forEach((player) => {
      const before = prev.players.find(({ id }) => id === player.id);
      if (!before) return;
      this.moveStones(player, before);
      const gained = player.points - before.points;
      if (gained > 0) setTimeout(() => floatPoints(player.id, gained), 560);
    });
  }

  moveStones(player, before) {
    let order = 0;
    Object.keys(player.tokens).forEach((type) => {
      const change = player.tokens[type] - before.tokens[type];
      const held = find(`[data-player="${player.id}"] [data-held="${type}"] .stone`);
      const pile = find(`[data-supply="${type}"] .stone`);
      if (!change || !held || !pile) return;
      const mine = held.getBoundingClientRect();
      const [x, y] = centre(pile.getBoundingClientRect());
      const supply = { left: x - 21, top: y - 23, width: 42, height: 45 };
      for (let i = 0; i < Math.min(3, Math.abs(change)); i += 1) {
        const [from, to] = change > 0 ? [supply, mine] : [mine, supply];
        fly(held.cloneNode(true), from, to, { delay: order * 70, duration: 560 });
        order += 1;
      }
    });
  }

  render() { return null; }
}

const EFFECT = { take: 'take', reserve: 'reserve', catch: 'catch', evolve: 'evolve' };

// Plays what just happened. Nothing plays for a game you have just opened.
export function GameSounds({ game }) {
  const { you, turn, id, phase, lastAction } = game;
  const seen = useRef({ id, seq: lastAction?.seq, turn: you.isTurn ? turn : null, phase });
  useEffect(() => {
    const last = seen.current;
    seen.current = { id, seq: lastAction?.seq, turn: you.isTurn ? turn : null, phase };
    const moved = lastAction && lastAction.seq !== last.seq && last.id === id;
    if (moved && EFFECT[lastAction.type]) play(EFFECT[lastAction.type], { count: lastAction.tokens?.length });
    const busy = moved ? { evolve: 2.9, catch: 1.6 }[lastAction.type] || 0.7 : 0;
    if (phase === 'finished' && last.phase !== 'finished') play(game.winnerIds.includes(you.id) ? 'win' : 'lose', { wait: busy });
    else if (phase === 'playing' && you.isTurn && (last.turn !== turn || last.id !== id)) play('turn', { wait: busy });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game]);
  return null;
}

// Slides in when your turn starts, after any evolution has finished showing.
export function TurnBanner({ game }) {
  const { you, turn, id, phase } = game;
  if (!you.isTurn || phase !== 'playing') return null;
  const wait = game.lastAction?.type === 'evolve' ? 2.9 : 0.35;
  return <div className="turn-banner" key={`${id}-${turn}`} style={{ '--wait': `${wait}s` }} aria-hidden="true"><strong>Your turn!</strong></div>;
}

const PAPER = ['#ff5a4f', '#4ba3ff', '#ff8cc0', '#ffd23f', '#a875f0', '#5fd08a'];
export const Confetti = () => (
  <div className="confetti" aria-hidden="true">
    {Array.from({ length: 60 }, (_, i) => (
      <i key={i} style={{
        left: `${(i * 37) % 100}%`,
        background: PAPER[i % PAPER.length],
        '--sway': `${((i * 53) % 160) - 80}px`,
        animationDuration: `${2.6 + ((i * 7) % 20) / 10}s`,
        animationDelay: `${((i * 13) % 30) / 10}s`
      }} />
    ))}
  </div>
);

// Pokémon that peek into the menu: from behind the hills and past the edges.
const PEEKERS = [['bulbasaur', 'hill-left'], ['snorlax', 'hill-right'], ['squirtle', 'left'], ['gengar', 'right'], ['gastly', 'top'], ['eevee', 'low']];

export const Sky = ({ peekers }) => (
  <div className="sky" aria-hidden="true">
    {[0, 1, 2].map((i) => (
      <svg key={i} viewBox="0 0 120 50"><path d="M20 46a16 16 0 0 1 2-32 24 24 0 0 1 44-4 18 18 0 0 1 30 12 12 12 0 0 1 4 24Z" fill="#fff" /></svg>
    ))}
    {peekers && PEEKERS.map(([name, place]) => (
      <span key={name} className={`peeker peeker-${place}`}><i><Creature image={`${name}.png`} /></i></span>
    ))}
    <div className="hills" />
  </div>
);

export function EvolveMoment({ action, gameId }) {
  const [shown, setShown] = useState(null);
  const key = action?.type === 'evolve' ? `${gameId}-${action.seq}` : null;
  useEffect(() => {
    if (key) setShown({ ...action, key });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  // Separate from the effect above, so the next player's move can't cancel it.
  useEffect(() => {
    if (!shown) return undefined;
    const timer = setTimeout(() => setShown(null), 3000);
    return () => clearTimeout(timer);
  }, [shown]);
  if (!shown) return null;
  return (
    <div className="evolve-moment" key={shown.key} aria-hidden="true">
      <i className="light" />
      <i className="glow" />
      <div className="sparkles">
        {Array.from({ length: 26 }, (_, i) => (
          <i key={i} style={{
            left: `${(i * 61) % 100}%`,
            '--s': `${5 + ((i * 7) % 5) * 2}px`,
            '--sway': `${((i * 37) % 60) - 30}px`,
            animationDelay: `${((i * 13) % 26) / 13}s`,
            animationDuration: `${1.5 + ((i * 11) % 10) / 9}s`
          }} />
        ))}
      </div>
      <span className="from"><Creature image={shown.images[0]} moving /></span>
      <span className="to"><Creature image={shown.images[1]} moving leapAfter={1.5} /></span>
      <i className="flash" />
      <strong>{shown.from} evolved into {shown.card}!</strong>
    </div>
  );
}

export function TurnClock({ game, turnSeconds }) {
  const [now, setNow] = useState(Date.now());
  const endsAt = game.turnEndsIn == null ? null : game.receivedAt + game.turnEndsIn;
  useEffect(() => {
    if (!endsAt) return undefined;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [endsAt]);
  const seconds = endsAt && game.phase === 'playing' ? Math.ceil((endsAt - now) / 1000) : 0;
  const hurry = game.you.isTurn && seconds > 0 && seconds <= 5;
  useEffect(() => { if (hurry) play('tick'); }, [hurry, seconds]);
  if (!endsAt || game.phase !== 'playing') return null;
  const left = Math.max(0, endsAt - now);
  const part = Math.min(1, left / (turnSeconds * 1000));
  return (
    <span className={`clock ${left < 10500 ? 'is-low' : ''}`} role="timer" aria-label={`${Math.ceil(left / 1000)} seconds left`}>
      <svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" /><circle cx="20" cy="20" r="17" pathLength="1" strokeDasharray={`${part} 1`} /></svg>
      <b>{Math.ceil(left / 1000)}</b>
    </span>
  );
}
