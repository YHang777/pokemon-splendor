import React from 'react';
import { STONES } from '../theme';

const CHIP = 'M20 3A17 17 0 1 1 20 37A17 17 0 1 1 20 3Z';

// `stack` draws a pile: that many chips, one on top of another.
export default function Stone({ type, size = 28, stack = 1 }) {
  const { label, color, deep } = STONES[type];
  const layers = Math.max(1, Math.min(stack, 7));
  const step = 5;
  const height = 42 + step * layers;
  return (
    <svg className="stone" width={size} height={(size * height) / 44} viewBox={`-2 0 44 ${height}`} role="img" aria-label={label}>
      {Array.from({ length: layers }, (_, i) => (
        <g key={i} transform={`translate(0 ${(layers - 1 - i) * step})`}>
          <path d={CHIP} fill={deep} stroke="#2b2f55" strokeWidth="2.400" strokeLinejoin="round" transform="translate(0 4)" />
          <path d={CHIP} fill={i % 2 ? deep : color} stroke="#2b2f55" strokeWidth="2.400" strokeLinejoin="round" />
        </g>
      ))}
      <path d={CHIP} fill={color} stroke="#2b2f55" strokeWidth="2.400" strokeLinejoin="round" />
      <path d={CHIP} fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="2" transform="translate(3.200 3.200) scale(.84)" />
      <image href={`${process.env.PUBLIC_URL}/token-images/${type}.png`} x="2.500" y="2.500" width="35" height="35" />
    </svg>
  );
}
