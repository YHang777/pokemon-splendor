// Names and colours for Tidehaven. The keys match the server's maps.js and logic.js.
export const NAME = 'Tidehaven';
export const GOODS = ['timber', 'reed', 'honey', 'fruit', 'crystal'];
export const GOOD = {
  timber: { label: 'Timber', color: '#b9713f' },
  reed: { label: 'Reed', color: '#5fa35a' },
  honey: { label: 'Honey', color: '#f2a91e' },
  fruit: { label: 'Fruit', color: '#ec5f6e' },
  crystal: { label: 'Crystal', color: '#7d8cf0' }
};
export const LAND = {
  grove: { label: 'Grove', fill: '#4f9d69', edge: '#37794d', good: 'timber' },
  marsh: { label: 'Marsh', fill: '#a9c46c', edge: '#839f48', good: 'reed' },
  meadow: { label: 'Meadow', fill: '#ffdb70', edge: '#dcb140', good: 'honey' },
  orchard: { label: 'Orchard', fill: '#ffae9c', edge: '#de8370', good: 'fruit' },
  peaks: { label: 'Peaks', fill: '#b9bfe8', edge: '#8f97cd', good: 'crystal' },
  dunes: { label: 'Dunes', fill: '#f3e3bd', edge: '#d3bd8b', good: null },
  springs: { label: 'Hot springs', fill: '#8fe3dc', edge: '#55b9b1', good: null }
};
export const SEATS = ['#e8453c', '#2f7df6', '#ffffff', '#ff9f1c', '#8b4fe0', '#1db39a'];
export const PIECE = { trail: 'Trail', boat: 'Boat', camp: 'Camp', town: 'Town', card: 'Discovery' };
export const CARD = {
  keeper: { label: 'Storm Keeper', text: 'Move the storm and take a good from someone beside it.' },
  path: { label: 'Pathfinder', text: 'Build two trails or boats for free.' },
  bounty: { label: 'Bounty', text: 'Take any two goods from the bank.' },
  fair: { label: 'Trade Fair', text: 'Name a good. Everyone gives you up to two of it.' },
  landmark: { label: 'Landmark', text: 'Worth 1 point. Kept secret until the end.' }
};
export const MAPS = {
  shore: ['First Shore', 'One island and no boats. The best place to learn.'],
  twins: ['Twin Isles', 'Two islands across a channel. Start on either, or both.'],
  cays: ['Scattered Cays', 'A big island with little ones all around it.'],
  lagoon: ['The Lagoon', 'A ring of land around hidden springs.'],
  crescent: ['Crescent Bay', 'A curved coast, with rich isles across the bay.'],
  uncharted: ['Uncharted', 'A new map, drawn at random for every game.']
};
export const sum = (counts) => Object.values(counts).reduce((total, n) => total + n, 0);
