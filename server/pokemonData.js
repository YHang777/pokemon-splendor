// Pokemon Splendor Card Data
const BALL_TYPES = {
  POKE: 'poke',
  GREAT: 'great',
  ULTRA: 'ultra',
  HEAL: 'heal',
  QUICK: 'quick',
  MASTER: 'master'
};

const TIERS = {
  TIER1: 'tier1',
  TIER2: 'tier2',
  TIER3: 'tier3',
  RARE: 'rare',
  LEGENDARY: 'legendary'
};

const FAMILIES = require('./families');

// Tier 1 Pokemon Cards
const TIER1_CARDS = [
  // Gastly variants
  { id: 'gastly-1', name: 'gastly', tier: TIERS.TIER1, ballType: BALL_TYPES.QUICK, cost: { [BALL_TYPES.HEAL]: 2, [BALL_TYPES.ULTRA]: 1, [BALL_TYPES.POKE]: 1 }, evolutionCost: { [BALL_TYPES.ULTRA]: 3 }, vp: 1 },
  { id: 'gastly-2', name: 'gastly', tier: TIERS.TIER1, ballType: BALL_TYPES.QUICK, cost: { [BALL_TYPES.HEAL]: 1, [BALL_TYPES.ULTRA]: 1, [BALL_TYPES.POKE]: 1, [BALL_TYPES.GREAT]: 1 }, evolutionCost: { [BALL_TYPES.ULTRA]: 3 }, vp: 0 },
  
  // Nidoran variants
  { id: 'nidoran-1', name: 'nidoran', tier: TIERS.TIER1, ballType: BALL_TYPES.QUICK, cost: { [BALL_TYPES.GREAT]: 2, [BALL_TYPES.QUICK]: 2 }, evolutionCost: { [BALL_TYPES.GREAT]: 2 }, vp: 0 },
  { id: 'nidoran-2', name: 'nidoran', tier: TIERS.TIER1, ballType: BALL_TYPES.QUICK, cost: { [BALL_TYPES.POKE]: 2, [BALL_TYPES.HEAL]: 1 }, evolutionCost: { [BALL_TYPES.GREAT]: 2 }, vp: 0 },
  { id: 'nidoran-3', name: 'nidoran', tier: TIERS.TIER1, ballType: BALL_TYPES.QUICK, cost: { [BALL_TYPES.ULTRA]: 3 }, evolutionCost: { [BALL_TYPES.GREAT]: 2 }, vp: 0 },
  
  // Weedle variants
  { id: 'weedle-1', name: 'weedle', tier: TIERS.TIER1, ballType: BALL_TYPES.ULTRA, cost: { [BALL_TYPES.POKE]: 1, [BALL_TYPES.QUICK]: 1, [BALL_TYPES.HEAL]: 1, [BALL_TYPES.GREAT]: 1 }, evolutionCost: { [BALL_TYPES.POKE]: 3 }, vp: 0 },
  { id: 'weedle-2', name: 'weedle', tier: TIERS.TIER1, ballType: BALL_TYPES.ULTRA, cost: { [BALL_TYPES.POKE]: 1, [BALL_TYPES.HEAL]: 1, [BALL_TYPES.GREAT]: 2 }, evolutionCost: { [BALL_TYPES.POKE]: 3 }, vp: 0 },
  
  // Oddish variants
  { id: 'oddish-1', name: 'oddish', tier: TIERS.TIER1, ballType: BALL_TYPES.ULTRA, cost: { [BALL_TYPES.QUICK]: 2, [BALL_TYPES.ULTRA]: 2 }, evolutionCost: { [BALL_TYPES.QUICK]: 2 }, vp: 0 },
  { id: 'oddish-2', name: 'oddish', tier: TIERS.TIER1, ballType: BALL_TYPES.ULTRA, cost: { [BALL_TYPES.HEAL]: 2, [BALL_TYPES.POKE]: 1 }, evolutionCost: { [BALL_TYPES.QUICK]: 2 }, vp: 0 },
  { id: 'oddish-3', name: 'oddish', tier: TIERS.TIER1, ballType: BALL_TYPES.ULTRA, cost: { [BALL_TYPES.GREAT]: 3 }, evolutionCost: { [BALL_TYPES.QUICK]: 2 }, vp: 0 },
  
  // Squirtle variants
  { id: 'squirtle-1', name: 'squirtle', tier: TIERS.TIER1, ballType: BALL_TYPES.POKE, cost: { [BALL_TYPES.HEAL]: 3, [BALL_TYPES.GREAT]: 2 }, evolutionCost: { [BALL_TYPES.ULTRA]: 3 }, vp: 1 },
  { id: 'squirtle-2', name: 'squirtle', tier: TIERS.TIER1, ballType: BALL_TYPES.POKE, cost: { [BALL_TYPES.POKE]: 4 }, evolutionCost: { [BALL_TYPES.ULTRA]: 3 }, vp: 1 },
  
  // Pidgey variants
  { id: 'pidgey-1', name: 'pidgey', tier: TIERS.TIER1, ballType: BALL_TYPES.GREAT, cost: { [BALL_TYPES.HEAL]: 3 }, evolutionCost: { [BALL_TYPES.POKE]: 2 }, vp: 0 },
  { id: 'pidgey-2', name: 'pidgey', tier: TIERS.TIER1, ballType: BALL_TYPES.GREAT, cost: { [BALL_TYPES.QUICK]: 2, [BALL_TYPES.ULTRA]: 1 }, evolutionCost: { [BALL_TYPES.POKE]: 2 }, vp: 0 },
  { id: 'pidgey-3', name: 'pidgey', tier: TIERS.TIER1, ballType: BALL_TYPES.GREAT, cost: { [BALL_TYPES.POKE]: 2, [BALL_TYPES.GREAT]: 2 }, evolutionCost: { [BALL_TYPES.POKE]: 2 }, vp: 0 },
  
  // Geodude variants
  { id: 'geodude-1', name: 'geodude', tier: TIERS.TIER1, ballType: BALL_TYPES.GREAT, cost: { [BALL_TYPES.POKE]: 2, [BALL_TYPES.QUICK]: 1, [BALL_TYPES.GREAT]: 1 }, evolutionCost: { [BALL_TYPES.HEAL]: 3 }, vp: 0 },
  { id: 'geodude-2', name: 'geodude', tier: TIERS.TIER1, ballType: BALL_TYPES.GREAT, cost: { [BALL_TYPES.POKE]: 1, [BALL_TYPES.QUICK]: 1, [BALL_TYPES.ULTRA]: 1, [BALL_TYPES.HEAL]: 1 }, evolutionCost: { [BALL_TYPES.HEAL]: 3 }, vp: 0 },
  
  // Charmander variants
  { id: 'charmander-1', name: 'charmander', tier: TIERS.TIER1, ballType: BALL_TYPES.GREAT, cost: { [BALL_TYPES.GREAT]: 4 }, evolutionCost: { [BALL_TYPES.QUICK]: 3 }, vp: 1 },
  { id: 'charmander-2', name: 'charmander', tier: TIERS.TIER1, ballType: BALL_TYPES.GREAT, cost: { [BALL_TYPES.ULTRA]: 3, [BALL_TYPES.HEAL]: 2 }, evolutionCost: { [BALL_TYPES.QUICK]: 3 }, vp: 1 },
  
  // Bulbasaur variants
  { id: 'bulbasaur-1', name: 'bulbasaur', tier: TIERS.TIER1, ballType: BALL_TYPES.QUICK, cost: { [BALL_TYPES.POKE]: 3, [BALL_TYPES.ULTRA]: 2 }, evolutionCost: { [BALL_TYPES.HEAL]: 3 }, vp: 1 },
  { id: 'bulbasaur-2', name: 'bulbasaur', tier: TIERS.TIER1, ballType: BALL_TYPES.QUICK, cost: { [BALL_TYPES.QUICK]: 4 }, evolutionCost: { [BALL_TYPES.HEAL]: 3 }, vp: 1 },
  
  // Poliwag variants
  { id: 'poliwag-1', name: 'poliwag', tier: TIERS.TIER1, ballType: BALL_TYPES.HEAL, cost: { [BALL_TYPES.GREAT]: 2, [BALL_TYPES.QUICK]: 1 }, evolutionCost: { [BALL_TYPES.ULTRA]: 2 }, vp: 0 },
  { id: 'poliwag-2', name: 'poliwag', tier: TIERS.TIER1, ballType: BALL_TYPES.HEAL, cost: { [BALL_TYPES.HEAL]: 2, [BALL_TYPES.ULTRA]: 2 }, evolutionCost: { [BALL_TYPES.ULTRA]: 2 }, vp: 0 },
  { id: 'poliwag-3', name: 'poliwag', tier: TIERS.TIER1, ballType: BALL_TYPES.HEAL, cost: { [BALL_TYPES.POKE]: 3 }, evolutionCost: { [BALL_TYPES.ULTRA]: 2 }, vp: 0 },
  
  // Caterpie variants
  { id: 'caterpie-1', name: 'caterpie', tier: TIERS.TIER1, ballType: BALL_TYPES.HEAL, cost: { [BALL_TYPES.ULTRA]: 2, [BALL_TYPES.GREAT]: 1, [BALL_TYPES.QUICK]: 1 }, evolutionCost: { [BALL_TYPES.GREAT]: 3 }, vp: 0 },
  { id: 'caterpie-2', name: 'caterpie', tier: TIERS.TIER1, ballType: BALL_TYPES.HEAL, cost: { [BALL_TYPES.ULTRA]: 1, [BALL_TYPES.GREAT]: 1, [BALL_TYPES.QUICK]: 1, [BALL_TYPES.POKE]: 1 }, evolutionCost: { [BALL_TYPES.GREAT]: 3 }, vp: 0 },
  
  // Abra variants
  { id: 'abra-1', name: 'abra', tier: TIERS.TIER1, ballType: BALL_TYPES.HEAL, cost: { [BALL_TYPES.HEAL]: 4 }, evolutionCost: { [BALL_TYPES.POKE]: 3 }, vp: 1 },
  { id: 'abra-2', name: 'abra', tier: TIERS.TIER1, ballType: BALL_TYPES.HEAL, cost: { [BALL_TYPES.GREAT]: 3, [BALL_TYPES.QUICK]: 2 }, evolutionCost: { [BALL_TYPES.POKE]: 3 }, vp: 1 },
  
  // Dratini variants
  { id: 'dratini-1', name: 'dratini', tier: TIERS.TIER1, ballType: BALL_TYPES.ULTRA, cost: { [BALL_TYPES.QUICK]: 3, [BALL_TYPES.POKE]: 2 }, evolutionCost: { [BALL_TYPES.GREAT]: 3 }, vp: 1 },
  { id: 'dratini-2', name: 'dratini', tier: TIERS.TIER1, ballType: BALL_TYPES.ULTRA, cost: { [BALL_TYPES.ULTRA]: 4 }, evolutionCost: { [BALL_TYPES.GREAT]: 3 }, vp: 1 },
  
  // Machop variants
  { id: 'machop-1', name: 'machop', tier: TIERS.TIER1, ballType: BALL_TYPES.POKE, cost: { [BALL_TYPES.GREAT]: 1, [BALL_TYPES.QUICK]: 1, [BALL_TYPES.HEAL]: 1, [BALL_TYPES.ULTRA]: 1 }, evolutionCost: { [BALL_TYPES.QUICK]: 3 }, vp: 0 },
  { id: 'machop-2', name: 'machop', tier: TIERS.TIER1, ballType: BALL_TYPES.POKE, cost: { [BALL_TYPES.QUICK]: 2, [BALL_TYPES.HEAL]: 1, [BALL_TYPES.ULTRA]: 1 }, evolutionCost: { [BALL_TYPES.QUICK]: 3 }, vp: 0 },
  
  // Bellsprout variants
  { id: 'bellsprout-1', name: 'bellsprout', tier: TIERS.TIER1, ballType: BALL_TYPES.POKE, cost: { [BALL_TYPES.HEAL]: 2, [BALL_TYPES.POKE]: 2 }, evolutionCost: { [BALL_TYPES.HEAL]: 2 }, vp: 0 },
  { id: 'bellsprout-2', name: 'bellsprout', tier: TIERS.TIER1, ballType: BALL_TYPES.POKE, cost: { [BALL_TYPES.QUICK]: 3 }, evolutionCost: { [BALL_TYPES.HEAL]: 2 }, vp: 0 },
  { id: 'bellsprout-3', name: 'bellsprout', tier: TIERS.TIER1, ballType: BALL_TYPES.POKE, cost: { [BALL_TYPES.ULTRA]: 2, [BALL_TYPES.GREAT]: 1 }, evolutionCost: { [BALL_TYPES.HEAL]: 2 }, vp: 0 }
];

