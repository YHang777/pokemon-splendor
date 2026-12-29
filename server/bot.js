// Computer players. They only ever see viewFor(), the same view a person gets.
const { COLOURS, WILD } = require('./gameLogic');

const sum = (counts) => Object.values(counts).reduce((total, n) => total + n, 0);
const meIn = (view) => view.players.find((player) => player.id === view.you.id);

function shortfall(card, me) {
  const missing = {};
  COLOURS.forEach((type) => {
    const gap = (card.cost[type] || 0) - me.bonuses[type] - me.tokens[type];
    if (gap > 0) missing[type] = gap;
  });
  const wilds = me.tokens[WILD] - (card.cost[WILD] || 0);
  return { missing, gap: Math.max(0, sum(missing) - wilds) };
}

const worth = (card) => (card.vp || 0) * 2 + (card.energyBonus || 1) * 1.2;

function rankTargets(view, me) {
  return [...Object.values(view.display).flat(), ...me.reserved]
    .map((card) => ({ card, ...shortfall(card, me) }))
    .sort((a, b) => worth(b.card) / (b.gap + 1.5) - worth(a.card) / (a.gap + 1.5));
}

function chooseDiscard(view, me, targets) {
  const kept = { ...me.tokens };
  const tokens = {};
  const wanted = (type) => Math.max(...targets.slice(0, 3)
    .map(({ card }) => (card.cost[type] || 0) - me.bonuses[type]), 0);
  for (let i = 0; i < view.you.excessTokens; i += 1) {
    const type = COLOURS.filter((t) => kept[t] > 0)
      .sort((a, b) => (kept[b] - wanted(b)) - (kept[a] - wanted(a)))[0] || WILD;
    kept[type] -= 1;
    tokens[type] = (tokens[type] || 0) + 1;
  }
  return { type: 'discard_tokens', tokens };
}

function chooseReserve(view, me, targets) {
  if (me.reserved.length >= view.rules.reserveLimit) return null;
  const target = targets.find(({ card }) => card.tier.startsWith('tier') && !me.reserved.includes(card));
  if (target) return { type: 'reserve_card', cardId: target.card.id };
  const tier = ['tier1', 'tier2', 'tier3'].find((t) => view.deckCounts[t] > 0);
  return tier ? { type: 'reserve_card', tier } : null;
}

function chooseStones(view, targets) {
  const available = COLOURS.filter((type) => view.tokenSupply[type] > 0);
  if (available.length === 0) return null;
  const [first] = targets;
  const needs = first ? Object.entries(first.missing) : [];
  if (needs.length === 1 && needs[0][1] >= 2 && view.tokenSupply[needs[0][0]] >= 4) {
    return { type: 'take_two_same', ballType: needs[0][0] };
  }
  const score = (type) => targets.slice(0, 4)
    .reduce((total, { missing }, i) => total + (missing[type] ? 1 / (i + 1) : 0), 0);
  return {
    type: 'take_different',
    ballTypes: available.sort((a, b) => score(b) - score(a)).slice(0, Math.min(3, available.length))
  };
}

const fallback = (view, me, targets) => {
  if (view.you.mustPass) return { type: 'pass' };
  const catchable = targets.find(({ card }) => view.you.payments[card.id]);
  return chooseReserve(view, me, targets) || { type: 'catch_pokemon', cardId: catchable.card.id };
};

function chooseMove(view) {
  const me = meIn(view);
  const targets = rankTargets(view, me);
  if (view.step === 'discard') return chooseDiscard(view, me, targets);
  if (view.step === 'evolve') {
    const points = (id) => targets.find(({ card }) => card.id === id).card.vp || 0;
    const [best] = [...view.you.evolutions].sort((a, b) => points(b.toId) - points(a.toId));
    return { type: 'evolve_pokemon', ...best };
  }
  const catchable = targets.filter(({ card }) => view.you.payments[card.id])
    .sort((a, b) => worth(b.card) - worth(a.card));
  if (catchable.length) return { type: 'catch_pokemon', cardId: catchable[0].card.id };
  if (sum(me.tokens) >= view.rules.tokenLimit - 1) {
    const reserve = chooseReserve(view, me, targets);
    if (reserve) return reserve;
  }
  return chooseStones(view, targets) || fallback(view, me, targets);
}

// Used when a connected player runs out of time: keep the game moving without
// spending their stones or choosing an evolution for them.
function quickMove(view) {
  const me = meIn(view);
  const targets = rankTargets(view, me);
  if (view.step === 'discard') return chooseDiscard(view, me, targets);
  if (view.step === 'evolve') return { type: 'skip_evolve' };
  return chooseStones(view, targets) || fallback(view, me, targets);
}

module.exports = { chooseMove, quickMove };
