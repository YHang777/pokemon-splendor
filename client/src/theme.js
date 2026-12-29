// Names and look of the six tokens. Pictures are in client/public/token-images/. The keys match BALL_TYPES on the server.
export const GAME_NAME = 'Pokemon Splendor';

export const STONES = {
  poke: { label: 'Poké Ball', color: '#ff6b57', deep: '#c93a35', sky: '#ffd9a8', far: '#ffab7d', near: '#ff8a63' },
  great: { label: 'Great Ball', color: '#4aa8ff', deep: '#2368c4', sky: '#cdf0ff', far: '#8bd3ff', near: '#5fbcf7' },
  ultra: { label: 'Ultra Ball', color: '#5b5f86', deep: '#33365a', sky: '#c5c6ea', far: '#9a9cce', near: '#8083ba' },
  heal: { label: 'Heal Ball', color: '#ff8fbe', deep: '#c94b88', sky: '#ffe6f0', far: '#ffc0da', near: '#ffa6cb' },
  quick: { label: 'Quick Ball', color: '#ffc93c', deep: '#c98a06', sky: '#fff4bd', far: '#ffe27a', near: '#ffd452' },
  master: { label: 'Master Ball', color: '#a678f0', deep: '#6a3fc0', sky: '#eadcff', far: '#cdb0ff', near: '#b893f7' }
};

export const COLOURS = ['poke', 'great', 'ultra', 'heal', 'quick'];
export const WILD = 'master';

export const TIERS = {
  tier1: { label: 'Stage 1', mark: '1', color: '#58b368', dark: '#35874a' },
  tier2: { label: 'Stage 2', mark: '2', color: '#ff9f45', dark: '#d2711a' },
  tier3: { label: 'Stage 3', mark: '3', color: '#4a90d9', dark: '#2a65a8' },
  rare: { label: 'Rare', mark: '◆', color: '#ee6c9b', dark: '#b83a6c' },
  legendary: { label: 'Legendary', mark: '★', color: '#8a63d2', dark: '#5a379c' }
};

export const sortedCost = (cost = {}) =>
  Object.entries(cost).filter(([, n]) => n > 0).sort(([, a], [, b]) => b - a);

export const sum = (counts) => Object.values(counts).reduce((total, n) => total + n, 0);
