const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('./logic');
const { MAPS } = require('./maps');
const { chooseMove } = require('./bot');

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, isBot: true }));
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const now = (g) => g.players[g.currentPlayerIndex];
const botMove = (g) => {
  const action = chooseMove(T.viewFor(g, now(g).id));
  const result = T.processAction(g, now(g).id, action);
  assert.ok(result.success, `${JSON.stringify(action)}: ${result.error}`);
  return action;
};

test('simulated games on every map finish, with every good accounted for', () => {
  Object.keys(MAPS).forEach((map) => [2, 3, 4, 5, 6].forEach((n) => {
    for (let i = 0; i < 4; i += 1) {
      const g = T.initializeGame(people(n), { map });
      const total = sum(g.bank);
      let moves = 0;
      while (g.phase === 'playing') {
        botMove(g);
        moves += 1;
        assert.ok(moves < 20000, `${map} with ${n} never ends`);
        assert.equal(sum(g.bank) + g.players.reduce((s, p) => s + sum(p.goods), 0), total);
        assert.ok([g.bank, ...g.players.map((p) => p.goods)].every((x) => Object.values(x).every((v) => v >= 0)));
      }
      assert.ok(g.round < 150, `${map} with ${n} hit the round limit`);
    }
  }));
});
