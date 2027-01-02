// Computer players for Tidehaven. They only see viewFor(), as a person does.
const { GOODS, GOOD_FROM } = require('./maps');

const CORNERS = [[0, -2], [1, -1], [1, 1], [0, 2], [-1, 1], [-1, -1]];
const pips = (number) => (number ? 6 - Math.abs(7 - number) : 0);
const meets = (goods, cost) => Object.entries(cost).every(([good, n]) => goods[good] >= n);

// Rebuilds the corners and paths from the tiles in the view.
function survey(view) {
  const corners = new Map();
  const paths = new Map();
  view.tiles.forEach((tile) => {
    const [x, y] = tile.id.split(',').map(Number);
    const ring = CORNERS.map(([dx, dy]) => `${x + dx},${y + dy}`);
    ring.forEach((id, i) => {
      if (!corners.has(id)) corners.set(id, { id, tiles: [], next: [] });
      corners.get(id).tiles.push(tile);
      const other = ring[(i + 1) % 6];
      const key = [id, other].sort().join('|');
      if (!paths.has(key)) paths.set(key, { id: key, trail: false, boat: false });
      if (tile.land === 'sea') paths.get(key).boat = view.sea;
      else paths.get(key).trail = true;
    });
  });
  paths.forEach((path) => {
    const [a, b] = path.id.split('|');
    corners.get(a).next.push({ to: b, path });
    corners.get(b).next.push({ to: a, path });
  });
  return corners;
}

function incomeOf(view, corners) {
  const income = Object.fromEntries(GOODS.map((good) => [good, 0]));
  Object.entries(view.buildings).filter(([, b]) => b.owner === view.you.id).forEach(([id, b]) => {
    corners.get(id).tiles.forEach((tile) => {
      if (GOOD_FROM[tile.land]) income[GOOD_FROM[tile.land]] += pips(tile.number) * (b.kind === 'town' ? 2 : 1);
    });
  });
  return income;
}

// How good a corner is: likely numbers, and goods this player still lacks.
function worth(view, corner, income) {
  const seen = new Set();
  let total = view.ports.some((port) => port.path.split('|').includes(corner.id)) ? 1.5 : 0;
  corner.tiles.forEach((tile) => {
    const good = GOOD_FROM[tile.land];
    total += pips(tile.number) * (tile.land === 'springs' ? 1.3 : 1);
    if (good && !seen.has(good) && income[good] === 0) total += 2;
    seen.add(good);
  });
  return total;
}

const isOpen = (view, corner) => corner.tiles.some((tile) => tile.land !== 'sea')
  && !view.buildings[corner.id] && corner.next.every(({ to }) => !view.buildings[to]);

// The first step towards the best free corner within reach.
function bestRoute(view, corners, income, from) {
  const me = view.you.id;
  const myIsles = new Set(Object.keys(view.buildings).filter((id) => view.buildings[id].owner === me)
    .flatMap((id) => corners.get(id).tiles.map((tile) => tile.isle)));
  const starts = from ? [from] : [...corners.keys()].filter((id) => view.buildings[id]?.owner === me
    || (!view.buildings[id] && corners.get(id).next.some(({ path }) => view.routes[path.id]?.owner === me)));
  const seen = new Set(starts);
  let layer = starts.map((id) => ({ id, first: null }));
  let best = null;
  for (let steps = 1; steps <= 5 && layer.length; steps += 1) {
    const reached = [];
    layer.forEach(({ id, first }) => corners.get(id).next.forEach(({ to, path }) => {
      if (seen.has(to) || view.routes[path.id]) return;
      const kind = path.trail && view.you.left.trail > 0 ? 'trail' : path.boat && view.you.left.boat > 0 ? 'boat' : null;
      if (!kind) return;
      seen.add(to);
      const step = first || { piece: kind, at: path.id };
      const corner = corners.get(to);
      if (isOpen(view, corner)) {
        const isNew = !myIsles.has(corner.tiles.find((tile) => tile.land !== 'sea').isle);
        const score = (worth(view, corner, income) + (isNew ? 9 : 0)) / (steps + 1);
        if (!best || score > best.score) best = { score, step };
      }
      if (!view.buildings[to]) reached.push({ id: to, first: step });
    }));
    layer = reached;
  }
  return best?.step || null;
}

// Swap spare goods at the bank if that brings `cost` closer.
function tradeFor(view, cost) {
  const { goods, rates } = view.you;
  const missing = GOODS.filter((good) => goods[good] < (cost[good] || 0) && view.bank[good] > 0);
  const spare = GOODS.filter((good) => goods[good] - (cost[good] || 0) >= rates[good])
    .sort((a, b) => goods[b] - goods[a]);
  return missing.length && spare.length ? { type: 'bank_trade', give: spare[0], get: missing[0] } : null;
}

