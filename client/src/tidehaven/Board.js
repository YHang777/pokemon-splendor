import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import useMedia from './useMedia';
import { Building, Good, Route } from './Pieces';
import { GOOD, LAND } from './theme';

const SIDE = 40;
// Wide maps are turned a quarter on an upright phone, to fill the screen.
const Turned = createContext(false);
const placeOn = (turned) => (id) => {
  const [x, y] = id.split(',').map(Number);
  return turned ? [-y * 0.5 * SIDE, x * 0.866 * SIDE] : [x * 0.866 * SIDE, y * 0.5 * SIDE];
};
const middle = ([a, b]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const hex = (r, turned) => [[0, -1], [0.866, -0.5], [0.866, 0.5], [0, 1], [-0.866, 0.5], [-0.866, -0.5]].map(([x, y]) => (turned ? [-y, x] : [x, y])).map(([x, y]) => `${(x * r).toFixed(1)},${(y * r).toFixed(1)}`).join(' ');
const pips = (n) => 6 - Math.abs(7 - n);

const DRAWN = {
  grove: <path d="M-20-8-12-25-4-8ZM4-10 12-27 20-10ZM-6-16 1-31 8-16Z" />,
  marsh: <path d="M-18-9q5-5 9 0t9 0 9 0M-13-18q5-5 9 0t9 0 9 0M-8-27q4-4 8 0t8 0" fill="none" stroke="#839f48" strokeWidth="3" strokeLinecap="round" />,
  meadow: <>{[[-15, -13], [0, -24], [15, -13], [-2, -12]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`}><circle r="5" fill="#fff" /><circle r="2.300" fill="#f2a91e" /></g>)}</>,
  orchard: <>{[[-13, -16], [3, -24], [15, -13]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`}><circle r="7" fill="#6fb56b" /><circle cx="-2" cy="1" r="2" fill="#ec3f52" /><circle cx="3" cy="-2" r="2" fill="#ec3f52" /></g>)}</>,
  peaks: <><path d="M-22-7-9-28 2-7ZM-2-7 11-24 22-7Z" /><path d="M-13-21.500-9-28-5-21.500-9-19ZM7.500-19 11-24 14.500-19 11-17Z" fill="#fff" /></>,
  dunes: <path d="M-22-4q11-12 22 0 11-12 22 0M-12-15q11-10 22 0" fill="none" stroke="#d3bd8b" strokeWidth="3" strokeLinecap="round" />,
  springs: <><ellipse cx="0" cy="-10" rx="17" ry="7" fill="#e6fffb" /><path d="M-8-16q-4-5 0-9M0-17q-4-6 0-11M8-16q-4-5 0-9" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" /></>
};

const Tile = ({ tile, rolled }) => {
  const turned = useContext(Turned);
  const [x, y] = placeOn(turned)(tile.id);
  if (tile.land === 'sea') return <polygon points={hex(SIDE - 1.5, turned)} transform={`translate(${x} ${y})`} className="tile-sea" />;
  const { label, fill, edge, good } = LAND[tile.land];
  const gives = good ? `gives ${GOOD[good].label}` : tile.land === 'springs' ? 'gives whatever you have least of' : 'gives nothing';
  return (
    <g transform={`translate(${x} ${y})`} className={rolled ? 'tile is-rolled' : 'tile'}>
      <title>{`${label}, ${gives}${tile.number ? `, on a ${tile.number}` : ''}`}</title>
      <polygon points={hex(SIDE, turned)} fill="#fff3d6" stroke="#fff3d6" strokeWidth="7" strokeLinejoin="round" />
      <polygon points={hex(SIDE - 2, turned)} fill={fill} />
      <g fill={edge}>{DRAWN[tile.land]}</g>
      {tile.number && (
        <g transform="translate(0 11)" className={tile.number === 6 || tile.number === 8 ? 'number is-likely' : 'number'}>
          <circle r="13" />
          <text y="3.500">{tile.number}</text>
          {Array.from({ length: pips(tile.number) }, (_, i) => <circle key={i} className="pip" cx={(i - (pips(tile.number) - 1) / 2) * 3.6} cy="8" r="1.300" />)}
        </g>
      )}
    </g>
  );
};

const Port = ({ port }) => {
  const place = placeOn(useContext(Turned));
  const [a, b] = port.path.split('|').map(place);
  const [x, y] = middle([a, b]);
  const sea = place(port.sea);
  const [px, py] = [x + (sea[0] - x) * 0.62, y + (sea[1] - y) * 0.62];
  return (
    <g>
      <title>{port.kind === 'any' ? 'Port: 3 of one good for 1 of another' : `Port: 2 ${GOOD[port.kind].label} for 1 of another`}</title>
      <path d={`M${a}L${px},${py}L${b}`} fill="none" stroke="#9a6a3c" strokeWidth="4" strokeLinejoin="round" strokeDasharray="5 3" />
      <g transform={`translate(${px} ${py})`}>
        <circle r="13.500" fill="#fffdf4" stroke="#2b2f55" strokeWidth="2" />
        {port.kind === 'any' ? <text className="port-any" y="4">3:1</text>
          : <><g transform="translate(-8.500 -12)"><Good type={port.kind} size={17} /></g><text className="port-rate" y="11">2:1</text></>}
      </g>
    </g>
  );
};

// A place to tap. Works with the keyboard too.
const Spot = ({ label, chosen, onPick, children }) => (
  <g role="button" tabIndex="0" aria-label={label} aria-pressed={chosen} className={`spot ${chosen ? 'is-chosen' : ''}`} onClick={onPick}
    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(); } }}>{children}</g>
);