// Tier 2 Pokemon Cards
const TIER2_CARDS = [
  // Evolution cards
  { id: 'ivysaur-1', name: 'ivysaur', tier: TIERS.TIER2, ballType: BALL_TYPES.QUICK, cost: { [BALL_TYPES.QUICK]: 6 }, evolutionCost: { [BALL_TYPES.GREAT]: 4 }, vp: 3 },
  { id: 'ivysaur-2', name: 'ivysaur', tier: TIERS.TIER2, ballType: BALL_TYPES.QUICK, cost: { [BALL_TYPES.POKE]: 4, [BALL_TYPES.HEAL]: 4, [BALL_TYPES.GREAT]: 1 }, evolutionCost: { [BALL_TYPES.GREAT]: 4 }, vp: 3 },
  
  { id: 'nidorina-1', name: 'nidorina', tier: TIERS.TIER2, ballType: BALL_TYPES.QUICK, cost: { [BALL_TYPES.QUICK]: 3, [BALL_TYPES.HEAL]: 2, [BALL_TYPES.POKE]: 2 }, evolutionCost: { [BALL_TYPES.GREAT]: 4 }, vp: 1 },
  { id: 'nidorina-2', name: 'nidorina', tier: TIERS.TIER2, ballType: BALL_TYPES.QUICK, cost: { [BALL_TYPES.GREAT]: 3, [BALL_TYPES.HEAL]: 2, [BALL_TYPES.ULTRA]: 2 }, evolutionCost: { [BALL_TYPES.GREAT]: 4 }, vp: 1 },
  
  { id: 'kadabra-1', name: 'kadabra', tier: TIERS.TIER2, ballType: BALL_TYPES.HEAL, cost: { [BALL_TYPES.HEAL]: 6 }, evolutionCost: { [BALL_TYPES.ULTRA]: 4 }, vp: 3 },
  { id: 'kadabra-2', name: 'kadabra', tier: TIERS.TIER2, ballType: BALL_TYPES.HEAL, cost: { [BALL_TYPES.POKE]: 4, [BALL_TYPES.QUICK]: 4, [BALL_TYPES.ULTRA]: 1 }, evolutionCost: { [BALL_TYPES.ULTRA]: 4 }, vp: 3 },
  
  { id: 'graveler-1', name: 'graveler', tier: TIERS.TIER2, ballType: BALL_TYPES.GREAT, cost: { [BALL_TYPES.GREAT]: 5, [BALL_TYPES.POKE]: 2 }, evolutionCost: { [BALL_TYPES.ULTRA]: 3 }, vp: 2 },
  { id: 'graveler-2', name: 'graveler', tier: TIERS.TIER2, ballType: BALL_TYPES.GREAT, cost: { [BALL_TYPES.HEAL]: 4, [BALL_TYPES.QUICK]: 2, [BALL_TYPES.ULTRA]: 1 }, evolutionCost: { [BALL_TYPES.ULTRA]: 3 }, vp: 2 },
  
  { id: 'charmeleon-1', name: 'charmeleon', tier: TIERS.TIER2, ballType: BALL_TYPES.GREAT, cost: { [BALL_TYPES.GREAT]: 6 }, evolutionCost: { [BALL_TYPES.POKE]: 4 }, vp: 3 },
  { id: 'charmeleon-2', name: 'charmeleon', tier: TIERS.TIER2, ballType: BALL_TYPES.GREAT, cost: { [BALL_TYPES.QUICK]: 4, [BALL_TYPES.ULTRA]: 4, [BALL_TYPES.POKE]: 1 }, evolutionCost: { [BALL_TYPES.POKE]: 4 }, vp: 3 },
  
  { id: 'haunter-1', name: 'haunter', tier: TIERS.TIER2, ballType: BALL_TYPES.QUICK, cost: { [BALL_TYPES.ULTRA]: 4, [BALL_TYPES.HEAL]: 2, [BALL_TYPES.POKE]: 1 }, evolutionCost: { [BALL_TYPES.POKE]: 3 }, vp: 2 },
  { id: 'haunter-2', name: 'haunter', tier: TIERS.TIER2, ballType: BALL_TYPES.QUICK, cost: { [BALL_TYPES.QUICK]: 5, [BALL_TYPES.GREAT]: 2 }, evolutionCost: { [BALL_TYPES.POKE]: 3 }, vp: 2 },
  
  { id: 'dragonair-1', name: 'dragonair', tier: TIERS.TIER2, ballType: BALL_TYPES.ULTRA, cost: { [BALL_TYPES.ULTRA]: 6 }, evolutionCost: { [BALL_TYPES.QUICK]: 4 }, vp: 3 },
  { id: 'dragonair-2', name: 'dragonair', tier: TIERS.TIER2, ballType: BALL_TYPES.ULTRA, cost: { [BALL_TYPES.GREAT]: 4, [BALL_TYPES.HEAL]: 4, [BALL_TYPES.QUICK]: 1 }, evolutionCost: { [BALL_TYPES.QUICK]: 4 }, vp: 3 },
  
  { id: 'metapod-1', name: 'metapod', tier: TIERS.TIER2, ballType: BALL_TYPES.HEAL, cost: { [BALL_TYPES.GREAT]: 4, [BALL_TYPES.POKE]: 2, [BALL_TYPES.QUICK]: 1 }, evolutionCost: { [BALL_TYPES.QUICK]: 3 }, vp: 2 },
  { id: 'metapod-2', name: 'metapod', tier: TIERS.TIER2, ballType: BALL_TYPES.HEAL, cost: { [BALL_TYPES.HEAL]: 5, [BALL_TYPES.ULTRA]: 2 }, evolutionCost: { [BALL_TYPES.QUICK]: 3 }, vp: 2 },
  
  { id: 'pidgeotto-1', name: 'pidgeotto', tier: TIERS.TIER2, ballType: BALL_TYPES.GREAT, cost: { [BALL_TYPES.POKE]: 3, [BALL_TYPES.QUICK]: 2, [BALL_TYPES.HEAL]: 2 }, evolutionCost: { [BALL_TYPES.POKE]: 4 }, vp: 1 },
  { id: 'pidgeotto-2', name: 'pidgeotto', tier: TIERS.TIER2, ballType: BALL_TYPES.GREAT, cost: { [BALL_TYPES.GREAT]: 3, [BALL_TYPES.HEAL]: 2, [BALL_TYPES.ULTRA]: 2 }, evolutionCost: { [BALL_TYPES.POKE]: 4 }, vp: 1 },
  
  { id: 'weepinbell-1', name: 'weepinbell', tier: TIERS.TIER2, ballType: BALL_TYPES.POKE, cost: { [BALL_TYPES.POKE]: 3, [BALL_TYPES.ULTRA]: 2, [BALL_TYPES.QUICK]: 2 }, evolutionCost: { [BALL_TYPES.HEAL]: 4 }, vp: 1 },
  { id: 'weepinbell-2', name: 'weepinbell', tier: TIERS.TIER2, ballType: BALL_TYPES.POKE, cost: { [BALL_TYPES.HEAL]: 3, [BALL_TYPES.ULTRA]: 2, [BALL_TYPES.QUICK]: 2 }, evolutionCost: { [BALL_TYPES.HEAL]: 4 }, vp: 1 },
  
  { id: 'gloom-1', name: 'gloom', tier: TIERS.TIER2, ballType: BALL_TYPES.ULTRA, cost: { [BALL_TYPES.ULTRA]: 3, [BALL_TYPES.GREAT]: 2, [BALL_TYPES.POKE]: 2 }, evolutionCost: { [BALL_TYPES.QUICK]: 4 }, vp: 1 },
  { id: 'gloom-2', name: 'gloom', tier: TIERS.TIER2, ballType: BALL_TYPES.ULTRA, cost: { [BALL_TYPES.QUICK]: 3, [BALL_TYPES.GREAT]: 2, [BALL_TYPES.POKE]: 2 }, evolutionCost: { [BALL_TYPES.QUICK]: 4 }, vp: 1 },
  
  { id: 'wartortle-1', name: 'wartortle', tier: TIERS.TIER2, ballType: BALL_TYPES.POKE, cost: { [BALL_TYPES.GREAT]: 4, [BALL_TYPES.ULTRA]: 4, [BALL_TYPES.HEAL]: 1 }, evolutionCost: { [BALL_TYPES.HEAL]: 4 }, vp: 3 },
  { id: 'wartortle-2', name: 'wartortle', tier: TIERS.TIER2, ballType: BALL_TYPES.POKE, cost: { [BALL_TYPES.POKE]: 6 }, evolutionCost: { [BALL_TYPES.HEAL]: 4 }, vp: 3 },
  
  { id: 'machoke-1', name: 'machoke', tier: TIERS.TIER2, ballType: BALL_TYPES.POKE, cost: { [BALL_TYPES.POKE]: 5, [BALL_TYPES.HEAL]: 2 }, evolutionCost: { [BALL_TYPES.GREAT]: 3 }, vp: 2 },
  { id: 'machoke-2', name: 'machoke', tier: TIERS.TIER2, ballType: BALL_TYPES.POKE, cost: { [BALL_TYPES.QUICK]: 4, [BALL_TYPES.ULTRA]: 2, [BALL_TYPES.GREAT]: 1 }, evolutionCost: { [BALL_TYPES.GREAT]: 3 }, vp: 2 },
  
  { id: 'kakuna-1', name: 'kakuna', tier: TIERS.TIER2, ballType: BALL_TYPES.ULTRA, cost: { [BALL_TYPES.ULTRA]: 5, [BALL_TYPES.QUICK]: 2 }, evolutionCost: { [BALL_TYPES.HEAL]: 3 }, vp: 2 },
  { id: 'kakuna-2', name: 'kakuna', tier: TIERS.TIER2, ballType: BALL_TYPES.ULTRA, cost: { [BALL_TYPES.POKE]: 4, [BALL_TYPES.GREAT]: 2, [BALL_TYPES.HEAL]: 1 }, evolutionCost: { [BALL_TYPES.HEAL]: 3 }, vp: 2 },
  
  { id: 'poliwhirl-1', name: 'poliwhirl', tier: TIERS.TIER2, ballType: BALL_TYPES.HEAL, cost: { [BALL_TYPES.HEAL]: 3, [BALL_TYPES.GREAT]: 2, [BALL_TYPES.QUICK]: 2 }, evolutionCost: { [BALL_TYPES.ULTRA]: 4 }, vp: 1 },
  { id: 'poliwhirl-2', name: 'poliwhirl', tier: TIERS.TIER2, ballType: BALL_TYPES.HEAL, cost: { [BALL_TYPES.ULTRA]: 3, [BALL_TYPES.GREAT]: 2, [BALL_TYPES.POKE]: 2 }, evolutionCost: { [BALL_TYPES.ULTRA]: 4 }, vp: 1 }
];

