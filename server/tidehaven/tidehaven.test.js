const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('./logic');
const { MAPS, GOODS, buildBoard, otherEnd } = require('./maps');
const { chooseMove, quickMove } = require('./bot');

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, isBot: true }));
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const now = (g) => g.players[g.currentPlayerIndex];
const act = (g, type, more) => T.processAction(g, now(g).id, { type, ...more });
const botMove = (g) => {
  const action = chooseMove(T.viewFor(g, now(g).id));
  const result = T.processAction(g, now(g).id, action);
  assert.ok(result.success, `${JSON.stringify(action)}: ${result.error}`);
  return action;
};
// Past the setup, with the first player about to act.
function ready(n = 2, rules) {
  const g = T.initializeGame(people(n), rules);
  while (g.round === 0) botMove(g);
  g.step = 'main';
  return g;
}
const give = (g, player, goods) => Object.entries(goods).forEach(([good, n]) => { player.goods[good] += n; g.bank[good] -= n; });
const empty = (g) => g.players.forEach((p) => GOODS.forEach((good) => { g.bank[good] += p.goods[good]; p.goods[good] = 0; }));

test('every map, at both sizes, has fair land, numbers, ports and a way to sail', () => {
  Object.keys(MAPS).forEach((name) => [4, 6].forEach((n) => {
    for (let i = 0; i < 25; i += 1) {
      const b = buildBoard(name, n);
      const tiles = [...b.tiles.values()];
      const land = tiles.filter((t) => t.land !== 'sea');
      assert.ok(land.length >= (n > 4 ? 30 : 19), `${name} ${land.length}`);
      assert.ok(land.some((t) => t.land === 'dunes'));
      land.forEach((t) => assert.equal(t.number === null, t.land === 'dunes'));
      assert.ok(land.every((t) => t.number !== 7));
      ['grove', 'marsh', 'meadow', 'orchard', 'peaks'].forEach((l) => assert.ok(land.filter((t) => t.land === l).length >= 3, `${name} ${l}`));
      b.paths.forEach((p) => { if (p.tiles.length === 2) assert.ok(!p.tiles.every((id) => [6, 8].includes(b.tiles.get(id).number)), `${name}: 6 and 8 touch`); });
      assert.ok(b.ports.length >= 5, `${name} ports ${b.ports.length}`);
      assert.equal(new Set(b.ports.map((p) => p.sea)).size, b.ports.length, 'ports overlap');
      const isles = new Set(land.map((t) => t.isle)).size;
      assert.equal(isles > 1, MAPS[name].sea, name);
      if (name === 'twins') assert.equal(isles, 2);
      // Every island can be reached from the first.
      const [first] = b.corners.keys();
      const seen = new Set([first]);
      const queue = [first];
      while (queue.length) {
        const at = queue.pop();
        b.corners.get(at).paths.forEach((id) => { const to = otherEnd(b.paths.get(id), at); if (!seen.has(to)) { seen.add(to); queue.push(to); } });
      }
      assert.equal(seen.size, b.corners.size, `${name} is in two pieces`);
    }
  }));
});

test('setup goes round and back, and the second camp brings goods', () => {
  const g = T.initializeGame(people(3));
  const order = [];
  while (g.round === 0) { if (g.step === 'camp') order.push(g.currentPlayerIndex); botMove(g); }
  assert.deepEqual(order, [0, 1, 2, 2, 1, 0]);
  assert.equal(g.step, 'roll');
  g.players.forEach((p) => { assert.equal(T.pointsOf(g, p), 2); assert.ok(sum(p.goods) >= 1 && sum(p.goods) <= 3); });
});

test('camps keep their distance and must join your own routes', () => {
  const g = ready();
  const p = now(g);
  empty(g);
  give(g, p, { timber: 3, reed: 3, honey: 2, fruit: 2 });
  const mine = Object.keys(g.buildings).find((id) => g.buildings[id].owner === p.id);
  const beside = otherEnd(g.board.paths.get(g.board.corners.get(mine).paths[0]), mine);
  assert.ok(!act(g, 'build', { piece: 'camp', at: beside }).success);
  const far = [...g.board.corners.values()].find((c) => c.home && !g.buildings[c.id] && !c.paths.some((id) => g.routes[id]));
  assert.ok(!act(g, 'build', { piece: 'camp', at: far.id }).success);
  const before = sum(p.goods);
  const [at] = T.spotsFor(g, p, 'trail');
  assert.ok(act(g, 'build', { piece: 'trail', at }).success);
  assert.equal(sum(p.goods), before - 2);
  assert.ok(!act(g, 'build', { piece: 'trail', at }).success, 'already built');
  assert.ok(!act(g, 'build', { piece: 'boat', at: T.spotsFor(g, p, 'trail')[0] }).success, 'no boats on a map without sea routes');
});

