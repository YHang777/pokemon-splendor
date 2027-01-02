import React from 'react';
import SoundMenu from './components/SoundMenu';
import Stone from './components/Stone';
import { COLOURS, WILD } from './theme';
import { Scene } from './tidehaven/Pieces';

export default function Home({ onPick }) {
  return (
    <div className="lobby home">
      <div className="lobby-sound"><SoundMenu /></div>
      <div className="brand"><h1>Board Games</h1><p>Pick a game and play with friends, or against the computer.</p></div>
      <div className="home-games">
        <button type="button" className="panel" onClick={() => onPick('splendor')}>
          <span className="home-art home-balls">{[...COLOURS, WILD].map((type) => <Stone key={type} type={type} size={52} />)}</span>
          <strong>Pokemon Splendor</strong>
          <span>Collect Poké Balls, catch Pokémon and evolve your team.</span>
          <small>2 to 6 players</small>
        </button>
        <button type="button" className="panel" onClick={() => onPick('tidehaven')}>
          <span className="home-art"><Scene /></span>
          <strong>Tidehaven</strong>
          <span>Settle the islands, trade goods and sail to new shores.</span>
          <small>2 to 6 players · 6 maps</small>
        </button>
      </div>
    </div>
  );
}