// Tier 3 Pokemon Cards (Final evolutions)
const TIER3_CARDS = [
  { id: 'nidoqueen-1', name: 'nidoqueen', tier: TIERS.TIER3, ballType: BALL_TYPES.QUICK, cost: { [BALL_TYPES.QUICK]: 5, [BALL_TYPES.POKE]: 2, [BALL_TYPES.HEAL]: 2 }, vp: 3 },
  { id: 'venusaur-1', name: 'venusaur', tier: TIERS.TIER3, ballType: BALL_TYPES.QUICK, cost: { [BALL_TYPES.POKE]: 7, [BALL_TYPES.HEAL]: 3 }, vp: 5 },
  { id: 'machamp-1', name: 'machamp', tier: TIERS.TIER3, ballType: BALL_TYPES.POKE, cost: { [BALL_TYPES.QUICK]: 6, [BALL_TYPES.HEAL]: 4 }, vp: 4 },
  { id: 'beedrill-1', name: 'beedrill', tier: TIERS.TIER3, ballType: BALL_TYPES.ULTRA, cost: { [BALL_TYPES.POKE]: 6, [BALL_TYPES.QUICK]: 4 }, vp: 4 },
  { id: 'dragonite-1', name: 'dragonite', tier: TIERS.TIER3, ballType: BALL_TYPES.ULTRA, cost: { [BALL_TYPES.HEAL]: 7, [BALL_TYPES.GREAT]: 3 }, vp: 5 },
  { id: 'golem-1', name: 'golem', tier: TIERS.TIER3, ballType: BALL_TYPES.GREAT, cost: { [BALL_TYPES.HEAL]: 6, [BALL_TYPES.POKE]: 4 }, vp: 4 },
  { id: 'pidgeot-1', name: 'pidgeot', tier: TIERS.TIER3, ballType: BALL_TYPES.GREAT, cost: { [BALL_TYPES.GREAT]: 5, [BALL_TYPES.ULTRA]: 2, [BALL_TYPES.QUICK]: 2 }, vp: 3 },
  { id: 'butterfree-1', name: 'butterfree', tier: TIERS.TIER3, ballType: BALL_TYPES.HEAL, cost: { [BALL_TYPES.GREAT]: 6, [BALL_TYPES.ULTRA]: 4 }, vp: 4 },
  { id: 'poliwrath-1', name: 'poliwrath', tier: TIERS.TIER3, ballType: BALL_TYPES.HEAL, cost: { [BALL_TYPES.HEAL]: 5, [BALL_TYPES.QUICK]: 2, [BALL_TYPES.POKE]: 2 }, vp: 3 },
  { id: 'blastoise-1', name: 'blastoise', tier: TIERS.TIER3, ballType: BALL_TYPES.POKE, cost: { [BALL_TYPES.GREAT]: 7, [BALL_TYPES.ULTRA]: 3 }, vp: 5 },
  { id: 'victreebel-1', name: 'victreebel', tier: TIERS.TIER3, ballType: BALL_TYPES.POKE, cost: { [BALL_TYPES.POKE]: 5, [BALL_TYPES.ULTRA]: 2, [BALL_TYPES.GREAT]: 2 }, vp: 3 },
  { id: 'gengar-1', name: 'gengar', tier: TIERS.TIER3, ballType: BALL_TYPES.QUICK, cost: { [BALL_TYPES.ULTRA]: 6, [BALL_TYPES.GREAT]: 4 }, vp: 4 },
  { id: 'alakazam-1', name: 'alakazam', tier: TIERS.TIER3, ballType: BALL_TYPES.HEAL, cost: { [BALL_TYPES.QUICK]: 7, [BALL_TYPES.POKE]: 3 }, vp: 5 },
  { id: 'charizard-1', name: 'charizard', tier: TIERS.TIER3, ballType: BALL_TYPES.GREAT, cost: { [BALL_TYPES.ULTRA]: 7, [BALL_TYPES.QUICK]: 3 }, vp: 5 },
  { id: 'vileplume-1', name: 'vileplume', tier: TIERS.TIER3, ballType: BALL_TYPES.ULTRA, cost: { [BALL_TYPES.ULTRA]: 5, [BALL_TYPES.GREAT]: 2, [BALL_TYPES.HEAL]: 2 }, vp: 3 }
];

