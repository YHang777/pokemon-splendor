// The rules of Tidehaven: settle the islands, trade goods, outlast the storm.
const { v4: uuidv4 } = require('uuid');
const { MAPS, GOODS, GOOD_FROM, buildBoard, shuffle, otherEnd } = require('./maps');

const PHASES = { PLAYING: 'playing', FINISHED: 'finished' };
const COSTS = {
  trail: { timber: 1, reed: 1 },
  boat: { timber: 1, honey: 1 },
  camp: { timber: 1, reed: 1, honey: 1, fruit: 1 },
  town: { fruit: 2, crystal: 3 },
  card: { honey: 1, fruit: 1, crystal: 1 }
};
const PIECES = { trail: 15, boat: 15, camp: 5, town: 4 };
// keeper: move the storm. path: two free trails or boats. bounty: any two
// goods. fair: everyone hands over up to two of a good. landmark: a point.
const CARDS = { keeper: 14, landmark: 5, path: 3, bounty: 3, fair: 3 };
const BANK = { small: 19, large: 28 };
const ROUTE_LEAST = 5;
const KEEPERS_LEAST = 3;
const ISLE_BONUS = 2;
const LAST_ROUND = 150; // nobody should ever see this; it only stops endless games

// The first value is the standard rule.
const RULE_CHOICES = {
  map: Object.keys(MAPS),
  targetPoints: [10, 8, 12, 14],
  safeGoods: [7, 9, 12]
};
const STANDARD_RULES = Object.fromEntries(Object.entries(RULE_CHOICES).map(([name, [standard]]) => [name, standard]));
const isRule = (name, value) =>
  Object.prototype.hasOwnProperty.call(RULE_CHOICES, name) && RULE_CHOICES[name].includes(value);

const fail = (error) => ({ success: false, error });
const ok = () => ({ success: true });
const sum = (counts) => Object.values(counts).reduce((total, n) => total + n, 0);
const none = () => Object.fromEntries(GOODS.map((good) => [good, 0]));
const has = (goods, cost) => Object.entries(cost).every(([good, n]) => goods[good] >= n);
const handOver = (from, to, goods) => Object.entries(goods).forEach(([good, n]) => { from[good] -= n; to[good] += n; });
const die = () => 1 + Math.floor(Math.random() * 6);

function initializeGame(players, rules) {
  const all = { ...STANDARD_RULES, ...rules };
  const board = buildBoard(all.map, players.length);
  const large = players.length > 4;
  const seats = players.map((_, i) => i);
  const deck = Object.entries(CARDS).flatMap(([card, n]) => Array(large ? Math.ceil(n * 1.35) : n).fill(card));
  return {
    id: uuidv4(),
    rules: all,
    phase: PHASES.PLAYING,
    step: 'camp',
    round: 0,
    turn: 1,
    setup: [...seats, ...[...seats].reverse()],
    setupAt: 0,
    setupCamp: null,
    currentPlayerIndex: 0,
    board,
    storm: [...board.tiles.values()].find((tile) => tile.land === 'dunes').id,
    buildings: {}, // corner -> { owner, kind }
    routes: {}, // path -> { owner, kind }
    bank: Object.fromEntries(GOODS.map((good) => [good, large ? BANK.large : BANK.small])),
    deck: shuffle(deck),
    dice: null,
    offer: null,
    freeRoutes: 0,
    cardPlayed: false,
    routeHolder: null,
    keeperHolder: null,
    players: players.map(({ id, name, isBot }) => ({
      id, name, isBot: !!isBot, left: false, goods: none(), cards: [], fresh: [], keepers: 0, started: [], isles: []
    })),
    lastAction: null,
    log: [],
    winnerIds: []
  };
}

// --- Counting ------------------------------------------------------------

const built = (game, player, kind) =>
  Object.values(kind === 'camp' || kind === 'town' ? game.buildings : game.routes)
    .filter((piece) => piece.owner === player.id && piece.kind === kind).length;

// What everyone can see. Landmarks stay secret until the end.
const publicPoints = (game, player) => built(game, player, 'camp') + built(game, player, 'town') * 2
  + player.isles.length * ISLE_BONUS
  + (game.routeHolder === player.id ? 2 : 0) + (game.keeperHolder === player.id ? 2 : 0);
