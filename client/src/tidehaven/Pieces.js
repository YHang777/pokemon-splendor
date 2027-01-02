import React from 'react';
import { GOOD } from './theme';

const INK = '#2b2f55';
const line = { stroke: INK, strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round' };

const SHAPES = {
  timber: <g {...line}><path d="M5 13 20 7a5 5 0 0 1 4 9L9 23Z" fill="#b9713f" /><ellipse cx="7" cy="18" rx="4" ry="5.200" fill="#f0c795" /><ellipse cx="7" cy="18" rx="1.300" ry="2" fill="none" strokeWidth="1.200" /></g>,
  reed: <g {...line}><path d="M14 27C13 19 10 13 6 9M14 27V6M14 27c1-8 4-13 8-16" fill="none" stroke="#3f7f3d" strokeWidth="3" /><path d="M12 3h4v9h-4ZM4 6l4-1 1 7-3 1ZM20 7l4 1-2 7-3-1Z" fill="#9a6a3c" strokeWidth="1.600" /></g>,
  honey: <g {...line}><path d="M14 3c5 7 9 11 9 16a9 8 0 0 1-18 0c0-5 4-9 9-16Z" fill="#f9b52b" /><path d="M10 17c0 3 1 5 3 6" fill="none" stroke="#fff3c9" strokeWidth="2.500" /></g>,
  fruit: <g {...line}><path d="M14 10c6-4 11 0 10 7-1 6-6 10-10 8-4 2-9-2-10-8-1-7 4-11 10-7Z" fill="#ec5f6e" /><path d="M14 10c0-3 1-5 3-7" fill="none" /><path d="M16 6c3-3 6-2 8-1-2 3-5 4-8 1Z" fill="#6cc069" strokeWidth="1.500" /></g>,
  crystal: <g {...line}><path d="M14 2 22 11 14 27 6 11Z" fill="#97a3ff" /><path d="M6 11h16M14 2l-3 9 3 16 3-16Z" fill="#c9d0ff" strokeWidth="1.300" /></g>
};

export const Good = ({ type, size = 24 }) => (
  <svg className="good" width={size} height={size} viewBox="0 0 28 28" role="img" aria-label={GOOD[type].label}>{SHAPES[type]}</svg>
);

export const Goods = ({ goods, size = 22 }) => (
  <span className="goods-list">{Object.entries(goods).filter(([, n]) => n > 0).map(([type, n]) => <span key={type}><b>{n}</b><Good type={type} size={size} /></span>)}</span>
);

// Buildings, drawn around their own middle for use on the board.
export const Building = ({ kind, color }) => (kind === 'camp'
  ? <g {...line}><path d="M0-10 10 7H-10Z" fill={color} /><path d="M0-3 4 7H-4Z" fill={INK} /><path d="M0-10 2.500-14" fill="none" /></g>
  : <g {...line}><path d="M-12 9V-3l6-6 6 6V-9l6-6 6 6V9Z" fill={color} /><path d="M3 9V2h6v7" fill={INK} /><path d="M-8 1h4v4h-4Z" fill="#fff3c4" strokeWidth="1.300" /></g>);

export function Route({ kind, a, b, color }) {
  const [x, y] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const turn = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  const flat = Math.abs(turn) > 90 ? turn + 180 : turn;
  if (kind === 'trail') {
    return (
      <g transform={`translate(${x} ${y}) rotate(${turn})`}>
        <rect x="-11" y="-3.600" width="22" height="7.200" rx="3.400" fill={color} stroke={INK} strokeWidth="2" />
      </g>
    );
  }
  return (
    <g transform={`translate(${x} ${y}) rotate(${flat})`} {...line}>
      <path d="M-11 1H11L7 7H-7Z" fill={color} /><path d="M0 1V-11L8-1Z" fill="#fff" strokeWidth="1.600" />
    </g>
  );
}

const SPOTS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
export const Die = ({ n }) => (
  <svg className="die" viewBox="-20 -20 40 40" aria-hidden="true">
    <rect x="-17" y="-17" width="34" height="34" rx="8" fill="#fff" {...line} />
    {SPOTS[n].map(([x, y]) => <circle key={`${x}${y}`} cx={x * 9} cy={y * 9} r="3.400" fill={INK} />)}
  </svg>
);

// The picture on the home page and in the lobby.
export const Scene = () => (
  <svg viewBox="0 0 320 170" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="320" height="170" fill="#5cc3e6" />
    <circle cx="262" cy="36" r="17" fill="#fff3b8" />
    {[28, 70, 118, 150].map((y, i) => <path key={y} d={`M${i * 47 + 8} ${y}q8-6 16 0t16 0`} fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="3" strokeLinecap="round" />)}
    {[[112, 62, '#4f9d69'], [164, 62, '#ffdb70'], [86, 107, '#ffae9c'], [138, 107, '#a9c46c'], [190, 107, '#b9bfe8'], [275, 122, '#8fe3dc']].map(([x, y, fill]) => (
      <path key={`${x}-${y}`} d={`M${x} ${y - 30}l26 15v30l-26 15-26-15v-30Z`} fill={fill} stroke="#fff3d6" strokeWidth="4" strokeLinejoin="round" />
    ))}
    <g transform="translate(138 77) scale(1.500)"><Building kind="town" color="#e8453c" /></g>
    <g transform="translate(112 122) scale(1.300)"><Building kind="camp" color="#2f7df6" /></g>
    <g transform="translate(232 106) scale(1.500)"><Route kind="boat" a={[-10, 0]} b={[10, 0]} color="#ff9f1c" /></g>
  </svg>
);