// Rare Pokemon Cards
const RARE_CARDS = [
  { id: 'eevee-1', name: 'eevee', tier: TIERS.RARE, ballType: BALL_TYPES.ULTRA, cost: { [BALL_TYPES.MASTER]: 1, [BALL_TYPES.QUICK]: 3, [BALL_TYPES.POKE]: 2 }, vp: 0, energyBonus: 2 },
  { id: 'lapras-1', name: 'lapras', tier: TIERS.RARE, ballType: BALL_TYPES.POKE, cost: { [BALL_TYPES.MASTER]: 1, [BALL_TYPES.ULTRA]: 3, [BALL_TYPES.GREAT]: 2 }, vp: 0, energyBonus: 2 },
  { id: 'snorlax-1', name: 'snorlax', tier: TIERS.RARE, ballType: BALL_TYPES.HEAL, cost: { [BALL_TYPES.MASTER]: 1, [BALL_TYPES.POKE]: 3, [BALL_TYPES.ULTRA]: 2 }, vp: 0, energyBonus: 2 },
  { id: 'ditto-1', name: 'ditto', tier: TIERS.RARE, ballType: BALL_TYPES.GREAT, cost: { [BALL_TYPES.MASTER]: 1, [BALL_TYPES.HEAL]: 3, [BALL_TYPES.QUICK]: 2 }, vp: 0, energyBonus: 2 },
  { id: 'aerodactyl-1', name: 'aerodactyl', tier: TIERS.RARE, ballType: BALL_TYPES.QUICK, cost: { [BALL_TYPES.MASTER]: 1, [BALL_TYPES.GREAT]: 3, [BALL_TYPES.HEAL]: 2 }, vp: 0, energyBonus: 2 }
];

