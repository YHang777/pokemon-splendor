import React from 'react';

export const Avatar = ({ player }) => (
  <span className="avatar" style={{ '--hue': [...player.name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 7) }}>
    {player.isBot ? '⚙' : player.name[0].toUpperCase()}
  </span>
);
