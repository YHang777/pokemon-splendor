import React from 'react';
import Creature from './Creature';
import Scene from './Scene';
import Stone from './Stone';
import { STONES, TIERS, sortedCost } from '../theme';

const describe = (card) => [
  card.name,
  `${card.vp || 0} points`,
  `gives ${card.energyBonus || 1} ${STONES[card.ballType].label}`,
  ...sortedCost(card.evolutionCost).map(([t, n]) => `evolves with ${n} ${STONES[t].label} bonuses`),
  `costs ${sortedCost(card.cost).map(([t, n]) => `${n} ${STONES[t].label}`).join(', ')}`
].join(', ');

const Points = ({ n }) => (
  <span className="card-points">
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <path d="M20 1 24.500 7.500 32 5 32.500 13 39 17 35 23.500 38 31 30 32 26.500 39 20 34.500 13.500 39 10 32 2 31 5 23.500 1 17 7.500 13 8 5 15.500 7.500Z"
        fill="#fff" stroke="#2b2f55" strokeWidth="2" strokeLinejoin="round" />
    </svg>
    <b>{n}</b>
  </span>
);

// Each card gets its own point in the idle movement, so they don't move as one.
const offset = (id) => -([...id].reduce((n, c) => (n * 7 + c.charCodeAt(0)) % 50, 0) / 10);

// Without onClick it is only a picture of the card, for previews and lists.
export default function CreatureCard({ card, selected, glow, onClick }) {
  const stone = STONES[card.ballType];
  const special = card.tier === 'rare' || card.tier === 'legendary';
  const Tag = onClick ? 'button' : 'span';
  const props = onClick
    ? { type: 'button', onClick, 'aria-pressed': !!selected, 'data-card': card.id }
    : { role: 'img' };
  return (
    <Tag
      {...props}
      className={`card ${selected ? 'is-selected' : ''} ${glow ? 'is-glowing' : ''} ${special ? 'is-special' : ''}`}
      style={{ '--stone': stone.color, '--deep': stone.deep, '--d': `${offset(card.id)}s` }}
      aria-label={describe(card)}
    >
      <span className="card-face">
        <span className="card-name">{card.name}</span>
        <span className="card-art">
          <Scene type={card.ballType} />
          <Creature image={card.image} />
          <span className="card-bonus">
            {Array.from({ length: card.energyBonus || 1 }, (_, i) => <Stone key={i} type={card.ballType} />)}
          </span>
          {sortedCost(card.evolutionCost).map(([type, n]) => (
            <span key={type} className="card-evolve">▲ {n}<Stone type={type} /></span>
          ))}
          {special && <span className="card-tier" style={{ background: TIERS[card.tier].color }}>{TIERS[card.tier].label}</span>}
          {card.vp > 0 && <Points n={card.vp} />}
        </span>
        <span className="card-cost">
          {sortedCost(card.cost).map(([type, n]) => <span key={type}><b>{n}</b><Stone type={type} /></span>)}
        </span>
      </span>
    </Tag>
  );
}

// A caught card in someone's collection: just the creature and its points.
export function MiniCard({ card, style }) {
  const stone = STONES[card.ballType];
  return (
    <span className="mini" style={{ '--stone': stone.color, ...style }} title={`${card.name}, ${card.vp || 0} points`} data-mini={card.id}>
      <Scene type={card.ballType} />
      <Creature image={card.image} alt={card.name} />
      {card.vp > 0 && <b>{card.vp}</b>}
    </span>
  );
}

export function CardBack({ tier, count, selected, onClick }) {
  const { label, mark, color, dark } = TIERS[tier];
  const Tag = onClick ? 'button' : 'span';
  const props = onClick
    ? { type: 'button', onClick, 'aria-label': `${label} deck, ${count} cards left`, 'data-deck': tier }
    : { title: `Face-down ${label} card` };
  return (
    <Tag {...props} className={`card card-back ${selected ? 'is-selected' : ''} ${count === 0 ? 'is-empty' : ''}`}
      style={{ '--back': color, '--back-dark': dark }}>
      <span className="card-face">
        <svg viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          {Array.from({ length: 28 }, (_, i) => (
            <path key={i} d="M0 8C-7 2-4-6 0-9C4-6 7 2 0 8Z" fill="var(--back-dark)" opacity=".55"
              transform={`translate(${(i % 4) * 28 + (Math.floor(i / 4) % 2) * 14 + 2} ${Math.floor(i / 4) * 22 + 5}) rotate(${i % 2 ? 35 : -35})`} />
          ))}
        </svg>
        <strong>{mark}</strong>
        {onClick && <small>{count} left</small>}
      </span>
    </Tag>
  );
}