// Legendary Pokemon Cards
const LEGENDARY_CARDS = [
  { id: 'mew-1', name: 'mew', tier: TIERS.LEGENDARY, ballType: BALL_TYPES.GREAT, cost: { [BALL_TYPES.MASTER]: 1, [BALL_TYPES.ULTRA]: 3, [BALL_TYPES.QUICK]: 3, [BALL_TYPES.POKE]: 3 }, vp: 2, energyBonus: 2 },
  { id: 'mewtwo-1', name: 'mewtwo', tier: TIERS.LEGENDARY, ballType: BALL_TYPES.ULTRA, cost: { [BALL_TYPES.MASTER]: 1, [BALL_TYPES.HEAL]: 3, [BALL_TYPES.POKE]: 3, [BALL_TYPES.GREAT]: 3 }, vp: 2, energyBonus: 2 },
  { id: 'zapdos-1', name: 'zapdos', tier: TIERS.LEGENDARY, ballType: BALL_TYPES.POKE, cost: { [BALL_TYPES.MASTER]: 1, [BALL_TYPES.HEAL]: 3, [BALL_TYPES.GREAT]: 3, [BALL_TYPES.QUICK]: 3 }, vp: 2, energyBonus: 2 },
  { id: 'articuno-1', name: 'articuno', tier: TIERS.LEGENDARY, ballType: BALL_TYPES.QUICK, cost: { [BALL_TYPES.MASTER]: 1, [BALL_TYPES.POKE]: 3, [BALL_TYPES.HEAL]: 3, [BALL_TYPES.ULTRA]: 3 }, vp: 2, energyBonus: 2 },
  { id: 'moltres-1', name: 'moltres', tier: TIERS.LEGENDARY, ballType: BALL_TYPES.HEAL, cost: { [BALL_TYPES.MASTER]: 1, [BALL_TYPES.GREAT]: 3, [BALL_TYPES.QUICK]: 3, [BALL_TYPES.ULTRA]: 3 }, vp: 2, energyBonus: 2 }
];