const shortBy = (goods, cost) => GOODS.reduce((n, good) => n + Math.max(0, (cost[good] || 0) - goods[good]), 0);

function chooseStorm(view, corners) {
  const me = view.you.id;
  const scored = Object.entries(view.you.victims).map(([tile, victims]) => {
    const number = pips(view.tiles.find(({ id }) => id === tile).number);
    const around = Object.entries(view.buildings).filter(([id]) => corners.get(id).tiles.some((t) => t.id === tile));
    const score = around.reduce((total, [, b]) => {
      const owner = view.players.find(({ id }) => id === b.owner);
      if (b.owner === me) return total - 20;
      return owner.left ? total : total + number * (b.kind === 'town' ? 2 : 1) * (1 + owner.points / 5);
    }, 0);
    return { tile, victims, score };
  }).sort((a, b) => b.score - a.score);
  const [{ tile, victims }] = scored;
  const points = (id) => view.players.find((player) => player.id === id).points;
  return { type: 'move_storm', tile, victim: [...victims].sort((a, b) => points(b) - points(a))[0] };
}

function chooseMove(view) {
  const { you, step, costs } = view;
  if (step === 'roll') return { type: 'roll' };
  const corners = survey(view);
  if (step === 'storm') return chooseStorm(view, corners);
  const income = incomeOf(view, corners);
  const value = (id) => worth(view, corners.get(id), income);
  const best = (spots) => [...spots].sort((a, b) => value(b) - value(a))[0];
  if (step === 'camp') return { type: 'build', piece: 'camp', at: best(you.spots.camp) };
  if (step === 'route') {
    const camp = you.spots.trail.concat(you.spots.boat).flatMap((id) => id.split('|')).find((id) => view.buildings[id]?.owner === you.id);
    const towards = bestRoute(view, corners, income, camp);
    return { type: 'build', ...(towards || (you.spots.trail.length ? { piece: 'trail', at: you.spots.trail[0] } : { piece: 'boat', at: you.spots.boat[0] })) };
  }

  const route = bestRoute(view, corners, income);
  if (you.freeRoutes > 0) {
    const spots = ['trail', 'boat'].flatMap((piece) => you.spots[piece].map((at) => ({ piece, at })));
    const next = route || spots[0];
    return next ? { type: 'build', ...next } : { type: 'end_turn' };
  }

  // What to save for, best first.
  const goals = [];
  if (you.spots.town.length) goals.push({ cost: costs.town, move: { type: 'build', piece: 'town', at: best(you.spots.town) } });
  if (you.spots.camp.length) goals.push({ cost: costs.camp, move: { type: 'build', piece: 'camp', at: best(you.spots.camp) } });
  else if (route && you.left.camp > 0) goals.push({ cost: costs[route.piece], move: { type: 'build', ...route } });
  if (view.deckCount > 0) goals.push({ cost: costs.card, move: { type: 'buy_card' } });
  const ready = goals.find(({ cost }) => meets(you.goods, cost));
  if (ready) return ready.move;
  goals.sort((a, b) => shortBy(you.goods, a.cost) - shortBy(you.goods, b.cost));

  const playable = you.cardPlayed ? [] : you.cards;
  if (playable.includes('keeper')) return { type: 'play_card', card: 'keeper' };
  if (playable.includes('path') && route) return { type: 'play_card', card: 'path' };
  const [goal] = goals;
  if (goal) {
    const missing = GOODS.flatMap((good) => Array(Math.max(0, (goal.cost[good] || 0) - you.goods[good])).fill(good));
    if (playable.includes('bounty') && missing.length <= 2) {
      const goods = {};
      [missing[0], missing[1] || missing[0]].forEach((good) => { goods[good] = (goods[good] || 0) + 1; });
      if (meets(view.bank, goods)) return { type: 'play_card', card: 'bounty', goods };
    }
    if (playable.includes('fair')) return { type: 'play_card', card: 'fair', good: missing[0] };
    for (const { cost } of goals) {
      const trade = tradeFor(view, cost);
      if (trade) return trade;
    }
  }
  return { type: 'end_turn' };
}

// For a connected player who ran out of time: nothing of theirs is spent.
function quickMove(view) {
  return view.step === 'main' ? { type: 'end_turn' } : chooseMove(view);
}

module.exports = { chooseMove, quickMove };