const pointsOf = (game, player) =>
  publicPoints(game, player) + [...player.cards, ...player.fresh].filter((card) => card === 'landmark').length;

const blockedBy = (game, corner, playerId) => game.buildings[corner] && game.buildings[corner].owner !== playerId;

// The longest line without using a piece twice. Rivals' buildings cut it.
function routeLength(game, playerId) {
  const mine = new Set(Object.keys(game.routes).filter((id) => game.routes[id].owner === playerId));
  const used = new Set();
  const walk = (corner) => {
    let best = 0;
    game.board.corners.get(corner).paths.forEach((id) => {
      if (!mine.has(id) || used.has(id)) return;
      used.add(id);
      const end = otherEnd(game.board.paths.get(id), corner);
      best = Math.max(best, 1 + (blockedBy(game, end, playerId) ? 0 : walk(end)));
      used.delete(id);
    });
    return best;
  };
  const starts = new Set([...mine].flatMap((id) => game.board.paths.get(id).ends));
  return Math.max(0, ...[...starts].map(walk));
}

function updateAwards(game) {
  const active = game.players.filter((player) => !player.left);
  const decide = (holder, least, scoreOf) => {
    const scores = active.map((player) => [player.id, scoreOf(player)]);
    const top = Math.max(0, ...scores.map(([, n]) => n));
    if (top < least) return null;
    const leaders = scores.filter(([, n]) => n === top).map(([id]) => id);
    if (leaders.includes(holder)) return holder; // a tie doesn't take it away
    return leaders.length === 1 ? leaders[0] : null;
  };
  active.forEach((player) => { player.route = routeLength(game, player.id); });
  game.routeHolder = decide(game.routeHolder, ROUTE_LEAST, (player) => player.route);
  game.keeperHolder = decide(game.keeperHolder, KEEPERS_LEAST, (player) => player.keepers);
}

// What the bank takes for one of anything else.
function ratesOf(game, player) {
  const ports = new Set(Object.entries(game.buildings).filter(([, b]) => b.owner === player.id)
    .map(([corner]) => game.board.corners.get(corner).port));
  return Object.fromEntries(GOODS.map((good) => [good, ports.has(good) ? 2 : ports.has('any') ? 3 : 4]));
}

// --- Where things may go ---------------------------------------------------

const roomy = (game, corner) => corner.isle !== null && !game.buildings[corner.id]
  && corner.paths.every((id) => !game.buildings[otherEnd(game.board.paths.get(id), corner.id)]);

const touches = (game, corner, playerId) =>
  game.board.corners.get(corner).paths.some((id) => game.routes[id]?.owner === playerId);

function campSpots(game, player) {
  if (built(game, player, 'camp') >= PIECES.camp) return [];
  return [...game.board.corners.values()]
    .filter((corner) => roomy(game, corner) && (game.round === 0 ? corner.home : touches(game, corner.id, player.id)))
    .map(({ id }) => id);
}

const townSpots = (game, player) => (built(game, player, 'town') >= PIECES.town ? []
  : Object.keys(game.buildings).filter((id) => game.buildings[id].owner === player.id && game.buildings[id].kind === 'camp'));

function routeSpots(game, player, kind) {
  if (built(game, player, kind) >= PIECES[kind]) return [];
  const reaches = (corner) => (game.round === 0 ? corner === game.setupCamp
    : game.buildings[corner]?.owner === player.id || (!game.buildings[corner] && touches(game, corner, player.id)));
  return [...game.board.paths.values()]
    .filter((path) => path[kind] && !game.routes[path.id] && path.ends.some(reaches)).map(({ id }) => id);
}

const spotsFor = (game, player, kind) => {
  if (kind === 'camp') return campSpots(game, player);
  return kind === 'town' ? townSpots(game, player) : routeSpots(game, player, kind);
};

const victimsAt = (game, tile, playerId) => game.players.filter((other) => other.id !== playerId && sum(other.goods) > 0
  && Object.entries(game.buildings).some(([corner, b]) => b.owner === other.id && game.board.corners.get(corner).tiles.includes(tile)))
  .map(({ id }) => id);

// --- Goods -----------------------------------------------------------------

