import React from 'react';
import { STONES } from '../theme';

// A simple landscape for each stone, drawn behind the creature.
const DETAILS = {
  poke: (s) => (
    <>
      <circle cx="76" cy="26" r="13" fill="#fff2c9" />
      <path d="M-5 92 22 46Q27 40 33 46L60 92Z" fill={s.far} />
      <path d="M22 46Q27 40 33 46L37 53Q32 58 28 52Q24 58 18 53Z" fill={s.deep} opacity=".7" />
    </>
  ),
  great: () => (
    <>
      <path d="M10 28Q12 18 22 21Q28 12 37 19Q47 18 46 28Z" fill="#fff" />
      <path d="M62 42Q64 34 72 36Q78 30 84 36Q92 36 91 42Z" fill="#fff" opacity=".8" />
      <path d="M-4 78Q8 66 20 78T44 78T68 78T92 78T116 78V150H-4Z" fill="#8bd3ff" />
    </>
  ),
  ultra: () => (
    <>
      <path d="M80 12A15 15 0 1 0 92 36A13 13 0 0 1 80 12Z" fill="#fffbe0" />
      {[[14, 18, 2], [34, 32, 1.4], [52, 14, 1.8], [22, 52, 1.4], [62, 46, 1.4], [90, 58, 1.8]].map(([x, y, r]) => (
        <circle key={`${x}`} cx={x} cy={y} r={r} fill="#fff" />
      ))}
    </>
  ),
  heal: () => (
    <>
      {[[14, 24, 6], [84, 18, 7], [90, 60, 5], [8, 62, 5], [48, 12, 4]].map(([x, y, r]) => (
        <g key={x} fill="#fff">
          {[0, 72, 144, 216, 288].map((a) => (
            <circle key={a} cx={x + Math.cos((a * Math.PI) / 180) * r} cy={y + Math.sin((a * Math.PI) / 180) * r} r={r * 0.62} />
          ))}
          <circle cx={x} cy={y} r={r * 0.5} fill="#ffd452" />
        </g>
      ))}
    </>
  ),
  quick: () => (
    <g fill="#fff" opacity=".6">
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d="M50 62 44 -50H56Z" transform={`rotate(${i * 30} 50 62)`} />
      ))}
    </g>
  )
};

export default function Scene({ type }) {
  const s = STONES[type];
  return (
    <svg className="scene" viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="100" height="140" fill={s.sky} />
      {DETAILS[type](s)}
      <path d="M-5 96Q20 78 52 92T105 84V145H-5Z" fill={s.far} />
      <path d="M-5 112Q30 94 62 106T105 102V145H-5Z" fill={s.near} />
    </svg>
  );
}
