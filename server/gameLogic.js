const { v4: uuidv4 } = require('uuid');
const { BALL_TYPES, TIERS, CARDS, EXTRA_CARDS } = require('./pokemonData');

const ACTIONS = {
  TAKE_DIFFERENT: 'take_different',
  TAKE_TWO_SAME: 'take_two_same',
  RESERVE: 'reserve_card',
  CATCH: 'catch_pokemon',
  PASS: 'pass',
  DISCARD: 'discard_tokens',
  EVOLVE: 'evolve_pokemon',
  SKIP_EVOLVE: 'skip_evolve'
};

const PHASES = { PLAYING: 'playing', FINISHED: 'finished' };

// A turn is: one main action -> discard down to the limit -> optionally evolve.
const STEPS = { ACTION: 'action', DISCARD: 'discard', EVOLVE: 'evolve' };

const WILD = BALL_TYPES.MASTER;
const COLOURS = Object.values(BALL_TYPES).filter((type) => type !== WILD);
const RESERVABLE = [TIERS.TIER1, TIERS.TIER2, TIERS.TIER3];
const SPECIAL = [TIERS.RARE, TIERS.LEGENDARY];

const TOKENS_BY_PLAYERS = { 2: 4, 3: 5, 4: 7, 5: 8, 6: 10 };
const WILDS_BY_PLAYERS = { 2: 5, 3: 5, 4: 5, 5: 6, 6: 7 };
const MORE_CARDS_ABOVE = 4; // players
const QUIET_ROUNDS = 10; // with nothing caught, reserved or evolved, the game ends

// What the host may change before a game. The first value is the standard rule.
const RULE_CHOICES = {
  targetPoints: [18, 12, 24, 30],
  tokenLimit: [10, 8, 12, 15],
  reserveLimit: [3, 1, 2, 5],
  evolutions: [1, 0] // per turn; 0 means as many as you can
};
const STANDARD_RULES = Object.fromEntries(Object.entries(RULE_CHOICES).map(([name, [standard]]) => [name, standard]));
const isRule = (name, value) =>
  Object.prototype.hasOwnProperty.call(RULE_CHOICES, name) && RULE_CHOICES[name].includes(value);

const fail = (error) => ({ success: false, error });
const ok = () => ({ success: true });
const sum = (counts) => Object.values(counts).reduce((total, n) => total + n, 0);
const emptyTokens = () => Object.fromEntries([...COLOURS, WILD].map((type) => [type, 0]));