// More cards for 5 and 6 players: one family of every colour, and more rare and
// legendary ones. Each has the costs of a family above with the colours moved
// along, so none is stronger than the others.
const EXTRA_TIER1_CARDS = [
  { id: 'torchic-1', name: 'torchic', tier: TIERS.TIER1, ballType: BALL_TYPES.POKE, cost: { [BALL_TYPES.ULTRA]: 2, [BALL_TYPES.POKE]: 2 }, evolutionCost: { [BALL_TYPES.ULTRA]: 2 }, vp: 0 },
  { id: 'torchic-2', name: 'torchic', tier: TIERS.TIER1, ballType: BALL_TYPES.POKE, cost: { [BALL_TYPES.GREAT]: 2, [BALL_TYPES.QUICK]: 1 }, evolutionCost: { [BALL_TYPES.ULTRA]: 2 }, vp: 0 },
  { id: 'torchic-3', name: 'torchic', tier: TIERS.TIER1, ballType: BALL_TYPES.POKE, cost: { [BALL_TYPES.HEAL]: 3 }, evolutionCost: { [BALL_TYPES.ULTRA]: 2 }, vp: 0 },
  { id: 'froakie-1', name: 'froakie', tier: TIERS.TIER1, ballType: BALL_TYPES.GREAT, cost: { [BALL_TYPES.POKE]: 2, [BALL_TYPES.QUICK]: 1, [BALL_TYPES.ULTRA]: 1 }, evolutionCost: { [BALL_TYPES.QUICK]: 3 }, vp: 1 },
  { id: 'froakie-2', name: 'froakie', tier: TIERS.TIER1, ballType: BALL_TYPES.GREAT, cost: { [BALL_TYPES.POKE]: 1, [BALL_TYPES.QUICK]: 1, [BALL_TYPES.ULTRA]: 1, [BALL_TYPES.HEAL]: 1 }, evolutionCost: { [BALL_TYPES.QUICK]: 3 }, vp: 0 },
  { id: 'gible-1', name: 'gible', tier: TIERS.TIER1, ballType: BALL_TYPES.ULTRA, cost: { [BALL_TYPES.ULTRA]: 4 }, evolutionCost: { [BALL_TYPES.QUICK]: 3 }, vp: 1 },
  { id: 'gible-2', name: 'gible', tier: TIERS.TIER1, ballType: BALL_TYPES.ULTRA, cost: { [BALL_TYPES.POKE]: 3, [BALL_TYPES.HEAL]: 2 }, evolutionCost: { [BALL_TYPES.QUICK]: 3 }, vp: 1 },
  { id: 'ralts-1', name: 'ralts', tier: TIERS.TIER1, ballType: BALL_TYPES.HEAL, cost: { [BALL_TYPES.GREAT]: 1, [BALL_TYPES.POKE]: 1, [BALL_TYPES.QUICK]: 1, [BALL_TYPES.ULTRA]: 1 }, evolutionCost: { [BALL_TYPES.GREAT]: 3 }, vp: 0 },
  { id: 'ralts-2', name: 'ralts', tier: TIERS.TIER1, ballType: BALL_TYPES.HEAL, cost: { [BALL_TYPES.GREAT]: 1, [BALL_TYPES.QUICK]: 1, [BALL_TYPES.ULTRA]: 2 }, evolutionCost: { [BALL_TYPES.GREAT]: 3 }, vp: 0 },
  { id: 'pichu-1', name: 'pichu', tier: TIERS.TIER1, ballType: BALL_TYPES.QUICK, cost: { [BALL_TYPES.ULTRA]: 2, [BALL_TYPES.QUICK]: 2 }, evolutionCost: { [BALL_TYPES.ULTRA]: 2 }, vp: 0 },
  { id: 'pichu-2', name: 'pichu', tier: TIERS.TIER1, ballType: BALL_TYPES.QUICK, cost: { [BALL_TYPES.HEAL]: 3 }, evolutionCost: { [BALL_TYPES.ULTRA]: 2 }, vp: 0 },
  { id: 'pichu-3', name: 'pichu', tier: TIERS.TIER1, ballType: BALL_TYPES.QUICK, cost: { [BALL_TYPES.GREAT]: 2, [BALL_TYPES.POKE]: 1 }, evolutionCost: { [BALL_TYPES.ULTRA]: 2 }, vp: 0 }
];