function produce(game, number) {
  const due = game.players.map(() => none());
  Object.entries(game.buildings).forEach(([corner, { owner, kind }]) => {
    const index = game.players.findIndex(({ id }) => id === owner);
    const player = game.players[index];
    if (player.left) return;
    game.board.corners.get(corner).tiles.forEach((id) => {
      const tile = game.board.tiles.get(id);
      if (tile.number !== number || id === game.storm) return;
      for (let i = 0; i < (kind === 'town' ? 2 : 1); i += 1) {
        // Hot springs give whatever you have least of.
        const good = GOOD_FROM[tile.land] || [...GOODS].sort((a, b) =>
          (player.goods[a] + due[index][a]) - (player.goods[b] + due[index][b]))[0];
        due[index][good] += 1;
      }
    });
  });
  GOODS.forEach((good) => {
    const wanting = due.filter((goods) => goods[good] > 0);
    if (wanting.reduce((n, goods) => n + goods[good], 0) <= game.bank[good]) return;
    // Too little left for everyone: one player alone gets the rest, several get none.
    wanting.forEach((goods) => { goods[good] = wanting.length === 1 ? game.bank[good] : 0; });
  });
  const gains = {};
  due.forEach((goods, i) => {
    if (sum(goods) === 0) return;
    handOver(game.bank, game.players[i].goods, goods);
    gains[game.players[i].id] = goods;
  });
  return gains;
}

const handOf = (goods) => GOODS.flatMap((good) => Array(goods[good]).fill(good));

// The storm blows half of a big store back to the bank, picked at random.
function blowAway(game) {
  const losses = {};
  game.players.forEach((player) => {
    const held = sum(player.goods);
    if (held <= game.rules.safeGoods) return;
    shuffle(handOf(player.goods)).slice(0, Math.floor(held / 2)).forEach((good) => { player.goods[good] -= 1; game.bank[good] += 1; });
    losses[player.id] = Math.floor(held / 2);
  });
  return losses;
}

const isGoods = (value, least, most) => !!value && typeof value === 'object' && !Array.isArray(value)
  && Object.entries(value).every(([good, n]) => GOODS.includes(good) && Number.isInteger(n) && n > 0)
  && sum(value) >= least && sum(value) <= most;

// Computer players answer offers at once. They want something they are short
// of, for things they can spare, and never help someone who is about to win.
function botAgrees(game, bot, from, { give, get }) {
  if (!has(bot.goods, get) || sum(give) < sum(get)) return false;
  if (publicPoints(game, from) >= game.rules.targetPoints - 2) return false;
  return Object.keys(give).some((good) => bot.goods[good] === 0)
    && Object.entries(get).every(([good, n]) => bot.goods[good] - n >= 1);
}

// --- Actions -----------------------------------------------------------------

const note = (game, player, type, more) => { game.lastAction = { playerId: player.id, type, ...more }; };

function place(game, player, kind, spot) {
  if (kind === 'camp' || kind === 'town') {
    game.buildings[spot] = { owner: player.id, kind };
    const { isle } = game.board.corners.get(spot);
    if (game.round === 0) player.started.push(isle);
    else if (!player.started.includes(isle) && !player.isles.includes(isle)) player.isles.push(isle);
  } else {
    game.routes[spot] = { owner: player.id, kind };
  }
  updateAwards(game);
}