function shuffle(cards) {
  const result = [...cards];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function initializeGame(players, rules) {
  const decks = {};
  const display = {};
  Object.values(TIERS).forEach((tier) => {
    decks[tier] = shuffle(players.length > MORE_CARDS_ABOVE ? [...CARDS[tier], ...EXTRA_CARDS[tier]] : CARDS[tier]);
    display[tier] = decks[tier].splice(0, SPECIAL.includes(tier) ? 1 : 4);
  });

  const tokenSupply = emptyTokens();
  COLOURS.forEach((type) => { tokenSupply[type] = TOKENS_BY_PLAYERS[players.length]; });
  tokenSupply[WILD] = WILDS_BY_PLAYERS[players.length];

  return {
    id: uuidv4(),
    rules: { ...STANDARD_RULES, ...rules },
    quietTurns: 0,
    phase: PHASES.PLAYING,
    step: STEPS.ACTION,
    round: 1,
    turn: 1,
    finalRound: false,
    currentPlayerIndex: 0,
    players: players.map(({ id, name }) => ({
      id,
      name,
      left: false,
      tokens: emptyTokens(),
      caught: [],
      tucked: [],
      reserved: []
    })),
    tokenSupply,
    decks,
    display,
    lastAction: null,
    log: [],
    winnerIds: []
  };
}

// Points and bonuses are always derived from the face-up cards, so evolving
// can never leave the old card's value behind.
const pointsOf = (player) => player.caught.reduce((total, card) => total + (card.vp || 0), 0);

function bonusesOf(player) {
  const bonuses = Object.fromEntries(COLOURS.map((type) => [type, 0]));
  player.caught.forEach((card) => { bonuses[card.ballType] += card.energyBonus || 1; });
  return bonuses;
}

// Exact tokens to hand over, or null if the player can't afford the card.
// Wilds cover any shortfall, on top of the wild that special cards always cost.
function paymentFor(player, card) {
  const bonuses = bonusesOf(player);
  const payment = emptyTokens();
  payment[WILD] = card.cost[WILD] || 0;
  COLOURS.forEach((type) => {
    const due = Math.max(0, (card.cost[type] || 0) - bonuses[type]);
    payment[type] = Math.min(due, player.tokens[type]);
    payment[WILD] += due - payment[type];
  });
  return payment[WILD] <= player.tokens[WILD] ? payment : null;
}

const visibleCards = (game) => Object.values(game.display).flat();

function evolutionsFor(game, player) {
  const bonuses = bonusesOf(player);
  const targets = [...visibleCards(game), ...player.reserved];
  return player.caught.flatMap((from) => {
    if (!from.evolutionCost) return [];
    const ready = Object.entries(from.evolutionCost).every(([type, n]) => bonuses[type] >= n);
    if (!ready) return [];
    return targets
      .filter((to) => to.family === from.family && to.stage === from.stage + 1)
      .map((to) => ({ fromId: from.id, toId: to.id }));
  });
}

const canReserve = (game, player) =>
  player.reserved.length < game.rules.reserveLimit &&
  RESERVABLE.some((tier) => game.display[tier].length + game.decks[tier].length > 0);

// Passing is only for the rare case where nothing else is possible.
function mustPass(game, player) {
  return COLOURS.every((type) => game.tokenSupply[type] === 0) &&
    !canReserve(game, player) &&
    ![...visibleCards(game), ...player.reserved].some((card) => paymentFor(player, card));
}

function removeFromDisplay(game, card) {
  const row = game.display[card.tier];
  const index = row.indexOf(card);
  const next = game.decks[card.tier].shift();
  // Refill the same position so the other cards don't move.
  row.splice(index, 1, ...(next ? [next] : []));
}

function takeCard(game, player, cardId) {
  const reservedIndex = player.reserved.findIndex((card) => card.id === cardId);
  if (reservedIndex !== -1) return player.reserved.splice(reservedIndex, 1)[0];
  const card = visibleCards(game).find((candidate) => candidate.id === cardId);
  removeFromDisplay(game, card);
  return card;
}

const findCard = (game, player, cardId) =>
  [...visibleCards(game), ...player.reserved].find((card) => card.id === cardId);

const handlers = {
  [ACTIONS.TAKE_DIFFERENT](game, player, { ballTypes }) {
    if (!Array.isArray(ballTypes) || !ballTypes.every((type) => COLOURS.includes(type))) {
      return fail('Choose coloured tokens');
    }
    if (new Set(ballTypes).size !== ballTypes.length) return fail('Tokens must all be different');
    const available = COLOURS.filter((type) => game.tokenSupply[type] > 0).length;
    const required = Math.min(3, available);
    if (required === 0) return fail('No tokens are left to take');
    if (ballTypes.length !== required) return fail(`Take exactly ${required} different tokens`);
    if (ballTypes.some((type) => game.tokenSupply[type] < 1)) return fail('That token has run out');
    ballTypes.forEach((type) => {
      game.tokenSupply[type] -= 1;
      player.tokens[type] += 1;
    });
    game.lastAction = { playerId: player.id, type: 'take', tokens: ballTypes };
    return ok();
  },

  [ACTIONS.TAKE_TWO_SAME](game, player, { ballType }) {
    if (!COLOURS.includes(ballType)) return fail('Choose a coloured token');
    if (game.tokenSupply[ballType] < 4) return fail('There must be at least 4 of a token to take 2');
    game.tokenSupply[ballType] -= 2;
    player.tokens[ballType] += 2;
    game.lastAction = { playerId: player.id, type: 'take', tokens: [ballType, ballType] };
    return ok();
  },

  // Pass cardId for a face-up card, or tier for the top of that deck.
  [ACTIONS.RESERVE](game, player, { cardId, tier }) {
    const { reserveLimit } = game.rules;
    if (player.reserved.length >= reserveLimit) return fail(`You can only hold ${reserveLimit} reserved ${reserveLimit === 1 ? 'card' : 'cards'}`);
    let card;
    if (cardId) {
      card = visibleCards(game).find((candidate) => candidate.id === cardId);
      if (!card) return fail('That card is no longer available');
      if (SPECIAL.includes(card.tier)) return fail('Rare and legendary cards cannot be reserved');
      removeFromDisplay(game, card);
      player.reserved.push(card);
    } else {
      if (!RESERVABLE.includes(tier)) return fail('You cannot reserve from that deck');
      card = game.decks[tier].shift();
      if (!card) return fail('That deck is empty');
      player.reserved.push({ ...card, hidden: true });
    }
    const gotWild = game.tokenSupply[WILD] > 0;
    if (gotWild) {
      game.tokenSupply[WILD] -= 1;
      player.tokens[WILD] += 1;
    }
    game.lastAction = {
      playerId: player.id, type: 'reserve', card: cardId ? card.name : null, cardId: cardId || null, tier: card.tier, gotWild
    };
    return ok();
  },

  [ACTIONS.CATCH](game, player, { cardId }) {
    const card = findCard(game, player, cardId);
    if (!card) return fail('That card is no longer available');
    const payment = paymentFor(player, card);
    if (!payment) return fail('You cannot afford that card yet');
    Object.entries(payment).forEach(([type, n]) => {
      player.tokens[type] -= n;
      game.tokenSupply[type] += n;
    });
    const { hidden, ...caught } = takeCard(game, player, cardId);
    player.caught.push(caught);
    game.lastAction = { playerId: player.id, type: 'catch', card: card.name, cardId };
    return ok();
  },

  [ACTIONS.PASS](game, player) {
    if (!mustPass(game, player)) return fail('You still have a move available');
    game.lastAction = { playerId: player.id, type: 'pass' };
    return ok();
  }
};

function discard(player, game, tokens) {
  const entries = tokens && typeof tokens === 'object' ? Object.entries(tokens) : [];
  const valid = entries.every(([type, n]) =>
    Object.prototype.hasOwnProperty.call(player.tokens, type) &&
    Number.isInteger(n) && n >= 0 && n <= player.tokens[type]);
  if (!valid) return fail('You cannot return those tokens');
  const excess = sum(player.tokens) - game.rules.tokenLimit;
  if (sum(Object.fromEntries(entries)) !== excess) return fail(`Return exactly ${excess} tokens`);
  entries.forEach(([type, n]) => {
    player.tokens[type] -= n;
    game.tokenSupply[type] += n;
  });
  return ok();
}

function evolve(game, player, { fromId, toId }) {
  const allowed = evolutionsFor(game, player)
    .some((option) => option.fromId === fromId && option.toId === toId);
  if (!allowed) return fail('That evolution is not possible');
  const index = player.caught.findIndex((card) => card.id === fromId);
  const from = player.caught[index];
  const { hidden, ...to } = takeCard(game, player, toId);
  player.caught[index] = to;
  player.tucked.push(from);
  game.lastAction = { playerId: player.id, type: 'evolve', from: from.name, fromId, card: to.name, cardId: toId, images: [from.image, to.image] };
  return ok();
}

function finish(game) {
  const active = game.players.filter((player) => !player.left);
  const rank = (player) => [pointsOf(player), player.tucked.length, player.caught.length];
  const compare = (a, b) => {
    const [x, y] = [rank(a), rank(b)];
    const i = x.findIndex((value, index) => value !== y[index]);
    return i === -1 ? 0 : y[i] - x[i];
  };
  const [best] = [...active].sort(compare);
  game.phase = PHASES.FINISHED;
  game.winnerIds = active.filter((player) => compare(player, best) === 0).map((player) => player.id);
}

// With high targets the cards can run out before anyone gets there.
function isStuck(game) {
  const noCards = visibleCards(game).length === 0 && game.players.every((player) => player.left || player.reserved.length === 0);
  return noCards || game.quietTurns >= QUIET_ROUNDS * game.players.filter((player) => !player.left).length;
}

function endTurn(game) {
  const current = game.players[game.currentPlayerIndex];
  if (!current.left && pointsOf(current) >= game.rules.targetPoints) game.finalRound = true;
  game.quietTurns = ['take', 'pass'].includes(game.lastAction?.type) ? game.quietTurns + 1 : 0;
  game.step = STEPS.ACTION;
  game.turn += 1;
  let index = game.currentPlayerIndex;
  do {
    index += 1;
    if (index === game.players.length) {
      // Everyone has now had the same number of turns.
      if (game.finalRound || isStuck(game)) return finish(game);
      index = 0;
      game.round += 1;
    }
  } while (game.players[index].left);
  game.currentPlayerIndex = index;
  return undefined;
}

// Move to the next step the player actually needs to act on.
function advance(game, player, completed, skipped) {
  const mayEvolve = completed !== STEPS.EVOLVE || (game.rules.evolutions === 0 && !skipped);
  if (completed === STEPS.ACTION && sum(player.tokens) > game.rules.tokenLimit) {
    game.step = STEPS.DISCARD;
  } else if (mayEvolve && evolutionsFor(game, player).length > 0) {
    game.step = STEPS.EVOLVE;
  } else {
    endTurn(game);
  }
}

function processAction(game, playerId, action) {
  if (game.phase !== PHASES.PLAYING) return fail('The game is over');
  const player = game.players[game.currentPlayerIndex];
  if (player.id !== playerId) return fail('It is not your turn');
  if (!action || typeof action !== 'object') return fail('Unknown action');

  const { step, lastAction } = game;
  let result = fail('You cannot do that right now');
  if (step === STEPS.ACTION && Object.prototype.hasOwnProperty.call(handlers, action.type)) {
    result = handlers[action.type](game, player, action);
  } else if (step === STEPS.DISCARD && action.type === ACTIONS.DISCARD) {
    result = discard(player, game, action.tokens);
  } else if (step === STEPS.EVOLVE && action.type === ACTIONS.EVOLVE) {
    result = evolve(game, player, action);
  } else if (step === STEPS.EVOLVE && action.type === ACTIONS.SKIP_EVOLVE) {
    result = ok();
  }

  if (result.success) {
    if (game.lastAction !== lastAction) {
      game.lastAction.seq = (lastAction?.seq || 0) + 1;
      game.log = [...game.log, game.lastAction].slice(-5);
    }
    advance(game, player, step, action.type === ACTIONS.SKIP_EVOLVE);
  }
  return result;
}

// A player who leaves returns their tokens and is skipped from then on.
function removePlayer(game, playerId) {
  const index = game.players.findIndex((player) => player.id === playerId);
  if (index === -1 || game.phase !== PHASES.PLAYING || game.players[index].left) return;
  const player = game.players[index];
  player.left = true;
  Object.keys(player.tokens).forEach((type) => {
    game.tokenSupply[type] += player.tokens[type];
    player.tokens[type] = 0;
  });
  // The last round only counts while someone who reached the target is playing.
  if (!game.players.some((other) => !other.left && pointsOf(other) >= game.rules.targetPoints)) game.finalRound = false;
  const remaining = game.players.filter((other) => !other.left).length;
  if (remaining === 1) finish(game);
  else if (remaining > 1 && index === game.currentPlayerIndex) endTurn(game);
}

// What one player is allowed to see: no deck contents, and no cards that an
// opponent reserved face down.
function viewFor(game, viewerId) {
  const viewer = game.players.find((player) => player.id === viewerId);
  const current = game.players[game.currentPlayerIndex];
  const isTurn = game.phase === PHASES.PLAYING && current.id === viewerId;
  const payments = {};
  if (viewer) {
    [...visibleCards(game), ...viewer.reserved].forEach((card) => {
      const payment = paymentFor(viewer, card);
      if (payment) payments[card.id] = payment;
    });
  }
  return {
    id: game.id,
    rules: game.rules,
    phase: game.phase,
    step: game.step,
    round: game.round,
    turn: game.turn,
    finalRound: game.finalRound,
    currentPlayerId: current.id,
    tokenSupply: game.tokenSupply,
    deckCounts: Object.fromEntries(Object.entries(game.decks).map(([t, cards]) => [t, cards.length])),
    display: game.display,
    lastAction: game.lastAction,
    log: game.log,
    winnerIds: game.winnerIds,
    players: game.players.map((player) => ({
      id: player.id,
      name: player.name,
      left: player.left,
      tokens: player.tokens,
      points: pointsOf(player),
      bonuses: bonusesOf(player),
      caught: player.caught,
      tuckedCount: player.tucked.length,
      reserved: player.reserved.map((card) =>
        (card.hidden && player.id !== viewerId ? { hidden: true, tier: card.tier } : card))
    })),
    you: viewer && {
      id: viewerId,
      isTurn,
      payments,
      evolutions: isTurn && game.step === STEPS.EVOLVE ? evolutionsFor(game, viewer) : [],
      excessTokens: Math.max(0, sum(viewer.tokens) - game.rules.tokenLimit),
      mustPass: isTurn && game.step === STEPS.ACTION && mustPass(game, viewer)
    }
  };
}

module.exports = {
  ACTIONS, PHASES, STEPS, COLOURS, WILD, RULE_CHOICES, STANDARD_RULES, isRule,
  initializeGame, processAction, removePlayer, viewFor,
  paymentFor, pointsOf, bonusesOf, evolutionsFor
};