const EXTRA_TIER2_CARDS = [
  { id: 'combusken-1', name: 'combusken', tier: TIERS.TIER2, ballType: BALL_TYPES.POKE, cost: { [BALL_TYPES.POKE]: 3, [BALL_TYPES.QUICK]: 2, [BALL_TYPES.GREAT]: 2 }, evolutionCost: { [BALL_TYPES.ULTRA]: 4 }, vp: 1 },
  { id: 'combusken-2', name: 'combusken', tier: TIERS.TIER2, ballType: BALL_TYPES.POKE, cost: { [BALL_TYPES.ULTRA]: 3, [BALL_TYPES.QUICK]: 2, [BALL_TYPES.HEAL]: 2 }, evolutionCost: { [BALL_TYPES.ULTRA]: 4 }, vp: 1 },
  { id: 'frogadier-1', name: 'frogadier', tier: TIERS.TIER2, ballType: BALL_TYPES.GREAT, cost: { [BALL_TYPES.QUICK]: 4, [BALL_TYPES.POKE]: 2, [BALL_TYPES.ULTRA]: 1 }, evolutionCost: { [BALL_TYPES.ULTRA]: 3 }, vp: 2 },
  { id: 'frogadier-2', name: 'frogadier', tier: TIERS.TIER2, ballType: BALL_TYPES.GREAT, cost: { [BALL_TYPES.GREAT]: 5, [BALL_TYPES.HEAL]: 2 }, evolutionCost: { [BALL_TYPES.ULTRA]: 3 }, vp: 2 },
  { id: 'gabite-1', name: 'gabite', tier: TIERS.TIER2, ballType: BALL_TYPES.ULTRA, cost: { [BALL_TYPES.ULTRA]: 6 }, evolutionCost: { [BALL_TYPES.GREAT]: 4 }, vp: 3 },
  { id: 'gabite-2', name: 'gabite', tier: TIERS.TIER2, ballType: BALL_TYPES.ULTRA, cost: { [BALL_TYPES.QUICK]: 4, [BALL_TYPES.HEAL]: 4, [BALL_TYPES.GREAT]: 1 }, evolutionCost: { [BALL_TYPES.GREAT]: 4 }, vp: 3 },
  { id: 'kirlia-1', name: 'kirlia', tier: TIERS.TIER2, ballType: BALL_TYPES.HEAL, cost: { [BALL_TYPES.HEAL]: 5, [BALL_TYPES.POKE]: 2 }, evolutionCost: { [BALL_TYPES.QUICK]: 3 }, vp: 2 },
  { id: 'kirlia-2', name: 'kirlia', tier: TIERS.TIER2, ballType: BALL_TYPES.HEAL, cost: { [BALL_TYPES.GREAT]: 4, [BALL_TYPES.ULTRA]: 2, [BALL_TYPES.QUICK]: 1 }, evolutionCost: { [BALL_TYPES.QUICK]: 3 }, vp: 2 },
  { id: 'pikachu-1', name: 'pikachu', tier: TIERS.TIER2, ballType: BALL_TYPES.QUICK, cost: { [BALL_TYPES.QUICK]: 3, [BALL_TYPES.GREAT]: 2, [BALL_TYPES.HEAL]: 2 }, evolutionCost: { [BALL_TYPES.ULTRA]: 4 }, vp: 1 },
  { id: 'pikachu-2', name: 'pikachu', tier: TIERS.TIER2, ballType: BALL_TYPES.QUICK, cost: { [BALL_TYPES.ULTRA]: 3, [BALL_TYPES.GREAT]: 2, [BALL_TYPES.HEAL]: 2 }, evolutionCost: { [BALL_TYPES.ULTRA]: 4 }, vp: 1 }
];