const handlers = {
  roll: {
    steps: ['roll'],
    run(game, player) {
      game.dice = [die(), die()];
      const number = sum(game.dice);
      if (number === 7) {
        game.step = 'storm';
        game.after = 'main';
        note(game, player, 'roll', { number, losses: blowAway(game) });
      } else {
        game.step = 'main';
        note(game, player, 'roll', { number, gains: produce(game, number) });
      }
      return ok();
    }
  },

  move_storm: {
    steps: ['storm'],
    run(game, player, { tile, victim }) {
      const to = typeof tile === 'string' && game.board.tiles.get(tile);
      if (!to || to.land === 'sea') return fail('The storm must go over land');
      if (tile === game.storm) return fail('The storm must move somewhere else');
      const victims = victimsAt(game, tile, player.id);
      if (victims.length > 0 && !victims.includes(victim)) return fail('Choose who to take a good from');
      game.storm = tile;
      const from = game.players.find(({ id }) => id === victim && victims.length > 0);
      if (from) {
        const [good] = shuffle(handOf(from.goods));
        handOver(from.goods, player.goods, { [good]: 1 });
      }
      game.step = game.after;
      note(game, player, 'storm', { victim: from?.id || null, tile });
      return ok();
    }
  },

  build: {
    steps: ['camp', 'route', 'main'],
    run(game, player, { piece, at }) {
      const isRoute = piece === 'trail' || piece === 'boat';
      if (typeof piece !== 'string' || !Object.prototype.hasOwnProperty.call(PIECES, piece)) return fail('You cannot build that');
      if (game.step === 'camp' && piece !== 'camp') return fail('Place a camp first');
      if (game.step === 'route' && !isRoute) return fail('Now place a trail or a boat beside your camp');
      if (!spotsFor(game, player, piece).includes(at)) return fail('That cannot go there');
      if (game.step === 'main') {
        if (isRoute && game.freeRoutes > 0) game.freeRoutes -= 1;
        else if (!has(player.goods, COSTS[piece])) return fail('You need more goods for that');
        else handOver(player.goods, game.bank, COSTS[piece]);
      }
      place(game, player, piece, at);
      note(game, player, 'build', { piece, at });
      if (game.step === 'camp') {
        game.setupCamp = at;
        game.step = 'route';
        // The second camp brings one good from each tile around it.
        if (player.started.length === 2) {
          game.board.corners.get(at).tiles.forEach((id) => {
            const { land } = game.board.tiles.get(id);
            if (GOOD_FROM[land]) handOver(game.bank, player.goods, { [GOOD_FROM[land]]: 1 });
          });
        }
      } else if (game.step === 'route') {
        endTurn(game);
      }
      return ok();
    }
  },

  buy_card: {
    steps: ['main'],
    run(game, player) {
      if (game.deck.length === 0) return fail('No discovery cards are left');
      if (!has(player.goods, COSTS.card)) return fail('You need more goods for that');
      handOver(player.goods, game.bank, COSTS.card);
      player.fresh.push(game.deck.pop());
      note(game, player, 'buy_card');
      return ok();
    }
  },

  play_card: {
    steps: ['roll', 'main'],
    run(game, player, { card, goods, good }) {
      if (game.cardPlayed) return fail('You can play one card each turn');
      if (card === 'landmark') return fail('Landmarks count by themselves');
      if (!player.cards.includes(card)) {
        return fail(player.fresh.includes(card) ? 'You can play that from your next turn' : 'You do not have that card');
      }
      if (card !== 'keeper' && game.step === 'roll') return fail('Roll the dice first');
      const more = {};
      if (card === 'keeper') {
        player.keepers += 1;
        game.after = game.step;
        game.step = 'storm';
      } else if (card === 'path') {
        if (![...routeSpots(game, player, 'trail'), ...routeSpots(game, player, 'boat')].length) return fail('You have nowhere to build');
        game.freeRoutes = 2;
      } else if (card === 'bounty') {
        if (!isGoods(goods, 2, 2)) return fail('Choose two goods');
        if (!has(game.bank, goods)) return fail('The bank has run out of that');
        handOver(game.bank, player.goods, goods);
      } else {
        if (!GOODS.includes(good)) return fail('Choose a good');
        more.good = good;
        more.count = 0;
        game.players.forEach((other) => {
          if (other === player) return;
          const n = Math.min(2, other.goods[good]);
          handOver(other.goods, player.goods, { [good]: n });
          more.count += n;
        });
      }
      player.cards.splice(player.cards.indexOf(card), 1);
      game.cardPlayed = true;
      updateAwards(game);
      note(game, player, 'play_card', { card, ...more });
      return ok();
    }
  },

  bank_trade: {
    steps: ['main'],
    run(game, player, { give, get }) {
      if (!GOODS.includes(give) || !GOODS.includes(get) || give === get) return fail('Choose two different goods');
      const rate = ratesOf(game, player)[give];
      if (player.goods[give] < rate) return fail(`That takes ${rate} of the same good`);
      if (game.bank[get] < 1) return fail('The bank has run out of that');
      handOver(player.goods, game.bank, { [give]: rate });
      handOver(game.bank, player.goods, { [get]: 1 });
      note(game, player, 'bank_trade', { give, get, rate });
      return ok();
    }
  },

  offer: {
    steps: ['main'],
    run(game, player, { give, get }) {
      if (!isGoods(give, 1, 8) || !isGoods(get, 1, 8)) return fail('Choose what to give and what to get');
      if (Object.keys(give).some((good) => get[good])) return fail('You cannot trade a good for itself');
      if (!has(player.goods, give)) return fail('You do not have those goods');
      const offer = { from: player.id, give: { ...give }, get: { ...get }, yes: [], no: [] };
      game.players.filter((other) => other !== player && !other.left && other.isBot)
        .forEach((bot) => offer[botAgrees(game, bot, player, offer) ? 'yes' : 'no'].push(bot.id));
      game.offer = offer;
      note(game, player, 'offer', { give: offer.give, get: offer.get });
      return ok();
    }
  },

  accept: {
    steps: ['main'],
    run(game, player, { with: id }) {
      const { offer } = game;
      const other = game.players.find((candidate) => candidate.id === id);
      if (!offer || !other || !offer.yes.includes(id)) return fail('They have not agreed to that');
      if (!has(player.goods, offer.give) || !has(other.goods, offer.get)) return fail('Someone no longer has those goods');
      handOver(player.goods, other.goods, offer.give);
      handOver(other.goods, player.goods, offer.get);
      game.offer = null;
      note(game, player, 'trade', { with: id, give: offer.give, get: offer.get });
      return ok();
    }
  },

  cancel_offer: { steps: ['main'], run(game) { game.offer = null; return ok(); } },

  end_turn: {
    steps: ['main'],
    run(game, player) {
      note(game, player, 'end_turn');
      endTurn(game);
      return ok();
    }
  }
};

