import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getLevels, onLevels, play, setLevel } from '../sound';

// A speaker button that opens the volume sliders.
export default function SoundMenu() {
  const [levels, setLevels] = useState(getLevels);
  const [place, setPlace] = useState(null);
  const button = useRef(null);
  const menu = useRef(null);
  useEffect(() => onLevels(() => setLevels(getLevels())), []);
  useEffect(() => {
    if (!place) return undefined;
    menu.current.querySelector('input').focus({ preventScroll: true });
    const close = () => setPlace(null);
    const away = (e) => { if (!menu.current?.contains(e.target) && !button.current?.contains(e.target)) close(); };
    const key = (e) => { if (e.key === 'Escape') { close(); button.current?.focus(); } };
    window.addEventListener('pointerdown', away);
    window.addEventListener('keydown', key);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('pointerdown', away);
      window.removeEventListener('keydown', key);
      window.removeEventListener('resize', close);
    };
  }, [place]);

  const toggle = () => {
    if (place) { setPlace(null); return; }
    const rect = button.current.getBoundingClientRect();
    const right = Math.max(10, Math.min(window.innerWidth - rect.right, window.innerWidth - 290));
    setPlace(rect.bottom + 170 > window.innerHeight ? { right, bottom: window.innerHeight - rect.top + 8 } : { right, top: rect.bottom + 8 });
  };
  const silent = levels.music === 0 && levels.effects === 0;
  const change = (name, value) => {
    setLevel(name, Math.max(0, Math.min(100, value)));
    if (name === 'effects') play('message');
  };
  const slider = (name, label) => (
    <div className="volume">
      <label htmlFor={`volume-${name}`}>{label}<b>{levels[name] === 0 ? 'Off' : `${levels[name]}%`}</b></label>
      <button type="button" onClick={() => change(name, levels[name] - 1)} disabled={levels[name] === 0} aria-label={`${label} down 1%`}>−</button>
      <input id={`volume-${name}`} type="range" min="0" max="100" step="1" value={levels[name]} style={{ '--part': `${levels[name]}%` }}
        onChange={(e) => change(name, Number(e.target.value))} />
      <button type="button" onClick={() => change(name, levels[name] + 1)} disabled={levels[name] === 100} aria-label={`${label} up 1%`}>+</button>
    </div>
  );
  return (
    <>
      <button type="button" className="round-btn" ref={button} onClick={toggle} aria-expanded={!!place} aria-label="Sound" title="Sound">
        <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 9h4l6-5v16l-6-5H3Z" />
          <path d={silent ? 'm16 9 6 6m0-6-6 6' : 'M16 8.500a5 5 0 0 1 0 7M18.500 5.500a9 9 0 0 1 0 13'} fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" />
        </svg>
      </button>
      {place && createPortal(
        <div className="sound-menu" ref={menu} style={place} role="dialog" aria-label="Sound">
          {slider('music', 'Music')}
          {slider('effects', 'Sound effects')}
        </div>, document.body)}
    </>
  );
}