const EXTRA_TIER3_CARDS = [
  { id: 'blaziken-1', name: 'blaziken', tier: TIERS.TIER3, ballType: BALL_TYPES.POKE, cost: { [BALL_TYPES.POKE]: 5, [BALL_TYPES.GREAT]: 2, [BALL_TYPES.QUICK]: 2 }, vp: 3 },
  { id: 'greninja-1', name: 'greninja', tier: TIERS.TIER3, ballType: BALL_TYPES.GREAT, cost: { [BALL_TYPES.QUICK]: 6, [BALL_TYPES.HEAL]: 4 }, vp: 4 },
  { id: 'garchomp-1', name: 'garchomp', tier: TIERS.TIER3, ballType: BALL_TYPES.ULTRA, cost: { [BALL_TYPES.HEAL]: 7, [BALL_TYPES.QUICK]: 3 }, vp: 5 },
  { id: 'gardevoir-1', name: 'gardevoir', tier: TIERS.TIER3, ballType: BALL_TYPES.HEAL, cost: { [BALL_TYPES.GREAT]: 6, [BALL_TYPES.POKE]: 4 }, vp: 4 },
  { id: 'raichu-1', name: 'raichu', tier: TIERS.TIER3, ballType: BALL_TYPES.QUICK, cost: { [BALL_TYPES.QUICK]: 5, [BALL_TYPES.GREAT]: 2, [BALL_TYPES.POKE]: 2 }, vp: 3 }
];

const EXTRA_RARE_CARDS = [
  { id: 'kangaskhan-1', name: 'kangaskhan', tier: TIERS.RARE, ballType: BALL_TYPES.ULTRA, cost: { [BALL_TYPES.MASTER]: 1, [BALL_TYPES.QUICK]: 3, [BALL_TYPES.HEAL]: 2 }, vp: 0, energyBonus: 2 },
  { id: 'mimikyu-1', name: 'mimikyu', tier: TIERS.RARE, ballType: BALL_TYPES.QUICK, cost: { [BALL_TYPES.MASTER]: 1, [BALL_TYPES.GREAT]: 3, [BALL_TYPES.ULTRA]: 2 }, vp: 0, energyBonus: 2 }
];

const EXTRA_LEGENDARY_CARDS = [
  { id: 'lugia-1', name: 'lugia', tier: TIERS.LEGENDARY, ballType: BALL_TYPES.GREAT, cost: { [BALL_TYPES.MASTER]: 1, [BALL_TYPES.ULTRA]: 3, [BALL_TYPES.QUICK]: 3, [BALL_TYPES.POKE]: 3 }, vp: 2, energyBonus: 2 },
  { id: 'hooh-1', name: 'hooh', tier: TIERS.LEGENDARY, ballType: BALL_TYPES.POKE, cost: { [BALL_TYPES.MASTER]: 1, [BALL_TYPES.GREAT]: 3, [BALL_TYPES.HEAL]: 3, [BALL_TYPES.QUICK]: 3 }, vp: 2, energyBonus: 2 }
];

// Attach the display name and image from families.js. Card `name`s above are
// permanent slot keys: to swap a creature, edit families.js, not this file.
const SLOTS = {};
Object.values(FAMILIES).forEach((members) => {
  members.forEach((member, stage) => {
    SLOTS[member.slot] = {
      family: members[0].name.toLowerCase(), stage, name: member.name, image: member.image
    };
  });
});

const dress = (cards) => cards.map((card) => {
  const slot = SLOTS[card.name];
  if (!slot) throw new Error(`families.js has no entry for "${card.name}"`);
  return { ...card, ...slot, id: card.id.replace(card.name, slot.name.toLowerCase()) };
});

const CARDS = {
  [TIERS.TIER1]: dress(TIER1_CARDS),
  [TIERS.TIER2]: dress(TIER2_CARDS),
  [TIERS.TIER3]: dress(TIER3_CARDS),
  [TIERS.RARE]: dress(RARE_CARDS),
  [TIERS.LEGENDARY]: dress(LEGENDARY_CARDS)
};

// Added to the cards above when more than 4 play.
const EXTRA_CARDS = {
  [TIERS.TIER1]: dress(EXTRA_TIER1_CARDS),
  [TIERS.TIER2]: dress(EXTRA_TIER2_CARDS),
  [TIERS.TIER3]: dress(EXTRA_TIER3_CARDS),
  [TIERS.RARE]: dress(EXTRA_RARE_CARDS),
  [TIERS.LEGENDARY]: dress(EXTRA_LEGENDARY_CARDS)
};

// 'charmander-1' -> that card's id even if families.js was changed.
const cardId = (slotId) => slotId.replace(/^[a-z]+/, (slot) => SLOTS[slot].name.toLowerCase());

module.exports = { BALL_TYPES, TIERS, CARDS, EXTRA_CARDS, cardId };