// `spots` says what can be tapped: { kind: 'corner' | 'path' | 'tile', ids }.
export default function Board({ game, colorOf, spots, chosen, onPick }) {
  const [zoom, setZoom] = useState(1);
  const small = useMedia('(max-width: 900px), (max-height: 520px)');
  const upright = useMedia('(max-width: 900px) and (orientation: portrait)');
  const frame = useRef(null);
  const flat = game.tiles.map((tile) => placeOn(false)(tile.id));
  const spread = (list) => Math.max(...list) - Math.min(...list);
  const turned = upright && spread(flat.map(([x]) => x)) > spread(flat.map(([, y]) => y));
  const place = placeOn(turned);
  const ends = (path) => path.split('|').map(place);
  let points = game.tiles.map((tile) => place(tile.id));
  let edge = SIDE;
  if (small) {
    // Leave out the empty sea around the edge, but never a boat or a place for one.
    const used = [...Object.keys(game.routes), ...(spots?.kind === 'path' ? spots.ids : [])].flatMap(ends);
    points = game.tiles.filter((tile) => tile.land !== 'sea').map((tile) => place(tile.id))
      .flatMap(([x, y]) => [[x - 36, y - 36], [x + 36, y + 36]]).concat(used);
    edge = 38;
  }
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const box = [Math.min(...xs) - edge, Math.min(...ys) - edge - 2, spread(xs) + edge * 2, spread(ys) + edge * 2 + 4];
  const rolled = game.dice && game.step !== 'roll' ? game.dice[0] + game.dice[1] : null;
  const storm = place(game.storm);
  const nameOf = (id) => game.players.find((p) => p.id === id)?.name;

  // Zooming keeps the middle in the middle.
  const before = useRef(1);
  useEffect(() => {
    const el = frame.current;
    const ratio = zoom / before.current;
    before.current = zoom;
    el.scrollLeft = (el.scrollLeft + el.clientWidth / 2) * ratio - el.clientWidth / 2;
    el.scrollTop = (el.scrollTop + el.clientHeight / 2) * ratio - el.clientHeight / 2;
  }, [zoom]);

  // A tap just beside a place still counts, since they are small on a phone.
  const pickNearest = (e) => {
    if (!spots || spots.kind === 'tile' || e.target.closest('.spot')) return;
    const toScreen = e.currentTarget.getScreenCTM();
    let best = null;
    spots.ids.forEach((id) => {
      const [x, y] = spots.kind === 'path' ? middle(ends(id)) : place(id);
      const away = Math.hypot(toScreen.a * x + toScreen.e - e.clientX, toScreen.d * y + toScreen.f - e.clientY);
      if (away < 26 && (!best || away < best.away)) best = { id, away };
    });
    if (best) onPick(best.id);
  };

  return (
    <Turned.Provider value={turned}>
    <div className="isle-board">
      <div className="isle-frame" ref={frame}>
        <svg viewBox={box.join(' ')} style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }} role="group" aria-label="Map" onClick={pickNearest}>
          {[...game.tiles].sort((a, b) => (a.land !== 'sea') - (b.land !== 'sea')).map((tile) => <Tile key={tile.id} tile={tile} rolled={tile.number !== null && tile.number === rolled && tile.id !== game.storm} />)}
          {game.ports.map((port) => <Port key={port.path} port={port} />)}
          {Object.entries(game.routes).map(([id, r]) => {
            const [a, b] = ends(id);
            return <g key={id} className="piece"><title>{`${nameOf(r.owner)}'s ${r.kind}`}</title><Route kind={r.kind} a={a} b={b} color={colorOf(r.owner)} /></g>;
          })}
          {Object.entries(game.buildings).map(([id, b]) => (
            <g key={id + b.kind} transform={`translate(${place(id)})`}><title>{`${nameOf(b.owner)}'s ${b.kind}`}</title><g className="piece"><Building kind={b.kind} color={colorOf(b.owner)} /></g></g>
          ))}
          <g key={`storm-${turned}`} className="storm" style={{ transform: `translate(${storm[0]}px, ${storm[1]}px)` }}>
            <title>The storm: this tile gives nothing</title>
            <path d="M-17 6a9 9 0 0 1 1-18 13 13 0 0 1 24-3 10 10 0 0 1 9 20Z" fill="#555a86" stroke="#2b2f55" strokeWidth="2.500" strokeLinejoin="round" />
            <path d="M2 5-4 15H1L-2 24 8 12H3L7 5Z" fill="#ffd23f" stroke="#2b2f55" strokeWidth="1.600" strokeLinejoin="round" />
          </g>
          {spots?.ids.map((id, i) => {
            const props = { label: `${spots.label} ${i + 1}`, chosen: chosen === id, onPick: () => onPick(id) };
            if (spots.kind === 'path') {
              const [a, b] = ends(id);
              const [x, y] = middle([a, b]);
              const along = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
              const [from, to] = [along(0.2), along(0.8)];
              return <Spot key={id} {...props}><circle cx={x} cy={y} r="15" className="reach" /><line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} /></Spot>;
            }
            const [x, y] = place(id);
            if (spots.kind === 'tile') return <Spot key={id} {...props}><polygon points={hex(SIDE - 4, turned)} transform={`translate(${x} ${y})`} /></Spot>;
            return <Spot key={id} {...props}><circle cx={x} cy={y} r="17" className="reach" /><circle cx={x} cy={y} r="9" /></Spot>;
          })}
        </svg>
      </div>
      <div className="isle-zoom">
        <button type="button" className="round-btn" aria-label="Zoom in" disabled={zoom >= 2.5} onClick={() => setZoom(zoom + 0.5)}>+</button>
        <button type="button" className="round-btn" aria-label="Zoom out" disabled={zoom <= 1} onClick={() => setZoom(zoom - 0.5)}>−</button>
      </div>
    </div>
    </Turned.Provider>
  );
}