// --- Turns ---------------------------------------------------------------------

function finish(game) {
  const active = game.players.filter((player) => !player.left);
  const best = Math.max(...active.map((player) => pointsOf(game, player)));
  game.phase = PHASES.FINISHED;
  game.offer = null;
  game.winnerIds = active.filter((player) => pointsOf(game, player) === best).map(({ id }) => id);
}

// You can only win on your own turn.
function checkWin(game) {
  const player = game.players[game.currentPlayerIndex];
  if (game.phase === PHASES.PLAYING && game.round > 0 && !player.left && pointsOf(game, player) >= game.rules.targetPoints) {
    game.phase = PHASES.FINISHED;
    game.offer = null;
    game.winnerIds = [player.id];
  }
}

function endTurn(game) {
  const ending = game.players[game.currentPlayerIndex];
  ending.cards.push(...ending.fresh);
  ending.fresh = [];
  game.offer = null;
  game.freeRoutes = 0;
  game.cardPlayed = false;
  game.turn += 1;
  if (game.round === 0) {
    do { game.setupAt += 1; } while (game.setupAt < game.setup.length && game.players[game.setup[game.setupAt]].left);
    if (game.setupAt < game.setup.length) {
      game.currentPlayerIndex = game.setup[game.setupAt];
      game.step = 'camp';
      return;
    }
    game.round = 1;
    game.currentPlayerIndex = game.players.findIndex((player) => !player.left);
  } else {
    do {
      game.currentPlayerIndex += 1;
      if (game.currentPlayerIndex === game.players.length) {
        game.currentPlayerIndex = 0;
        game.round += 1;
        if (game.round > LAST_ROUND) { finish(game); return; }
      }
    } while (game.players[game.currentPlayerIndex].left);
  }
  game.step = 'roll';
}

function answer(game, player, { yes }) {
  const { offer } = game;
  if (!offer || offer.from === player.id || player.left) return fail('That offer is gone');
  if (yes && !has(player.goods, offer.get)) return fail('You do not have those goods');
  offer.yes = offer.yes.filter((id) => id !== player.id);
  offer.no = offer.no.filter((id) => id !== player.id);
  offer[yes ? 'yes' : 'no'].push(player.id);
  return ok();
}

function processAction(game, playerId, action) {
  if (game.phase !== PHASES.PLAYING) return fail('The game is over');
  if (!action || typeof action.type !== 'string') return fail('Unknown action');
  const player = game.players.find(({ id }) => id === playerId);
  if (player && action.type === 'answer_offer') return answer(game, player, action);
  if (!player || game.players[game.currentPlayerIndex] !== player) return fail('It is not your turn');
  const handler = Object.prototype.hasOwnProperty.call(handlers, action.type) && handlers[action.type];
  if (!handler || !handler.steps.includes(game.step)) return fail('You cannot do that right now');

  const { lastAction } = game;
  const result = handler.run(game, player, action);
  if (result.success) {
    if (game.lastAction !== lastAction) {
      game.lastAction.seq = (lastAction?.seq || 0) + 1;
      if (action.type !== 'end_turn') game.log = [...game.log, game.lastAction].slice(-8);
    }
    checkWin(game);
  }
  return result;
}