test('the storm halves big stores, blocks a tile and takes one good', () => {
  const random = Math.random;
  const g = ready();
  const [a, b] = g.players;
  empty(g);
  give(g, a, { timber: 7 });
  give(g, b, { reed: 9 });
  g.step = 'roll';
  Math.random = () => 0.5; // two fours
  act(g, 'roll');
  Math.random = random;
  assert.equal(sum(g.dice), 8);
  empty(g);
  give(g, a, { timber: 7 });
  give(g, b, { reed: 9 });
  g.step = 'roll';
  const rolls = [0.5, 0.4]; // a four and a three
  Math.random = () => (rolls.length ? rolls.shift() : random());
  act(g, 'roll');
  Math.random = random;
  assert.equal(g.step, 'storm');
  assert.equal(a.goods.timber, 7);
  assert.equal(b.goods.reed, 5);
  assert.ok(!act(g, 'move_storm', { tile: g.storm }).success);
  const target = Object.keys(T.viewFor(g, a.id).you.victims).find((id) => T.viewFor(g, a.id).you.victims[id].includes(b.id));
  assert.ok(!act(g, 'move_storm', { tile: target }).success, 'must name someone');
  assert.ok(act(g, 'move_storm', { tile: target, victim: b.id }).success);
  assert.deepEqual([a.goods.reed, b.goods.reed, g.step], [1, 4, 'main']);
});

test('trades with the bank and between players', () => {
  const g = ready(3);
  const [a, b, c] = g.players;
  g.board.corners.forEach((corner) => { corner.port = null; });
  empty(g);
  give(g, a, { timber: 5 });
  give(g, b, { crystal: 1 });
  assert.ok(act(g, 'bank_trade', { give: 'timber', get: 'reed' }).success);
  assert.deepEqual([a.goods.timber, a.goods.reed], [1, 1]);
  assert.ok(!act(g, 'bank_trade', { give: 'timber', get: 'reed' }).success);
  [b, c].forEach((p) => { p.isBot = false; });
  const offer = { give: { timber: 1 }, get: { crystal: 1 } };
  [{ give: {}, get: { reed: 1 } }, { give: { timber: -1 }, get: { reed: 1 } }, { give: { timber: 1 }, get: { timber: 1 } }, { give: { gold: 1 }, get: { reed: 1 } }]
    .forEach((bad) => assert.ok(!act(g, 'offer', bad).success));
  assert.ok(act(g, 'offer', offer).success);
  assert.ok(!act(g, 'accept', { with: b.id }).success, 'not agreed yet');
  assert.ok(!T.processAction(g, c.id, { type: 'answer_offer', yes: true }).success, 'has none');
  assert.ok(T.processAction(g, b.id, { type: 'answer_offer', yes: true }).success);
  assert.ok(act(g, 'accept', { with: b.id }).success);
  assert.deepEqual([a.goods.crystal, b.goods.timber, g.offer], [1, 1, null]);
});

test('discovery cards: wait a turn, one each turn, and do what they say', () => {
  const g = ready();
  const [a, b] = g.players;
  empty(g);
  give(g, a, { honey: 1, fruit: 1, crystal: 1 });
  g.deck = ['fair'];
  assert.ok(act(g, 'buy_card').success);
  assert.ok(!act(g, 'play_card', { card: 'fair', good: 'reed' }).success);
  a.cards = ['fair', 'bounty', 'landmark'];
  give(g, b, { reed: 3 });
  assert.ok(act(g, 'play_card', { card: 'fair', good: 'reed' }).success);
  assert.deepEqual([a.goods.reed, b.goods.reed], [2, 1]);
  assert.ok(!act(g, 'play_card', { card: 'bounty', goods: { reed: 2 } }).success, 'one each turn');
  g.cardPlayed = false;
  assert.ok(act(g, 'play_card', { card: 'bounty', goods: { reed: 1, timber: 1 } }).success);
  g.cardPlayed = false;
  a.cards.push('path');
  assert.ok(act(g, 'play_card', { card: 'path' }).success);
  const held = sum(a.goods);
  act(g, 'build', { piece: 'trail', at: T.spotsFor(g, a, 'trail')[0] });
  assert.equal(sum(a.goods), held);
  assert.equal(T.viewFor(g, b.id).players[0].points, T.pointsOf(g, a) - 1, 'landmarks are secret');
});