// Someone who leaves gives their goods back. What they built stays.
function removePlayer(game, playerId) {
  const index = game.players.findIndex(({ id }) => id === playerId);
  if (index === -1 || game.phase !== PHASES.PLAYING || game.players[index].left) return;
  const player = game.players[index];
  player.left = true;
  handOver(player.goods, game.bank, { ...player.goods });
  if (game.offer) {
    game.offer.yes = game.offer.yes.filter((id) => id !== playerId);
    game.offer.no = game.offer.no.filter((id) => id !== playerId);
  }
  updateAwards(game);
  const remaining = game.players.filter((other) => !other.left).length;
  if (remaining === 1) finish(game);
  else if (remaining > 1 && index === game.currentPlayerIndex) { endTurn(game); checkWin(game); }
}

// What one player may see. Others' goods and cards are only counted.
function viewFor(game, viewerId) {
  const viewer = game.players.find(({ id }) => id === viewerId);
  const current = game.players[game.currentPlayerIndex];
  const over = game.phase === PHASES.FINISHED;
  const isTurn = !over && current.id === viewerId;
  const building = isTurn && ['camp', 'route', 'main'].includes(game.step);
  const affords = (kind) => game.step !== 'main' || has(viewer.goods, COSTS[kind]) || (game.freeRoutes > 0 && (kind === 'trail' || kind === 'boat'));
  return {
    id: game.id,
    rules: game.rules,
    phase: game.phase,
    step: game.step,
    round: game.round,
    turn: game.turn,
    currentPlayerId: current.id,
    sea: game.board.sea,
    tiles: [...game.board.tiles.values()].map(({ id, land, number, isle }) => ({ id, land, number, isle })),
    ports: game.board.ports,
    storm: game.storm,
    buildings: game.buildings,
    routes: game.routes,
    bank: game.bank,
    deckCount: game.deck.length,
    dice: game.dice,
    offer: game.offer,
    costs: COSTS,
    lastAction: game.lastAction,
    log: game.log,
    winnerIds: game.winnerIds,
    players: game.players.map((player) => ({
      id: player.id,
      name: player.name,
      left: player.left,
      goodsCount: sum(player.goods),
      cardCount: player.cards.length + player.fresh.length,
      keepers: player.keepers,
      route: player.route || 0,
      isles: player.isles.length,
      hasRoute: game.routeHolder === player.id,
      hasKeepers: game.keeperHolder === player.id,
      points: over || player.id === viewerId ? pointsOf(game, player) : publicPoints(game, player)
    })),
    you: viewer && {
      id: viewerId,
      isTurn,
      goods: viewer.goods,
      cards: viewer.cards,
      fresh: viewer.fresh,
      cardPlayed: game.cardPlayed,
      freeRoutes: isTurn ? game.freeRoutes : 0,
      rates: ratesOf(game, viewer),
      left: Object.fromEntries(Object.entries(PIECES).map(([kind, n]) => [kind, n - built(game, viewer, kind)])),
      // Every place a piece could go, and whether you can pay for it now.
      spots: building ? Object.fromEntries(Object.keys(PIECES).map((kind) => [kind, spotsFor(game, viewer, kind)])) : null,
      affords: building ? Object.fromEntries([...Object.keys(PIECES), 'card'].map((kind) => [kind, affords(kind)])) : null,
      victims: isTurn && game.step === 'storm'
        ? Object.fromEntries([...game.board.tiles.values()].filter(({ id, land }) => land !== 'sea' && id !== game.storm)
          .map(({ id }) => [id, victimsAt(game, id, viewerId)])) : null
    }
  };
}

module.exports = {
  PHASES, COSTS, RULE_CHOICES, STANDARD_RULES, isRule, initializeGame, processAction, removePlayer, viewFor,
  pointsOf, routeLength, updateAwards, ratesOf, spotsFor
};