test('the longest route needs 5, survives a tie, and can be cut', () => {
  const g = ready();
  const [a, b] = g.players;
  g.routes = {};
  g.buildings = {};
  const line = (from, n, owner, avoid) => {
    const steps = [from];
    const grow = () => {
      if (steps.length > n) return true;
      return g.board.corners.get(steps[steps.length - 1]).paths.some((id) => {
        const to = otherEnd(g.board.paths.get(id), steps[steps.length - 1]);
        if (steps.includes(to) || avoid.includes(to)) return false;
        steps.push(to);
        if (grow()) return true;
        steps.pop();
        return false;
      });
    };
    assert.ok(grow());
    steps.slice(1).forEach((to, i) => { g.routes[[steps[i], to].sort().join('|')] = { owner, kind: 'trail' }; });
    return steps;
  };
  const ids = [...g.board.corners.keys()];
  const first = line(ids[0], 4, a.id, []);
  T.updateAwards(g);
  assert.equal(g.routeHolder, null);
  Object.keys(g.routes).forEach((id) => delete g.routes[id]);
  const mine = line(first[0], 5, a.id, []);
  T.updateAwards(g);
  assert.equal(g.routeHolder, a.id);
  line(ids[ids.length - 1], 5, b.id, mine);
  T.updateAwards(g);
  assert.equal(T.routeLength(g, b.id), 5);
  assert.equal(g.routeHolder, a.id, 'a tie keeps it');
  g.buildings[mine[2]] = { owner: b.id, kind: 'camp' };
  T.updateAwards(g);
  assert.equal(T.routeLength(g, a.id), 3);
  assert.equal(g.routeHolder, b.id);
});

test('the first camp on a new island is worth extra', () => {
  const g = ready(2, { map: 'cays' });
  const p = now(g);
  const shore = [...g.board.corners.values()].find((c) => c.isle !== null && !c.home);
  const sea = shore.paths.find((id) => g.board.paths.get(id).boat);
  g.routes[sea] = { owner: p.id, kind: 'boat' };
  empty(g);
  give(g, p, { timber: 1, reed: 1, honey: 1, fruit: 1 });
  const before = T.pointsOf(g, p);
  assert.ok(act(g, 'build', { piece: 'camp', at: shore.id }).success);
  assert.equal(T.pointsOf(g, p), before + 3);
});

test('views hide what others hold', () => {
  const g = ready();
  const view = T.viewFor(g, 'p0');
  assert.ok(!('goods' in view.players[1]) && !('cards' in view.players[1]) && !('deck' in view));
  assert.equal(T.viewFor(g, 'stranger').you, undefined);
});

test('nonsense never breaks a game', () => {
  const g = ready(2, { map: 'twins' });
  const junk = [null, undefined, 1, 'x', [], {}, '__proto__', { __proto__: null }, { timber: 1e9 }, NaN];
  const before = JSON.stringify([g.buildings, g.routes, g.bank]);
  ['constructor', '__proto__', 'build', 'play_card', 'bank_trade', 'offer', 'accept', 'answer_offer', 'move_storm', 'buy_cards'].forEach((type) => {
    junk.forEach((x) => ['camp', 'roll', 'storm', 'main'].forEach((step) => {
      g.step = step;
      T.processAction(g, 'p0', { type, piece: x, at: x, card: x, good: x, goods: x, give: x, get: x, with: x, yes: x, tile: x, victim: x });
      T.processAction(g, x, x);
    }));
  });
  assert.equal(JSON.stringify([g.buildings, g.routes, g.bank]), before);
});

test('players can leave at any moment', () => {
  for (let i = 0; i < 60; i += 1) {
    const g = T.initializeGame(people(4), { map: Object.keys(MAPS)[i % 6] });
    for (let n = 0; n < i * 3 && g.phase === 'playing'; n += 1) botMove(g);
    T.removePlayer(g, `p${i % 4}`);
    for (let n = 0; n < 40 && g.phase === 'playing'; n += 1) botMove(g);
    T.removePlayer(g, `p${(i + 1) % 4}`);
    T.removePlayer(g, `p${(i + 2) % 4}`);
    assert.equal(g.phase, 'finished');
  }
});

test('running out of time ends the turn without spending anything', () => {
  const g = ready();
  const p = now(g);
  const { turn } = g;
  g.step = 'roll';
  const pieces = Object.keys(g.routes).length;
  for (let i = 0; i < 5 && g.turn === turn; i += 1) assert.ok(T.processAction(g, p.id, quickMove(T.viewFor(g, p.id))).success);
  assert.equal(g.turn, turn + 1);
  assert.equal(Object.keys(g.routes).length, pieces);
});
